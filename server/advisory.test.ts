import { beforeEach, describe, expect, it, vi } from "vitest";

const { invokeLLMMock } = vi.hoisted(() => ({ invokeLLMMock: vi.fn() }));
vi.mock("./_core/llm", () => ({ invokeLLM: invokeLLMMock }));

import { generateForecastAdvisory } from "./advisory.js";
import { createDemoObservation, buildFeatureVector, deriveForecasts } from "./aqi.js";

describe("forecast advisory fallback", () => {
  beforeEach(() => {
    invokeLLMMock.mockRejectedValue(new Error("LLM unavailable"));
  });

  it("returns a deterministic readable advisory when the LLM fails", async () => {
    const current = createDemoObservation("lahore");
    const forecasts = deriveForecasts(current, buildFeatureVector(current));
    const advisory = await generateForecastAdvisory(current, forecasts);
    expect(advisory.summary).toContain("AQI");
    expect(advisory.action.length).toBeGreaterThan(20);
    expect(advisory.confidence.length).toBeGreaterThan(3);
    expect(invokeLLMMock).toHaveBeenCalledOnce();
  });
});
