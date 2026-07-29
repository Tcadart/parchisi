import { useEffect, useState } from 'react'
import type { VariantId } from '../game/rules'
import {
  RULES_ASSET_URL,
  rulesDocIdForVariant,
  type RulesAsset,
  type RulesDoc,
} from '../game/rulesDocs'

type Props = {
  variantId?: VariantId
  onClose: () => void
}

export default function RulesInfo({
  variantId = 'regular',
  onClose,
}: Props) {
  const [doc, setDoc] = useState<RulesDoc | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const docId = rulesDocIdForVariant(variantId)

    fetch(RULES_ASSET_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`Could not load rules (${res.status})`)
        return res.json() as Promise<RulesAsset>
      })
      .then((asset) => {
        if (cancelled) return
        const next = asset.variants[docId] ?? asset.variants[asset.defaultId]
        if (!next) throw new Error('Rules document not found')
        setDoc(next)
        setError(null)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load rules')
      })

    return () => {
      cancelled = true
    }
  }, [variantId])

  return (
    <div
      className="settings-overlay"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="settings-dialog rules-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="settings-dialog-header">
          <h2 id="rules-title" className="settings-dialog-title">
            {doc?.title ?? 'Rules'}
          </h2>
          <button
            type="button"
            className="settings-close-btn"
            onClick={onClose}
            aria-label="Close rules"
          >
            ×
          </button>
        </div>

        {error ? (
          <p className="rules-status rules-status--error">{error}</p>
        ) : doc === null ? (
          <p className="rules-status">Loading rules…</p>
        ) : (
          <div className="rules-body">
            {doc.subtitle ? (
              <p className="rules-subtitle">{doc.subtitle}</p>
            ) : null}
            {doc.sections.map((section) => (
              <section key={section.heading} className="rules-section">
                <h3 className="rules-section-heading">{section.heading}</h3>
                <ul className="rules-list">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <button type="button" className="play-btn settings-done-btn" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  )
}
