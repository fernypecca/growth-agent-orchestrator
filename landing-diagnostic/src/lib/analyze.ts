import type { PageData } from "./fetcher";
import type { HeuristicReport } from "./heuristics";
import { completeJSON } from "./llm";
import type { Dimension, Report } from "./types";

const SYSTEM = `You are a senior B2B CRO analyst. You evaluate landing pages against four dimensions:
1. ICP Clarity — is it obvious who the page is for?
2. Value Prop — does it differentiate from the category?
3. Trust Signals — social proof, logos, testimonials, security.
4. Conversion — CTA above the fold, form friction, mobile readiness.

You receive structured data extracted from the page plus deterministic check results.
Be concrete and specific. Reference only what is actually present in the input. Never invent facts.
Return a JSON object matching this schema:
{
  "verdict": string,                                        // one sentence overall read
  "scores": { "icp": 0-100, "valueProp": 0-100, "trust": 0-100, "conversion": 0-100 },
  "evidence": [{ "dimension": "icp|valueProp|trust|conversion", "finding": string, "ok": boolean }], // 4-8 items
  "fixes": [{ "title": string, "detail": string, "impact": string }],  // 3-5, most impactful first
  "variants": [{ "label": string, "title": string, "description": string }], // exactly 3 modules
  "strengths": [string]                                     // 2-4 things already working
}`;

const DIMENSIONS: Dimension[] = ["icp", "valueProp", "trust", "conversion"];

export function isValidReport(v: unknown): v is Report {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  const s = o.scores as Record<string, unknown> | undefined;
  const inRange = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100;
  const isString = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
  const strArr = (x: unknown): x is string[] => Array.isArray(x) && x.every(isString);

  if (!isString(o.verdict) || !s) return false;
  for (const d of DIMENSIONS) {
    if (!inRange(s[d])) return false;
  }
  if (!Array.isArray(o.evidence) || o.evidence.length < 3) return false;
  for (const e of o.evidence) {
    const ev = e as Record<string, unknown>;
    if (!ev || !isString(ev.finding) || typeof ev.ok !== "boolean" || !DIMENSIONS.includes(ev.dimension as Dimension)) {
      return false;
    }
  }
  if (!Array.isArray(o.fixes) || o.fixes.length < 3 || o.fixes.length > 6) return false;
  for (const f of o.fixes) {
    const fx = f as Record<string, unknown>;
    if (!fx || !isString(fx.title) || !isString(fx.detail) || !isString(fx.impact)) return false;
  }
  if (!Array.isArray(o.variants) || o.variants.length !== 3) return false;
  for (const v2 of o.variants) {
    const va = v2 as Record<string, unknown>;
    if (!va || !isString(va.label) || !isString(va.title) || !isString(va.description)) return false;
  }
  return strArr(o.strengths);
}

function buildPrompt(page: PageData, h: HeuristicReport): string {
  const checks = Object.entries(h.checks)
    .map(([k, c]) => `- ${k}: ${c.ok ? "OK" : "FAIL"} — ${c.note}`)
    .join("\n");
  return `URL: ${page.url}
SPA detected: ${h.spa}
Title: ${h.title || "(none)"}
Meta description: ${h.metaDescription || "(none)"}
H1: ${h.headings.h1.slice(0, 2).join(" | ") || "(none)"}
H2 (first 5): ${h.headings.h2.slice(0, 5).join(" | ") || "(none)"}
Hero copy (first 900 chars): ${h.heroText.slice(0, 900) || "(none)"}
CTA labels detected: ${h.ctaLabels.join(", ") || "(none)"}
Form: ${h.form.present ? `present, ${h.form.fields} fields, consent=${h.form.hasConsent}` : "not present"}
Trust counts: ${h.trust.logos} logos, ${h.trust.testimonials} testimonials, ${h.trust.securityBadges} security, ${h.trust.metrics} metrics

Checks:
${checks}

Produce the report JSON.`;
}

export async function generateReport(page: PageData, h: HeuristicReport): Promise<Report> {
  return completeJSON<Report>(
    { system: SYSTEM, prompt: buildPrompt(page, h), tier: "smart", maxTokens: 1600 },
    isValidReport,
  );
}
