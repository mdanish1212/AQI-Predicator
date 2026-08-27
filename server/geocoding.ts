import { createDemoObservation } from "./aqi.js";

const OPENWEATHER_KEY = process.env.OPENWEATHER_API_KEY;

export type LocationSearchResult = {
  slug: string;
  name: string;
  country: string;
  state?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  kind: "city" | "country";
};

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
}

export const fallbackLocations: LocationSearchResult[] = [
  { slug: "karachi-pk", name: "Karachi", country: "Pakistan", state: "Sindh", latitude: 24.8607, longitude: 67.0011, timezone: "Asia/Karachi", kind: "city" },
  { slug: "lahore", name: "Lahore", country: "Pakistan", state: "Punjab", latitude: 31.5204, longitude: 74.3587, timezone: "Asia/Karachi", kind: "city" },
  { slug: "islamabad-pk", name: "Islamabad", country: "Pakistan", state: "Islamabad Capital Territory", latitude: 33.6844, longitude: 73.0479, timezone: "Asia/Karachi", kind: "city" },
  { slug: "mumbai-in", name: "Mumbai", country: "India", state: "Maharashtra", latitude: 19.076, longitude: 72.8777, timezone: "Asia/Kolkata", kind: "city" },
  { slug: "delhi", name: "New Delhi", country: "India", state: "Delhi", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata", kind: "city" },
  { slug: "tokyo-jp", name: "Tokyo", country: "Japan", state: "Tokyo", latitude: 35.6762, longitude: 139.6503, timezone: "Asia/Tokyo", kind: "city" },
  { slug: "london-gb", name: "London", country: "United Kingdom", state: "England", latitude: 51.5072, longitude: -0.1276, timezone: "Europe/London", kind: "city" },
  { slug: "new-york-us", name: "New York", country: "United States", state: "New York", latitude: 40.7128, longitude: -74.006, timezone: "America/New_York", kind: "city" },
  { slug: "seattle", name: "Seattle", country: "United States", state: "Washington", latitude: 47.6062, longitude: -122.3321, timezone: "America/Los_Angeles", kind: "city" },
  { slug: "sao-paulo-br", name: "São Paulo", country: "Brazil", state: "São Paulo", latitude: -23.5505, longitude: -46.6333, timezone: "America/Sao_Paulo", kind: "city" },
  { slug: "cairo-eg", name: "Cairo", country: "Egypt", state: "Cairo Governorate", latitude: 30.0444, longitude: 31.2357, timezone: "Africa/Cairo", kind: "city" },
  { slug: "paris-fr", name: "Paris", country: "France", state: "Île-de-France", latitude: 48.8566, longitude: 2.3522, timezone: "Europe/Paris", kind: "city" },
  { slug: "berlin-de", name: "Berlin", country: "Germany", state: "Berlin", latitude: 52.52, longitude: 13.405, timezone: "Europe/Berlin", kind: "city" },
  { slug: "beijing-cn", name: "Beijing", country: "China", state: "Beijing", latitude: 39.9042, longitude: 116.4074, timezone: "Asia/Shanghai", kind: "city" },
  { slug: "sydney-au", name: "Sydney", country: "Australia", state: "New South Wales", latitude: -33.8688, longitude: 151.2093, timezone: "Australia/Sydney", kind: "city" },
  { slug: "dubai-ae", name: "Dubai", country: "United Arab Emirates", state: "Dubai", latitude: 25.2048, longitude: 55.2708, timezone: "Asia/Dubai", kind: "city" },
  { slug: "toronto-ca", name: "Toronto", country: "Canada", state: "Ontario", latitude: 43.6532, longitude: -79.3832, timezone: "America/Toronto", kind: "city" },
  { slug: "pakistan", name: "Pakistan", country: "Pakistan", latitude: 30.3753, longitude: 69.3451, timezone: "Asia/Karachi", kind: "country" },
  { slug: "india", name: "India", country: "India", latitude: 20.5937, longitude: 78.9629, timezone: "Asia/Kolkata", kind: "country" },
  { slug: "united-states", name: "United States", country: "United States", latitude: 37.0902, longitude: -95.7129, timezone: "America/Chicago", kind: "country" },
  { slug: "china", name: "China", country: "China", latitude: 35.8617, longitude: 104.1954, timezone: "Asia/Shanghai", kind: "country" },
  { slug: "brazil", name: "Brazil", country: "Brazil", latitude: -14.235, longitude: -51.9253, timezone: "America/Sao_Paulo", kind: "country" },
  { slug: "united-kingdom", name: "United Kingdom", country: "United Kingdom", latitude: 55.3781, longitude: -3.436, timezone: "Europe/London", kind: "country" },
  { slug: "france", name: "France", country: "France", latitude: 46.2276, longitude: 2.2137, timezone: "Europe/Paris", kind: "country" },
  { slug: "germany", name: "Germany", country: "Germany", latitude: 51.1657, longitude: 10.4515, timezone: "Europe/Berlin", kind: "country" },
  { slug: "australia", name: "Australia", country: "Australia", latitude: -25.2744, longitude: 133.7751, timezone: "Australia/Sydney", kind: "country" },
  { slug: "canada", name: "Canada", country: "Canada", latitude: 56.1304, longitude: -106.3468, timezone: "America/Toronto", kind: "country" },
  { slug: "uae", name: "United Arab Emirates", country: "United Arab Emirates", latitude: 23.4241, longitude: 53.8478, timezone: "Asia/Dubai", kind: "country" },
];

export function getFallbackLocations() { return [...fallbackLocations]; }

export async function searchLocations(query: string, limit = 8): Promise<LocationSearchResult[]> {
  const normalized = query.trim();
  if (normalized.length < 2) return [];

  // 1. Check offline catalog first for speed and reliability
  const lower = normalized.toLowerCase();
  const offlineMatches = fallbackLocations.filter((location) => 
    location.name.toLowerCase().includes(lower) || 
    location.country.toLowerCase().includes(lower) || 
    (location.state && location.state.toLowerCase().includes(lower))
  );
  
  // If we have an exact match in the catalog, prioritize it
  const exact = offlineMatches.find(l => l.name.toLowerCase() === lower || `${l.name}, ${l.country}`.toLowerCase() === lower);
  if (exact) return [exact, ...offlineMatches.filter(l => l.slug !== exact.slug)].slice(0, limit);

  // 2. If no exact offline match and API key is present, try OpenWeather
  const effectiveKey = OPENWEATHER_KEY || process.env.OPENWEATHER_API_KEY;
  if (effectiveKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(`https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(normalized)}&limit=${Math.min(limit, 5)}&appid=${encodeURIComponent(effectiveKey)}`, { signal: controller.signal });
      clearTimeout(timeout);
      
      if (response.ok) {
        const results = await response.json() as Array<{ name: string; lat: number; lon: number; country: string; state?: string }>;
        if (results.length) {
          const unique = new Map<string, LocationSearchResult>();
          for (const result of results) {
            // OpenWeather direct geocoding returns results that can be either cities or countries.
            // A country result typically has no state and the name matches either the country name or code.
            // OpenWeather direct geocoding returns results that can be either cities or countries.
            // A country result typically has no state and the name matches the country name or code.
            // OpenWeather direct geocoding returns results that can be either cities or countries.
            // A country result typically has no state and the name is either the country name or matches the code.
            const isCountry = !result.state && (
              result.name.toLowerCase() === result.country.toLowerCase() || 
              (result.name.length <= 3 && result.name.toUpperCase() === result.country.toUpperCase()) ||
              // Common case: Name is "Canada", Country is "CA"
              (result.name.length > 3 && query.toLowerCase().includes(result.name.toLowerCase()) && !result.state)
            );
            const location: LocationSearchResult = { 
              slug: isCountry ? slugify(result.name) : `${slugify(result.name)}-${result.country.toLowerCase()}`, 
              name: result.name, 
              country: result.country, 
              state: result.state, 
              latitude: result.lat, 
              longitude: result.lon,
              kind: isCountry ? "country" : "city"
            };
            unique.set(`${location.slug}:${location.latitude.toFixed(4)}:${location.longitude.toFixed(4)}`, location);
          }
          return Array.from(unique.values()).slice(0, limit);
        }
      }
    } catch (error) {
      console.warn("[Geocoding] OpenWeather search failed; falling back to offline catalog:", error instanceof Error ? error.message : error);
    }
  } else {
    console.info("[Geocoding] No OPENWEATHER_API_KEY; search is limited to offline catalog.");
  }

  // 3. Final fallback to offline catalog matches
  if (offlineMatches.length === 0 && !effectiveKey) {
    // If no matches and no key, return a special entry to inform the user
    return [{
      slug: "api-key-missing",
      name: "Global search requires API key",
      country: "Configuration Required",
      latitude: 0,
      longitude: 0,
      kind: "city"
    }];
  }
  
  return offlineMatches.slice(0, limit);
}

export function normalizeLocation(input: LocationSearchResult): LocationSearchResult {
  return { ...input, slug: input.slug || `${slugify(input.name)}-${input.country.toLowerCase()}` };
}

export function locationDemoObservation(input: LocationSearchResult) {
  return createDemoObservation(input.slug);
}
