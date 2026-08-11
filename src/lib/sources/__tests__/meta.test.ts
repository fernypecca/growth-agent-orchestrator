import { describe, expect, it } from "vitest";
import { loadMetaAdsCache } from "@/lib/sources/meta";

describe("meta cache", () => {
  it("loads valid cache file", () => {
    const cache = loadMetaAdsCache();
    expect(Array.isArray(cache.ads)).toBe(true);
  });
});
