import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/llm", () => ({
  complete: vi.fn(async () => [
    {
      competitor: "Acme",
      positioning: "Enterprise-first",
      strengths: ["Big brand"],
      weaknesses: ["Expensive"],
      messagingAngle: "We deliver the same with less lock-in",
      counterNarratives: ["Their long contracts"],
      proofPoints: ["usps here"],
    },
  ]),
}));

import { writeBattlecards } from "@/lib/agents/battlecardWriter";
import { complete } from "@/lib/llm";

describe("battlecardWriter", () => {
  it("produces a battlecard per competitor", async () => {
    const ads = [
      {
        source: "google-ctc" as const,
        competitor: "Acme",
        platform: "SEARCH",
        headline: "x",
        body: [],
        cta: "",
        displayUrl: "",
      },
    ];
    const cards = await writeBattlecards(
      { name: "Us", positioning: "Affordable + fast", usps: ["7-day setup"] },
      ads,
    );
    expect(cards).toHaveLength(1);
    expect(cards[0].competitor).toBe("Acme");
  });

  it("returns fallback cards when the LLM fails", async () => {
    vi.mocked(complete).mockRejectedValue(new Error("boom"));
    const ads = [
      {
        source: "meta-cache" as const,
        competitor: "Acme",
        platform: "Meta",
        headline: "y",
        body: [],
        cta: "",
        displayUrl: "",
      },
    ];
    const cards = await writeBattlecards(
      { name: "Us", positioning: "Affordable + fast", usps: ["7-day setup"] },
      ads,
    );
    expect(cards).toHaveLength(1);
    expect(cards[0].proofPoints).toContain("7-day setup");
  });

  it("returns [] when there are no ads", async () => {
    const cards = await writeBattlecards(
      { name: "Us", positioning: "p", usps: ["u"] },
      [],
    );
    expect(cards).toEqual([]);
  });
});
