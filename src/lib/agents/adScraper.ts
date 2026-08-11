import { scrapeGoogleAds } from "@/lib/sources/google-ads";
import { getMetaAds } from "@/lib/sources/meta";
import type { Ad } from "@/lib/types";

export async function scrapeAds(competitors: string[]): Promise<Ad[]> {
  const [googleResults, metaResults] = await Promise.allSettled([
    Promise.all(competitors.map((c) => scrapeGoogleAds(c))),
    getMetaAds(competitors),
  ]);

  const google = googleResults.status === "fulfilled" ? googleResults.value.flat() : [];
  const meta = metaResults.status === "fulfilled" ? metaResults.value : [];

  return [...google, ...meta];
}
