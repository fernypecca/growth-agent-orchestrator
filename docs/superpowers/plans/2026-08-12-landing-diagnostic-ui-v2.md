# Landing Diagnostic UI V2 — Live Pipeline + Tabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers-extended-cc:subagent-driven-development (recommended) or superpowers-extended-cc:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add an animated 4-step pipeline + loading skeletons while the analysis runs, and reorganize the finished report into tabs (Resumen / Evidencia / Fixes / Variantes) to eliminate scroll.

**Architecture:** Pure client-side UI change. `page.tsx` tracks the current pipeline step index (0-3) from the existing `status` NDJSON events, and renders the new `Pipeline` + `ReportSkeleton` during `running`. `Report.tsx` becomes tabbed. Two new presentational components and CSS classes; no backend or type changes.

**Tech Stack:** Next.js 16, React 19 ("use client" components), existing design tokens in `globals.css` (`--accent`, `--green`, `--red`, `--amber`, `--line`, `--radius-*`, `--shadow-card`).

Spec: `docs/superpowers/specs/2026-08-12-landing-diagnostic-ui-v2-design.md`

---

### Task 1: Pipeline tracker + loading skeleton

**Goal:** Two new presentational components (`Pipeline`, `ReportSkeleton`) plus step tracking in `page.tsx`, so the 30s wait shows an animated 4-step tracker and a shimmering report placeholder.

**Files:**
- Create: `src/components/Pipeline.tsx`
- Create: `src/components/ReportSkeleton.tsx`
- Modify: `src/app/page.tsx`
- Modify: `src/app/globals.css` (append pipeline + shimmer + skeleton CSS)

**Acceptance Criteria:**
- [x] `Pipeline` shows 4 steps (Fetching, Analyzing, Scoring, Screenshot) with states done/active/pending
- [x] `page.tsx` updates `step` (0-3) from the `status` events `step` field; passes it to `Pipeline`
- [x] On a stream `error` event, the active pill turns ✕ red while the stream finishes
- [x] `ReportSkeleton` renders a shimmered Overview-shaped placeholder during `running`
- [x] `npm run lint && npm test && npm run build` pass (still 32 tests)

**Verify:** `cd landing-diagnostic && npm run lint && npm test && npm run build`

**Steps:**

- [x] **Step 1: Write failing tests**

First, add component-test tooling (currently `vitest.config.ts` uses `environment: "node"` and no testing-library is installed):

```bash
cd "/Users/fpeccatiello/Documents/Opencode Test/landing-diagnostic"
npm i -D @testing-library/react@^16 happy-dom@latest
```

Then update `vitest.config.ts` to use:
```ts
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { environment: "happy-dom", passWithNoTests: true },
});
```

Create `src/components/__tests__/Pipeline.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import Pipeline from "@/components/Pipeline";

describe("Pipeline", () => {
  it("labels all four steps", () => {
    render(<Pipeline step={0} label="Fetching the page" />);
    for (const name of ["Fetching", "Analyzing", "Scoring", "Screenshot"]) {
      expect(screen.getByText(name)).toBeTruthy();
    }
  });

  it("marks the active step and done steps", () => {
    const { container } = render(<Pipeline step={2} label="Scoring the four dimensions" />);
    const steps = container.querySelectorAll(".step");
    expect(steps[0].className).toContain("step--done");
    expect(steps[1].className).toContain("step--done");
    expect(steps[2].className).toContain("step--active");
    expect(steps[3].className).toContain("step--pending");
  });

  it("shows the live label", () => {
    render(<Pipeline step={0} label="Fetching the page" />);
    expect(screen.getByText(/Fetching the page/)).toBeTruthy();
  });

  it("marks the active step as error state", () => {
    const { container } = render(<Pipeline step={1} errored label="Analyzing" />);
    const steps = container.querySelectorAll(".step");
    expect(steps[1].className).toContain("step--error");
  });
});
```

Also create `src/components/__tests__/ReportSkeleton.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import ReportSkeleton from "@/components/ReportSkeleton";

describe("ReportSkeleton", () => {
  it("renders the skeleton with shimmer elements", () => {
    const { container } = render(<ReportSkeleton />);
    expect(container.querySelectorAll(".shimmer").length).toBeGreaterThan(0);
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `cd "landing-diagnostic" && npm test -- src/components/__tests__/Pipeline.test.tsx src/components/__tests__/ReportSkeleton.test.tsx`
Expected: FAIL — modules `@/components/Pipeline` / `@/components/ReportSkeleton` not found.

- [x] **Step 3: Create `src/components/Pipeline.tsx`** with exact content:

```tsx
"use client";

