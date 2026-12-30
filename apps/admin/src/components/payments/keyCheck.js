/* "Do my keys work?" for the owner's own Razorpay / Stripe account.
 * A server with POST /api/admin/payments/provider/test answers directly. Without it, the only proof available is the real thing:
 * the shop's own checkout asks the provider to open a payment with the saved keys (nothing is charged), then the order is cancelled. */
import { api, listOf } from "../../lib/api";

const inStock = (v) => v?.stock === null || v?.stock === undefined || v.stock > 0;
const fail = (title, detail) => ({ ok: false, title, detail });

function explain(e, provider, currency) {
  const name = provider === "stripe" ? "Stripe" : "Razorpay";
  if (e?.code === "payment_gateway_unavailable") {
    if (/not reachable/i.test(e.message)) return fail(`We couldn't reach ${name}`, "So we don't know yet. Try again in a minute.");
    const keys = provider === "stripe" ? "Check the Secret key: copy it again from Stripe and save." : "Usually the Key Secret doesn't belong to the Key ID, or one is from Test mode and the other from Live. Copy both again and save.";
    const abroad = provider === "razorpay" && currency !== "INR" ? ` If they match, check that International Payments is switched on for ${currency} in Razorpay.` : "";
    return fail(`It didn't work: ${name} refused your keys`, keys + abroad);
  }
  if (e?.code === "payment_not_configured") return fail("No secret key is saved yet", "Paste it above and press Save changes.");
  if (e?.code === "sample_products" || e?.code === "demo_shop") return fail("Connect your own products first", "The check needs one real product, and this shop still shows samples.");
  if (e?.status === 429) return fail("Too many checks", "Wait a minute, then try again.");
  return fail("The check didn't run", e?.message || "Please try again.");
}

async function cancelByNumber(number) {
  try {
    const order = listOf(await api.orders({ status: "pending", page: 1, limit: 50 })).find((o) => o.number === number);
    if (!order) return false;
    await api.setOrderStatus(order.id, "cancelled");
    return true;
  } catch { return false; }
}

export async function checkKeys({ provider, currency }) {
  try {
    await api.testPaymentKeys();
    return { ok: true };
  } catch (e) {
    if (e?.status !== 404 && e?.status !== 405) return explain(e, provider, currency);
  }
  try {
    const product = listOf(await api.checkoutProducts()).find((p) => p.variants?.some(inStock));
    if (!product) return fail("The check didn't run", "It needs one product that is in stock.");
    const ref = `KEYCHECK-${Date.now().toString(36).toUpperCase()}`;
    const res = await api.checkoutOwnPayment({
      ref,
      items: [{ productId: product.id, variantId: product.variants.find(inStock).id, qty: 1 }],
      customer: { name: "Key check from admin (ignore)", phone: "0000000000" },
    });
    const cancelled = await cancelByNumber(res?.orderNumber);
    return { ok: true, order: res?.orderNumber, cancelled };
  } catch (e) {
    return explain(e, provider, currency);
  }
}
