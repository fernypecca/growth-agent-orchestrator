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

## Case-study pages (fp-portfolio pilot)

Dedicated indexable pages for Reactor, Product Kit Generator and Storefront Analyzer live under `/work/*` as static HTML sharing `/assets/site.css` (extracted from the portfolio). See `work/INTEGRATION.md` for homepage linking. `sitemap.xml` and `vercel.json` handle clean URLs.

---

# Bodas.net Background Generator (legacy tool in this repo)

Herramienta interna, autocontenida en un solo `index.html`, para generar
backgrounds SVG para landing pages a partir de la paleta de marca de Bodas.net.

Abre `index.html` en el navegador (doble click). Sin build, sin dependencias.

