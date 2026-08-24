# Integration: linking case studies from homepage

The brief requires adding a second link next to "Open tool" for the three pilot tools only.

## Why this repo has no patch to `index.html`

`index.html` in this repo is the **Bodas.net Background Generator** (`--brand-primary:#F76C6F`), not `fernandopeccatiello.com`. Patching it with `/work/reactor` links would break that tool and does not match the live portfolio's design system (`--bg:#151312`, `--accent:#ff7a1a`).

The real portfolio `index.html` lives at `www.fernandopeccatiello.com` (single file, `SITE` + `PROJECTS` + `VISUALS` in `<script>`). The CSS extraction and the 3 case-study pages were built from that live file (`/tmp/fp-index.html` fetched 2026-08-21). This note gives the exact patch to apply when that portfolio repo is next deployed.

## What to change in the portfolio's `index.html`

### 1. Extract CSS (already done in this repo)

`assets/site.css` in this repo **is** the verbatim `<style>` block from the live portfolio. When the portfolio repo is updated:

```bash
# from the portfolio repo root
mkdir -p assets
# extract <style>...</style> content to assets/site.css (keep everything between the tags, drop the tags)
# then in index.html replace:
#   <style> ... 682 lines ... </style>
# with:
#   <link rel="stylesheet" href="/assets/site.css">
```

Verify homepage renders identically before proceeding.

### 2. Add "Read the case study →" links

In the live `index.html`, cards and modals are rendered by JS:

- `renderGrid()` / `cardHTML()` builds each card (look for `openlink` and `Open tool`)
- `openModal(i)` populates `#modal-link` / `#modal-link-top`

**Add a slug map:**

```js
const CASE_STUDY = {
  'Reactor': '/work/reactor',
  'Product Kit Generator': '/work/product-kit-generator',
  'Storefront Analyzer': '/work/storefront-analyzer'
};
```

**In card markup** (where `Open tool` link is rendered), after:

```html
<a class="openlink" href="${esc(p.url)}" target="_blank" rel="noopener">Open tool ...</a>
```

add:

```js
${CASE_STUDY[p.name] ? `<a class="openlink" href="${CASE_STUDY[p.name]}">Read the case study →</a>` : ''}
```

Style the second link with the same `.openlink` class — no new CSS needed. The link sits in `.card__foot` next to the external link.

**In modal markup** (after `#modal-link` / `#modal-link-top`), inject:

```js
const cs = CASE_STUDY[p.name];
const foot = document.querySelector('.modal__foot');
if (cs && !foot.querySelector('.cs-link')) {
  foot.insertAdjacentHTML('beforeend',
    `<a class="openlink cs-link" href="${cs}">Read the case study →</a>`);
}
```

Or, cleaner: render both links in `openModal()` alongside the existing `modal-link` href assignment.

Only these three entries get the link. Do not touch the other six `PROJECTS` entries.

### 3. Verify

- `vercel.json` with `{"cleanUrls": true}` ensures `/work/reactor` resolves (not just `/work/reactor.html`)
- `sitemap.xml` already includes the 3 new URLs (see root `sitemap.xml`)
- Check at 375px, 768px, desktop — same header/footer, no new nav items
