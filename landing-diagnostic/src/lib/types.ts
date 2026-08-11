export type Dimension = "icp" | "valueProp" | "trust" | "conversion";

export type DimensionScores = Record<Dimension, number>;

export type EvidenceItem = {
  dimension: Dimension;
  finding: string;
  ok: boolean;
};

export type FixItem = {
  title: string;
  detail: string;
  impact: string;
};

export type VariantItem = {
  label: string;
  title: string;
  description: string;
};

export type Report = {
  verdict: string;
  scores: DimensionScores;
  evidence: EvidenceItem[];
  fixes: FixItem[];
  variants: VariantItem[];
  strengths: string[];
};

export type AnalyzeResult = {
  url: string;
  spa: boolean;
  screenshot: string | null;
  report: Report;
};
