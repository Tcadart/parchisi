import type { VariantId } from './rules'

/** Static rules docs in /public/rules.json (keyed by display id, e.g. classic). */
export const RULES_ASSET_URL = `${import.meta.env.BASE_URL}rules.json`

/** Map engine variant → rules document id in the static asset. */
export const VARIANT_RULES_DOC: Record<VariantId, string> = {
  regular: 'classic',
}

export type RulesSection = {
  heading: string
  items: string[]
}

export type RulesDoc = {
  id: string
  title: string
  subtitle?: string
  sections: RulesSection[]
}

export type RulesAsset = {
  defaultId: string
  variants: Record<string, RulesDoc>
}

export function rulesDocIdForVariant(variantId: VariantId): string {
  return VARIANT_RULES_DOC[variantId]
}
