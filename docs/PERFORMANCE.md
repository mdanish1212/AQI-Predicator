# SkyWatch Pro Performance Notes

The first-load slowdown was traced to two server-side costs rather than only the neon visual styling. The initial batched request returned the entire saved-location table after a global geocoder search had inserted many rows, and the locations, dashboard, and advisory procedures could initialize demo data concurrently.

| Measurement | Before optimization | After optimization |
|---|---:|---:|
| Saved-location response | 23.25s observed | 0.98s observed |
| Saved-location payload | oversized response; sandbox returned 502 in one trace | 9,900 bytes |
| Warm dashboard response | part of 29.02s batched request | 1.35s observed |
| Initial frontend main chunk | 1,118.60 kB | 512.71 kB |
| Recharts vendor chunk | included in initial application bundle | deferred into a separate 413.49 kB chunk |
| Test suite | 18 tests | 18 tests passing |

The fixes include lazy loading for forecast and EDA charts, manual vendor chunking, debounced city search, bounded saved-location hydration with default and recently saved sectors, memoized demo initialization, conditional demo seeding only when data is missing, bounded React Query retries, and reduced focus-driven refetching. Direct endpoint measurements were made against the running application after the final server restart.
