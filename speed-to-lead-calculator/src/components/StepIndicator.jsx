const STEPS = ['Category', 'Market', 'Leads', 'Response']

export default function StepIndicator({ current }) {
  return (
    <ol className="steps" aria-label="Progress">
      {STEPS.map((label, i) => {
        const n = i + 1
        const done = n < current
        const active = n === current
        return (
          <li key={label} className={`step ${active ? 'active' : ''} ${done ? 'done' : ''}`}>
            <span className="step-dot">{done ? '✓' : n}</span>
            <span className="step-label">{label}</span>
          </li>
        )
      })}
    </ol>
  )
}
