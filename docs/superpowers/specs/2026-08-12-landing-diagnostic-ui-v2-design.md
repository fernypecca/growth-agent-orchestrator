# Landing Diagnostic UI V2 — Live Pipeline + Tabs

Fecha: 2026-08-12
Proyecto: `landing-diagnostic`
Estado: aprobado → listo para plan de implementación

## Motivación

El reporte actual es una única columna larga con un label de status plano durante ~30s de espera.
Este spec adopta lo mejor del patrón battle-room (orquestador multi-agente del mismo workspace):
pipeline animado, skeletons de carga y navegación por tabs para eliminar scroll.

**No se toca el backend.** La ruta `POST /api/analyze` ya emite los eventos necesarios:
`status(fetching → analyzing → score → screenshots)`, `done{AnalyzeResult}`, `error{message}`.

## Arquitectura

Cambios solo en el lado cliente. `page.tsx` trackea el índice del paso actual (0-3) según
llegan los eventos `status`; el tracker, los skeletons y el report tabulado son componentes
presentacionales nuevos/refactorizados.

### 1. Pipeline visual animado — nuevo `src/components/Pipeline.tsx`

- Props: `{ step: number; errored?: boolean; label: string }` donde `step` es el índice del
  paso activo (0-3).
- 4 pills horizontales con etiqueta corta:
  - **Fetching** → **Analyzing** → **Scoring** → **Screenshot**
  - `done` (índice < step): check ✓ verde
  - `active` (índice === step): spinner circular + estado "live"
  - `pending` (índice > step): fantasma gris sin contenido
- Indicador "live" pulsante con `label` (el statusLabel del event) por encima del tracker.
- Si `errored` es true y `step >= 0`, el pill activo pasa a ✕ rojo (y el label lo refleja).

### 2. Report tabulado — refactor `src/components/Report.tsx`

- Sticky tab bar bajo el hero (client state `useState<TabId>` local): sin scroll de navegación.
  - **Resumen** (Overview): ScoreBlock + dimensiones + verdict + screenshot. Grid 2 columnas
    en desktop (>=1024px) para screenshot + score.
  - **Evidencia**: lista ✓/✕ + bloque "Lo que ya funciona" (strengths).
  - **Fixes**: lista priorizada (componente Fixes existente).
  - **Variantes**: 3 tarjetas A/B/C (componente Variants existente).
- Mantiene presentacional (no hace fetch). Se conservan: warning SPA, botón "Copy as markdown"
  (con import de `toMarkdown`), header con URL.
- Se elimina el rail lateral actual (con tabs, la navegación vertical sobra); el `Overview`
  acomoda score+screenshot en grid. Se reutiliza el token `--radius-*`, `--accent`, etc.

### 3. Skeletons de carga — nuevo `src/components/ReportSkeleton.tsx`

- Mientras `status === "running"`, reemplaza la zona de reporte vacía con un esqueleto que
  imita el Overview: círculo de score + barras de dimensiones + líneas de evidence.
- Clase `.shimmer` (gradiente animado) en `globals.css`. Sin texto real, `aria-hidden="true"`.

## Cambios de archivos

| Archivo | Cambio |
|---|---|
| `src/components/Pipeline.tsx` | **Nuevo** — tracker de 4 pasos animado |
| `src/components/ReportSkeleton.tsx` | **Nuevo** — skeleton shimmer del Overview |
| `src/app/page.tsx` | Trackea `step` por eventos; renderiza Pipeline + skeleton en `running`; pasa `errorMsg` al estado de error del tracker |
| `src/components/Report.tsx` | Refactor a tabs (Overview/Evidencia/Fixes/Variantes) |
| `src/app/globals.css` | Agrega `.pipeline`, `.steps`, `.step`, `.live`, `.tabs`, `.tab`, `.shimmer` usando tokens existentes |

## Manejo de errores

- Falla de red/HTTP: banner `error` existente con retry se mantiene.
- Falla a mitad de pipeline: `error` event → pill activo ✕ rojo, luego el banner de error
  sustituye la zona de reporte (mantiene el patrón actual de `page.tsx`).
- `screenshot: null`: sigue mostrando el placeholder neutro actual (sin cambio).

## Pruebas

- Componentes presentacionales: sin tests unitarios nuevos (coherente con Task 8/9 del proyecto).
- Verificación: `npm run lint && npm test && npm run build` (32 tests existentes deben seguir
  pasando) + prueba manual en `http://localhost:3001` con una URL real.
- Verificación visual: con el server corriendo, confirmar pipeline animado durante la corrida
  y que las 4 pestañas muestran su contenido con el reporte completo.

## Fuera de alcance (explicitamente NO)

- Cambios al backend/ruta API.
- Cambios a los componentes de contenido (ScoreBlock, Dimensions, Evidence, Fixes, Variants, Hero).
- Nuevos tipos en `types.ts` (el `AnalyzeResult`/`Report` existente es suficiente).
- Dark mode, i18n, comparación multi-URL.