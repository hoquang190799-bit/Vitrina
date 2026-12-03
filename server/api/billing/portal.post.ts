/* =============================================================
 * POST /api/billing/portal { lang }
 * Opens Dodo's customer portal, where the shop can change or cancel its
 * monthly plan, update the card and download invoices.
 * ============================================================= */
import { demoToolsEnabled, fail, requireUser } from '../../utils/auth';
import { dodoClient, paymentsEnabled } from '../../utils/dodo';
import { db } from '../../utils/store';

export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const billing = await db(event).getBilling(user.email);

  if (!paymentsEnabled(event)) {
    if (!demoToolsEnabled(event)) fail(503, 'PAYMENTS_OFF');
    // Demo: "cancel" the simulated plan at the end of the period.
    if (billing?.plan) await db(event).updateBilling(user.email, { cancelAtPeriodEnd: !billing.cancelAtPeriodEnd });
    return { url: null };
  }

  if (!billing?.customerId) fail(404, 'NO_BILLING');

  const siteUrl = String(useRuntimeConfig(event).public.siteUrl || getRequestURL(event).origin).replace(/\/$/, '');
  try {
    const portal = await dodoClient(event).customers.customerPortal.create(billing.customerId, {
      return_url: `${siteUrl}/studio`,
    } as any);
    return { url: portal.link };
  } catch (err: any) {
    console.error('[billing] portal error:', err?.status, err?.message);
    fail(502, 'PAYMENT_FAILED');
  }
});
