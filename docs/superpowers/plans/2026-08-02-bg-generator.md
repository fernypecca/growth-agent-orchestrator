# Background Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers-extended-cc:subagent-driven-development (recommended) or superpowers-extended-cc:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single-file `index.html` tool that generates SVG backgrounds for landing pages from the Bodas.net brand palette, with favorites and "create variations from a favorite" — deployable to Vercel with zero dependencies.

**Architecture:** One self-contained HTML file (inline CSS + vanilla JS). Mesh renders to `<canvas>` (radial blur), shapes/patterns render to native SVG. Deterministic rendering via a seeded PRNG (`mulberry32`) so a seed string always reproduces the same background. UI state persists in `localStorage`; shareable state lives in the URL hash. No build step, no backend.

**Tech Stack:** Vanilla HTML/CSS/JS, Google Fonts CDN (`Fraunces` + `Manrope`). No npm, no test framework — verification is manual in the browser via the devtools console.

**Spec:** `docs/superpowers/specs/2026-08-02-bg-generator-design.md`

**File map:**
- `index.html` — the entire tool (markup + CSS + JS), built up across tasks.
- `README.md` — usage + deploy notes (created in final task).

---

### Task 1: Project init + HTML skeleton + full CSS

**Goal:** Git repo initialized, `index.html` created with complete layout markup and full brand CSS (all UI sections visible but non-functional).

**Files:**
- Create: `index.html`
- Create: `.gitignore`

**Acceptance Criteria:**
- [ ] `index.html` renders the full layout: header (eyebrow "Internal tool · Bodas.net", title), style selector (4 tabs), dimension control (5 presets), preview area with placeholder + meta, actions row (Generar / 4 variaciones / Descargar SVG), variations grid (hidden), position control (auto + 3×3), fade toggle + options, colors panel (collapsible, 4 colors + reset), seed loader, toolbar (share/save, disabled), favorites section (empty state).
- [ ] Fonts load (Fraunces + Manrope) via Google Fonts CDN.
- [ ] Page uses brand palette via CSS variables: `--brand-primary: #F76C6F`, `--brand-bg-soft-1: #FFEDEC`, `--brand-bg-soft-2: #FFF3ED`, `--brand-accent: #FFC665`.
- [ ] Responsive at 640px (favorites grid 2-col, smaller buttons).

**Verify:** Open `index.html` in browser. All sections visible, styled, no console errors. Resize window to <640px → layout adapts.

**Steps:**

- [ ] **Step 1: Init git + .gitignore**

```bash
git init
```

Create `.gitignore`:

```
.DS_Store
node_modules/
.env
```

- [ ] **Step 2: Write `index.html` head + full CSS**

The complete `<head>` and `<style>` block (this is the entire styling for the app). Use the brand CSS variables exactly as defined. Key layout classes: `.container`, `.style-selector`, `.preview-wrap`, `.preview`, `.actions`, `.variations`, `.position-control`, `.fade-toggle`, `.colors-panel`, `.seed-loader`, `.toolbar`, `.favorites`. Match the reference tool's visual language: pill-shaped active tabs, `--brand-primary` active states, white cards with `--line` borders, `--shadow-md` on the preview card.

- [ ] **Step 3: Write `index.html` body markup**

Complete HTML structure with all elements and the exact IDs the JS will bind to later:
`#preview`, `#dimsMeta`, `#seedLabel`, `#generateBtn`, `#generate4Btn`, `#downloadSvg`, `#variations`, `#posAuto`, `#posGrid`, `#fadeToggle`, `#fadeOptions`, `#colorsPanel`, `#colorsHeader`, `#resetColorsBtn`, `#seedInput`, `#loadSeedBtn`, `#shareUrlBtn`, `#saveFavBtn`, `#favList`, `#dimOptions`. Style buttons carry `data-style="random|mesh|shapes|patterns"`; dimension buttons carry `data-w`/`data-h`; position buttons carry `data-pos`; fade option buttons carry `data-fade`/`data-intensity`; color inputs carry `data-color-key`/`data-color-text`.

- [ ] **Step 4: Add empty `<script>` stub with `console.log('BG Generator — init')`**

So the file is syntactically valid and confirms script loading.

- [ ] **Step 5: Commit**

```bash
git add .gitignore index.html
git commit -m "feat: skeleton + brand CSS for background generator"
```

---

### Task 2: Core JS utilities (RNG, colors, seeds)

**Goal:** Add the deterministic random engine and color helpers used by every generator.

**Files:**
- Modify: `index.html` (append inside the `<script>` block, after the init log)

**Acceptance Criteria:**
- [ ] `mulberry32`, `makeRng`, `generateSeed`, `hexToRgb`, `rgba`, `mixHex` defined and working.
- [ ] Same seed → same sequence (reproducibility).
- [ ] No console errors.

**Verify:** In browser console run: `makeRng('A7F3K').next()` twice in a row → identical values. `generateSeed()` → 5-char uppercase alphanumeric. `rgba('#F76C6F', 0.5)` → `rgba(247, 108, 111, 0.5)`. `mixHex('#FFFFFF','#FFEDEC',0.5)` → valid `rgb(...)`.

**Steps:**

- [ ] **Step 1: Append the utilities code**

```js
/* ---------- Seeded RNG ---------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = mulberry32(h);
  return {
    next: rand,
    between: (a, b) => a + (b - a) * rand(),
    int: (a, b) => Math.floor(a + (b - a + 1) * rand()),
    pick: (arr) => arr[Math.floor(rand() * arr.length)],
    chance: (p) => rand() < p,
  };
}

function generateSeed() {
  return Math.random().toString(36).slice(2, 7).toUpperCase();
}

/* ---------- Color helpers ---------- */
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixHex(a, b, t) {
  const ca = hexToRgb(a), cb = hexToRgb(b);
  const r = Math.round(ca.r + (cb.r - ca.r) * t);
  const g = Math.round(ca.g + (cb.g - ca.g) * t);
  const bl = Math.round(ca.b + (cb.b - ca.b) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}
```

