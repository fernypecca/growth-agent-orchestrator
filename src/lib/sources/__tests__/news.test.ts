import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { parseNewsRss, fetchNews } from "@/lib/sources/news";

const fixture = readFileSync(
  path.join(import.meta.dirname, "fixtures", "news-rss.xml"),
  "utf-8",
);

describe("news source", () => {
  it("parses rss fixture into NewsItem[]", () => {
    const items = parseNewsRss(fixture);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Salesloft raises $100M");
    expect(items[0].source).toBe("Example News");
    expect(items[0].url).toContain("example.com");
  });

  it("returns [] for malformed xml", () => {
    expect(parseNewsRss("<not xml")).toEqual([]);
  });

  it("fetchNews returns [] on fetch error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("net"))));
    expect(await fetchNews("anything")).toEqual([]);
  });
});
