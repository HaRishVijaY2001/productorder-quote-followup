// Imports the shared PO and quote types used by the rule functions.
import type { PurchaseOrder } from '../data/purchase-orders'
import type { approvedQuote } from '../data/quote'

// Represents either of the two rule configurations shown in the app.
export type RuleId = 'exact-match' | 'exact-match-confidence'

// Describes the recommendation and explanation for a purchase order.
export type Recommendation = {
  eligible: boolean
  label: 'Eligible for auto-clear' | 'Needs review'
  reason: string
}

// Applies the exact-match rule, or exact-match plus a minimum scan confidence.
export function getRecommendation(
  po: PurchaseOrder,
  quote: typeof approvedQuote,
  rule: RuleId,
): Recommendation {
  const skuMatches = po.sku === quote.sku
  const quantityMatches = po.quantity === quote.quantity
  const priceMatches = po.extractedUnitPrice === quote.unitPrice
  const exactMatch = skuMatches && quantityMatches && priceMatches

  if (!exactMatch) {
    const differences = [
      !skuMatches && `SKU ${po.sku} does not match ${quote.sku}`,
      !quantityMatches && `quantity ${po.quantity} does not match ${quote.quantity}`,
      !priceMatches &&
        `unit price ₹${po.extractedUnitPrice.toLocaleString('en-IN')} does not match ₹${quote.unitPrice.toLocaleString('en-IN')}`,
    ].filter(Boolean)

    return {
      eligible: false,
      label: 'Needs review',
      reason: differences.join('; '),
    }
  }

  if (
    rule === 'exact-match-confidence' &&
    po.source === 'Scan' && po.priceConfidence !== undefined &&
    po.priceConfidence < 0.95
  ) {
    return {
      eligible: false,
      label: 'Needs review',
      reason: `The fields match, but scan price confidence is only ${Math.round(po.priceConfidence * 100)}%; verify the original scan.`,
    }
  }

  return {
    eligible: true,
    label: 'Eligible for auto-clear',
    reason:
      rule === 'exact-match-confidence'
        ? 'SKU, quantity, and unit price match the quote; scan confidence meets the 95% threshold.'
        : 'SKU, quantity, and unit price exactly match the approved quote.',
  }
}