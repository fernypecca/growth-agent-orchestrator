import { chromium } from "playwright";
import type { Page } from "playwright";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { extractAdsFromPayload } from "../src/lib/sources/meta";
import type { Ad } from "../src/lib/types";

const DEBUG_PAYLOAD_PATH = process.env.SEED_DEBUG_PAYLOAD ?? "";
const COMPETITORS = (process.env.SEED_COMPETITORS ?? "HubSpot,Salesloft,Outreach")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

async function scrapeCompetitor(page: Page, competitor: string): Promise<Ad[]> {
  await page.goto("https://www.facebook.com/ads/library/", {
    waitUntil: "domcontentloaded",
  });
  await page.waitForTimeout(3000);
  const url = `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=${encodeURIComponent(
    competitor,
  )}&media_type=all&search_type=keyword_exact_phrase`;
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(8000);
  const html = await page.content();
  if (DEBUG_PAYLOAD_PATH) {
    writeFileSync(DEBUG_PAYLOAD_PATH, html);
    console.log(`[${competitor}] page HTML dumped to ${DEBUG_PAYLOAD_PATH}`);
  }
  return extractAdsFromPayload(html, competitor);
}

async function main() {
  console.log(`Seeding Meta ads for: ${COMPETITORS.join(", ")}`);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    locale: "en-US",
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  const ads: Ad[] = [];
  for (const competitor of COMPETITORS) {
    const found = await scrapeCompetitor(page, competitor);
    console.log(`[${competitor}] ${found.length} ads extracted`);
    ads.push(...found);
  }
  await browser.close();
  const cache = { generatedAt: new Date().toISOString(), ads };
  const out = path.join(process.cwd(), "data", "meta-ads-cache.json");
  writeFileSync(out, JSON.stringify(cache, null, 2));
  console.log(`Wrote ${ads.length} ads to ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
