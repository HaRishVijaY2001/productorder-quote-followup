'use client'

import { useMemo, useState } from 'react'
import {
  correctionPoV1,
  correctionPoV2,
  fixturePurchaseOrders,
  type PurchaseOrder,
} from '../data/purchase-orders'
import { approvedQuote } from '../data/quote'
import { getRecommendation, type RuleId } from '../logic/clearance'
import { evaluateRule, formatRate } from '../logic/evaluation'
import {
  deliverVersion,
  isCurrentVersion,
  type VersionState,
} from '../logic/versions'

type Decision = 'Approved' | 'Needs review' | 'Rejected'

const RULE_OPTIONS: Array<{
  id: RuleId
  label: string
  description: string
}> = [
  {
    id: 'exact-match',
    label: 'Exact match (SKU, quantity, unit price)',
    description:
      'Eligible for auto-clear only when SKU, quantity, and extracted unit price match the approved quote.',
  },
  {
    id: 'exact-match-confidence',
    label: 'Exact match + scan confidence ≥ 95%',
    description:
      'Requires an exact match on all three fields, and flags scanned orders whose price confidence is below 95%.',
  },
]

function getVersionDiffs(older: PurchaseOrder, newer: PurchaseOrder): string[] {
  const diffs: string[] = [`Version: v${older.version} → v${newer.version}`]
  if (older.sku !== newer.sku) {
    diffs.push(`SKU: ${older.sku} → ${newer.sku}`)
  }
  if (older.quantity !== newer.quantity) {
    diffs.push(`Quantity: ${older.quantity} → ${newer.quantity}`)
  }
  if (older.extractedUnitPrice !== newer.extractedUnitPrice) {
    diffs.push(
      `Unit price: ₹${older.extractedUnitPrice.toLocaleString('en-IN')} → ₹${newer.extractedUnitPrice.toLocaleString('en-IN')}`,
    )
  }
  if (older.source !== newer.source) {
    diffs.push(`Source: ${older.source} → ${newer.source}`)
  }
  if (older.priceConfidence !== newer.priceConfidence) {
    const oldConf =
      older.priceConfidence !== undefined
        ? `${Math.round(older.priceConfidence * 100)}%`
        : 'N/A'
    const newConf =
      newer.priceConfidence !== undefined
        ? `${Math.round(newer.priceConfidence * 100)}%`
        : 'N/A'
    diffs.push(`Price confidence: ${oldConf} → ${newConf}`)
  }
  return diffs
}

