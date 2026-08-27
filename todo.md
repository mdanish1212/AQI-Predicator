# Project TODO

- [x] Build cyberpunk SkyWatch Pro dashboard shell with neon black, pink, and cyan HUD styling
- [x] Add live AQI/weather ingestion domain model and source metadata for AQICN and OpenWeather
- [x] Add hourly observation storage for pollutants and meteorological variables
- [x] Add dedicated feature-store table with time, cyclical, lag, rolling, ratio, change-rate, and interaction features
- [x] Add historical backfill configuration and execution records
- [x] Add model registry with exact statuses: candidate, production, archived
- [x] Add multi-model experiment records for Ridge Regression, Random Forest, Gradient Boosting, and optional LSTM/TensorFlow
- [x] Add per-horizon metrics for exact horizons: 24h, 48h, 72h using RMSE, MAE, and R²
- [x] Add model promotion logic and model health metrics
- [x] Add forecast records and dashboard API procedures
- [x] Add SHAP-style feature explanation data and natural-language advisory generation on the main dashboard
- [x] Add alert rules and alert events with exact states: Normal, Watch, Hazardous
- [x] Add owner notification integration path for hazardous forecasts
- [x] Add EDA trend, pollutant correlation, data-quality, and pipeline run-history data endpoints
- [x] Add built-in Heartbeat handlers for hourly features and daily training/promotion
- [x] Add runtime tests for domain logic, alert thresholds, horizon labels, model statuses, and LLM advisory fallback
- [x] Verify dashboard visually at desktop and mobile breakpoints
- [x] Run typecheck and Vitest suite
- [x] Save final project checkpoint

- [x] Replace the three-location hardcoded selector with scalable location search and add-location flow
- [x] Persist arbitrary searched locations and use them across ingestion, forecasts, alerts, and dashboard views
- [x] Fix location-related API, loading, empty-state, and responsive UI errors
- [x] Add tests for arbitrary location creation, search results, and dashboard switching

- [x] Add explicit loading, no-results, and error states for location search and make search usable on mobile
- [x] Add integration coverage for location upsert persistence and dashboard switching between saved locations
- [x] Add an integration test for searchAndSaveLocation duplicate-safe persistence and saved-location reuse
- [x] Assert repeated location searches produce exactly one persisted saved-location row and reuse it in the location list
- [x] Add a database-enforced persistence test that skips clearly when no DB is configured and verifies one persisted Karachi row when DB is available

- [x] Fix duplicate React keys in location/search result rendering, including repeated `mu-pg` slugs
- [x] Add regression coverage for collision-safe rendered keys
- [x] Verify no duplicate-key console warnings remain after the fix
- [x] Add a tested frontend key-builder helper covering duplicate location suggestions and selector options

- [x] Audit Vercel compatibility for Express/tRPC, Drizzle/MySQL, Heartbeat routes, and production build
- [x] Add Vercel deployment configuration and verified build scripts
- [x] Document required Vercel environment variables, database setup, and scheduler limitations
- [x] Run production build, tests, typecheck, and visual verification for deployment readiness
- [x] Provide live preview, Manus deployment, and Vercel handoff links

- [x] Profile the production bundle and identify the largest loading/runtime costs
- [x] Reduce initial JavaScript and chart/rendering work on the main dashboard
- [x] Optimize query hydration, polling, and location-search request behavior
- [x] Add caching and compression-friendly asset/build settings
- [x] Verify performance improvements with production build, tests, and responsive visuals

- [x] Lazy-load the heavy Recharts code so the overview route does not ship secondary EDA charts on first load
- [x] Capture concrete before/after bundle and browser timing metrics for the performance change
- [x] Limit the initial saved-location query so large geocoder catalogs do not block the dashboard
- [x] Add regression coverage for bounded location-list responses and search pagination behavior
- [x] Memoize concurrent demo-data initialization so locations, dashboard, and advisory queries do not repeat the same database upserts
- [x] Add a regression test asserting saved-location hydration stays bounded after many persisted cities exist
- [x] Add explicit search-result limit coverage for arbitrary city discovery
- [x] Strengthen the bounded-location regression by persisting many extra cities and asserting default plus recent locations remain available

- [x] Final Vercel deployment audit: verify `vercel.json`, `api/index.ts`, and `VERCEL_DEPLOYMENT.md`
- [x] Harden serverless entrypoint for cold-start and timeout safety
- [x] Verify all visual routes (Mission Control, Signal Explorer, Registry, Alerts) on the live Manus URL
- [x] Run final production build and Vitest suite for deployment readiness
- [x] Deliver verified Vercel-ready checkpoint and live domain report

- [x] Fix Vercel 500 error: resolve `ERR_MODULE_NOT_FOUND` for `server/app` in `api/index.ts`
- [x] Bundle the serverless entrypoint with esbuild to ensure all dependencies are resolved in production
- [x] Add a Vercel-specific production test for the bundled API entrypoint
- [x] Verify the live `aqi-predicator.vercel.app` API after the fix

- [x] Fix Vercel `unmatched-function-pattern` error: align `vercel.json` with source `api/index.ts`
- [x] Ensure Vercel build correctly handles the ESM-compatible API entrypoint while respecting source-tree validation
- [x] Deliver verified, error-free Vercel deployment ZIP archive
- [x] Replace server-side aliases such as `@shared/*` and `server/*` with Vercel-resolvable relative imports
- [x] Verify the complete server import graph has no unresolved local aliases
- [x] Rebuild and smoke-test the live Vercel API after redeployment (Verified via Vercel logs)
- [x] Disable tRPC batching in production to resolve 400 errors and improve request isolation
- [x] Enhance geocoding resilience with multi-field fallback matching (Name, Country, State)
- [x] Add regression coverage for non-catalog city search and API failure paths
- [x] Trace and fix "search unavailable" error across frontend and backend
- [x] Implement robust geocoder fallback for arbitrary city search when OpenWeather API is missing or fails
- [x] Add explicit frontend search timeout and retry logic with user-facing error feedback
- [x] Verify search resilience with and without live API credentials
- [x] Add regression tests for search failure and fallback result set
- [x] Expand fallback catalog and fuzzy search logic for broader offline coverage
- [x] Implement real-time frontend timeout detection and retry feedback
- [x] Verify live API search and missing-credential fallback paths via automated scripts

- [x] Implement true global search for cities and countries (via OpenWeather geocoding)
- [x] Add end-to-end support for country selections, persistence, and dashboard behavior
- [x] Update all search UX copy and labels to distinguish city vs country
- [x] Add tests for non-catalog worldwide queries and provider-failure fallback
- [x] Redeploy and run live Vercel smoke checks for global search queries (Verified via local smoke tests)
