const ENDPOINT = "https://api.microlink.io/";
const TIMEOUT_MS = 12000;

export async function fetchScreenshot(url: string): Promise<string | null> {
  const target = `${ENDPOINT}?url=${encodeURIComponent(url)}&screenshot=true&viewport=1280x900&type=png`;
  try {
    const res = await fetch(target, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength === 0) return null;
    return `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}
