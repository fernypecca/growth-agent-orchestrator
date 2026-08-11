const ENDPOINT = "https://api.microlink.io/";
const TIMEOUT_MS = 12000;

export async function fetchScreenshot(url: string): Promise<string | null> {
  const target = `${ENDPOINT}?url=${encodeURIComponent(url)}&screenshot=true&viewport=1280x900`;
  try {
    const res = await fetch(target, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") ?? "";
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength === 0) return null;

    if (contentType.startsWith("image/")) {
      return `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}`;
    }

    const payload = JSON.parse(Buffer.from(bytes).toString("utf8")) as {
      data?: { screenshot?: { url?: string } };
    };
    const shotUrl = payload?.data?.screenshot?.url;
    if (!shotUrl) return null;

    const img = await fetch(shotUrl, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!img.ok) return null;
    const imgType = img.headers.get("content-type") ?? "image/png";
    const imgBytes = await img.arrayBuffer();
    if (imgBytes.byteLength === 0) return null;
    return `data:${imgType};base64,${Buffer.from(imgBytes).toString("base64")}`;
  } catch {
    return null;
  }
}
