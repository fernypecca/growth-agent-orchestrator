import { describe, expect, it } from "vitest";
import { analyzeHtml } from "@/lib/heuristics";

const GOOD_HTML = `<!doctype html>
<html><head>
<title>Acme — The fastest way to double your pipeline</title>
<meta name="description" content="Acme helps sales teams book 2x more demos.">
<meta name="viewport" content="width=device-width, initial-scale=1">
</head><body>
<h1>Book 2x more demos in 30 days</h1>
<p>Trusted by 4,000+ B2B sales teams including Shopify, Figma, and Notion.</p>
<a href="/demo">Book a demo</a>
<form action="/lead"><input name="email"><label><input type="checkbox"> I agree to the privacy policy</label></form>
<p>Rated 4.9/5 out of 5 stars by 1,200 reviews.</p>
</body></html>`;

const BAD_SPA_HTML = `<!doctype html>
<html><head><title></title></head><body><div id="__NEXT_DATA__">{}</div>
<div id="root"></div></body></html>`;

describe("analyzeHtml", () => {
  it("extracts structure from a good page", () => {
    const r = analyzeHtml(GOOD_HTML);
    expect(r.spa).toBe(false);
    expect(r.title).toContain("Acme");
    expect(r.metaDescription).toContain("2x more demos");
    expect(r.headings.h1[0]).toContain("2x more demos");
    expect(r.form.present).toBe(true);
    expect(r.form.fields).toBe(2);
    expect(r.form.hasConsent).toBe(true);
    expect(r.mobileViewport).toBe(true);
    expect(r.ctaLabels[0]).toMatch(/book a demo/i);
    expect(r.trust.logos).toBeGreaterThan(0);
    expect(r.trust.testimonials).toBeGreaterThan(0);
    expect(r.checks.h1.ok).toBe(true);
    expect(r.checks.ctaAboveFold.ok).toBe(true);
    expect(r.checks.formLowFriction.ok).toBe(true);
  });

  it("detects SPA and empty state on a shell page", () => {
    const r = analyzeHtml(BAD_SPA_HTML);
    expect(r.spa).toBe(true);
    expect(r.title).toBe("");
    expect(r.headings.h1).toEqual([]);
    expect(r.form.present).toBe(false);
    expect(r.checks.ctaAboveFold.ok).toBe(false);
    expect(r.checks.h1.ok).toBe(false);
  });
});
