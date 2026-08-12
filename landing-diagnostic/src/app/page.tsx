"use client";

import { useState } from "react";
import Hero from "@/components/Hero";
import Report from "@/components/Report";
import Pipeline from "@/components/Pipeline";
import ReportSkeleton from "@/components/ReportSkeleton";
import { readNdjson } from "@/lib/client-utils";
import type { AnalyzeResult } from "@/lib/types";

type Status = "idle" | "running" | "done" | "error";

const STEP_INDEX: Record<string, number> = {
  fetching: 0,
  analyzing: 1,
  score: 2,
  screenshots: 3,
};

function initialUrl(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("url") ?? "";
}

export default function Home() {
  const [url, setUrl] = useState(initialUrl);
  const [status, setStatus] = useState<Status>("idle");
  const [statusLabel, setStatusLabel] = useState("");
  const [step, setStep] = useState(0);
  const [errored, setErrored] = useState(false);
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleAnalyze(raw: string) {
    const target = raw.trim();
    setUrl(target);
    setStatus("running");
    setStatusLabel("");
    setStep(0);
    setErrored(false);
    setResult(null);
    setErrorMsg(null);

    let lastError: string | null = null;
    let lastResult: AnalyzeResult | null = null;

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });

      if (res.status === 400) {
        const body = (await res.json()) as { error?: string };
        setErrorMsg(body.error || "That URL could not be analyzed.");
        setStatus("error");
        return;
      }

      await readNdjson(res, (ev) => {
        if (ev.type === "status") {
          const d = ev.data as { step?: string; label: string };
          setStatusLabel(d.label);
          if (d.step && d.step in STEP_INDEX) setStep(STEP_INDEX[d.step]);
        } else if (ev.type === "done") {
          lastResult = ev.data as AnalyzeResult;
          setResult(lastResult);
        } else if (ev.type === "error") {
          lastError = (ev.data as { message: string }).message;
          setErrorMsg(lastError);
          setErrored(true);
        }
      });

      if (lastError) {
        setStatus("error");
      } else if (lastResult) {
        setStatus("done");
      } else {
        setErrorMsg("The analysis ended without a result. Try again.");
        setStatus("error");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not reach the analysis service. Try again.");
      setStatus("error");
    }
  }

  return (
    <main className="shell">
      <Hero url={url} onAnalyze={handleAnalyze} busy={status === "running"} statusLabel={statusLabel} />

      {(status === "running" || (status === "error" && errored)) && (
        <>
          <Pipeline step={step} errored={errored} label={statusLabel || "Analysis failed"} />
          {status === "running" && <ReportSkeleton />}
        </>
      )}

      {status === "error" && errorMsg && (
        <div
          className="banner"
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.9rem",
            flexWrap: "wrap",
          }}
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => handleAnalyze(url)}
            style={{
              border: 0,
              borderRadius: 8,
              padding: "0.35rem 0.9rem",
              fontWeight: 600,
              fontSize: "0.82rem",
              background: "var(--amber)",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      )}

      {status === "done" && result && <Report result={result} />}
    </main>
  );
}