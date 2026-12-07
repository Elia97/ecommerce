export const CONSTRAINT = {
  productCode: 'product_code_unique',
  productSlug: 'product_translation_locale_slug_unique',
  productOfTranslation: 'product_translation_product_id_product_id_fk',
  sku: 'product_variant_sku_unique',
  productOfVariant: 'product_variant_product_id_product_id_fk',
  listOfPrice: 'price_price_list_id_price_list_id_fk',
  variantOfPrice: 'price_variant_id_product_variant_id_fk',
  categorySlug: 'category_translation_locale_slug_unique',
  categoryOfTranslation: 'category_translation_category_id_category_id_fk',
  productOfLink: 'product_category_product_id_product_id_fk',
  categoryOfLink: 'product_category_category_id_category_id_fk',
  productOfMeasurement: 'product_measurement_product_id_product_id_fk',
  sizeOfMeasurement: 'product_measurement_size_id_size_id_fk',
} as const

type ConstraintName = (typeof CONSTRAINT)[keyof typeof CONSTRAINT]

const UNIQUE_VIOLATION = '23505'
const FOREIGN_KEY_VIOLATION = '23503'

function fieldOf(error: unknown, field: 'code' | 'constraint'): unknown {
  return typeof error === 'object' && error !== null ? Reflect.get(error, field) : undefined
}

// neon-http lancia l'errore di Postgres nudo da `db.batch` e dentro `cause` di un DrizzleQueryError da `db.execute`.
function violatedConstraint(error: unknown): string | undefined {
  const source = fieldOf(error, 'code') === undefined && error instanceof Error ? error.cause : error
  const code = fieldOf(source, 'code')
  if (code !== UNIQUE_VIOLATION && code !== FOREIGN_KEY_VIOLATION) return undefined
  const constraint = fieldOf(source, 'constraint')
  return typeof constraint === 'string' ? constraint : undefined
}

function isKnown(outcomes: object, constraint: string): constraint is ConstraintName {
  return Object.hasOwn(outcomes, constraint)
}

export function outcomeOf<const T extends string>(error: unknown, outcomes: Partial<Record<ConstraintName, T>>): T {
  const constraint = violatedConstraint(error)
  const outcome = constraint !== undefined && isKnown(outcomes, constraint) ? outcomes[constraint] : undefined
  if (outcome === undefined) throw error
  return outcome
}
