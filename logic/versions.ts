import type { PurchaseOrder } from '../data/purchase-orders'

export type VersionState = Record<string, PurchaseOrder>

export function deliverVersion(
  state: VersionState,
  incoming: PurchaseOrder,
): VersionState {
  const current = state[incoming.id]

  // Ignore replayed or older deliveries.
  if (current && incoming.version <= current.version) {
    return state
  }

  return { ...state, [incoming.id]: incoming }
}

export function isCurrentVersion(
  state: VersionState,
  poId: string,
  displayedVersion: number,
): boolean {
  return state[poId]?.version === displayedVersion
}