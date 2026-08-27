
import { describe, it, expect, vi, beforeEach } from "vitest";
import { searchLocations } from "./geocoding.js";

describe("Search Resilience & Fallback", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("returns fallback results when OpenWeather API fails for a non-exact match", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("Network failure"));
    const results = await searchLocations("Sydney");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe("Sydney");
    expect(results[0].country).toBe("Australia");
  });

  it("returns empty array for very short queries", async () => {
    const results = await searchLocations("a");
    expect(results).toEqual([]);
  });

  it("returns fuzzy fallback results when API fails for a non-catalog city", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("API Down"));
    const results = await searchLocations("Beij");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe("Beijing");
  });

  it("handles API timeouts gracefully by returning fallbacks", async () => {
    global.fetch = vi.fn().mockImplementation(() => new Promise((_, reject) => {
      setTimeout(() => reject(new Error("The operation was aborted")), 100);
    }));
    const results = await searchLocations("Paris");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe("Paris");
  });

  it("returns non-catalog worldwide city results when API succeeds", async () => {
    process.env.OPENWEATHER_API_KEY = "test-key";
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ name: "Dubai", lat: 25.2048, lon: 55.2708, country: "AE" }]
    });
    
    // Dubai is NOT in the offline catalog
    const results = await searchLocations("Dubai");
    expect(results.length).toBe(1);
    expect(results[0].name).toBe("Dubai");
    expect(results[0].kind).toBe("city");
    delete process.env.OPENWEATHER_API_KEY;
  });

  it("returns non-catalog worldwide country results when API succeeds", async () => {
    process.env.OPENWEATHER_API_KEY = "test-key";
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ name: "Mexico", lat: 23.6345, lon: -102.5528, country: "MX" }]
    });
    
    // Mexico is NOT in the offline catalog
    const results = await searchLocations("Mexico");
    expect(results.length).toBe(1);
    expect(results[0].name).toBe("Mexico");
    expect(results[0].kind).toBe("country");
    delete process.env.OPENWEATHER_API_KEY;
  });

  it("prioritizes exact catalog matches when searching worldwide", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("API Down"));
    const results = await searchLocations("Tokyo");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe("Tokyo");
  });

  it("filters fallback locations correctly when API fails using multi-field matching (country)", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("API Down"));
    const results = await searchLocations("Pakistan");
    expect(results.length).toBeGreaterThan(1);
    expect(results.every(r => r.country === "Pakistan")).toBe(true);
  });

  it("filters fallback locations correctly when API fails using multi-field matching (state)", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("API Down"));
    const results = await searchLocations("Sindh");
    expect(results.length).toBe(1);
    expect(results[0].name).toBe("Karachi");
  });
});
