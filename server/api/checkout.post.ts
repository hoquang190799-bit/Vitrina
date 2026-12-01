/* =============================================================
 * POST /api/checkout { packId, lang }
 * Creates a Dodo Payments checkout and returns its URL.
 * Credits are added ONLY by the webhook after the payment succeeds.
 * DEMO (no Dodo keys + demo tools on): adds the credits right away.
 * ============================================================= */
import { packById, SITE } from '#shared/catalog';
import { demoToolsEnabled, fail, requireUser } from '../utils/auth';
import { dodoClient, dodoConfig, paymentsEnabled } from '../utils/dodo';
import { db } from '../utils/store';

export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const body = await readBody<{ packId?: string; lang?: string }>(event);
  const pack = packById(String(body?.packId ?? ''));
  if (!pack) fail(400, 'BAD_PACK');

  if (!paymentsEnabled(event)) {
    if (!demoToolsEnabled(event)) fail(503, 'PAYMENTS_OFF');
    await db(event).addCredits(user.email, pack.credits); // simulated purchase for testing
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
