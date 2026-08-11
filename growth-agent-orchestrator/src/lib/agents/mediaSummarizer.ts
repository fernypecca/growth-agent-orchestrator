import { fetchNews } from "@/lib/sources/news";
import { completeJSON } from "@/lib/llm";
import type { CoverageSignal, CoverageSummary, NewsItem, OrchestrateInput } from "@/lib/types";

const SIGNALS: CoverageSignal[] = [
  "pricing",
  "funding",
  "product-launch",
  "layoffs",
  "decline",
  "growth",
  "leadership",
  "other",
];

function isSignal(v: unknown): v is CoverageSignal {
  return typeof v === "string" && (SIGNALS as string[]).includes(v);
}

type SummaryPayload = { summary: string; signal: CoverageSignal };

function isSummaryPayload(v: unknown): v is SummaryPayload {
  const o = v as Partial<SummaryPayload> | null;
  return (
    !!o &&
    typeof o.summary === "string" &&
    o.summary.length > 0 &&
    isSignal(o.signal)
  );
}

const SYSTEM = `You are a media intelligence analyst for a B2B growth team.
Given real, scraped headlines for a company, write a 2-3 sentence strategic summary and classify the dominant signal.

HARD RULES:
- Base the summary ONLY on the headlines provided. If none are relevant or the list is empty, say "No material news in the last 7 days." — never invent events.
- Flag what matters for a sales conversation: pricing changes, funding, layoffs, product launches, share declines, growth.
- Classify the dominant signal as one of: pricing, funding, product-launch, layoffs, decline, growth, leadership, other.
- Respond with ONLY valid JSON: {"summary": string, "signal": string}`;

export async function summarizeCoverage(
  input: OrchestrateInput,
): Promise<CoverageSummary[]> {
  const queries = [...input.competitors, input.industry];
  const results = await Promise.allSettled(
    queries.map(async (q) => {
      const items = await fetchNews(q);
      const { summary, signal } = await summarize(q, items);
      return { competitor: q, summary, signal, items: items.slice(0, 5) } as CoverageSummary;
    }),
  );

  return results
    .filter((r): r is PromiseFulfilledResult<CoverageSummary> => r.status === "fulfilled")
    .map((r) => r.value);
}

async function summarize(
  query: string,
  items: NewsItem[],
): Promise<SummaryPayload> {
  if (items.length === 0) {
    return { summary: "No material news in the last 7 days.", signal: "other" };
  }

  const headlines = items.map((i) => `- ${i.title} (${i.source})`).join("\n");

  try {
    const result = await completeJSON<SummaryPayload>(
      {
        system: SYSTEM,
        prompt: `QUERY: ${query}\n\nREAL HEADLINES (scraped, not generated):\n${headlines}\n\nWrite the summary and signal classification.`,
        tier: "fast",
        maxTokens: 300,
      },
      isSummaryPayload,
    );

    return result;
  } catch (err) {
    console.error(`[mediaSummarizer] failed for ${query}:`, err);
    return {
      summary: `Recent coverage for ${query}: ${headlines.slice(0, 140)}`,
      signal: "other",
    };
  }
}
