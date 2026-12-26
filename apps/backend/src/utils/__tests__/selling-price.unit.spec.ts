import { sellingPrice } from "../selling-price"
import { findStalePriceLines } from "../stale-prices"

const sale = {
  currency_code: "inr", original_amount: 2999, calculated_amount: 1399,
  calculated_price: { price_list_id: "plist_1", price_list_type: "sale" },
}
const base = { currency_code: "inr", original_amount: 2999, calculated_amount: 2999 }
const line = {
  id: "line", variant_id: "variant", title: "Ring", unit_price: 1399,
  compare_at_unit_price: 2999, variant: { product: { metadata: { eyra_require_sale: true } } },
}

describe("Sale price policy", () => {
  it("uses the two native amounts and allows an explicitly equal Sale price", () => {
    expect(sellingPrice(sale, true)).toEqual({ price: 1399, mrp: 2999 })
    expect(sellingPrice({ ...sale, calculated_amount: 2999 }, true)).toEqual({ price: 2999, mrp: 2999 })
    expect(sellingPrice(base, false)).toEqual({ price: 2999, mrp: 2999 })
  })

  it("rejects fallback, overrides, wrong currency, invalid amounts and missing lists", () => {
    for (const value of [null, base, { ...sale, currency_code: "usd" }, { ...sale, original_amount: null },
      { ...sale, calculated_amount: 0 }, { ...sale, original_amount: 1200 },
      { ...sale, calculated_price: { price_list_type: "override", price_list_id: "override" } }]) {
      expect(sellingPrice(value, true)).toBeNull()
    }
  })

  it("blocks a cart already repriced to MRP and detects changes to MRP alone", () => {
    const cart = { id: "cart", items: [line] }
    expect(findStalePriceLines(cart, { line: sale })).toEqual([])
    expect(findStalePriceLines({ ...cart, items: [{ ...line, unit_price: 2999 }] }, { line: base }))
      .toMatchObject([{ current_price: null }])
    expect(findStalePriceLines(cart, { line: { ...sale, original_amount: 3200 } }))
      .toMatchObject([{ current_price: 1399, compare_at_unit_price: 3200 }])
    expect(findStalePriceLines({ ...cart, items: [{ ...line, is_custom_price: true }] }, {}))
      .toMatchObject([{ current_price: null }])
    expect(findStalePriceLines({ ...cart, items: [{ ...line, variant_sku: "EYRA-TOTE", unit_price: 0 }] }, {}))
      .toEqual([])
  })
})
