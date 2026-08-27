import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";

const ForecastChart = lazy(() => import("@/components/ForecastCharts").then((module) => ({ default: module.ForecastChart })));
const EdaCharts = lazy(() => import("@/components/ForecastCharts").then((module) => ({ default: module.EdaCharts })));
import { locationOptionKey, locationSuggestionKey } from "@/lib/locationKeys";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Activity, AlertTriangle, BarChart3, BrainCircuit, ChevronRight, CloudLightning, Database, Gauge, GitBranch, Menu, RefreshCw, ShieldAlert, SlidersHorizontal, Terminal, Wind, X } from "lucide-react";

const navItems = [
  { id: "overview", label: "Mission Control", icon: Gauge },
  { id: "eda", label: "Signal Explorer", icon: BarChart3 },
  { id: "registry", label: "Model Registry", icon: GitBranch },
  { id: "alerts", label: "Alert Log", icon: ShieldAlert },
];
function formatNumber(value: number | undefined, digits = 0) { return typeof value === "number" ? value.toFixed(digits) : "—"; }
function stateColor(state: string) { return state === "Hazardous" ? "#ff4c68" : state === "Watch" ? "#ffbf4c" : "#61ffcf"; }

export default function Home() {
  const [locationSlug, setLocationSlug] = useState("lahore");
  const [activePage, setActivePage] = useState("overview");
  const [mobileNav, setMobileNav] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearchQuery(searchQuery), 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);
  const input = useMemo(() => ({ slug: locationSlug }), [locationSlug]);
  const locations = trpc.aqi.locations.useQuery(undefined, { staleTime: 300_000, refetchOnWindowFocus: false });
  const [searchTimedOut, setSearchTimedOut] = useState(false);
  const locationSearch = trpc.aqi.searchLocations.useQuery(
    { query: debouncedSearchQuery }, 
    { 
      enabled: debouncedSearchQuery.trim().length >= 2, 
      staleTime: 300_000, 
      refetchOnWindowFocus: false,
      retry: 1,
    }
  );

  useEffect(() => {
    let timer: number;
    if (locationSearch.isLoading) {
      setSearchTimedOut(false);
      timer = window.setTimeout(() => {
        if (locationSearch.isLoading) setSearchTimedOut(true);
      }, 8000);
    }
    return () => window.clearTimeout(timer);
  }, [locationSearch.isLoading]);
  const fallbackLocationOptions = [{ slug: "lahore", name: "Lahore", country: "Pakistan", kind: "city" as const }, { slug: "delhi", name: "New Delhi", country: "India", kind: "city" as const }, { slug: "seattle", name: "Seattle", country: "United States", kind: "city" as const }, { slug: "karachi-pk", name: "Karachi", country: "Pakistan", kind: "city" as const }, { slug: "islamabad-pk", name: "Islamabad", country: "Pakistan", kind: "city" as const }, { slug: "mumbai-in", name: "Mumbai", country: "India", kind: "city" as const }, { slug: "tokyo-jp", name: "Tokyo", country: "Japan", kind: "city" as const }, { slug: "london-gb", name: "London", country: "United Kingdom", kind: "city" as const }, { slug: "new-york-us", name: "New York", country: "United States", kind: "city" as const }, { slug: "sao-paulo-br", name: "São Paulo", country: "Brazil", kind: "city" as const }, { slug: "cairo-eg", name: "Cairo", country: "Egypt", kind: "city" as const }];
  const locationOptions = locations.data?.length ? locations.data : fallbackLocationOptions;
  const dashboard = trpc.aqi.dashboard.useQuery(input, { refetchInterval: 60_000, staleTime: 30_000, refetchOnWindowFocus: false });
  const advisory = trpc.aqi.advisory.useQuery(input, { refetchInterval: 300_000, staleTime: 120_000, refetchOnWindowFocus: false });
  const eda = trpc.aqi.eda.useQuery(input, { enabled: activePage === "eda" });
  const registry = trpc.aqi.registry.useQuery(undefined, { enabled: activePage === "registry" });
  const alerts = trpc.aqi.alerts.useQuery(input, { enabled: activePage === "alerts" });
  const schedules = trpc.aqi.schedules.useQuery();
  const runPipeline = trpc.aqi.runPipeline.useMutation();
  const data = dashboard.data;
  const demoCurrent = { aqi: 142, pm25: 88, pm10: 128, o3: 42, humidity: 58 };
  const demoForecast = [{ horizon: "24h", predictedAqi: 151, lowerBound: 139, upperBound: 163, category: "Unhealthy", shapValues: { pm25_roll_mean_24: 36, particulate_wind_ratio: 18, humidity: 7, aqi_change_rate: 4 } }, { horizon: "48h", predictedAqi: 157, lowerBound: 138, upperBound: 176, category: "Unhealthy", shapValues: { pm25_roll_mean_24: 42, particulate_wind_ratio: 21, humidity: 9, aqi_change_rate: 5 } }, { horizon: "72h", predictedAqi: 163, lowerBound: 137, upperBound: 189, category: "Unhealthy", shapValues: { pm25_roll_mean_24: 48, particulate_wind_ratio: 24, humidity: 11, aqi_change_rate: 6 } }];
  const current = data?.current ?? demoCurrent;
  const forecast = data?.forecasts?.length ? data.forecasts : demoForecast;
  const currentState = data?.currentAlert ?? "Watch";
  const featurePairs = forecast[0]?.shapValues ? Object.entries(forecast[0].shapValues) : [];

  return <div className="scanlines hud-grid min-h-screen text-slate-100">
    <header className="sticky top-0 z-30 border-b border-cyan-300/15 bg-[#050712]/90 backdrop-blur-xl"><div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-8"><div className="flex items-center gap-3"><button className="rounded-md border border-cyan-300/20 p-2 text-cyan-200 lg:hidden" onClick={() => setMobileNav((v) => !v)} aria-label="Open navigation">{mobileNav ? <X size={18} /> : <Menu size={18} />}</button><div className="flex h-9 w-9 items-center justify-center border border-pink-400/70 text-pink-300 shadow-[0_0_18px_rgba(255,76,181,.25)]"><CloudLightning size={20} /></div><div><div className="text-sm font-bold tracking-[0.28em] text-white">SKYWATCH<span className="neon-pink">PRO</span></div><div className="text-[9px] tracking-[0.3em] text-cyan-300/55">ENVIRONMENTAL INTELLIGENCE OS</div></div></div><div className="hidden items-center gap-5 text-[10px] uppercase tracking-[0.25em] text-slate-500 md:flex"><span className="status-dot mr-2" /> Systems online <span className="text-cyan-300/50">v2.4.1</span></div><div className="relative flex w-full items-center justify-end gap-2 sm:w-auto"><label className="hidden text-[10px] uppercase tracking-[0.22em] text-slate-500 sm:block" htmlFor="location-search">Target sector (City/Country)</label><input id="location-search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search city or country" className="w-28 border border-pink-300/25 bg-[#0b1427] px-2 py-2 text-[11px] text-pink-100 outline-none placeholder:text-slate-600 focus:border-pink-300 sm:w-36 md:w-44" />{searchQuery.trim().length >= 2 ? (
  <div className="absolute right-0 top-10 z-40 w-64 border border-pink-300/30 bg-[#0b1427] p-2 shadow-2xl">
    {locationSearch.isLoading ? (
      <div className="px-2 py-3">
        <div className="flex items-center gap-2 text-xs text-cyan-200">
          <RefreshCw size={12} className="animate-spin" />
          Searching global locations…
        </div>
        {searchTimedOut && (
          <div className="mt-2 text-[10px] text-slate-500 italic">
            Taking longer than usual. Please wait or try again.
          </div>
        )}
      </div>
    ) : locationSearch.isError ? (
      <div className="px-2 py-3">
        <div className="text-xs text-red-400">Search unavailable</div>
        <button 
          onClick={() => {
            setSearchTimedOut(false);
            locationSearch.refetch();
          }}
          className="mt-2 text-[10px] uppercase tracking-wider text-cyan-400 hover:text-cyan-300"
        >
          Try again
        </button>
      </div>
    ) : locationSearch.data?.length ? (
      locationSearch.data.map((match, index) => (
        <button 
          key={locationSuggestionKey(match, index)} 
          onClick={() => { 
            if (match.slug === "api-key-missing") return;
            setLocationSlug(match.slug); 
            setSearchQuery(""); 
          }} 
          className={`block w-full border-b border-cyan-300/10 px-2 py-2 text-left text-xs text-slate-300 last:border-0 ${match.slug === "api-key-missing" ? "cursor-default opacity-80" : "hover:bg-cyan-300/10"}`}
        >
          <div className="flex items-center justify-between">
            <div>
              <span className={match.slug === "api-key-missing" ? "text-amber-300" : "text-cyan-100"}>{match.name}</span>
              {match.kind === "city" && <span className="ml-2 text-[10px] text-slate-600">{match.country}</span>}
            </div>
            {match.slug !== "api-key-missing" && (
              <Badge className={`text-[9px] uppercase tracking-tighter ${match.kind === "country" ? "border-pink-400/30 bg-pink-400/10 text-pink-300" : "border-cyan-400/30 bg-cyan-400/10 text-cyan-300"}`}>
                {match.kind}
              </Badge>
            )}
          </div>
          {match.slug === "api-key-missing" && (
            <div className="mt-1 text-[9px] text-slate-500 leading-tight">
              Worldwide search requires an OpenWeather API key in Vercel env vars.
            </div>
          )}
        </button>
      ))
    ) : (
      <div className="px-2 py-3 text-xs text-slate-500">No matching locations found.</div>
    )}
  </div>
) : null}<select id="location" value={locationSlug} onChange={(event) => setLocationSlug(event.target.value)} className="max-w-[150px] border border-cyan-300/30 bg-[#0b1427] px-3 py-2 text-xs text-cyan-100 outline-none focus:border-cyan-200"><option value="">Select location</option>{locationOptions.map((location, index) => <option key={locationOptionKey(location, index)} value={location.slug}>{location.name} ({location.kind === "country" ? "Country" : location.country})</option>)}</select></div></div></header>
    <div className="mx-auto flex max-w-[1600px]"><aside className={`${mobileNav ? "absolute inset-x-0 top-[65px] z-20 block" : "hidden"} w-full border-b border-cyan-300/15 bg-[#070c19] p-4 lg:relative lg:top-0 lg:block lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r lg:border-cyan-300/15 lg:bg-transparent lg:p-6`}><div className="mb-7 px-3 text-[10px] uppercase tracking-[0.3em] text-slate-600">Navigation / 01</div><nav className="space-y-2">{navItems.map((item) => { const Icon = item.icon; return <button key={item.id} onClick={() => { setActivePage(item.id); setMobileNav(false); }} className={`group flex w-full items-center gap-3 border px-3 py-3 text-left text-xs tracking-wide transition ${activePage === item.id ? "border-cyan-300/45 bg-cyan-300/10 text-cyan-100 shadow-[inset_3px_0_0_#5af3ff]" : "border-transparent text-slate-500 hover:border-pink-400/25 hover:bg-pink-400/5 hover:text-slate-200"}`}><Icon size={16} className={activePage === item.id ? "text-cyan-300" : "text-slate-600 group-hover:text-pink-300"} />{item.label}<ChevronRight size={13} className="ml-auto opacity-35" /></button>; })}</nav><div className="mt-12 border-t border-cyan-300/10 pt-5"><div className="mb-3 flex items-center gap-2 text-[10px] uppercase tracking-[0.23em] text-slate-600"><Database size={13} /> Pipeline status</div><div className="hud-panel p-3"><div className="mb-2 flex items-center justify-between text-[10px] text-slate-500"><span>HEARTBEAT</span><span className="text-emerald-300">ACTIVE</span></div><div className="neon-line mb-3" /><div className="space-y-2 text-[10px] text-slate-500">{(schedules.data ?? [{ name: "hourly-features", cronExpression: "0 0 * * * *" }, { name: "daily-training", cronExpression: "0 0 2 * * *" }]).map((schedule) => <div key={schedule.name} className="flex justify-between"><span>{schedule.name}</span><span className="text-cyan-300/70">{schedule.cronExpression}</span></div>)}</div></div></div><div className="mt-8 flex items-start gap-2 text-[10px] leading-relaxed text-slate-600"><Terminal size={13} className="mt-0.5 shrink-0 text-pink-400/70" /><span>All automation uses built-in Heartbeat callbacks. No external scheduler.</span></div></aside>
    <main className="min-w-0 flex-1 px-4 py-6 lg:px-8 lg:py-8"><div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><div className="mb-2 text-[10px] uppercase tracking-[0.3em] text-pink-300/75">/ {activePage === "overview" ? "mission control" : navItems.find((item) => item.id === activePage)?.label.toLowerCase()}</div><h1 className="text-3xl font-bold tracking-tight text-white md:text-5xl">Air quality <span className="neon-cyan">forecast intelligence.</span></h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-500">A live, explainable signal layer for the next three days. Observe the present. Model the drift. Move before the air does.</p></div><Button variant="outline" onClick={() => dashboard.refetch()} className="w-fit border-cyan-300/30 bg-cyan-300/5 text-cyan-100 hover:bg-cyan-300/10 hover:text-white"><RefreshCw size={15} className={dashboard.isFetching ? "mr-2 animate-spin" : "mr-2"} /> Sync telemetry</Button></div>
      {activePage === "overview" && <Overview data={data} advisory={advisory.data} loading={dashboard.isLoading} current={current} currentState={currentState} forecast={forecast} featurePairs={featurePairs} runPipeline={runPipeline} />}{activePage === "eda" && <EdaPage data={eda.data} loading={eda.isLoading} />}{activePage === "registry" && <RegistryPage data={registry.data} loading={registry.isLoading} />}{activePage === "alerts" && <AlertsPage data={alerts.data} loading={alerts.isLoading} />}</main></div><footer className="mx-auto flex max-w-[1600px] justify-between border-t border-cyan-300/10 px-4 py-5 text-[9px] uppercase tracking-[0.22em] text-slate-700 lg:px-8"><span>SkyWatch Pro / predictive atmosphere layer</span><span>Data refresh: hourly / model refresh: daily</span></footer></div>;
}

