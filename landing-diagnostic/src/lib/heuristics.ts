export type TrustCounts = {
  logos: number;
  testimonials: number;
  securityBadges: number;
  metrics: number;
};

export type FormInfo = {
  present: boolean;
  fields: number;
  hasConsent: boolean;
};

export type CheckResult = { ok: boolean; note: string };

export type HeuristicReport = {
  spa: boolean;
  title: string;
  metaDescription: string;
  headings: { h1: string[]; h2: string[]; h3: string[] };
  heroText: string;
  ctaLabels: string[];
  form: FormInfo;
  trust: TrustCounts;
  mobileViewport: boolean;
  ctaAboveFold: boolean;
  checks: Record<string, CheckResult>;
};

const FOLD_CHARS = 2000;

const CTA_RE =
  /\b(sign up|get started|start (your )?free|try (it |for )?free|book a demo|request a demo|talk to (sales|us)|contact (us|sales)|start now|get a demo|free trial|schedule|learn more)\b/i;

const SPA_MARKERS = [
  "__NEXT_DATA__",
  "__NUXT__",
  "data-reactroot",
  "ng-app",
  "ng-version",
  "data-vue",
  "data-astro",
  "svelte",
];

const TRUST_RULES: { key: keyof TrustCounts; re: RegExp }[] = [
  { key: "logos", re: /\b(trusted by|as seen in|customers (including|like)|logos? (from|of))\b/gi },
  { key: "testimonials", re: /\b(testimonial|case study|rated [45](\.\d)?\s*\/\s*5|out of 5 stars|reviews)\b/gi },
  { key: "securityBadges", re: /\b(soc[ -]?2|iso ?27001|gdpr|ssl|256[- ]bit|secure|privacy policy)\b/gi },
  { key: "metrics", re: /\b\d+(?:,\d{3})*(?:\.\d+)?\+?\s*(?:%|\b(?:k|m|customers|users|companies|teams|leads)\b)/gi },
];

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function collectText(html: string, tag: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const text = stripTags(m[1]);
    if (text) out.push(text);
  }
  return out;
}

function extractMeta(html: string, name: string): string {
  const a = new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*content=["']([^"']*)["']`, "i");
  const b = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${name}["']`, "i");
  const m = html.match(a) ?? html.match(b);
  return m ? m[1].trim() : "";
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

export function analyzeHtml(html: string): HeuristicReport {
  const spa = SPA_MARKERS.some((m) => html.includes(m));
  const text = stripTags(html);
  const bodyStart = html.search(/<body[\s>]/i);
  const bodyHtml = bodyStart >= 0 ? html.slice(bodyStart) : html;
  const bodyText = stripTags(bodyHtml);
  const heroText = bodyText.slice(0, 1200);

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : "";
  const metaDescription = extractMeta(html, "description");
  const h1 = collectText(html, "h1");
  const h2 = collectText(html, "h2");
  const h3 = collectText(html, "h3");
  const mobileViewport = /name=["']viewport["']/i.test(html);

  const formPresent = /<form[\s>]/i.test(html);
  const fieldCount = formPresent
    ? (() => {
        const formsHtml = (html.match(/<form[\s\S]*?<\/form>/gi) ?? []).join(" ");
        const visibleInputs = (formsHtml.match(/<input\b(?![^>]*type=["']hidden["'])[^>]*>/gi) ?? []).length;
        const textareas = (formsHtml.match(/<textarea[^>]*>/gi) ?? []).length;
        const selects = (formsHtml.match(/<select[^>]*>/gi) ?? []).length;
        return visibleInputs + textareas + selects;
      })()
    : 0;
  const hasConsent =
    (formPresent && /<input\b[^>]*type=["']checkbox["'][^>]*>/i.test(html)) ||
    /(i agree|consent|subscribe to)/i.test(text);

  const ctaLabels = (bodyHtml.slice(0, FOLD_CHARS).match(/<(?:a|button)[^>]*>([\s\S]*?)<\/(?:a|button)>/gi) ?? [])
    .map(stripTags)
    .filter((t) => t && t.length <= 60 && CTA_RE.test(t));

  const trust: TrustCounts = { logos: 0, testimonials: 0, securityBadges: 0, metrics: 0 };
  for (const rule of TRUST_RULES) {
    trust[rule.key] = (text.match(rule.re) ?? []).length;
  }

  const checks: Record<string, CheckResult> = {
    h1: {
      ok: h1.length > 0,
      note: h1[0] ? `H1: "${truncate(h1[0], 60)}"` : "No H1 found",
    },
    outcomeAboveFold: {
      ok: /\b(?:more|faster|increase|grow|save|reduce|double|in \d+|days?|months?)\b|%/i.test(heroText.slice(0, 600)),
      note: heroText ? "Hero copy extracted" : "No hero copy found",
    },
    ctaAboveFold: {
      ok: ctaLabels.length > 0,
      note: ctaLabels[0] ? `CTA: "${ctaLabels[0]}"` : "No CTA detected above the fold",
    },
    formPresent: {
      ok: formPresent,
      note: formPresent ? `Form found (${fieldCount} fields)` : "No form found",
    },
    formLowFriction: {
      ok: formPresent && fieldCount <= 5,
      note: `${fieldCount} form fields`,
    },
    consent: {
      ok: hasConsent,
      note: hasConsent ? "Consent/privacy element found" : "No consent element found",
    },
    trustElements: {
      ok: trust.logos + trust.testimonials + trust.securityBadges > 0,
      note: `${trust.logos} logo, ${trust.testimonials} testimonial, ${trust.securityBadges} security mentions`,
    },
    mobileViewport: {
      ok: mobileViewport,
      note: mobileViewport ? "Mobile viewport present" : "Missing mobile viewport meta",
    },
  };

  return {
    spa,
    title,
    metaDescription,
    headings: { h1, h2, h3 },
    heroText,
    ctaLabels,
    form: { present: formPresent, fields: fieldCount, hasConsent },
    trust,
    mobileViewport,
    ctaAboveFold: ctaLabels.length > 0,
    checks,
  };
}
