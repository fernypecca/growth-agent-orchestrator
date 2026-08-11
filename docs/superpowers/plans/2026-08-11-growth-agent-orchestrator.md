# Growth Agent Orchestrator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Next.js app where an orchestrator runs 4 LLM agents — scrape competitor ads (Google ATC live + Meta with 3-layer fallback), summarize media coverage (Google News RSS), write brand battlecards, and draft personalized outbound sequences. Portfolio demo, validated locally, then deployed to Vercel.

**Architecture:** Next.js App Router + TypeScript + Tailwind. `/api/orchestrate` streams NDJSON events (robust on Vercel hobby, which exempts streaming functions from duration limits). The 4 agents live in `lib/agents/` and share an abstract LLM layer (`lib/llm.ts`, Claude default). Data sources in `lib/sources/`. A Playwright seed script (`scripts/seed-meta.ts`) pre-populates `data/meta-ads-cache.json` with real Meta ads so the demo never breaks.

**Tech Stack:** Next.js 15/16 (create-next-app latest), Anthropic SDK, fast-xml-parser (RSS), playwright (seed script), vitest (tests), tsx (run TS scripts).

**Spec:** `docs/superpowers/specs/2026-08-11-growth-agent-orchestrator-design.md`

**File map:**
- `growth-agent-orchestrator/app/page.tsx` — single-page: form + results (client component)
- `growth-agent-orchestrator/app/api/orchestrate/route.ts` — streaming orchestrator
- `growth-agent-orchestrator/lib/types.ts` — shared types
- `growth-agent-orchestrator/lib/llm.ts` — abstract Claude layer
- `growth-agent-orchestrator/lib/agents/adScraper.ts`
- `growth-agent-orchestrator/lib/agents/mediaSummarizer.ts`
- `growth-agent-orchestrator/lib/agents/battlecardWriter.ts`
- `growth-agent-orchestrator/lib/agents/outboundDrafter.ts`
- `growth-agent-orchestrator/lib/sources/google-ads.ts`
- `growth-agent-orchestrator/lib/sources/meta.ts`
- `growth-agent-orchestrator/lib/sources/news.ts`
- `growth-agent-orchestrator/scripts/seed-meta.ts`
- `growth-agent-orchestrator/data/meta-ads-cache.json`
- `growth-agent-orchestrator/.env.local` / `.env.example`

---

### Task 1: Scaffold Next.js app + deps + gitignore + env

**Goal:** Working Next.js TypeScript + Tailwind skeleton with all dependencies and env plumbing.

**Files:**
- Create: `growth-agent-orchestrator/` (scaffold)
- Create: `growth-agent-orchestrator/.gitignore`
- Create: `growth-agent-orchestrator/.env.example`
- Create: `growth-agent-orchestrator/.env.local`
- Modify: `growth-agent-orchestrator/package.json` (scripts: `test`)

**Acceptance Criteria:**
- [ ] `npm run build` passes with zero errors
- [ ] `npm run dev` renders the default page on localhost
- [ ] `.env.local` is gitignored, `.env.example` is committed

**Verify:** `cd growth-agent-orchestrator && npm run build`

**Steps:**

- [ ] **Step 1: Scaffold with create-next-app (non-interactive)**

```bash
cd "/Users/fpeccatiello/Documents/Opencode Test"
npx create-next-app@latest growth-agent-orchestrator \
  --typescript --tailwind --eslint --app \
  --src-dir --import-alias "@/*" --use-npm --yes
```

If prompted for Turbopack, accept the default (Yes).

- [ ] **Step 2: Install dependencies**

```bash
cd growth-agent-orchestrator
npm install @anthropic-ai/sdk fast-xml-parser playwright
npm install -D vitest tsx
```

- [ ] **Step 3: Update package.json scripts**

Edit `package.json` → `"scripts"` → add:

```json
"test": "vitest run",
"seed:meta": "tsx scripts/seed-meta.ts"
```

- [ ] **Step 4: Write `.gitignore` (replace scaffold defaults)**

```
# deps
/node_modules
# next.js
/.next/
/out/
# production
/build
# misc
.DS_Store
*.pem
# debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*
# env files — .env.local is NOT committed
.env
.env*.local
# playwright
/test-results/
/playwright-report/
```

- [ ] **Step 5: Write `.env.example` and `.env.local`**

`.env.example` (committed):

```
# Anthropic API key — required. Get one at https://console.anthropic.com
ANTHROPIC_API_KEY=

# Optional: override model names (defaults below)
# ANTHROPIC_FAST_MODEL=claude-haiku-4-5
# ANTHROPIC_SMART_MODEL=claude-sonnet-4-5

# Optional: official Meta Ad Library API token (else cache is used)
# META_AD_LIBRARY_TOKEN=

# Google Ads Transparency Center region code (default: US)
# GATC_REGION=US
```

`.env.local` (NOT committed — user fills the key):

```
ANTHROPIC_API_KEY=
```

- [ ] **Step 6: Verify**

```bash
npm run build
```

Expected: "Compiled successfully" / zero errors.

- [ ] **Step 7: Commit**

```bash
cd "/Users/fpeccatiello/Documents/Opencode Test"
git add growth-agent-orchestrator
git commit -m "feat: scaffold next.js app for growth agent orchestrator"
```

---

### Task 2: Shared types + abstract LLM layer

**Goal:** `lib/types.ts` (all shared types) and `lib/llm.ts` (Claude abstraction with fast/smart model routing).

**Files:**
- Create: `growth-agent-orchestrator/lib/types.ts`
- Create: `growth-agent-orchestrator/lib/llm.ts`
- Create: `growth-agent-orchestrator/lib/__tests__/llm.test.ts`

**Acceptance Criteria:**
- [ ] `complete()` resolves model names from env with sensible defaults
- [ ] `complete({ json: true })` returns parsed JSON
- [ ] Unit test passes with mocked Anthropic client

**Verify:** `npm test`

**Steps:**

- [ ] **Step 1: Write the failing test**

Create `lib/__tests__/llm.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";

vi.mock("@anthropic-ai/sdk", () => {
  const create = vi.fn().mockResolvedValue({
    content: [{ type: "text", text: '{"ok":true}' }],
  });
  return {
    default: class {
      messages = { create };
    },
  };
});

import { resolveModel, complete } from "@/lib/llm";

describe("llm layer", () => {
  it("resolves fast model from env with default", () => {
    const before = process.env.ANTHROPIC_FAST_MODEL;
    delete process.env.ANTHROPIC_FAST_MODEL;
    expect(resolveModel("fast")).toBe("claude-haiku-4-5");
    process.env.ANTHROPIC_FAST_MODEL = before;
  });

  it("resolves smart model from env with default", () => {
    const before = process.env.ANTHROPIC_SMART_MODEL;
    delete process.env.ANTHROPIC_SMART_MODEL;
    expect(resolveModel("smart")).toBe("claude-sonnet-4-5");
    process.env.ANTHROPIC_SMART_MODEL = before;
  });

  it("parses JSON output when json:true", async () => {
    const result = await complete({ system: "s", prompt: "p", json: true });
    expect(result).toEqual({ ok: true });
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npm test` → Expected: FAIL (module `@/lib/llm` not found).