const STEPS = ["Fetching", "Analyzing", "Scoring", "Screenshot"];

type Props = {
  step: number;
  errored?: boolean;
  label?: string;
};

export default function Pipeline({ step, errored = false, label }: Props) {
  const active = Math.min(Math.max(step, 0), STEPS.length - 1);

  return (
    <div className="pipeline" role="status" aria-live="polite">
      <div className="pipeline__live">
        <span className="pipeline__live-dot" aria-hidden="true" />
        <span className="pipeline__live-label">{label || `${STEPS[active]}…`}</span>
      </div>
      <ol className="steps">
        {STEPS.map((name, i) => {
          const state =
            errored && i === active
              ? "error"
              : i < active
                ? "done"
                : i === active
                  ? "active"
                  : "pending";
          return (
            <li key={name} className={`step step--${state}`}>
              <span className="step__icon" aria-hidden="true">
                {state === "done" ? "✓" : state === "error" ? "✕" : state === "active" ? <Spinner /> : ""}
              </span>
              <span className="step__label">{name}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Spinner() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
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
  );
}
```

- [x] **Step 4: Create `src/components/ReportSkeleton.tsx`** with exact content:

```tsx
"use client";

export default function ReportSkeleton() {
  return (
    <div className="report-skeleton" aria-hidden="true">
      <div className="report-skeleton__top">
        <div className="shimmer report-skeleton__score" />
        <div className="report-skeleton__dims">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="shimmer report-skeleton__dim" />
          ))}
        </div>
      </div>
      <div className="shimmer report-skeleton__line" />
      <div className="shimmer report-skeleton__line" />
      <div className="shimmer report-skeleton__line short" />
    </div>
  );
}
```

- [x] **Step 5: Modify `src/app/page.tsx`** — replace the whole file with:

```tsx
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

      {status === "running" && (
        <>
          <Pipeline step={step} errored={errored} label={statusLabel} />
          <ReportSkeleton />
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
```

- [x] **Step 6: Verify tests pass**

Run: `cd "landing-diagnostic" && npm test -- src/components/__tests__/Pipeline.test.tsx src/components/__tests__/ReportSkeleton.test.tsx`
Expected: 5 tests PASS (4 Pipeline + 1 ReportSkeleton).

- [x] **Step 7: Append CSS to `src/app/globals.css`** (at end of file):

```css
/* ---------- Pipeline ---------- */
.pipeline {
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  padding: 1.1rem 1.6rem 1.2rem;
  margin: 1.4rem 0;
  box-shadow: var(--shadow-card);
}

.pipeline__live {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--gray);
  margin-bottom: 0.9rem;
}

.pipeline__live-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
  animation: pulse 1.2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5rem;
}

.step {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  font-size: 0.8rem;
  color: var(--gray-3);
}

.step__icon {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 0.72rem;
  font-weight: 700;
  background: var(--line-soft);
  color: var(--gray-3);
}

.step--done { color: var(--gray); }
.step--done .step__icon { background: var(--green-wash); color: var(--green); }
.step--active { color: var(--ink); }
.step--active .step__icon { background: var(--accent-wash); color: var(--accent); }
.step--pending .step__icon { color: transparent; }
.step--error { color: var(--red-ink); }
.step--error .step__icon { background: var(--red-wash); color: var(--red-ink); }

.step__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---------- Shimmer skeleton ---------- */
.shimmer {
  border-radius: var(--radius-sm);
  background: linear-gradient(90deg, var(--line-soft) 25%, var(--line) 37%, var(--line-soft) 63%);
  background-size: 400% 100%;
  animation: shimmer 1.4s ease infinite;
}

@keyframes shimmer {
  0% { background-position: 100% 0; }
  100% { background-position: 0 0; }
}

.report-skeleton {
  display: grid;
  gap: 1.2rem;
  padding: 1.6rem 1.8rem;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
}

.report-skeleton__top {
  display: grid;
  grid-template-columns: 120px 1fr;
  align-items: center;
  gap: 1.4rem;
}

.report-skeleton__score {
  width: 120px;
  height: 120px;
  border-radius: 50%;
}

.report-skeleton__dims {
  display: grid;
  gap: 0.9rem;
}

.report-skeleton__dim {
  height: 14px;
}

.report-skeleton__line {
  height: 14px;
}

.report-skeleton__line.short {
  width: 60%;
}
```

- [x] **Step 8: Full verify**

Run: `cd "landing-diagnostic" && npm run lint && npm test && npm run build`
Expected: lint clean, all tests pass (32 existing + 5 new = 37), build succeeds.

- [x] **Step 9: Commit**

```bash
cd "/Users/fpeccatiello/Documents/Opencode Test"
git add landing-diagnostic/src/components/Pipeline.tsx landing-diagnostic/src/components/ReportSkeleton.tsx landing-diagnostic/src/components/__tests__/Pipeline.test.tsx landing-diagnostic/src/components/__tests__/ReportSkeleton.test.tsx landing-diagnostic/src/app/page.tsx landing-diagnostic/src/app/globals.css landing-diagnostic/vitest.config.ts landing-diagnostic/package.json landing-diagnostic/package-lock.json
git commit -m "feat(landing-diagnostic): live pipeline tracker + loading skeleton during analysis"
```

Do not `git add -A`. Unrelated uncommitted changes in `speed-to-lead-calculator/`, `docs/`, `work/`, `.gitignore`, `landing-qa/` must be left alone.

---

### Task 2: Tabbed report

**Goal:** Refactor `Report.tsx` into four tabs (Resumen / Evidencia / Fixes / Variantes) with a sticky tab bar, replacing the long single-column layout.

**Files:**
- Modify: `src/components/Report.tsx` (full rewrite)
- Modify: `src/app/globals.css` (append tabs + overview CSS)

**Acceptance Criteria:**
- [x] Sticky tab bar with 4 tabs; `useState` switches content, no URL routing
- [x] Resumen tab: ScoreBlock + Dimensions + screenshot (2-col grid ≥1024px)
- [x] Evidencia tab: Evidence list + "Already working" strengths
- [x] Fixes tab: prioritized fixes
- [x] Variantes tab: 3 A/B/C cards
- [x] Existing SPA banner and "Copy as markdown" (via `toMarkdown`) preserved
- [x] `npm run lint && npm test && npm run build` pass

**Verify:** `cd landing-diagnostic && npm run lint && npm test && npm run build`

**Steps:**

- [x] **Step 1: Rewrite `src/components/Report.tsx`** with exact content:

```tsx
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

      <div className="tabs" role="tablist" aria-label="Report sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            id={`tab-${t.id}`}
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
```

- [x] **Step 2: Append CSS to `src/app/globals.css`** (at end of file):

```css
/* ---------- Tabs ---------- */
.tabs {
  display: flex;
  gap: 0.3rem;
  background: var(--bg-alt);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  padding: 0.3rem;
  margin-bottom: 1.2rem;
  position: sticky;
  top: 1rem;
  z-index: 5;
}

.tab {
  flex: 1;
  border: 0;
  background: transparent;
  border-radius: 12px;
  padding: 0.55rem 0.5rem;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--gray);
  cursor: pointer;
}

