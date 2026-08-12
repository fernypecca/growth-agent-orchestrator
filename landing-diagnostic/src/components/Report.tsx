"use client";

import { useRef, useState } from "react";
import type { AnalyzeResult } from "@/lib/types";
import { overallScore, toMarkdown } from "@/lib/client-utils";
import ScoreBlock from "./ScoreBlock";
import Dimensions from "./Dimensions";
import Evidence from "./Evidence";
import Fixes from "./Fixes";
import Variants from "./Variants";

type Props = {
  result: AnalyzeResult;
};

const TABS = [
  { id: "overview", label: "Resumen" },
  { id: "evidence", label: "Evidencia" },
  { id: "fixes", label: "Fixes" },
  { id: "variants", label: "Variantes" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function Report({ result }: Props) {
  const { report } = result;
  const [tab, setTab] = useState<TabId>("overview");
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function handleCopy() {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    navigator.clipboard.writeText(toMarkdown(result)).then(
      () => {
        setCopied(true);
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => setCopied(false), 2000);
      },
      () => {
        /* clipboard unavailable or denied — leave state untouched */
      },
    );
  }

  return (
    <div className="report">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "1rem",
          marginBottom: "1.2rem",
        }}
      >
        <p
          style={{
            fontSize: "0.95rem",
            fontWeight: 600,
            color: "var(--ink-2)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {result.url}
        </p>
        <button
          type="button"
          onClick={handleCopy}
          style={{
            flex: "none",
            border: "1px solid var(--line)",
            background: copied ? "var(--green-wash)" : "var(--bg)",
            color: copied ? "var(--green)" : "var(--ink)",
            borderRadius: 10,
            padding: "0.4rem 0.9rem",
            fontSize: "0.82rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {copied ? "Copied" : "Copy as markdown"}
        </button>
      </div>

      {result.spa && (
        <div className="banner" role="status">
          SPA detected — some signals may be missed.
        </div>
      )}

      <div
        className="tabs"
        role="tablist"
        aria-label="Report sections"
        onKeyDown={(e) => {
          const idx = TABS.findIndex((t) => t.id === tab);
          let next: number | null = null;
          if (e.key === "ArrowRight") next = (idx + 1) % TABS.length;
          else if (e.key === "ArrowLeft") next = (idx - 1 + TABS.length) % TABS.length;
          if (next !== null) {
            e.preventDefault();
            setTab(TABS[next].id);
            tabRefs.current[next]?.focus();
          }
        }}
      >
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            id={`tab-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className={`tab${tab === t.id ? " tab--active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="overview" role="tabpanel" id="panel-overview" aria-labelledby="tab-overview">
          <section className="card overview__rail">
            <ScoreBlock score={overallScore(report.scores)} verdict={report.verdict} />
            <Dimensions scores={report.scores} />
          </section>
          <section className="card">
            <p className="sec-head">Screenshot</p>
            {result.screenshot ? (
              <div className="screenshot">
                <img src={result.screenshot} alt={`Preview of ${result.url}`} />
              </div>
            ) : (
              <div className="screenshot screenshot--empty">No screenshot</div>
            )}
          </section>
        </div>
      )}

      {tab === "evidence" && (
        <div className="tabs__pane" role="tabpanel" id="panel-evidence" aria-labelledby="tab-evidence">
          <section className="card">
            <p className="sec-head">Evidence</p>
            <Evidence evidence={report.evidence} />
          </section>
          <section className="card">
            <p className="sec-head">Already working</p>
            {report.strengths.length > 0 ? (
              <p className="good">
                {report.strengths.map((s, i) => (
                  <span key={i}>
                    {i > 0 && " · "}
                    <b>{s}</b>
                  </span>
                ))}
              </p>
            ) : (
              <p style={{ color: "var(--gray-2)", fontSize: "0.9rem" }}>No strengths noted</p>
            )}
          </section>
        </div>
      )}

      {tab === "fixes" && (
        <div className="tabs__pane" role="tabpanel" id="panel-fixes" aria-labelledby="tab-fixes">
          <section className="card">
            <p className="sec-head">Prioritized fixes</p>
            <Fixes fixes={report.fixes} />
          </section>
        </div>
      )}

      {tab === "variants" && (
        <div className="tabs__pane" role="tabpanel" id="panel-variants" aria-labelledby="tab-variants">
          <section className="card">
            <p className="sec-head">Suggested variants</p>
            <Variants variants={report.variants} />
          </section>
        </div>
      )}
    </div>
  );
}