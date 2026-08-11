import { completeJSON } from "@/lib/llm";
import type { Battlecard, OutboundSequence, OutboundStep } from "@/lib/types";

export type Persona = {
  role: string;
  companySize: string;
  painPoints: string[];
  channels: string[];
};

const EXAMPLE: OutboundSequence = {
  persona: "VP Sales at a 100-500 person B2B company",
  steps: [
    {
      subject: "Your reps' ramp time",
      purpose: "Personalized hook on a stated pain",
      body: "Most VP Sales I talk to are fighting the same 3-4 month rep ramp. Your team feels it on quota every quarter — happy to share what 127 reps at companies your size tell us about it.",
    },
    {
      subject: "The 7-day version of X",
      purpose: "Value with concrete proof",
      body: "We get new sales teams producing outreach in 7 days, not 6 months. One client (80 reps, fintech) saw reply rates go 3.1% → 7.8% in the first 60 days. That's the kind of before/after I can walk you through in 15 minutes.",
    },
    {
      subject: "Re: onboarding objections",
      purpose: "Objection handling with counter-narrative",
      body: "If the blocker is 'we're locked into AcmeCRM for a year' — fair. We run month-to-month and parallel to your stack, so there's zero migration risk while you test. If it's 'we don't have time', setup is our job, not yours.",
    },
    {
      subject: "Closing the loop",
      purpose: "Friendly breakup / book-or-delete",
      body: "I'll stop following up after this one. If a 15-min walkthrough of live customer data sounds useful, grab 2 minutes here: <link>. If not, no hard feelings — reply 'busy' and I'll respect it.",
    },
  ],
};

function isStep(v: unknown): v is OutboundStep {
  const o = v as Partial<OutboundStep> | null;
  return (
    !!o &&
    typeof o.subject === "string" &&
    o.subject.length > 0 &&
    typeof o.purpose === "string" &&
    o.purpose.length > 0 &&
    typeof o.body === "string" &&
    o.body.length > 40
  );
}

function isSequence(v: unknown): v is OutboundSequence {
  const o = v as Partial<OutboundSequence> | null;
  return (
    !!o &&
    typeof o.persona === "string" &&
    Array.isArray(o.steps) &&
    o.steps.length >= 4 &&
    o.steps.every(isStep)
  );
}

const SYSTEM = `You are a senior SDR copywriter at a B2B startup. Write a complete outbound sequence for ONE target persona.

HARD RULES:
- EXACTLY 4 steps: (1) personalized hook that references the persona's stated pain, (2) value with a concrete proof point or number, (3) objection handling using a competitor counter-narrative, (4) breakup email with a book-or-delete choice.
- EVERY step needs a subject line. Short subjects, no clickbait.
- Reference the persona's specific pain points and channels (LinkedIn vs Email tone).
- Cite concrete numbers (either OUR proof points or realistic specifics). Zero generic fluff, zero placeholders like [Name] or [Company].
- Bodies 60-120 words each. Sharp, human, specific.
- Respond with ONLY valid JSON: {"persona": string, "steps": [{"subject": string, "purpose": string, "body": string}]}`;

export async function draftOutbound(
  persona: Persona,
  battlecards: Battlecard[],
  feedback?: string,
): Promise<OutboundSequence> {
  const cardSummary = battlecards
    .map(
      (c) =>
        `- ${c.competitor}: angle "${c.messagingAngle}" | their weaknesses: ${c.weaknesses.join(", ") || "n/a"} | our proof: ${c.proofPoints.join(", ") || "n/a"} | counter-narrative: ${c.counterNarratives[0] ?? "n/a"}`,
    )
    .join("\n");

  const feedbackBlock = feedback
    ? `\n\nREVIEWER FEEDBACK FROM PREVIOUS DRAFT — fix ALL of these issues in this revision:\n${feedback}`
    : "";

  const prompt = `TARGET PERSONA:
- Role: ${persona.role}
- Company size: ${persona.companySize}
- Pain points: ${persona.painPoints.join("; ") || "n/a"}
- Channels: ${persona.channels.join("; ")}
- Delivery tone: ${persona.channels.includes("LinkedIn") ? "slightly more conversational for LinkedIn; still professional for Email" : "professional, concise"}

COMPETITIVE INTEL (battlecards):
${cardSummary || "No competitor intel available — position on our core value."}
${feedbackBlock}
Write the 4-step sequence for this persona.`;

  const exampleBlock = `REFERENCE EXAMPLE (copy the STRUCTURE and specificity, never the content):
${JSON.stringify(EXAMPLE, null, 2)}`;

  try {
    return await completeJSON<OutboundSequence>(
      {
        system: `${SYSTEM}\n\n${exampleBlock}`,
        prompt,
        tier: "smart",
        maxTokens: 2500,
      },
      isSequence,
    );
  } catch (err) {
    console.error("[outboundDrafter] LLM failed:", err);
    return {
      persona: persona.role,
      steps: [
        {
          subject: `Re: ${persona.painPoints[0] ?? "your stack"}`,
          purpose: "Fallback hook",
          body: `Quick question about ${persona.painPoints[0] ?? "your current stack"} — worth a 5-min look? Happy to share what 127 teams your size are doing differently.`,
        },
      ],
    };
  }
}
