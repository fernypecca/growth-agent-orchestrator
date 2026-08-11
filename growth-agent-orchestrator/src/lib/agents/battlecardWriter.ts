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
    return (await complete({
      system: SYSTEM,
      prompt,
      tier: "smart",
      json: true,
      maxTokens: 3000,
    })) as Battlecard[];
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
