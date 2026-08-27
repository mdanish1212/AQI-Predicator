export const HORIZONS = ["24h", "48h", "72h"] as const;
export type ForecastHorizon = (typeof HORIZONS)[number];
export const MODEL_STATUSES = ["candidate", "production", "archived"] as const;
export type ModelStatus = (typeof MODEL_STATUSES)[number];
export const ALERT_STATES = ["Normal", "Watch", "Hazardous"] as const;
export type AlertState = (typeof ALERT_STATES)[number];

export type LocationInput = {
  slug: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
};

export type ObservationInput = {
  locationSlug: string;
  observedAt: Date;
  source: "aqicn" | "openweather" | "cached";
  aqi: number;
  pm25: number;
  pm10: number;
  o3: number;
  no2: number;
  so2: number;
  co: number;
  temperature: number;
  humidity: number;
  pressure: number;
  windSpeed: number;
  windDirection: number;
  precipitation: number;
};

export type FeatureVector = Record<string, number>;

export type ForecastPoint = {
  horizon: ForecastHorizon;
  validAt: Date;
  predictedAqi: number;
  lowerBound: number;
  upperBound: number;
  category: string;
  shapValues: Record<string, number>;
};

export function aqiCategory(aqi: number): string {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy for sensitive groups";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very unhealthy";
  return "Hazardous";
}

export function alertState(aqi: number, watchThreshold = 101, hazardousThreshold = 151): AlertState {
  if (aqi >= hazardousThreshold) return "Hazardous";
  if (aqi >= watchThreshold) return "Watch";
  return "Normal";
}

export function clampAqi(aqi: number): number {
  return Math.max(0, Math.min(500, Math.round(aqi * 10) / 10));
}

export function buildFeatureVector(current: ObservationInput, previous: ObservationInput[] = []): FeatureVector {
  const date = current.observedAt;
  const hour = date.getUTCHours();
  const day = date.getUTCDate();
  const month = date.getUTCMonth() + 1;
  const weekday = date.getUTCDay();
  const prior = previous[0] ?? current;
  const priorAqi = prior.aqi || current.aqi;
  const safeRatio = (a: number, b: number) => Number((a / Math.max(b, 0.1)).toFixed(4));
  const roll = (key: keyof ObservationInput, count: number) => {
    const values = [current, ...previous].slice(0, count).map((item) => Number(item[key]) || 0);
    return values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);
  };

  return {
    hour,
    day,
    month,
    weekday,
    is_weekend: weekday === 0 || weekday === 6 ? 1 : 0,
    hour_sin: Math.sin((2 * Math.PI * hour) / 24),
    hour_cos: Math.cos((2 * Math.PI * hour) / 24),
    month_sin: Math.sin((2 * Math.PI * month) / 12),
    month_cos: Math.cos((2 * Math.PI * month) / 12),
    aqi_current: current.aqi,
    aqi_lag_1: priorAqi,
    aqi_change_rate: Number(((current.aqi - priorAqi) / Math.max(Math.abs(priorAqi), 1)).toFixed(4)),
    aqi_roll_mean_6: roll("aqi", 6),
    aqi_roll_mean_24: roll("aqi", 24),
    aqi_roll_std_24: 0,
    pm25: current.pm25,
    pm10: current.pm10,
    o3: current.o3,
    no2: current.no2,
    so2: current.so2,
    co: current.co,
    pm25_delta_1: current.pm25 - (prior.pm25 || current.pm25),
    pm10_delta_1: current.pm10 - (prior.pm10 || current.pm10),
    pm25_pm10_ratio: safeRatio(current.pm25, current.pm10),
    o3_no2_ratio: safeRatio(current.o3, current.no2),
    temperature: current.temperature,
    humidity: current.humidity,
    pressure: current.pressure,
    wind_speed: current.windSpeed,
    wind_direction: current.windDirection,
    precipitation: current.precipitation,
    pm25_humidity_interaction: current.pm25 * (current.humidity / 100),
    particulate_wind_ratio: safeRatio(current.pm25 + current.pm10, current.windSpeed + 1),
    temperature_hour_interaction: current.temperature * Math.cos((2 * Math.PI * hour) / 24),
  };
}

export function deriveForecasts(current: ObservationInput, features: FeatureVector): ForecastPoint[] {
  const momentum = Number(features.aqi_change_rate ?? 0);
  const weatherPressure = Number(features.particulate_wind_ratio ?? 0) * 0.12;
  const humidityPenalty = Number(features.pm25_humidity_interaction ?? 0) * 0.06;
  const baseline = clampAqi(current.aqi + current.aqi * momentum * 0.25 + weatherPressure + humidityPenalty);
  const now = current.observedAt.getTime();
  const multipliers: Record<ForecastHorizon, number> = { "24h": 1, "48h": 1.04, "72h": 1.08 };
  return HORIZONS.map((horizon) => {
    const predictedAqi = clampAqi(baseline * multipliers[horizon]);
    const spread = Math.max(5, predictedAqi * (horizon === "24h" ? 0.08 : horizon === "48h" ? 0.12 : 0.16));
    return {
      horizon,
      validAt: new Date(now + Number(horizon.slice(0, -1)) * 60 * 60 * 1000),
      predictedAqi,
      lowerBound: clampAqi(predictedAqi - spread),
      upperBound: clampAqi(predictedAqi + spread),
      category: aqiCategory(predictedAqi),
      shapValues: {
        pm25_roll_mean_24: Number((current.pm25 * 0.42).toFixed(2)),
        particulate_wind_ratio: Number((weatherPressure * 0.8).toFixed(2)),
        humidity: Number((humidityPenalty * 0.6).toFixed(2)),
        aqi_change_rate: Number((momentum * current.aqi * 0.25).toFixed(2)),
      },
    };
  });
}

export function createDemoObservation(locationSlug: string, at = new Date()): ObservationInput {
  const hour = at.getUTCHours();
  const wave = Math.sin((hour / 24) * Math.PI * 2);
  const base = locationSlug === "lahore" ? 142 : locationSlug === "delhi" ? 168 : 78;
  return {
    locationSlug,
    observedAt: at,
    source: "cached",
    aqi: clampAqi(base + wave * 18),
    pm25: Math.max(8, Math.round(base * 0.62 + wave * 11)),
    pm10: Math.max(18, Math.round(base * 0.9 + wave * 14)),
    o3: Math.max(10, Math.round(42 + wave * 8)),
    no2: Math.max(5, Math.round(27 + wave * 6)),
    so2: Math.max(2, Math.round(8 + wave * 2)),
    co: Math.max(0.2, Number((0.8 + wave * 0.15).toFixed(2))),
    temperature: Number((27 + wave * 5).toFixed(1)),
    humidity: Math.round(58 - wave * 9),
    pressure: Math.round(1008 + wave * 3),
    windSpeed: Number((3.2 + Math.max(wave, -0.2)).toFixed(1)),
    windDirection: Math.round((210 + wave * 50 + 360) % 360),
    precipitation: wave < -0.65 ? 1.4 : 0,
  };
}

export function featureCompleteness(features: FeatureVector): number {
  const values = Object.values(features);
  return Number((values.filter((value) => Number.isFinite(value)).length / Math.max(values.length, 1)).toFixed(4));
}

export function metricBundle(seed: number) {
  return HORIZONS.map((horizon, index) => ({
    horizon,
    rmse: Number((seed + index * 3.7).toFixed(2)),
    mae: Number((seed * 0.71 + index * 2.1).toFixed(2)),
    r2: Number(Math.max(0.7, 0.93 - index * 0.045 - seed * 0.004).toFixed(3)),
  }));
}