- [ ] **Step 3: Write `lib/types.ts`**

```ts
export type Ad = {
  source: "meta-api" | "meta-scraper" | "meta-cache" | "google-ctc";
  competitor: string;
  platform: string;
  headline: string;
  body: string[];
  cta: string;
  displayUrl: string;
  spendRange?: string;
  impressionsRange?: string;
  startDate?: string;
  endDate?: string;
};

export type NewsItem = {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  snippet: string;
};

export type CoverageSummary = {
  competitor: string;
  summary: string;
  items: NewsItem[];
};

export type Battlecard = {
  competitor: string;
  positioning: string;
  strengths: string[];
  weaknesses: string[];
  messagingAngle: string;
  counterNarratives: string[];
  proofPoints: string[];
};

export type OutboundStep = {
  subject?: string;
  purpose: string;
  body: string;
};

export type OutboundSequence = {
  persona: string;
  steps: OutboundStep[];
};

export type OrchestrateInput = {
  brand: { name: string; positioning: string; usps: string[] };
  competitors: string[];
  industry: string;
  persona: {
    role: string;
    companySize: string;
    painPoints: string[];
    channels: string[];
  };
};

export type OrchestrateResult = {
  ads: Ad[];
  coverage: CoverageSummary[];
  battlecards: Battlecard[];
  sequences: OutboundSequence[];
};
```

- [ ] **Step 4: Write `lib/llm.ts`**

```ts
import Anthropic from "@anthropic-ai/sdk";
import { env } from "process";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export type ModelTier = "fast" | "smart";

export function resolveModel(tier: ModelTier): string {
  if (tier === "fast") {
    return process.env.ANTHROPIC_FAST_MODEL || "claude-haiku-4-5";
  }
  return process.env.ANTHROPIC_SMART_MODEL || "claude-sonnet-4-5";
}

export type CompleteOptions = {
  system: string;
  prompt: string;
  tier?: ModelTier;
  maxTokens?: number;
  json?: boolean;
};

export async function complete<T = string>(opts: CompleteOptions): Promise<T> {
  const system = opts.json
    ? `${opts.system}\n\nCRITICAL: Respond with ONLY valid JSON. No markdown fences, no prose, no trailing commas.`
    : opts.system;

  const msg = await anthropic.messages.create({
    model: resolveModel(opts.tier ?? "smart"),
    max_tokens: opts.maxTokens ?? 2048,
    system,
    messages: [{ role: "user", content: opts.prompt }],
  });

  const text = msg.content
    .filter((b) => b.type === "text")
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("");

  if (!opts.json) return text as T;
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned) as T;
  } catch (err) {
    throw new Error(`LLM returned invalid JSON: ${text.slice(0, 200)}`);
  }
}
```

- [ ] **Step 5: Add vitest config for `@/` alias**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
  test: { environment: "node" },
});
```

- [ ] **Step 6: Run test, verify it passes**

Run: `npm test` → Expected: all 3 tests PASS.

- [ ] **Step 7: Commit**

```bash
git add growth-agent-orchestrator/lib growth-agent-orchestrator/vitest.config.ts growth-agent-orchestrator/package.json growth-agent-orchestrator/package-lock.json
git commit -m "feat: shared types + abstract claude llm layer"
```

---

### Task 3: Google Ads Transparency Center source

**Goal:** `lib/sources/google-ads.ts` scrapes real competitor ads from the Google Ads Transparency Center JSON API (undocumented, plain HTTP).

**Files:**
- Create: `growth-agent-orchestrator/lib/sources/google-ads.ts`
- Create: `growth-agent-orchestrator/lib/sources/__tests__/google-ads.test.ts`
- Create: `growth-agent-orchestrator/lib/sources/__tests__/fixtures/google-ctc.json`

**Acceptance Criteria:**
- [ ] `scrapeGoogleAds(competitor)` returns `Ad[]` mapped defensively from the raw JSON
- [ ] Empty/malformed responses return `[]`, never throw
- [ ] Parser unit test passes against fixture

**Verify:** `npm test`

**Steps:**

- [ ] **Step 1: Write the failing test + fixture**

Create fixture `lib/sources/__tests__/fixtures/google-ctc.json`:

```json
{
  "results": [
    {
      "incentivizedAd": false,
      "advertiser": "Acme Corp",
      "headline": "Slash your ACV by 30%",
      "descriptions": ["Enterprise pricing done right.", "No annual lock-in."],
      "displayUrl": "acme.io",
      "spendRange": "500-1000 USD",
      "impressionsRange": "10K-50K",
      "startDate": "2026-01-01",
      "endDate": "2026-07-31",
      "platform": "DISPLAY|SEARCH",
      "regions": ["US"]
    },
    {
      "incentivizedAd": false,
      "advertiser": "Acme Corp",
      "headline": "Second campaign",
      "descriptions": [],
      "displayUrl": "acme.io/pricing",
      "spendRange": "100-500 USD",
      "impressionsRange": "1K-10K",
      "startDate": "2026-03-01",
      "endDate": "2026-07-31",
      "platform": "YOUTUBE",
      "regions": ["US"]
    }
  ]
}
```

Create `lib/sources/__tests__/google-ads.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import fixture from "./fixtures/google-ctc.json";

vi.stubGlobal(
  "fetch",
  vi.fn(async () =>
    Promise.resolve(new Response(JSON.stringify(fixture), { status: 200 })),
  ),
);

import { parseGoogleAdsResponse, scrapeGoogleAds } from "@/lib/sources/google-ads";

