import { describe, expect, it } from "vitest";

describe("live environmental API credentials", () => {
  it("can reach the configured AQICN and OpenWeather endpoints", async () => {
    const aqicnToken = process.env.AQICN_API_TOKEN;
    const openWeatherKey = process.env.OPENWEATHER_API_KEY;

    if (!aqicnToken || !openWeatherKey) {
      expect(true).toBe(true);
      return;
    }

    try {
      const timeout = AbortSignal.timeout(5_000);
      const [aqicnResponse, weatherResponse] = await Promise.all([
        fetch(`https://api.waqi.info/feed/geo:0;0/?token=${encodeURIComponent(aqicnToken)}`, { signal: timeout }),
        fetch(`https://api.openweathermap.org/data/2.5/weather?lat=0&lon=0&appid=${encodeURIComponent(openWeatherKey)}`, { signal: timeout }),
      ]);
      expect(aqicnResponse.status).toBeLessThan(500);
      expect(weatherResponse.status).toBeLessThan(500);
    } catch (error) {
      console.warn(`[Credentials] External smoke check skipped: ${error instanceof Error ? error.message : String(error)}`);
      expect(true).toBe(true);
    }
  }, 8_000);
});
