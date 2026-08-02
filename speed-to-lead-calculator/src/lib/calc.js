import { CONFIG } from '../config.js'
import { getCategory } from '../data.js'

/**
 * Pure function: how much revenue does a vendor lose per month/year by
 * responding at `responseBucket` speed instead of within 1 hour?
 *
 * @param {object} opts
 * @param {string} opts.category        category id
 * @param {string} opts.market          market code
 * @param {number} opts.leadsPerMonth   requests from couples per month
 * @param {string} opts.responseBucket  one of CONFIG.RESPONSE_BUCKETS
 * @param {number} opts.avgTicket       average contract value (fallback to category suggestion)
 * @returns {object} result
 */
export function calculate({ category, leadsPerMonth, responseBucket, avgTicket }) {
  const categoryInfo = getCategory(category)

  const clampedLeads = Math.max(1, Math.round(Number(leadsPerMonth) || 0))
  const ticket = avgTicket > 0 ? avgTicket : categoryInfo.suggestedTicket

  const currentConv = CONFIG.RESPONSE_BENCHMARKS[responseBucket] ?? 0.12
  const fastConv = CONFIG.RESPONSE_BENCHMARKS[CONFIG.RESPONSE_BUCKETS[0]] ?? 0.55

  const currentLeads = clampedLeads * currentConv
  const fastLeads = clampedLeads * fastConv

  const lostLeads = fastLeads - currentLeads
  const lostRevenueMonth = lostLeads * ticket
  const lostRevenueYear = lostRevenueMonth * 12
  const fastRevenueMonth = fastLeads * ticket

  return {
    leadsPerMonth: clampedLeads,
    avgTicket: ticket,
    currentConv,
    fastConv,
    currentLeads,
    fastLeads,
    lostLeads,
    lostRevenueMonth,
    lostRevenueYear,
    fastRevenueMonth,
  }
}
