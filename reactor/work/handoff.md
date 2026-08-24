# Reactor — reconciliación con la versión desplegada (19 ago 2026)

## Qué se hizo
Reconciliado Reactor local con `github.com/fernypecca/reactor` (la versión
desplegada iba por delante) e integrada la feature de import de audiencia real
por URL sobre esa base, sin duplicar validación.

## Cómo quedó (base desplegada + feature)
- `src/lib/import-audience.ts` — parsea el JSON de `scripts/scrape-audience.sh`
  reusando `sanitizeProfiles`/`segmentsFromProfiles`/`slugify` (trust boundary
  de audience-schema). Id derivado `import-<slug>` → nunca choca con built-ins,
  re-importar reemplaza.
- `src/components/Composer.tsx` — `ImportBuilder` (botón dashed "+ Import a real
  audience from URL" → textarea JSON + validar + importar), espeja UX de IcpBuilder.
- `src/app/page.tsx` — handler `importAudience` (addAudience + setAudienceId).
- `scripts/scrape-audience.sh` + `scripts/generate-audience.mjs` — portados
  tal cual (Orpheus → Firecrawl fallback → LLM → `work/audience-<slug>.json`).
- `/api/simulate` SIN cambios — ya aceptaba `profiles` inline; las audiencias
  importadas viajan por ese camino.
- Tests: `import-audience.test.ts` (14) + `simulate/route.test.ts` (4, incluye
  el camino de profiles inline).
- README (sección import + `FIRECRAWL_API_KEY`), `.gitignore` (`work/`),
  `AGENTS.md` (regla Orpheus).

## Verificación
- Clon `/tmp/reactor-recon`: `npm test` 176/176, lint, `tsc --noEmit`, `npm run build` OK.
- Carpeta local `reactor/`: suite completa tras el fix P2 → 179/179, lint y tsc OK tras rsync.
- `scripts/scrape-audience.sh --help` funciona.

## Fix P2 (implementado): early-fallback sin key
- `src/lib/llm.ts` → `hasModel()`.
- `simulate.ts`: sin key va directo al fallback por batch (0 llamadas LLM, 0 warn en log). `rewrite.ts` y `generate-variant.ts`: early return al fallback.
- Tests: 3 nuevos (uno por módulo, verifican `completeJSON` no llamado con `hasModel()=false`); mocks actualizados con `hasModel`.
- Runtime verificado: simulate responde NDJSON instantáneo con fallback, log sin ruido de auth.

## Regla (importante)
- **NUNCA** commitear/pushear a `growth-agent-orchestrator` salvo orden explícita del usuario. Esa herramienta no se usará más.
- Repo válido de Reactor: **`fernypecca/reactor`**. El push ya se hizo (commits `95a32ab` + `b070e4d` en `main`, desplegado por Vercel).

## Pendiente / notas
- La etapa LLM de los scripts NO se probó end-to-end (no hay ANTHROPIC_API_KEY
  en el entorno; el .env.local real existe en la carpeta local y no se tocó).
- `CLAUDE.md` y `REVIEW.md` son notas locales untracked, preservadas.
- Nada commiteado ni pusheado. Para desplegar: commitear/sincronizar con el repo
  fernypecca/reactor (Vercel auto-deploy). La carpeta local vive en el repo
  padre growth-agent-orchestrator, no en reactor.

## Próximos pasos
1. (Opcional) `scrape-audience.sh --url <real>` con key para validar el pipeline LLM.
2. Commitear la reconciliación y push a fernypecca/reactor.