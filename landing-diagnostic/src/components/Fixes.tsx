import type { Report } from "@/lib/types";

function badgeTone(impact: string): string {
  if (impact.startsWith("+")) return "pos";
  if (impact.startsWith("-")) return "neg";
  return "warn";
}

export default function Fixes({ fixes }: { fixes: Report["fixes"] }) {
  return (
    <ol className="fixes">
      {fixes.map((f, i) => (
        <li key={i} className="fix">
          <span className="fix__n">{i + 1}</span>
          <div className="fix__body">
            <div className="fix__title">
              <b>{f.title}</b>
              <span className={`badge badge--${badgeTone(f.impact)}`}>{f.impact}</span>
            </div>
            <p className="fix__detail">{f.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
