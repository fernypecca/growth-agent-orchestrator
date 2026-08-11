import { describe, expect, it, afterEach, vi } from "vitest";
import { fetchScreenshot } from "@/lib/screenshot";

afterEach(() => vi.unstubAllGlobals());

function pngBytes(): ArrayBuffer {
  return new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]).buffer;
}

describe("fetchScreenshot", () => {
  it("returns a png data URL on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: () => Promise.resolve(pngBytes()),
      }),
    );
    const out = await fetchScreenshot("https://acme.com");
    expect(out?.startsWith("data:image/png;base64,")).toBe(true);
  });

  it("returns null on non-OK response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 429, arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) }));
    expect(await fetchScreenshot("https://acme.com")).toBeNull();
  });

  it("returns null when fetch throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    expect(await fetchScreenshot("https://acme.com")).toBeNull();
  });
});
