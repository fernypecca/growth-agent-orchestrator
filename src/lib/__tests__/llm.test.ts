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

import { resolveModel, complete, completeJSON } from "@/lib/llm";

describe("llm layer", () => {
  it("resolves fast model from env with default", () => {
    const before = process.env.ANTHROPIC_FAST_MODEL;
    delete process.env.ANTHROPIC_FAST_MODEL;
    expect(resolveModel("fast")).toBe("claude-haiku-4-5");
    process.env.ANTHROPIC_FAST_MODEL = before;
  });

  it("resolves smart model from env with default", () => {
    const before = process.env.ANTHROPIC_SMART_MODEL;
    delete process.env.ANTHROPIC_SMART_MODEL;
    expect(resolveModel("smart")).toBe("claude-sonnet-4-5");
    process.env.ANTHROPIC_SMART_MODEL = before;
  });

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
