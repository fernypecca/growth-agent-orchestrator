import { CONFIG } from '../config'

export default function ResponseStep({ value, ticket, suggestedTicket, symbol, onBucket, onTicket }) {
  return (
    <div className="field">
      <div className="field-row">
        <p className="field-hint">How fast do you usually reply to a couple?</p>
        <span className="field-value">{value}</span>
      </div>
      <input
        type="range"
        min={0}
        max={CONFIG.RESPONSE_BUCKETS.length - 1}
        step={1}
        value={CONFIG.RESPONSE_BUCKETS.indexOf(value)}
        onChange={(e) => onBucket(CONFIG.RESPONSE_BUCKETS[Number(e.target.value)])}
        aria-label="Typical response time"
      />
      <div className="range-labels">
        <span>{CONFIG.RESPONSE_BUCKETS[0]}</span>
        <span>{CONFIG.RESPONSE_BUCKETS[CONFIG.RESPONSE_BUCKETS.length - 1]}</span>
      </div>

      <label className="ticket-field">
        <span className="field-hint">Average contract value per couple</span>
        <span className="ticket-input-wrap">
          <span className="ticket-symbol">{symbol}</span>
          <input
            type="number"
            min={0}
            step={100}
            value={ticket || ''}
            placeholder={String(suggestedTicket)}
            onChange={(e) => onTicket(e.target.value === '' ? 0 : Number(e.target.value))}
            aria-label="Average contract value"
          />
        </span>
      </label>
      <p className="field-note">Leave blank to use the typical {symbol}{suggestedTicket} for your category.</p>
    </div>
  )
}