export default function Home() {
  const [orders, setOrders] = useState<VersionState>(() =>
    Object.fromEntries(
      [...fixturePurchaseOrders, correctionPoV1].map((po) => [po.id, po]),
    ),
  )

  // Keep the opened PO snapshot separate from `orders` so mid-review v2 deliveries
  // make an open v1 view visibly stale instead of silently overwriting it.
  const [viewedOrder, setViewedOrder] = useState<PurchaseOrder>(correctionPoV1)
  const [selectedRuleId, setSelectedRuleId] = useState<RuleId>(
    'exact-match-confidence',
  )
  const [decisions, setDecisions] = useState<Record<string, Decision>>({
    'PO-009': 'Needs review',
  })
  const [message, setMessage] = useState('')
  const [draft, setDraft] = useState('')
  const [draftError, setDraftError] = useState('')
  const [isLoadingDraft, setIsLoadingDraft] = useState(false)

  const currentQueuePo = orders[viewedOrder.id]
  const isStale = !isCurrentVersion(orders, viewedOrder.id, viewedOrder.version)
  const selectedRule = RULE_OPTIONS.find((r) => r.id === selectedRuleId)!
  const recommendation = getRecommendation(
    viewedOrder,
    approvedQuote,
    selectedRuleId,
  )

  const versionDiffs = useMemo(() => {
    if (!isStale || !currentQueuePo) return []
    return getVersionDiffs(viewedOrder, currentQueuePo)
  }, [isStale, viewedOrder, currentQueuePo])

  const queue = useMemo(
    () => Object.values(orders).sort((a, b) => a.id.localeCompare(b.id)),
    [orders],
  )

  const ruleComparisons = useMemo(
    () =>
      RULE_OPTIONS.map((rule) => ({
        ...rule,
        overall: evaluateRule(rule.id),
        scans: evaluateRule(rule.id, 'Scan'),
      })),
    [],
  )

  function openOrder(po: PurchaseOrder) {
    setViewedOrder(po)
    setMessage('')
    setDraft('')
    setDraftError('')
  }

  function deliverPo009V2() {
    const current = orders['PO-009']
    if (current && current.version >= 2) {
      setMessage('PO-009 v2 has already been delivered and is current.')
      return
    }

    setOrders((previous) => deliverVersion(previous, correctionPoV2))
    setDecisions((previous) => ({
      ...previous,
      'PO-009': 'Needs review',
    }))

    if (viewedOrder.id === 'PO-009' && viewedOrder.version === 1) {
      setMessage(
        'PO-009 v2 delivered. Your open v1 view is now outdated and approval is blocked.',
      )
    } else {
      setMessage('PO-009 v2 delivered to the queue.')
    }
  }

  function replayPo009V1() {
    const current = orders['PO-009']
    setOrders((previous) => deliverVersion(previous, correctionPoV1))

    if (current && current.version > correctionPoV1.version) {
      setMessage(
        `Replayed PO-009 v1 ignored: v${current.version} remains the current version in the queue.`,
      )
    } else {
      setMessage('PO-009 v1 delivery replayed; one PO-009 remains in the queue.')
    }
  }

  function decide(decision: Decision) {
    if (!isCurrentVersion(orders, viewedOrder.id, viewedOrder.version)) {
      setMessage(
        `Approval blocked: ${viewedOrder.id} v${viewedOrder.version} is outdated because v${currentQueuePo.version} was delivered. Open v${currentQueuePo.version} to review the latest version.`,
      )
      return
    }

    setDecisions((previous) => ({
      ...previous,
      [viewedOrder.id]: decision,
    }))
    setMessage(
      `${decision} recorded for ${viewedOrder.id} v${viewedOrder.version}.`,
    )
  }

  async function generateDraft() {
    setIsLoadingDraft(true)
    setDraftError('')
    setDraft('')

    try {
      const response = await fetch('/api/draft-followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          po: viewedOrder,
          quote: approvedQuote,
          reason: recommendation.reason,
        }),
      })

      const body = await response.text()
      let result: { draft?: string; error?: string } = {}
      try {
        result = JSON.parse(body) as { draft?: string; error?: string }
      } catch {
        // Non-JSON response fallback
      }

      if (!response.ok || !result.draft) {
        throw new Error(
          result.error ?? 'Draft unavailable. Continue the review manually.',
        )
      }

      setDraft(result.draft)
    } catch (error) {
      setDraftError(
        error instanceof Error
          ? error.message
          : 'Draft unavailable. Continue the review manually.',
      )
    } finally {
      setIsLoadingDraft(false)
    }
  }

  const currentDecision = decisions[viewedOrder.id]

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">PROCUREMENT OPERATIONS</p>
          <h1>Purchase order review</h1>
        </div>
        <span className="status-pill">
          <span className="status-dot" /> Active queue rule: {selectedRule.label}
        </span>
      </header>

      <section className="intro">
        <div>
          <p className="eyebrow">INBOX · {queue.length} PURCHASE ORDERS</p>
          <h2>Review each order against its approved quote.</h2>
          <p className="muted">
            Approved quote: SKU {approvedQuote.sku} · Qty {approvedQuote.quantity}{' '}
            · Unit price ₹{approvedQuote.unitPrice.toLocaleString('en-IN')}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button className="secondary-button" onClick={deliverPo009V2}>
            Deliver PO-009 v2
          </button>
          <button className="secondary-button" onClick={replayPo009V1}>
            Replay PO-009 v1
          </button>
        </div>
      </section>

      <div className="workspace">
        <aside className="panel queue-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">INCOMING</p>
              <h2>Review queue</h2>
            </div>
            <span className="count">{queue.length}</span>
          </div>

          <div className="queue-list">
            {queue.map((po) => {
              const rec = getRecommendation(po, approvedQuote, selectedRuleId)
              const decision = decisions[po.id]
              const needsReview =
                decision === 'Needs review' ||
                decision === 'Rejected' ||
                (!decision && !rec.eligible)
              const active = viewedOrder.id === po.id

              const badgeText =
                decision === 'Approved'
                  ? 'Approved'
                  : decision === 'Rejected'
                    ? 'Rejected'
                    : decision === 'Needs review'
                      ? 'Manual review'
                      : rec.eligible
                        ? 'Auto-clear'
                        : 'Needs review'

              return (
                <button
                  className={`queue-item ${active ? 'active' : ''}`}
                  key={po.id}
                  onClick={() => openOrder(po)}
                >
                  <span className="queue-item-top">
                    <strong>{po.id}</strong>
                    <span
                      className={`mini-badge ${needsReview ? 'warning' : 'success'}`}
                    >
                      {badgeText}
                    </span>
                  </span>
                  <span className="queue-supplier">
                    {po.sku} · Qty {po.quantity}
                    {po.verifiedOutcome
                      ? ` · Verified: ${po.verifiedOutcome}`
                      : ''}
                  </span>
                  <span className="queue-item-bottom">
                    <span>
                      {po.source} · v{po.version}
                      {po.priceConfidence !== undefined
                        ? ` · ${Math.round(po.priceConfidence * 100)}%`
                        : ''}
                    </span>
                    <span>
                      ₹{po.extractedUnitPrice.toLocaleString('en-IN')}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>

          <div className="queue-note">
            <span className="note-icon">i</span>
            <p>
              Queue recommendations use{' '}
              <strong>{selectedRule.label}</strong>.
            </p>
          </div>
        </aside>

        <section className="panel detail-panel">
          <div className="panel-heading detail-heading">
            <div>
              <p className="eyebrow">ORDER DETAILS</p>
              <h2>
                {viewedOrder.id}{' '}
                <span className="version-label">v{viewedOrder.version}</span>
              </h2>
            </div>
            <span
              className={`mini-badge ${recommendation.eligible ? 'success' : 'warning'}`}
            >
              {recommendation.label}
            </span>
          </div>

          <div className="supplier-row">
            <div className="supplier-avatar">
              {viewedOrder.source.slice(0, 1)}
            </div>
            <div>
              <strong>{viewedOrder.source} order</strong>
              <p>
                Displaying version v{viewedOrder.version}
                {currentQueuePo && ` (current in queue: v${currentQueuePo.version})`}
                {currentDecision ? ` · Status: ${currentDecision}` : ''}
              </p>
            </div>
          </div>

          <div className="rule-select">
            <label htmlFor="rule">Active auto-clear rule (used in queue)</label>
            <select
              id="rule"
              value={selectedRuleId}
              onChange={(event) =>
                setSelectedRuleId(event.target.value as RuleId)
              }
            >
              {RULE_OPTIONS.map((rule) => (
                <option key={rule.id} value={rule.id}>
                  {rule.label}
                </option>
              ))}
            </select>
            <p>{selectedRule.description}</p>
          </div>

          <div className="comparison">
            <div className="comparison-header">
              <span>PO details (v{viewedOrder.version})</span>
              <span>Approved quote</span>
            </div>
            <div className="comparison-row">
              <span>
                <small>SKU</small>
                <strong>{viewedOrder.sku}</strong>
              </span>
              <span>
                <small>SKU</small>
                <strong>{approvedQuote.sku}</strong>
              </span>
            </div>
            <div className="comparison-row">
              <span>
                <small>Quantity</small>
                <strong>{viewedOrder.quantity}</strong>
              </span>
              <span>
                <small>Quantity</small>
                <strong>{approvedQuote.quantity}</strong>
              </span>
            </div>
            <div className="comparison-row">
              <span>
                <small>Unit price</small>
                <strong>
                  ₹{viewedOrder.extractedUnitPrice.toLocaleString('en-IN')}
                </strong>
              </span>
              <span>
                <small>Unit price</small>
                <strong>
                  ₹{approvedQuote.unitPrice.toLocaleString('en-IN')}
                </strong>
              </span>
            </div>
            {viewedOrder.priceConfidence !== undefined && (
              <div className="confidence">
                Price confidence:{' '}
                <strong>{Math.round(viewedOrder.priceConfidence * 100)}%</strong>
              </div>
            )}
          </div>

          <div
            className={`alert ${recommendation.eligible ? '' : 'warning-alert'}`}
          >
            <strong>Rule recommendation: {recommendation.label}</strong>
            <span>{recommendation.reason}</span>
          </div>

          {isStale && currentQueuePo && (
            <div className="alert warning-alert">
              <strong>
                Outdated version (v{viewedOrder.version} is stale — v
                {currentQueuePo.version} is current)
              </strong>
              <span>
                Decisions on this v{viewedOrder.version} view are blocked. What
                changed:
              </span>
              <ul style={{ margin: '0.4rem 0 0.6rem 1.2rem' }}>
                {versionDiffs.map((diff) => (
                  <li key={diff}>{diff}</li>
                ))}
              </ul>
              <div>
                <button
                  className="primary-button"
                  onClick={() => openOrder(currentQueuePo)}
                >
                  Open v{currentQueuePo.version}
                </button>
              </div>
            </div>
          )}

          <div className="decision-row">
            <button
              className="primary-button"
              onClick={() => decide('Approved')}
            >
              Approve
            </button>
            <button
              className="secondary-button"
              onClick={() => decide('Needs review')}
            >
              Needs review
            </button>
            <button
              className="text-button"
              onClick={() => decide('Rejected')}
            >
              Reject
            </button>
          </div>

          {message && (
            <p className="inline-message" role="status">
              {message}
            </p>
          )}

          <div className="followup">
            <div className="followup-heading">
              <div>
                <p className="eyebrow">OPTIONAL ASSISTANCE</p>
                <h3>Follow-up draft</h3>
              </div>
              <button
                className="secondary-button"
                onClick={generateDraft}
                disabled={isLoadingDraft}
              >
                {isLoadingDraft ? 'Drafting…' : 'Draft follow-up'}
              </button>
            </div>
            <p className="muted">
              Generates an editable note for orders needing review. Review before
              sending.
            </p>
            {draftError && (
              <p className="error-message" role="alert">
                {draftError}
              </p>
            )}
            {draft && (
              <label className="draft-label">
                Editable draft
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  rows={5}
                />
              </label>
            )}
          </div>
        </section>
      </div>

      <section className="panel" style={{ marginTop: '1.5rem' }}>
        <div className="panel-heading">
          <div>
            <p className="eyebrow">BENCHMARK · PO-001 THROUGH PO-008</p>
            <h2>Auto-clear rule comparison (verified outcomes only)</h2>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '0.92rem',
            }}
          >
            <thead>
              <tr
                style={{
                  textAlign: 'left',
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                <th style={{ padding: '0.6rem' }}>Rule</th>
                <th style={{ padding: '0.6rem' }}>
                  Overall: Auto-clears / total
                </th>
                <th style={{ padding: '0.6rem' }}>
                  Overall: Incorrect clears / auto-clears
                </th>
                <th style={{ padding: '0.6rem' }}>
                  Scans: Auto-clears / total
                </th>
                <th style={{ padding: '0.6rem' }}>
                  Scans: Incorrect clears / auto-clears
                </th>
              </tr>
            </thead>
            <tbody>
              {ruleComparisons.map((row) => {
                const isActive = row.id === selectedRuleId
                return (
                  <tr
                    key={row.id}
                    style={{
                      borderBottom: '1px solid #f1f5f9',
                      backgroundColor: isActive ? '#f8fafc' : 'transparent',
                    }}
                  >
                    <td style={{ padding: '0.6rem' }}>
                      <strong>{row.label}</strong>
                      {isActive && (
                        <span
                          className="mini-badge success"
                          style={{ marginLeft: '0.5rem' }}
                        >
                          Active in queue
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '0.6rem' }}>
                      {formatRate(row.overall.autoClear)}
                    </td>
                    <td style={{ padding: '0.6rem' }}>
                      {formatRate(row.overall.incorrectClear)}
                    </td>
                    <td style={{ padding: '0.6rem' }}>
                      {formatRate(row.scans.autoClear)}
                    </td>
                    <td style={{ padding: '0.6rem' }}>
                      {formatRate(row.scans.incorrectClear)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <footer>
        Procurement review · Version-aware checks and verified-outcome scoring.
      </footer>
    </main>
  )
}