function Overview({ data, advisory, loading, current, currentState, forecast, featurePairs, runPipeline }: any) { const chartData = forecast.map((point: any) => ({ horizon: point.horizon, aqi: Math.round(point.predictedAqi), low: Math.round(point.lowerBound), high: Math.round(point.upperBound) })); return <div className="space-y-5"><div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]"><section className="hud-panel rise-in p-5 md:p-7"><div className="mb-6 flex items-start justify-between"><div><div className="mb-2 flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-cyan-300/60"><Activity size={13} /> Live conditions / {data?.location?.name ?? "Lahore"} {data?.location?.kind && <Badge className="ml-1 text-[8px] h-3.5 px-1 border-cyan-400/20 bg-cyan-400/5 text-cyan-400/80">{data.location.kind}</Badge>}</div><div className="flex items-end gap-4"><span className="text-7xl font-bold leading-none tracking-[-0.08em] text-white md:text-8xl">{Math.round(current?.aqi ?? 0)}</span><span className="mb-2 text-sm text-slate-500">AQI<br /><span style={{ color: stateColor(currentState) }}>{currentState}</span></span></div></div><div className="text-right"><div className="mb-2 text-[10px] uppercase tracking-[0.2em] text-slate-600">Signal source</div><Badge className="border border-cyan-300/30 bg-cyan-300/10 text-cyan-200">{data?.dataQuality?.source ?? "cached"}</Badge><div className="mt-3 text-[10px] text-slate-600">updated {data?.dataQuality?.freshnessMinutes ?? 4} min ago</div></div></div><div className="grid grid-cols-2 gap-3 border-t border-cyan-300/10 pt-5 sm:grid-cols-4">{[["PM2.5", current?.pm25, "µg/m³"], ["PM10", current?.pm10, "µg/m³"], ["O₃", current?.o3, "ppb"], ["Humidity", current?.humidity, "%"]].map(([label, value, unit]) => <div key={label as string}><div className="text-[10px] uppercase tracking-[0.18em] text-slate-600">{label}</div><div className="mt-1 text-xl font-semibold text-cyan-50">{formatNumber(value as number)} <span className="text-[10px] font-normal text-slate-600">{unit}</span></div></div>)}</div></section><section className="hud-panel pulse-glow rise-in p-5 md:p-7"><div className="mb-5 flex items-center justify-between"><div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-pink-300/70"><BrainCircuit size={14} /> AI forecast briefing</div><Badge className="border border-pink-400/35 bg-pink-400/10 text-pink-200">LLM SYNTHESIS</Badge></div><div className="min-h-[130px] text-lg leading-relaxed text-slate-200">{advisory?.summary ?? "Observed AQI 142 with elevated particulate matter and light winds. The model projects a rising signal across 24h, 48h, and 72h, with uncertainty widening at the longest horizon."}</div><div className="mt-5 border-t border-pink-300/15 pt-4"><div className="mb-2 text-[10px] uppercase tracking-[0.2em] text-slate-600">Recommended posture</div><p className="text-sm leading-relaxed text-pink-100/80">{advisory?.action ?? "Limit prolonged outdoor exposure for sensitive individuals and monitor the next hourly update."}</p><div className="mt-3 text-[10px] uppercase tracking-[0.18em] text-cyan-300/60">Confidence: {advisory?.confidence ?? "Moderate"}</div></div></section></div><section className="hud-panel p-5 md:p-7"><div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><div className="text-[10px] uppercase tracking-[0.25em] text-cyan-300/60">Forecast trajectory</div><h2 className="mt-1 text-xl font-semibold text-white">Three-horizon projection</h2></div><div className="flex gap-2">{forecast.map((point: any) => <div key={point.horizon} className="border border-cyan-300/15 bg-cyan-300/5 px-3 py-2 text-center"><div className="text-[10px] uppercase tracking-[0.18em] text-slate-600">{point.horizon}</div><div className="text-lg font-bold" style={{ color: stateColor(point.predictedAqi >= 151 ? "Hazardous" : point.predictedAqi >= 101 ? "Watch" : "Normal") }}>{Math.round(point.predictedAqi)}</div></div>)}</div></div><div className="h-64 w-full">{loading ? <div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.18em] text-slate-600">Calibrating signal geometry…</div> : <Suspense fallback={<div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.18em] text-slate-600">Loading forecast chart…</div>}><ForecastChart forecast={forecast} /></Suspense>}</div><div className="mt-4 flex flex-wrap gap-5 text-[10px] uppercase tracking-[0.18em] text-slate-600"><span><i className="mr-2 inline-block h-2 w-5 bg-pink-400" /> predicted AQI</span><span><i className="mr-2 inline-block h-0.5 w-5 border-t border-dashed border-cyan-300" /> uncertainty envelope</span><span className="ml-auto">All horizons: exact labels 24h / 48h / 72h</span></div></section><div className="grid gap-5 xl:grid-cols-[.85fr_1.15fr]"><section className="hud-panel p-5 md:p-7"><div className="mb-5 flex items-center justify-between"><div><div className="text-[10px] uppercase tracking-[0.25em] text-pink-300/70">Explainability layer</div><h2 className="mt-1 text-xl font-semibold text-white">Why the model moved</h2></div><SlidersHorizontal size={17} className="text-cyan-300" /></div><div className="space-y-4">{featurePairs.map(([label, value]: [string, any]) => <div key={label}><div className="mb-1 flex justify-between text-xs"><span className="text-slate-400">{label.replaceAll("_", " ")}</span><span className={value >= 0 ? "text-pink-300" : "text-cyan-300"}>{value >= 0 ? "+" : ""}{value}</span></div><div className="h-1.5 overflow-hidden bg-slate-900"><div className={`h-full ${value >= 0 ? "bg-pink-400 shadow-[0_0_10px_#ff4cb5]" : "bg-cyan-300 shadow-[0_0_10px_#58f4ff]"}`} style={{ width: `${Math.min(100, Math.max(8, Math.abs(value) * 8))}%` }} /></div></div>)}</div><div className="mt-6 border-t border-cyan-300/10 pt-4 text-[11px] leading-relaxed text-slate-600">SHAP-style contribution values are generated per forecast horizon and translated into plain language on the main forecast briefing.</div></section><section className="hud-panel p-5 md:p-7"><div className="mb-5 flex items-center justify-between"><div><div className="text-[10px] uppercase tracking-[0.25em] text-cyan-300/60">Operational watch</div><h2 className="mt-1 text-xl font-semibold text-white">Hazard alert engine</h2></div><div className="flex items-center gap-2 text-xs" style={{ color: stateColor(currentState) }}><span className="status-dot" style={{ background: stateColor(currentState), boxShadow: `0 0 12px ${stateColor(currentState)}` }} />{currentState}</div></div><div className="border border-cyan-300/15 bg-black/20 p-4"><div className="flex items-start gap-3"><AlertTriangle size={20} className="mt-0.5" style={{ color: stateColor(currentState) }} /><div><div className="font-medium text-slate-200">{currentState === "Hazardous" ? "Hazardous conditions detected in the forecast window." : currentState === "Watch" ? "Watch conditions: elevated particulate signal detected." : "No threshold breach in the current signal."}</div><p className="mt-1 text-xs leading-relaxed text-slate-500">Threshold rules are configurable. The system logs every state transition and can notify the project owner through the built-in notification channel.</p></div></div></div><div className="mt-5 grid gap-3 sm:grid-cols-3"><div className="border-l-2 border-emerald-300/70 pl-3"><div className="text-[10px] uppercase tracking-widest text-slate-600">Normal</div><div className="mt-1 text-sm text-slate-300">0–100</div></div><div className="border-l-2 border-amber-300/70 pl-3"><div className="text-[10px] uppercase tracking-widest text-slate-600">Watch</div><div className="mt-1 text-sm text-slate-300">101–150</div></div><div className="border-l-2 border-red-400/70 pl-3"><div className="text-[10px] uppercase tracking-widest text-slate-600">Hazardous</div><div className="mt-1 text-sm text-slate-300">151+</div></div></div><div className="mt-6 flex flex-wrap gap-2"><Button size="sm" variant="outline" className="border-pink-400/30 bg-pink-400/5 text-pink-100 hover:bg-pink-400/10" onClick={() => runPipeline.mutate({ pipeline: "ingestion" })}><Wind size={14} className="mr-2" />Run ingestion</Button><Button size="sm" variant="outline" className="border-cyan-300/30 bg-cyan-300/5 text-cyan-100 hover:bg-cyan-300/10" onClick={() => runPipeline.mutate({ pipeline: "training" })}><BrainCircuit size={14} className="mr-2" />Run training</Button></div></section></div></div>; }

