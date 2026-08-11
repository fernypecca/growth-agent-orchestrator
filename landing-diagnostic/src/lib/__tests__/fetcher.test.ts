import { describe, expect, it, afterEach, vi } from "vitest";
import { normalizeUrl, fetchHtml } from "@/lib/fetcher";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("normalizeUrl", () => {
  it("adds https:// when the scheme is missing", () => {
    expect(normalizeUrl("acme.com/pricing")).toBe("https://acme.com/pricing");
  });

  it("keeps an existing http scheme", () => {
    expect(normalizeUrl("http://acme.com")?.startsWith("http://acme.com")).toBe(true);
  });

  it("rejects empty input", () => {
    expect(normalizeUrl("   ")).toBeNull();
  });

  it("rejects non-http protocols", () => {
    expect(normalizeUrl("ftp://acme.com")).toBeNull();
  });

  it("rejects junk without a host", () => {
    expect(normalizeUrl("not a url at all")).toBeNull();
  });

  it("rejects credential-looking input like mailto", () => {
    expect(normalizeUrl("mailto:a@b.com")).toBeNull();
  });
});

describe("fetchHtml", () => {
  it("returns html and the final url on 200", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        url: "https://acme.com/pricing",
        arrayBuffer: () => Promise.resolve(new TextEncoder().encode("<html>hi</html>").buffer),
      }),
    );
    const page = await fetchHtml("https://acme.com");
    expect(page.url).toBe("https://acme.com/pricing");
    expect(page.html).toContain("<html>");
  });

  it("throws on non-2xx", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 404, arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) }),
    );
    await expect(fetchHtml("https://acme.com")).rejects.toThrow(/HTTP 404/);
  });

  it("throws on empty body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, url: "u", arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) }),
    );
    await expect(fetchHtml("https://acme.com")).rejects.toThrow(/empty body/);
  });
});
