import { describe, expect, it, vi, beforeEach } from "vitest";
import { isValidReport, generateReport } from "@/lib/analyze";
import type { Report } from "@/lib/types";

vi.mock("@/lib/llm", () => ({
  completeJSON: vi.fn(),
}));

import { completeJSON } from "@/lib/llm";

const VALID: Report = {
  verdict: "Good page, weak conversion mechanics.",
  scores: { icp: 70, valueProp: 55, trust: 80, conversion: 45 },
  evidence: [
    { dimension: "icp", finding: "H1 names the audience", ok: true },
    { dimension: "valueProp", finding: "Generic benefit", ok: false },
    { dimension: "trust", finding: "Logos present", ok: true },
    { dimension: "conversion", finding: "CTA below fold", ok: false },
  ],
  fixes: [
    { title: "CTA above fold", detail: "Move form up", impact: "+38% conversions" },
    { title: "Differentiate", detail: "Add explicit differentiator", impact: "-22% clarity" },
    { title: "Add use case", detail: "Anchor ICP", impact: "+14% relevance" },
  ],
  variants: [
    { label: "A · Hero", title: "CTA above fold", description: "Primary CTA above the fold" },
    { label: "B · Proposal", title: "Differentiator", description: "Metric-backed benefit" },
    { label: "C · Trust", title: "Logo strip", description: "Logos above the fold" },
  ],
  strengths: ["Logos above fold", "Responsive form"],
};

describe("isValidReport", () => {
  it("accepts a well-formed report", () => {
    expect(isValidReport(VALID)).toBe(true);
  });

  it("rejects a score out of range", () => {
    expect(isValidReport({ ...VALID, scores: { ...VALID.scores, icp: 150 } })).toBe(false);
  });

  it("rejects missing strengths", () => {
    const bad = { ...VALID, strengths: "nope" };
    expect(isValidReport(bad)).toBe(false);
  });

  it("rejects fewer than 3 fixes", () => {
    expect(isValidReport({ ...VALID, fixes: VALID.fixes.slice(0, 2) })).toBe(false);
  });
});

describe("generateReport", () => {
  beforeEach(() => vi.mocked(completeJSON).mockResolvedValue(VALID));

  it("returns the validated report", async () => {
    const page = { url: "https://acme.com", html: "<h1>Hi</h1>" };
    const h = {
      spa: false,
      title: "Acme",
      metaDescription: "",
      headings: { h1: ["Hi"], h2: [], h3: [] },
      heroText: "Grow faster",
      ctaLabels: ["Book a demo"],
      form: { present: true, fields: 3, hasConsent: true },
      trust: { logos: 1, testimonials: 1, securityBadges: 0, metrics: 2 },
      mobileViewport: true,
      ctaAboveFold: true,
      checks: { h1: { ok: true, note: "found" } },
    };
    const report = await generateReport(page, h);
    expect(report).toEqual(VALID);
    const prompt = vi.mocked(completeJSON).mock.calls[0][0].prompt;
    expect(prompt).toContain("https://acme.com");
    expect(prompt).toContain("Book a demo");
    expect(prompt).toContain("h1: OK");
  });
});
