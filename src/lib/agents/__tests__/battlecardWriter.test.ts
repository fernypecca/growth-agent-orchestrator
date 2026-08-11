import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/llm", () => ({
  complete: vi.fn(),
  completeJSON: vi.fn(),
}));

import { writeBattlecard } from "@/lib/agents/battlecardWriter";
import { completeJSON } from "@/lib/llm";

const ad = (competitor: string) => ({
  source: "google-ctc" as const,
  competitor,
  platform: "SEARCH",
  headline: "The CRM that does everything",
  body: ["Enterprise suite, all-in-one."],
  cta: "Book a demo",
  displayUrl: "acme.example",
});

describe("battlecardWriter", () => {
  it("produces one battlecard for the competitor with a weakness+USP angle", async () => {
    vi.mocked(completeJSON).mockResolvedValueOnce({
      competitor: "Acme",
      positioning: "Enterprise all-in-one suite with long onboarding",
      strengths: ["Big brand", "Wide product surface"],
      weaknesses: ["Months-long onboarding", "Annual lock-in"],
      messagingAngle:
        "Their 6-month onboarding and annual contract vs our 7-day setup and month-to-month terms.",
      counterNarratives: ["Objection: we need the suite. Reply: you use two modules."],
      proofPoints: ["7-day setup vs their 6-month onboarding"],
    });

    const card = await writeBattlecard(
      { name: "Us", positioning: "Affordable + fast", usps: ["7-day setup", "no lock-in"] },
      "Acme",
      [ad("Acme")],
    );
    expect(card.competitor).toBe("Acme");
    expect(card.messagingAngle).toMatch(/7-day setup/);
    expect(card.weaknesses.length).toBeGreaterThanOrEqual(1);
  });

  it("returns a minimal fallback card when the LLM fails", async () => {
    vi.mocked(completeJSON).mockRejectedValue(new Error("boom"));
    const card = await writeBattlecard(
      { name: "Us", positioning: "Affordable + fast", usps: ["7-day setup"] },
      "Acme",
      [ad("Acme")],
    );
    expect(card.competitor).toBe("Acme");
    expect(card.proofPoints).toContain("7-day setup");
  });
});