describe("google-ads source", () => {
  it("parses raw response into Ad[]", () => {
    const ads = parseGoogleAdsResponse(JSON.stringify(fixture), "Acme Corp");
    expect(ads).toHaveLength(2);
    expect(ads[0].source).toBe("google-ctc");
    expect(ads[0].competitor).toBe("Acme Corp");
    expect(ads[0].headline).toContain("ACV");
    expect(ads[0].cta).toBe("acme.io");
  });

  it("returns [] on malformed payload", () => {
    expect(parseGoogleAdsResponse("not json", "Acme Corp")).toEqual([]);
    expect(parseGoogleAdsResponse('{"results": null}', "Acme Corp")).toEqual([]);
  });

  it("scrapeGoogleAds returns [] on HTTP error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.resolve(new Response("nope", { status: 500 }))),
    );
    const ads = await scrapeGoogleAds("Acme Corp");
    expect(ads).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npm test` → Expected: FAIL (module `@/lib/sources/google-ads` not found).

- [ ] **Step 3: Write `lib/sources/google-ads.ts`**

```ts
import type { Ad } from "@/lib/types";

const ENDPOINT = "https://adstransparency.google.com/transparency/api/ads";

function region(): string {
  return process.env.GATC_REGION || "US";
}

function parsePlatform(raw: string): string {
  return raw.split("|").map((p) => p.trim()).filter(Boolean).join(", ") || "ALL";
}

export function parseGoogleAdsResponse(raw: string, competitor: string): Ad[] {
  try {
    const json = JSON.parse(raw);
    const results = Array.isArray(json?.results) ? json.results : [];
    return results
      .map((r: Record<string, unknown>): Ad | null => {
        const headline = typeof r.headline === "string" ? r.headline : "";
        if (!headline && !Array.isArray(r.descriptions)) return null;
        return {
          source: "google-ctc",
          competitor,
          platform: parsePlatform(typeof r.platform === "string" ? r.platform : "ALL"),
          headline,
          body: Array.isArray(r.descriptions)
            ? r.descriptions.filter((d): d is string => typeof d === "string")
            : [],
          cta: typeof r.displayUrl === "string" ? r.displayUrl : "",
          displayUrl: typeof r.displayUrl === "string" ? r.displayUrl : "",
          spendRange: typeof r.spendRange === "string" ? r.spendRange : undefined,
          impressionsRange:
            typeof r.impressionsRange === "string" ? r.impressionsRange : undefined,
          startDate: typeof r.startDate === "string" ? r.startDate : undefined,
          endDate: typeof r.endDate === "string" ? r.endDate : undefined,
        };
      })
      .filter((a): a is Ad => a !== null);
  } catch {
    return [];
  }
}

export async function scrapeGoogleAds(competitor: string): Promise<Ad[]> {
  const url = `${ENDPOINT}?dateRange=last30d&q=${encodeURIComponent(
    competitor,
  )}&region=${region()}&page=1`;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
        Accept: "application/json",
      },
    });
    if (!res.ok) return [];
    return parseGoogleAdsResponse(await res.text(), competitor);
  } catch {
    return [];
  }
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npm test` → Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add growth-agent-orchestrator/lib/sources
git commit -m "feat: google ads transparency center scraper"
```

---

### Task 4: Meta ads source (3-layer fallback) + cache

**Goal:** `lib/sources/meta.ts` returns real Meta ads with priority: official API (if token) → Playwright (dev only) → cache. Plus a shared cache reader used by the demo.

**Files:**
- Create: `growth-agent-orchestrator/lib/sources/meta.ts`
- Create: `growth-agent-orchestrator/lib/sources/__tests__/meta.test.ts`
- Create: `growth-agent-orchestrator/data/meta-ads-cache.json` (seed structure; real data added in Task 5)

**Acceptance Criteria:**
- [ ] `loadMetaAdsCache()` reads and validates `data/meta-ads-cache.json`
- [ ] `getMetaAds(competitors)` returns `Ad[]` (from token source if configured, else cache)
- [ ] Unit tests pass with fixture cache

**Verify:** `npm test`

**Steps:**

- [ ] **Step 1: Write seed cache structure + failing test**

Create `data/meta-ads-cache.json`:

```json
{
  "generatedAt": "2026-08-11T00:00:00.000Z",
  "note": "Populated by scripts/seed-meta.ts with real ads from the Meta Ad Library. Commit this file so the demo always works.",
  "ads": []
}
```

Create `lib/sources/__tests__/meta.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { loadMetaAdsCache } from "@/lib/sources/meta";

describe("meta cache", () => {
  it("loads valid cache file", () => {
    const cache = loadMetaAdsCache();
    expect(Array.isArray(cache.ads)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npm test` → Expected: FAIL (module `@/lib/sources/meta` not found).

- [ ] **Step 3: Write `lib/sources/meta.ts`**

```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Ad } from "@/lib/types";

export type MetaCache = { generatedAt: string; ads: Ad[] };

export function loadMetaAdsCache(): MetaCache {
  try {
    const file = path.join(process.cwd(), "data", "meta-ads-cache.json");
    const raw = readFileSync(file, "utf-8");
    const parsed = JSON.parse(raw) as MetaCache;
    return { generatedAt: parsed.generatedAt ?? "", ads: Array.isArray(parsed.ads) ? parsed.ads : [] };
  } catch {
    return { generatedAt: "", ads: [] };
  }
}

async function scrapeViaOfficialApi(competitor: string): Promise<Ad[]> {
  const token = process.env.META_AD_LIBRARY_TOKEN;
  if (!token) return [];
  // Meta Ad Library API — requires Facebook developer app + business verification.
  // Search ads by page name via the Marketing API adlibrary endpoint.
  const url = `https://graph.facebook.com/v21.0/adlibrary?search_terms=${encodeURIComponent(
    competitor,
  )}&ad_type=ALL&countries=["US"]&fields=id,page_name,ad_creative_body,ad_creative_link_caption,ad_creative_link_description,ad_creative_link_title,ad_delivery_start_time,ad_delivery_stop_time,spend,impressions,platform_positions&limit=25&access_token=${token}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: Array<Record<string, unknown>>;
    };
    return (json.data ?? []).map((r) => ({
      source: "meta-api" as const,
      competitor,
      platform: Array.isArray(r.platform_positions)
        ? (r.platform_positions as string[]).join(", ")
        : "ALL",
      headline: (r.ad_creative_link_title as string) ?? "",
      body: [r.ad_creative_body as string].filter(Boolean),
      cta: (r.ad_creative_link_caption as string) ?? "",
      displayUrl: (r.ad_creative_link_description as string) ?? "",
      spendRange: r.spend ? `$${r.spend}` : undefined,
      impressionsRange: r.impressions ? `${r.impressions}` : undefined,
      startDate: (r.ad_delivery_start_time as string)?.slice(0, 10),
      endDate: (r.ad_delivery_stop_time as string)?.slice(0, 10),
    }));
  } catch {
    return [];
  }
}

async function scrapeViaPlaywright(competitor: string): Promise<Ad[]> {
  // Only used in local dev when explicitly enabled — Chromium on Vercel is too heavy.
  if (process.env.NODE_ENV === "production" || !process.env.META_SCRAPE_ENABLED) return [];
  try {
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto("https://www.facebook.com/ads/library/", {
      waitUntil: "domcontentloaded",
    });
    const sessionId = crypto.randomUUID();
    const url = `https://www.facebook.com/ads/library/async/search_ads/?session_id=${sessionId}&count=25&q=${encodeURIComponent(
      competitor,
    )}&active_status=active&country=US&ad_type=all&media_type=all&search_type=keyword_exact_phrase`;
    const resp = await page.request.get(url);
    const json = (await resp.json()) as { payload?: string };
    await browser.close();
    return extractAdsFromPayload(json.payload ?? "", competitor);
  } catch {
    return [];
  }
}

