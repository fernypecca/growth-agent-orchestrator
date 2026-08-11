"use client";

import Hero from "@/components/Hero";
import Report from "@/components/Report";
import type { AnalyzeResult } from "@/lib/types";

const FIXTURE: AnalyzeResult = {
  url: "https://acme.com/pricing",
  spa: false,
  screenshot: null,
  report: {
    verdict: "Solid structure, but conversion mechanics hold it back.",
    scores: { icp: 70, valueProp: 55, trust: 80, conversion: 45 },
    evidence: [
      { dimension: "icp", finding: "H1 names the audience", ok: true },
      { dimension: "valueProp", finding: "Benefit is generic — any competitor could claim it", ok: false },
      { dimension: "trust", finding: "Logo strip present above the fold", ok: true },
      { dimension: "conversion", finding: "CTA sits below two screens of scroll", ok: false },
    ],
    fixes: [
      {
        title: "Move the CTA above the fold",
        detail: "The form sits after 2 screens of scroll, so most visitors never see it.",
        impact: "+38% conversions",
      },
      {
        title: "Add an explicit differentiator",
        detail: "Three competitors lead with the same benefit headline.",
        impact: "-22% clarity",
      },
      {
        title: "Anchor the use case in a metric",
        detail: "A concrete result makes the ICP obvious.",
        impact: "+14% relevance",
      },
    ],
    variants: [
      {
        label: "A · Hero",
        title: "CTA above the fold",
        description: "Primary CTA over the fold with a use-case subtitle.",
      },
      {
        label: "B · Proposal",
        title: "Metric-backed differentiator",
        description: "Anchor the benefit to a real, verified result.",
      },
      {
        label: "C · Trust",
        title: "Logo strip + security badge",
        description: "Logos up top and a badge beside the form.",
      },
    ],
    strengths: ["Logos and a metric-based testimonial", "Responsive form with ARIA labels", "Risk-reversal CTA"],
  },
};

export default function Home() {
  return (
    <main className="shell">
      <Hero onAnalyze={() => {}} />
      <Report result={FIXTURE} />
    </main>
  );
}
