import Anthropic from "@anthropic-ai/sdk";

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
