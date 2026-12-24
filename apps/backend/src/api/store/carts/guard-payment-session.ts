import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { COD_PROVIDER_ID } from "../../../modules/payment-snapshot/gateways/ids"
import { requiresSale } from "../../../utils/selling-price"
import { stalePriceMessage, type CartForPricing } from "../../../utils/stale-prices"
import { findStaleCartPricesWorkflow } from "../../../workflows/find-stale-cart-prices"

/** Native Store API sessions bypass EYRA's repricing and payment snapshot workflows.
 * Only COD and wallet settlement need this route for a Sale-protected cart. */
export async function guardPaymentSession(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart_payment_collection",
    fields: ["cart.id", "cart.items.variant.product.metadata"],
    filters: { payment_collection_id: req.params.id },
  })
  const cart = (data[0] as { cart?: CartForPricing } | undefined)?.cart
  if (!cart) return next()
  const protectedCart = requiresSale() || cart.items?.some((item) => requiresSale(item?.variant?.product?.metadata))
  if (!protectedCart) return next()

  if ((req.body as { provider_id?: string })?.provider_id !== COD_PROVIDER_ID) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Please start online payment from EYRA checkout.")
  }
  const { result: stale } = await findStaleCartPricesWorkflow(req.scope).run({ input: { cart_id: cart.id } })
  if (stale.length) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, stalePriceMessage(stale))
  // Direct COD sessions can skip the storefront's payment-mode workflow.
  await req.scope.resolve(Modules.CART).updateCarts(cart.id, { metadata: { eyra_pricing_version: 1 } })
  next()
}
