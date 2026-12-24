/** The global switch protects the entire shop during migration. A product can
 * also require a Sale list independently, including after a global rollback. */
export function requiresSale(metadata?: Record<string, unknown> | null): boolean {
  return process.env.EYRA_REQUIRE_SALE_PRICES === "true" ||
    metadata?.eyra_require_sale === true || metadata?.eyra_require_sale === "true"
}

export type CalculatedPrice = {
  calculated_amount?: unknown
  original_amount?: unknown
  currency_code?: string | null
  calculated_price?: { price_list_id?: string | null; price_list_type?: string | null } | null
}

/** Medusa resolves list status, dates, rules and quantity before returning this pair. */
export function sellingPrice(value: CalculatedPrice | null | undefined, required: boolean) {
  const price = Number(value?.calculated_amount)
  const mrp = Number(value?.original_amount)
  if (!Number.isFinite(price) || price <= 0 || value?.currency_code?.toLowerCase() !== "inr") return null
  const sale = value.calculated_price?.price_list_type === "sale" && !!value.calculated_price.price_list_id
  if (required && !sale) return null
  if (sale && (!Number.isFinite(mrp) || mrp < price)) return null
  return { price, mrp: sale ? mrp : price }
}