- [ ] **Step 2: Verify in devtools console** (commands above).
- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: seeded rng + color helpers"
```

---

### Task 3: Mesh renderer (canvas) + edge fade

**Goal:** Implement the 4 mesh compositions on `<canvas>` and the white-edge fade, renderable with a seeded rng.

**Files:**
- Modify: `index.html`

**Acceptance Criteria:**
- [ ] `renderMesh(ctx, rng)` paints one of 4 compositions: `meshSoloGlow`, `meshCornerKiss`, `meshDualWhisper`, `meshCenteredHalo`.
- [ ] `drawBlob(ctx, cx, cy, radius, color, alpha)` paints a soft radial blob.
- [ ] `focalOverride` global (`null` = auto) controls focal position in px; `POSITION_MAP` + `setFocalPosition(key)` implemented.
- [ ] `applyCanvasFade(ctx, mode)` fades to white top/bottom/both using `FADE_HEIGHTS` (`short:0.18, medium:0.28, long:0.42`).
- [ ] Compositions reference mutable `BRAND` colors and mutable `W`/`H`.

**Verify:** Temporary test harness (in console): create a 1920×1080 canvas, call `renderMesh(ctx, makeRng('TEST'))`, append to body → visible mesh. Call `applyCanvasFade(ctx,'bottom')` → bottom edge fades to white. Run twice with same seed → identical.

**Steps:**

- [ ] **Step 1: Append constants and mesh code**

```js
const DEFAULT_BRAND = {
  primary: '#F76C6F',
  bgSoft1: '#FFEDEC',
  bgSoft2: '#FFF3ED',
  accent:  '#FFC665',
};
const BRAND = { ...DEFAULT_BRAND };
let W = 1920;
let H = 1080;
let fadeIntensity = 'medium';
const FADE_HEIGHTS = { short: 0.18, medium: 0.28, long: 0.42 };

const POSITION_MAP = {
  tl: { x: 0.22, y: 0.25 },
  t:  { x: 0.50, y: 0.18 },
  tr: { x: 0.78, y: 0.25 },
  l:  { x: 0.18, y: 0.50 },
  c:  { x: 0.50, y: 0.50 },
  r:  { x: 0.82, y: 0.50 },
  bl: { x: 0.22, y: 0.75 },
  b:  { x: 0.50, y: 0.82 },
  br: { x: 0.78, y: 0.75 },
};
let focalOverride = null;

function setFocalPosition(key) {
  if (!key || key === 'auto') { focalOverride = null; return; }
  const p = POSITION_MAP[key];
  focalOverride = p ? { x: p.x * W, y: p.y * H } : null;
}

function drawBlob(ctx, cx, cy, radius, color, alpha) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.6, rgba(color, alpha * 0.4));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function meshSoloGlow(ctx, rng) {
  const baseTint = rng.between(0, 0.25);
  const base = mixHex('#FFFFFF', BRAND.bgSoft2, baseTint);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  const focalColor = rng.pick([BRAND.primary, BRAND.accent, BRAND.bgSoft1]);
  const cx = focalOverride ? focalOverride.x : rng.between(W * 0.2, W * 0.8);
  const cy = focalOverride ? focalOverride.y : rng.between(-H * 0.2, H * 0.6);
  drawBlob(ctx, cx, cy, W * 0.7, focalColor, rng.between(0.18, 0.32));
  if (rng.chance(0.6)) {
    const second = focalColor === BRAND.primary ? BRAND.accent : BRAND.primary;
    const sx = focalOverride ? (W - focalOverride.x) : rng.between(0, W);
    const sy = focalOverride ? (H - focalOverride.y) : rng.between(H * 0.4, H * 1.2);
    drawBlob(ctx, sx, sy, W * 0.55, second, rng.between(0.06, 0.12));
  }
}

function meshCornerKiss(ctx, rng) {
  const base = rng.chance(0.5) ? BRAND.bgSoft1 : BRAND.bgSoft2;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  const corners = [
    { x: -W * 0.1, y: -H * 0.1 },
    { x: W * 1.1,  y: -H * 0.1 },
    { x: -W * 0.1, y: H * 1.1  },
    { x: W * 1.1,  y: H * 1.1  },
  ];
  const c = focalOverride ? focalOverride : rng.pick(corners);
  const color = rng.chance(0.55) ? BRAND.primary : BRAND.accent;
  drawBlob(ctx, c.x, c.y, W * 0.85, color, rng.between(0.22, 0.38));
  const opposite = { x: W - c.x, y: H - c.y };
  drawBlob(ctx, opposite.x, opposite.y, W * 0.6, '#FFFFFF', rng.between(0.3, 0.5));
}

function meshDualWhisper(ctx, rng) {
  const dir = rng.chance(0.5);
  const grad = ctx.createLinearGradient(dir ? 0 : W, 0, dir ? W : 0, H);
  grad.addColorStop(0, mixHex('#FFFFFF', BRAND.bgSoft2, 0.5));
  grad.addColorStop(1, mixHex('#FFFFFF', BRAND.bgSoft1, 0.5));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  const primary = focalOverride
    ? focalOverride
    : { x: rng.chance(0.5) ? W * 0.15 : W * 0.85, y: H * rng.between(0.2, 0.5) };
  drawBlob(ctx, primary.x, primary.y, W * 0.55, BRAND.primary, rng.between(0.12, 0.22));
  const secondary = { x: W - primary.x, y: H - primary.y };
  drawBlob(ctx, secondary.x, secondary.y, W * 0.55, BRAND.accent, rng.between(0.10, 0.18));
}

function meshCenteredHalo(ctx, rng) {
  const base = mixHex('#FFFFFF', rng.chance(0.5) ? BRAND.bgSoft1 : BRAND.bgSoft2, 0.4);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  const cx = focalOverride ? focalOverride.x : W * rng.between(0.4, 0.6);
  const cy = focalOverride ? focalOverride.y : H * rng.between(0.2, 0.5);
  const haloColor = rng.chance(0.65) ? BRAND.primary : BRAND.accent;
  drawBlob(ctx, cx, cy, W * 0.75, haloColor, rng.between(0.14, 0.24));
  const v = ctx.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, rgba('#FFFFFF', 0.25));
  v.addColorStop(1, rgba(BRAND.bgSoft1, 0.15));
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

const MESH_COMPOSITIONS = [meshSoloGlow, meshCornerKiss, meshDualWhisper, meshCenteredHalo];

function renderMesh(ctx, rng) {
  rng.pick(MESH_COMPOSITIONS)(ctx, rng);
}

function applyCanvasFade(ctx, mode) {
  if (mode === 'none') return;
  ctx.save();
  const fadeHeight = H * (FADE_HEIGHTS[fadeIntensity] || 0.28);
  if (mode === 'bottom' || mode === 'both') {
    const g = ctx.createLinearGradient(0, H - fadeHeight, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, H - fadeHeight, W, fadeHeight);
  }
  if (mode === 'top' || mode === 'both') {
    const g = ctx.createLinearGradient(0, 0, 0, fadeHeight);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, fadeHeight);
  }
  ctx.restore();
}
```

- [ ] **Step 2: Verify with the temporary console harness** (append canvas to `document.body`).
- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: mesh canvas renderer + edge fade"
```

