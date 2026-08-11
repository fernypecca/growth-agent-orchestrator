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
  complete: vi.fn(),
  completeJSON: vi.fn(),
}));

import { summarizeCoverage } from "@/lib/agents/mediaSummarizer";
import { completeJSON } from "@/lib/llm";

const input = {
  competitors: ["Acme"],
  industry: "SaaS",
  brand: { name: "Us", positioning: "p", usps: [] },
  persona: { role: "r", companySize: "s", painPoints: [], channels: [] },
};

describe("mediaSummarizer", () => {
  it("produces one coverage summary per competitor with a signal tag", async () => {
    vi.mocked(completeJSON).mockResolvedValue({
      summary: "Acme raised $50M to expand AI features.",
      signal: "funding",
    });
    const out = await summarizeCoverage(input);
    expect(out).toHaveLength(2);
    expect(out[0].competitor).toBe("Acme");
    expect(out[0].signal).toBe("funding");
    expect(out[0].items).toHaveLength(1);
  });

  it("reports no news honestly when the LLM fails", async () => {
    vi.mocked(completeJSON).mockRejectedValue(new Error("boom"));
    const out = await summarizeCoverage(input);
    expect(out).toHaveLength(2);
    for (const item of out) {
      expect(item.summary.length).toBeGreaterThan(0);
      expect(item.signal).toBeDefined();
    }
  });
});
