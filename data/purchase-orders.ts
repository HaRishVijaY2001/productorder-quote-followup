// Shared purchase-order type. Keep priceConfidence optional because some
// email orders may not have a scan-confidence score.
export type PurchaseOrder = {
  id: string
  version: number
  source: 'Digital' | 'Email' | 'Scan'
  supplier?: string
  sku: string
  quantity: number
  extractedUnitPrice: number
  priceConfidence?: number
  verifiedOutcome?: 'Clear' | 'Review'
  receivedAt?: string
}

// Eight verified fixture orders used to compare the review rules.
export const fixturePurchaseOrders: PurchaseOrder[] = [
  {
    id: 'PO-001',
    version: 1,
    source: 'Digital',
    sku: 'A100',
    quantity: 10,
    extractedUnitPrice: 1300,
    priceConfidence: 0.99,
    verifiedOutcome: 'Clear',
  },
  {
    id: 'PO-002',
    version: 1,
    source: 'Digital',
    sku: 'A100',
    quantity: 10,
    extractedUnitPrice: 1350,
    priceConfidence: 0.99,
    verifiedOutcome: 'Review',
  },
  {
    id: 'PO-003',
    version: 1,
    source: 'Digital',
    sku: 'A100',
    quantity: 12,
    extractedUnitPrice: 1300,
    priceConfidence: 0.99,
    verifiedOutcome: 'Review',
  },
  {
    id: 'PO-004',
    version: 1,
    source: 'Digital',
    sku: 'B200',
    quantity: 10,
    extractedUnitPrice: 1300,
    priceConfidence: 0.98,
    verifiedOutcome: 'Review',
  },
  {
    id: 'PO-005',
    version: 1,
    source: 'Scan',
    sku: 'A100',
    quantity: 10,
    extractedUnitPrice: 1300,
    priceConfidence: 0.98,
    verifiedOutcome: 'Clear',
  },
  {
    id: 'PO-006',
    version: 1,
    source: 'Scan',
    sku: 'A100',
    quantity: 10,
    extractedUnitPrice: 1300,
    priceConfidence: 0.98,
    verifiedOutcome: 'Review',
  },
  {
    id: 'PO-007',
    version: 1,
    source: 'Scan',
    sku: 'A100',
    quantity: 10,
    extractedUnitPrice: 1300,
    priceConfidence: 0.62,
    verifiedOutcome: 'Clear',
  },
  {
    id: 'PO-008',
    version: 1,
    source: 'Scan',
    sku: 'A100',
    quantity: 10,
    extractedUnitPrice: 1800,
    priceConfidence: 0.61,
    verifiedOutcome: 'Review',
  },
]

// Starting version for the interactive correction demonstration.
export const correctionPoV1: PurchaseOrder = {
  id: 'PO-009',
  version: 1,
  source: 'Digital',
  sku: 'A100',
  quantity: 10,
  extractedUnitPrice: 1300,
  priceConfidence: 0.99,
}

// Corrected version, whose quantity differs from version 1.
export const correctionPoV2: PurchaseOrder = {
  ...correctionPoV1,
  version: 2,
  quantity: 12,
}
