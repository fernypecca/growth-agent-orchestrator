import { describe, expect, it, vi } from "vitest";

vi.mock("@anthropic-ai/sdk", () => {
  const create = vi.fn().mockResolvedValue({
    content: [{ type: "text", text: '{"ok":true}' }],
  });
  return {
    default: class {
      messages = { create };
    },
  };
});

import { complete, completeJSON } from "@/lib/llm";

// Model/tier routing (env-driven fast/smart/premium/batch chains, fallback,
// premium guard) is covered by llm-gateway's own test suite — this file only
// checks that @/lib/llm still re-exports a working complete()/completeJSON().
describe("llm layer", () => {
  it("parses JSON output when json:true", async () => {
    const result = await complete({ system: "s", prompt: "p", json: true });
    expect(result).toEqual({ ok: true });
  });

  it("completeJSON returns when the validator passes", async () => {
    const result = await completeJSON(
      { system: "s", prompt: "p", json: true },
      (v): v is { ok: boolean } =>
        !!v && typeof v === "object" && (v as { ok?: unknown }).ok === true,
    );
    expect(result).toEqual({ ok: true });
  });

  it("completeJSON throws after retries when the validator keeps failing", async () => {
    await expect(
      completeJSON(
        { system: "s", prompt: "p", json: true },
        (v): v is { ok: boolean } => v === null,
      ),
    ).rejects.toThrow(/failed after/);
  });
});
