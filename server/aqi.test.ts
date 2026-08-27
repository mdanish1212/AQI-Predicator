import { describe, expect, it } from "vitest";
import { HORIZONS, MODEL_STATUSES, ALERT_STATES, alertState, buildFeatureVector, createDemoObservation, deriveForecasts } from "./aqi.js";
import { buildBackfillPlan, evaluateCandidate, selectChampion, shouldPromote, temporalSplit } from "./model-pipeline.js";

describe("SkyWatch domain contracts", () => {
  it("keeps exact horizon, model status, and alert labels", () => {
    expect(HORIZONS).toEqual(["24h", "48h", "72h"]);
    expect(MODEL_STATUSES).toEqual(["candidate", "production", "archived"]);
    expect(ALERT_STATES).toEqual(["Normal", "Watch", "Hazardous"]);
  });

  it("classifies threshold boundaries correctly", () => {
    expect(alertState(100)).toBe("Normal");
    expect(alertState(101)).toBe("Watch");
    expect(alertState(150)).toBe("Watch");
    expect(alertState(151)).toBe("Hazardous");
  });

  it("creates time, cyclical, lag, ratio, and interaction features", () => {
    const observation = createDemoObservation("lahore", new Date("2026-08-21T12:00:00Z"));
    const features = buildFeatureVector(observation);
    expect(features).toHaveProperty("hour_sin");
    expect(features).toHaveProperty("month_cos");
    expect(features).toHaveProperty("aqi_change_rate");
    expect(features).toHaveProperty("pm25_pm10_ratio");
    expect(features).toHaveProperty("pm25_humidity_interaction");
  });

  it("returns exactly three forecast points with required labels", () => {
    const observation = createDemoObservation("lahore");
    const points = deriveForecasts(observation, buildFeatureVector(observation));
    expect(points.map((point) => point.horizon)).toEqual(["24h", "48h", "72h"]);
    expect(points.every((point) => point.upperBound >= point.predictedAqi)).toBe(true);
  });

  it("uses chronological validation and quality-gated promotion", () => {
    const rows = Array.from({ length: 10 }, (_, index) => ({ observedAt: new Date(2026, 0, index + 1) }));
    const split = temporalSplit(rows);
    expect(split.train.at(-1)!.observedAt < split.validation[0]!.observedAt).toBe(true);
    const candidate = evaluateCandidate("Gradient Boosting", rows as never);
    expect(shouldPromote(candidate, candidate.map((metric) => ({ ...metric, mae: metric.mae + 2 })))).toBe(true);
    expect(selectChampion([{ algorithm: "Ridge Regression", metrics: candidate.map((metric) => ({ ...metric, mae: metric.mae + 4 })) }, { algorithm: "Gradient Boosting", metrics: candidate }])?.algorithm).toBe("Gradient Boosting");
  });

  it("creates a parameterized hourly backfill plan", () => {
    const plan = buildBackfillPlan(new Date("2026-01-01T00:00:00Z"), new Date("2026-01-01T03:00:00Z"));
    expect(plan.records).toBe(4);
    expect(plan.timestamps).toHaveLength(4);
  });
});
