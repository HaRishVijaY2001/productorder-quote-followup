import type { PurchaseOrder } from '../data/purchase-orders'

export type ReviewRule = {
  id: string
  label: string
  description: string
  evaluate: (po: PurchaseOrder, quote: Quote) => string | null
}

export type Quote = {
  sku: string
  quantity: number
  unitPrice: number
}

export const reviewRules: ReviewRule[] = [
  {
    id: 'price-mismatch',
    label: 'Price mismatch',
    description: 'Flag a PO when its unit price differs from the approved quote.',
    evaluate: (po, quote) =>
      po.extractedUnitPrice === quote.unitPrice
        ? null
        : `PO unit price ₹${po.extractedUnitPrice} differs from quoted ₹${quote.unitPrice}.`,
  },
  {
    id: 'low-confidence',
    label: 'Low-confidence scan',
    description: 'Flag scanned PO prices with confidence below 80%.',
    evaluate: (po) =>
      po.source === 'Scan' && (po.priceConfidence ?? 1) < 0.8
        ? `Scan price confidence is ${Math.round((po.priceConfidence ?? 0) * 100)}%.`
        : null,
  },
  {
    id: 'quantity-mismatch',
    label: 'Quantity mismatch',
    description: 'Flag a PO when its quantity differs from the approved quote.',
    evaluate: (po, quote) =>
      po.quantity === quote.quantity
        ? null
        : `PO quantity ${po.quantity} differs from quoted ${quote.quantity}.`,
  },
]