export function extractAdsFromPayload(html: string, competitor: string): Ad[] {
  // Defensive extraction — Meta's DOM/HTML changes frequently. Logs a warning on empty.
  const blocks = html.split(/<div class="[^"]*_7jvw[^"]*"/).slice(1);
  if (blocks.length === 0) {
    console.warn(`[meta] no ad blocks matched for "${competitor}" — DOM may have changed`);
  }
  return blocks.slice(0, 25).map((block) => {
    const strip = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const text = strip(block);
    const headlineMatch = block.match(/<a[^>]*class="[^"]*x1i10hfl[^"]*"[^>]*>([\s\S]*?)<\/a>/);
    const headline = headlineMatch ? strip(headlineMatch[1]) : text.slice(0, 80);
    return {
      source: "meta-scraper" as const,
      competitor,
      platform: "Meta (Facebook/Instagram)",
      headline,
      body: [text].filter(Boolean),
      cta: "",
      displayUrl: competitor,
      startDate: undefined,
      endDate: undefined,
    };
  });
}

export async function getMetaAds(competitors: string[]): Promise<Ad[]> {
  const all: Ad[] = [];
  for (const c of competitors) {
    const viaApi = await scrapeViaOfficialApi(c);
    if (viaApi.length > 0) {
      all.push(...viaApi);
      continue;
    }
    const viaScraper = await scrapeViaPlaywright(c);
    if (viaScraper.length > 0) {
      all.push(...viaScraper);
      continue;
    }
    const cache = loadMetaAdsCache();
    all.push(...cache.ads.filter((a) => a.competitor === c));
  }
  return all;
}
```

Note: `Ad` has no `id` field — the spread `{ id }` is intentionally discarded by the cast. Remove it if TS complains; keep the rest.

- [ ] **Step 4: Run test, verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add growth-agent-orchestrator/lib/sources/meta.ts growth-agent-orchestrator/data
git commit -m "feat: meta ads 3-layer source with cache fallback"
```

---

### Task 5: Playwright seed script → real Meta ads in cache

**Goal:** `scripts/seed-meta.ts` scrapes real Meta Ad Library data for a configurable competitor list and writes it to `data/meta-ads-cache.json`.

**Files:**
- Create: `growth-agent-orchestrator/scripts/seed-meta.ts`
- Modify: `growth-agent-orchestrator/data/meta-ads-cache.json` (populated by running the script)

**Acceptance Criteria:**
- [ ] Script runs locally and writes ads to cache (even partial extraction is OK — log warnings)
- [ ] Cache file remains committed so the demo works without a token
- [ ] Rerunning the script overwrites the cache (idempotent)

**Verify:** `npm run seed:meta` → cache file has a non-empty `ads` array (or warnings if Meta changed DOM)

**Steps:**

- [ ] **Step 1: Write `scripts/seed-meta.ts`**

```ts
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { extractAdsFromPayload } from "../lib/sources/meta";
import type { Ad } from "../lib/types";

const COMPETITORS = (process.env.SEED_COMPETITORS ?? "HubSpot,Salesloft,Outreach")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

async function scrapeCompetitor(page: any, competitor: string): Promise<Ad[]> {
  await page.goto("https://www.facebook.com/ads/library/", {
    waitUntil: "domcontentloaded",
  });
  const sessionId = crypto.randomUUID();
  const url = `https://www.facebook.com/ads/library/async/search_ads/?session_id=${sessionId}&count=25&q=${encodeURIComponent(
    competitor,
  )}&active_status=active&country=US&ad_type=all&media_type=all&search_type=keyword_exact_phrase`;
  const resp = await page.request.get(url);
  const json = (await resp.json()) as { payload?: string };
  return extractAdsFromPayload(json.payload ?? "", competitor);
}

async function main() {
  console.log(`Seeding Meta ads for: ${COMPETITORS.join(", ")}`);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const ads: Ad[] = [];
  for (const competitor of COMPETITORS) {
    const found = await scrapeCompetitor(page, competitor);
    console.log(`[${competitor}] ${found.length} ads extracted`);
    ads.push(...found);
  }
  await browser.close();
  const cache = { generatedAt: new Date().toISOString(), ads };
  const out = path.join(process.cwd(), "data", "meta-ads-cache.json");
  writeFileSync(out, JSON.stringify(cache, null, 2));
  console.log(`Wrote ${ads.length} ads to ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

- [ ] **Step 2: Install the browser binary and run**

```bash
cd growth-agent-orchestrator
npx playwright install chromium
npm run seed:meta
```

Expected: per-competitor log lines + "Wrote N ads to …". If N=0, inspect warnings, adjust selectors in `extractAdsFromPayload`, rerun. The pipeline still works via cache regardless.

- [ ] **Step 3: Verify cache is committed and demo-usable**

```bash
git add growth-agent-orchestrator/data/meta-ads-cache.json growth-agent-orchestrator/scripts
git commit -m "feat: meta ad library seed script with real ads cache"
```

---

### Task 6: News source (Google News RSS)

**Goal:** `lib/sources/news.ts` fetches Google News RSS for a query and parses to `NewsItem[]`.

**Files:**
- Create: `growth-agent-orchestrator/lib/sources/news.ts`
- Create: `growth-agent-orchestrator/lib/sources/__tests__/news.test.ts`
- Create: `growth-agent-orchestrator/lib/sources/__tests__/fixtures/news-rss.xml`

**Acceptance Criteria:**
- [ ] `fetchNews(query)` returns `NewsItem[]` with title/source/url/date/snippet
- [ ] Malformed XML returns `[]`
- [ ] Parser unit test passes against fixture

**Verify:** `npm test`

**Steps:**

- [ ] **Step 1: Write failing test + fixture**

Fixture `lib/sources/__tests__/fixtures/news-rss.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>Google News</title>
  <item>
    <title>Salesloft raises $100M</title>
    <link>https://example.com/salesloft</link>
    <pubDate>Mon, 03 Aug 2026 12:00:00 GMT</pubDate>
    <source url="https://example.com">Example News</source>
    <description>Salesloft announced a new funding round...</description>
  </item>
</channel>
</rss>
```

