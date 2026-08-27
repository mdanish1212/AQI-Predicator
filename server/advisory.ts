import { invokeLLM } from "./_core/llm.js";
import type { ForecastPoint, ObservationInput } from "./aqi.js";

export async function generateForecastAdvisory(current: ObservationInput, forecasts: ForecastPoint[]) {
  const fallback = buildFallbackAdvisory(current, forecasts);
  try {
    const response = await invokeLLM({
      model: "gpt-5-mini",
      messages: [
        {
          role: "system",
          content: "You are SkyWatch Pro's air-quality advisory writer. Produce a concise, cautious, non-medical forecast summary. Do not invent measurements. Mention uncertainty and use the exact horizon labels 24h, 48h, 72h when referring to horizons.",
        },
        {
          role: "user",
          content: JSON.stringify({ current, forecasts }),
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "air_quality_advisory",
          strict: true,
          schema: {
            type: "object",
            properties: { summary: { type: "string" }, action: { type: "string" }, confidence: { type: "string" } },
            required: ["summary", "action", "confidence"],
            additionalProperties: false,
          },
        },
      },
    });
    const content = response.choices[0]?.message?.content;
    const parsed = typeof content === "string" ? JSON.parse(content) as { summary: string; action: string; confidence: string } : null;
    if (parsed?.summary && parsed.action && parsed.confidence) return parsed;
  } catch (error) {
    console.warn("[Advisory] Falling back to deterministic summary:", error instanceof Error ? error.message : error);
  }
  return fallback;
}

function buildFallbackAdvisory(current: ObservationInput, forecasts: ForecastPoint[]) {
  const peak = forecasts.reduce((best, item) => item.predictedAqi > best.predictedAqi ? item : best, forecasts[0]);
  const trend = peak.predictedAqi >= current.aqi ? "rising" : "easing";
  return {
    summary: `AQI is ${trend} from a current reading of ${Math.round(current.aqi)}. The model projects a peak near ${Math.round(peak.predictedAqi)} at the ${peak.horizon} horizon, with particulate matter and wind conditions contributing most to the outlook.`,
    action: peak.predictedAqi >= 151 ? "Limit prolonged outdoor exposure and review the next update before planning high-intensity activity." : "Continue monitoring the hourly refresh and use the forecast window with the lowest expected AQI for outdoor plans.",
    confidence: peak.upperBound - peak.lowerBound <= 20 ? "High" : peak.upperBound - peak.lowerBound <= 45 ? "Medium" : "Watch uncertainty",
  };
}
