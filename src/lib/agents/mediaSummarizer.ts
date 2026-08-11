import { fetchNews } from "@/lib/sources/news";
import { complete } from "@/lib/llm";
import type { CoverageSummary, OrchestrateInput } from "@/lib/types";

export async function summarizeCoverage(
  input: OrchestrateInput,
): Promise<CoverageSummary[]> {
  const queries = [...input.competitors, input.industry];
  const out: CoverageSummary[] = [];
  for (const q of queries) {
    const items = await fetchNews(q);
    const summary = await summarize(q, items);
    out.push({ competitor: q, summary, items: items.slice(0, 5) });
  }
  return out;
}

async function summarize(
  query: string,
  items: { title: string; source: string }[],
): Promise<string> {
  const titles = items.map((i) => `- ${i.title} (${i.source})`).join("\n");
  try {
    const result = (await complete({
      system:
        "You are a media intelligence analyst. Summarize competitive media coverage in 2-3 crisp sentences, focusing on strategy signals. Respond with ONLY a JSON object: {\"summary\": string}.",
      prompt: `Query: ${query}\n\nRecent headlines:\n${titles}\n\nWrite the summary.`,
      tier: "fast",
      json: true,
      maxTokens: 300,
    })) as { summary?: string };
    return result.summary ?? "No coverage found.";
  } catch {
    const snippet = titles.slice(0, 60) || "No coverage found.";
    return `Recent coverage for ${query}: ${snippet}`;
  }
}
