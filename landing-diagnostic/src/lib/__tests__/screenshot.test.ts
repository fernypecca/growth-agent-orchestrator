import { describe, expect, it, afterEach, vi } from "vitest";
import { fetchScreenshot } from "@/lib/screenshot";

afterEach(() => vi.unstubAllGlobals());

function pngBytes(): ArrayBuffer {
  return new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]).buffer;
}

function jsonBytes(obj: unknown): ArrayBuffer {
  return new TextEncoder().encode(JSON.stringify(obj)).buffer;
}

const withHeaders = (contentType: string, overrides: Record<string, unknown> = {}) => ({
  ok: true,
  headers: { get: (name: string) => (name.toLowerCase() === "content-type" ? contentType : null) },
  ...overrides,
});

describe("fetchScreenshot", () => {
  it("returns a png data URL when Microlink replies with an image directly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(withHeaders("image/png", { arrayBuffer: () => Promise.resolve(pngBytes()) })),
    );
    const out = await fetchScreenshot("https://acme.com");
    expect(out?.startsWith("data:image/png;base64,")).toBe(true);
  });

  it("follows data.screenshot.url when Microlink replies with JSON metadata", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        withHeaders("application/json", {
          arrayBuffer: () =>
            Promise.resolve(jsonBytes({ data: { screenshot: { url: "https://img.example.com/shot.png" } } })),
        }),
      )
      .mockResolvedValueOnce(
        withHeaders("image/png", { arrayBuffer: () => Promise.resolve(pngBytes()) }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const out = await fetchScreenshot("https://acme.com");
    expect(out?.startsWith("data:image/png;base64,")).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe("https://img.example.com/shot.png");
  });

  it("returns null when JSON metadata has no screenshot url", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        withHeaders("application/json", { arrayBuffer: () => Promise.resolve(jsonBytes({ data: {} })) }),
      ),
    );
    expect(await fetchScreenshot("https://acme.com")).toBeNull();
  });

  it("returns null on non-OK response", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          withHeaders("text/html", { ok: false, status: 429, arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) }),
        ),
    );
    expect(await fetchScreenshot("https://acme.com")).toBeNull();
  });

  it("returns null when the response is not an image", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        withHeaders("text/html", { arrayBuffer: () => Promise.resolve(new TextEncoder().encode("<p>err</p>").buffer) }),
      ),
    );
    expect(await fetchScreenshot("https://acme.com")).toBeNull();
  });

  it("returns null when fetch throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    expect(await fetchScreenshot("https://acme.com")).toBeNull();
  });
});
