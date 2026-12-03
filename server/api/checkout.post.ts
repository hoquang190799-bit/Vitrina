/* =============================================================
 * POST /api/checkout { packId, lang }
 * Creates a Dodo Payments checkout and returns its URL.
 * Credits are added ONLY by the webhook after the payment succeeds.
 * Monthly plans: one active plan per account (change it via "Manage plan").
 * DEMO (no Dodo keys + demo tools on): adds the credits right away.
 * ============================================================= */
import { packById, SITE } from '#shared/catalog';
import { demoToolsEnabled, fail, requireUser } from '../utils/auth';
import { dodoClient, dodoConfig, paymentsEnabled } from '../utils/dodo';
import { db } from '../utils/store';

const LIVE_STATUSES = ['active', 'on_hold', 'past_due', 'pending', 'paused'];

export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const body = await readBody<{ packId?: string; lang?: string }>(event);
  const pack = packById(String(body?.packId ?? ''));
  if (!pack) fail(400, 'BAD_PACK');

  if (pack.interval === 'month') {
    const billing = await db(event).getBilling(user.email);
    if (billing?.status && LIVE_STATUSES.includes(billing.status)) fail(409, 'ALREADY_SUBSCRIBED');
  }

  if (!paymentsEnabled(event)) {
    if (!demoToolsEnabled(event)) fail(503, 'PAYMENTS_OFF');
    // Simulated purchase for testing.
    await db(event).addCredits(user.email, pack.credits);
    if (pack.interval === 'month') {
      await db(event).updateBilling(user.email, {
        subscriptionId: `demo_${Date.now()}`,
        plan: pack.id,
        status: 'active',
        renewsAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
        cancelAtPeriodEnd: false,
      });
    }
    return { url: `/checkout/success?demo=1&pack=${pack.id}` };
  }

  const siteUrl = String(useRuntimeConfig(event).public.siteUrl || getRequestURL(event).origin).replace(/\/$/, '');
  try {
    const session = await dodoClient(event).checkoutSessions.create({
      product_cart: [{ product_id: dodoConfig(event).products[pack.id], quantity: 1 }],
      customer: { email: user.email, name: user.name },
      return_url: `${siteUrl}/checkout/success?pack=${pack.id}`,
      metadata: { email: user.email, pack_id: pack.id, app: SITE.name },
      customization: { force_language: body?.lang === 'en' ? 'en' : 'es' },
    });
    if (!session.checkout_url) fail(502, 'PAYMENT_FAILED');
    return { url: session.checkout_url };
  } catch (err: any) {
    if (err?.statusMessage) throw err; // our own error from above
    console.error('[checkout] Dodo error:', err?.status, err?.message);
    fail(502, 'PAYMENT_FAILED');
  }
});
