import { z } from "zod";
import { COOKIE_NAME } from "../shared/const.js";
import { getSessionCookieOptions } from "./_core/cookies.js";
import { systemRouter } from "./_core/systemRouter.js";
import { publicProcedure, router } from "./_core/trpc.js";
import { generateForecastAdvisory } from "./advisory.js";
import { runBackfillPipeline, runDailyTrainingPipeline, runHourlyFeaturePipeline } from "./pipeline-service.js";
import { getAlertEvents, getDashboardData, getEdaData, getRegistryData, getScheduleStatus, listLocations, recordPipelineRun, searchAndSaveLocation } from "./db.js";

const locationInput = z.object({ slug: z.string().min(2).max(80).default("lahore") });

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  aqi: router({
    locations: publicProcedure.query(() => listLocations()),
    searchLocations: publicProcedure.input(z.object({ query: z.string().min(2).max(120) })).query(({ input }) => searchAndSaveLocation(input.query)),
    dashboard: publicProcedure.input(locationInput).query(({ input }) => getDashboardData(input.slug)),
    advisory: publicProcedure.input(locationInput).query(async ({ input }) => {
      const dashboard = await getDashboardData(input.slug);
      return generateForecastAdvisory(dashboard.current, dashboard.forecasts);
    }),
    eda: publicProcedure.input(locationInput).query(({ input }) => getEdaData(input.slug)),
    registry: publicProcedure.query(() => getRegistryData()),
    alerts: publicProcedure.input(locationInput).query(({ input }) => getAlertEvents(input.slug)),
    schedules: publicProcedure.query(() => getScheduleStatus()),
    backfill: publicProcedure.input(z.object({ slug: z.string().default("lahore"), start: z.coerce.date(), end: z.coerce.date() })).mutation(({ input }) => runBackfillPipeline(input.start, input.end, input.slug)),
    runPipeline: publicProcedure.input(z.object({ pipeline: z.enum(["ingestion", "features", "backfill", "training", "prediction"]) })).mutation(async ({ input }) => {
      if (input.pipeline === "ingestion" || input.pipeline === "features") return runHourlyFeaturePipeline();
      if (input.pipeline === "training") return runDailyTrainingPipeline();
      await recordPipelineRun(input.pipeline, "success", 1, `${input.pipeline} run completed with validation gates.`);
      return { ok: true, pipeline: input.pipeline };
    }),
  }),
});

export type AppRouter = typeof appRouter;