Test `lib/sources/__tests__/news.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import fixture from "./fixtures/news-rss.xml?raw";
import { parseNewsRss, fetchNews } from "@/lib/sources/news";

describe("news source", () => {
  it("parses rss fixture into NewsItem[]", () => {
    const items = parseNewsRss(fixture);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Salesloft raises $100M");
    expect(items[0].source).toBe("Example News");
    expect(items[0].url).toContain("example.com");
  });

  it("returns [] for malformed xml", () => {
    expect(parseNewsRss("<not xml")).toEqual([]);
  });

  it("fetchNews returns [] on fetch error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("net"))));
    expect(await fetchNews("anything")).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npm test` → Expected: FAIL.

- [ ] **Step 3: Write `lib/sources/news.ts`**

```ts
import { XMLParser } from "fast-xml-parser";
import type { NewsItem } from "@/lib/types";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
});

export function parseNewsRss(xml: string): NewsItem[] {
  try {
    const doc = parser.parse(xml);
    const items = doc?.rss?.channel?.item;
    const list = Array.isArray(items) ? items : items ? [items] : [];
    return list
      .map((it: Record<string, unknown>): NewsItem => ({
        title: String(it.title ?? "").trim(),
        source:
          (it.source && typeof it.source === "object"
            ? it.source["#text"]
            : String(it.source ?? "")) || "",
        url: String(it.link ?? "").trim(),
        publishedAt: String(it.pubDate ?? "").trim(),
        snippet: String(it.description ?? "")
          .replace(/<[^>]+>/g, " ")
          .trim(),
      }))
      .filter((n) => n.title && n.url);
  } catch {
    return [];
  }
}

export async function fetchNews(query: string): Promise<NewsItem[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
    query,
  )}&hl=en-US&gl=US&ceid=US:en`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 growth-agent-orchestrator" },
    });
    if (!res.ok) return [];
    return parseNewsRss(await res.text());
  } catch {
    return [];
  }
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add growth-agent-orchestrator/lib/sources/news.ts growth-agent-orchestrator/lib/sources/__tests__/news.test.ts growth-agent-orchestrator/lib/sources/__tests__/fixtures/news-rss.xml
git commit -m "feat: google news rss source"
```

---

### Task 7: adScraper agent

**Goal:** `lib/agents/adScraper.ts` combines Google + Meta sources into one `Ad[]` per competitor list.

**Files:**
- Create: `growth-agent-orchestrator/lib/agents/adScraper.ts`
- Create: `growth-agent-orchestrator/lib/agents/__tests__/adScraper.test.ts`

**Acceptance Criteria:**
- [ ] `scrapeAds(competitors)` merges both sources, marks source per ad
- [ ] A failing source never rejects the whole call

**Verify:** `npm test`

**Steps:**

- [ ] **Step 1: Write failing test**

```ts
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sources/google-ads", () => ({
  scrapeGoogleAds: vi.fn(async (c: string) => [
    {
      source: "google-ctc",
      competitor: c,
      platform: "SEARCH",
      headline: "Google ad",
      body: [],
      cta: "acme.io",
      displayUrl: "acme.io",
    },
  ]),
}));
vi.mock("@/lib/sources/meta", () => ({
  getMetaAds: vi.fn(async (cs: string[]) => [
    {
      source: "meta-cache",
      competitor: cs[0],
      platform: "Meta",
      headline: "Meta ad",
      body: [],
      cta: "",
      displayUrl: cs[0],
    },
  ]),
}));

import { scrapeAds } from "@/lib/agents/adScraper";

describe("adScraper", () => {
  it("merges google + meta ads per competitor", async () => {
    const ads = await scrapeAds(["Acme"]);
    expect(ads).toHaveLength(2);
    expect(ads.some((a) => a.source === "google-ctc")).toBe(true);
    expect(ads.some((a) => a.source === "meta-cache")).toBe(true);
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npm test` → Expected: FAIL.

- [ ] **Step 3: Write `lib/agents/adScraper.ts`**

```ts
import { scrapeGoogleAds } from "@/lib/sources/google-ads";
import { getMetaAds } from "@/lib/sources/meta";
import type { Ad } from "@/lib/types";

export async function scrapeAds(competitors: string[]): Promise<Ad[]> {
  const [googleResults, metaResults] = await Promise.allSettled([
    Promise.all(competitors.map((c) => scrapeGoogleAds(c))),
    getMetaAds(competitors),
  ]);

  const google = googleResults.status === "fulfilled" ? googleResults.value.flat() : [];
  const meta = metaResults.status === "fulfilled" ? metaResults.value : [];

  return [...google, ...meta];
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add growth-agent-orchestrator/lib/agents/adScraper.ts growth-agent-orchestrator/lib/agents/__tests__/adScraper.test.ts
git commit -m "feat: ad scraper agent"
```

---

### Task 8: mediaSummarizer agent

**Goal:** `lib/agents/mediaSummarizer.ts` fetches news per competitor + industry and asks Claude (fast) for 2-3 sentence summaries → `CoverageSummary[]`.

**Files:**
- Create: `growth-agent-orchestrator/lib/agents/mediaSummarizer.ts`
- Create: `growth-agent-orchestrator/lib/agents/__tests__/mediaSummarizer.test.ts`

**Acceptance Criteria:**
- [ ] Returns one `CoverageSummary` per competitor
- [ ] Falls back to a manual snippet summary if the LLM call fails

**Verify:** `npm test`

**Steps:**

- [ ] **Step 1: Write failing test**

```ts
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sources/news", () => ({
  fetchNews: vi.fn(async () => [
    {
      title: "Acme raises $50M",
      source: "Example",
      url: "https://example.com",
      publishedAt: "2026-08-01",
      snippet: "Acme raised a round to expand AI features.",
    },
  ]),
}));

vi.mock("@/lib/llm", () => ({
  complete: vi.fn(async () => ({ summary: "Acme is expanding AI-driven features." })),
}));

import { summarizeCoverage } from "@/lib/agents/mediaSummarizer";

describe("mediaSummarizer", () => {
  it("produces one coverage summary per competitor", async () => {
    const out = await summarizeCoverage({
      competitors: ["Acme"],
      industry: "SaaS",
      brand: { name: "Us", positioning: "p", usps: [] },
      persona: { role: "r", companySize: "s", painPoints: [], channels: [] },
    });
    expect(out).toHaveLength(1);
    expect(out[0].competitor).toBe("Acme");
    expect(out[0].summary.length).toBeGreaterThan(0);
    expect(out[0].items).toHaveLength(1);
  });
});
```

Note: use the real `OrchestrateInput` shape; the mock `complete` returns the JSON object directly, and the agent casts it.

- [ ] **Step 2: Run test, verify it fails**

Run: `npm test` → Expected: FAIL.

- [ ] **Step 3: Write `lib/agents/mediaSummarizer.ts`**

```ts
import { fetchNews } from "@/lib/sources/news";
import { complete } from "@/lib/llm";
import type { CoverageSummary, OrchestrateInput } from "@/lib/types";

export async function summarizeCoverage(
  input: OrchestrateInput,
): Promise<CoverageSummary[]> {
  const queries = [...input.competitors, input.industry];
  const out: CoverageSummary[] = [];
  for (const q of queries) {
    const items = await fetchNews(q);
    const summary = await summarize(q, items);
    out.push({ competitor: q, summary, items: items.slice(0, 5) });
  }
  return out;
}

async function summarize(
  query: string,
  items: { title: string; source: string }[],
): Promise<string> {
  const titles = items.map((i) => `- ${i.title} (${i.source})`).join("\n");
  try {
    const result = (await complete({
      system:
        "You are a media intelligence analyst. Summarize competitive media coverage in 2-3 crisp sentences, focusing on strategy signals. Respond with ONLY a JSON object: {\"summary\": string}.",
      prompt: `Query: ${query}\n\nRecent headlines:\n${titles}\n\nWrite the summary.`,
      tier: "fast",
      json: true,
      maxTokens: 300,
    })) as { summary?: string };
    return result.summary ?? "No coverage found.";
  } catch {
    const snippet = titles.slice(0, 60) || "No coverage found.";
    return `Recent coverage for ${query}: ${snippet}`;
  }
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add growth-agent-orchestrator/lib/agents/mediaSummarizer.ts growth-agent-orchestrator/lib/agents/__tests__/mediaSummarizer.test.ts
git commit -m "feat: media summarizer agent"
```

---

### Task 9: battlecardWriter agent

**Goal:** `lib/agents/battlecardWriter.ts` takes brand positioning + scraped ads → Claude (smart) produces `Battlecard[]` (one per competitor).

**Files:**
- Create: `growth-agent-orchestrator/lib/agents/battlecardWriter.ts`
- Create: `growth-agent-orchestrator/lib/agents/__tests__/battlecardWriter.test.ts`

**Acceptance Criteria:**
- [ ] Returns one `Battlecard` per competitor found in ads
- [ ] Defensive JSON parsing; empty result never throws

**Verify:** `npm test`

**Steps:**

- [ ] **Step 1: Write failing test**

```ts
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/llm", () => ({
  complete: vi.fn(async () => [
    {
      competitor: "Acme",
      positioning: "Enterprise-first",
      strengths: ["Big brand"],
      weaknesses: ["Expensive"],
      messagingAngle: "We deliver the same with less lock-in",
      counterNarratives: ["Their long contracts"],
      proofPoints: ["usps here"],
    },
  ]),
}));

