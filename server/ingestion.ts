import { createDemoObservation, type ObservationInput } from "./aqi.js";

const AQICN_TOKEN = process.env.AQICN_API_TOKEN;
const OPENWEATHER_KEY = process.env.OPENWEATHER_API_KEY;

type SourcePayload = Record<string, unknown>;

async function fetchJson(url: string, attempts = 2): Promise<SourcePayload> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(`Environmental API returned ${response.status}`);
      return await response.json() as SourcePayload;
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Environmental API request failed");
}

export async function fetchAqicnObservation(location: { slug: string; latitude: number; longitude: number }): Promise<ObservationInput | null> {
  if (!AQICN_TOKEN) return null;
  const payload = await fetchJson(`https://api.waqi.info/feed/geo:${location.latitude};${location.longitude}/?token=${encodeURIComponent(AQICN_TOKEN)}`);
  const data = (payload.data ?? {}) as SourcePayload;
  const iaqi = (data.iaqi ?? {}) as Record<string, { v?: number }>;
  const number = (key: string) => Number(iaqi[key]?.v ?? 0);
  const observedAt = data.time && typeof data.time === "object" && "v" in data.time ? new Date(String((data.time as { v: string }).v)) : new Date();
  return {
    locationSlug: location.slug,
    observedAt: Number.isNaN(observedAt.getTime()) ? new Date() : observedAt,
    source: "aqicn",
    aqi: Number(data.aqi ?? 0),
    pm25: number("pm25"), pm10: number("pm10"), o3: number("o3"), no2: number("no2"), so2: number("so2"), co: number("co"),
    temperature: number("t"), humidity: number("h"), pressure: number("p"), windSpeed: number("w"), windDirection: number("wd"), precipitation: number("rain"),
  };
}

export async function fetchOpenWeatherObservation(location: { slug: string; latitude: number; longitude: number }): Promise<Partial<ObservationInput> | null> {
  if (!OPENWEATHER_KEY) return null;
  const payload = await fetchJson(`https://api.openweathermap.org/data/2.5/weather?lat=${location.latitude}&lon=${location.longitude}&appid=${encodeURIComponent(OPENWEATHER_KEY)}&units=metric`);
  const main = (payload.main ?? {}) as Record<string, number>;
  const wind = (payload.wind ?? {}) as Record<string, number>;
  const rain = (payload.rain ?? {}) as Record<string, number>;
  return {
    locationSlug: location.slug,
    observedAt: new Date(Number(payload.dt ?? Date.now()) * 1000),
    source: "openweather",
    temperature: Number(main.temp ?? 0), humidity: Number(main.humidity ?? 0), pressure: Number(main.pressure ?? 0),
    windSpeed: Number(wind.speed ?? 0), windDirection: Number(wind.deg ?? 0), precipitation: Number(rain["1h"] ?? 0),
  };
}

export async function ingestObservation(location: { slug: string; latitude: number; longitude: number }): Promise<ObservationInput> {
  const fallback = createDemoObservation(location.slug);
  try {
    const [aqicn, weather] = await Promise.all([fetchAqicnObservation(location), fetchOpenWeatherObservation(location)]);
    if (!aqicn && !weather) return fallback;
    return {
      ...fallback,
      ...(aqicn ?? {}),
      ...(weather ?? {}),
      source: aqicn ? "aqicn" : "openweather",
      observedAt: aqicn?.observedAt ?? weather?.observedAt ?? fallback.observedAt,
      temperature: weather?.temperature ?? aqicn?.temperature ?? fallback.temperature,
      humidity: weather?.humidity ?? aqicn?.humidity ?? fallback.humidity,
      pressure: weather?.pressure ?? aqicn?.pressure ?? fallback.pressure,
      windSpeed: weather?.windSpeed ?? aqicn?.windSpeed ?? fallback.windSpeed,
      windDirection: weather?.windDirection ?? aqicn?.windDirection ?? fallback.windDirection,
      precipitation: weather?.precipitation ?? aqicn?.precipitation ?? fallback.precipitation,
    };
  } catch (error) {
    console.warn("[Ingestion] Live fetch failed; using cached observation:", error instanceof Error ? error.message : error);
    return fallback;
  }
}

export function validateObservation(observation: ObservationInput) {
  const numericFields = ["aqi", "pm25", "pm10", "o3", "no2", "so2", "co", "temperature", "humidity", "pressure", "windSpeed", "windDirection", "precipitation"] as const;
  const invalidFields = numericFields.filter((field) => !Number.isFinite(observation[field]));
  const stale = Date.now() - observation.observedAt.getTime() > 3 * 60 * 60 * 1000;
  const qualityStatus = invalidFields.length ? "rejected" : stale ? "stale" : "valid";
  return { isValid: invalidFields.length === 0 && !stale, invalidFields, qualityStatus } as const;
}
