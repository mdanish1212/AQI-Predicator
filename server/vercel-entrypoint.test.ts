import { describe, expect, it } from "vitest";
import request from "supertest";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { existsSync } from "fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(__dirname, "../api/index.ts");

describe("Vercel serverless entrypoint", () => {
  it("responds to /api/warmup without module-resolution errors", async () => {
    // Import the source entrypoint; Vitest handles the .ts extension
    const { default: app } = await import("../api/index");
    
    const response = await request(app).get("/api/warmup");
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ ok: true });
  });

  it("responds to /api/trpc/aqi.locations without module-resolution errors", async () => {
    const { default: app } = await import("../api/index");
    const response = await request(app)
      .get("/api/trpc/aqi.locations?batch=1&input=%7B%220%22%3A%7B%22json%22%3Anull%7D%7D");
    
    expect(response.status).toBe(200);
    // Should return the location catalog or fallback
    expect(Array.isArray(response.body[0]?.result?.data?.json)).toBe(true);
  });
});
