# Reactor Live Engagement + Auto Variant B Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers-extended-cc:subagent-driven-development (recommended) or superpowers-extended-cc:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Signal-style live engagement ticker (likes/replies/reposts/impressions) to Reactor's simulation and results steps, plus one-click generation of Variant B from Variant A copy.

**Architecture:** A pure `engagement.ts` module derives a deterministic engagement ripple from each reaction's score (shared server + client → zero drift). A new `generate-variant.ts` lib + `/api/generate-variant` route rewrite Variant A into Variant B via LLM with a deterministic local fallback. All pure logic is unit-tested; the frontend consumes the same functions.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, Vitest, @anthropic-ai/sdk. Existing patterns from `growth-agent-orchestrator/`.

---

## File Structure

```
reactor/src/
├── lib/
│   ├── engagement.ts              # NEW: engagementFromReaction, sumEngagement (pure)
│   ├── generate-variant.ts        # NEW: generateVariant (LLM+fallback), fallbackVariant
│   ├── types.ts                   # MOD: add Engagement; VariantResult gains engagement
│   ├── aggregate.ts               # MOD: buildVariantResult attaches engagement
│   ├── client-utils.ts            # MOD: add postJson helper
│   └── __tests__/
│       ├── engagement.test.ts     # NEW
│       ├── generate-variant.test.ts # NEW
│       ├── aggregate.test.ts      # MOD: fix literals + engagement assertions
│       └── rewrite.test.ts        # MOD: fix VariantResult literals
└── app/
    ├── api/generate-variant/route.ts  # NEW: POST endpoint
    └── page.tsx                   # MOD: ticker, results engagement, Generate B button
```

---

### Task 1: Engagement module

**Goal:** Pure `engagementFromReaction` + `sumEngagement` that derive a deterministic engagement ripple from a reaction score.

**Files:**
- Create: `reactor/src/lib/engagement.ts`
- Test: `reactor/src/lib/__tests__/engagement.test.ts`

**Acceptance Criteria:**
- [ ] `engagementFromReaction({score: n})` returns `{likes, replies, reposts, impressions}` per the spec table (45→~80/0/0/~960, 70→126/1/0/1512, 92→166/2/1/1988)
- [ ] Likes/impressions monotonic with score; bounds safe at score 0 and 100
- [ ] `sumEngagement` aggregates a list

**Verify:** `cd "/Users/fpeccatiello/Documents/Opencode Test/reactor" && npx vitest run src/lib/__tests__/engagement.test.ts` → 5 passing

**Steps:**

- [ ] **Step 1: Write the failing test**

`reactor/src/lib/__tests__/engagement.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { engagementFromReaction, sumEngagement } from "@/lib/engagement";

describe("engagementFromReaction", () => {
  it("maps low score to a minimal ripple", () => {
    const e = engagementFromReaction({ score: 10 });
    expect(e.likes).toBe(18);
    expect(e.replies).toBe(0);
    expect(e.reposts).toBe(0);
    expect(e.impressions).toBe(216);
  });

  it("mid score gets replies", () => {
    const e = engagementFromReaction({ score: 70 });
    expect(e.likes).toBe(126);
    expect(e.replies).toBe(1);
    expect(e.reposts).toBe(0);
    expect(e.impressions).toBe(1512);
  });

  it("high score gets a repost", () => {
    const e = engagementFromReaction({ score: 92 });
    expect(e.likes).toBe(166);
    expect(e.replies).toBe(2);
    expect(e.reposts).toBe(1);
    expect(e.impressions).toBe(1992);
  });

  it("is monotonic across the full range", () => {
    for (let s = 1; s < 100; s++) {
      const a = engagementFromReaction({ score: s });
      const b = engagementFromReaction({ score: s + 1 });
      expect(b.likes).toBeGreaterThanOrEqual(a.likes);
      expect(b.impressions).toBeGreaterThanOrEqual(a.impressions);
    }
  });

  it("stays in bounds at the extremes", () => {
    expect(engagementFromReaction({ score: 0 }).likes).toBe(0);
    const top = engagementFromReaction({ score: 100 });
    expect(top.likes).toBe(180);
    expect(top.impressions).toBe(2160);
    expect(top.replies).toBeGreaterThanOrEqual(2);
  });
});

describe("sumEngagement", () => {
  it("aggregates a list", () => {
    const total = sumEngagement([
      { likes: 80, replies: 0, reposts: 0, impressions: 960 },
      { likes: 126, replies: 1, reposts: 0, impressions: 1512 },
    ]);
    expect(total).toEqual({ likes: 206, replies: 1, reposts: 0, impressions: 2472 });
  });

  it("returns zeros for an empty list", () => {
    expect(sumEngagement([])).toEqual({ likes: 0, replies: 0, reposts: 0, impressions: 0 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/__tests__/engagement.test.ts`
