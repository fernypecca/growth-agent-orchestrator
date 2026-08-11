import { completeJSON } from "@/lib/llm";
import type { Ad, Battlecard, OutboundSequence } from "@/lib/types";

export type QCRating = { verdict: "pass" | "revise"; issues: string[] };

function isQCRating(v: unknown): v is QCRating {
  const o = v as Partial<QCRating> | null;
  return (
    !!o &&
    (o.verdict === "pass" || o.verdict === "revise") &&
    Array.isArray(o.issues)
  );
}

const QC_SYSTEM = `You are a demanding senior growth-marketing reviewer. You judge deliverables against a strict quality bar.
Return verdict "revise" only when the deliverable is genuinely weak: vague/vague claims without numbers, messagingAngle not tied to a competitor weakness, generic fluff, missing proof, or content that reads like AI boilerplate.
Return verdict "pass" when it is specific, concrete, and ready to use.
When verdict is "revise", list 2-4 SPECIFIC, actionable issues (each one sentence, telling exactly what to fix and where).
Respond with ONLY valid JSON: {"verdict": "pass"|"revise", "issues": string[]}`;

export async function reviewBattlecards(
  brand: { name: string; positioning: string; usps: string[] },
  battlecards: Battlecard[],
  ads: Ad[],
): Promise<QCRating> {
  const prompt = `QUALITY BAR: every battlecard must pair a specific competitor weakness with a specific USP, use concrete numbers, and read like a senior operator wrote it.

OUR BRAND: ${brand.name}
USPS: ${brand.usps.join("; ")}

BATTLECARDS TO REVIEW:
${battlecards.map((c) => JSON.stringify(c, null, 1)).join("\n\n")}

COMPETITOR ADS USED AS EVIDENCE:
${ads
  .slice(0, 12)
  .map((a) => `- [${a.platform}] ${a.competitor}: "${a.headline}"`)
  .join("\n")}

Review the battlecards.`;

  return completeJSON<QCRating>(
    { system: QC_SYSTEM, prompt, tier: "smart", maxTokens: 800 },
    isQCRating,
  );
}

export async function reviewOutbound(
  sequence: OutboundSequence,
): Promise<QCRating> {
  const prompt = `QUALITY BAR: 4 steps, every step has a subject, every body cites a specific pain/proof, final step is a breakup with book-or-delete choice, zero placeholders, zero generic fluff.

SEQUENCE TO REVIEW:
${JSON.stringify(sequence, null, 1)}

Review the sequence.`;

  return completeJSON<QCRating>(
    { system: QC_SYSTEM, prompt, tier: "fast", maxTokens: 800 },
    isQCRating,
  );
}
