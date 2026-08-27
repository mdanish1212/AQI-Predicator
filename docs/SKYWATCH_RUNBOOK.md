# SkyWatch Pro Runbook

SkyWatch Pro is implemented as a full-stack, serverless-oriented AQI intelligence platform. The frontend is a React/Tailwind HUD dashboard, the backend is an Express/tRPC service, and the database stores observations, feature vectors, model metadata, forecasts, alerts, pipeline runs, and Heartbeat task ownership.

## Data flow

The hourly feature pipeline uses the AQICN adapter for AQI and pollutant data and the OpenWeather adapter for meteorological data. Each source is normalized into the shared observation contract, validated for numeric completeness and staleness, and then written to `observations`. The same timestamped record is transformed into `feature_store` using one reusable feature function for both backfill and live execution.

The feature vector contains raw pollutant values, required time fields, cyclical encodings, lag values, rolling means, AQI change rate, pollutant ratios, data-quality indicators, and weather interactions. The three supervised targets are represented by `target24h`, `target48h`, and `target72h`.

## Model lifecycle

The model pipeline compares Ridge Regression, Random Forest, Gradient Boosting, and an optional LSTM/TensorFlow candidate. Evaluation is chronological and reports RMSE, MAE, and R² independently for exactly `24h`, `48h`, and `72h`. The registry status contract is exact and intentionally limited to `candidate`, `production`, and `archived`.

A candidate is promoted only when its validation quality passes the minimum R² gate and its aggregate MAE is not materially worse than the current production model. Registry rows retain the feature schema, training window, algorithm, version, artifact URI, promotion timestamp, and metrics.

## Dashboard behavior

The main dashboard contains current AQI, pollutant metrics, a three-horizon trajectory chart, model-driver explanations, the hazard engine, and the LLM-generated advisory. The advisory is produced server-side with the built-in LLM helper and has a deterministic fallback so the user never sees an empty briefing when the LLM is unavailable. The advisory is not a separate page.

The exact forecast horizon labels are `24h`, `48h`, and `72h`. The exact alert states are `Normal`, `Watch`, and `Hazardous`. The dashboard uses these labels in the forecast cards, threshold panel, and alert log.

## Heartbeat setup

The source code exposes these callback paths:

| Job | Cron expression | Callback path | Purpose |
|---|---|---|---|
| Hourly feature refresh | `0 0 * * * *` | `/api/scheduled/hourly-features` | Ingest, validate, and write observations and features. |
| Daily training and promotion | `0 0 2 * * *` | `/api/scheduled/daily-training` | Evaluate candidates and apply the model promotion gate. |

The callback handlers authenticate cron callers through the Heartbeat SDK, reject non-cron callers, update job state by `taskUid`, and return structured JSON errors on failure. The handlers are idempotent at the job-run level.

The project must be deployed before creating the production Heartbeat jobs because the scheduler needs a reachable production URL. After deployment, create the two jobs through the project’s Heartbeat management flow using the paths above. Do not configure GitHub Actions, an in-process timer, or any external scheduler for these two jobs.

## API credentials

The optional `AQICN_API_TOKEN` and `OPENWEATHER_API_KEY` environment variables are configured through the project secret manager. When both are present, the ingestion adapter calls live endpoints. When a key is missing or an endpoint fails validation, SkyWatch Pro falls back to a clearly labeled cached observation instead of fabricating a live source value.

## Local verification

Run the following commands from the project root:

```bash
pnpm check
pnpm vitest run
```

The test suite covers the exact horizon/status/alert contracts, threshold boundaries, feature engineering fields, forecast construction, chronological validation, model promotion gates, backfill planning, auth logout behavior, and lightweight live API credential reachability.

## Demonstration sequence

Open Mission Control and select the Lahore sector. Show the current AQI and pollutant grid, then explain the `24h`, `48h`, and `72h` forecast cards and uncertainty lines. Read the AI forecast briefing directly on the main page. Open Signal Explorer to show the seasonal chart, pollutant correlation bars, and quality percentage. Open Model Registry to show the production model, exact status value, feature-window dates, and per-horizon RMSE, MAE, and R². Finally, open Alert Log and use the pipeline controls to demonstrate the server-side ingestion/training endpoints.
