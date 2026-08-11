import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/llm", () => ({
  complete: vi.fn(),
  completeJSON: vi.fn(),
}));

import { draftOutbound } from "@/lib/agents/outboundDrafter";
import { completeJSON } from "@/lib/llm";

describe("outboundDrafter", () => {
  it("drafts a 4-step sequence with subjects and concrete proof", async () => {
    vi.mocked(completeJSON).mockResolvedValue({
      persona: "VP Sales at 100-500 person B2B",
      steps: [
        { subject: "Rep ramp", purpose: "Hook", body: "Most VPs fight a 3-4 month ramp." },
        { subject: "7-day setup", purpose: "Value", body: "We get teams live in 7 days." },
        { subject: "Lock-in", purpose: "Objection", body: "We run month-to-month." },
        { subject: "Wrap", purpose: "Breakup", body: "Book 15 min or reply busy." },
      ],
    });

    const seq = await draftOutbound(
      {
        role: "VP Sales",
        companySize: "100-500",
        painPoints: ["slow ramp"],
        channels: ["LinkedIn", "Email"],
      },
      [],
    );
    expect(seq.persona).toBe("VP Sales at 100-500 person B2B");
    expect(seq.steps).toHaveLength(4);
    expect(seq.steps.every((s) => !!s.subject)).toBe(true);
  });

  it("falls back to a generic sequence when the LLM fails", async () => {
    vi.mocked(completeJSON).mockRejectedValue(new Error("boom"));
    const seq = await draftOutbound(
      { role: "VP Sales", companySize: "100-500", painPoints: ["slow ramp"], channels: ["Email"] },
      [],
    );
    expect(seq.persona).toBe("VP Sales");
    expect(seq.steps.length).toBeGreaterThanOrEqual(1);
  });
});
