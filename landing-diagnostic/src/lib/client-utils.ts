import type { AnalyzeResult, DimensionScores } from "./types";

export type StreamEvent = {
  type: string;
  data: unknown;
};

export async function readNdjson(
  res: Response,
  onEvent: (event: StreamEvent) => void,
): Promise<void> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        onEvent(JSON.parse(line) as StreamEvent);
      } catch {
        /* skip malformed line (e.g. keep-alive comment) */
      }
    }
  }
}

export function overallScore(s: DimensionScores): number {
  return Math.round((s.icp + s.valueProp + s.trust + s.conversion) / 4);
}

export function toMarkdown(result: AnalyzeResult): string {
  const { url, report } = result;
  const dims: [string, number][] = [
    ["ICP Clarity", report.scores.icp],
    ["Value Prop", report.scores.valueProp],
    ["Trust Signals", report.scores.trust],
    ["Conversion", report.scores.conversion],
  ];
  const lines = [
    `# Landing Diagnostic — ${url}`,
    "",
    `**Overall score: ${overallScore(report.scores)}/100** — ${report.verdict}`,
    "",
    "## Scores",
    ...dims.map(([name, v]) => `- ${name}: ${v}`),
    "",
    "## Evidence",
    ...report.evidence.map((e) => `- ${e.ok ? "✓" : "✕"} ${e.finding} (${e.dimension})`),
    "",
    "## Priorities",
    ...report.fixes.map((f, i) => `1. **${f.title}** — ${f.impact}\n   ${f.detail}`.replace("1.", `${i + 1}.`)),
    "",
    "## Suggested variants",
    ...report.variants.map((v) => `- **${v.label}:** ${v.title} — ${v.description}`),
    "",
    "## Already working",
    ...report.strengths.map((s) => `- ${s}`),
  ];
  return lines.join("\n");
}
