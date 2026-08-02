/**
 * EDITABLE DATA — replace these placeholders with internal company benchmarks.
 * Nothing here is passed to any AI or external service; it's all computed in-browser.
 *
 * IMPORTANT: these conversion rates are PLACEHOLDERS based on public industry
 * knowledge. Replace with real internal conversion-by-response-time data before
 * shipping to vendors.
 */
export const CONFIG = {
  // Share of requests that become a confirmed inquiry/booking, by response time bucket.
  // Public sector benchmark: responding within 1 hour dramatically outperforms slow responses.
  RESPONSE_BENCHMARKS: {
    '<1h': 0.55,
    '1–4h': 0.4,
    '5–12h': 0.28,
    '12–24h': 0.18,
    '1–2 days': 0.12,
    '3+ days': 0.06,
  },

  // Ordered response-time buckets (index 0 = fastest). Must match RESPONSE_BENCHMARKS keys.
  RESPONSE_BUCKETS: ['<1h', '1–4h', '5–12h', '12–24h', '1–2 days', '3+ days'],

  // Premium CTA — set the real URL + UTM params for your Premium upsell landing.
  PREMIUM_CTA: {
    baseUrl: 'https://www.bodas.net/mejora-premium',
    utm: {
      utm_source: 'speed-to-lead',
      utm_medium: 'calculator',
      utm_campaign: 'vendor-lead-magnet',
      utm_content: 'scorecard-cta',
    },
  },

  // Social proof line shown under the CTA.
  PREMIUM_SOCIAL_PROOF: 'Premium vendors get 3x more requests from couples.',

  // Closing copy, keyed by lost revenue per month (in default currency units).
  RESULT_COPY: {
    high: {
      headline: 'Speed is quietly costing you thousands.',
      body: 'Couples almost always write to several vendors at once — and they book whoever answers first. Responding within the hour could turn most of that lost revenue into booked weddings.',
    },
    medium: {
      headline: 'You are leaving bookings on the table.',
      body: 'Every hour you take to reply, a couple is moving on to another vendor. A fast reply could recover most of these requests.',
    },
    low: {
      headline: 'A little faster could mean a lot more weddings.',
      body: 'Even small improvements to response time move the needle. Every recovered request is a real chance to get booked.',
    },
  },

  // Currency formatting locale fallback per market lives in MARKETS (data.js).
}
