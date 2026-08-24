import { describe, expect, it, vi } from "vitest";
import fixture from "./fixtures/google-ctc.json";

vi.stubGlobal(
  "fetch",
  vi.fn(async () =>
    Promise.resolve(new Response(JSON.stringify(fixture), { status: 200 })),
  ),
);

import { parseGoogleAdsResponse, scrapeGoogleAds } from "@/lib/sources/google-ads";

describe("google-ads source", () => {
  it("parses raw response into Ad[]", () => {
    const ads = parseGoogleAdsResponse(JSON.stringify(fixture), "Acme Corp");
    expect(ads).toHaveLength(2);
    expect(ads[0].source).toBe("google-ctc");
    expect(ads[0].competitor).toBe("Acme Corp");
    expect(ads[0].headline).toContain("ACV");
    expect(ads[0].cta).toBe("acme.io");
  });

  it("returns [] on malformed payload", () => {
    expect(parseGoogleAdsResponse("not json", "Acme Corp")).toEqual([]);
    expect(parseGoogleAdsResponse('{"results": null}', "Acme Corp")).toEqual([]);
  });

  it("scrapeGoogleAds returns [] on HTTP error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.resolve(new Response("nope", { status: 500 }))),
    );
    const ads = await scrapeGoogleAds("Acme Corp");
    expect(ads).toEqual([]);
  });
});
