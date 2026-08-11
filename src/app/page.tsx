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
  { id: "qc", label: "Self-review", hint: "reflection pass" },
  { id: "adcreative", label: "Ad creative", hint: "our brand" },
  { id: "outbound", label: "Outbound", hint: "4-step sequence" },
] as const;

type StageId = (typeof STAGES)[number]["id"];

const STAGE_BY_STATUS: Record<string, StageId> = {
  intel: "intel",
  battlecards: "battlecards",
  "qc-battlecards": "qc",
  adcreative: "adcreative",
  outbound: "outbound",
};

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
  pricing: "bg-amber-400/15 text-amber-300 border-amber-400/30",
  funding: "bg-emerald-400/15 text-emerald-300 border-emerald-400/30",
  "product-launch": "bg-sky-400/15 text-sky-300 border-sky-400/30",
  layoffs: "bg-rose-400/15 text-rose-300 border-rose-400/30",
  decline: "bg-rose-400/15 text-rose-300 border-rose-400/30",
  growth: "bg-emerald-400/15 text-emerald-300 border-emerald-400/30",
  leadership: "bg-violet-400/15 text-violet-300 border-violet-400/30",
  other: "bg-slate-400/10 text-slate-300 border-slate-500/30",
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
  const [adFilter, setAdFilter] = useState<"all" | "Meta" | "Google">("all");

  async function run() {
    setState({ ...IDLE, loading: true });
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
              return {
                ...s,
                error: (d as { message: string }).message,
                loading: false,
              };
            default:
              return s;
          }
        });
      });
    } catch (err) {
      setState((s) => ({
        ...s,
        error: err instanceof Error ? err.message : "Unknown error",
        loading: false,
      }));
    } finally {
      setState((s) => ({ ...s, loading: false }));
    }
  }

  const stageState = (id: StageId): "done" | "active" | "pending" | "idle" => {
    if (!state.loading && !state.done) return "idle";
    if (!state.activeStage) return state.done ? "done" : "idle";
    const current = STAGES.findIndex((s) => s.id === state.activeStage) ?? 0;
    const index = STAGES.findIndex((s) => s.id === id);
    if (index < current) return "done";
    if (index === current) return "active";
    return "pending";
  };

  const markdown = useMemo(() => buildMarkdown(state), [state]);

  const filteredAds = useMemo(() => {
    if (adFilter === "all") return state.ads;
    return state.ads.filter((a) => a.platform.toLowerCase().includes(adFilter.toLowerCase()));
  }, [state.ads, adFilter]);

  const ready = state.done || state.battlecards.length > 0;

  return (
    <main className="min-h-screen">
      <div className="max-w-7xl mx-auto px-6 py-10">
        <header className="mb-8">
          <p className="font-mono text-xs uppercase tracking-widest text-accent-400">
            AI agent orchestration · 5 workers + self-review
          </p>
          <div className="flex flex-wrap items-end justify-between gap-4 mt-2">
            <h1 className="text-4xl font-bold tracking-tight text-white">
              Growth Agent Orchestrator
            </h1>
            <div className="flex gap-2 font-mono text-[11px] text-slate-400">
              {STAGES.map((s) => (
                <span key={s.id} className="px-2 py-1 rounded border border-ink-600 bg-ink-850">
                  {s.label}
                </span>
              ))}
            </div>
          </div>
          <p className="text-slate-400 mt-3 max-w-2xl text-balance">
            Point it at your brand, your competitors and your buyer persona. Five specialized
            agents scrape real competitor intel, write battlecards, review their own work,
            draft your ad creative and build a ready-to-run outbound sequence.
          </p>
        </header>

        <div className="grid lg:grid-cols-[340px_1fr] gap-8 items-start">
          <aside className="lg:sticky lg:top-6 space-y-4">
            <div className="rounded-2xl border border-ink-700 bg-ink-900/70 backdrop-blur p-5">
              <h2 className="font-semibold text-white text-sm mb-4 flex items-center justify-between">
                <span>Run configuration</span>
                <span className="font-mono text-[10px] text-slate-500 normal-case">~60s</span>
              </h2>
              <div className="space-y-3">
                <Field label="Brand name">
                  <TextInput value={brandName} onChange={setBrandName} />
                </Field>
                <Field label="Positioning">
                  <TextInput value={positioning} onChange={setPositioning} />
                </Field>
                <Field label="USPs · one per line">
                  <TextArea value={usps.join("\n")} onChange={(v) => setUsps(splitLines(v))} />
                </Field>
                <Field label="Competitors · one per line">
                  <TextArea value={competitors.join("\n")} onChange={(v) => setCompetitors(splitLines(v))} />
                </Field>
                <Field label="Industry">
                  <TextInput value={industry} onChange={setIndustry} />
                </Field>
                <Field label="Target role">
                  <TextInput value={role} onChange={setRole} />
                </Field>
                <Field label="Company size">
                  <TextInput value={companySize} onChange={setCompanySize} />
                </Field>
                <Field label="Pain points · one per line">
                  <TextArea value={painPoints.join("\n")} onChange={(v) => setPainPoints(splitLines(v))} />
                </Field>
                <Field label="Channels · one per line">
                  <TextArea value={channels.join("\n")} onChange={(v) => setChannels(splitLines(v))} />
                </Field>
              </div>

              <button
                onClick={run}
                disabled={state.loading}
                className="w-full mt-5 py-3 rounded-xl bg-accent-400 text-ink-950 font-bold text-sm hover:bg-accent-300 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {state.loading ? (
                  <>
                    <span className="inline-block w-4 h-4 border-2 border-ink-950 border-t-transparent rounded-full animate-spin" />
                    Running 5 agents…
                  </>
                ) : (
                  "Launch my GTM package →"
                )}
              </button>
              {state.stageLabel && state.loading && (
                <p className="mt-3 font-mono text-[11px] text-accent-300 text-center">
                  {state.stageLabel}…
                </p>
              )}
              {state.error && (
                <p className="mt-3 text-rose-300 bg-rose-950/40 border border-rose-800 rounded-lg p-3 text-xs">
                  {state.error}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-ink-700 bg-ink-900/70 p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-white">Export</span>
                <span className="font-mono text-[10px] text-slate-500">{markdown.length} chars</span>
              </div>
              <div className="flex gap-2">
                <ExportButton
                  label="Copy markdown"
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
          </aside>

          <section className="space-y-10 min-w-0">
            <PipelineTracker
              loading={state.loading}
              stageState={stageState}
            />

            <ResultsSection
              title="Competitor ad intelligence"
              count={state.ads.length}
              ready={state.loading && state.ads.length === 0}
              emptyText="No ads yet — run the pipeline to scrape live competitor ads from Meta + Google."
            >
              <FilterTabs value={adFilter} onChange={setAdFilter} />
              <div className="grid gap-4 md:grid-cols-2">
                {filteredAds.map((ad, i) => (
                  <AdCard key={i} ad={ad} />
                ))}
              </div>
            </ResultsSection>

            <ResultsSection
              title="Media coverage"
              count={state.coverage.length}
              ready={state.loading && state.coverage.length === 0}
              emptyText="Signal summaries of what your competitors are doing this week."
            >
              <div className="space-y-4">
                {state.coverage.map((c, i) => (
                  <CoverageCard key={i} c={c} />
                ))}
              </div>
            </ResultsSection>

            <ResultsSection
              title="Battlecards"
              count={state.battlecards.length}
              ready={state.loading && state.battlecards.length === 0}
              emptyText="One card per competitor: how to win against them in a conversation."
            >
              <div className="grid gap-4 md:grid-cols-2">
                {state.battlecards.map((c, i) => (
                  <BattlecardCard key={i} c={c} />
                ))}
              </div>
            </ResultsSection>

            <ResultsSection
              title="Your ad creative"
              count={state.adcreative.length}
              ready={state.loading && state.adcreative.length === 0}
              emptyText="New ads for YOUR brand, weaponizing the battlecard angles."
            >
              <div className="space-y-6">
                {(["Meta", "Google"] as const).map((platform) => {
                  const list = state.adcreative.filter((a) => a.platform === platform);
                  if (list.length === 0) return null;
                  return (
                    <div key={platform}>
                      <h3 className="font-mono text-xs uppercase tracking-widest text-slate-500 mb-3">
                        {platform} · {list.length} ads
                      </h3>
                      <div className="grid gap-4 md:grid-cols-2">
                        {list.map((a, i) => (
                          <AdCreativeCard key={i} a={a} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ResultsSection>

            <ResultsSection
              title="Outbound sequence"
              count={state.sequences.steps?.length ?? 0}
              ready={state.loading && !state.sequences.steps?.length}
              emptyText="A 4-step sequence ready to drop into your outreach tool."
            >
              {state.sequences.steps?.length ? (
                <div className="rounded-2xl border border-ink-700 bg-ink-900/70 p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-white">{state.sequences.persona}</h3>
                    <span className="font-mono text-[10px] text-slate-500">
                      {state.sequences.steps.length} steps
                    </span>
                  </div>
                  <div className="space-y-5">
                    {state.sequences.steps.map((s, i) => (
                      <div key={i} className="relative pl-6">
                        <span className="absolute left-0 top-1 w-2 h-2 rounded-full bg-accent-400" />
                        <p className="font-mono text-[10px] uppercase tracking-widest text-accent-400">
                          Step {i + 1} · {s.purpose}
                        </p>
                        {s.subject && (
                          <p className="text-sm font-semibold text-white mt-1">Subject: {s.subject}</p>
                        )}
                        <p className="text-sm text-slate-300 whitespace-pre-wrap mt-1">{s.body}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </ResultsSection>
          </section>
        </div>

        <footer className="mt-16 pt-8 border-t border-ink-800 text-xs text-slate-600 flex flex-wrap gap-4 justify-between">
          <p>Each worker runs on Claude · structured JSON · self-review pass on key deliverables.</p>
          <p className="font-mono">data: real scrapes · coverage: RSS · battlecards: LLM</p>
        </footer>
      </div>
    </main>
  );
}

function PipelineTracker({
  loading,
  stageState,
}: {
  loading: boolean;
  stageState: (id: StageId) => "done" | "active" | "pending" | "idle";
}) {
  return (
    <div className="rounded-2xl border border-ink-700 bg-ink-900/70 p-5">
      <div className="flex items-start justify-between gap-2">
        {STAGES.map((s, i) => {
          const st = stageState(s.id);
          return (
            <div key={s.id} className="flex-1 flex items-start gap-2">
              <div className="flex flex-col gap-1 min-w-0">
                <div
                  className={`stage-dot flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${
                    st === "active"
                      ? "border-accent-400/50 bg-accent-400/10"
                      : st === "done"
                        ? "border-emerald-400/40 bg-emerald-400/10"
                        : "border-ink-700 bg-ink-850"
                  }`}
                >
                  <span
                    className={`text-xs ${
                      st === "active"
                        ? "text-accent-300"
                        : st === "done"
                          ? "text-emerald-300"
                          : st === "pending"
                            ? "text-slate-500"
                            : "text-slate-600"
                    }`}
                  >
                    {st === "done" ? "✓" : st === "active" ? (loading ? "◌" : "✓") : String(i + 1)}
                  </span>
                  <span
                    className={`text-xs font-medium hidden sm:block truncate ${
                      st === "active"
                        ? "text-white"
                        : st === "done"
                          ? "text-emerald-200"
                          : "text-slate-500"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
                <span className="font-mono text-[9px] text-slate-600 hidden md:block pl-1">
                  {s.hint}
                </span>
              </div>
              {i < STAGES.length - 1 && (
                <div
                  className={`mt-3 flex-1 h-px ${st === "done" ? "bg-emerald-400/40" : "bg-ink-700"}`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdCard({ ad }: { ad: Ad }) {
  return (
    <div className="rounded-2xl border border-ink-700 bg-ink-900/70 p-4 hover:border-ink-600 transition-colors">
      <div className="flex justify-between items-center mb-2 gap-2">
        <span className="font-semibold text-white text-sm truncate">{ad.competitor}</span>
        <SourceBadge source={ad.source} />
      </div>
      <p className="text-accent-300 text-sm font-medium">{ad.headline}</p>
      {ad.body.map((b, j) => (
        <p key={j} className="text-slate-400 text-sm mt-1">{b}</p>
      ))}
      <p className="font-mono text-[10px] text-slate-600 mt-3">
        {ad.platform} · {ad.spendRange ?? "spend n/a"} · {ad.impressionsRange ?? ""}
      </p>
    </div>
  );
}

function CoverageCard({ c }: { c: CoverageSummary }) {
  return (
    <div className="rounded-2xl border border-ink-700 bg-ink-900/70 p-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="font-semibold text-white">{c.competitor}</h3>
        <span className={`px-2 py-0.5 rounded-full border font-mono text-[10px] uppercase ${SIGNAL_STYLES[c.signal] ?? SIGNAL_STYLES.other}`}>
          {SIGNAL_LABEL[c.signal] ?? "other"}
        </span>
      </div>
      <p className="text-slate-300 text-sm">{c.summary}</p>
      <ul className="mt-3 space-y-1">
        {c.items.map((it, j) => (
          <li key={j} className="text-xs text-slate-500">
            <a href={it.url} target="_blank" rel="noreferrer" className="hover:text-accent-300 underline underline-offset-2">
              {it.title}
            </a>{" "}
            <span className="text-slate-600">— {it.source}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BattlecardCard({ c }: { c: Battlecard }) {
  return (
    <div className="rounded-2xl border border-ink-700 bg-ink-900/70 p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-white text-lg">{c.competitor}</h3>
        <span className="font-mono text-[9px] uppercase text-slate-500">battlecard</span>
      </div>
      <p className="text-xs text-slate-400">
        <span className="text-slate-500">Their position: </span>
        {c.positioning}
      </p>
      <div className="rounded-lg border border-accent-400/30 bg-accent-400/10 px-3 py-2">
        <p className="font-mono text-[9px] uppercase tracking-widest text-accent-300 mb-1">Our angle</p>
        <p className="text-sm text-accent-200">{c.messagingAngle}</p>
      </div>
      <TagBlock label="Their weaknesses" items={c.weaknesses} tone="rose" />
      <TagBlock label="Our proof" items={c.proofPoints} tone="mint" />
      <TagBlock label="Counter-narratives" items={c.counterNarratives} tone="slate" />
    </div>
  );
}

function AdCreativeCard({ a }: { a: AdCreative }) {
  const [copied, setCopied] = useState(false);
  const text = `${a.hook}\n\n${a.body.join("\n")}\n\nCTA: ${a.cta}`;
  return (
    <div className="rounded-2xl border border-ink-700 bg-ink-900/70 p-4 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-widest text-sky-400">{a.channel}</span>
        <button
          onClick={() => {
            navigator.clipboard.writeText(text).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="font-mono text-[10px] text-slate-500 hover:text-accent-300"
        >
          {copied ? "copied ✓" : "copy"}
        </button>
      </div>
      <p className="text-accent-300 font-medium">{a.hook}</p>
      {a.body.map((b, j) => (
        <p key={j} className="text-sm text-slate-300">{b}</p>
      ))}
      <div className="flex items-center justify-between mt-1">
        <span className="rounded bg-accent-400/15 text-accent-300 border border-accent-400/25 px-2 py-0.5 text-[11px] font-semibold">
          {a.cta}
        </span>
        <span className="font-mono text-[9px] text-slate-600 max-w-[45%] truncate" title={a.angle}>
          angle: {a.angle}
        </span>
      </div>
    </div>
  );
}

function TagBlock({ label, items, tone }: { label: string; items: string[]; tone: "rose" | "mint" | "slate" }) {
  if (!items.length) return null;
  const styles = {
    rose: "text-rose-300",
    mint: "text-emerald-300",
    slate: "text-slate-300",
  }[tone];
  return (
    <div>
      <p className="font-mono text-[9px] uppercase tracking-widest text-slate-500 mb-1">{label}</p>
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
    "meta-api": "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
    "meta-scraper": "bg-violet-500/20 text-violet-300 border-violet-500/30",
    "meta-cache": "bg-purple-500/20 text-purple-300 border-purple-500/30",
    "google-ctc": "bg-sky-500/20 text-sky-300 border-sky-500/30",
  };
  return (
    <span className={`px-2 py-0.5 rounded border font-mono text-[9px] uppercase ${color[source] ?? "bg-slate-600/30 text-slate-400 border-slate-600/40"}`}>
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
          className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
            value === t
              ? "bg-accent-400 text-ink-950"
              : "bg-ink-850 text-slate-400 border border-ink-700 hover:text-white"
          }`}
        >
          {t === "all" ? "All" : t}
        </button>
      ))}
    </div>
  );
}

function ResultsSection({
  title,
  count,
  ready,
  emptyText,
  children,
}: {
  title: string;
  count: number;
  ready: boolean;
  emptyText: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-lg font-bold text-white">{title}</h2>
        {count > 0 && (
          <span className="font-mono text-[10px] text-slate-500 px-1.5 py-0.5 rounded border border-ink-600 bg-ink-850">
            {count}
          </span>
        )}
        {ready && (
          <span className="inline-block w-4 h-4 border-2 border-accent-400 border-t-transparent rounded-full animate-spin" />
        )}
      </div>
      {count === 0 && !ready ? (
        <div className="rounded-2xl border border-dashed border-ink-600 bg-ink-900/30 p-6 text-center text-sm text-slate-500">
          {emptyText}
        </div>
      ) : (
        <div className="fade-in">{children}</div>
      )}
    </section>
  );
}

function ExportButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex-1 py-2 rounded-lg border border-ink-600 bg-ink-850 text-xs font-medium text-slate-300 hover:text-white hover:border-ink-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {label}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs text-slate-400">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

const inputCls =
  "w-full bg-ink-850 border border-ink-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-accent-400 transition-colors placeholder:text-slate-600";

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
