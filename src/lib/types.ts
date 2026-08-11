export type Ad = {
  source: "meta-api" | "meta-scraper" | "meta-cache" | "google-ctc";
  competitor: string;
  platform: string;
  headline: string;
  body: string[];
  cta: string;
  displayUrl: string;
  spendRange?: string;
  impressionsRange?: string;
  startDate?: string;
  endDate?: string;
};

export type NewsItem = {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  snippet: string;
};

export type CoverageSignal =
  | "pricing"
  | "funding"
  | "product-launch"
  | "layoffs"
  | "decline"
  | "growth"
  | "leadership"
  | "other";

export type CoverageSummary = {
  competitor: string;
  summary: string;
  signal: CoverageSignal;
  items: NewsItem[];
};

export type Battlecard = {
  competitor: string;
  positioning: string;
  strengths: string[];
  weaknesses: string[];
  messagingAngle: string;
  counterNarratives: string[];
  proofPoints: string[];
};

export type OutboundStep = {
  subject?: string;
  purpose: string;
  body: string;
};

export type OutboundSequence = {
  persona: string;
  steps: OutboundStep[];
};

export type OrchestrateInput = {
  brand: { name: string; positioning: string; usps: string[] };
  competitors: string[];
  industry: string;
  persona: {
    role: string;
    companySize: string;
    painPoints: string[];
    channels: string[];
  };
};

export type AdCreative = {
  platform: "Meta" | "Google";
  channel: string;
  hook: string;
  body: string[];
  cta: string;
  angle: string;
};

export type OrchestrateResult = {
  ads: Ad[];
  coverage: CoverageSummary[];
  battlecards: Battlecard[];
  sequences: OutboundSequence;
  adcreative: AdCreative[];
};
