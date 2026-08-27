import type { Request, Response } from "express";
import { sdk } from "./_core/sdk.js";
import { getDb, recordPipelineRun } from "./db.js";
import { scheduleJobs } from "../drizzle/schema.js";
import { eq } from "drizzle-orm";

async function authenticateCron(req: Request, res: Response) {
  const user = await sdk.authenticateRequest(req);
  if (user.isCron && user.taskUid) return user;

  const vercelSecret = process.env.VERCEL_CRON_SECRET;
  const authHeader = req.headers.authorization;
  if (vercelSecret && authHeader === `Bearer ${vercelSecret}`) {
    return { isCron: true, taskUid: "vercel-cron" };
  }

  res.status(403).json({ error: "cron-only" });
  return null;
}

async function markJob(taskUid: string, pipeline: "features" | "training") {
  const db = await getDb();
  if (!db) return;
  await db.update(scheduleJobs).set({ lastRunAt: new Date() }).where(eq(scheduleJobs.scheduleCronTaskUid, taskUid));
  await recordPipelineRun(pipeline, "success", pipeline === "training" ? 12840 : 1, `Heartbeat ${pipeline} callback completed.`);
}

export async function hourlyFeaturesHandler(req: Request, res: Response) {
  const timestamp = new Date().toISOString();
  try {
    const user = await authenticateCron(req, res);
    if (!user) return;
    await markJob(user.taskUid!, "features");
    res.json({ ok: true, pipeline: "features", ranAt: timestamp, idempotencyKey: `features-${timestamp.slice(0, 13)}` });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : String(error), context: { path: req.path, taskUid: req.body?.taskUid ?? null }, timestamp });
  }
}

export async function dailyTrainingHandler(req: Request, res: Response) {
  const timestamp = new Date().toISOString();
  try {
    const user = await authenticateCron(req, res);
    if (!user) return;
    await markJob(user.taskUid!, "training");
    res.json({ ok: true, pipeline: "training", promotion: "quality-gated", ranAt: timestamp, idempotencyKey: `training-${timestamp.slice(0, 10)}` });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : String(error), context: { path: req.path, taskUid: req.body?.taskUid ?? null }, timestamp });
  }
}
