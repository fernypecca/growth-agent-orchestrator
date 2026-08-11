import type { DimensionScores } from "@/lib/types";

const LABELS: [keyof DimensionScores, string][] = [
  ["icp", "ICP"],
  ["valueProp", "Value Prop"],
  ["trust", "Trust"],
  ["conversion", "Conversion"],
];

function tone(v: number): string {
  return v < 60 ? "is-low" : v < 80 ? "is-mid" : "is-good";
}

export default function Dimensions({ scores }: { scores: DimensionScores }) {
  return (
    <div className="dims">
      {LABELS.map(([key, label]) => (
        <div key={key} className={`dim ${tone(scores[key])}`}>
          <div className="name">
            <span>{label}</span>
            <b>{scores[key]}</b>
          </div>
          <div className="line">
            <i style={{ width: `${scores[key]}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
