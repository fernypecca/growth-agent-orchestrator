import { describe, expect, it, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/analyze/route";
import type { Report } from "@/lib/types";

vi.mock("@/lib/fetcher", () => ({
  normalizeUrl: vi.fn(),
  fetchHtml: vi.fn(),
}));
vi.mock("@/lib/heuristics", () => ({ analyzeHtml: vi.fn() }));
vi.mock("@/lib/analyze", () => ({ generateReport: vi.fn() }));
vi.mock("@/lib/screenshot", () => ({ fetchScreenshot: vi.fn() }));

import { normalizeUrl, fetchHtml } from "@/lib/fetcher";
import { analyzeHtml } from "@/lib/heuristics";
import { generateReport } from "@/lib/analyze";
import { fetchScreenshot } from "@/lib/screenshot";

async function collect(url: string): Promise<Record<string, unknown>[]> {
  const res = await POST(
    new Request("http://localhost/api/analyze", {
      method: "POST",
      body: JSON.stringify({ url }),
    }),
  );
  if (res.status !== 200) return [{ error: await res.json() }];
  const lines: Record<string, unknown>[] = [];
  await readStream(res.body!);
  function readStream(body: ReadableStream<Uint8Array>): Promise<void> {
    return new Promise((resolve) => {
      const reader = body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      function pump(): void {
        reader.read().then(({ done, value }) => {
          if (done) {
            resolve();
            return;
          }
          buf += decoder.decode(value, { stream: true });
          const parts = buf.split("\n");
          buf = parts.pop() ?? "";
          for (const p of parts) {
            if (!p.trim()) continue;
            try {
              lines.push(JSON.parse(p));
            } catch {
              /* keep-alive comment */
            }
          }
          pump();
        });
      }
      pump();
    });
  }
  return lines;
}

const REPORT: Report = {
  verdict: "Solid page.",
  scores: { icp: 70, valueProp: 55, trust: 80, conversion: 45 },
  evidence: [
    { dimension: "icp", finding: "clear", ok: true },
    { dimension: "valueProp", finding: "generic", ok: false },
    { dimension: "trust", finding: "logos", ok: true },
    { dimension: "conversion", finding: "form low", ok: false },
  ],
  fixes: [
    { title: "a", detail: "b", impact: "c" },
    { title: "a", detail: "b", impact: "c" },
    { title: "a", detail: "b", impact: "c" },
  ],
  variants: [
    { label: "A", title: "t", description: "d" },
    { label: "B", title: "t", description: "d" },
    { label: "C", title: "t", description: "d" },
  ],
  strengths: ["logos"],
};

describe("POST /api/analyze", () => {
  beforeEach(() => {
    vi.mocked(normalizeUrl).mockReturnValue("https://acme.com");
    vi.mocked(fetchHtml).mockResolvedValue({ url: "https://acme.com", html: "<h1>Hi</h1>" });
    vi.mocked(analyzeHtml).mockReturnValue({
      spa: false,
      title: "Acme",
      metaDescription: "",
      headings: { h1: ["Hi"], h2: [], h3: [] },
      heroText: "Grow",
      ctaLabels: [],
      form: { present: true, fields: 2, hasConsent: true },
      trust: { logos: 1, testimonials: 0, securityBadges: 0, metrics: 0 },
      mobileViewport: true,
      ctaAboveFold: false,
      checks: {},
    });
    vi.mocked(generateReport).mockResolvedValue(REPORT);
    vi.mocked(fetchScreenshot).mockResolvedValue("data:image/png;base64,xx");
  });

  it("returns 400 when url is missing", async () => {
    const res = await POST(new Request("http://localhost/api/analyze", { method: "POST", body: JSON.stringify({}) }));
    expect(res.status).toBe(400);
  });

  it("streams status events then done", async () => {
    const events = await collect("acme.com");
    const types = events.map((e) => e.type);
    expect(types).toContain("done");
    expect(types).toContain("status");
    const done = events.find((e) => e.type === "done");
    expect((done!.data as { url: string }).url).toBe("https://acme.com");
    expect((done!.data as { screenshot: string }).screenshot).toContain("data:image/png");
  });

  it("emits error event when normalizeUrl returns null", async () => {
    vi.mocked(normalizeUrl).mockReturnValue(null);
    const events = await collect("bad url");
    expect(events.find((e) => e.type === "error")).toBeDefined();
  });

  it("emits error event when fetch fails", async () => {
    vi.mocked(fetchHtml).mockRejectedValue(new Error("Page returned HTTP 500"));
    const events = await collect("acme.com");
    const err = events.find((e) => e.type === "error") as { data: { message: string } } | undefined;
    expect(err?.data.message).toContain("HTTP 500");
  });
});
