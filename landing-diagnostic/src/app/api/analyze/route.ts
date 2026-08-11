import { NextResponse } from "next/server";
import { normalizeUrl, fetchHtml } from "@/lib/fetcher";
import { analyzeHtml } from "@/lib/heuristics";
import { generateReport } from "@/lib/analyze";
import { fetchScreenshot } from "@/lib/screenshot";
import type { AnalyzeResult } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  let url: string;
  try {
    const body = await req.json();
    if (!body || typeof body.url !== "string" || !body.url.trim()) {
      return NextResponse.json({ error: "Missing url" }, { status: 400 });
    }
    url = body.url;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (type: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify({ type, data }) + "\n"));
        } catch {
          /* stream closed */
        }
      };
      const keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n"));
        } catch {
          clearInterval(keepAlive);
        }
      }, 10000);

      try {
        const normalized = normalizeUrl(url);
        if (!normalized) {
          send("error", {
            message: "That doesn't look like a valid URL. Try the full address, e.g. https://acme.com/pricing.",
          });
          return;
        }

        send("status", { step: "fetching", label: "Fetching the page" });
        const page = await fetchHtml(normalized);

        send("status", { step: "analyzing", label: "Running checks on the page" });
        const heuristics = analyzeHtml(page.html);

        send("status", { step: "score", label: "Scoring the four dimensions" });
        const report = await generateReport(page, heuristics);

        send("status", { step: "screenshots", label: "Capturing visual evidence" });
        const screenshot = await fetchScreenshot(page.url);

        const result: AnalyzeResult = {
          url: page.url,
          spa: heuristics.spa,
          screenshot,
          report,
        };
        send("done", result);
      } catch (err) {
        send("error", {
          message: err instanceof Error ? err.message : "Analysis failed. Try again.",
        });
      } finally {
        clearInterval(keepAlive);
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