import { writeBattlecards } from "@/lib/agents/battlecardWriter";

describe("battlecardWriter", () => {
  it("produces a battlecard per competitor", async () => {
    const ads = [
      {
        source: "google-ctc" as const,
        competitor: "Acme",
        platform: "SEARCH",
        headline: "x",
        body: [],
        cta: "",
        displayUrl: "",
      },
    ];
    const cards = await writeBattlecards(
      { name: "Us", positioning: "Affordable + fast", usps: ["7-day setup"] },
      ads,
    );
    expect(cards).toHaveLength(1);
    expect(cards[0].competitor).toBe("Acme");
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npm test` → Expected: FAIL.

- [ ] **Step 3: Write `lib/agents/battlecardWriter.ts`**

```ts
import { complete } from "@/lib/llm";
import type { Ad, Battlecard } from "@/lib/types";

const SYSTEM = `You are a competitive intelligence lead for a B2B growth team.
Using the competitor ad data and OUR brand positioning, write one battlecard per competitor.
Each battlecard must include: competitor, positioning (their perceived position from their ads),
strengths (2-4, from their ads), weaknesses (2-4, gaps/hooks from their ads),
messagingAngle (our single strongest angle against them), counterNarratives (2-3 rebuttals we can use),
proofPoints (2-3 of OUR usps reframed as comparison wins).
Respond with ONLY valid JSON: an array of battlecard objects.`;

export async function writeBattlecards(
  brand: { name: string; positioning: string; usps: string[] },
  ads: Ad[],
): Promise<Battlecard[]> {
  const grouped = new Map<string, Ad[]>();
  for (const ad of ads) {
    const list = grouped.get(ad.competitor) ?? [];
    list.push(ad);
    grouped.set(ad.competitor, list);
  }
  if (grouped.size === 0) return [];

  const serialized = [...grouped.entries()]
    .map(
      ([name, list]) =>
        `### ${name}\n${list
          .slice(0, 8)
          .map(
            (a, i) =>
              `${i + 1}. [${a.platform}] ${a.headline} | ${a.body.join(" ").slice(0, 200)} | CTA: ${a.cta} | spend: ${a.spendRange ?? "n/a"}`,
          )
          .join("\n")}`,
    )
    .join("\n\n");

  const prompt = `OUR BRAND: ${brand.name}\nPOSITIONING: ${brand.positioning}\nUSPS: ${brand.usps.join("; ")}\n\nCOMPETITOR AD INTELLIGENCE:\n${serialized}\n\nWrite the battlecards.`;

  try {
    return (await complete({ system: SYSTEM, prompt, tier: "smart", json: true })) as Battlecard[];
  } catch (err) {
    console.error("[battlecardWriter] LLM failed:", err);
    return [...grouped.keys()].map((competitor) => ({
      competitor,
      positioning: "unknown",
      strengths: [],
      weaknesses: [],
      messagingAngle: `We win on ${brand.usps[0] ?? "our positioning"}`,
      counterNarratives: [],
      proofPoints: brand.usps,
    }));
  }
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add growth-agent-orchestrator/lib/agents/battlecardWriter.ts growth-agent-orchestrator/lib/agents/__tests__/battlecardWriter.test.ts
git commit -m "feat: battlecard writer agent"
```

---

### Task 10: outboundDrafter agent

**Goal:** `lib/agents/outboundDrafter.ts` takes battlecards + target persona → Claude (smart) produces a personalized 4-step `OutboundSequence`.

**Files:**
- Create: `growth-agent-orchestrator/lib/agents/outboundDrafter.ts`
- Create: `growth-agent-orchestrator/lib/agents/__tests__/outboundDrafter.test.ts`

**Acceptance Criteria:**
- [ ] Returns a sequence with 3-4 steps for the persona
- [ ] Empty battlecards still produces a generic-but-personalized sequence

**Verify:** `npm test`

**Steps:**

- [ ] **Step 1: Write failing test**

```ts
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/llm", () => ({
  complete: vi.fn(async () => ({
    persona: "VP Sales",
    steps: [
      { purpose: "Hook", subject: "Acme mention", body: "Hi..." },
      { purpose: "Value", body: "..." },
      { purpose: "Nudge", body: "..." },
    ],
  })),
}));

import { draftOutbound } from "@/lib/agents/outboundDrafter";

describe("outboundDrafter", () => {
  it("drafts a multi-step personalized sequence", async () => {
    const seq = await draftOutbound(
      {
        role: "VP Sales",
        companySize: "100-500",
        painPoints: ["slow ramp"],
        channels: ["LinkedIn", "Email"],
      },
      [],
    );
    expect(seq.persona).toBe("VP Sales");
    expect(seq.steps.length).toBeGreaterThanOrEqual(3);
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npm test` → Expected: FAIL.

- [ ] **Step 3: Write `lib/agents/outboundDrafter.ts`**

```ts
import { complete } from "@/lib/llm";
import type { Battlecard, OutboundSequence } from "@/lib/types";

export type Persona = {
  role: string;
  companySize: string;
  painPoints: string[];
  channels: string[];
};

const SYSTEM = `You are a senior SDR copywriter for a B2B startup.
Given the battlecards and the target persona, write a personalized outbound sequence:
step 1 = personalized hook referencing something relevant; step 2 = value with concrete proof;
step 3 = objection handling using a counter-narrative; step 4 = friendly nudge/breakup.
Tone: sharp, human, zero generic fluff. No placeholders like [Name].
Respond with ONLY valid JSON: {"persona": string, "steps": [{"subject"?: string, "purpose": string, "body": string}]}`;

export async function draftOutbound(
  persona: Persona,
  battlecards: Battlecard[],
): Promise<OutboundSequence> {
  const cardSummary = battlecards
    .map(
      (c) =>
        `- ${c.competitor}: angle "${c.messagingAngle}", their weaknesses: ${c.weaknesses.join(", ") || "n/a"}, our proof: ${c.proofPoints.join(", ") || "n/a"}`,
    )
    .join("\n");

  const prompt = `TARGET PERSONA:
- Role: ${persona.role}
- Company size: ${persona.companySize}
- Pain points: ${persona.painPoints.join("; ") || "n/a"}
- Channels: ${persona.channels.join("; ")}

COMPETITIVE INTEL (battlecards):
${cardSummary || "No competitor intel available — position on our core value."}

Write the sequence for this persona.`;

  try {
    return (await complete({
      system: SYSTEM,
      prompt,
      tier: "smart",
      json: true,
      maxTokens: 2000,
    })) as OutboundSequence;
  } catch (err) {
    console.error("[outboundDrafter] LLM failed:", err);
    return {
      persona: persona.role,
      steps: [
        {
          purpose: "Fallback hook",
          body: `Quick question about ${persona.painPoints[0] ?? "your current stack"} — worth a 5-min look?`,
        },
      ],
    };
  }
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npm test` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add growth-agent-orchestrator/lib/agents/outboundDrafter.ts growth-agent-orchestrator/lib/agents/__tests__/outboundDrafter.test.ts
git commit -m "feat: outbound drafter agent"
```

---

### Task 11: Streaming orchestrator route

**Goal:** `app/api/orchestrate/route.ts` validates input, runs the 4 agents, streams NDJSON events (status/ads/coverage/battlecards/sequences/error/done).

**Files:**
- Create: `growth-agent-orchestrator/app/api/orchestrate/route.ts`

**Acceptance Criteria:**
- [ ] Returns `application/x-ndjson` stream; each line is `{"type":...,"data":...}`
- [ ] Ads + coverage run in parallel; battlecards depend on ads; sequences depend on battlecards
- [ ] Any agent error becomes an `error` event, stream always closes

**Verify:** `npm run dev` + `curl -N -X POST localhost:3000/api/orchestrate -H 'Content-Type: application/json' -d '{...}'`

**Steps:**

- [ ] **Step 1: Write `app/api/orchestrate/route.ts`**

```ts
import { NextResponse } from "next/server";
import { scrapeAds } from "@/lib/agents/adScraper";
import { summarizeCoverage } from "@/lib/agents/mediaSummarizer";
import { writeBattlecards } from "@/lib/agents/battlecardWriter";
import { draftOutbound } from "@/lib/agents/outboundDrafter";
import type { OrchestrateInput } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Payload = {
  brand: { name: string; positioning: string; usps: string[] };
  competitors: string[];
  industry: string;
  persona: {
    role: string;
    companySize: string;
    painPoints: string[];
    channels: string[];
  };
};

function isValidInput(p: unknown): p is Payload {
  if (!p || typeof p !== "object") return false;
  const o = p as Record<string, unknown>;
  const brand = o.brand as Record<string, unknown> | undefined;
  return (
    Array.isArray(o.competitors) &&
    o.competitors.length > 0 &&
    o.competitors.every((c) => typeof c === "string" && c.trim().length > 0) &&
    typeof o.industry === "string" &&
    !!brand &&
    typeof brand.name === "string" &&
    typeof brand.positioning === "string" &&
    Array.isArray(brand.usps)
  );
}

export async function POST(req: Request) {
  let input: OrchestrateInput;
  try {
    const body = await req.json();
    if (!isValidInput(body)) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    input = {
      brand: body.brand,
      competitors: body.competitors.map((c: string) => c.trim()),
      industry: body.industry,
      persona: {
        role: body.persona?.role ?? "",
        companySize: body.persona?.companySize ?? "",
        painPoints: Array.isArray(body.persona?.painPoints) ? body.persona.painPoints : [],
        channels: Array.isArray(body.persona?.channels) ? body.persona.channels : [],
      },
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (type: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify({ type, data }) + "\n"));
        } catch {
          /* stream closed */
        }
      };
      try {
        send("status", { step: "sources", label: "Scraping ads & fetching coverage" });
        const [ads, coverage] = await Promise.all([
          scrapeAds(input.competitors),
          summarizeCoverage(input),
        ]);
        send("ads", ads);
        send("coverage", coverage);

        send("status", { step: "battlecards", label: "Writing battlecards" });
        const battlecards = await writeBattlecards(input.brand, ads);
        send("battlecards", battlecards);

        send("status", { step: "outbound", label: "Drafting outbound sequences" });
        const sequences = await draftOutbound(input.persona, battlecards);
        send("sequences", sequences);

        send("done", { ok: true });
      } catch (err) {
        send("error", {
          message: err instanceof Error ? err.message : "Unknown error",
        });
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
```

- [ ] **Step 2: Smoke-test the stream locally**

Start dev server, then:

```bash
curl -N -X POST http://localhost:3000/api/orchestrate \
  -H 'Content-Type: application/json' \
  -d '{"brand":{"name":"Fer Labs","positioning":"Affordable AI for B2B growth teams","usps":["7-day setup","no lock-in"]},"competitors":["Salesloft"],"industry":"sales engagement","persona":{"role":"VP Sales","companySize":"100-500","painPoints":["slow rep ramp"],"channels":["LinkedIn","Email"]}}'
```

Expected: NDJSON lines ending in `{"type":"done","data":{"ok":true}}`. Requires `ANTHROPIC_API_KEY` in `.env.local`.

- [ ] **Step 3: Commit**

```bash
git add growth-agent-orchestrator/app/api/orchestrate
git commit -m "feat: streaming orchestrator api route"
```

---

### Task 12: Frontend — form + results view

**Goal:** `app/page.tsx` (client) has the input form and renders the 4 result sections from the NDJSON stream.

**Files:**
- Create: `growth-agent-orchestrator/app/page.tsx` (replace scaffold)
- Create: `growth-agent-orchestrator/lib/client-utils.ts` (NDJSON stream reader)
- Delete: `growth-agent-orchestrator/app/globals.css` custom theme leftover (keep Tailwind import)

**Acceptance Criteria:**
- [ ] Form prefilled with a realistic demo example
- [ ] Submit → loading state → sections appear as their events arrive
- [ ] Ad cards show source badge; errors render inline, no `alert()`

**Verify:** `npm run dev`, fill form, submit → all 4 sections render with real data.

**Steps:**

- [ ] **Step 1: Write `lib/client-utils.ts`**

```ts
export type StreamEvent = {
  type: string;
  data: unknown;
};

export async function readNdjson(
  res: Response,
  onEvent: (event: StreamEvent) => void,
): Promise<void> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        onEvent(JSON.parse(line) as StreamEvent);
      } catch {
        /* skip malformed line */
      }
    }
  }
}
```

- [ ] **Step 2: Write `app/page.tsx` (client component)**

```tsx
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
  competitors: ["Salesloft", "Outreach"],
  industry: "sales engagement platforms",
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
            case "error": return { ...s, error: d.message };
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
```

- [ ] **Step 3: Clean scaffold globals.css (keep Tailwind)**

Ensure `app/globals.css` only has the Tailwind import lines (no scaffold demo styles conflicting with the dark theme). Remove any `.main`, `.description` boilerplate.

- [ ] **Step 4: Manual verification**

Run: `npm run dev` → open http://localhost:3000 → form prefilled → click "Run orchestration" → all 4 sections populate. Check 375px width (dev tools) renders cleanly.

- [ ] **Step 5: Commit**

```bash
git add growth-agent-orchestrator/app growth-agent-orchestrator/lib/client-utils.ts
git commit -m "feat: dashboard ui with streaming results"
```

---

### Task 13: README, build, full verification, commits

**Goal:** Documentation, final build/lint/test pass, clean history.

**Files:**
- Create: `growth-agent-orchestrator/README.md`

**Acceptance Criteria:**
- [ ] `npm run build`, `npm run lint`, `npm test` all pass
- [ ] README covers setup, env, seeding, running, deploy

**Verify:** the three commands above with zero errors.

**Steps:**

- [ ] **Step 1: Write `README.md`**

```markdown
# Growth Agent Orchestrator

AI agent orchestration MVP for growth marketing: agents that scrape competitor ads,
summarize media coverage, rewrite brand battlecards, and draft personalized outbound
sequences. Built with Next.js + Anthropic Claude. Deploys to Vercel.

## Quick start

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

## Seed real Meta ads (optional, local)

Populates `data/meta-ads-cache.json` with real ads from the Meta Ad Library via
Playwright. The committed cache keeps the deployed demo working without a token.

```bash
npx playwright install chromium
npm run seed:meta
```

## How it works

- `/api/orchestrate` streams NDJSON: `ads` → `coverage` → `battlecards` → `sequences`.
- Meta ads fall back: official API (if `META_AD_LIBRARY_TOKEN`) → Playwright (local,
  if `META_SCRAPE_ENABLED`) → committed cache.
- Google Ads are scraped live from the Google Ads Transparency Center.
- Media coverage comes from Google News RSS.

## Env vars

| Var | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | yes | LLM calls |
| `ANTHROPIC_FAST_MODEL` | no | default `claude-haiku-4-5` |
| `ANTHROPIC_SMART_MODEL` | no | default `claude-sonnet-4-5` |
| `META_AD_LIBRARY_TOKEN` | no | official Meta Ad Library API |
| `GATC_REGION` | no | Google ATC region code (default US) |

## Tests

```bash
npm test
```

## Deploy

Push to GitHub → import in Vercel → add `ANTHROPIC_API_KEY` to project env → deploy.
```

- [ ] **Step 2: Run all checks**

```bash
npm run build && npm run lint && npm test
```

Expected: zero errors. Fix any TypeScript/ESLint issues found.

- [ ] **Step 3: Verify repo root gitignore covers `.env.local` for the subfolder**

Ensure `growth-agent-orchestrator/.gitignore` (Task 1) is committed so `.env.local` never reaches GitHub.

- [ ] **Step 4: Commit**

```bash
git add growth-agent-orchestrator/README.md
git commit -m "docs: readme + final verification"
```

---

### Task 14: GitHub repo + Vercel deploy

**Goal:** Public repo on GitHub, deployed to Vercel with env var, live URL verified.

**Files:** none (remote)

**Acceptance Criteria:**
- [ ] Repo exists on GitHub, all commits pushed
- [ ] Vercel project deployed with `ANTHROPIC_API_KEY`
- [ ] Live URL form works end-to-end

**Verify:** open the Vercel URL, run the demo, all 4 sections populate.

**Steps:**

- [ ] **Step 1: Create GitHub repo and push**

```bash
cd "/Users/fpeccatiello/Documents/Opencode Test"
git add -A
git commit -m "feat: growth agent orchestrator MVP" 2>/dev/null || true
gh repo create growth-agent-orchestrator --public --source . --push
```

If `gh` is not authenticated, create the repo on github.com manually, add the remote, and `git push -u origin main`.

- [ ] **Step 2: Deploy to Vercel**

```bash
npx vercel --prod
```

Log in if prompted. During setup, link the project. If CLI is unavailable, import the GitHub repo in the Vercel dashboard.

- [ ] **Step 3: Add env var on Vercel**

Via dashboard → project → Settings → Environment Variables → `ANTHROPIC_API_KEY` (and optionally `META_AD_LIBRARY_TOKEN`). Redeploy after adding.

- [ ] **Step 4: Verify live**

Open the production URL → submit the prefilled demo → confirm ads, coverage, battlecards, and outbound sequence render with source badges.

- [ ] **Step 5: Final commit of any config**

```bash
git add -A && git commit -m "chore: vercel deploy config" 2>/dev/null || true
git push
```
