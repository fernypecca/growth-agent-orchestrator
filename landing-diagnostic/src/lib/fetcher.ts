const FETCH_TIMEOUT_MS = 8000;
const MAX_BYTES = 3_000_000;

export type PageData = {
  url: string;
  html: string;
};

export function normalizeUrl(raw: string): string | null {
  let u = raw.trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    const parsed = new URL(u);
    if (!["http:", "https:"].includes(parsed.protocol)) return null;
    if (!parsed.hostname.includes(".")) return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function fetchHtml(url: string): Promise<PageData> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; LandingDiagnostic/1.0)" },
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Page returned HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength === 0) throw new Error("Page returned an empty body");
  if (buf.byteLength > MAX_BYTES) throw new Error("Page is too large to analyze");
  return { url: res.url, html: new TextDecoder("utf-8", { fatal: false }).decode(buf) };
}
