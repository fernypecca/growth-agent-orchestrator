type Props = {
  score: number;
  verdict: string;
};

export default function ScoreBlock({ score, verdict }: Props) {
  const tone = score < 60 ? "is-low" : score < 80 ? "is-mid" : "is-good";

  return (
    <div className="scorewrap">
      <div className="scorenum">
        {score}
        <small> / 100</small>
      </div>
      <p className="verdict">{verdict}</p>
      <div className={`scorebar ${tone}`}>
        <i style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}
