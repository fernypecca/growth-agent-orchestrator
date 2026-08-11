import type { Report } from "@/lib/types";

const DIM_LABELS: Record<string, string> = {
  icp: "ICP",
  valueProp: "Value Prop",
  trust: "Trust",
  conversion: "Conversion",
};

export default function Evidence({ evidence }: { evidence: Report["evidence"] }) {
  return (
    <ul className="evidence">
      {evidence.map((e, i) => (
        <li key={i} className="evidence__item">
          <span className={`mark ${e.ok ? "ok" : "fail"}`}>{e.ok ? "✓" : "✕"}</span>
          <span className="finding">{e.finding}</span>
          <span className="tag">{DIM_LABELS[e.dimension] ?? e.dimension}</span>
        </li>
      ))}
    </ul>
  );
}