.tab--active {
  background: var(--bg);
  color: var(--ink);
  box-shadow: var(--shadow-card);
}

.tabs__pane {
  display: grid;
  gap: 1.2rem;
}

/* ---------- Overview grid ---------- */
.overview {
  display: grid;
  gap: 1.2rem;
}

.overview__rail {
  align-self: start;
}

@media (min-width: 1024px) {
  .overview {
    grid-template-columns: minmax(280px, 360px) 1fr;
    align-items: start;
  }

  .overview__rail {
    position: sticky;
    top: 5.2rem;
  }
}
```

- [x] **Step 3: Full verify**

Run: `cd "landing-diagnostic" && npm run lint && npm test && npm run build`
Expected: lint clean, all tests pass (37 total — no new tests in this task), build succeeds.

- [x] **Step 4: Manual visual check**

With the dev server running (`npm run dev`, currently on `http://localhost:3001`), run a real URL and confirm: the 4 tabs switch content, sticky tab bar stays put, Overview shows score+screenshot side by side on desktop, "Copy as markdown" still works. If the server is not running, note it in the report — do not fake it.

- [x] **Step 5: Commit**

```bash
cd "/Users/fpeccatiello/Documents/Opencode Test"
git add landing-diagnostic/src/components/Report.tsx landing-diagnostic/src/app/globals.css
git commit -m "feat(landing-diagnostic): tabbed report with no-scroll navigation"
```

Do not `git add -A`. Unrelated uncommitted changes must be left alone.