import { readFileSync } from "node:fs";
import path from "node:path";
import bundledCache from "../../../data/meta-ads-cache.json";
import type { Ad } from "@/lib/types";

export type MetaCache = { generatedAt: string; ads: Ad[] };

export function loadMetaAdsCache(): MetaCache {
  try {
    const file = path.join(process.cwd(), "data", "meta-ads-cache.json");
    const parsed = JSON.parse(readFileSync(file, "utf-8")) as MetaCache;
    return {
      generatedAt: parsed.generatedAt ?? "",
      ads: Array.isArray(parsed.ads) ? parsed.ads : [],
    };
  } catch {
    // Fall back to the JSON bundled at build time (works on Vercel serverless).
    return {
      generatedAt: bundledCache.generatedAt ?? "",
      ads: Array.isArray(bundledCache.ads) ? (bundledCache.ads as Ad[]) : [],
    };
  }
}

async function scrapeViaOfficialApi(competitor: string): Promise<Ad[]> {
  const token = process.env.META_AD_LIBRARY_TOKEN;
  if (!token) return [];
  const url = `https://graph.facebook.com/v21.0/adlibrary?search_terms=${encodeURIComponent(
    competitor,
  )}&ad_type=ALL&countries=["US"]&fields=id,page_name,ad_creative_body,ad_creative_link_caption,ad_creative_link_description,ad_creative_link_title,ad_delivery_start_time,ad_delivery_stop_time,spend,impressions,platform_positions&limit=25&access_token=${token}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
    return (json.data ?? []).map((r) => ({
      source: "meta-api" as const,
      competitor,
      platform: Array.isArray(r.platform_positions)
        ? (r.platform_positions as string[]).join(", ")
        : "ALL",
      headline: (r.ad_creative_link_title as string) ?? "",
      body: [r.ad_creative_body as string].filter(Boolean),
      cta: (r.ad_creative_link_caption as string) ?? "",
      displayUrl: (r.ad_creative_link_description as string) ?? "",
      spendRange: r.spend ? `$${r.spend}` : undefined,
      impressionsRange: r.impressions ? `${r.impressions}` : undefined,
      startDate: (r.ad_delivery_start_time as string)?.slice(0, 10),
      endDate: (r.ad_delivery_stop_time as string)?.slice(0, 10),
    }));
  } catch {
    return [];
  }
}

async function scrapeViaPlaywright(competitor: string): Promise<Ad[]> {
  if (process.env.NODE_ENV === "production" || !process.env.META_SCRAPE_ENABLED) return [];
  try {
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto("https://www.facebook.com/ads/library/", {
      waitUntil: "domcontentloaded",
    });
    const sessionId = crypto.randomUUID();
    const url = `https://www.facebook.com/ads/library/async/search_ads/?session_id=${sessionId}&count=25&q=${encodeURIComponent(
      competitor,
    )}&active_status=active&country=US&ad_type=all&media_type=all&search_type=keyword_exact_phrase`;
    const resp = await page.request.get(url);
    const json = (await resp.json()) as { payload?: string };
    await browser.close();
    return extractAdsFromPayload(json.payload ?? "", competitor);
  } catch {
    return [];
  }
}

const CARD_MARKER = '<div class="x1plvlek xryxfnj x1gzqxud';
const KNOWN_LABELS = [
  "Active",
  "Inactive",
  "See ad details",
  "Open Dropdown",
  "This ad has multiple versions",
  "Sponsored",
  "Learn More",
  "Platforms",
  "Language and Region",
  "Ads about social issues, elections or politics",
];
const LANGUAGE_SELECTOR_RE =
  /English|Español|Français|Deutsch|Italiano|Português|한국어|日本語|العربية|हिन्दी|Türkçe|Русский|ภาษาไทย|Tiếng Việt|Polski|Nederlands|Svenska|Dansk|Norsk|Suomi|Ελληνικά|Magyar|Čeština|Română|Українська|עברית|language|Lang/i;
const CTA_PHRASE_RE =
  /(Learn More|Sign Up|Shop Now|Contact Us|Get Started|Book Now|Buy Now|Subscribe|Download|Apply Now|See Details|Try Now|Read More|Join Now|Register|Install Now|Watch Now|Explore|Request Demo|Send Message|Send Email|Call Now|Order Now|Enroll Now|Claim Now|Start Free Trial|Donate|Vote Now|RSVP|Like Page|Get Offer|Get Quote|Get Directions|Get Tickets|Showtimes|Listen Now|Play Now|Use App|Send Gift|Track Order|See Menu|Start Order|Request Time|See More|Get the Offer)$/i;

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripScriptAndStyle(s: string): string {
  return s
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

function stripLanguageSelectors(s: string): string {
  return s.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, (anchor) =>
    LANGUAGE_SELECTOR_RE.test(stripTags(anchor)) ? " " : anchor,
  );
}

function trimBlockToAd(block: string): string {
  const boundaries = [CARD_MARKER, "System status", "</body>", "</html>"]
    .map((marker) => block.indexOf(marker))
    .filter((idx) => idx >= 0);
  const end = boundaries.length > 0 ? Math.min(...boundaries) : block.length;
  return block.slice(0, end);
}

function pickCta(
  links: RegExpMatchArray[],
): { cta: string; displayUrl: string } | null {
  const anchors = links.map((m) => ({ href: m[1], text: stripTags(m[2]) }));
  const real = anchors.filter(
    (a) => a.text.length > 0 && !LANGUAGE_SELECTOR_RE.test(a.text),
  );
  if (real.length === 0) return null;
  const ctaLike = real.filter(
    (a) => a.text.length <= 60 && CTA_PHRASE_RE.test(a.text),
  );
  const chosen = ctaLike[ctaLike.length - 1] ?? real[real.length - 1];
  const phrase = chosen.text.match(CTA_PHRASE_RE);
  const cta = phrase ? phrase[1] : chosen.text;
  const redirect = anchors.find((a) =>
    a.href.startsWith("https://l.facebook.com/l.php?u="),
  );
  let displayUrl = "";
  if (redirect) {
    const m = redirect.href.match(/[?&]u=([^&]+)/);
    if (m) {
      try {
        displayUrl = decodeURIComponent(m[1]);
      } catch {
        displayUrl = m[1];
      }
    }
  }
  return { cta, displayUrl };
}

export function extractAdsFromPayload(html: string, competitor: string): Ad[] {
  const blocks = html.split(CARD_MARKER).slice(1);
  if (blocks.length === 0) {
    console.warn(
      `[meta] no ad card container (x1plvlek/xryxfnj/x1gzqxud) matched for "${competitor}" — DOM may have changed`,
    );
    return [];
  }
  const ads: Ad[] = [];
  for (const rawBlock of blocks) {
    const block = stripLanguageSelectors(
      stripScriptAndStyle(trimBlockToAd(rawBlock)),
    );
    const text = stripTags(block);
    if (!text.includes("Sponsored") && !text.includes("Library ID")) continue;
    const pageLink = block.match(
      /<a[^>]*href="https:\/\/www\.facebook\.com\/[^"]+"[^>]*>([\s\S]*?)<\/a>/,
    );
    const pageName = pageLink ? stripTags(pageLink[1]) : competitor;
    const links = [...block.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
    const picked = pickCta(links);
    const cta = picked ? picked.cta : "";
    const displayUrl = picked && picked.displayUrl ? picked.displayUrl : competitor;
    let body = text.split("Sponsored").slice(1).join(" ");
    const ctaHeadline = cta.replace(/\s+Learn More$/i, "");
    for (const frag of [cta, ctaHeadline, "Learn More"]) {
      if (frag) body = body.replace(new RegExp(escapeRegex(frag), "g"), " ");
    }
    for (const label of KNOWN_LABELS) {
      body = body.replace(new RegExp(`\\s*${escapeRegex(label)}\\s*`, "g"), " ");
    }
    body = body.replace(/\s+/g, " ").trim();
    const startDateMatch = text.match(/Started running on\s+([A-Za-z]{3}\s+\d{1,2},\s+\d{4})/);
    ads.push({
      source: "meta-scraper" as const,
      competitor,
      platform: "Meta (Facebook/Instagram)",
      headline: body.slice(0, 120) || pageName,
      body: [body].filter(Boolean),
      cta: cta.replace(/\s+Learn More$/i, ""),
      displayUrl,
      startDate: startDateMatch ? startDateMatch[1] : undefined,
      endDate: undefined,
    });
  }
  return ads.slice(0, 25);
}

export async function getMetaAds(competitors: string[]): Promise<Ad[]> {
  const all: Ad[] = [];
  for (const c of competitors) {
    const viaApi = await scrapeViaOfficialApi(c);
    if (viaApi.length > 0) {
      all.push(...viaApi);
      continue;
    }
    const viaScraper = await scrapeViaPlaywright(c);
    if (viaScraper.length > 0) {
      all.push(...viaScraper);
      continue;
    }
    const cache = loadMetaAdsCache();
    all.push(...cache.ads.filter((a) => a.competitor === c));
  }
  return all;
}
