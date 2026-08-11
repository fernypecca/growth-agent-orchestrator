"use client";

import { useMemo, useState } from "react";
import { readNdjson } from "@/lib/client-utils";
import type {
  Ad,
  AdCreative,
  Battlecard,
  CoverageSignal,
  CoverageSummary,
  OutboundSequence,
} from "@/lib/types";

const DEFAULT_INPUT = {
  brand: {
    name: "Fer Labs",
    positioning: "Affordable AI agents for B2B growth teams that ship in 7 days",
    usps: ["7-day setup", "no annual lock-in", "built by growth marketers"],
  },
  competitors: ["HubSpot", "Salesforce", "ClickUp"],
  industry: "sales & marketing platforms",
  persona: {
    role: "VP Sales",
    companySize: "100-500 employees",
    painPoints: ["slow rep ramp", "low reply rates on outbound"],
    channels: ["LinkedIn", "Email"],
  },
};

const STAGES = [
  { id: "intel", label: "Scrape intel", hint: "ads + news" },
  { id: "battlecards", label: "Battlecards", hint: "per competitor" },
  { id: "qc", label: "Self-review", hint: "reflection" },
  { id: "adcreative", label: "Ad creative", hint: "our brand" },
  { id: "outbound", label: "Outbound", hint: "4-step" },
] as const;

type StageId = (typeof STAGES)[number]["id"];

const STAGE_BY_STATUS: Record<string, StageId> = {
  intel: "intel",
  battlecards: "battlecards",
  "qc-battlecards": "qc",
  adcreative: "adcreative",
  outbound: "outbound",
};

const TABS = [
  { id: "overview", label: "Overview", count: null },
  { id: "intel", label: "Intelligence", count: "ads" as const },
  { id: "coverage", label: "Coverage", count: "coverage" as const },
  { id: "battlecards", label: "Battlecards", count: "battlecards" as const },
  { id: "creative", label: "Ad Creative", count: "adcreative" as const },
  { id: "outbound", label: "Outbound", count: "outbound" as const },
] as const;

type TabId = (typeof TABS)[number]["id"];

type State = {
  ads: Ad[];
  coverage: CoverageSummary[];
  battlecards: Battlecard[];
  adcreative: AdCreative[];
  sequences: OutboundSequence;
  activeStage: StageId | null;
  stageLabel: string;
  done: boolean;
  error?: string;
  loading: boolean;
};

const IDLE: State = {
  ads: [],
  coverage: [],
  battlecards: [],
  adcreative: [],
  sequences: { persona: "", steps: [] },
  activeStage: null,
  stageLabel: "",
  done: false,
  loading: false,
};

const SIGNAL_STYLES: Record<CoverageSignal, string> = {
  pricing: "bg-orange-1/10 text-orange-1",
  funding: "bg-blue-1/10 text-blue-1",
  "product-launch": "bg-violet-1/10 text-violet-1",
  layoffs: "bg-pink-1/10 text-pink-1",
  decline: "bg-pink-1/10 text-pink-1",
  growth: "bg-green-1/10 text-green-1",
  leadership: "bg-violet-1/10 text-violet-1",
  other: "bg-mist-2 text-ink-2",
};

const SIGNAL_LABEL: Record<CoverageSignal, string> = {
  pricing: "pricing",
  funding: "funding",
  "product-launch": "launch",
  layoffs: "layoffs",
  decline: "decline",
  growth: "growth",
  leadership: "leadership",
  other: "other",
};

