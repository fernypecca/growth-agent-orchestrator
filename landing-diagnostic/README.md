# landing-diagnostic

A server-side landing-page diagnostic. Paste any URL and get a CRO report — a 0–100 score across ICP clarity, value prop, trust, and conversion, plus evidence, prioritized fixes, and A/B variant suggestions. The report streams in live as it's generated.

## Quick start

```bash
npm install
cp .env.example .env   # set ANTHROPIC_API_KEY
npm run dev            # open http://localhost:3000
```

The `.env` file supports:

- `ANTHROPIC_API_KEY` (required) — Anthropic API key, used server-side only.
- `ANTHROPIC_FAST_MODEL` (optional) — fast model for the report pass (defaults to `claude-haiku-4-5`).
- `ANTHROPIC_SMART_MODEL` (optional) — smart model for the score pass (defaults to `claude-sonnet-4-5`).

## How it works

`POST /api/analyze` fetches the target page, runs deterministic heuristics over the HTML (headings, CTAs, forms, trust signals, viewport), then asks Claude for scores and a verdict, and captures a screenshot via Microlink. Results stream back as NDJSON: `status` events for each step, then a `done` event with the full result, or an `error` event with a message. The client reads the stream and updates the UI live.

Screenshots come from an external service and degrade to a placeholder if the capture fails or the site blocks it.

## Scripts

| Command           | Description                       |
| ----------------- | --------------------------------- |
| `npm run dev`     | Start the dev server              |
| `npm run build`   | Production build                  |
| `npm run start`   | Serve the production build        |
| `npm run lint`    | ESLint (Next.js core-web-vitals)  |
| `npm test`        | Run the Vitest test suite         |
| `npm run test:watch` | Run Vitest in watch mode       |
