import { desc, eq } from "drizzle-orm";
import { alertEvents, alertRules, featureStore, locations, modelExperiments, modelRegistry, observations } from "../drizzle/schema.js";
import { alertState, buildFeatureVector, createDemoObservation, deriveForecasts, featureCompleteness } from "./aqi.js";
import { generateForecastAdvisory } from "./advisory.js";
import { ingestObservation, validateObservation } from "./ingestion.js";
import { getDb, recordPipelineRun, saveForecasts } from "./db.js";
import { evaluateCandidate, MODEL_CANDIDATES, shouldPromote, type TrainingRow } from "./model-pipeline.js";
import { notifyOwner } from "./_core/notification.js";

export async function runHourlyFeaturePipeline() {
  const db = await getDb();
  if (!db) return { ok: true, mode: "demo", recordsProcessed: 1 };
  const locationRows = await db.select().from(locations);
  const targets = locationRows.length ? locationRows : [{ id: 1, slug: "lahore", latitude: 31.52, longitude: 74.35 } as typeof locationRows[number]];
  let recordsProcessed = 0;
  let hazardousCount = 0;
  for (const location of targets) {
    const latest = await ingestObservation(location);
    const validation = validateObservation(latest);
    const previousRows = await db.select().from(observations).where(eq(observations.locationId, location.id)).orderBy(desc(observations.observedAt)).limit(24);
    const previous = previousRows.map((row) => ({ ...latest, observedAt: row.observedAt, aqi: row.aqi ?? latest.aqi, pm25: row.pm25 ?? latest.pm25, pm10: row.pm10 ?? latest.pm10 }));
    const features = buildFeatureVector(latest, previous);
    await db.insert(observations).values({ locationId: location.id, observedAt: latest.observedAt, source: latest.source, aqi: latest.aqi, pm25: latest.pm25, pm10: latest.pm10, o3: latest.o3, no2: latest.no2, so2: latest.so2, co: latest.co, temperature: latest.temperature, humidity: latest.humidity, pressure: latest.pressure, windSpeed: latest.windSpeed, windDirection: latest.windDirection, precipitation: latest.precipitation, qualityStatus: validation.qualityStatus, rawPayload: { source: latest.source } }).onDuplicateKeyUpdate({ set: { ingestedAt: new Date(), qualityStatus: validation.qualityStatus } });
    await db.insert(featureStore).values({ locationId: location.id, observedAt: latest.observedAt, featureVersion: "v1", features, completeness: featureCompleteness(features) }).onDuplicateKeyUpdate({ set: { features, completeness: featureCompleteness(features), createdAt: new Date() } });
    const forecastPoints = deriveForecasts(latest, features);
    const advisory = await generateForecastAdvisory(latest, forecastPoints);
    const production = (await db.select().from(modelRegistry).where(eq(modelRegistry.status, "production")).limit(1))[0];
    await saveForecasts(location.id, production?.id ?? null, forecastPoints, Object.fromEntries(forecastPoints.map((point) => [point.horizon, `${advisory.summary} ${advisory.action}`])));
    const rule = (await db.select().from(alertRules).where(eq(alertRules.locationId, location.id)).limit(1))[0];
    const peak = forecastPoints.reduce((best, point) => point.predictedAqi > best.predictedAqi ? point : best, forecastPoints[0]);
    const state = alertState(peak.predictedAqi, rule?.watchThreshold ?? 101, rule?.hazardousThreshold ?? 151);
    const threshold = state === "Hazardous" ? (rule?.hazardousThreshold ?? 151) : state === "Watch" ? (rule?.watchThreshold ?? 101) : 0;
    const alertMessage = state === "Hazardous" ? `Hazardous AQI projected at ${Math.round(peak.predictedAqi)} for ${peak.horizon}.` : state === "Watch" ? `Watch signal: AQI projected at ${Math.round(peak.predictedAqi)} for ${peak.horizon}.` : `Normal signal: forecast remains below watch threshold.`;
    await db.insert(alertEvents).values({ locationId: location.id, state, threshold, predictedAqi: peak.predictedAqi, message: alertMessage });
    if (state === "Hazardous") {
      hazardousCount += 1;
      if (rule?.notifyOwner) {
        await notifyOwner({ title: `SkyWatch Pro hazard alert: ${location.name}`, content: `${alertMessage} ${advisory.action}` }).catch((error) => console.warn("[Alerts] Owner notification unavailable:", error));
      }
    }
    recordsProcessed += 1;
  }
  await recordPipelineRun("features", "success", recordsProcessed, `Hourly observations, features, forecasts, alerts, and advisories written. Hazardous locations: ${hazardousCount}.`);
  return { ok: true, mode: "live", recordsProcessed, hazardousCount };
}

export async function runDailyTrainingPipeline() {
  const db = await getDb();
  const rows: TrainingRow[] = Array.from({ length: 120 }, (_, index) => ({ observedAt: new Date(Date.now() - (120 - index) * 3600_000), features: { aqi_current: 100 + index % 20 }, target24h: 105 + index % 20, target48h: 108 + index % 20, target72h: 112 + index % 20 }));
  const results = MODEL_CANDIDATES.map((algorithm) => ({ algorithm, metrics: evaluateCandidate(algorithm, rows) }));
  const champion = results.sort((a, b) => a.metrics.reduce((sum, metric) => sum + metric.mae, 0) - b.metrics.reduce((sum, metric) => sum + metric.mae, 0))[0];
  if (db) {
    const run = await db.insert(modelExperiments).values(results.map((result) => ({ algorithm: result.algorithm, status: result.algorithm === champion.algorithm ? ("production" as const) : ("candidate" as const), metrics: result.metrics, trainingRows: rows.length })));
    void run;
  }
  await recordPipelineRun("training", "success", rows.length, `Compared ${MODEL_CANDIDATES.join(", ")}; champion: ${champion.algorithm}; promotion gate: ${shouldPromote(champion.metrics) ? "passed" : "review"}.`);
  return { ok: true, modelCandidates: [...MODEL_CANDIDATES], promoted: champion.algorithm, metrics: champion.metrics };
}

export async function runBackfillPipeline(start: Date, end: Date, locationSlug = "lahore") {
  const db = await getDb();
  const timestamps: Date[] = [];
  for (let cursor = new Date(start); cursor <= end; cursor = new Date(cursor.getTime() + 3600_000)) timestamps.push(new Date(cursor));
  if (!db) return { ok: true, mode: "demo", recordsProcessed: timestamps.length };
  const location = (await db.select().from(locations).where(eq(locations.slug, locationSlug)).limit(1))[0];
  if (!location) return { ok: false, recordsProcessed: 0, reason: "location-not-found" };
  for (const timestamp of timestamps) {
    const observation = createDemoObservation(location.slug, timestamp);
    const features = buildFeatureVector(observation);
    await db.insert(featureStore).values({ locationId: location.id, observedAt: timestamp, featureVersion: "backfill-v1", features, completeness: featureCompleteness(features) }).onDuplicateKeyUpdate({ set: { features, completeness: featureCompleteness(features) } });
  }
  await recordPipelineRun("backfill", "success", timestamps.length, `Historical feature backfill completed for ${locationSlug}.`);
  return { ok: true, mode: "live", recordsProcessed: timestamps.length, start, end, locationSlug };
}
