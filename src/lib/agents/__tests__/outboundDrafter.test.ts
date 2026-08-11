import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/llm", () => ({
  complete: vi.fn(async () => ({
    persona: "VP Sales",
    steps: [
      { purpose: "Hook", subject: "Acme mention", body: "Hi..." },
      { purpose: "Value", body: "..." },
      { purpose: "Nudge", body: "..." },
    ],
  })),
}));

import { draftOutbound } from "@/lib/agents/outboundDrafter";
import { complete } from "@/lib/llm";

describe("outboundDrafter", () => {
  it("drafts a multi-step personalized sequence", async () => {
    const seq = await draftOutbound(
      {
        role: "VP Sales",
        companySize: "100-500",
        painPoints: ["slow ramp"],
        channels: ["LinkedIn", "Email"],
      },
      [],
    );
    expect(seq.persona).toBe("VP Sales");
    expect(seq.steps.length).toBeGreaterThanOrEqual(3);
  });

  it("falls back to a generic sequence when the LLM fails", async () => {
    vi.mocked(complete).mockRejectedValue(new Error("boom"));
    const seq = await draftOutbound(
      { role: "VP Sales", companySize: "100-500", painPoints: ["slow ramp"], channels: ["Email"] },
      [],
    );
    expect(seq.persona).toBe("VP Sales");
    expect(seq.steps.length).toBeGreaterThanOrEqual(1);
  });
});
