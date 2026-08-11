import { XMLParser } from "fast-xml-parser";
import type { NewsItem } from "@/lib/types";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
});

export function parseNewsRss(xml: string): NewsItem[] {
  try {
    const doc = parser.parse(xml);
    const items = doc?.rss?.channel?.item;
    const list = Array.isArray(items) ? items : items ? [items] : [];
    return list
      .map((it: Record<string, unknown>): NewsItem => ({
        title: String(it.title ?? "").trim(),
        source:
          (it.source && typeof it.source === "object"
            ? String((it.source as Record<string, unknown>)["#text"] ?? "")
            : String(it.source ?? "")) || "",
        url: String(it.link ?? "").trim(),
        publishedAt: String(it.pubDate ?? "").trim(),
        snippet: String(it.description ?? "")
          .replace(/<[^>]+>/g, " ")
          .trim(),
      }))
      .filter((n) => n.title && n.url);
  } catch {
    return [];
  }
}

export async function fetchNews(query: string): Promise<NewsItem[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
    query,
  )}&hl=en-US&gl=US&ceid=US:en`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 growth-agent-orchestrator" },
    });
    if (!res.ok) return [];
    return parseNewsRss(await res.text());
  } catch {
    return [];
  }
}
