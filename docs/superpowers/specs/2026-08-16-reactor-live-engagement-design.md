# Reactor — Live Engagement + Auto Variant B — Design Spec

> Post-build enhancement to Reactor: a Signal-style live engagement
> ticker during simulation and one-click generation of Variant B from
> Variant A copy.

## Concept

Reactor already simulates an audience reacting to launch copy. This
spec adds two things that make the demo feel alive:

1. **Live engagement ticker** — during simulation, likes/replies/
   reposts/impressions tick up in real time per variant, derived
   deterministically from each reaction's score.
2. **Auto Variant B** — a button in the copy step that rewrites
   Variant A into a second variant using a different psychological
   angle (LLM) with a deterministic local fallback.

## Engagement model

A pure function `engagementFromReaction(reaction)` maps a score (0-100)
to a deterministic engagement "ripple":

| Score | Likes | Replies | Reposts | Impressions |
|-------|-------|---------|---------|-------------|
| 45    | ~80   | 0       | 0       | ~960        |
| 70    | ~126  | 1       | 0       | ~1.512      |
| 92    | ~166  | 2       | 1       | ~1.988      |

- Single pure function shared by server and client — no drift between
  the live ticker and the final metrics.
- Derived purely from score → works identically with the deterministic
  fallback, zero extra LLM cost.
- `buildVariantResult` adds `engagement: Engagement` per variant.

### UI

- **Simulation step:** a live ticker per variant (A and B) with the 4
  counters increasing in real time as each reactions batch streams in.
- **Results step:** an engagement metrics panel per variant alongside
  the existing score / objections / rewrite.

## Auto Variant B

New endpoint `POST /api/generate-variant` (body `{ copy: string }`) →
`{ variant: string, angle: string }`.

- **With API key:** LLM rewrites Variant A with a different
  psychological angle (pain-first, loss/urgency, direct benefit) and
  returns the angle name.
- **Without API key (deterministic fallback):** local template
  transform — shorter hook + benefit + CTA. Always works.
- Guard: empty or <10 char copy → 400.

### UI (copy step)

- Button **"Generate variant B"** when A has text and B is empty.
- If B exists → button becomes **"Regenerate"** (replaces B).
- Loading state (spinner) while generating; inline error state (no
  `alert()`).

## Architecture

**New files:**
- `src/lib/engagement.ts` — `engagementFromReaction(reaction)` (pure,
  tested) + `Engagement` aggregation.
- `src/lib/generate-variant.ts` — `generateVariant(copy)` orchestrating
  LLM + fallback; `fallbackVariant(copy)` deterministic.
- `src/app/api/generate-variant/route.ts` — POST endpoint.

**Modified files:**
- `src/lib/types.ts` — new `Engagement` type; `VariantResult` gains
  `engagement: Engagement`.
- `src/lib/aggregate.ts` — `buildVariantResult` computes and attaches
  `engagement`.
- `src/lib/simulate.ts` — unchanged (engagement derives client-side from
  score during streaming).
- `src/app/api/simulate/route.ts` — unchanged streaming; `results` event
  already carries `VariantResult` including the new engagement.
- `src/app/page.tsx` — live ticker per variant, results engagement
  panel, generate/regenerate Variant B button.
- `src/lib/client-utils.ts` — small JSON POST helper reused for the new
  endpoint.

## Data flow

1. **Simulation:** each `reactions` batch → client runs
   `engagementFromReaction` per reaction → sums into that variant's live
   counters. Final `results` event carries server-computed totals (same
   function → they match).
2. **Variant B:** client → `POST /api/generate-variant` → LLM/fallback →
   variant B + angle label shown in the B textarea.

## Error handling

- LLM failure or missing key → `fallbackVariant`.
- Regenerating replaces an existing manual B (intended).
- Inline button error state, consistent with existing UI patterns.

## Testing (TDD)

- `engagement.test.ts` — ripples per score, monotonicity, bounds
  (score 0 and 100).
- `generate-variant.test.ts` — deterministic fallback, empty copy guard,
  response shape.