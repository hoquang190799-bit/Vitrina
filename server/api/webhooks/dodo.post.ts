/* =============================================================
 * POST /api/webhooks/dodo   (Dodo dashboard → Developer → Webhooks)
 * Verifies the signature (Standard Webhooks) and:
 *   payment.succeeded → add the pack's credits (once per payment)
 *   refund.succeeded  → remove those credits again
 * ============================================================= */
import { packById } from '#shared/catalog';
import { dodoClient, dodoConfig, packForProduct } from '../../utils/dodo';
import { db } from '../../utils/store';

export default defineEventHandler(async (event) => {
  const { webhookKey } = dodoConfig(event);
  if (!webhookKey) throw createError({ statusCode: 503, statusMessage: 'Webhook key not configured' });

  const rawBody = (await readRawBody(event, 'utf8')) ?? '';
  const headers = {
    'webhook-id': getHeader(event, 'webhook-id') ?? '',
    'webhook-signature': getHeader(event, 'webhook-signature') ?? '',
    'webhook-timestamp': getHeader(event, 'webhook-timestamp') ?? '',
  };

  let payload: any;
  try {
    payload = dodoClient(event).webhooks.unwrap(rawBody, { headers, key: webhookKey });
  } catch {
    throw createError({ statusCode: 401, statusMessage: 'Invalid signature' });
  }

  if (payload.type === 'payment.succeeded') {
    const payment = payload.data;

    // Trust the product that was actually paid for, not only the metadata.
    const item = payment.product_cart?.[0];
    const pack = packById(packForProduct(event, item?.product_id ?? '') ?? '');
    const email = String(payment.metadata?.email || payment.customer?.email || '').toLowerCase();
    if (!pack || !email) {
      console.error('[dodo] payment without a known pack/email:', payment.payment_id, item?.product_id);
      return { ok: true, ignored: true };
    }

    const credits = pack.credits * Math.max(1, Number(item?.quantity) || 1);
    // Records the payment and adds credits in one step, at most once per payment_id (webhook retries are safe).
    const credited = await db(event).creditPayment({ paymentId: payment.payment_id, email, packId: pack.id, credits });
    if (!credited) return { ok: true, duplicate: true };
    console.info(`[dodo] +${credits} credits → ${email} (${payment.payment_id})`);
  }

  if (payload.type === 'refund.succeeded' && payload.data?.payment_id) {
    await db(event).refundPayment(payload.data.payment_id); // removes the credits again (never below 0), once
  }

  return { ok: true };
});
