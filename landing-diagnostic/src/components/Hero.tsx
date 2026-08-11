"use client";

import { useRef } from "react";

type Props = {
  url?: string;
  onAnalyze: (url: string) => void;
  busy?: boolean;
  statusLabel?: string;
};

export default function Hero({ url, onAnalyze, busy = false, statusLabel }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <section className="hero">
      <span className="hero__badge">Free diagnostic · ~30 seconds</span>
      <h1>What&apos;s holding your landing page back?</h1>
      <p className="hero__sub">
        Paste a URL and get a 0–100 score across ICP clarity, value prop, trust, and conversion —
        with evidence and prioritized fixes.
      </p>
      <form
        className="field"
        onSubmit={(e) => {
          e.preventDefault();
          const value = inputRef.current?.value.trim();
          if (value) onAnalyze(value);
        }}
      >
        <input
          ref={inputRef}
          defaultValue={url ?? ""}
          name="url"
          type="url"
          placeholder="acme.com"
          aria-label="Landing page URL"
          disabled={busy}
        />
        <button type="submit" disabled={busy}>
          {busy ? "Running…" : "Run diagnostic"}
        </button>
      </form>
      {busy ? (
        <p className="hero__status">{statusLabel || "Analyzing your page…"}</p>
      ) : (
        <p className="hero__micro">
          <b>Free</b> · No account · No spam
        </p>
      )}
      <div className="hero__what">
        <div>
          <b>ICP Clarity</b>
          <span>Who is it for?</span>
        </div>
        <div>
          <b>Value Prop</b>
          <span>What makes you different?</span>
        </div>
        <div>
          <b>Trust Signals</b>
          <span>Social proof?</span>
        </div>
        <div>
          <b>Conversion</b>
          <span>CTA &amp; form friction?</span>
        </div>
      </div>
    </section>
  );
}
