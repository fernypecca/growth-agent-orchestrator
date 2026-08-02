import { CONFIG } from '../config'

export default function CtaPanel({ result, market, category }) {
  const lost = result.lostRevenueMonth
  const tier = lost > 1500 ? 'high' : lost > 500 ? 'medium' : 'low'
  const copy = CONFIG.RESULT_COPY[tier]

  const url = new URL(CONFIG.PREMIUM_CTA.baseUrl)
  Object.entries(CONFIG.PREMIUM_CTA.utm).forEach(([k, v]) => url.searchParams.set(k, v))
  url.searchParams.set('utm_term', `${market.code}-${category}`)

  return (
    <section className="cta">
      <h3 className="cta-title">{copy.headline}</h3>
      <p className="cta-body">{copy.body}</p>
      <a className="btn-primary" href={url.toString()}>
        Get more requests with Premium →
      </a>
      <p className="cta-proof">{CONFIG.PREMIUM_SOCIAL_PROOF}</p>
    </section>
  )
}
