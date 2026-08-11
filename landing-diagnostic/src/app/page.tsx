"use client";

import { useState } from "react";
import Hero from "@/components/Hero";
import Report from "@/components/Report";
import { readNdjson } from "@/lib/client-utils";
import type { AnalyzeResult } from "@/lib/types";

type Status = "idle" | "running" | "done" | "error";

function initialUrl(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("url") ?? "";
}

export default function Home() {
  const [url, setUrl] = useState(initialUrl);
  const [status, setStatus] = useState<Status>("idle");
  const [statusLabel, setStatusLabel] = useState("");
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleAnalyze(raw: string) {
    const target = raw.trim();
    setUrl(target);
    setStatus("running");
    setStatusLabel("");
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
          setStatusLabel((ev.data as { label: string }).label);
        } else if (ev.type === "done") {
          lastResult = ev.data as AnalyzeResult;
          setResult(lastResult);
        } else if (ev.type === "error") {
          lastError = (ev.data as { message: string }).message;
          setErrorMsg(lastError);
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

      {status === "running" && (
        <div
          className="progress"
          role="status"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.6rem",
            marginTop: "1.2rem",
            color: "var(--gray-2)",
            fontSize: "0.9rem",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 2a10 10 0 0 1 10 10"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            >
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0 12 12"
                to="360 12 12"
                dur="0.8s"
                repeatCount="indefinite"
              />
            </path>
          </svg>
          <span>{statusLabel ? `${statusLabel}…` : "Analyzing your page…"}</span>
        </div>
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
