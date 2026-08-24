import { completeJSON } from "@/lib/llm";
import type { Ad, Battlecard } from "@/lib/types";

const EXAMPLE: Battlecard = {
  competitor: "AcmeCRM",
  positioning: "The enterprise CRM that 'does everything' — all-in-one suites and long onboarding.",
  strengths: [
    "Wide product surface (CRM + marketing + sales modules)",
    "Recognized enterprise brand name",
    "Deep reporting capabilities",
  ],
  weaknesses: [
    "Onboarding measured in months, not days",
    "Annual contracts with expensive lock-in",
    "Reps describe it as 'drowning in modules we never open'",
  ],
  messagingAngle:
    "Their all-in-one suite needs 6-month onboarding and an annual contract; our 7-day setup gets value flowing before their first training session ends.",
  counterNarratives: [
    "Reply 'we need the full suite': point out they only use 2 modules — and we cover those on day 3.",
    "Reply 'we need enterprise security': we are SOC 2 Type II and deploy in a private instance.",
    "Reply 'we need reporting': show the 3 reports their VPs actually open, live on day 5.",
  ],
  proofPoints: [
    "7-day setup vs their 6-month onboarding",
    "Month-to-month vs annual lock-in",
    "Built by growth marketers, not software engineers guessing at sales workflows",
  ],
};

function isBattlecard(v: unknown): v is Battlecard {
  const o = v as Partial<Battlecard> | null;
  return (
    !!o &&
    typeof o.competitor === "string" &&
    o.competitor.length > 0 &&
    typeof o.positioning === "string" &&
    o.positioning.length > 10 &&
    Array.isArray(o.strengths) &&
    o.strengths.length >= 1 &&
    Array.isArray(o.weaknesses) &&
    o.weaknesses.length >= 1 &&
    typeof o.messagingAngle === "string" &&
    o.messagingAngle.length > 20 &&
    Array.isArray(o.counterNarratives) &&
    o.counterNarratives.length >= 1 &&
    Array.isArray(o.proofPoints) &&
    o.proofPoints.length >= 1
  );
}

const SYSTEM = `You are a competitive intelligence lead at a B2B startup building sales battlecards.
Write ONE battlecard for ONE competitor, based ONLY on the competitor's real ad copy below and OUR brand.

HARD RULES:
- strengths and weaknesses must be grounded in the competitor's actual ad claims. Do not invent features not signaled in their ads.
- messagingAngle MUST pair ONE specific competitor weakness with ONE of OUR usps: "Their <weakness> vs our <usp>". Make it concrete and quantifiable.
- counterNarratives: 3 realistic objections a buyer would raise, each with a sharp rebuttal that uses OUR usps. Written as "Objection: ... Reply: ...".
- proofPoints: 2-3 of OUR usps reframed as direct comparisons ("Our X vs their Y").
- positioning: describe their perceived market position from their ads in one line.
- Respond with ONLY valid JSON matching this exact shape:
{"competitor": string, "positioning": string, "strengths": string[], "weaknesses": string[], "messagingAngle": string, "counterNarratives": string[], "proofPoints": string[]}`;

export async function writeBattlecard(
  brand: { name: string; positioning: string; usps: string[] },
  competitor: string,
  competitorAds: Ad[],
  feedback?: string,
): Promise<Battlecard> {
  const adsBlock = competitorAds
    .slice(0, 8)
    .map(
      (a, i) =>
        `${i + 1}. [${a.platform}] Headline: "${a.headline}"\n   Body: ${a.body.join(" ").slice(0, 220)}\n   CTA: "${a.cta}" | spend: ${a.spendRange ?? "n/a"}`,
    )
    .join("\n");

  const feedbackBlock = feedback
    ? `\n\nREVIEWER FEEDBACK FROM PREVIOUS DRAFT — fix ALL of these issues in this revision:\n${feedback}`
    : "";

  const prompt = `OUR BRAND: ${brand.name}
OUR POSITIONING: ${brand.positioning}
OUR USPS: ${brand.usps.map((u, i) => `${i + 1}. ${u}`).join("\n")}

TARGET COMPETITOR: ${competitor}

COMPETITOR AD INTELLIGENCE (real, scraped):
${adsBlock || "No ads scraped for this competitor — work from general market knowledge, but say 'n/a' in positioning and keep weaknesses to 1-2 well-known ones."}
${feedbackBlock}
Write the battlecard.`;

  const exampleBlock = `REFERENCE EXAMPLE (do not copy content, copy the STRUCTURE and specificity):
${JSON.stringify(EXAMPLE, null, 2)}`;

  try {
    const data = await completeJSON<Battlecard>(
      {
        system: `${SYSTEM}\n\n${exampleBlock}`,
        prompt,
        tier: "smart",
        maxTokens: 2500,
      },
      isBattlecard,
    );
    return { ...data, competitor };
  } catch (err) {
    console.error(`[battlecardWriter] failed for ${competitor}:`, err);
    return {
      competitor,
      positioning: "n/a — could not analyze their ads",
      strengths: [],
      weaknesses: [],
      messagingAngle: `We win on ${brand.usps[0] ?? "our positioning"}`,
      counterNarratives: [],
      proofPoints: brand.usps,
    };
  }
}
