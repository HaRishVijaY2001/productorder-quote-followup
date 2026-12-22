// Imports the shared fixtures, quote, and rule evaluation function.
import { fixturePurchaseOrders } from '../data/purchase-orders'
import { approvedQuote } from '../data/quote'
import { getRecommendation, type RuleId } from './clearance'

// Holds the numerator and denominator needed to display a rate accurately.
export type Rate = {
  numerator: number
  denominator: number
  value: number | null
}

// Holds auto-clear and incorrect-clear rates for a group of verified orders.
export type RuleScore = {
  autoClear: Rate
  incorrectClear: Rate
}

// Calculates a rate, returning null when the denominator is zero.
function makeRate(numerator: number, denominator: number): Rate {
  return {
    numerator,
    denominator,
    value: denominator === 0 ? null : numerator / denominator,
  }
}

// Scores only orders with a verified outcome and optionally filters by source.
export function evaluateRule(
  rule: RuleId,
  source?: 'Digital' | 'Scan',
): RuleScore {
  const verifiedOrders = fixturePurchaseOrders.filter(
    (po) => po.verifiedOutcome && (!source || po.source === source),
  )

  const clearedOrders = verifiedOrders.filter(
    (po) => getRecommendation(po, approvedQuote, rule).eligible,
  )

  const incorrectClears = clearedOrders.filter(
    (po) => po.verifiedOutcome === 'Review',
  )

  return {
    autoClear: makeRate(clearedOrders.length, verifiedOrders.length),
    incorrectClear: makeRate(incorrectClears.length, clearedOrders.length),
  }
}

// Formats a rate as count / total and percentage, or N/A for zero denominators.
export function formatRate(rate: Rate): string {
  if (rate.value === null) {
    return `${rate.numerator} / ${rate.denominator} · N/A`
  }

  return `${rate.numerator} / ${rate.denominator} · ${Math.round(rate.value * 100)}%`
}