Expected: FAIL, "Cannot find module '@/lib/engagement'"

- [ ] **Step 3: Write the implementation**

`reactor/src/lib/engagement.ts`:

```ts
import type { Reaction } from "./types";

export type Engagement = {
  likes: number;
  replies: number;
  reposts: number;
  impressions: number;
};

export function engagementFromReaction(r: Pick<Reaction, "score">): Engagement {
  const likes = Math.round(r.score * 1.8);
  const replies = r.score >= 65 ? Math.floor((r.score - 50) / 20) : 0;
  const reposts = r.score >= 80 ? 1 : 0;
  return { likes, replies, reposts, impressions: likes * 12 };
}

export function sumEngagement(items: Engagement[]): Engagement {
  return items.reduce(
    (acc, e) => ({
      likes: acc.likes + e.likes,
      replies: acc.replies + e.replies,
      reposts: acc.reposts + e.reposts,
      impressions: acc.impressions + e.impressions,
    }),
    { likes: 0, replies: 0, reposts: 0, impressions: 0 },
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/__tests__/engagement.test.ts`
Expected: 7 passing

- [ ] **Step 5: Commit**

```bash
git add src/lib/engagement.ts src/lib/__tests__/engagement.test.ts
git commit -m "feat(reactor): add engagement ripple derivation"
```

---

### Task 2: Wire engagement into types + aggregation

**Goal:** Add `Engagement` to the public types and have `buildVariantResult` compute it, fixing the existing test literals that now need the new field.

**Files:**
- Modify: `reactor/src/lib/types.ts`
- Modify: `reactor/src/lib/aggregate.ts`
- Modify: `reactor/src/lib/__tests__/aggregate.test.ts`
- Modify: `reactor/src/lib/__tests__/rewrite.test.ts`

**Acceptance Criteria:**
- [ ] `VariantResult` has `engagement: Engagement`
- [ ] `buildVariantResult` returns a non-zero engagement derived from reactions
- [ ] `npm test` still green (all literals updated)

**Verify:** `cd "/Users/fpeccatiello/Documents/Opencode Test/reactor" && npm test` → all pass

**Steps:**

- [ ] **Step 1: Add the type**

In `reactor/src/lib/types.ts`, import `Engagement` from `./engagement` and add to `VariantResult`:

```ts
import type { Engagement } from "./engagement";
```

```ts
export type VariantResult = {
  variantId: string;
  copy: string;
  reactions: Reaction[];
  avgScore: number;
  objectionClusters: ObjectionCluster[];
  segmentScores: { segment: string; avg: number }[];
  engagement: Engagement;
};
```

- [ ] **Step 2: Compute engagement in buildVariantResult**

In `reactor/src/lib/aggregate.ts`, import and attach:

```ts
import { engagementFromReaction, sumEngagement } from "./engagement";
```

```ts
export function buildVariantResult(
  variantId: string,
  copy: string,
  reactions: Reaction[],
): VariantResult {
  return {
    variantId,
    copy,
    reactions,
    avgScore: avgScore(reactions),
    objectionClusters: objectionClusters(reactions),
    segmentScores: segmentScores(reactions),
    engagement: sumEngagement(reactions.map(engagementFromReaction)),
  };
}
```

- [ ] **Step 3: Fix aggregate.test.ts literals + add engagement assertion**

In `reactor/src/lib/__tests__/aggregate.test.ts`, the four `pickBestVariant` literals need the field. Replace `segmentScores: [],` (4 occurrences) with:

