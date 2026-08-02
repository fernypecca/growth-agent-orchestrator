export function formatCurrency(symbol, amount, locale) {
  try {
    return `${symbol}${Math.round(amount).toLocaleString(locale || 'en-GB')}`
  } catch {
    return `${symbol}${Math.round(amount).toLocaleString('en-GB')}`
  }
}

function ConvBar({ label, value, highlight }) {
  return (
    <div className="conv-row">
      <span className="conv-label">{label}</span>
      <div className="conv-track">
        <div
          className={`conv-fill ${highlight ? 'highlight' : ''}`}
          style={{ width: `${Math.min(100, value * 100)}%` }}
        />
      </div>
      <span className="conv-pct">{Math.round(value * 100)}%</span>
    </div>
  )
}

export default function Scorecard({ result, market, onRestart }) {
  const { symbol, locale } = market

  return (
    <section className="scorecard" aria-live="polite">
      <h2 className="scorecard-title">
        You could recover {formatCurrency(symbol, result.lostRevenueMonth, locale)}/month
      </h2>
      <p className="scorecard-sub">
        by replying to couples within the hour — that's{' '}
        <strong>{formatCurrency(symbol, result.lostRevenueYear, locale)} a year</strong>.
      </p>

      <div className="conv-block">
        <ConvBar label="Your response speed" value={result.currentConv} />
        <ConvBar label="Replying within 1h" value={result.fastConv} highlight />
      </div>

      <dl className="metrics">
        <div className="metric">
          <dt>Requests lost per month</dt>
          <dd>{Math.round(result.lostLeads)}</dd>
        </div>
        <div className="metric">
          <dt>Revenue lost per month</dt>
          <dd>{formatCurrency(symbol, result.lostRevenueMonth, locale)}</dd>
        </div>
        <div className="metric">
          <dt>Revenue lost per year</dt>
          <dd>{formatCurrency(symbol, result.lostRevenueYear, locale)}</dd>
        </div>
        <div className="metric">
          <dt>{'Revenue at <1h reply'}</dt>
          <dd>{formatCurrency(symbol, result.fastRevenueMonth, locale)}/mo</dd>
        </div>
      </dl>

      <button type="button" className="btn-ghost" onClick={onRestart}>
        ↺ Start over
      </button>
    </section>
  )
}
