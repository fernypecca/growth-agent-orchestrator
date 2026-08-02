import { CATEGORIES } from '../data'

export default function CategoryStep({ value, onChange }) {
  return (
    <div className="field">
      <p className="field-hint">What do you do?</p>
      <div className="chip-grid">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`chip ${value === c.id ? 'selected' : ''}`}
            onClick={() => onChange(c.id)}
          >
            <span className="chip-emoji">{c.emoji}</span>
            <span>{c.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
