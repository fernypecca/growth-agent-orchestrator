import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sources/google-ads", () => ({
  scrapeGoogleAds: vi.fn(async (c: string) => [
    {
      source: "google-ctc",
      competitor: c,
      platform: "SEARCH",
      headline: "Google ad",
      body: [],
      cta: "acme.io",
      displayUrl: "acme.io",
    },
  ]),
}));
vi.mock("@/lib/sources/meta", () => ({
  getMetaAds: vi.fn(async (cs: string[]) => [
    {
      source: "meta-cache",
      competitor: cs[0],
      platform: "Meta",
      headline: "Meta ad",
      body: [],
      cta: "",
      displayUrl: cs[0],
    },
  ]),
}));

import { scrapeAds } from "@/lib/agents/adScraper";
import { scrapeGoogleAds } from "@/lib/sources/google-ads";

describe("adScraper", () => {
  it("merges google + meta ads per competitor", async () => {
    const ads = await scrapeAds(["Acme"]);
    expect(ads).toHaveLength(2);
    expect(ads.some((a) => a.source === "google-ctc")).toBe(true);
    expect(ads.some((a) => a.source === "meta-cache")).toBe(true);
  });

  it("returns the other source's ads when one source rejects", async () => {
    vi.mocked(scrapeGoogleAds).mockRejectedValue(new Error("boom"));
    const ads = await scrapeAds(["Acme"]);
    expect(ads).toHaveLength(1);
    expect(ads[0].source).toBe("meta-cache");
  });
});
