/* =============================================================
 * POST /api/webhooks/dodo   (Dodo dashboard → Developer → Webhooks)
 * Verifies the signature (Standard Webhooks) and:
 *   payment.succeeded → add the pack's credits (once per payment)
 *                       · one-time pack: on purchase
 *                       · monthly plan: on the first payment AND every renewal
 *                         (unused credits carry over)
 *                       · plan upgrade: the difference (e.g. 20 → 70 = +50)
 *   subscription.*    → save the plan's status (active, cancelled, renew date…)
 *   refund.succeeded  → remove those credits again
 * ============================================================= */
import { packById, type Pack } from '#shared/catalog';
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

  const type = String(payload.type || '');
  if (type === 'payment.succeeded') return onPayment(event, payload.data);
  if (type.startsWith('subscription.')) return onSubscription(event, payload.data);
  if (type === 'refund.succeeded' && payload.data?.payment_id) {
    await db(event).refundPayment(payload.data.payment_id); // removes the credits again (never below 0), once
  }
  return { ok: true };
});

async function onPayment(event: any, payment: any) {
  const store = db(event);
  const subscriptionId: string | null = payment.subscription_id || null;

  // Which product was paid for. Trust Dodo's data, not only our metadata.
  let productId: string = payment.product_cart?.[0]?.product_id ?? '';
  let quantity = Math.max(1, Number(payment.product_cart?.[0]?.quantity) || 1);
  let sub: any = null;
  if (subscriptionId) {
    try {
      sub = await dodoClient(event).subscriptions.retrieve(subscriptionId);
      productId = productId || sub.product_id;
      quantity = Math.max(1, Number(sub.quantity) || 1);
    } catch (err: any) {
      console.error('[dodo] could not load subscription', subscriptionId, err?.message);
      if (!productId) throw createError({ statusCode: 500, statusMessage: 'Retry later' }); // Dodo retries the webhook
    }
  }

  const pack = packById(packForProduct(event, productId) ?? '');
  const email = await findEmail(event, payment.metadata, sub?.metadata, subscriptionId, payment.customer?.email);
  if (!pack || !email) {
    console.error('[dodo] payment without a known pack/email:', payment.payment_id, productId);
    return { ok: true, ignored: true };
  }

  const before = await store.getBilling(email);
  let credits = pack.credits * quantity;

  // Plan change (e.g. Shop → Pro): only add the extra monthly credits, nothing on a downgrade.
  if (payment.charge_type === 'plan_change') {
    const old = packById(before?.plan ?? '');
    credits = Math.max(0, credits - (old && before?.subscriptionId === subscriptionId ? old.credits : 0));
  }

  // Remember the Dodo customer (for "Manage plan") and the plan that was paid for.
  await store.updateBilling(email, {
    customerId: payment.customer?.customer_id || before?.customerId || null,
    ...(subscriptionId && pack.interval === 'month'
      ? {
          subscriptionId,
          plan: pack.id,
          status: 'active',
          renewsAt: sub?.next_billing_date ?? before?.renewsAt ?? null,
          cancelAtPeriodEnd: Boolean(sub?.cancel_at_next_billing_date),
        }
      : {}),
  });

  if (credits <= 0) return { ok: true, credits: 0 };

  // Records the payment and adds credits in one step, at most once per payment_id (webhook retries are safe).
  const credited = await store.creditPayment({ paymentId: payment.payment_id, email, packId: pack.id, credits });
  if (!credited) return { ok: true, duplicate: true };
  console.info(`[dodo] +${credits} credits → ${email} (${payment.payment_id}, ${payment.charge_type || 'one-time'})`);
  return { ok: true };
}

async function onSubscription(event: any, s: any) {
  const store = db(event);
  if (!s?.subscription_id) return { ok: true, ignored: true };

  const pack: Pack | undefined = packById(packForProduct(event, s.product_id ?? '') ?? '');
  const email = await findEmail(event, s.metadata, null, s.subscription_id, s.customer?.email);
  if (!email) {
    console.error('[dodo] subscription without a known email:', s.subscription_id);
    return { ok: true, ignored: true };
  }

  const before = await store.getBilling(email);
  // An old subscription's late event must not overwrite a newer, active plan.
  if (before?.subscriptionId && before.subscriptionId !== s.subscription_id && before.status === 'active' && s.status !== 'active') {
    return { ok: true, ignored: true };
  }

  // An UPGRADE of the same subscription is saved by its payment (so the extra credits are computed
  // from the old plan). Downgrades and new subscriptions are saved right away.
  const oldPack = before?.subscriptionId === s.subscription_id ? packById(before?.plan ?? '') : undefined;
  const upgradePending = Boolean(oldPack && pack && pack.credits > oldPack.credits);
  await store.updateBilling(email, {
    customerId: s.customer?.customer_id || before?.customerId || null,
    subscriptionId: s.subscription_id,
    plan: upgradePending ? oldPack!.id : pack?.id ?? before?.plan ?? null,
    status: String(s.status || 'active'),
    renewsAt: s.next_billing_date ?? null,
    cancelAtPeriodEnd: Boolean(s.cancel_at_next_billing_date),
  });
  return { ok: true };
}

/** The shop's email: our checkout metadata first, then the saved subscription, then Dodo's customer email. */
async function findEmail(event: any, meta1: any, meta2: any, subscriptionId: string | null, customerEmail?: string) {
  const fromMeta = meta1?.email || meta2?.email;
  if (fromMeta) return String(fromMeta).toLowerCase();
  if (subscriptionId) {
    const saved = await db(event).findEmailBySubscription(subscriptionId);
    if (saved) return saved;
  }
  return customerEmail ? String(customerEmail).toLowerCase() : '';
}
