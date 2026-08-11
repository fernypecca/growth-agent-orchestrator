import { chromium } from "playwright";
import type { Page } from "playwright";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { extractAdsFromPayload } from "../src/lib/sources/meta";
import type { Ad } from "../src/lib/types";

const DEBUG_PAYLOAD_PATH = process.env.SEED_DEBUG_PAYLOAD ?? "";
const ALLOW_KEYWORD_FALLBACK = process.env.SEED_ALLOW_KEYWORD_FALLBACK === "1";
const COMPETITORS = (process.env.SEED_COMPETITORS ?? "HubSpot,Salesforce,ClickUp")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const TYPEAHEAD_DOC_ID = "9755915494515334";

type TypeaheadPage = {
  page_id: string;
  name: string;
  page_alias?: string;
  likes?: number;
  category?: string;
};

async function resolvePageId(page: Page, query: string): Promise<TypeaheadPage | null> {
  const results = (await page.evaluate(
    async ({ docId, queryString }) => {
      const body = new URLSearchParams();
      body.set("fb_api_caller_class", "RelayModern");
      body.set("fb_api_req_friendly_name", "useAdLibraryTypeaheadSuggestionDataSourceQuery");
      body.set(
        "variables",
        JSON.stringify({ queryString, isMobile: false, country: "US", adType: "ALL" }),
      );
      body.set("doc_id", docId);
      const res = await fetch("/api/graphql/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      const json = (await res.json()) as {
        data?: { ad_library_main?: { typeahead_suggestions?: { page_results?: TypeaheadPage[] } } };
      };
      return json.data?.ad_library_main?.typeahead_suggestions?.page_results ?? [];
    },
    { docId: TYPEAHEAD_DOC_ID, queryString: query },
  )) as TypeaheadPage[];

  if (!Array.isArray(results) || results.length === 0) return null;

  const q = query.toLowerCase();
  const score = (p: TypeaheadPage): number => {
    const name = (p.name || "").toLowerCase();
    const alias = (p.page_alias || "").toLowerCase();
    let s = 0;
    if (name === q) s += 6;
    else if (name.startsWith(q) || alias === q || alias.startsWith(q)) s += 4;
    if (p.category === "Software Company") s += 3;
    else if (p.category === "Product/service") s += 2;
    if ((p.likes ?? 0) > 10000) s += 1;
    return s;
  };
  return results.reduce<TypeaheadPage>((best, p) =>
    score(p) > score(best) ? p : best,
    results[0],
  );
}

async function scrapeCompetitor(page: Page, competitor: string, url: string): Promise<Ad[]> {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(8000);
  const html = await page.content();
  if (DEBUG_PAYLOAD_PATH) {
    writeFileSync(DEBUG_PAYLOAD_PATH, html);
    console.log(`[${competitor}] page HTML dumped to ${DEBUG_PAYLOAD_PATH}`);
  }
  return extractAdsFromPayload(html, competitor);
}

const KEYWORD_URL = (competitor: string) =>
  `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=${encodeURIComponent(
    competitor,
  )}&media_type=all&search_type=keyword_exact_phrase`;

const PAGE_URL = (pageId: string) =>
  `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&view_all_page_id=${pageId}&search_type=page&media_type=all`;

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
  await page.goto("https://www.facebook.com/ads/library/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4000);

  const ads: Ad[] = [];
  for (const competitor of COMPETITORS) {
    const resolved = await resolvePageId(page, competitor);
    if (resolved) {
      console.log(
        `[${competitor}] page search → "${resolved.name}" (${resolved.page_id})`,
      );
    } else {
      console.warn(`[${competitor}] could not resolve a page — falling back to keyword search`);
    }
    const viaPage = resolved
      ? await scrapeCompetitor(page, competitor, PAGE_URL(resolved.page_id))
      : [];
    if (viaPage.length > 0) {
      ads.push(...viaPage);
    } else if (ALLOW_KEYWORD_FALLBACK) {
      console.warn(
        `[${competitor}] page search returned no ads (page name mismatch or no active ads) — falling back to keyword search`,
      );
      const viaKeyword = await scrapeCompetitor(page, competitor, KEYWORD_URL(competitor));
      ads.push(...viaKeyword);
    } else {
      console.warn(
        `[${competitor}] page search returned no ads — skipping. Set SEED_ALLOW_KEYWORD_FALLBACK=1 to allow (mislabeled) keyword results.`,
      );
    }
    console.log(`[${competitor}] ${viaPage.length} ads extracted (page search)`);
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