```ts
    segmentScores: [],
    engagement: { likes: 0, replies: 0, reposts: 0, impressions: 0 },
```

Add an assertion to the `buildVariantResult` test:

```ts
    expect(v.engagement.likes).toBeGreaterThan(0);
```

- [ ] **Step 4: Fix rewrite.test.ts literals**

In `reactor/src/lib/__tests__/rewrite.test.ts`, both `variants` entries need the field. Replace each `segmentScores: [],` with:

```ts
    segmentScores: [],
    engagement: { likes: 0, replies: 0, reposts: 0, impressions: 0 },
```

- [ ] **Step 5: Verify**

Run: `npm test`
Expected: all tests pass (21 previous + 7 engagement)

- [ ] **Step 6: Commit**

```bash
git add src/lib/types.ts src/lib/aggregate.ts src/lib/__tests__/aggregate.test.ts src/lib/__tests__/rewrite.test.ts
git commit -m "feat(reactor): attach engagement to variant results"
```

---

### Task 3: Auto Variant B generation lib

**Goal:** `generateVariant(copy)` that rewrites Variant A into Variant B via LLM, with a deterministic `fallbackVariant` when the LLM fails.

**Files:**
- Create: `reactor/src/lib/generate-variant.ts`
- Test: `reactor/src/lib/__tests__/generate-variant.test.ts`

**Acceptance Criteria:**
- [ ] `fallbackVariant` is deterministic (same input → same output) and non-empty
- [ ] `generateVariant` falls back on LLM failure
- [ ] `generateVariant` returns the LLM result when valid, falls back when the LLM returns an empty variant

**Verify:** `cd "/Users/fpeccatiello/Documents/Opencode Test/reactor" && npx vitest run src/lib/__tests__/generate-variant.test.ts` → 4 passing

**Steps:**

- [ ] **Step 1: Write the failing test**

`reactor/src/lib/__tests__/generate-variant.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/llm", () => ({
  complete: vi.fn(),
  completeJSON: vi.fn((opts, validate) => {
    const raw = { variant: "", angle: "Direct & benefit-first" };
    if (validate(raw)) return Promise.resolve(raw);
    return Promise.reject(new Error("schema mismatch"));
  }),
}));

import { fallbackVariant, generateVariant } from "@/lib/generate-variant";
import { completeJSON } from "@/lib/llm";

const COPY =
  "We just shipped the fastest onboarding in SaaS. New users go from signup to first win in 4 minutes. Try it free.";

describe("fallbackVariant", () => {
  it("is deterministic and non-empty", () => {
    const a = fallbackVariant(COPY);
    const b = fallbackVariant(COPY);
    expect(a).toEqual(b);
    expect(a.variant.length).toBeGreaterThan(0);
    expect(a.angle.length).toBeGreaterThan(0);
  });

  it("handles short copy", () => {
    const out = fallbackVariant("Ship faster.");
    expect(out.variant.length).toBeGreaterThan(0);
  });
});

describe("generateVariant", () => {
  it("falls back when the LLM fails", async () => {
    vi.mocked(completeJSON).mockRejectedValue(new Error("boom"));
    const out = await generateVariant(COPY);
    expect(out.variant.length).toBeGreaterThan(0);
    expect(out.angle.length).toBeGreaterThan(0);
  });

  it("returns the LLM result when valid", async () => {
    vi.mocked(completeJSON).mockResolvedValue({
      variant: "4 minutes to first win. Or your first month is on us.",
      angle: "Loss aversion",
    });
    const out = await generateVariant(COPY);
    expect(out.variant).toBe("4 minutes to first win. Or your first month is on us.");
    expect(out.angle).toBe("Loss aversion");
  });

  it("falls back when the LLM returns an empty variant", async () => {
    vi.mocked(completeJSON).mockResolvedValue({
      variant: "",
      angle: "Direct & benefit-first",
    });
    const out = await generateVariant(COPY);
    expect(out.variant.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/__tests__/generate-variant.test.ts`
Expected: FAIL, "Cannot find module '@/lib/generate-variant'"

- [ ] **Step 3: Write the implementation**

`reactor/src/lib/generate-variant.ts`:

