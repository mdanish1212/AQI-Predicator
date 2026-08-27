# SkyWatch Pro — Environmental Intelligence OS

**Live Demo:** https://aqi-predicator.vercel.app/

SkyWatch Pro is a professional, cyberpunk-styled air quality forecasting platform. It provides a live, explainable signal layer for the next three days by combining real-time ingestion from AQICN and OpenWeather with multi-model predictive intelligence. The platform is built for high-performance environmental monitoring, featuring a responsive HUD interface, automated model training, and a robust alert engine.

---

## Core Features

SkyWatch Pro is designed as a complete end-to-end intelligence pipeline, from raw signal ingestion to human-readable advisories.

| Feature | Description |
|---|---|
| **Global Discovery** | Worldwide city and country search via OpenWeather geocoding with a robust offline fallback catalog. |
| **Live Ingestion** | Real-time pollutant and meteorological data collection from AQICN and OpenWeather adapters. |
| **Feature Store** | Automated engineering of time, cyclical, lag, rolling, ratio, and change-rate features for modeling. |
| **Multi-Model Intelligence** | Experimentation and promotion logic for Ridge, Random Forest, and Gradient Boosting algorithms. |
| **3-Day Forecasts** | Accurate AQI projections for 24h, 48h, and 72h horizons with confidence intervals. |
| **Explainable AI** | SHAP-style feature importance visualizations and natural-language LLM advisories. |
| **Hazard Alerts** | Operational watch system with Normal, Watch, and Hazardous states and owner notifications. |
| **Cyberpunk HUD** | A high-contrast, responsive interface designed for mission-critical environmental monitoring. |

---

## Tech Stack

The platform uses a modern, full-stack TypeScript architecture optimized for both native and serverless environments.

- **Frontend:** React 19, Tailwind CSS 4, Lucide Icons, Recharts (Lazy-loaded).
- **Backend:** Express 4, tRPC 11 (Non-batched in production).
- **Database:** Drizzle ORM, MySQL/TiDB.
- **Testing:** Vitest, production smoke tests.
- **Deployment:** Vercel Serverless Functions.

---

## Environment Variables

SkyWatch Pro requires the following environment variables for full functionality. Configure these in your hosting provider's dashboard (e.g., Vercel Project Settings).

### Required Variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | MySQL/TiDB connection string for Drizzle persistence. |
| `JWT_SECRET` | Secret key for session cookie signing. |
| `OPENWEATHER_API_KEY` | **Required for worldwide city and country search.** |

### Recommended & Optional Variables

| Variable | Purpose |
|---|---|
| `OWNER_NAME` | Display name for the project owner. |
| `VERCEL_CRON_SECRET` | Secures Vercel Cron requests for scheduled tasks. |
| `AQICN_API_TOKEN` | Live AQICN air-quality ingestion (Optional; fallback available). |

---

## Vercel Deployment

SkyWatch Pro is fully compatible with Vercel serverless hosting. Follow these steps for a successful deployment:

1. **Import Repository:** Set the project root to the repository root.
2. **Framework Preset:** Select **Vite**.
3. **Build Command:** Use `pnpm build:vercel`.
4. **Output Directory:** Set to `dist/public`.
5. **Environment Variables:** Add all required variables from the table above.
6. **Redeploy:** Ensure the `OPENWEATHER_API_KEY` is present to enable global search.

The serverless API entrypoint is located at `api/index.ts`. All `/api/*` requests are routed to this function via `vercel.json`.

---

## Local Development

To run the project locally for development and testing:

```bash
# Install dependencies
pnpm install

# Run the development server
pnpm dev

# Run the test suite
pnpm test

# Build for production
pnpm build
```

---

## Automation & Scheduling

The platform supports two scheduling models for feature engineering and model training:

- **Manus Heartbeat (Native):** Automatic authentication via the built-in SDK.
- **Vercel Cron:** Add the `VERCEL_CRON_SECRET` variable and ensure cron requests include the `Authorization: Bearer <VERCEL_CRON_SECRET>` header.

Callback routes:
- `/api/scheduled/hourly-features`
- `/api/scheduled/daily-training`

---

## Verification Checklist

After deployment, perform these checks to ensure the system is operational:

- [ ] Hit `/api/warmup` to confirm the serverless function boots.
- [ ] Hit `/api/trpc/aqi.locations` to verify the location list and database connection.
- [ ] Perform a global city search (e.g., "Dubai") to verify the OpenWeather geocoder.
- [ ] Switch between sectors and confirm the dashboard loads correctly.
- [ ] Verify that a selected location survives a page refresh.

---

## Troubleshooting

- **Search Unavailable:** Ensure the `OPENWEATHER_API_KEY` is correctly set in your environment variables.
- **400/500 Errors:** Check the Vercel logs for `ERR_MODULE_NOT_FOUND`. Ensure all local imports in the API graph use relative paths with `.js` extensions.
- **Database Connection:** Verify that your `DATABASE_URL` is accessible from the Vercel serverless environment.

---

## Author

Created and maintained as an independent project.
