"use client";

const STEPS = ["Fetching", "Analyzing", "Scoring", "Screenshot"];

type Props = {
  step: number;
  errored?: boolean;
  label?: string;
};

export default function Pipeline({ step, errored = false, label }: Props) {
  const active = Math.min(Math.max(step, 0), STEPS.length - 1);

  return (
    <div className={`pipeline${errored ? " pipeline--danger" : ""}`} role="status" aria-live="polite">
      <div className="pipeline__live">
        <span className="pipeline__live-dot" aria-hidden="true" />
        <span className="pipeline__live-label">{label || `${STEPS[active]}…`}</span>
      </div>
      <ol className="steps">
        {STEPS.map((name, i) => {
          const state =
            errored && i === active
              ? "error"
              : i < active
                ? "done"
                : i === active
                  ? "active"
                  : "pending";
          return (
            <li key={name} className={`step step--${state}`}>
              <span className="step__icon" aria-hidden="true">
                {state === "done" ? "✓" : state === "error" ? "✕" : state === "active" ? <Spinner /> : ""}
              </span>
              <span className="step__label">{name}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Spinner() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2a10 10 0 0 1 10 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      >
        <animateTransform
          attributeName="transform"
          type="rotate"
          from="0 12 12"
          to="360 12 12"
          dur="0.8s"
          repeatCount="indefinite"
        />
      </path>
    </svg>
  );
}