# llm-gateway — Multi-provider Routing — Design Spec

> Shared drop-in replacement for the duplicated `src/lib/llm.ts` across
> reactor, landing-diagnostic, growth-agent-orchestrator and landing-qa.
> Routes each call to the cheapest capable provider; keeps Claude only
> where it earns the price (premium copy → Opus, fallbacks → Sonnet).

## Problem

All 4 tools ship an **identical copy** of `src/lib/llm.ts` calling
`@anthropic-ai/sdk` directly with a `fast`/`smart` tier (haiku / sonnet).
Every token — mechanical or strategic — is billed by Anthropic, and the
copy/paste pattern means a routing change must be repeated in 4 repos.

## Goal

A single module that keeps the **exact same API surface** (`complete()`,
`completeJSON()`) so callers don't change, but decides provider + model
per call based on a declared intent tier. No one picks a model manually.

## API (unchanged for callers, + 1 tier)

```ts
export type ModelTier = "fast" | "smart" | "premium" | "batch";

export type CompleteOptions = {
  system: string;
  prompt: string;
  tier?: ModelTier;       // default "smart"
  maxTokens?: number;     // default 2048
  json?: boolean;
  // batch: async job only. completeBatch() submits + pools for result.
};

export async function complete<T = string>(opts: CompleteOptions): Promise<T>;
export async function completeJSON<T>(opts: CompleteOptions, validate: Validate<T>): Promise<T>;
export async function completeBatch<T>(items: CompleteOptions[]): Promise<T[]>;
```

`completeJSON` keeps its retry-then-escalate loop (initial → retry →
escalate to "smart") exactly as today.

## Routing table

| Tier | Use | Primary provider | Fallback |
|------|-----|------------------|----------|
| `fast` | mechanical: classify, extract, structural QA | Groq (Llama/Qwen) | DeepSeek → claude-haiku |
| `smart` | analysis/reviews/diagnostics, standard copy | DeepSeek / Gemini | claude-sonnet |
| `premium` | critical copy: hero, campaign headlines, client emails | **claude-opus** | claude-sonnet |
| `batch` | bulk/reports/async mass generation | Anthropic Batch API (−50%) | DeepSeek batch |

### Model resolution

`resolveProvider(tier)` returns the active provider+model for a tier,
reading env vars so the table is not hardcoded:

- `GROQ_API_KEY` → `fast` → `llama-3.3-70b-versatile`
- `DEEPSEEK_API_KEY` → `smart` → `deepseek-chat` (via `api.deepseek.com/anthropic`)
- `GEMINI_API_KEY` → `smart` alternative → `gemini-2.x`
- `ANTHROPIC_API_KEY` → `fast` fallback `claude-haiku-4-5`, `smart` fallback
  `claude-sonnet-4-5`, `premium` `claude-opus-4-5`
- Batch: `claude-sonnet-4-5` via Anthropic Message Batches API

If a provider env var is absent, that provider is skipped (no crashes).

### Premium guard (cost control)

Opus is gated. Env `PREMIUM_MONTHLY_LIMIT` (default 50) counts `premium`
calls per month (persisted in a local JSON counter file, reset on month
change). When exhausted → downgrade to `claude-sonnet-4-5` with a
`console.warn`. This prevents Opus leaking into automation.

### Provider normalization

Anthropic calls keep the `@anthropic-ai/sdk`. Non-Anthropic providers
are called through their OpenAI-compatible endpoints wrapped in a thin
adapter that maps `{ system, messages }` → OpenAI chat format, so one
code path handles all providers.

## Prompt caching (P0 win, zero caller change)

System prompts are already static. Anthropic calls set `cache_control`
on the system block so repeated input pays ~10% of base input price.
Cache is automatic on Anthropic's side; we only add the cache marker.

## Logging / observability

Every call logs the resolved route:
```
[llm-gateway] fast → groq:llama-3.3-70b (12ms)
[llm-gateway] premium → claude-opus-4-5 (340ms)
[llm-gateway] premium → claude-sonnet-4-5 (LIMIT EXHAUSTED, downgraded)
```
No secrets, no prompts in logs.

## Error handling

- Per-provider timeout (e.g. 20s) → move to next fallback in chain.
- Network/5xx → next fallback. Schema-invalid JSON → existing
  retry/escalate path in `completeJSON`.
- All providers fail → throw with a clear message (same contract as
  today's `completeJSON` failure).

## Delivery

- Module: `src/lib/llm-gateway.ts` (self-contained, no runtime deps
  beyond the Anthropic SDK + fetch).
- Tests: vitest (`llm-gateway.test.ts`), mirroring reactor's test setup:
  routing table selection, fallback chain on provider failure, premium
  guard exhaustion, JSON parse/validate retry-escalate.
- Integration per app: replace `src/lib/llm.ts` with a thin re-export
  `export * from "@fer/llm-gateway"` (or vendored file copy if npm
  publishing isn't set up yet).

## Out of scope (YAGNI)

Cost dashboards/UI, an HTTP gateway service, latency-based dynamic
routing, semantic task detection (callers declare intent explicitly).

## Env vars (never hardcoded)

`ANTHROPIC_API_KEY` (required), `GROQ_API_KEY`, `DEEPSEEK_API_KEY`,
`GEMINI_API_KEY` (optional), `PREMIUM_MONTHLY_LIMIT` (default 50).

## Testing matrix (TDD)

- Routing: each tier maps to expected provider given env set; missing
  key skips provider; invalid tier falls back to "smart".
- Fallback: primary throws → next provider called; all fail → throws.
- Premium guard: at limit → downgrade + warn; counter resets on new month.
- Batch: submits + polls; resolves array in order.
- JSON: invalid JSON on tier X → retries → escalates to "smart".