---

### Task 4: Shapes renderer (native SVG)

**Goal:** Implement organic-blob, wave, and circle compositions as native SVG via the `renderShapes(rng)` function.

**Files:**
- Modify: `index.html`

**Acceptance Criteria:**
- [ ] `svgEl(name, attrs)` helper creates namespaced SVG elements.
- [ ] `blobPath(cx, cy, radius, rng, points, irregularity)` returns a smooth cubic-Bezier closed blob path.
- [ ] `wavePath(yBase, amplitude, frequency, rng)` returns a wave path filling to the bottom.
- [ ] `renderShapes(rng)` returns an `<svg>` with: base gradient (bgSoft1↔bgSoft2), 1-2 waves, 1-2 focal blobs (primary/accent, honors `focalOverride`), 3-5 soft blobs (bgSoft colors), 2-4 accent dots, z-order waves → soft blobs → focal blobs → dots.
- [ ] `applySvgFade(svg, mode)` adds fade-to-white gradient rects top/bottom to an SVG.

**Verify:** Console harness: `document.body.appendChild(renderShapes(makeRng('TEST')))` → SVG renders blobs/shapes. Same seed twice → identical markup. Set `setFocalPosition('c')` → first focal blob near center.

**Steps:**

- [ ] **Step 1: Append SVG helpers + shapes code**

```js
const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(name, attrs = {}) {
  const el = document.createElementNS(SVG_NS, name);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

function blobPath(cx, cy, radius, rng, points = 8, irregularity = 0.3) {
  const angleStep = (Math.PI * 2) / points;
  const pts = [];
  for (let i = 0; i < points; i++) {
    const angle = i * angleStep;
    const r = radius * (1 + rng.between(-irregularity, irregularity));
    pts.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r });
  }
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < points; i++) {
    const p0 = pts[(i - 1 + points) % points];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % points];
    const p3 = pts[(i + 2) % points];
    const smoothing = 0.2;
    const c1x = p1.x + (p2.x - p0.x) * smoothing;
    const c1y = p1.y + (p2.y - p0.y) * smoothing;
    const c2x = p2.x - (p3.x - p1.x) * smoothing;
    const c2y = p2.y - (p3.y - p1.y) * smoothing;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d + ' Z';
}

function wavePath(yBase, amplitude, frequency, rng) {
  const step = W / frequency;
  let d = `M 0 ${yBase.toFixed(1)}`;
  for (let x = 0; x <= W; x += step) {
    const yOffset = Math.sin((x / W) * frequency * Math.PI * 2 + rng.between(0, Math.PI * 2)) * amplitude;
    d += ` L ${x.toFixed(1)} ${(yBase + yOffset).toFixed(1)}`;
  }
  d += ` L ${W} ${H} L 0 ${H} Z`;
  return d;
}

function renderShapes(rng) {
  const svg = svgEl('svg', {
    xmlns: SVG_NS,
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    preserveAspectRatio: 'xMidYMid slice',
  });
  const defs = svgEl('defs');
  const gradId = 'bg-grad';
  const grad = svgEl('linearGradient', {
    id: gradId, x1: '0%', y1: '0%',
    x2: rng.chance(0.5) ? '100%' : '0%', y2: '100%',
  });
  grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': BRAND.bgSoft2 }));
  grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': BRAND.bgSoft1 }));
  defs.appendChild(grad);
  svg.appendChild(defs);
  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${gradId})` }));

  const elements = [];
  const waveCount = rng.int(1, 2);
  for (let i = 0; i < waveCount; i++) {
    elements.push({
      type: 'wave',
      color: rng.pick([BRAND.primary, BRAND.accent, BRAND.bgSoft1]),
      alpha: rng.between(0.15, 0.3),
      yBase: rng.between(H * 0.4, H * 0.85),
      amplitude: rng.between(40, 100),
      frequency: rng.int(2, 4),
    });
  }
  const focalCount = rng.int(1, 2);
  for (let i = 0; i < focalCount; i++) {
    const useOverride = (i === 0 && focalOverride);
    elements.push({
      type: 'blob',
      color: rng.chance(0.55) ? BRAND.primary : BRAND.accent,
      alpha: rng.between(0.35, 0.6),
      cx: useOverride ? focalOverride.x : rng.between(W * 0.15, W * 0.85),
      cy: useOverride ? focalOverride.y : rng.between(H * 0.15, H * 0.85),
      radius: rng.between(W * 0.18, W * 0.3),
      points: rng.int(6, 9),
      irregularity: rng.between(0.2, 0.35),
    });
  }
  const softBlobs = rng.int(3, 5);
  for (let i = 0; i < softBlobs; i++) {
    elements.push({
      type: 'blob',
      color: rng.chance(0.5) ? BRAND.bgSoft1 : BRAND.bgSoft2,
      alpha: rng.between(0.5, 0.85),
      cx: rng.between(-W * 0.1, W * 1.1),
      cy: rng.between(-H * 0.1, H * 1.1),
      radius: rng.between(W * 0.15, W * 0.35),
      points: rng.int(7, 10),
      irregularity: rng.between(0.15, 0.3),
    });
  }
  const dotCount = rng.int(2, 4);
  for (let i = 0; i < dotCount; i++) {
    elements.push({
      type: 'circle',
      color: rng.chance(0.6) ? BRAND.primary : BRAND.accent,
      alpha: rng.between(0.7, 1),
      cx: rng.between(W * 0.05, W * 0.95),
      cy: rng.between(H * 0.05, H * 0.95),
      radius: rng.between(6, 22),
    });
  }

  const isFocal = (e) => e.type === 'blob' && (e.color === BRAND.primary || e.color === BRAND.accent);
  const sortedElements = [
    ...elements.filter(e => e.type === 'wave'),
    ...elements.filter(e => e.type === 'blob' && !isFocal(e)),
    ...elements.filter(e => isFocal(e)),
    ...elements.filter(e => e.type === 'circle'),
  ];

  sortedElements.forEach(e => {
    if (e.type === 'blob') {
      const d = blobPath(e.cx, e.cy, e.radius, rng, e.points, e.irregularity);
      svg.appendChild(svgEl('path', { d, fill: e.color, opacity: e.alpha }));
    } else if (e.type === 'wave') {
      const d = wavePath(e.yBase, e.amplitude, e.frequency, rng);
      svg.appendChild(svgEl('path', { d, fill: e.color, opacity: e.alpha }));
    } else if (e.type === 'circle') {
      svg.appendChild(svgEl('circle', {
        cx: e.cx, cy: e.cy, r: e.radius, fill: e.color, opacity: e.alpha,
      }));
    }
  });

  return svg;
}