export default function Home() {
  const [brandName, setBrandName] = useState(DEFAULT_INPUT.brand.name);
  const [positioning, setPositioning] = useState(DEFAULT_INPUT.brand.positioning);
  const [usps, setUsps] = useState(DEFAULT_INPUT.brand.usps);
  const [competitors, setCompetitors] = useState(DEFAULT_INPUT.competitors);
  const [industry, setIndustry] = useState(DEFAULT_INPUT.industry);
  const [role, setRole] = useState(DEFAULT_INPUT.persona.role);
  const [companySize, setCompanySize] = useState(DEFAULT_INPUT.persona.companySize);
  const [painPoints, setPainPoints] = useState(DEFAULT_INPUT.persona.painPoints);
  const [channels, setChannels] = useState(DEFAULT_INPUT.persona.channels);
  const [state, setState] = useState<State>(IDLE);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [configOpen, setConfigOpen] = useState(true);
  const [adFilter, setAdFilter] = useState<"all" | "Meta" | "Google">("all");

  async function run() {
    setState({ ...IDLE, loading: true });
    setActiveTab("overview");
    try {
      const res = await fetch("/api/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand: { name: brandName, positioning, usps: usps.filter(Boolean) },
          competitors: competitors.filter(Boolean),
          industry,
          persona: {
            role,
            companySize,
            painPoints: painPoints.filter(Boolean),
            channels: channels.filter(Boolean),
          },
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Request failed");
      }
      await readNdjson(res, (event) => {
        const d = event.data as never;
        setState((s) => {
          switch (event.type) {
            case "status": {
              const meta = d as { step: string; label: string };
              return {
                ...s,
                activeStage: STAGE_BY_STATUS[meta.step] ?? s.activeStage,
                stageLabel: meta.label,
              };
            }
            case "ads":
              return { ...s, ads: d as Ad[] };
            case "coverage":
              return { ...s, coverage: d as CoverageSummary[] };
            case "battlecards":
              return { ...s, battlecards: d as Battlecard[] };
            case "adcreative":
              return { ...s, adcreative: d as AdCreative[] };
            case "sequences":
              return { ...s, sequences: d as OutboundSequence };
            case "done":
              return { ...s, done: true, activeStage: null, stageLabel: "Complete" };
            case "error":
              return { ...s, error: (d as { message: string }).message, loading: false };
            default:
              return s;
          }
        });
      });
    } catch (err) {
      setState((s) => ({ ...s, error: err instanceof Error ? err.message : "Unknown error", loading: false }));
    } finally {
      setState((s) => ({ ...s, loading: false }));
    }
  }

  const stageState = (id: StageId): "done" | "active" | "pending" | "idle" => {
    if (!state.loading && !state.done) return "idle";
    if (!state.activeStage) return state.done ? "done" : "idle";
    const current = STAGES.findIndex((s) => s.id === state.activeStage);
    const index = STAGES.findIndex((s) => s.id === id);
    if (index < current) return "done";
    if (index === current) return "active";
    return "pending";
  };

  const counts = useMemo(
    () => ({
      ads: state.ads.length,
      coverage: state.coverage.length,
      battlecards: state.battlecards.length,
      adcreative: state.adcreative.length,
      outbound: state.sequences.steps?.length ?? 0,
    }),
    [state],
  );

  const loadingTab = (key: keyof typeof counts) =>
    state.loading && counts[key] === 0;

  const markdown = useMemo(() => buildMarkdown(state), [state]);
  const ready = state.done || counts.battlecards > 0;

  const filteredAds = useMemo(() => {
    if (adFilter === "all") return state.ads;
    return state.ads.filter((a) => a.platform.toLowerCase().includes(adFilter.toLowerCase()));
  }, [state.ads, adFilter]);

  return (
    <main className="min-h-screen">
      <div className="max-w-6xl mx-auto px-6">
        <header className="pt-14 pb-8 text-center">
          <p className="font-mono text-[11px] tracking-[0.3em] uppercase text-ink-2 mb-4">
            AI Agent Orchestration
          </p>
          <h1 className="text-5xl md:text-6xl font-bold tracking-tight text-ink-1 text-balance">
            Growth Agent
            <br className="hidden md:block" />
            <span className="text-gradient">Orchestrator</span>
          </h1>
          <p className="text-ink-2 text-lg mt-5 max-w-2xl mx-auto text-balance">
            Five parallel agents scrape real competitor intel, write battlecards, review
            their own work, draft your ad creative and build a ready-to-run outbound
            sequence.
          </p>
          <div className="inline-flex items-center gap-2 mt-6 font-mono text-xs text-ink-2 bg-mist rounded-full px-4 py-2">
            <span
              className={`w-2 h-2 rounded-full ${state.loading ? "bg-blue-1 pulse-dot" : state.done ? "bg-green-1" : "bg-ink-3"}`}
            />
            {state.loading ? `Streaming · ${state.stageLabel.toLowerCase()}` : state.done ? "Package ready" : "Idle"}
          </div>
        </header>

        <section className="mb-8">
          <div className="rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
            <button
              onClick={() => setConfigOpen((v) => !v)}
              className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-mist/60 transition-colors"
            >
              <span className="font-semibold text-ink-1">Run configuration</span>
              <span className="flex items-center gap-3">
                <span className="font-mono text-[10px] text-ink-3 hidden sm:block">
                  brand · competitors · persona
                </span>
                <span
                  className={`text-ink-3 transition-transform duration-300 ${configOpen ? "rotate-180" : ""}`}
                >
                  ▼
                </span>
              </span>
            </button>
            {configOpen && (
              <div className="border-t border-line px-5 py-5 bg-mist/40 fade-up">
                <div className="grid md:grid-cols-2 gap-4">
                  <Field label="Brand name">
                    <TextInput value={brandName} onChange={setBrandName} />
                  </Field>
                  <Field label="Industry">
                    <TextInput value={industry} onChange={setIndustry} />
                  </Field>
                  <Field label="Positioning">
                    <TextInput value={positioning} onChange={setPositioning} />
                  </Field>
                  <Field label="Target role">
                    <TextInput value={role} onChange={setRole} />
                  </Field>
                  <Field label="Company size">
                    <TextInput value={companySize} onChange={setCompanySize} />
                  </Field>
                  <Field label="Channels · one per line">
                    <TextArea value={channels.join("\n")} onChange={(v) => setChannels(splitLines(v))} />
                  </Field>
                  <Field label="USPs · one per line">
                    <TextArea value={usps.join("\n")} onChange={(v) => setUsps(splitLines(v))} />
                  </Field>
                  <Field label="Pain points · one per line">
                    <TextArea value={painPoints.join("\n")} onChange={(v) => setPainPoints(splitLines(v))} />
                  </Field>
                  <Field label="Competitors · one per line">
                    <TextArea value={competitors.join("\n")} onChange={(v) => setCompetitors(splitLines(v))} />
                  </Field>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 mt-5">
                  <button
                    onClick={run}
                    disabled={state.loading}
                    className="flex-1 py-3 rounded-full bg-blue-1 text-white font-semibold text-sm hover:bg-blue-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {state.loading ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Running 5 agents…
                      </>
                    ) : (
                      "Launch my GTM package →"
                    )}
                  </button>
                  <div className="flex gap-2">
                    <ExportButton
                      label="Copy Markdown"
                      onClick={() => navigator.clipboard.writeText(markdown)}
                      disabled={!ready}
                    />
                    <ExportButton
                      label="Download .md"
                      onClick={() => downloadMarkdown(markdown, brandName)}
                      disabled={!ready}
                    />
                  </div>
                </div>
                {state.error && (
                  <p className="mt-4 text-pink-1 bg-pink-1/10 border border-pink-1/20 rounded-lg p-3 text-xs">
                    {state.error}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="mb-8">
          <PipelineTracker loading={state.loading} stageState={stageState} />
        </section>

        <nav className="sticky top-0 z-20 -mx-6 px-6 py-3 bg-paper/85 backdrop-blur-xl border-b border-line">
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {TABS.map((t) => {
              const count = t.count ? counts[t.count] : null;
              const busy = t.count ? loadingTab(t.count) : false;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`shrink-0 flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "tab-active shadow-md"
                      : "text-ink-2 hover:bg-mist hover:text-ink-1"
                  }`}
                >
                  {t.label}
                  {busy && (
                    <span className="w-2 h-2 rounded-full bg-blue-1 pulse-dot" />
                  )}
                  {!busy && count !== null && count > 0 && (
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                        isActive ? "bg-white/20" : "bg-mist-2 text-ink-2"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                  {isActive && state.loading && (
                    <span className="font-mono text-[10px] text-blue-2 pulse-dot">live</span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        <section className="py-8 min-h-[50vh]">
          {activeTab === "overview" && (
            <OverviewTab
              counts={counts}
              loading={state.loading}
              done={state.done}
              stageState={stageState}
              state={state}
              onRun={run}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === "intel" && (
            <TabPane title="Competitor ad intelligence" loading={loadingTab("ads")} count={counts.ads}>
              <FilterTabs value={adFilter} onChange={setAdFilter} />
              <div className="grid md:grid-cols-2 gap-4">
                {filteredAds.map((ad, i) => (
                  <AdCard key={i} ad={ad} index={i} />
                ))}
              </div>
            </TabPane>
          )}
          {activeTab === "coverage" && (
            <TabPane title="Media coverage" loading={loadingTab("coverage")} count={counts.coverage}>
              <div className="space-y-4">
                {state.coverage.map((c, i) => (
                  <CoverageCard key={i} c={c} index={i} />
                ))}
              </div>
            </TabPane>
          )}
          {activeTab === "battlecards" && (
            <TabPane title="Battlecards" loading={loadingTab("battlecards")} count={counts.battlecards}>
              <div className="grid md:grid-cols-2 gap-4">
                {state.battlecards.map((c, i) => (
                  <BattlecardCard key={i} c={c} index={i} />
                ))}
              </div>
            </TabPane>
          )}
          {activeTab === "creative" && (
            <TabPane title="Your ad creative" loading={loadingTab("adcreative")} count={counts.adcreative}>
              <div className="space-y-8">
                {(["Meta", "Google"] as const).map((platform) => {
                  const list = state.adcreative.filter((a) => a.platform === platform);
                  if (list.length === 0) return null;
                  return (
                    <div key={platform}>
                      <h3 className="font-mono text-xs uppercase tracking-widest text-ink-3 mb-3">
                        {platform} · {list.length} ads
                      </h3>
                      <div className="grid md:grid-cols-2 gap-4">
                        {list.map((a, i) => (
                          <AdCreativeCard key={i} a={a} index={i} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </TabPane>
          )}
          {activeTab === "outbound" && (
            <TabPane title="Outbound sequence" loading={loadingTab("outbound")} count={counts.outbound}>
              {state.sequences.steps?.length ? (
                <div className="rounded-2xl border border-line bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                  <div className="flex items-center justify-between mb-5">
                    <h3 className="font-semibold text-ink-1">{state.sequences.persona}</h3>
                    <span className="font-mono text-[10px] text-ink-3">
                      {state.sequences.steps.length} steps
                    </span>
                  </div>
                  <div className="space-y-6">
                    {state.sequences.steps.map((s, i) => (
                      <div key={i} className="fade-up" style={{ animationDelay: `${i * 60}ms` }}>
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 shrink-0 w-6 h-6 rounded-full bg-mist-2 text-ink-2 font-mono text-[11px] flex items-center justify-center">
                            {i + 1}
                          </span>
                          <div>
                            <p className="font-mono text-[10px] uppercase tracking-widest text-blue-1">
                              {s.purpose}
                            </p>
                            {s.subject && (
                              <p className="text-sm font-semibold text-ink-1 mt-1">
                                Subject: {s.subject}
                              </p>
                            )}
                            <p className="text-sm text-ink-2 whitespace-pre-wrap mt-1">{s.body}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </TabPane>
          )}
        </section>

        <footer className="pt-8 pb-10 border-t border-line text-xs text-ink-3 flex flex-wrap gap-4 justify-between">
          <p>Each worker runs on Claude · structured JSON · self-review pass on key deliverables.</p>
          <p className="font-mono">data: real scrapes · coverage: RSS · battlecards: LLM</p>
        </footer>
      </div>
    </main>
  );
}

type Counts = {
  ads: number;
  coverage: number;
  battlecards: number;
  adcreative: number;
  outbound: number;
};

function OverviewTab({
  counts,
  loading,
  done,
  stageState,
  state,
  onRun,
  onNavigate,
}: {
  counts: Counts;
  loading: boolean;
  done: boolean;
  stageState: (id: StageId) => "done" | "active" | "pending" | "idle";
  state: State;
  onRun: () => void;
  onNavigate: (tab: TabId) => void;
}) {
  const kpis = [
    { label: "Ads scraped", value: counts.ads, tab: "intel" as TabId },
    { label: "Coverage signals", value: counts.coverage, tab: "coverage" as TabId },
    { label: "Battlecards", value: counts.battlecards, tab: "battlecards" as TabId },
    { label: "Ad creative", value: counts.adcreative, tab: "creative" as TabId },
    { label: "Sequence steps", value: counts.outbound, tab: "outbound" as TabId },
  ];
  const anyData = kpis.some((k) => k.value > 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {kpis.map((k, i) => (
          <button
            key={k.label}
            onClick={() => k.value > 0 && onNavigate(k.tab)}
            className="fade-up text-left rounded-2xl border border-line bg-white p-4 lift"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            {loading && k.value === 0 ? (
              <SkeletonLine className="h-8 w-12" />
            ) : (
              <p className="text-3xl font-bold tracking-tight text-ink-1">
                {k.value}
              </p>
            )}
            <p className="text-xs text-ink-2 mt-1">{k.label}</p>
            {loading && k.value === 0 && (
              <p className="font-mono text-[9px] text-blue-1 flex items-center gap-1 mt-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-1 pulse-dot" /> streaming
              </p>
            )}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-line bg-white p-5 fade-up" style={{ animationDelay: "300ms" }}>
        <PipelineTracker loading={loading} stageState={stageState} />
      </div>

      {!anyData && !loading && (
        <div className="text-center py-16 fade-up" style={{ animationDelay: "350ms" }}>
          <p className="text-5xl mb-4">◌</p>
          <h2 className="text-2xl font-bold text-ink-1">Nothing running yet</h2>
          <p className="text-ink-2 mt-2 max-w-md mx-auto">
            Configure your brand and competitors, then launch. Results stream in live —
            watch each agent complete in the pipeline above.
          </p>
          <button
            onClick={onRun}
            className="mt-6 px-6 py-3 rounded-full bg-blue-1 text-white font-semibold text-sm hover:bg-blue-2 transition-colors"
          >
            Launch my GTM package →
          </button>
        </div>
      )}

      {done && (
        <div className="fade-up rounded-2xl bg-green-1/10 border border-green-1/20 p-5 flex items-center gap-3" style={{ animationDelay: "380ms" }}>
          <span className="w-8 h-8 rounded-full bg-green-1 text-white flex items-center justify-center">✓</span>
          <div>
            <p className="font-semibold text-ink-1">Package ready</p>
            <p className="text-sm text-ink-2">
              {counts.ads} ads, {counts.coverage} coverage signals, {counts.battlecards} battlecards,
              {counts.adcreative} creatives and a {counts.outbound}-step sequence. Jump to any tab.
            </p>
          </div>
        </div>
      )}

      {state.battlecards.length > 0 && (
        <div className="fade-up" style={{ animationDelay: "400ms" }}>
          <SectionLabel>Top battlecard angle</SectionLabel>
          <div className="grid md:grid-cols-3 gap-3">
            {state.battlecards.map((b, i) => (
              <div key={i} className="rounded-2xl border border-line bg-white p-4 lift">
                <p className="font-semibold text-ink-1 text-sm">{b.competitor}</p>
                <p className="text-xs text-ink-2 mt-1 line-clamp-3">{b.messagingAngle}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {state.coverage.length > 0 && (
        <div className="fade-up" style={{ animationDelay: "450ms" }}>
          <SectionLabel>Latest signals</SectionLabel>
          <div className="flex flex-wrap gap-2">
            {state.coverage.map((c, i) => (
              <span key={i} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs text-ink-2 flex items-center gap-2">
                <span className={`w-1.5 h-1.5 rounded-full ${SIGNAL_STYLES[c.signal]}`} />
                {c.competitor} · {SIGNAL_LABEL[c.signal] ?? "other"}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h3 className="font-mono text-xs uppercase tracking-widest text-ink-3 mb-3">{children}</h3>;
}

function PipelineTracker({
  loading,
  stageState,
}: {
  loading: boolean;
  stageState: (id: StageId) => "done" | "active" | "pending" | "idle";
}) {
  return (
    <div className="flex items-start justify-between gap-2">
      {STAGES.map((s, i) => {
        const st = stageState(s.id);
        return (
          <div key={s.id} className="flex-1 flex items-start gap-2">
            <div className="flex flex-col gap-1 min-w-0">
              <div
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 transition-all duration-300 ${
                  st === "active"
                    ? "border-blue-1/40 bg-blue-1/10"
                    : st === "done"
                      ? "border-green-1/40 bg-green-1/10"
                      : "border-line bg-white"
                }`}
              >
                <span
                  className={`text-xs ${
                    st === "active"
                      ? "text-blue-1"
                      : st === "done"
                        ? "text-green-1"
                        : st === "pending"
                          ? "text-ink-3"
                          : "text-ink-3"
                  }`}
                >
                  {st === "done" ? (
                    "✓"
                  ) : st === "active" ? (
                    loading ? (
                      <span className="w-3 h-3 border-2 border-blue-1 border-t-transparent rounded-full inline-block animate-spin align-[-2px]" />
                    ) : (
                      "✓"
                    )
                  ) : (
                    String(i + 1)
                  )}
                </span>
                <span
                  className={`text-xs font-medium hidden sm:block ${
                    st === "active"
                      ? "text-blue-1"
                      : st === "done"
                        ? "text-green-1"
                        : "text-ink-2"
                  }`}
                >
                  {s.label}
                </span>
              </div>
              <span className="font-mono text-[9px] text-ink-3 hidden md:block pl-3">
                {s.hint}
              </span>
            </div>
            {i < STAGES.length - 1 && (
              <div
                className={`mt-3 flex-1 h-0.5 rounded-full transition-colors duration-500 ${st === "done" ? "bg-green-1/60" : "bg-mist-2"}`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function TabPane({
  title,
  loading,
  count,
  children,
}: {
  title: string;
  loading: boolean;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="fade-up">
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-xl font-bold text-ink-1">{title}</h2>
        {count > 0 && (
          <span className="font-mono text-[10px] text-ink-2 px-1.5 py-0.5 rounded bg-mist">
            {count}
          </span>
        )}
      </div>
      {loading ? (
        <SkeletonGrid />
      ) : count === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-mist/40 p-10 text-center text-sm text-ink-3">
          No data yet — run the pipeline to populate this tab.
        </div>
      ) : (
        children
      )}
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid md:grid-cols-2 gap-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="rounded-2xl border border-line bg-white p-4 space-y-3">
          <SkeletonLine className="h-4 w-24" />
          <SkeletonLine className="h-5 w-3/4" />
          <SkeletonLine className="h-4 w-full" />
          <SkeletonLine className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

function SkeletonLine({ className = "h-4 w-full" }: { className?: string }) {
  return <div className={`shimmer rounded-full ${className}`} />;
}

function AdCard({ ad, index }: { ad: Ad; index: number }) {
  return (
    <div
      className="fade-up rounded-2xl border border-line bg-white p-4 lift"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="flex justify-between items-center mb-2 gap-2">
        <span className="font-semibold text-ink-1 text-sm truncate">{ad.competitor}</span>
        <SourceBadge source={ad.source} />
      </div>
      <p className="text-blue-1 text-sm font-medium">{ad.headline}</p>
      {ad.body.map((b, j) => (
        <p key={j} className="text-ink-2 text-sm mt-1">{b}</p>
      ))}
      <p className="font-mono text-[10px] text-ink-3 mt-3">
        {ad.platform} · {ad.spendRange ?? "spend n/a"}
      </p>
    </div>
  );
}

function CoverageCard({ c, index }: { c: CoverageSummary; index: number }) {
  return (
    <div
      className="fade-up rounded-2xl border border-line bg-white p-4 lift"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="font-semibold text-ink-1">{c.competitor}</h3>
        <span className={`px-2 py-0.5 rounded-full font-mono text-[10px] uppercase ${SIGNAL_STYLES[c.signal] ?? SIGNAL_STYLES.other}`}>
          {SIGNAL_LABEL[c.signal] ?? "other"}
        </span>
      </div>
      <p className="text-ink-2 text-sm">{c.summary}</p>
      <ul className="mt-3 space-y-1">
        {c.items.map((it, j) => (
          <li key={j} className="text-xs text-ink-3">
            <a
              href={it.url}
              target="_blank"
              rel="noreferrer"
              className="text-blue-1 hover:underline underline-offset-2"
            >
              {it.title}
            </a>{" "}
            — {it.source}
          </li>
        ))}
      </ul>
    </div>
  );
}

function BattlecardCard({ c, index }: { c: Battlecard; index: number }) {
  return (
    <div
      className="fade-up rounded-2xl border border-line bg-white p-5 flex flex-col gap-3 lift"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-ink-1 text-lg">{c.competitor}</h3>
        <span className="font-mono text-[9px] uppercase text-ink-3">battlecard</span>
      </div>
      <p className="text-xs text-ink-3">
        Their position: <span className="text-ink-2">{c.positioning}</span>
      </p>
      <div className="rounded-xl bg-blue-1/10 border border-blue-1/15 px-3 py-2">
        <p className="font-mono text-[9px] uppercase tracking-widest text-blue-1 mb-1">Our angle</p>
        <p className="text-sm text-ink-1">{c.messagingAngle}</p>
      </div>
      <TagBlock label="Their weaknesses" items={c.weaknesses} tone="pink" />
      <TagBlock label="Our proof" items={c.proofPoints} tone="green" />
      <TagBlock label="Counter-narratives" items={c.counterNarratives} tone="gray" />
    </div>
  );
}

function AdCreativeCard({ a, index }: { a: AdCreative; index: number }) {
  const [copied, setCopied] = useState(false);
  const text = `${a.hook}\n\n${a.body.join("\n")}\n\nCTA: ${a.cta}`;
  return (
    <div
      className="fade-up rounded-2xl border border-line bg-white p-4 flex flex-col gap-2 lift"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-widest text-violet-1">{a.channel}</span>
        <button
          onClick={() => {
            navigator.clipboard.writeText(text).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="font-mono text-[10px] text-ink-3 hover:text-blue-1"
        >
          {copied ? "copied ✓" : "copy"}
        </button>
      </div>
      <p className="text-ink-1 font-medium">{a.hook}</p>
      {a.body.map((b, j) => (
        <p key={j} className="text-sm text-ink-2">{b}</p>
      ))}
      <div className="flex items-center justify-between mt-1">
        <span className="rounded-full bg-blue-1/10 text-blue-1 px-2.5 py-0.5 text-[11px] font-semibold">
          {a.cta}
        </span>
        <span className="font-mono text-[9px] text-ink-3 max-w-[45%] truncate" title={a.angle}>
          {a.angle}
        </span>
      </div>
    </div>
  );
}

function TagBlock({ label, items, tone }: { label: string; items: string[]; tone: "pink" | "green" | "gray" }) {
  if (!items.length) return null;
  const styles = {
    pink: "text-pink-1",
    green: "text-green-1",
    gray: "text-ink-2",
  }[tone];
  return (
    <div>
      <p className="font-mono text-[9px] uppercase tracking-widest text-ink-3 mb-1">{label}</p>
      <ul className="space-y-1">
        {items.map((it, i) => (
          <li key={i} className={`text-xs ${styles}`}>· {it}</li>
        ))}
      </ul>
    </div>
  );
}

function SourceBadge({ source }: { source: string }) {
  const color: Record<string, string> = {
    "meta-api": "bg-violet-1/10 text-violet-1",
    "meta-scraper": "bg-orange-1/10 text-orange-1",
    "meta-cache": "bg-blue-1/10 text-blue-1",
    "google-ctc": "bg-blue-1/10 text-blue-1",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full font-mono text-[9px] uppercase ${color[source] ?? "bg-mist-2 text-ink-3"}`}>
      {source}
    </span>
  );
}

function FilterTabs({ value, onChange }: { value: "all" | "Meta" | "Google"; onChange: (v: "all" | "Meta" | "Google") => void }) {
  const tabs: ("all" | "Meta" | "Google")[] = ["all", "Meta", "Google"];
  return (
    <div className="flex gap-1 mb-4">
      {tabs.map((t) => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            value === t
              ? "bg-ink-1 text-white"
              : "bg-mist text-ink-2 hover:bg-mist-2 hover:text-ink-1"
          }`}
        >
          {t === "all" ? "All" : t}
        </button>
      ))}
    </div>
  );
}

function ExportButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-4 py-3 rounded-full border border-line bg-white text-xs font-medium text-ink-2 hover:text-ink-1 hover:border-ink-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {label}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs text-ink-2">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

const inputCls =
  "w-full bg-white border border-line rounded-xl px-3 py-2 text-sm text-ink-1 focus:outline-none focus:border-blue-1 focus:ring-2 focus:ring-blue-1/20 transition-shadow placeholder:text-ink-3";

function TextInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />;
}

function TextArea({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rows={3}
      className={`${inputCls} resize-none`}
    />
  );
}

function splitLines(v: string): string[] {
  return v
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildMarkdown(s: State): string {
  const lines: string[] = [];
  lines.push("# Growth Agent Orchestrator — Output");
  lines.push("");

  if (s.coverage.length) {
    lines.push("## Media coverage");
    for (const c of s.coverage) {
      lines.push(`### ${c.competitor}`);
      lines.push(`Signal: ${c.signal}`);
      lines.push(c.summary);
      for (const it of c.items) lines.push(`- ${it.title} — ${it.source}`);
      lines.push("");
    }
  }
  if (s.battlecards.length) {
    lines.push("## Battlecards");
    for (const c of s.battlecards) {
      lines.push(`### ${c.competitor}`);
      lines.push(`Their position: ${c.positioning}`);
      lines.push(`Our angle: ${c.messagingAngle}`);
      lines.push(`Weaknesses: ${c.weaknesses.join("; ")}`);
      lines.push(`Proof: ${c.proofPoints.join("; ")}`);
      lines.push(`Counter-narratives:`);
      for (const cn of c.counterNarratives) lines.push(`- ${cn}`);
      lines.push("");
    }
  }
  if (s.adcreative.length) {
    lines.push("## Ad creative (our brand)");
    for (const a of s.adcreative) {
      lines.push(`### [${a.platform}] ${a.channel}`);
      lines.push(`Angle: ${a.angle}`);
      lines.push(a.hook);
      lines.push(...a.body);
      lines.push(`CTA: ${a.cta}`);
      lines.push("");
    }
  }
  if (s.sequences.steps?.length) {
    lines.push("## Outbound sequence");
    lines.push(s.sequences.persona);
    lines.push("");
    for (const [i, st] of s.sequences.steps.entries()) {
      lines.push(`### Step ${i + 1} — ${st.purpose}`);
      if (st.subject) lines.push(`Subject: ${st.subject}`);
      lines.push(st.body);
      lines.push("");
    }
  }
  if (s.ads.length) {
    lines.push("## Competitor ad intelligence");
    for (const ad of s.ads) {
      lines.push(`- [${ad.platform}] ${ad.competitor}: ${ad.headline}`);
    }
  }
  return lines.join("\n");
}

function downloadMarkdown(markdown: string, name: string) {
  const blob = new Blob([markdown], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-gtm-package.md`;
  a.click();
  URL.revokeObjectURL(url);
}
