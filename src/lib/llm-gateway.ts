import Anthropic from "@anthropic-ai/sdk";
import fs from "node:fs";
import path from "node:path";

export type ModelTier = "fast" | "smart" | "premium" | "batch";

export type RouteEntry = { provider: string; model: string };

const DEFAULT_ROUTES: Record<ModelTier, string> = {
  fast: "groq:llama-3.3-70b-versatile,deepseek:deepseek-chat,anthropic:claude-haiku-4-5",
  smart: "deepseek:deepseek-chat,gemini:gemini-2.5-flash,anthropic:claude-sonnet-4-5",
  premium: "anthropic:claude-opus-4-5",
  batch: "anthropic-batch:claude-haiku-4-5,deepseek:deepseek-chat",
};

const ROUTE_ENV_VAR: Record<ModelTier, string> = {
  fast: "LLM_FAST_ROUTE",
  smart: "LLM_SMART_ROUTE",
  premium: "LLM_PREMIUM_ROUTE",
  batch: "LLM_BATCH_ROUTE",
};

export function resolveRoute(tier: ModelTier): RouteEntry[] {
  const raw = process.env[ROUTE_ENV_VAR[tier]] || DEFAULT_ROUTES[tier];
  return raw.split(",").map((entry) => {
    const parts = entry.trim().split(":");
    const provider = parts[0] || "";
    return { provider, model: parts.slice(1).join(":") };
  });
}

const TIMEOUT_MS = 20_000;

const QUALITY_BAR = `You write like a senior B2B growth operator, not a marketing intern.
Concrete numbers, specific claims, zero fluff, zero clichés. No placeholders like [Name] or [Company].
Never wrap the response in markdown fences. Never add prose outside the requested format.`;

export type ImageInput = {
  mediaType: "image/jpeg" | "image/png" | "image/gif" | "image/webp";
  base64: string;
};

type ProviderCallOptions = {
  system: string;
  prompt: string;
  maxTokens: number;
  images?: ImageInput[];
};

function providerEnvPrefix(provider: string): string {
  return provider.toUpperCase().replace(/-/g, "_");
}

async function callAnthropic(model: string, opts: ProviderCallOptions): Promise<string> {
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const content = opts.images?.length
    ? [
        { type: "text" as const, text: opts.prompt },
        ...opts.images.map((img) => ({
          type: "image" as const,
          source: { type: "base64" as const, media_type: img.mediaType, data: img.base64 },
        })),
      ]
    : opts.prompt;

  const msg = await anthropic.messages.create(
    {
      model,
      max_tokens: opts.maxTokens,
      system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content }],
    },
    { signal: AbortSignal.timeout(TIMEOUT_MS) },
  );
  return msg.content
    .filter((b) => b.type === "text")
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("");
}

async function callOpenAICompatible(
  provider: string,
  model: string,
  opts: ProviderCallOptions,
): Promise<string> {
  const prefix = providerEnvPrefix(provider);
  const baseUrl = process.env[`${prefix}_BASE_URL`];
  const apiKey = process.env[`${prefix}_API_KEY`];
  if (!baseUrl) throw new Error(`missing ${prefix}_BASE_URL`);

  const userContent = opts.images?.length
    ? [
        { type: "text" as const, text: opts.prompt },
        ...opts.images.map((img) => ({
          type: "image_url" as const,
          image_url: { url: `data:${img.mediaType};base64,${img.base64}` },
        })),
      ]
    : opts.prompt;

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey ?? ""}`,
    },
    body: JSON.stringify({
      model,
      max_tokens: opts.maxTokens,
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: userContent },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) throw new Error(`${provider} returned HTTP ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

async function callProvider(entry: RouteEntry, opts: ProviderCallOptions): Promise<string> {
  if (entry.provider === "anthropic") return callAnthropic(entry.model, opts);
  return callOpenAICompatible(entry.provider, entry.model, opts);
}

