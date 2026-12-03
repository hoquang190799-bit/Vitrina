/* =============================================================
 * server/utils/dodo.ts: Dodo Payments (merchant of record)
 * -------------------------------------------------------------
 * Dodo charges the customer's card, handles local sales tax/VAT in each
 * country, and pays you out.
 * Products to create in the Dodo dashboard (prices must match PACKS):
 *   NUXT_DODO_PRODUCT_STARTER  one-time   US$9   (8 credits)
 *   NUXT_DODO_PRODUCT_SHOP     monthly    US$19  (20 credits / month)
 *   NUXT_DODO_PRODUCT_PRO      monthly    US$59  (70 credits / month)
 * ============================================================= */
import type { H3Event } from 'h3';
import DodoPayments from 'dodopayments';
import { PACKS, type PackId } from '#shared/catalog';

export function dodoConfig(event: H3Event) {
  const c = useRuntimeConfig(event);
  return {
    apiKey: String(c.dodoApiKey || ''),
    webhookKey: String(c.dodoWebhookKey || ''),
    environment: (c.dodoEnvironment === 'live_mode' ? 'live_mode' : 'test_mode') as 'live_mode' | 'test_mode',
    products: {
      starter: String(c.dodoProductStarter || ''),
      shop: String(c.dodoProductShop || ''),
      pro: String(c.dodoProductPro || ''),
    } as Record<PackId, string>,
  };
}

export function paymentsEnabled(event: H3Event): boolean {
  const c = dodoConfig(event);
  return Boolean(c.apiKey && PACKS.every((p) => c.products[p.id]));
}

export function dodoClient(event: H3Event) {
  const c = dodoConfig(event);
  return new DodoPayments({ bearerToken: c.apiKey, webhookKey: c.webhookKey || null, environment: c.environment });
}

/** Which pack a Dodo product id belongs to (the server trusts this, not metadata). */
export function packForProduct(event: H3Event, productId: string): PackId | null {
  const { products } = dodoConfig(event);
  return (Object.keys(products) as PackId[]).find((id) => products[id] && products[id] === productId) ?? null;
}
