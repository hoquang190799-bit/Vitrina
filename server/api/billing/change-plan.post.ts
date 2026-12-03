/* =============================================================
 * POST /api/billing/change-plan { packId }
 * Switches the shop's monthly plan (Dodo's customer portal has no plan switch).
 *   Upgrade (Shop → Pro):   charges the price difference now (saved card);
 *                           the payment webhook then adds the extra credits (+50).
 *   Downgrade (Pro → Shop): switches now without a charge; the next renewal
 *                           bills the cheaper plan and adds its credits.
 * ============================================================= */
import { packById } from '#shared/catalog';
import { demoToolsEnabled, fail, requireUser } from '../../utils/auth';
import { dodoClient, dodoConfig, paymentsEnabled } from '../../utils/dodo';
import { db } from '../../utils/store';

export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const body = await readBody<{ packId?: string }>(event);
  const pack = packById(String(body?.packId ?? ''));
  if (!pack || pack.interval !== 'month') fail(400, 'BAD_PACK');

  const store = db(event);
  const billing = await store.getBilling(user.email);
  if (!billing?.subscriptionId || billing.status !== 'active') fail(404, 'NO_BILLING');
  const current = packById(billing.plan ?? '');
  if (current?.id === pack.id) return { ok: true, changed: false };
  const upgrade = !current || pack.credits > current.credits;

  if (!paymentsEnabled(event)) {
    if (!demoToolsEnabled(event)) fail(503, 'PAYMENTS_OFF');
    if (upgrade) await store.addCredits(user.email, pack.credits - (current?.credits ?? 0));
    await store.updateBilling(user.email, { plan: pack.id });
    return { ok: true, changed: true, upgrade };
  }

  try {
    await dodoClient(event).subscriptions.changePlan(billing.subscriptionId, {
      product_id: dodoConfig(event).products[pack.id],
      quantity: 1,
      effective_at: 'immediately',
      proration_billing_mode: upgrade ? 'difference_immediately' : 'do_not_bill',
      on_payment_failure: 'prevent_change',
    });
  } catch (err: any) {
    console.error('[billing] change plan error:', err?.status, err?.message);
    fail(502, 'PAYMENT_FAILED');
  }

  // Downgrade: no payment will come, so save the new plan now (the webhook confirms it too).
  if (!upgrade) await store.updateBilling(user.email, { plan: pack.id });
  return { ok: true, changed: true, upgrade };
});
