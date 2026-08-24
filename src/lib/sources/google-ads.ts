import type { Ad } from "@/lib/types";

const ENDPOINT = "https://adstransparency.google.com/transparency/api/ads";

function region(): string {
  return process.env.GATC_REGION || "US";
}

function parsePlatform(raw: string): string {
  return raw.split("|").map((p) => p.trim()).filter(Boolean).join(", ") || "ALL";
}

export function parseGoogleAdsResponse(raw: string, competitor: string): Ad[] {
  try {
    const json = JSON.parse(raw);
    const results = Array.isArray(json?.results) ? json.results : [];
    return results
      .map((r: Record<string, unknown>): Ad | null => {
        const headline = typeof r.headline === "string" ? r.headline : "";
        if (!headline && !Array.isArray(r.descriptions)) return null;
        return {
          source: "google-ctc",
          competitor,
          platform: parsePlatform(typeof r.platform === "string" ? r.platform : "ALL"),
          headline,
          body: Array.isArray(r.descriptions)
            ? r.descriptions.filter((d): d is string => typeof d === "string")
            : [],
          cta: typeof r.displayUrl === "string" ? r.displayUrl : "",
          displayUrl: typeof r.displayUrl === "string" ? r.displayUrl : "",
          spendRange: typeof r.spendRange === "string" ? r.spendRange : undefined,
          impressionsRange:
            typeof r.impressionsRange === "string" ? r.impressionsRange : undefined,
          startDate: typeof r.startDate === "string" ? r.startDate : undefined,
          endDate: typeof r.endDate === "string" ? r.endDate : undefined,
        };
      })
      .filter((a: Ad | null): a is Ad => a !== null);
  } catch {
    return [];
  }
}

export async function scrapeGoogleAds(competitor: string): Promise<Ad[]> {
  const url = `${ENDPOINT}?dateRange=last30d&q=${encodeURIComponent(
    competitor,
  )}&region=${region()}&page=1`;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
        Accept: "application/json",
      },
    });
    if (!res.ok) return [];
    return parseGoogleAdsResponse(await res.text(), competitor);
  } catch {
    return [];
  }
}
