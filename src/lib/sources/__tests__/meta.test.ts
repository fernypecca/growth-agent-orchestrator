import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { extractAdsFromPayload, loadMetaAdsCache } from "@/lib/sources/meta";

describe("meta cache", () => {
  it("loads valid cache file", () => {
    const cache = loadMetaAdsCache();
    expect(Array.isArray(cache.ads)).toBe(true);
  });
});

describe("extractAdsFromPayload", () => {
  it("extracts real ad cards from the live Ad Library DOM", () => {
    const html = readFileSync(
      path.join(__dirname, "fixtures", "meta-ad-card.html"),
      "utf-8",
    );
    const ads = extractAdsFromPayload(html, "HubSpot");
    expect(ads.length).toBeGreaterThan(0);
    const ad = ads[0];
    expect(ad.source).toBe("meta-scraper");
    expect(ad.competitor).toBe("HubSpot");
    expect(ad.headline.length).toBeGreaterThan(0);
    expect(ad.body.length).toBeGreaterThan(0);
    expect(ad.displayUrl.length).toBeGreaterThan(0);
  });

  it("keeps the last card block free of SSR JSON and footer junk", () => {
    const html = readFileSync(
      path.join(__dirname, "fixtures", "meta-ad-card.html"),
      "utf-8",
    );
    const ads = extractAdsFromPayload(html, "HubSpot");
    expect(ads.length).toBeGreaterThan(0);
    for (const ad of ads) {
      const body = ad.body.join(" ");
      expect(body).not.toContain("require");
      expect(body).not.toContain("CometSSRClientInjector");
      expect(body).not.toContain("System status");
      expect(body).not.toContain("About ads");
      expect(body).not.toContain("_4ik4");
      expect(ad.headline).not.toContain("System status");
    }
  });

  it("picks a real CTA anchor, not the language selector", () => {
    const html = readFileSync(
      path.join(__dirname, "fixtures", "meta-ad-card.html"),
      "utf-8",
    );
    const ads = extractAdsFromPayload(html, "HubSpot");
    expect(ads.length).toBeGreaterThan(0);
    const ad = ads[0];
    expect(ad.cta.length).toBeGreaterThan(0);
    expect(ad.cta).not.toBe("English (US)");
    expect(ad.cta).not.toMatch(/English|Español|Français|Deutsch|language|Lang/i);
    expect(ad.displayUrl).toContain("chatgpt.com");
  });

  it("warns and returns empty on a DOM with no card containers", () => {
    const warn = console.warn;
    console.warn = () => {};
    const ads = extractAdsFromPayload("<div>no cards here</div>", "HubSpot");
    console.warn = warn;
    expect(ads).toEqual([]);
  });
});
