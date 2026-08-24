import { completeJSON } from "@/lib/llm";
import type { AdCreative, Battlecard } from "@/lib/types";

function isAdCreative(v: unknown): v is AdCreative {
  const o = v as Partial<AdCreative> | null;
  return (
    !!o &&
    (o.platform === "Meta" || o.platform === "Google") &&
    typeof o.channel === "string" &&
    o.channel.length > 0 &&
    typeof o.hook === "string" &&
    o.hook.length > 5 &&
    Array.isArray(o.body) &&
    o.body.length >= 1 &&
    typeof o.cta === "string" &&
    o.cta.length > 2 &&
    typeof o.angle === "string" &&
    o.angle.length > 5
  );
}

const SYSTEM = `You are a performance creative strategist at a B2B startup. Write NEW ads for OUR brand to run against competitors.

HARD RULES:
- Write 10-12 ads total: ~7 for Meta (Facebook/Instagram, more emotive, hook-first, short body 1-2 lines) and ~5 for Google Search (problem-keyword driven, benefit-led headline ≤ 30 chars if possible, body ≤ 90 chars per line).
- Every ad must weaponize ONE angle from the battlecards: attack a competitor weakness with our USP. Never generic "we're great".
- Lead with a specific number or sharp hook. No placeholders, no clichés ("unlock your potential", "revolutionize").
- cta must be an action verb + benefit (e.g., "Start my 7-day setup", "See the 3.1%→7.8% case").
- Respond with ONLY valid JSON: an array of {"platform": "Meta"|"Google", "channel": string, "hook": string, "body": string[], "cta": string, "angle": string}`;

export async function writeAdCreative(
  brand: { name: string; positioning: string; usps: string[] },
  battlecards: Battlecard[],
): Promise<AdCreative[]> {
  const anglesBlock = battlecards
    .map(
      (c, i) =>
        `${i + 1}. vs ${c.competitor}: angle="${c.messagingAngle}"\n   weaknesses: ${c.weaknesses.join("; ") || "n/a"}\n   proof: ${c.proofPoints.join("; ") || "n/a"}`,
    )
    .join("\n");

  const prompt = `OUR BRAND: ${brand.name}
OUR POSITIONING: ${brand.positioning}
OUR USPS: ${brand.usps.map((u, i) => `${i + 1}. ${u}`).join("\n")}

COMPETITIVE ANGLES TO WEAPONIZE (from battlecards):
${anglesBlock || "No competitor angles available — position on our core USPs."}

Write the ad set.`;

  const data = await completeJSON<AdCreative[]>(
    {
      system: SYSTEM,
      prompt,
      tier: "smart",
      maxTokens: 3500,
    },
    (v): v is AdCreative[] =>
      Array.isArray(v) && v.length >= 8 && v.every(isAdCreative),
  );

  return data;
}