function applySvgFade(svg, mode) {
  if (mode === 'none') return;
  const defs = svg.querySelector('defs') || svg.insertBefore(svgEl('defs'), svg.firstChild);
  const fadePct = FADE_HEIGHTS[fadeIntensity] || 0.28;
  const fadeH = H * fadePct;
  if (mode === 'bottom' || mode === 'both') {
    const id = 'fade-bottom';
    const grad = svgEl('linearGradient', { id, x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0' }));
    grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#FFFFFF', 'stop-opacity': '1' }));
    defs.appendChild(grad);
    svg.appendChild(svgEl('rect', { x: 0, y: H - fadeH, width: W, height: fadeH, fill: `url(#${id})` }));
  }
  if (mode === 'top' || mode === 'both') {
    const id = 'fade-top';
    const grad = svgEl('linearGradient', { id, x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '1' }));
    grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#FFFFFF', 'stop-opacity': '0' }));
    defs.appendChild(grad);
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: fadeH, fill: `url(#${id})` }));
  }
}
```

- [ ] **Step 2: Verify with console harness** (above).
- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: shapes svg renderer"
```

---

### Task 5: Patterns renderer (native SVG)

**Goal:** Implement the 3 pattern variants (grid, diagonal, confetti) over a soft base, via `renderPatterns(rng)`.

**Files:**
- Modify: `index.html`

**Acceptance Criteria:**
- [ ] `patternGrid(svg, rng)`, `patternDiagonal(svg, rng)`, `patternConfetti(svg, rng)` defined; `renderPatterns(rng)` picks one and paints over a base (gradient or solid bgSoft).
- [ ] Grid/diagonal use `<pattern>` with `userSpaceOnUse`; confetti uses scattered small circles (70% primary / 30% accent, alpha 0.22-0.4).
- [ ] `PATTERN_VARIANTS` array lists all three.

**Verify:** Console: `document.body.appendChild(renderPatterns(makeRng('TEST')))` → visible pattern. Same seed → identical. Run several seeds → grid/diagonal/confetti all appear over time.

**Steps:**

- [ ] **Step 1: Append patterns code**

```js
function patternGrid(svg, rng) {
  const cellSize = rng.int(80, 140);
  const strokeColor = rng.chance(0.5) ? BRAND.primary : BRAND.accent;
  const strokeAlpha = rng.between(0.12, 0.22);
  const strokeWidth = rng.between(1, 1.5);
  const patternId = 'p-grid';
  const pattern = svgEl('pattern', {
    id: patternId, x: 0, y: 0, width: cellSize, height: cellSize,
    patternUnits: 'userSpaceOnUse',
  });
  pattern.appendChild(svgEl('path', {
    d: `M ${cellSize} 0 L 0 0 L 0 ${cellSize}`,
    fill: 'none', stroke: strokeColor, 'stroke-width': strokeWidth, opacity: strokeAlpha,
  }));
  svg.querySelector('defs').appendChild(pattern);
  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${patternId})` }));
}

function patternDiagonal(svg, rng) {
  const spacing = rng.int(28, 48);
  const strokeColor = rng.chance(0.55) ? BRAND.primary : BRAND.accent;
  const strokeAlpha = rng.between(0.10, 0.18);
  const strokeWidth = rng.between(1, 1.5);
  const patternId = 'p-diag';
  const pattern = svgEl('pattern', {
    id: patternId, x: 0, y: 0, width: spacing, height: spacing,
    patternUnits: 'userSpaceOnUse',
    patternTransform: rng.chance(0.5) ? 'rotate(45)' : 'rotate(-45)',
  });
  pattern.appendChild(svgEl('line', {
    x1: 0, y1: 0, x2: 0, y2: spacing,
    stroke: strokeColor, 'stroke-width': strokeWidth, opacity: strokeAlpha,
  }));
  svg.querySelector('defs').appendChild(pattern);
  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${patternId})` }));
}

function patternConfetti(svg, rng) {
  const count = rng.int(35, 55);
  const sizeBias = rng.between(0, 1);
  for (let i = 0; i < count; i++) {
    const color = rng.chance(0.7) ? BRAND.primary : BRAND.accent;
    const r = rng.between(2, 4 + sizeBias * 2);
    svg.appendChild(svgEl('circle', {
      cx: rng.between(0, W), cy: rng.between(0, H), r,
      fill: color, opacity: rng.between(0.22, 0.4),
    }));
  }
}

const PATTERN_VARIANTS = [patternGrid, patternDiagonal, patternConfetti];

function renderPatterns(rng) {
  const svg = svgEl('svg', {
    xmlns: SVG_NS, viewBox: `0 0 ${W} ${H}`, width: W, height: H,
    preserveAspectRatio: 'xMidYMid slice',
  });
  svg.appendChild(svgEl('defs'));
  const useGradient = rng.chance(0.5);
  if (useGradient) {
    const gradId = 'pat-bg-grad';
    const grad = svgEl('linearGradient', {
      id: gradId, x1: '0%', y1: '0%',
      x2: rng.chance(0.5) ? '100%' : '0%', y2: '100%',
    });
    grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': BRAND.bgSoft2 }));
    grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': BRAND.bgSoft1 }));
    svg.querySelector('defs').appendChild(grad);
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${gradId})` }));
  } else {
    const base = rng.chance(0.5) ? BRAND.bgSoft1 : BRAND.bgSoft2;
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: base }));
  }
  rng.pick(PATTERN_VARIANTS)(svg, rng);
  return svg;
}
```

- [ ] **Step 2: Verify with console harness** (above).
- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: patterns svg renderer"
```

---

### Task 6: Render router + style tabs + dimensions + variations + download

**Goal:** Wire the app: `render(style, seed)` and `renderInto(container, style, seed)` routers, style tabs, dimension presets, Generar / 4 variaciones / Descargar SVG, seed label click-to-copy, and download enabled state.

**Files:**
- Modify: `index.html`

