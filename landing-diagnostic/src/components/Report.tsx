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

export default function Report({ result }: Props) {
  const { report } = result;
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  function handleCopy() {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    navigator.clipboard.writeText(toMarkdown(result)).then(
      () => {
        setCopied(true);
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => setCopied(false), 2000);
      },
      () => {
        /* clipboard denied — fallback silent */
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

      <div className="dashboard">
        <aside className="rail">
          <section className="card rail__score">
            <ScoreBlock score={overallScore(report.scores)} verdict={report.verdict} />
            <Dimensions scores={report.scores} />
          </section>
        </aside>

        <div className="main">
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

          <section className="card">
            <p className="sec-head">Evidence</p>
            <Evidence evidence={report.evidence} />
          </section>

          <section className="card">
            <p className="sec-head">Prioritized fixes</p>
            <Fixes fixes={report.fixes} />
          </section>

          <section className="card">
            <p className="sec-head">Suggested variants</p>
            <Variants variants={report.variants} />
          </section>

          <section className="card">
            <p className="sec-head">Already working</p>
            <p className="good">
              {report.strengths.map((s, i) => (
                <span key={i}>
                  {i > 0 && " · "}
                  <b>{s}</b>
                </span>
              ))}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