function EdaPage({ data, loading }: any) { return <div className="space-y-5">{loading ? <LoadingPanel /> : <><Suspense fallback={<LoadingPanel />}><EdaCharts data={data} /></Suspense><div className="hud-panel p-5 md:p-7"><div className="mb-4 flex items-center justify-between"><div><div className="text-[10px] uppercase tracking-[0.25em] text-cyan-300/60">Data quality monitor</div><h2 className="mt-1 text-xl font-semibold">Freshness and completeness</h2></div><div className="text-2xl font-bold text-cyan-200">{Math.round((data?.quality?.completeness ?? 0) * 100)}%</div></div><div className="h-2 bg-slate-900"><div className="h-full bg-cyan-300 shadow-[0_0_14px_#58f4ff]" style={{ width: `${(data?.quality?.completeness ?? 0) * 100}%` }} /></div><p className="mt-4 text-xs text-slate-500">The quality monitor tracks missingness, source freshness, and stale observations before they enter the feature store.</p></div></>}</div>; }
function RegistryPage({ data, loading }: any) { return <div className="space-y-5">{loading ? <LoadingPanel /> : <section className="hud-panel p-5 md:p-7"><div className="mb-6 flex items-end justify-between"><div><div className="text-[10px] uppercase tracking-[0.25em] text-pink-300/70">Versioned intelligence</div><h2 className="mt-1 text-2xl font-semibold">Model registry</h2></div><div className="text-right text-[10px] uppercase tracking-[0.18em] text-slate-600">Promotion policy<br /><span className="text-cyan-300/70">quality gated</span></div></div><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-b border-cyan-300/15 text-[10px] uppercase tracking-[0.18em] text-slate-600"><tr><th className="py-3">Model</th><th>Algorithm</th><th>Version</th><th>Status</th><th>Window</th></tr></thead><tbody>{(data?.models ?? []).map((model: any) => <tr key={`${model.modelName}-${model.version}`} className="border-b border-cyan-300/10"><td className="py-4 font-medium text-cyan-100">{model.modelName}</td><td className="text-slate-400">{model.algorithm}</td><td className="font-mono text-xs text-slate-500">{model.version}</td><td><span className={`border px-2 py-1 text-[10px] uppercase tracking-wider ${model.status === "production" ? "border-emerald-300/35 bg-emerald-300/10 text-emerald-200" : model.status === "candidate" ? "border-amber-300/35 bg-amber-300/10 text-amber-200" : "border-slate-400/25 bg-slate-400/10 text-slate-400"}`}>{model.status}</span></td><td className="text-xs text-slate-500">{new Date(model.trainingWindowStart).toLocaleDateString()} → {new Date(model.trainingWindowEnd).toLocaleDateString()}</td></tr>)}</tbody></table></div><div className="mt-7 grid gap-3 md:grid-cols-3">{["24h", "48h", "72h"].map((horizon) => { const metric = data?.metrics?.find((item: any) => item.horizon === horizon); return <div key={horizon} className="border border-cyan-300/15 bg-cyan-300/5 p-4"><div className="text-[10px] uppercase tracking-[0.2em] text-slate-600">{horizon} validation</div><div className="mt-3 grid grid-cols-3 gap-2 text-center"><div><div className="text-[9px] text-slate-600">RMSE</div><div className="text-lg text-pink-200">{formatNumber(metric?.rmse, 2)}</div></div><div><div className="text-[9px] text-slate-600">MAE</div><div className="text-lg text-cyan-200">{formatNumber(metric?.mae, 2)}</div></div><div><div className="text-[9px] text-slate-600">R²</div><div className="text-lg text-emerald-200">{formatNumber(metric?.r2, 3)}</div></div></div></div>; })}</div></section>}</div>; }
function AlertsPage({ data, loading }: any) { return <div className="space-y-5">{loading ? <LoadingPanel /> : <section className="hud-panel p-5 md:p-7"><div className="mb-6"><div className="text-[10px] uppercase tracking-[0.25em] text-pink-300/70">Operational history</div><h2 className="mt-1 text-2xl font-semibold">Alert event log</h2></div>{data?.length ? <div className="space-y-3">{data.map((event: any) => <div key={event.id} className="flex flex-col gap-3 border border-cyan-300/12 bg-black/15 p-4 sm:flex-row sm:items-center"><div className="flex items-center gap-3"><span className="status-dot" style={{ background: stateColor(event.state), boxShadow: `0 0 12px ${stateColor(event.state)}` }} /><span className="font-medium" style={{ color: stateColor(event.state) }}>{event.state}</span></div><div className="flex-1 text-sm text-slate-400">{event.message}</div><div className="text-xs text-slate-600">{new Date(event.createdAt).toLocaleString()}</div></div>)}</div> : <div className="border border-cyan-300/15 p-8 text-center text-sm text-slate-500">No alert transitions recorded for this sector yet.</div>}</section>}</div>; }
function LoadingPanel() { return <div className="hud-panel flex min-h-[280px] items-center justify-center text-sm tracking-[0.2em] text-cyan-300/60"><RefreshCw className="mr-3 animate-spin" size={17} /> syncing signal layer...</div>; }
