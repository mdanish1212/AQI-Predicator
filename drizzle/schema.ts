import {
  bigint,
  double,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const locations = mysqlTable(
  "locations",
  {
    id: int("id").autoincrement().primaryKey(),
    slug: varchar("slug", { length: 80 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    country: varchar("country", { length: 80 }).notNull(),
    latitude: double("latitude").notNull(),
    longitude: double("longitude").notNull(),
    timezone: varchar("timezone", { length: 80 }).default("UTC").notNull(),
    isDefault: int("isDefault").default(0).notNull(),
    kind: mysqlEnum("kind", ["city", "country"]).default("city").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("locations_slug_unique").on(table.slug)],
);

export const observations = mysqlTable(
  "observations",
  {
    id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
    locationId: int("locationId").notNull(),
    observedAt: timestamp("observedAt").notNull(),
    source: mysqlEnum("source", ["aqicn", "openweather", "cached"]).notNull(),
    aqi: double("aqi"),
    pm25: double("pm25"),
    pm10: double("pm10"),
    o3: double("o3"),
    no2: double("no2"),
    so2: double("so2"),
    co: double("co"),
    temperature: double("temperature"),
    humidity: double("humidity"),
    pressure: double("pressure"),
    windSpeed: double("windSpeed"),
    windDirection: double("windDirection"),
    precipitation: double("precipitation"),
    qualityStatus: mysqlEnum("qualityStatus", ["valid", "partial", "stale", "rejected"]).default("valid").notNull(),
    rawPayload: json("rawPayload"),
    ingestedAt: timestamp("ingestedAt").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("observations_location_observed_unique").on(table.locationId, table.observedAt),
    index("observations_observed_at_idx").on(table.observedAt),
  ],
);

export const featureStore = mysqlTable(
  "feature_store",
  {
    id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
    locationId: int("locationId").notNull(),
    observedAt: timestamp("observedAt").notNull(),
    featureVersion: varchar("featureVersion", { length: 32 }).default("v1").notNull(),
    features: json("features").notNull(),
    target24h: double("target24h"),
    target48h: double("target48h"),
    target72h: double("target72h"),
    completeness: double("completeness").default(1).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("feature_store_location_observed_version_unique").on(table.locationId, table.observedAt, table.featureVersion),
    index("feature_store_observed_at_idx").on(table.observedAt),
  ],
);

export const modelRegistry = mysqlTable(
  "model_registry",
  {
    id: int("id").autoincrement().primaryKey(),
    modelName: varchar("modelName", { length: 120 }).notNull(),
    version: varchar("version", { length: 64 }).notNull(),
    algorithm: varchar("algorithm", { length: 80 }).notNull(),
    status: mysqlEnum("status", ["candidate", "production", "archived"]).default("candidate").notNull(),
    featureSchema: json("featureSchema").notNull(),
    trainingWindowStart: timestamp("trainingWindowStart").notNull(),
    trainingWindowEnd: timestamp("trainingWindowEnd").notNull(),
    artifactUri: varchar("artifactUri", { length: 500 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    promotedAt: timestamp("promotedAt"),
  },
  (table) => [uniqueIndex("model_registry_name_version_unique").on(table.modelName, table.version)],
);

export const modelMetrics = mysqlTable(
  "model_metrics",
  {
    id: int("id").autoincrement().primaryKey(),
    modelId: int("modelId").notNull(),
    horizon: mysqlEnum("horizon", ["24h", "48h", "72h"]).notNull(),
    rmse: double("rmse").notNull(),
    mae: double("mae").notNull(),
    r2: double("r2").notNull(),
    sampleCount: int("sampleCount").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [index("model_metrics_model_idx").on(table.modelId)],
);

export const modelExperiments = mysqlTable(
  "model_experiments",
  {
    id: int("id").autoincrement().primaryKey(),
    runId: bigint("runId", { mode: "number" }),
    algorithm: varchar("algorithm", { length: 80 }).notNull(),
    status: mysqlEnum("status", ["candidate", "production", "archived"]).default("candidate").notNull(),
    metrics: json("metrics").notNull(),
    trainingRows: int("trainingRows").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [index("model_experiments_run_idx").on(table.runId), index("model_experiments_algorithm_idx").on(table.algorithm)],
);

export const forecasts = mysqlTable(
  "forecasts",
  {
    id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
    locationId: int("locationId").notNull(),
    modelId: int("modelId"),
    generatedAt: timestamp("generatedAt").defaultNow().notNull(),
    validAt: timestamp("validAt").notNull(),
    horizon: mysqlEnum("horizon", ["24h", "48h", "72h"]).notNull(),
    predictedAqi: double("predictedAqi").notNull(),
    lowerBound: double("lowerBound"),
    upperBound: double("upperBound"),
    category: varchar("category", { length: 32 }).notNull(),
    shapValues: json("shapValues"),
    advisory: text("advisory"),
  },
  (table) => [index("forecasts_location_valid_idx").on(table.locationId, table.validAt)],
);

export const pipelineRuns = mysqlTable(
  "pipeline_runs",
  {
    id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
    pipeline: mysqlEnum("pipeline", ["ingestion", "features", "backfill", "training", "prediction"]).notNull(),
    status: mysqlEnum("pipelineStatus", ["running", "success", "failed"]).default("running").notNull(),
    startedAt: timestamp("startedAt").defaultNow().notNull(),
    finishedAt: timestamp("finishedAt"),
    recordsProcessed: int("recordsProcessed").default(0).notNull(),
    message: text("message"),
  },
  (table) => [index("pipeline_runs_started_idx").on(table.startedAt)],
);

export const alertRules = mysqlTable("alert_rules", {
  id: int("id").autoincrement().primaryKey(),
  locationId: int("locationId").notNull(),
  watchThreshold: double("watchThreshold").default(101).notNull(),
  hazardousThreshold: double("hazardousThreshold").default(151).notNull(),
  isEnabled: int("isEnabled").default(1).notNull(),
  notifyOwner: int("notifyOwner").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const alertEvents = mysqlTable(
  "alert_events",
  {
    id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
    locationId: int("locationId").notNull(),
    forecastId: bigint("forecastId", { mode: "number" }),
    state: mysqlEnum("state", ["Normal", "Watch", "Hazardous"]).notNull(),
    threshold: double("threshold").notNull(),
    predictedAqi: double("predictedAqi").notNull(),
    message: text("message").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    resolvedAt: timestamp("resolvedAt"),
  },
  (table) => [index("alert_events_location_created_idx").on(table.locationId, table.createdAt)],
);

export const scheduleJobs = mysqlTable(
  "schedule_jobs",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    pipeline: mysqlEnum("pipeline", ["features", "training"]).notNull(),
    cronExpression: varchar("cronExpression", { length: 32 }).notNull(),
    scheduleCronTaskUid: varchar("scheduleCronTaskUid", { length: 65 }),
    isEnabled: int("isEnabled").default(1).notNull(),
    lastRunAt: timestamp("lastRunAt"),
    nextRunAt: timestamp("nextRunAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("schedule_jobs_name_unique").on(table.name), index("schedule_jobs_task_uid_idx").on(table.scheduleCronTaskUid)],
);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Location = typeof locations.$inferSelect;
export type Observation = typeof observations.$inferSelect;
export type FeatureStoreRow = typeof featureStore.$inferSelect;
export type ModelRegistryRow = typeof modelRegistry.$inferSelect;
export type Forecast = typeof forecasts.$inferSelect;
export type AlertEvent = typeof alertEvents.$inferSelect;
