"use client";

import { useState } from "react";
import { readNdjson } from "@/lib/client-utils";
import type { Ad, Battlecard, CoverageSummary, OutboundSequence } from "@/lib/types";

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

type State = {
  ads: Ad[];
  coverage: CoverageSummary[];
  battlecards: Battlecard[];
  sequences: OutboundSequence;
  error?: string;
  loading: boolean;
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
  const [state, setState] = useState<State>({ ads: [], coverage: [], battlecards: [], sequences: { persona: "", steps: [] }, loading: false });

  async function run() {
    setState((s) => ({ ...s, loading: true, error: undefined }));
    try {
      const res = await fetch("/api/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand: { name: brandName, positioning, usps: usps.filter(Boolean) },
          competitors: competitors.filter(Boolean),
          industry,
          persona: { role, companySize, painPoints: painPoints.filter(Boolean), channels: channels.filter(Boolean) },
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
            case "ads": return { ...s, ads: d };
            case "coverage": return { ...s, coverage: d };
            case "battlecards": return { ...s, battlecards: d };
            case "sequences": return { ...s, sequences: d };
            case "error": return { ...s, error: (d as { message: string }).message };
            default: return s;
          }
        });
      });
    } catch (err) {
      setState((s) => ({ ...s, error: err instanceof Error ? err.message : "Unknown error" }));
    } finally {
      setState((s) => ({ ...s, loading: false }));
    }
  }

  const srcBadge = (source: string) => {
    const color: Record<string, string> = {
      "meta-api": "bg-indigo-600",
      "meta-scraper": "bg-violet-600",
      "meta-cache": "bg-purple-600",
      "google-ctc": "bg-sky-600",
    };
    return <span className={`px-2 py-0.5 rounded text-xs text-white ${color[source] ?? "bg-slate-600"}`}>{source}</span>;
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="max-w-5xl mx-auto px-6 py-12">
        <header className="mb-10">
          <h1 className="text-3xl font-bold tracking-tight">Growth Agent Orchestrator</h1>
          <p className="text-slate-400 mt-2">
            4 autonomous agents: scrape competitor ads, rewrite battlecards, summarize media coverage, draft outbound sequences.
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-2 mb-10">
          <Field label="Brand name">
            <input value={brandName} onChange={(e) => setBrandName(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Positioning">
            <input value={positioning} onChange={(e) => setPositioning(e.target.value)} className={inputCls} />
          </Field>
          <Field label="USPs (one per line)">
            <textarea value={usps.join("\n")} onChange={(e) => setUsps(e.target.value.split("\n"))} className={inputCls} rows={3} />
          </Field>
          <Field label="Competitors (one per line)">
            <textarea value={competitors.join("\n")} onChange={(e) => setCompetitors(e.target.value.split("\n"))} className={inputCls} rows={3} />
          </Field>
          <Field label="Industry">
            <input value={industry} onChange={(e) => setIndustry(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Target role">
            <input value={role} onChange={(e) => setRole(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Company size">
            <input value={companySize} onChange={(e) => setCompanySize(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Persona pain points (one per line)">
            <textarea value={painPoints.join("\n")} onChange={(e) => setPainPoints(e.target.value.split("\n"))} className={inputCls} rows={3} />
          </Field>
        </section>

        <button onClick={run} disabled={state.loading} className="w-full py-3 rounded-lg bg-amber-400 text-slate-900 font-semibold disabled:opacity-50">
          {state.loading ? "Running agents…" : "Run orchestration"}
        </button>

        {state.error && <p className="mt-4 text-red-400 bg-red-950/50 border border-red-900 rounded p-3">{state.error}</p>}

        <section className="mt-12 space-y-12">
          <ResultsSection title={`Competitor Ads (${state.ads.length})`} loading={state.loading && state.ads.length === 0}>
            <div className="grid gap-4 md:grid-cols-2">
              {state.ads.map((ad, i) => (
                <div key={i} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                  <div className="flex justify-between mb-2">
                    <span className="font-semibold">{ad.competitor}</span>
                    {srcBadge(ad.source)}
                  </div>
                  <p className="text-amber-300">{ad.headline}</p>
                  {ad.body.map((b, j) => <p key={j} className="text-slate-300 text-sm mt-1">{b}</p>)}
                  <p className="text-xs text-slate-500 mt-2">{ad.platform} · {ad.spendRange ?? ""} · {ad.impressionsRange ?? ""}</p>
                </div>
              ))}
            </div>
          </ResultsSection>

          <ResultsSection title="Media Coverage" loading={state.loading && state.coverage.length === 0}>
            <div className="space-y-4">
              {state.coverage.map((c, i) => (
                <div key={i} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                  <h3 className="font-semibold">{c.competitor}</h3>
                  <p className="text-slate-300 text-sm mt-1">{c.summary}</p>
                  <ul className="mt-3 space-y-1 text-xs text-slate-400">
                    {c.items.map((it, j) => (
                      <li key={j}><a href={it.url} target="_blank" rel="noreferrer" className="underline hover:text-amber-300">{it.title}</a> — {it.source}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </ResultsSection>

          <ResultsSection title="Battlecards" loading={state.loading && state.battlecards.length === 0}>
            <div className="grid gap-4 md:grid-cols-2">
              {state.battlecards.map((c, i) => (
                <div key={i} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                  <h3 className="font-semibold">{c.competitor}</h3>
                  <p className="text-sm text-slate-300 mt-1"><span className="text-slate-500">Their position:</span> {c.positioning}</p>
                  <p className="text-sm text-slate-300 mt-1"><span className="text-slate-500">Our angle:</span> <span className="text-amber-300">{c.messagingAngle}</span></p>
                  <p className="text-sm text-slate-300 mt-1"><span className="text-slate-500">Their weaknesses:</span> {c.weaknesses.join("; ")}</p>
                  <p className="text-sm text-slate-300 mt-1"><span className="text-slate-500">Proof:</span> {c.proofPoints.join("; ")}</p>
                </div>
              ))}
            </div>
          </ResultsSection>

          <ResultsSection title="Outbound Sequence" loading={state.loading && state.sequences.steps?.length === 0}>
            {state.sequences.steps && (
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                <h3 className="font-semibold">{state.sequences.persona}</h3>
                <div className="space-y-3 mt-3">
                  {state.sequences.steps.map((s, i) => (
                    <div key={i} className="border-l-2 border-amber-400 pl-3">
                      <p className="text-xs text-amber-300 uppercase">{s.purpose}</p>
                      {s.subject && <p className="text-sm font-semibold mt-1">{s.subject}</p>}
                      <p className="text-sm text-slate-300 whitespace-pre-wrap mt-1">{s.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ResultsSection>
        </section>
      </div>
    </main>
  );
}

const inputCls = "w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-amber-400";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm text-slate-400">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function ResultsSection({ title, loading, children }: { title: string; loading: boolean; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
        {title}
        {loading && <span className="inline-block w-4 h-4 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />}
      </h2>
      {children}
    </section>
  );
}