**Acceptance Criteria:**
- [ ] `render(style, seed)` clears `#preview`, sets aspect-ratio from W/H, updates `#dimsMeta`, routes `random|mesh|shapes|patterns`, applies fade, updates `#seedLabel`, returns actual style.
- [ ] `renderInto(container, style, seed)` renders a thumbnail (same logic) into an arbitrary container.
- [ ] Style tabs switch `currentStyle` and re-render with existing seed; active tab styling.
- [ ] Dimension buttons update W/H (recalculating focal if fixed) and re-render; active styling.
- [ ] `generateBtn` → new seed + render + `enableDownloads()`.
- [ ] `generate4Btn` → 4 thumbs grid; click promotes that seed to the main preview (scroll to it) and hides grid.
- [ ] `downloadSvg` → serializes native SVG; for canvas wraps PNG in an `<svg><image>`; filename `bodasnet-bg-{style}-{W}x{H}-{seed}.svg`; `triggerDownload` helper.
- [ ] `#seedLabel` click copies seed to clipboard with "¡Copiado!" feedback.
- [ ] Download/share/save buttons start disabled; `enableDownloads()` enables all three.

**Verify:** Manual: click Generar → preview renders, seed shows, download/share/save enabled. Switch tabs → re-renders with same seed. Change dimension → aspect ratio + meta update. 4 variaciones → grid appears, click one → promoted. Descargar SVG → valid `.svg` opens in browser. Copy seed chip → clipboard.

**Steps:**

- [ ] **Step 1: Append router + downloads + UI wiring**

```js
function render(style, seed) {
  const preview = document.getElementById('preview');
  preview.innerHTML = '';
  preview.style.aspectRatio = `${W} / ${H}`;
  const dimsMeta = document.getElementById('dimsMeta');
  if (dimsMeta) dimsMeta.textContent = `${W} × ${H}`;
  const rng = makeRng(seed);
  let actualStyle = style;
  if (style === 'random') actualStyle = rng.pick(['mesh', 'shapes', 'patterns']);
  const fade = getFadeMode();
  if (actualStyle === 'mesh') {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    renderMesh(ctx, rng);
    applyCanvasFade(ctx, fade);
    preview.appendChild(canvas);
  } else if (actualStyle === 'shapes') {
    const svg = renderShapes(rng);
    applySvgFade(svg, fade);
    preview.appendChild(svg);
  } else if (actualStyle === 'patterns') {
    const svg = renderPatterns(rng);
    applySvgFade(svg, fade);
    preview.appendChild(svg);
  }
  document.getElementById('seedLabel').textContent = seed;
  return actualStyle;
}

function renderInto(container, style, seed) {
  container.innerHTML = '';
  const rng = makeRng(seed);
  let actualStyle = style;
  if (style === 'random') actualStyle = rng.pick(['mesh', 'shapes', 'patterns']);
  const fade = getFadeMode();
  if (actualStyle === 'mesh') {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    renderMesh(ctx, rng);
    applyCanvasFade(ctx, fade);
    container.appendChild(canvas);
  } else if (actualStyle === 'shapes') {
    const svg = renderShapes(rng);
    applySvgFade(svg, fade);
    container.appendChild(svg);
  } else if (actualStyle === 'patterns') {
    const svg = renderPatterns(rng);
    applySvgFade(svg, fade);
    container.appendChild(svg);
  }
  return actualStyle;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildFilename(ext) {
  const style = lastRenderedStyle || 'bg';
  const seed = currentSeed || 'noseed';
  return `bodasnet-bg-${style}-${W}x${H}-${seed}.${ext}`;
}

function downloadSVG() {
  const preview = document.getElementById('preview');
  const canvas = preview.querySelector('canvas');
  const svg = preview.querySelector('svg');
  if (svg) {
    const svgString = new XMLSerializer().serializeToString(svg);
    const blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + svgString], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, buildFilename('svg'));
    return;
  }
  if (canvas) {
    const dataURL = canvas.toDataURL('image/png');
    const wrapper =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
      `<image href="${dataURL}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/></svg>`;
    const blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + wrapper], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, buildFilename('svg'));
  }
}
```

```js
/* ---------- UI wiring ---------- */
let currentStyle = 'random';
let currentSeed = null;
let lastRenderedStyle = null;

const styleButtons = document.querySelectorAll('.style-btn');
const svgBtn = document.getElementById('downloadSvg');
const shareBtn = document.getElementById('shareUrlBtn');
const saveFavBtn = document.getElementById('saveFavBtn');

function enableDownloads() {
  svgBtn.disabled = false;
  shareBtn.disabled = false;
  saveFavBtn.disabled = false;
}

function rerenderCurrent() {
  if (!currentSeed) return;
  lastRenderedStyle = render(currentStyle, currentSeed);
}

styleButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    styleButtons.forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-selected', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    currentStyle = btn.dataset.style;
    rerenderCurrent();
  });
});

document.getElementById('generateBtn').addEventListener('click', () => {
  currentSeed = generateSeed();
  lastRenderedStyle = render(currentStyle, currentSeed);
  enableDownloads();
});

svgBtn.addEventListener('click', downloadSVG);

const dimOptions = document.getElementById('dimOptions');
dimOptions.querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', () => {
    dimOptions.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    W = parseInt(btn.dataset.w, 10);
    H = parseInt(btn.dataset.h, 10);
    const activePos = posGrid.querySelector('button.active');
    if (activePos) setFocalPosition(activePos.dataset.pos);
    rerenderCurrent();
  });
});

const variationsEl = document.getElementById('variations');

