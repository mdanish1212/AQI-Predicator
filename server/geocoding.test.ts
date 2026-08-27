import { describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { locations } from "../drizzle/schema.js";
import { getFallbackLocations, normalizeLocation, searchLocations } from "./geocoding.js";
import { getDashboardData, getDb, listLocations, searchAndSaveLocation } from "./db.js";

describe("location discovery", () => {
  it("provides more than the original three locations", () => {
    expect(getFallbackLocations().length).toBeGreaterThan(3);
    expect(getFallbackLocations().map((location) => location.slug)).toContain("karachi-pk");
  });

  it("finds arbitrary catalog cities by name", async () => {
    const results = await searchLocations("Karachi");
    expect(results[0]?.name).toBe("Karachi");
    expect(results[0]?.latitude).toBeCloseTo(24.8607, 3);
    expect(results[0]?.kind).toBe("city");
  });

  it("returns country results from catalog", async () => {
    const results = await searchLocations("Pakistan");
    const country = results.find(r => r.kind === "country");
    expect(country).toBeDefined();
    expect(country?.name).toBe("Pakistan");
  });

  it("deduplicates repeated external geocoder results", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [{ name: "Mu", lat: 1, lon: 2, country: "PG" }, { name: "Mu", lat: 1, lon: 2, country: "PG" }] }));
    const results = await searchLocations("Mu");
    expect(results).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  it("keeps saved-location hydration bounded", async () => {
    const saved = await listLocations();
    expect(saved.length).toBeLessThanOrEqual(80);
  });

  it("bounds hydration after many persisted cities and preserves default plus newest locations", async () => {
    if (!process.env.DATABASE_URL) return;
    const db = await getDb();
    expect(db).toBeTruthy();
    const now = Date.now();
    await db!.insert(locations).values(Array.from({ length: 100 }, (_, index) => ({ slug: `perf-boundary-${index}`, name: `Perf Boundary ${index}`, country: "ZZ", latitude: index, longitude: index, timezone: "UTC", isDefault: 0, createdAt: new Date(now + index) }))).onDuplicateKeyUpdate({ set: { name: "Perf Boundary", country: "ZZ" } });
    const saved = await listLocations();
    expect(saved.length).toBeLessThanOrEqual(80);
    expect(saved.some((location) => location.slug === "lahore")).toBe(true);
    expect(saved.some((location) => location.slug === "perf-boundary-99")).toBe(true);
  });

  it("respects the explicit search-result limit", async () => {
    const candidates = Array.from({ length: 12 }, (_, index) => ({ name: `Mu ${index}`, lat: index, lon: index, country: "ZZ" }));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => candidates }));
    const results = await searchLocations("Mu", 8);
    expect(results).toHaveLength(8);
    vi.unstubAllGlobals();
  });

  it("upserts a searched city without creating duplicate rows", async () => {
    const first = await searchAndSaveLocation("Karachi");
    const second = await searchAndSaveLocation("Karachi");
    expect(first[0]?.slug).toBe("karachi-pk");
    expect(second[0]?.slug).toBe("karachi-pk");
    expect(new Set(second.map((location) => location.slug)).size).toBe(second.length);
    const saved = await listLocations();
    expect(saved.filter((location) => location.slug === "karachi-pk")).toHaveLength(1);
  });

  it.skipIf(!process.env.DATABASE_URL)("verifies one persisted row after repeated city upserts", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();
    await searchAndSaveLocation("Karachi");
    await searchAndSaveLocation("Karachi");
    const persisted = await db!.select().from(locations).where(eq(locations.slug, "karachi-pk"));
    expect(persisted).toHaveLength(1);
    const dashboard = await getDashboardData("karachi-pk");
    expect(dashboard.location.id).toBe(persisted[0]!.id);
  });

  it("switches the dashboard to a non-default location", async () => {
    const dashboard = await getDashboardData("karachi-pk");
    expect(dashboard.location.slug).toBe("karachi-pk");
    expect(dashboard.location.name.toLowerCase()).toContain("karachi");
  });

  it("normalizes an externally geocoded location", () => {
    const result = normalizeLocation({ slug: "", name: "São Paulo", country: "BR", latitude: -23.55, longitude: -46.63 });
    expect(result.slug).toBe("s-o-paulo-br");
  });
});
