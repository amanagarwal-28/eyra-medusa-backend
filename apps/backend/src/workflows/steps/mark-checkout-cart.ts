import { Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CHECKOUT_MARKER } from "../../modules/order-dispatch/order-integrity"

/**
 * Writes the cart's own id into its metadata. Medusa copies cart metadata onto
 * the order it becomes, which lets recovery tell an interrupted checkout's
 * leftover order from one made in the admin. Merged, so nothing else is lost.
 */
export const markCheckoutCartStep = createStep(
  "mark-checkout-cart",
  async (input: { cart_id: string }, { container }) => {
    const carts = container.resolve(Modules.CART)
    const [cart] = await carts.listCarts({ id: input.cart_id }, { select: ["id", "metadata"] })
    const metadata = cart?.metadata as Record<string, unknown> | null
    // Only new checkout orders should render the new invoice layout. Older
    // native Sale orders may already have a compare-at value on the line.
    if (cart && (metadata?.[CHECKOUT_MARKER] !== cart.id || metadata?.eyra_pricing_version !== 1)) {
      await carts.updateCarts(cart.id, { metadata: { [CHECKOUT_MARKER]: cart.id, eyra_pricing_version: 1 } })
    }
    return new StepResponse(true)
  }
)
