# Design — Background Generator (single-file HTML)

**Date:** 2026-08-02
**Status:** Approved by user (via reference + brand colors)

## Goal

Una herramienta interna, autocontenida en un solo `index.html`, que genera
backgrounds SVG para landing pages a partir de la paleta de marca de Bodas.net.
Se publica en Vercel. Uso personal, UI pulida, sin dependencias externas
(no backend, no build).

## Brand palette (default)

| Role        | Hex      |
| ----------- | -------- |
| Primary     | `#F76C6F`|
| BG Soft 1   | `#FFEDEC`|
| BG Soft 2   | `#FFF3ED`|
| Accent      | `#FFC665`|

Persistida en `localStorage` con opción "Restaurar Bodas.net".

## Architecture

- Un solo `index.html`: CSS inline (variables CSS), JS vanilla inline.
- Fuentes: Google Fonts CDN — `Fraunces` (serif, títulos) + `Manrope` (UI). Colores de UI derivados de la paleta.
- Renderizado:
  - **Mesh** → `<canvas>` (blur radial implícito).
  - **Formas / Patrones** → SVG nativo con `<defs>`, `<pattern>`, paths de blob.
- Descarga de mesh: canvas → PNG → embebido en `<svg>` wrapper. Formas/patrones: SVG serializado directo.
- Semilla: PRNG `mulberry32` con hash de string → mismo seed = mismo fondo.
- Estado de UI: `localStorage` (favoritos, colores custom). Estado compartible: hash en la URL.

## Features

### Estilos
- `🎲 Aleatorio` (elige mesh/shapes/patterns con el rng)
- `🌅 Mesh suave` (4 composiciones: solo glow, corner kiss, dual whisper, centered halo)
- `🔵 Formas` (blobs orgánicos + ondas + círculos, z-order controlado)
- `▦ Patrones` (grid, diagonal, confetti)

### Dimensiones (presets Unbounce)
1920×1080 (Hero XL), 1920×800 (Hero), 1920×600 (Banner), 1920×400 (Slim), 768×1024 (Móvil).

### Preview
- Aspect ratio según dimensión activa.
- Meta: `W × H` + semilla (click → copiar).

### Acciones
- `✨ Generar` (nueva semilla)
- `🎲 4 variaciones` (grid de 4 thumbs; click → promueve al preview)
- `⬇ Descargar SVG` (habilitado tras la primera generación)

### Controles
- `🎯 Posición del foco`: Auto + grid 3×3 (recalcula en px según dimensión).
- `🌫 Difuminar bordes a blanco`: toggle + lado (arriba/abajo/ambos) + intensidad (corto/medio/largo). Fade heights: 0.18 / 0.28 / 0.42.

### Colores
- Panel desplegable "Colores personalizados (co-brand)": picker + input hex para Primary, BG Soft 1, BG Soft 2, Accent. Cambio en vivo. Botón "↺ Restaurar Bodas.net".

### Reproducir semilla
- Input + botón "Cargar": regenera el fondo exacto de una semilla.

### Compartir URL
- `🔗 Copiar URL para compartir`: serializa estado al hash (`seed`, `style`, `pos`, `fade`, `int`, `w`, `h`, `p`, `b1`, `b2`, `a`) y lo copia. Al cargar con hash válido, aplica el estado.

### Favoritos (localStorage)
- Guardar con nombre (prompt), listado con cargar/borrar.
- **Nuevo vs reference**: en cada favorito, botón `❤️ Crear variaciones` → genera **6 derivados** a partir del estado del favorito (misma paleta/estilo, seeds nuevas) en grid; click en uno → carga ese estado al preview.

## Files

- `index.html` (todo: markup, CSS, JS)
- `README.md` (corto: cómo usar y deployar)

## Error handling / edge cases

- Input hex inválido → reset al valor activo, sin render.
- Hash URL sin `seed` → ignorado.
- `localStorage` inaccesible → try/catch, arranca vacío.
- Botones share/save/descarga deshabilitados hasta la primera generación.

## Verification

- Apertura local del archivo (doble click) funciona sin servidor.
- Mismo seed → mismo fondo (reproducibilidad).
- Descarga produce `.svg` válido que abre en navegador/Illustrator.
- Flujo favoritos → crear variaciones → cargar variación → descargar, sin errores en consola.

## Non-goals

- No backend, no registro, no analytics.
- No PNG como salida primaria (el SVG embebido cubre el caso).
- No animación, no multi-página.
