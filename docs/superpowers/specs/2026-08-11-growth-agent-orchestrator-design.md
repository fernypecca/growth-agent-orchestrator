# Design — Growth Agent Orchestrator (Next.js)

**Date:** 2026-08-11
**Status:** Approved by user (via clarifying Q&A)

## Goal

MVP tipo portfolio para demostrar orquestación de agentes LLM (basado en una
oferta de trabajo): agentes que scrapean ads de competidores, reescriben
battlecards de marca, resumen cobertura de prensa y redactan secuencias outbound
personalizadas. Se valida en local, se sube a GitHub y se deploya en Vercel.

## Decisions locked

- **Stack:** Next.js (App Router) + React + TypeScript + Tailwind. Deploy en Vercel.
- **LLM:** Anthropic Claude vía SDK. Modelo rápido (Haiku) para scraping/summary,
  Sonnet para battlecards/outbound. Capa `lib/llm.ts` abstracta (poder cambiar
  proveedor sin tocar agentes).
- **API key:** solo server-side en env var `ANTHROPIC_API_KEY`. Nunca en el cliente.
- **UI:** simple — form de entrada → resultados finales en secciones. Sin teatro
  de agentes en vivo.
- **Meta ads:** estrategia en 3 capas con fallback (detalle abajo). La demo en
  Vercel lee de caché → nunca se rompe.
- **Google ads:** scraping en vivo (API JSON no documentada del Google Ads
  Transparency Center).
- **Media coverage:** RSS de Google News.

## Meta ads — estrategia en 3 capas (fallback prioritario)

```
1. API oficial de Meta   → si META_AD_LIBRARY_TOKEN está configurado (opcional)
2. Scraper Playwright    → seed script local (scripts/seed-meta.ts) que navega la
                           Ad Library pública y extrae ads reales a un JSON
3. Caché precargada      → data/meta-ads-cache.json, usado por la demo en Vercel
```

- El **seed script** es el backend real del scraping (Playwright → cookies de
  sesión → endpoint async de la Ad Library → JSON estructurado). Se corre en
  local con datos reales de los competidores elegidos.
- La UI muestra la **fuente** de cada ad: `Meta API` / `Scraper` / `Cache`.
- Configurar la App de Meta (token oficial) es opcional y posterior; no bloquea el MVP.

## Arquitectura

```
growth-agent-orchestrator/
├── app/
│   ├── page.tsx                    # form de entrada
│   ├── results/page.tsx            # dashboard de resultados
│   └── api/orchestrate/route.ts    # orquestador (POST)
├── lib/
│   ├── agents/
│   │   ├── adScraper.ts            # Google ATC en vivo + adapter Meta
│   │   ├── mediaSummarizer.ts      # RSS Google News → resúmenes
│   │   ├── battlecardWriter.ts     # ads + posicionamiento → battlecards
│   │   └── outboundDrafter.ts      # battlecard + persona → secuencias
│   ├── llm.ts                      # capa abstracta Claude (Haiku/Sonnet)
│   └── sources/
│       ├── google-ads.ts           # API JSON Google ATC
│       └── meta.ts                 # API oficial + Playwright + caché
├── scripts/seed-meta.ts            # scraper local → data/meta-ads-cache.json
├── data/meta-ads-cache.json        # ads reales de la demo
├── .env.local                      # ANTHROPIC_API_KEY (no committeada)
└── README.md
```

## Los 4 agentes

| Agente | Input | Output |
|---|---|---|
| `adScraper` | Competidores | Ads reales (copy, CTA, fecha, página, fuente) |
| `mediaSummarizer` | Competidores + industria | Resumen de cobertura de prensa con links |
| `battlecardWriter` | Ads scrapeados + posicionamiento de tu marca | Battlecard por competidor |
| `outboundDrafter` | Battlecard + persona objetivo | Secuencia outbound multi-paso copiable |

## Flujo

1. Usuario completa form: competidores (inputs dinámicos), tu marca (nombre,
   positioning, USPs), persona objetivo, industria. Prefilled con ejemplo demo.
2. POST a `/api/orchestrate`.
3. Orquestador corre: scraping (Google vivo + Meta con fallback de capas) y
   media (RSS) en paralelo → battlecards y outbound encadenados a esos datos.
4. Respuesta JSON consolidado → frontend lo renderiza en 4 secciones.

## Manejo de errores

- Cada agente tiene try/catch propio; un fallo no tira el pipeline completo.
- Si Meta falla en todas las capas → sección muestra "fuente no disponible" y sigue.
- Si un competidor no tiene ads → card vacía con aviso, no error fatal.
- La UI muestra estado de carga y errores claros por sección.
- Timeouts por fuente para no colgar el request.

## Seguridad

- `ANTHROPIC_API_KEY` solo en env vars de Vercel / `.env.local` (gitignored).
- `.gitignore` incluye `.env*`, `node_modules`, `.next`, `.DS_Store`.
- No se commitean datos sensibles de clientes; solo ads públicos.

## Verification

- `npm run dev` → pipeline completo en local con datos reales: los 4 agentes
  producen output (ads reales, resúmenes, battlecards, outbound).
- `scripts/seed-meta.ts` puebla caché con ads reales de Meta.
- `npm run build` pasa sin errores.
- Deploy en Vercel → form funciona, resultados se renderizan, fuente de ads visible.

## Non-goals (MVP)

- Sin auth multi-usuario ni registro.
- Sin persistencia en base de datos (corridas no se guardan).
- Sin scheduling/cron de agentes.
- Sin dashboard de historial de runs.
- Sin scraping de LinkedIn Ads / TikTok Ads (queda documentado como extensión).