function renderFourVariations() {
  variationsEl.innerHTML = '';
  variationsEl.classList.add('visible');
  for (let i = 0; i < 4; i++) {
    const seed = generateSeed();
    const v = document.createElement('div');
    v.className = 'variation';
    v.setAttribute('role', 'button');
    v.setAttribute('aria-label', `Seleccionar variación ${seed}`);
    renderInto(v, currentStyle, seed);
    const seedLabel = document.createElement('span');
    seedLabel.className = 'v-seed';
    seedLabel.textContent = seed;
    v.appendChild(seedLabel);
    v.addEventListener('click', () => {
      currentSeed = seed;
      lastRenderedStyle = render(currentStyle, seed);
      enableDownloads();
      variationsEl.classList.remove('visible');
      document.getElementById('preview').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    variationsEl.appendChild(v);
  }
}

document.getElementById('generate4Btn').addEventListener('click', renderFourVariations);
```

- [ ] **Step 2: Verify manually** (full list above).
- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: render router, tabs, dimensions, variations, download"
```

---

### Task 7: Position, fade, seed loader, share URL

**Goal:** Wire position grid, fade toggle/options, seed loader, and URL hash share/apply.

**Files:**
- Modify: `index.html`

**Acceptance Criteria:**
- [ ] Position: `#posAuto` + 9 `#posGrid` buttons call `setFocalPosition` and re-render; active styling.
- [ ] Fade: `#fadeToggle` checkbox + `data-fade` (top/bottom/both) + `data-intensity` (short/medium/long) buttons; `getFadeMode()` returns `'none'` when unchecked; picking a side/intensity auto-checks the toggle.
- [ ] Seed loader: `#seedInput` + `#loadSeedBtn` (and Enter key) sanitize input (uppercase, alphanumeric), render, enable downloads, hide variations.
- [ ] Share: `getCurrentState()`, `stateToHash()`, `hashToState()`, `updateShareUrl()`, `applyState(state)` all implemented; share button copies URL; on init, a valid hash with `seed` applies the state.

**Verify:** Manual: pick position corner → focal moves; toggle fade off → no fade; paste a known seed → same background as before; click share → URL has `#seed=...&style=...`; paste that URL → state restored. Hash round-trips brand overrides (`p/b1/b2/a`).

**Steps:**

- [ ] **Step 1: Append position + fade wiring**

```js
const posAutoBtn = document.getElementById('posAuto');
const posGrid = document.getElementById('posGrid');

posAutoBtn.addEventListener('click', () => {
  posAutoBtn.classList.add('active');
  posGrid.querySelectorAll('button').forEach(b => b.classList.remove('active'));
  setFocalPosition('auto');
  rerenderCurrent();
});

posGrid.querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', () => {
    posGrid.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    posAutoBtn.classList.remove('active');
    setFocalPosition(btn.dataset.pos);
    rerenderCurrent();
  });
});

const fadeToggle = document.getElementById('fadeToggle');
const fadeOptions = document.getElementById('fadeOptions');
let fadeSide = 'bottom';

function getFadeMode() {
  return fadeToggle.checked ? fadeSide : 'none';
}

fadeToggle.addEventListener('change', rerenderCurrent);

fadeOptions.querySelectorAll('button[data-fade]').forEach(b => {
  b.addEventListener('click', (e) => {
    e.preventDefault();
    fadeOptions.querySelectorAll('button[data-fade]').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    fadeSide = b.dataset.fade;
    if (!fadeToggle.checked) fadeToggle.checked = true;
    rerenderCurrent();
  });
});

fadeOptions.querySelectorAll('button[data-intensity]').forEach(b => {
  b.addEventListener('click', (e) => {
    e.preventDefault();
    fadeOptions.querySelectorAll('button[data-intensity]').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    fadeIntensity = b.dataset.intensity;
    if (!fadeToggle.checked) fadeToggle.checked = true;
    rerenderCurrent();
  });
});
```

- [ ] **Step 2: Append seed loader**

```js
const seedInput = document.getElementById('seedInput');
const loadSeedBtn = document.getElementById('loadSeedBtn');

function loadSeed() {
  const raw = seedInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!raw) { seedInput.focus(); return; }
  currentSeed = raw;
  lastRenderedStyle = render(currentStyle, currentSeed);
  enableDownloads();
  variationsEl.classList.remove('visible');
}

loadSeedBtn.addEventListener('click', loadSeed);
seedInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadSeed();
});

const seedLabelEl = document.getElementById('seedLabel');
seedLabelEl.style.cursor = 'pointer';
seedLabelEl.title = 'Click para copiar';
seedLabelEl.addEventListener('click', () => {
  if (!currentSeed) return;
  navigator.clipboard.writeText(currentSeed).then(() => {
    const original = seedLabelEl.textContent;
    seedLabelEl.textContent = '¡Copiado!';
    setTimeout(() => { seedLabelEl.textContent = original; }, 1200);
  });
});
```

- [ ] **Step 3: Append share URL state**

```js
function getCurrentPosKey() {
  const active = posGrid.querySelector('button.active');
  return active ? active.dataset.pos : 'auto';
}

function brandIsCustom() {
  return Object.keys(DEFAULT_BRAND).some(k => BRAND[k] !== DEFAULT_BRAND[k]);
}

function getCurrentState() {
  return {
    seed: currentSeed,
    style: currentStyle,
    pos: getCurrentPosKey(),
    fade: fadeToggle.checked ? fadeSide : 'none',
    intensity: fadeIntensity,
    w: W,
    h: H,
    brand: brandIsCustom() ? { ...BRAND } : null,
  };
}

function stateToHash(s) {
  const parts = [];
  if (s.seed)  parts.push(`seed=${s.seed}`);
  if (s.style) parts.push(`style=${s.style}`);
  if (s.pos && s.pos !== 'auto') parts.push(`pos=${s.pos}`);
  if (s.fade && s.fade !== 'bottom') parts.push(`fade=${s.fade}`);
  if (s.intensity && s.intensity !== 'medium') parts.push(`int=${s.intensity}`);
  if (s.w && s.w !== 1920) parts.push(`w=${s.w}`);
  if (s.h && s.h !== 1080) parts.push(`h=${s.h}`);
  if (s.brand) {
    parts.push(`p=${s.brand.primary.slice(1)}`);
    parts.push(`b1=${s.brand.bgSoft1.slice(1)}`);
    parts.push(`b2=${s.brand.bgSoft2.slice(1)}`);
    parts.push(`a=${s.brand.accent.slice(1)}`);
  }
  return '#' + parts.join('&');
}

function hashToState() {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return null;
  const params = {};
  hash.split('&').forEach(kv => {
    const [k, v] = kv.split('=');
    if (k && v) params[k] = v;
  });
  return params;
}

function updateShareUrl() {
  const newHash = stateToHash(getCurrentState());
  history.replaceState(null, '', window.location.pathname + window.location.search + newHash);
}

shareBtn.addEventListener('click', () => {
  updateShareUrl();
  navigator.clipboard.writeText(window.location.href).then(() => {
    const original = shareBtn.textContent;
    shareBtn.textContent = '✓ URL copiada';
    setTimeout(() => { shareBtn.textContent = original; }, 1500);
  });
});

function applyState(state) {
  if (state.brand) {
    Object.assign(BRAND, state.brand);
  } else if (state.p || state.b1 || state.b2 || state.a) {
    if (state.p)  BRAND.primary = '#' + state.p.toUpperCase();
    if (state.b1) BRAND.bgSoft1 = '#' + state.b1.toUpperCase();
    if (state.b2) BRAND.bgSoft2 = '#' + state.b2.toUpperCase();
    if (state.a)  BRAND.accent  = '#' + state.a.toUpperCase();
  } else {
    Object.assign(BRAND, DEFAULT_BRAND);
  }
  syncColorInputsFromBrand();

  if (state.style) {
    currentStyle = state.style;
    styleButtons.forEach(b => {
      const isActive = b.dataset.style === currentStyle;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
  }

  const pos = state.pos || 'auto';
  posAutoBtn.classList.toggle('active', pos === 'auto');
  posGrid.querySelectorAll('button').forEach(b => {
    b.classList.toggle('active', b.dataset.pos === pos);
  });
  setFocalPosition(pos);

  const fade = state.fade || 'bottom';
  if (fade === 'none') {
    fadeToggle.checked = false;
  } else {
    fadeToggle.checked = true;
    fadeSide = fade;
    fadeOptions.querySelectorAll('button[data-fade]').forEach(b => {
      b.classList.toggle('active', b.dataset.fade === fade);
    });
  }

  const intensity = state.intensity || state.int || 'medium';
  fadeIntensity = intensity;
  fadeOptions.querySelectorAll('button[data-intensity]').forEach(b => {
    b.classList.toggle('active', b.dataset.intensity === intensity);
  });

  const newW = parseInt(state.w, 10) || 1920;
  const newH = parseInt(state.h, 10) || 1080;
  W = newW;
  H = newH;
  dimOptions.querySelectorAll('button').forEach(b => {
    const match = parseInt(b.dataset.w, 10) === W && parseInt(b.dataset.h, 10) === H;
    b.classList.toggle('active', match);
  });
  const activePos = posGrid.querySelector('button.active');
  if (activePos) setFocalPosition(activePos.dataset.pos);

  if (state.seed) {
    currentSeed = state.seed.toUpperCase();
    lastRenderedStyle = render(currentStyle, currentSeed);
    enableDownloads();
  }
}
```

- [ ] **Step 4: Verify manually** (full list above).
- [ ] **Step 5: Commit**

```bash
git add index.html
git commit -m "feat: position, fade, seed loader, share url"
```

---

### Task 8: Colors panel (co-brand)

**Goal:** Wire the collapsible colors panel: edit Primary/BG Soft 1/BG Soft 2/Accent live (picker + hex input), and reset to Bodas.net brand.

**Files:**
- Modify: `index.html`

**Acceptance Criteria:**
- [ ] `#colorsHeader` toggles the `open` class (chevron rotates).
- [ ] `syncColorInputsFromBrand()` populates picker + text inputs from `BRAND`.
- [ ] Picker `input` → updates `BRAND[key]`, syncs twin text input, re-renders.
- [ ] Text `change` → validates hex (`normalizeHex`), updates brand + twin picker, re-renders; invalid → resets to active value.
- [ ] `#resetColorsBtn` → restores `DEFAULT_BRAND`, syncs inputs, re-renders.
- [ ] `applyState` calls `syncColorInputsFromBrand()` (already covered in Task 7 — ensure function defined here before it's referenced at init).

**Verify:** Manual: change Primary picker → background recolors live; type invalid hex → reverts; hit Restaurar Bodas.net → all colors back to `#F76C6F/#FFEDEC/#FFF3ED/#FFC665`.

**Steps:**

- [ ] **Step 1: Append colors wiring**

```js
const colorsPanel = document.getElementById('colorsPanel');
const colorsHeader = document.getElementById('colorsHeader');
colorsHeader.addEventListener('click', () => colorsPanel.classList.toggle('open'));

function syncColorInputsFromBrand() {
  document.querySelectorAll('[data-color-key]').forEach(input => {
    input.value = BRAND[input.dataset.colorKey];
  });
  document.querySelectorAll('[data-color-text]').forEach(input => {
    input.value = BRAND[input.dataset.colorText];
  });
}

function normalizeHex(value) {
  let v = value.trim().toUpperCase();
  if (!v.startsWith('#')) v = '#' + v;
  return /^#[0-9A-F]{6}$/.test(v) ? v : null;
}

document.querySelectorAll('[data-color-key]').forEach(input => {
  input.addEventListener('input', () => {
    const key = input.dataset.colorKey;
    BRAND[key] = input.value.toUpperCase();
    const text = document.querySelector(`[data-color-text="${key}"]`);
    if (text) text.value = BRAND[key];
    rerenderCurrent();
  });
});

document.querySelectorAll('[data-color-text]').forEach(input => {
  input.addEventListener('change', () => {
    const key = input.dataset.colorText;
    const hex = normalizeHex(input.value);
    if (hex) {
      BRAND[key] = hex;
      input.value = hex;
      const picker = document.querySelector(`[data-color-key="${key}"]`);
      if (picker) picker.value = hex;
      rerenderCurrent();
    } else {
      input.value = BRAND[key];
    }
  });
});

document.getElementById('resetColorsBtn').addEventListener('click', () => {
  Object.assign(BRAND, DEFAULT_BRAND);
  syncColorInputsFromBrand();
  rerenderCurrent();
});

syncColorInputsFromBrand();
```

- [ ] **Step 2: Verify manually** (full list above).
- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: co-brand colors panel"
```

---

### Task 9: Favorites + "crear variaciones" (localStorage)

**Goal:** Save/load/delete favorites in localStorage, and generate 6 variations from a favorite.

**Files:**
- Modify: `index.html`

**Acceptance Criteria:**
- [ ] `FAV_KEY = 'bodasnet-bg-favorites'`; `loadFavorites()`/`saveFavorites(favs)` with try/catch.
- [ ] `renderFavorites()`: empty state message, or `.fav-list` with name + meta (style · seed), click-to-load, delete button (with `confirm`).
- [ ] `saveFavBtn` → `prompt` for a name → `unshift({name, state: getCurrentState(), savedAt})`.
- [ ] **New:** each favorite has a `❤️ Crear variaciones` button → renders **6 variations** derived from that favorite's state (same style/dims/fade/pos, new seeds, `w`/`h` applied) into the `#variations` grid; clicking one loads it to the main preview.
- [ ] `applyState` is reused to load favorites (full state restore).

**Verify:** Manual: Generar → Guardar en favoritos (name "Hero ES") → appears in list; delete removes with confirm. Click favorite → state restored exactly. Click "Crear variaciones" on a favorite → 6 thumbs appear; click one → main preview updates to that variation; download works.

**Steps:**

- [ ] **Step 1: Append favorites code**

```js
const FAV_KEY = 'bodasnet-bg-favorites';
const favListEl = document.getElementById('favList');

function loadFavorites() {
  try {
    return JSON.parse(localStorage.getItem(FAV_KEY)) || [];
  } catch {
    return [];
  }
}

function saveFavorites(favs) {
  localStorage.setItem(FAV_KEY, JSON.stringify(favs));
}

function renderVariationsFromFavorite(fav) {
  variationsEl.innerHTML = '';
  variationsEl.classList.add('visible');
  const base = fav.state;
  for (let i = 0; i < 6; i++) {
    const seed = generateSeed();
    const v = document.createElement('div');
    v.className = 'variation';
    v.setAttribute('role', 'button');
    v.setAttribute('aria-label', `Variación ${seed} de "${fav.name}"`);
    const savedW = W, savedH = H;
    W = parseInt(base.w, 10) || savedW;
    H = parseInt(base.h, 10) || savedH;
    renderInto(v, base.style || 'random', seed);
    W = savedW; H = savedH;
    const seedLabel = document.createElement('span');
    seedLabel.className = 'v-seed';
    seedLabel.textContent = seed;
    v.appendChild(seedLabel);
    v.addEventListener('click', () => {
      const apply = { ...base, seed };
      applyState(apply);
      enableDownloads();
      variationsEl.classList.remove('visible');
      document.getElementById('preview').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    variationsEl.appendChild(v);
  }
}

function renderFavorites() {
  const favs = loadFavorites();
  if (favs.length === 0) {
    favListEl.innerHTML = '<div class="favorites-empty">Aún no has guardado ningún favorito. Genera un fondo y pulsa <strong>⭐ Guardar en favoritos</strong>.</div>';
    return;
  }
  favListEl.innerHTML = '<div class="fav-list"></div>';
  const list = favListEl.querySelector('.fav-list');
  favs.forEach((f, idx) => {
    const item = document.createElement('div');
    item.className = 'fav-item';
    item.innerHTML = `
      <div class="fav-name" title="Cargar este fondo">
        ${f.name}
        <div class="fav-meta">${f.state.style || ''} · ${f.state.seed || ''}</div>
      </div>
      <button title="Crear variaciones" data-var="${idx}">❤️</button>
      <button title="Eliminar" data-del="${idx}">🗑</button>
    `;
    item.querySelector('.fav-name').addEventListener('click', () => applyState(f.state));
    item.querySelector('[data-var]').addEventListener('click', (e) => {
      e.stopPropagation();
      renderVariationsFromFavorite(f);
    });
    item.querySelector('[data-del]').addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm(`¿Eliminar "${f.name}"?`)) {
        const all = loadFavorites();
        all.splice(idx, 1);
        saveFavorites(all);
        renderFavorites();
      }
    });
    list.appendChild(item);
  });
}

saveFavBtn.addEventListener('click', () => {
  const name = prompt('Nombre para este fondo (ej: "Hero promo ES enero"):');
  if (!name) return;
  const favs = loadFavorites();
  favs.unshift({ name: name.trim(), state: getCurrentState(), savedAt: Date.now() });
  saveFavorites(favs);
  renderFavorites();
});
```

- [ ] **Step 2: Append init block** (after `applyState` is defined; runs at script end)

```js
const urlState = hashToState();
if (urlState && urlState.seed) {
  applyState(urlState);
}

renderFavorites();
```

- [ ] **Step 3: Verify manually** (full list above).
- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: favorites + variations-from-favorite"
```

---

### Task 10: README + final end-to-end verification

**Goal:** Add `README.md` and run the complete manual verification pass.

**Files:**
- Create: `README.md`

**Acceptance Criteria:**
- [ ] README documents: what it is, how to open locally, how to use (styles, dimensions, fade, focus, colors, seed, share, favorites, variations), and how to deploy to Vercel (drag folder / `vercel` CLI / GitHub connect).
- [ ] Full manual test pass passes with zero console errors: generate → all styles → dimensions → position → fade → colors → seed load → share URL round-trip → favorite save/load/delete → variations-from-favorite → download SVG (both native and mesh-wrapped).

**Verify:** Every step in the checklist below, in a fresh browser tab, works.

**Steps:**

- [ ] **Step 1: Write `README.md`**

```markdown
# Bodas.net Background Generator

Herramienta interna, autocontenida en un solo `index.html`, para generar
backgrounds SVG para landing pages a partir de la paleta de marca de Bodas.net.

## Uso

Abre `index.html` en el navegador (doble click). Sin build, sin dependencias.

1. Elige estilo (🎲 Aleatorio / 🌅 Mesh / 🔵 Formas / ▦ Patrones) y dimensiones (Hero XL / Hero / Banner / Slim / Móvil).
2. Pulsa **✨ Generar** o **🎲 4 variaciones**.
3. Ajusta posición del foco, fade a blanco y colores (co-brand).
4. **⬇ Descargar SVG** para obtener el fondo.
5. **⭐ Guardar en favoritos** para reutilizarlo; **❤️** en un favorito crea 6 variaciones nuevas.
6. **🔗 Copiar URL** comparte el estado exacto (paleta, estilo, semilla).

## Deploy en Vercel

Opción A: sube este repo a GitHub y conecta el repo en Vercel (framework: *Other*).
Opción B: `npx vercel` en la carpeta (deploy estático).

## Paleta de marca

| Rol | Hex |
| --- | --- |
| Primary | #F76C6F |
| BG Soft 1 | #FFEDEC |
| BG Soft 2 | #FFF3ED |
| Accent | #FFC665 |

Paleta editable en el panel *Colores personalizados (co-brand)*; "Restaurar Bodas.net" la devuelve.
```

- [ ] **Step 2: Run full manual test pass** (checklist above).
- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: readme + final verification"
```

---

## Self-review notes

- Spec coverage: all spec features map to tasks — skeleton/CSS (T1), rng (T2), mesh+fade (T3), shapes (T4), patterns (T5), router/tabs/dims/variations/download (T6), position/fade/seed/share (T7), colors (T8), favorites+variations-from-favorite (T9), README+verification (T10). The new "6 variations from favorite" feature is in T9.
- Placeholders: every step carries complete code or exact verify steps; no TBDs.
- Type consistency: `getFadeMode`, `getCurrentState`, `applyState`, `renderInto`, `enableDownloads`, `syncColorInputsFromBrand`, `rerenderCurrent` are defined once each and used consistently across tasks. `variationsEl` is defined in T6 and reused in T7/T9. `posGrid` defined in T7 but referenced in T6 — the dimension handler reads `posGrid` lazily inside the click callback, so it resolves at runtime after T7 loads; execution order in the single file must keep T6's wiring after `posGrid` is declared **or** the task implementer must confirm the final script ordering. If needed, move the `dimOptions` wiring (T6) after the `posGrid` declaration (T7). Flagged for implementer: ensure `const posGrid` is declared before the `dimOptions` click handler references it.
