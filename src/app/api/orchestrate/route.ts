import { NextResponse } from "next/server";
import { scrapeAds } from "@/lib/agents/adScraper";
import { summarizeCoverage } from "@/lib/agents/mediaSummarizer";
import { writeBattlecard } from "@/lib/agents/battlecardWriter";
import { draftOutbound } from "@/lib/agents/outboundDrafter";
import { writeAdCreative } from "@/lib/agents/adCreativeWriter";
import { reviewBattlecards, reviewOutbound } from "@/lib/agents/qualityControl";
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
        send("status", { step: "intel", label: "Scraping competitor ads & coverage" });
        const [ads, coverage] = await Promise.all([
          scrapeAds(input.competitors),
          summarizeCoverage(input),
        ]);
        send("ads", ads);
        send("coverage", coverage);

        send("status", { step: "battlecards", label: "Writing battlecards per competitor" });
        let battlecards = await Promise.all(
          input.competitors.map((c) =>
            writeBattlecard(input.brand, c, ads.filter((a) => a.competitor === c)),
          ),
        );
        send("battlecards", battlecards);

        send("status", { step: "qc-battlecards", label: "Reviewing battlecards" });
        const battlecardReview = await reviewBattlecards(input.brand, battlecards, ads);
        if (battlecardReview.verdict === "revise" && battlecardReview.issues.length > 0) {
          battlecards = await Promise.all(
            battlecards.map((c) =>
              writeBattlecard(input.brand, c.competitor, ads.filter((a) => a.competitor === c.competitor), battlecardReview.issues.join("\n")),
            ),
          );
          send("battlecards", battlecards);
        }

        send("status", { step: "adcreative", label: "Drafting our ad creative" });
        const adcreative = await writeAdCreative(input.brand, battlecards);
        send("adcreative", adcreative);

        send("status", { step: "outbound", label: "Drafting outbound sequences" });
        let sequences = await draftOutbound(input.persona, battlecards);
        send("sequences", sequences);

        const outboundReview = await reviewOutbound(sequences);
        if (outboundReview.verdict === "revise" && outboundReview.issues.length > 0) {
          sequences = await draftOutbound(input.persona, battlecards, outboundReview.issues.join("\n"));
          send("sequences", sequences);
        }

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