```ts
import { completeJSON } from "./llm";

type VariantPayload = { variant: string; angle: string };

function isVariantPayload(v: unknown): v is VariantPayload {
  const o = v as Partial<VariantPayload> | null;
  return (
    !!o &&
    typeof o.variant === "string" &&
    o.variant.trim().length > 0 &&
    typeof o.angle === "string"
  );
}

const GENERATE_SYSTEM = `You are a launch copywriter. Rewrite the creator's launch copy as a SECOND VARIANT using a different psychological angle than the original (pain-first, loss aversion/urgency, or direct benefit). Keep the creator's voice, keep a similar length. No hype words, no placeholders, no invented facts.
Respond with ONLY valid JSON: {"variant": string, "angle": string}`;

export function fallbackVariant(copy: string): { variant: string; angle: string } {
  const trimmed = copy.trim();
  const sentences = trimmed.split(/(?<=[.!?])\s+/).filter(Boolean);
  const hook = sentences[0] ?? trimmed;
  const body = sentences.slice(1).join(" ") || trimmed;
  const packed = body.length > 160 ? body.slice(0, 160).trimEnd() + "…" : body;
  return {
    angle: "Direct & benefit-first",
    variant: `${hook} ${packed}`.slice(0, 240),
  };
}

export async function generateVariant(
  copy: string,
): Promise<{ variant: string; angle: string }> {
  const trimmed = copy.trim();
  const fallback = fallbackVariant(trimmed);
  try {
    const result = await completeJSON<VariantPayload>(
      {
        system: GENERATE_SYSTEM,
        prompt: `ORIGINAL COPY:\n"""\n${trimmed}\n"""\n\nWrite the second variant.`,
        tier: "smart",
        maxTokens: 400,
      },
      isVariantPayload,
    );
    if (!result.variant.trim()) return fallback;
    return { variant: result.variant, angle: result.angle };
  } catch (err) {
    console.warn("[generate-variant] failed, using fallback:", err);
    return fallback;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/__tests__/generate-variant.test.ts`
Expected: 5 passing

- [ ] **Step 5: Commit**

```bash
git add src/lib/generate-variant.ts src/lib/__tests__/generate-variant.test.ts
git commit -m "feat(reactor): add variant B generation with fallback"
```

---

### Task 4: generate-variant API route + postJson helper

**Goal:** Expose `POST /api/generate-variant` and add a small JSON POST helper to the client utils.

**Files:**
- Create: `reactor/src/app/api/generate-variant/route.ts`
- Modify: `reactor/src/lib/client-utils.ts`

**Acceptance Criteria:**
- [ ] Route returns 400 for missing/short copy, 200 `{variant, angle}` otherwise
- [ ] `postJson<T>` posts JSON and returns the parsed body

**Verify:** `cd "/Users/fpeccatiello/Documents/Opencode Test/reactor" && npm run build && npm run lint` → clean

**Steps:**

- [ ] **Step 1: Add postJson to client-utils.ts**

Append to `reactor/src/lib/client-utils.ts`:

```ts
export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return (await res.json()) as T;
}
```

- [ ] **Step 2: Write the route**

`reactor/src/app/api/generate-variant/route.ts`:

```ts
import { NextResponse } from "next/server";
import { generateVariant } from "@/lib/generate-variant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const copy = typeof body?.copy === "string" ? body.copy.trim() : "";
    if (copy.length < 10) {
      return NextResponse.json({ error: "Copy too short" }, { status: 400 });
    }
    const result = await generateVariant(copy);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}
```

- [ ] **Step 3: Verify build + lint**

Run: `npm run build && npm run lint`
Expected: both clean

- [ ] **Step 4: Commit**

```bash
git add src/app/api/generate-variant/route.ts src/lib/client-utils.ts
git commit -m "feat(reactor): add generate-variant endpoint"
```

---

### Task 5: Frontend — live ticker, results engagement, Generate B button

**Goal:** Live per-variant engagement ticker during simulation, an engagement metrics block in results, and a Generate/Regenerate Variant B button in the copy step.

**Files:**
- Modify: `reactor/src/app/page.tsx`

