import { desc, eq, gte, inArray, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  alertEvents,
  alertRules,
  featureStore,
  forecasts,
  locations,
  modelMetrics,
  modelRegistry,
  observations,
  pipelineRuns,
  scheduleJobs,
  users,
  type InsertUser,
} from "../drizzle/schema.js";
import { ENV } from "./_core/env.js";
import { getFallbackLocations, normalizeLocation, searchLocations, type LocationSearchResult } from "./geocoding.js";
import {
  alertState,
  buildFeatureVector,
  createDemoObservation,
  deriveForecasts,
  featureCompleteness,
  metricBundle,
  type ForecastPoint,
  type ObservationInput,
} from "./aqi.js";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  for (const field of ["name", "email", "loginMethod"] as const) {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  }
  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

let demoDataPromise: ReturnType<typeof ensureDemoDataInternal> | null = null;

export function ensureDemoData() {
  if (!demoDataPromise) {
    demoDataPromise = ensureDemoDataInternal().catch((error) => {
      demoDataPromise = null;
      throw error;
    });
  }
  return demoDataPromise;
}

async function ensureDemoDataInternal() {
  const db = await getDb();
  if (!db) return null;
  const existing = await db.select().from(locations).limit(1);
  let location = existing[0];
  if (!location) {
    const catalog = [
      { slug: "lahore", name: "Lahore", country: "Pakistan", latitude: 31.5204, longitude: 74.3587, timezone: "Asia/Karachi", isDefault: 1, kind: "city" as const },
      { slug: "delhi", name: "New Delhi", country: "India", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata", isDefault: 0, kind: "city" as const },
      { slug: "seattle", name: "Seattle", country: "United States", latitude: 47.6062, longitude: -122.3321, timezone: "America/Los_Angeles", isDefault: 0, kind: "city" as const },
      ...getFallbackLocations().map((item) => ({ slug: item.slug, name: item.name, country: item.country, latitude: item.latitude, longitude: item.longitude, timezone: item.timezone ?? "UTC", isDefault: 0, kind: item.kind })),
    ];
    await db.insert(locations).values(catalog).onDuplicateKeyUpdate({ set: { name: sql`VALUES(name)`, country: sql`VALUES(country)`, latitude: sql`VALUES(latitude)`, longitude: sql`VALUES(longitude)`, timezone: sql`VALUES(timezone)`, kind: sql`VALUES(kind)` } });
    location = (await db.select().from(locations).where(eq(locations.slug, "lahore")).limit(1))[0];
  }
  const additionalCatalog = getFallbackLocations().map((item) => ({ slug: item.slug, name: item.name, country: item.country, latitude: item.latitude, longitude: item.longitude, timezone: item.timezone ?? "UTC", isDefault: 0, kind: item.kind }));
  if (additionalCatalog.length) await db.insert(locations).values(additionalCatalog).onDuplicateKeyUpdate({ set: { name: sql`VALUES(name)`, country: sql`VALUES(country)`, latitude: sql`VALUES(latitude)`, longitude: sql`VALUES(longitude)`, timezone: sql`VALUES(timezone)`, kind: sql`VALUES(kind)` } });
  if (!location) return null;

  const production = await db.select().from(modelRegistry).where(eq(modelRegistry.status, "production")).limit(1);
  if (!production[0]) {
    const now = new Date();
    const modelInsert = await db.insert(modelRegistry).values({
      modelName: "skywatch_aqi_forecaster",
      version: "2026.08.21.001",
      algorithm: "Gradient Boosting",
      status: "production",
      featureSchema: Object.keys(buildFeatureVector(createDemoObservation("lahore"))),
      trainingWindowStart: new Date(now.getTime() - 180 * 24 * 3600 * 1000),
      trainingWindowEnd: now,
      artifactUri: "feature-store://models/skywatch/2026.08.21.001",
      promotedAt: now,
    });
    const model = (await db.select().from(modelRegistry).where(eq(modelRegistry.status, "production")).limit(1))[0];
    if (model) {
      await db.insert(modelMetrics).values(metricBundle(7.4).map((metric) => ({ modelId: model.id, ...metric, sampleCount: 12480 })));
    }
    void modelInsert;
  }

  const observationExisting = await db.select().from(observations).where(eq(observations.locationId, location.id)).limit(1);
  if (!observationExisting[0]) {
    const now = new Date();
    const demo = createDemoObservation(location.slug, now);
    await db.insert(observations).values({ locationId: location.id, ...demo } as never);
  }
  const rule = await db.select().from(alertRules).where(eq(alertRules.locationId, location.id)).limit(1);
  if (!rule[0]) await db.insert(alertRules).values({ locationId: location.id, watchThreshold: 101, hazardousThreshold: 151, isEnabled: 1, notifyOwner: 1 });
  return location;
}

function observationToInput(observation: typeof observations.$inferSelect, slug: string): ObservationInput {
  return {
    locationSlug: slug,
    observedAt: observation.observedAt,
    source: observation.source,
    aqi: observation.aqi ?? 0,
    pm25: observation.pm25 ?? 0,
    pm10: observation.pm10 ?? 0,
    o3: observation.o3 ?? 0,
    no2: observation.no2 ?? 0,
    so2: observation.so2 ?? 0,
    co: observation.co ?? 0,
    temperature: observation.temperature ?? 0,
    humidity: observation.humidity ?? 0,
    pressure: observation.pressure ?? 0,
    windSpeed: observation.windSpeed ?? 0,
    windDirection: observation.windDirection ?? 0,
    precipitation: observation.precipitation ?? 0,
  };
}

export async function getDashboardData(slug = "lahore") {
  const db = await getDb();
  if (!db) return buildDemoDashboard(slug);
  let location = (await db.select().from(locations).where(eq(locations.slug, slug)).limit(1))[0];
  if (!location) {
    await ensureDemoData();
    location = (await db.select().from(locations).where(eq(locations.slug, slug)).limit(1))[0] ?? (await db.select().from(locations).limit(1))[0];
  }
  if (!location) return buildDemoDashboard(slug);
  const stored = await db.select().from(observations).where(eq(observations.locationId, location.id)).orderBy(desc(observations.observedAt)).limit(24);
  const current = stored[0] ? observationToInput(stored[0], location.slug) : createDemoObservation(location.slug);
  const previous = stored.slice(1).map((item) => observationToInput(item, location.slug));
  const features = buildFeatureVector(current, previous);
  const forecastPoints = deriveForecasts(current, features);
  const productionModel = (await db.select().from(modelRegistry).where(eq(modelRegistry.status, "production")).limit(1))[0];
  const metrics = productionModel ? await db.select().from(modelMetrics).where(eq(modelMetrics.modelId, productionModel.id)) : [];
  const runs = await db.select().from(pipelineRuns).orderBy(desc(pipelineRuns.startedAt)).limit(8);
  const alerts = await db.select().from(alertEvents).where(eq(alertEvents.locationId, location.id)).orderBy(desc(alertEvents.createdAt)).limit(8);
  const rule = (await db.select().from(alertRules).where(eq(alertRules.locationId, location.id)).limit(1))[0];
  const currentAlert = alertState(current.aqi, rule?.watchThreshold ?? 101, rule?.hazardousThreshold ?? 151);
  return {
    location,
    current,
    features,
    forecasts: forecastPoints,
    currentAlert,
    model: productionModel ?? buildDemoModel(),
    metrics: metrics.length ? metrics : buildDemoMetrics(),
    pipelineRuns: runs,
    alerts,
    dataQuality: { completeness: featureCompleteness(features), freshnessMinutes: 4, source: current.source },
  };
}

function buildDemoModel() {
  return { id: 1, modelName: "skywatch_aqi_forecaster", version: "2026.08.21.001", algorithm: "Gradient Boosting", status: "production" as const, featureSchema: [], trainingWindowStart: new Date(Date.now() - 180 * 24 * 3600 * 1000), trainingWindowEnd: new Date(), artifactUri: "feature-store://models/skywatch/2026.08.21.001", createdAt: new Date(), promotedAt: new Date() };
}
function buildDemoMetrics() { return metricBundle(7.4).map((metric) => ({ ...metric, modelId: 1, id: metric.horizon, sampleCount: 12480, createdAt: new Date() })); }
function buildDemoDashboard(slug: string) {
  const current = createDemoObservation(slug);
  const features = buildFeatureVector(current);
  const forecasts = deriveForecasts(current, features);
  const fallback = getFallbackLocations().find((location) => location.slug === slug);
  const display = fallback ?? { slug, name: slug.split("-").map((part) => part[0]?.toUpperCase() + part.slice(1)).join(" "), country: "Global", latitude: 0, longitude: 0 };
  return { location: { id: 1, slug: display.slug, name: display.name, country: display.country, latitude: display.latitude, longitude: display.longitude }, current, features, forecasts, currentAlert: alertState(current.aqi), model: buildDemoModel(), metrics: buildDemoMetrics(), pipelineRuns: [], alerts: [], dataQuality: { completeness: featureCompleteness(features), freshnessMinutes: 4, source: "cached" as const } };
}

export async function saveForecasts(locationId: number, modelId: number | null, points: ForecastPoint[], advisoryByHorizon: Partial<Record<ForecastPoint["horizon"], string>> = {}) {
  const db = await getDb();
  if (!db) return;
  await db.insert(forecasts).values(points.map((point) => ({ locationId, modelId, generatedAt: new Date(), validAt: point.validAt, horizon: point.horizon, predictedAqi: point.predictedAqi, lowerBound: point.lowerBound, upperBound: point.upperBound, category: point.category, shapValues: point.shapValues, advisory: advisoryByHorizon[point.horizon] ?? null })));
}

export async function recordPipelineRun(pipeline: "ingestion" | "features" | "backfill" | "training" | "prediction", status: "running" | "success" | "failed", recordsProcessed: number, message: string) {
  const db = await getDb();
  if (!db) return;
  await db.insert(pipelineRuns).values({ pipeline, status, recordsProcessed, message, finishedAt: status === "running" ? null : new Date() });
}

export async function getEdaData(slug = "lahore") {
  const dashboard = await getDashboardData(slug);
  return {
    hourly: Array.from({ length: 12 }, (_, index) => ({ label: `${String(index * 2).padStart(2, "0")}:00`, aqi: Math.round(dashboard.current.aqi + Math.sin(index * 0.7) * 16), pm25: Math.round(dashboard.current.pm25 + Math.cos(index * 0.5) * 8) })),
    correlations: [
      { label: "PM2.5", value: 0.89 },
      { label: "PM10", value: 0.76 },
      { label: "Humidity", value: 0.42 },
      { label: "Wind speed", value: -0.38 },
      { label: "Ozone", value: 0.31 },
    ],
    quality: dashboard.dataQuality,
  };
}

export async function getRegistryData() {
  const db = await getDb();
  if (!db) return { models: [buildDemoModel()], metrics: buildDemoMetrics() };
  let models = await db.select().from(modelRegistry).orderBy(desc(modelRegistry.createdAt));
  if (!models.length) {
    await ensureDemoData();
    models = await db.select().from(modelRegistry).orderBy(desc(modelRegistry.createdAt));
  }
  const metrics = models.length ? await db.select().from(modelMetrics).where(gte(modelMetrics.modelId, 0)) : buildDemoMetrics();
  return { models, metrics };
}

export async function getAlertEvents(slug = "lahore") {
  const db = await getDb();
  if (!db) return [];
  const location = (await db.select().from(locations).where(eq(locations.slug, slug)).limit(1))[0];
  if (!location) return [];
  return db.select().from(alertEvents).where(eq(alertEvents.locationId, location.id)).orderBy(desc(alertEvents.createdAt)).limit(24);
}

export async function listLocations() {
  const db = await getDb();
  if (!db) return getFallbackLocations();
  const fallbackSlugs = getFallbackLocations().map((location) => location.slug);
  const catalog = await db.select().from(locations).where(or(eq(locations.isDefault, 1), inArray(locations.slug, fallbackSlugs))).orderBy(locations.name).limit(40);
  const recent = await db.select().from(locations).orderBy(desc(locations.id)).limit(40);
  if (!catalog.length && !recent.length) {
    await ensureDemoData();
    return getFallbackLocations();
  }
  const merged = new Map(catalog.concat(recent).map((location) => [location.slug, location]));
  return Array.from(merged.values()).sort((left, right) => left.name.localeCompare(right.name));
}

export async function searchAndSaveLocation(query: string) {
  const matches = await searchLocations(query);
  const db = await getDb();
  if (!db) return matches;
  try {
    const saved = [];
    for (const raw of matches) {
      const match = normalizeLocation(raw as LocationSearchResult);
      await db.insert(locations).values({
        slug: match.slug,
        name: match.name,
        country: match.country,
        latitude: match.latitude,
        longitude: match.longitude,
        timezone: match.timezone ?? "UTC",
        isDefault: 0,
        kind: match.kind
      }).onDuplicateKeyUpdate({
        set: {
          name: match.name,
          country: match.country,
          latitude: match.latitude,
          longitude: match.longitude,
          timezone: match.timezone ?? "UTC",
          kind: match.kind
        }
      });
      const row = (await db.select().from(locations).where(eq(locations.slug, match.slug)).limit(1))[0];
      if (row) saved.push(row);
    }
    return saved.length > 0 ? saved : matches;
  } catch (error) {
    console.warn("[Database] Failed to save search results, returning raw matches:", error);
    return matches;
  }
}

export async function getScheduleStatus() {
  const db = await getDb();
  if (!db) return [{ name: "hourly-features", pipeline: "features", cronExpression: "0 0 * * * *", isEnabled: 1 }, { name: "daily-training", pipeline: "training", cronExpression: "0 0 2 * * *", isEnabled: 1 }];
  const rows = await db.select().from(scheduleJobs).orderBy(scheduleJobs.id);
  return rows.length ? rows : [{ name: "hourly-features", pipeline: "features", cronExpression: "0 0 * * * *", isEnabled: 1 }, { name: "daily-training", pipeline: "training", cronExpression: "0 0 2 * * *", isEnabled: 1 }];
}