async function runWithFallback(tier: ModelTier, opts: ProviderCallOptions): Promise<string> {
  const chain = resolveRoute(tier);
  const errors: string[] = [];

  for (const entry of chain) {
    const start = Date.now();
    try {
      const text = await callProvider(entry, opts);
      const ms = Date.now() - start;
      console.log(`[llm-gateway] ${tier} -> ${entry.provider}:${entry.model} (${ms}ms)`);
      return text;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[llm-gateway] ${entry.provider}:${entry.model} failed: ${message}`);
      errors.push(`${entry.provider}:${entry.model} (${message})`);
    }
  }

  throw new Error(
    `[llm-gateway] all providers failed for tier "${tier}": ${errors.join("; ")}`,
  );
}

type PremiumUsage = { month: string; count: number };

function premiumUsagePath(): string {
  return (
    process.env.LLM_PREMIUM_USAGE_FILE ||
    path.resolve(/* turbopackIgnore: true */ process.cwd(), ".llm-gateway-usage.json")
  );
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function readPremiumUsage(): PremiumUsage {
  try {
    const raw = fs.readFileSync(premiumUsagePath(), "utf8");
    const parsed = JSON.parse(raw) as PremiumUsage;
    if (parsed.month === currentMonthKey()) return parsed;
  } catch {
    // no usage file yet, or unreadable — start fresh
  }
  return { month: currentMonthKey(), count: 0 };
}

function writePremiumUsage(usage: PremiumUsage): void {
  fs.writeFileSync(premiumUsagePath(), JSON.stringify(usage));
}

/** Returns true if a premium call is allowed (and records it). False = caller must downgrade. */
function allowPremiumCall(): boolean {
  const limit = Number(process.env.PREMIUM_MONTHLY_LIMIT ?? 50);
  const usage = readPremiumUsage();
  if (usage.count >= limit) {
    console.warn(`[llm-gateway] premium monthly limit (${limit}) reached, downgrading to smart`);
    return false;
  }
  writePremiumUsage({ month: usage.month, count: usage.count + 1 });
  return true;
}

export type CompleteOptions = {
  system: string;
  prompt: string;
  tier?: ModelTier;
  maxTokens?: number;
  json?: boolean;
  images?: ImageInput[];
  /** Overrides the default growth-copy style guide prepended to `system`. Pass "" to opt out entirely. */
  styleGuide?: string;
};

export async function complete<T = string>(opts: CompleteOptions): Promise<T> {
  let tier = opts.tier ?? "smart";
  if (tier === "premium" && !allowPremiumCall()) tier = "smart";
  const styleGuide = opts.styleGuide ?? QUALITY_BAR;
  const prefixedSystem = styleGuide ? `${styleGuide}\n\n${opts.system}` : opts.system;
  const system = opts.json
    ? `${prefixedSystem}\n\nCRITICAL: Respond with ONLY valid JSON. No markdown fences, no prose, no trailing commas.`
    : prefixedSystem;

  const text = await runWithFallback(tier, {
    system,
    prompt: opts.prompt,
    maxTokens: opts.maxTokens ?? 2048,
    images: opts.images,
  });

  if (!opts.json) return text as T;
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // The model wrapped the JSON in prose instead of fences — salvage the
    // outermost {...} span rather than fail outright.
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        // fall through to the error below
      }
    }
    throw new Error(`LLM returned invalid JSON: ${text.slice(0, 200)}`);
  }
}

export type Validate<T> = (value: unknown) => value is T;

/**
 * Ask the LLM for JSON, validate it, and retry once on invalid JSON or
 * schema mismatch before escalating the model tier.
 */
export async function completeJSON<T>(
  opts: CompleteOptions,
  validate: Validate<T>,
): Promise<T> {
  const base = opts.tier ?? "smart";
  const attempts: { tier: ModelTier; label: string }[] = [
    { tier: base, label: "initial" },
    { tier: base, label: "retry" },
    { tier: "smart", label: "escalated" },
  ];

  for (const attempt of attempts) {
    try {
      const raw = await complete<T>({ ...opts, tier: attempt.tier, json: true });
      if (validate(raw)) return raw;
      console.warn(`[completeJSON] schema mismatch (${attempt.label}), retrying`);
    } catch (err) {
      console.warn(`[completeJSON] ${attempt.label} failed:`, err);
    }
  }

  throw new Error(
    `[completeJSON] failed after ${attempts.length} attempts for: ${opts.prompt.slice(0, 120)}`,
  );
}

export type BatchItem = { system: string; prompt: string; maxTokens?: number };

const BATCH_POLL_INTERVAL_MS = 2_000;
const BATCH_MAX_POLLS = 60;

async function runAnthropicBatch(model: string, items: BatchItem[]): Promise<string[]> {
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const batch = await anthropic.messages.batches.create({
    requests: items.map((item, i) => ({
      custom_id: `item-${i}`,
      params: {
        model,
        max_tokens: item.maxTokens ?? 2048,
        system: [{ type: "text", text: item.system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: item.prompt }],
      },
    })),
  });

  let status = await anthropic.messages.batches.retrieve(batch.id);
  for (let poll = 0; status.processing_status !== "ended" && poll < BATCH_MAX_POLLS; poll++) {
    await new Promise((resolve) => setTimeout(resolve, BATCH_POLL_INTERVAL_MS));
    status = await anthropic.messages.batches.retrieve(batch.id);
  }
  if (status.processing_status !== "ended") {
    throw new Error(`batch ${batch.id} did not finish within ${BATCH_MAX_POLLS} polls`);
  }

  const byId = new Map<string, string>();
  const resultsStream = await anthropic.messages.batches.results(batch.id);
  for await (const entry of resultsStream) {
    if (entry.result.type !== "succeeded") {
      throw new Error(`batch item ${entry.custom_id} did not succeed: ${entry.result.type}`);
    }
    const text = entry.result.message.content
      .filter((b: { type: string }) => b.type === "text")
      .map((b: { type: string; text?: string }) => b.text ?? "")
      .join("");
    byId.set(entry.custom_id, text);
  }

  return items.map((_, i) => byId.get(`item-${i}`) ?? "");
}

export async function completeBatch(items: BatchItem[]): Promise<string[]> {
  const chain = resolveRoute("batch");
  const primary = chain[0];
  if (!primary) throw new Error(`[llm-gateway] batch route is empty`);
  const fallbacks = chain.slice(1);
  const perItemChain = primary.provider === "anthropic-batch" ? fallbacks : chain;

  if (primary.provider === "anthropic-batch") {
    try {
      return await runAnthropicBatch(primary.model, items);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[llm-gateway] batch primary (${primary.provider}:${primary.model}) failed: ${message}`);
    }
  }

  for (const entry of perItemChain) {
    try {
      const results: string[] = [];
      for (const item of items) {
        results.push(
          await callProvider(entry, { system: item.system, prompt: item.prompt, maxTokens: item.maxTokens ?? 2048 }),
        );
      }
      console.log(`[llm-gateway] batch -> ${entry.provider}:${entry.model} (${items.length} items)`);
      return results;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[llm-gateway] batch fallback (${entry.provider}:${entry.model}) failed: ${message}`);
    }
  }

  throw new Error(`[llm-gateway] completeBatch failed for every route in the batch chain`);
}
