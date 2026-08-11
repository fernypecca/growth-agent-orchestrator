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