**Acceptance Criteria:**
- [ ] Simulation step shows a per-variant ticker (likes/replies/reposts/impressions) that updates as batches stream in
- [ ] Results step shows engagement metrics per variant
- [ ] Copy step has a Generate/Regenerate Variant B button with loading and inline error states
- [ ] `npm run build && npm run lint && npm test` all pass

**Verify:** `cd "/Users/fpeccatiello/Documents/Opencode Test/reactor" && npm run build && npm run lint && npm test` → clean

**Steps:**

- [ ] **Step 1: Update imports in page.tsx**

Replace the import block:

```ts
import { useMemo, useState } from "react";
import { AUDIENCES } from "@/lib/audiences";
import { postJson, readNdjson } from "@/lib/client-utils";
import { engagementFromReaction, sumEngagement } from "@/lib/engagement";
import type {
  Audience,
  Reaction,
  SimulationResult,
} from "@/lib/types";
```

- [ ] **Step 2: Add variant-B generation state + handler in Home**

Add state after `const [useB, setUseB] = useState(false);`:

```ts
const [generatingB, setGeneratingB] = useState(false);
const [bAngle, setBAngle] = useState("");
const [bError, setBError] = useState("");
```

Add handler after the `variants` useMemo:

```ts
async function generateB() {
  if (!copyA.trim() || generatingB) return;
  setGeneratingB(true);
  setBError("");
  try {
    const res = await postJson<{ variant: string; angle: string }>("/api/generate-variant", {
      copy: copyA,
    });
    setCopyB(res.variant);
    setBAngle(res.angle);
    setUseB(true);
  } catch (err) {
    setBError(err instanceof Error ? err.message : "Could not generate variant B");
  } finally {
    setGeneratingB(false);
  }
}
```

- [ ] **Step 3: Pass new props to CopyEditor and SimulationView**

Update the `copy` step block:

```ts
        {step === "copy" && (
          <CopyEditor
            copyA={copyA}
            setCopyA={setCopyA}
            copyB={copyB}
            setCopyB={setCopyB}
            useB={useB}
            setUseB={setUseB}
            canRun={copyA.trim().length > 0}
            generatingB={generatingB}
            bAngle={bAngle}
            bError={bError}
            onGenerateB={generateB}
            onBack={() => setStep("audience")}
            onRun={run}
          />
        )}

        {step === "simulate" && (
          <SimulationView
            state={state}
            audienceName={audience?.name ?? ""}
            hasB={variants.length === 2}
          />
        )}
```

- [ ] **Step 4: Update CopyEditor signature + add the Generate B button**

Replace the `CopyEditor` function signature block with:

```ts
function CopyEditor({
  copyA,
  setCopyA,
  copyB,
  setCopyB,
  useB,
  setUseB,
  canRun,
  generatingB,
  bAngle,
  bError,
  onGenerateB,
  onBack,
  onRun,
}: {
  copyA: string;
  setCopyA: (v: string) => void;
  copyB: string;
  setCopyB: (v: string) => void;
  useB: boolean;
  setUseB: (v: boolean) => void;
  canRun: boolean;
  generatingB: boolean;
  bAngle: string;
  bError: string;
  onGenerateB: () => void;
  onBack: () => void;
  onRun: () => void;
}) {
```

Insert the Generate button row between the closing `</label>` of the Variant A label and the "Add variant B" checkbox label:

```tsx
        <div className="flex items-center gap-3">
          <button
            onClick={onGenerateB}
            disabled={generatingB || !copyA.trim()}
            className="rounded-full border border-line px-5 py-2.5 text-sm font-medium disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-1"
          >
            {generatingB
              ? "Generating…"
              : useB && copyB.trim()
                ? "Regenerate variant B"
                : "Generate variant B"}
          </button>
          {bAngle && <span className="text-xs text-ink-3">Angle: {bAngle}</span>}
        </div>
        {bError && (
          <p className="mt-3 rounded-xl bg-pink-1/10 p-3 text-sm text-pink-1">{bError}</p>
        )}
```

- [ ] **Step 5: Add the live ticker to SimulationView**

Update `SimulationView` signature and body:

