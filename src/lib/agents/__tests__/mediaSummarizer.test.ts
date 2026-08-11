import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sources/news", () => ({
  fetchNews: vi.fn(async () => [
    {
      title: "Acme raises $50M",
      source: "Example",
      url: "https://example.com",
      publishedAt: "2026-08-01",
      snippet: "Acme raised a round to expand AI features.",
    },
  ]),
}));

vi.mock("@/lib/llm", () => ({
  complete: vi.fn(async () => ({ summary: "Acme is expanding AI-driven features." })),
}));

import { summarizeCoverage } from "@/lib/agents/mediaSummarizer";
import { complete } from "@/lib/llm";

describe("mediaSummarizer", () => {
  it("produces one coverage summary per competitor", async () => {
    const out = await summarizeCoverage({
      competitors: ["Acme"],
      industry: "SaaS",
      brand: { name: "Us", positioning: "p", usps: [] },
      persona: { role: "r", companySize: "s", painPoints: [], channels: [] },
    });
    expect(out).toHaveLength(2);
    expect(out[0].competitor).toBe("Acme");
    expect(out[0].summary.length).toBeGreaterThan(0);
    expect(out[0].items).toHaveLength(1);
  });

  it("falls back to a snippet summary when the LLM call fails", async () => {
    vi.mocked(complete).mockRejectedValue(new Error("boom"));
    const out = await summarizeCoverage({
      competitors: ["Acme"],
      industry: "SaaS",
      brand: { name: "Us", positioning: "p", usps: [] },
      persona: { role: "r", companySize: "s", painPoints: [], channels: [] },
    });
    expect(out).toHaveLength(2);
    for (const item of out) {
      expect(item.summary.length).toBeGreaterThan(0);
    }
  });
});
