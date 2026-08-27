import { describe, expect, it } from "vitest";
import { locationOptionKey, locationSuggestionKey } from "./locationKeys";

describe("location render keys", () => {
  it("keeps repeated search suggestions unique", () => {
    const locations = [{ slug: "mu-pg", latitude: 1, longitude: 2 }, { slug: "mu-pg", latitude: 1, longitude: 2 }];
    const keys = locations.map((location, index) => locationSuggestionKey(location, index));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps repeated selector options unique", () => {
    const locations = [{ slug: "mu-pg" }, { slug: "mu-pg" }];
    const keys = locations.map((location, index) => locationOptionKey(location, index));
    expect(new Set(keys).size).toBe(keys.length);
  });
});
