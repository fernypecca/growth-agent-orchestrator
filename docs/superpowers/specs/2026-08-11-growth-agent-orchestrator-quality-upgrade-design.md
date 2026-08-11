# Design — Growth Agent Orchestrator: Quality + UI Upgrade

Date: 2026-08-11
Status: Approved by user

## Problem

Output quality is mediocre (generic prompts, no self-correction, coverage hallucinates,
empty fallbacks on JSON failure) and the UI is a functional but flat dark list. The tool
must read as a serious AI-orchestration portfolio piece AND produce genuinely usable GTM
material.

## Architecture decision (from analysis)

The 4 current "agents" are fan-out LLM calls, not autonomous subagents. Correct model for
this scope: an **orchestrator + 2-3 specialized workers + a QC reflection pass**. No more
agents than needed; quality comes from prompts + validation + self-review, not agent count.

## Changes

### 1. LLM layer (`src/lib/llm.ts`)
- New `completeJSON<T>(schema validator, retry on invalid JSON, fast→smart escalation)`.
- Descriptive errors instead of empty fallbacks.
- Keep `complete` for non-JSON use.

### 2. Prompt quality (all agents)
- Shared quality bar injected into every system prompt: "senior B2B growth operator, concrete
  numbers, zero fluff, no placeholders, no markdown, valid JSON only".
- One few-shot example per agent.
- **Battlecards**: fanned out per competitor in parallel. Hard rule: messagingAngle must pair
  a specific competitor weakness with a specific brand USP. Counter-narratives anchored to
  their real positioning from ads.
- **Outbound**: enforce >= 4 steps, subject for every step, each step cites persona pain +
  concrete proof, final breakup step, channel-aware (LinkedIn/Email).
- **Coverage**: summarize only real headlines (anti-hallucination); tag signal type
  (pricing/funding/launch/layoff/decline); honest "no material news" when empty.

### 3. QC reflection pass (new)
- One reviewer call evaluates battlecards + outbound against brand + input.
- If flagged weak, regenerate once with the reviewer feedback injected into the prompt.

### 4. New deliverable: Ad Creative (5th)
- Generates 10-12 NEW ads for OUR brand across Meta + Google, using battlecard angles.
- New agent `adCreativeWriter.ts`, new stream event type `adcreative`.

### 5. Pipeline (`src/app/api/orchestrate/route.ts`)
- Battlecards per competitor in parallel (`Promise.all`).
- Granular streaming status events per stage.

### 6. UI/UX (`src/app/page.tsx`, `globals.css`, `layout.tsx`)
- English UI. Fonts: Space Grotesk + JetBrains Mono via `next/font`.
- Two-column layout: sticky input rail left, results right.
- Live pipeline tracker (4-5 stages with spinner → check).
- Battlecards as rich cards (angle/strengths/weaknesses/proof/counter-narratives labeled).
- Coverage with signal-type badges + source links.
- Ad Creative section with per-channel grouping + copy button.
- Export: copy all as Markdown / download `.md`.
- Empty + error states. CTA: "Launch my GTM package".

## Files touched
- `src/lib/llm.ts` (rewrite)
- `src/lib/types.ts` (AdCreative type + stream event)
- `src/lib/agents/battlecardWriter.ts`, `mediaSummarizer.ts`, `outboundDrafter.ts` (prompts + validation)
- `src/lib/agents/adCreativeWriter.ts` (new)
- `src/app/api/orchestrate/route.ts` (pipeline)
- `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css` (UI)
- tests updated to match

## Verification
- Existing vitest suite passes (updated).
- `npm run lint` clean.
- Live E2E via `curl` against local dev server with real API key; all 5 deliverables populated.
