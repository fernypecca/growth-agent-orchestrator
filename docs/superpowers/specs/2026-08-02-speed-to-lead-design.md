# Design — Speed-to-Lead Calculator (React + Vite)

**Date:** 2026-08-02
**Status:** Approved by user (via clarifying Q&A)

## Goal

Un lead magnet para vendors de Bodas.net/Hitched: calculadora que muestra cuánto
dinero pierde un vendor por responder tarde a las solicitudes de parejas. English UI.
Genera MQLs con CTA a Premium + UTM capture. Deploy estático en Vercel.

## Decisions locked

- **Language:** English always (Bodas.net ES/LatAm + Hitched UK → single EN UI).
- **Stack:** React + Vite, static build on Vercel (`npm run build`).
- **Data:** No IA. Matemática pura en cliente. Benchmarks placeholder editables en `CONFIG`.
- **Sensitive data:** ninguna interna se pasa a IA ni se hardcodea fuera de `CONFIG`.

## Brand palette

| Role        | Hex      |
| ----------- | -------- |
| Primary     | `#F76C6F`|
| BG Soft 1   | `#FFEDEC`|
| BG Soft 2   | `#FFF3ED`|
| Accent      | `#FFC665`|

Fonts: Google Fonts CDN — `Fraunces` (títulos) + `Manrope` (UI). Mobile-first 375px.

## Architecture

- `src/config.js` — `CONFIG`: `RESPONSE_BENCHMARKS` (conversion % por bucket), `PREMIUM_CTA` (URL + UTM params), copy strings de resultado. **Solo lugar para datos sensibles/editable.**
- `src/data.js` — `CATEGORIES` (id, label, suggested avg ticket range), `MARKETS` (code, label, currency symbol, default country).
- `src/lib/calc.js` — `calculate({category, market, leadsPerMonth, responseBucket, avgTicket})` → `{ currentConv, fastConv, lostLeads, lostRevenueMonth, lostRevenueYear }`. Función pura y testeable.
- `src/App.jsx` — flujo de 4 pasos + scorecard + CTA.
- Componentes: `StepHeader`, `CategoryStep`, `MarketStep`, `LeadsStep`, `ResponseStep`, `Scorecard`, `CtaPanel`.

## Flow (4 steps)

1. **Category** — grid de chips: Photographer, Music/DJ, Catering, Venue, Planner, Video, Florist. Sugiere ticket medio por categoría.
2. **Market** — UK, Spain, Italy, France, Brazil, Mexico, Portugal, India → define moneda.
3. **Leads/month** — slider + input (5–200).
4. **Response time** — slider con buckets: `<1h, 1–4h, 5–12h, 12–24h, 1–2 days, 3+ days` + **avg. ticket** editable (prefill por categoría).

## Output (scorecard)

- Tu conversión actual estimada vs. conversión respondiendo <1h (bar comparison).
- Solicitudes perdidas/mes.
- **€/month** y **€/year** perdidos (moneda según market).
- Closing copy (de `CONFIG`) con CTA → Premium + UTM.

## Default benchmarks (placeholders, replace with internal data)

`<1h: 55%` · `1–4h: 40%` · `5–12h: 28%` · `12–24h: 18%` · `1–2d: 12%` · `3+d: 6%`

## Files

```
speed-to-lead-calculator/
├── index.html
├── package.json
├── vite.config.js
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   ├── config.js
│   ├── data.js
│   ├── lib/calc.js
│   ├── components/…
│   └── styles.css
└── README.md
```

## Error handling / edge cases

- `leadsPerMonth < 5` → clamp a 5; input numérico valida ≥ 0.
- `avgTicket <= 0` → usa sugerencia de categoría; si es 0 no se bloquea, se usa fallback.
- Paso incompleto → botón "Continue" disabled.
- UTM: `CONFIG.PREMIUM_CTA.baseUrl` + query params definidos en CONFIG.

## Verification

- `npm run build` pasa sin errores.
- Manual en browser: flujo completo 4 pasos → scorecard → CTA. Cambiar market → moneda cambia. Cambiar slider → números recalculan en vivo.
- `calculate()` probado en consola con casos fijos.

## Non-goals

- No backend, no IA, no registro, no analytics server-side.
- No multi-idioma.
- No conexión a datos reales de la empresa (los benchmarks quedan en CONFIG).
