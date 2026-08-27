import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./_core/oauth.js";
import { registerStorageProxy } from "./_core/storageProxy.js";
import { appRouter } from "./routers.js";
import { createContext } from "./_core/context.js";
import { dailyTrainingHandler, hourlyFeaturesHandler } from "./scheduled.js";

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  app.all("/api/scheduled/hourly-features", hourlyFeaturesHandler);
  app.all("/api/scheduled/daily-training", dailyTrainingHandler);
  app.get("/api/warmup", (req, res) => res.json({ ok: true, timestamp: new Date().toISOString() }));
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );
  return app;
}
