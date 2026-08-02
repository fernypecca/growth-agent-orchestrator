# Speed-to-Lead Calculator Implementation Plan

**Goal:** Build a React + Vite single-page lead magnet (English UI) that shows wedding vendors how much revenue they lose by responding slowly to couple leads, with a CTA to Premium + UTM capture. Static deploy on Vercel.

**Architecture:** Pure client-side math (no AI). Benchmarks live in `src/config.js` under `CONFIG.RESPONSE_BENCHMARKS` for easy replacement with internal data. `src/lib/calc.js` exports a pure `calculate()` function. 4-step wizard → scorecard → CTA.

**Spec:** `docs/superpowers/specs/2026-08-02-speed-to-lead-design.md`

**File map:**
- `speed-to-lead-calculator/package.json` — React 18, Vite
- `speed-to-lead-calculator/vite.config.js`
- `speed-to-lead-calculator/index.html`
- `speed-to-lead-calculator/src/main.jsx`
- `speed-to-lead-calculator/src/config.js`
- `speed-to-lead-calculator/src/data.js`
- `speed-to-lead-calculator/src/lib/calc.js`
- `speed-to-lead-calculator/src/components/*.jsx`
- `speed-to-lead-calculator/src/styles.css`
- `speed-to-lead-calculator/README.md`

---

### Task 1: Scaffold Vite + React project

**Goal:** Working Vite React project skeleton.

- [ ] `npm create vite@latest` (react template) in `speed-to-lead-calculator/`, or hand-write minimal files (faster, no interactive prompt).
- [ ] Clean boilerplate: remove App.css, logos, example content.

**Verify:** `npm install && npm run build` passes.

---

### Task 2: config.js + data.js

**Goal:** All editable data in one place.

- [ ] `CONFIG.RESPONSE_BENCHMARKS` — buckets with placeholder conversion %.
- [ ] `CONFIG.PREMIUM_CTA` — `{ baseUrl, utm }` with utm_source/medium/campaign/term/lead_source.
- [ ] `CONFIG.RESULT_COPY` — closing copy variants keyed by loss severity.
- [ ] `CATEGORIES` — id, label, emoji, suggested ticket default.
- [ ] `MARKETS` — code, label, currency symbol, default avg ticket multiplier.

**Verify:** Read file, exports valid.

---

### Task 3: lib/calc.js pure function

**Goal:** `calculate({category, market, leadsPerMonth, responseBucket, avgTicket})` returns `{ currentConv, fastConv, lostLeads, lostRevenueMonth, lostRevenueYear, fastRevenueMonth }`.

- [ ] Clamp leadsPerMonth (min 1), avgTicket fallback to category suggestion if <= 0.
- [ ] Math: lostLeads = leads × (fastConv − currentConv); lostRevenue = lostLeads × avgTicket.

**Verify:** Node REPL / console tests with fixed values.

---

### Task 4: 4-step wizard UI + state

**Goal:** App.jsx stepper with 4 steps, state lifted to App.

- [ ] Step 1 Category (chip grid), Step 2 Market, Step 3 Leads slider, Step 4 Response slider + avg ticket input.
- [ ] Continue button disabled until step valid. Back navigation.
- [ ] Step indicator (1–4).

**Verify:** Manual browser flow.

---

### Task 5: Scorecard + CTA

**Goal:** Results view after step 4.

- [ ] Show current vs fast conversion bars.
- [ ] Lost leads/month, revenue lost/month + year (currency symbol).
- [ ] Closing copy from CONFIG keyed by loss severity + CTA button (Premium URL + UTM).

**Verify:** Manual, change market → currency updates; change slider → numbers recompute live.

---

### Task 6: Styling + fonts

**Goal:** Brand palette CSS variables, Fraunces + Manrope, mobile-first 375px, scorecard visual bars.

- [ ] styles.css with brand palette, responsive.

**Verify:** 375px and desktop look clean.

---

### Task 7: README + build verification + commit

**Goal:** README (usage + how to replace benchmarks + deploy), final build, commits.

- [ ] `npm run build` passes.
- [ ] Commits per task (or squashed final).
