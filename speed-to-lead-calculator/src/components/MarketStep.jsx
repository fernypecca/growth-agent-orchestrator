import { MARKETS } from '../data'

export default function MarketStep({ value, onChange }) {
  return (
    <div className="field">
      <p className="field-hint">Where do you work?</p>
      <div className="chip-grid">
        {MARKETS.map((m) => (
          <button
            key={m.code}
            type="button"
            className={`chip ${value === m.code ? 'selected' : ''}`}
            onClick={() => onChange(m.code)}
          >
            <span>{m.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