```ts
function SimulationView({
  state,
  audienceName,
  hasB,
}: {
  state: SimState;
  audienceName: string;
  hasB: boolean;
}) {
  const total = state.variantA.length + state.variantB.length;
  return (
    <div>
      <h1 className="text-4xl font-semibold tracking-tight text-balance">
        Simulating {audienceName}.
      </h1>
      <p className="mt-3 text-ink-2">
        Clones are reacting to your copy in real time.
      </p>
      {state.stageLabel && (
        <p className="mt-2 text-sm text-ink-3">{state.stageLabel}</p>
      )}
      {state.error && (
        <p className="mt-4 rounded-xl bg-pink-1/10 p-4 text-sm text-pink-1">{state.error}</p>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <EngagementTicker label="Variant A" reactions={state.variantA} />
        {hasB && <EngagementTicker label="Variant B" reactions={state.variantB} />}
      </div>
      <div className="mt-8 flex items-center gap-2 text-sm text-ink-2">
        <span className="h-2 w-2 rounded-full bg-blue-1 pulse-dot" />
        {total} reactions streamed
      </div>
      <div className="mt-6 grid gap-2">
        {state.variantA.map((r) => (
          <ReactionCard key={r.followerId} reaction={r} />
        ))}
        {state.variantB.map((r) => (
          <ReactionCard key={r.followerId} reaction={r} />
        ))}
      </div>
    </div>
  );
}

function EngagementTicker({
  label,
  reactions,
}: {
  label: string;
  reactions: Reaction[];
}) {
  const e = useMemo(
    () => sumEngagement(reactions.map(engagementFromReaction)),
    [reactions],
  );
  const stats = [
    { label: "Likes", value: e.likes },
    { label: "Replies", value: e.replies },
    { label: "Reposts", value: e.reposts },
    { label: "Impressions", value: e.impressions },
  ];
  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{label}</span>
        <span className="text-xs text-ink-3">{reactions.length} reactions</span>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
        {stats.map((s) => (
          <div key={s.label}>
            <div className="text-xl font-semibold tabular-nums">{s.value.toLocaleString()}</div>
            <div className="text-[11px] text-ink-3">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Add engagement metrics to ResultsView**

In `ResultsView`, inside each variant card, insert an engagement block after the "By segment" `</div>` (the one ending with `</div>\n            </div>` that closes the segmentScores map):

```tsx
            <div className="mt-5">
              <div className="text-xs font-semibold text-ink-3 uppercase tracking-wide">
                Engagement
              </div>
              <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                <div>
                  <div className="text-lg font-semibold tabular-nums">
                    {v.engagement.likes.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-ink-3">Likes</div>
                </div>
                <div>
                  <div className="text-lg font-semibold tabular-nums">
                    {v.engagement.replies.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-ink-3">Replies</div>
                </div>
                <div>
                  <div className="text-lg font-semibold tabular-nums">
                    {v.engagement.reposts.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-ink-3">Reposts</div>
                </div>
                <div>
                  <div className="text-lg font-semibold tabular-nums">
                    {v.engagement.impressions.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-ink-3">Impressions</div>
                </div>
              </div>
            </div>
```

- [ ] **Step 7: Verify**

Run: `npm run build && npm run lint && npm test`
Expected: all clean, all tests pass

- [ ] **Step 8: Commit**

```bash
git add src/app/page.tsx
git commit -m "feat(reactor): live engagement ticker, results metrics, auto variant B"
```

---

## Final Verification

```bash
cd "/Users/fpeccatiello/Documents/Opencode Test/reactor" && npm run lint && npm test && npm run build
```

Then manual smoke test: `npm run dev`, open http://localhost:3000, select an audience, write copy, click "Generate variant B" (verifies ticker appears with both variants), run the simulation (ticker counts up live), check results panel shows engagement metrics per variant.

## Self-Review Notes

- Spec coverage: engagement model (T1+T2), live ticker (T5), results metrics (T5), auto variant B lib+route+UI (T3+T4+T5), fallback determinism (T3), TDD per task (all), inline errors no alert() (T5).
- Type consistency: `Engagement` defined in `engagement.ts`, imported into `types.ts`, used in `aggregate.ts` and `page.tsx`. `postJson<T>` consistent across route and client.