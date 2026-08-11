import type { AnalyzeResult } from "@/lib/types";
import ScoreBlock from "./ScoreBlock";
import Dimensions from "./Dimensions";
import Evidence from "./Evidence";
import Fixes from "./Fixes";
import Variants from "./Variants";

type Props = {
  result: AnalyzeResult;
};

function overallScore(scores: AnalyzeResult["report"]["scores"]): number {
  return Math.round((scores.icp + scores.valueProp + scores.trust + scores.conversion) / 4);
}

export default function Report({ result }: Props) {
  const { report } = result;

  return (
    <div className="report">
      {result.spa && (
        <div className="banner" role="status">
          SPA detected — some signals may be missed.
        </div>
      )}

      <div className="dashboard">
        <aside className="rail">
          <section className="card rail__score">
            <ScoreBlock score={overallScore(report.scores)} verdict={report.verdict} />
            <Dimensions scores={report.scores} />
          </section>
        </aside>

        <div className="main">
          <section className="card">
            <p className="sec-head">Screenshot</p>
            {result.screenshot ? (
              <div className="screenshot">
                <img src={result.screenshot} alt={`Preview of ${result.url}`} />
              </div>
            ) : (
              <div className="screenshot screenshot--empty">No screenshot</div>
            )}
          </section>

          <section className="card">
            <p className="sec-head">Evidence</p>
            <Evidence evidence={report.evidence} />
          </section>

          <section className="card">
            <p className="sec-head">Prioritized fixes</p>
            <Fixes fixes={report.fixes} />
          </section>

          <section className="card">
            <p className="sec-head">Suggested variants</p>
            <Variants variants={report.variants} />
          </section>

          <section className="card">
            <p className="sec-head">Already working</p>
            <p className="good">
              {report.strengths.map((s, i) => (
                <span key={i}>
                  {i > 0 && " · "}
                  <b>{s}</b>
                </span>
              ))}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
