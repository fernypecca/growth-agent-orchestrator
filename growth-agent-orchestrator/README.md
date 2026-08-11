# Growth Agent Orchestrator

AI agent orchestration MVP for growth marketing: agents that scrape competitor ads,
summarize media coverage, rewrite brand battlecards, and draft personalized outbound
sequences. Built with Next.js + Anthropic Claude. Deploys to Vercel.

## Quick start

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

## Seed real Meta ads (optional, local)

Populates `data/meta-ads-cache.json` with real ads from the Meta Ad Library via
Playwright, using page search so each competitor's OWN ads are captured. The
committed cache keeps the deployed demo working without a Meta token.

```bash
npx playwright install chromium
npm run seed:meta
# optional: SEED_COMPETITORS="HubSpot,Salesforce" npm run seed:meta
# keyword fallback is opt-in: SEED_ALLOW_KEYWORD_FALLBACK=1 npm run seed:meta
```

## How it works

- `/api/orchestrate` streams NDJSON events: `ads` → `coverage` → `battlecards` → `sequences`.
- Meta ads fall back: official API (if `META_AD_LIBRARY_TOKEN`) → Playwright (local,
  if `META_SCRAPE_ENABLED`) → committed cache.
- Google Ads are scraped live from the Google Ads Transparency Center.
- Media coverage comes from Google News RSS.

## Env vars

| Var | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | yes | LLM calls |
| `ANTHROPIC_FAST_MODEL` | no | default `claude-haiku-4-5` |
| `ANTHROPIC_SMART_MODEL` | no | default `claude-sonnet-4-5` |
| `META_AD_LIBRARY_TOKEN` | no | official Meta Ad Library API |
| `GATC_REGION` | no | Google ATC region code (default US) |

## Tests

```bash
npm test
```

## Deploy

Push to GitHub → import in Vercel → add `ANTHROPIC_API_KEY` to project env → deploy.
