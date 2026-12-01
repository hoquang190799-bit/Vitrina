/* =============================================================
 * server/utils/dodo.ts: Dodo Payments (merchant of record)
 * -------------------------------------------------------------
 * Dodo charges the customer's card, handles local sales tax/VAT in each country,
 * and pays you out. We sell ONE-TIME credit packs (no subscription).
 * Setup: create 2 one-time products in the Dodo dashboard and put
 * their IDs in DODO_PRODUCT_STARTER / DODO_PRODUCT_PRO.
 * ============================================================= */
import type { H3Event } from 'h3';
import DodoPayments from 'dodopayments';
import type { PackId } from '#shared/catalog';

export function dodoConfig(event: H3Event) {
  const c = useRuntimeConfig(event);
  return {
    apiKey: String(c.dodoApiKey || ''),
    webhookKey: String(c.dodoWebhookKey || ''),
    environment: (c.dodoEnvironment === 'live_mode' ? 'live_mode' : 'test_mode') as 'live_mode' | 'test_mode',
    products: { starter: String(c.dodoProductStarter || ''), pro: String(c.dodoProductPro || '') } as Record<PackId, string>,
  };
}

export function paymentsEnabled(event: H3Event): boolean {
  const c = dodoConfig(event);
  return Boolean(c.apiKey && c.products.starter && c.products.pro);
}

export function dodoClient(event: H3Event) {
  const c = dodoConfig(event);
  return new DodoPayments({ bearerToken: c.apiKey, webhookKey: c.webhookKey || null, environment: c.environment });
}

/** Which pack a Dodo product id belongs to (the server trusts this, not metadata). */
export function packForProduct(event: H3Event, productId: string): PackId | null {
  const { products } = dodoConfig(event);
  if (productId === products.starter) return 'starter';
  if (productId === products.pro) return 'pro';
  return null;
}
