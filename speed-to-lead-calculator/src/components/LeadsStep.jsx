export default function LeadsStep({ value, onChange }) {
  const min = 1
  const max = 200

  return (
    <div className="field">
      <div className="field-row">
        <p className="field-hint">How many couple requests do you get per month?</p>
        <span className="field-value">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Couple requests per month"
      />
      <div className="range-labels">
        <span>{min}</span>
        <span>{max}+</span>
      </div>
    </div>
  )
}
