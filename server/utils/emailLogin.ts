/* =============================================================
 * server/utils/emailLogin.ts: sign in with email + 6-digit code
 * -------------------------------------------------------------
 * Security rules:
 *   • code: 6 random digits, valid 10 minutes, max 5 wrong tries
 *   • only a SHA-256 hash (salted with the session secret) is stored
 *   • sending: 1 email per 60 s and max 5 per hour per address
 * ============================================================= */
import type { H3Event } from 'h3';
import { db, type LoginCode } from './store';

export const CODE_TTL_MS = 10 * 60_000;
export const RESEND_COOLDOWN_MS = 60_000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Cryptographically random 6-digit code. */
export function generateCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;
  return n.toString().padStart(6, '0');
}

async function hashCode(event: H3Event, email: string, code: string): Promise<string> {
  const secret = String((useRuntimeConfig(event).session as any)?.password || 'vitrina');
  const bytes = new TextEncoder().encode(`${secret}:${email}:${code}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function tooMany(retryAfterSeconds: number): never {
  throw createError({
    statusCode: 429,
    statusMessage: 'RATE_LIMITED',
    message: 'Please wait before requesting another code.',
    data: { retryAfter: retryAfterSeconds },
  });
}

/** Creates (or replaces) the code for this email, enforcing the send limits. Returns the plain code. */
export async function issueCode(event: H3Event, email: string): Promise<string> {
  const store = db(event);
  const now = Date.now();
  const previous = await store.getLoginCode(email);

  let windowStart = now;
  let sendsInWindow = 1;
  if (previous) {
    const sinceLast = now - new Date(previous.lastSentAt).getTime();
    if (sinceLast < RESEND_COOLDOWN_MS) tooMany(Math.ceil((RESEND_COOLDOWN_MS - sinceLast) / 1000));

    const windowAge = now - new Date(previous.windowStart).getTime();
    if (windowAge < 60 * 60_000) {
      if (previous.sendsInWindow >= MAX_SENDS_PER_HOUR) tooMany(Math.ceil((60 * 60_000 - windowAge) / 1000));
      windowStart = new Date(previous.windowStart).getTime();
      sendsInWindow = previous.sendsInWindow + 1;
    }
  }

  const code = generateCode();
  const record: LoginCode = {
    email,
    codeHash: await hashCode(event, email, code),
    expiresAt: new Date(now + CODE_TTL_MS).toISOString(),
    attempts: 0,
    lastSentAt: new Date(now).toISOString(),
    windowStart: new Date(windowStart).toISOString(),
    sendsInWindow,
  };
  await store.saveLoginCode(record);
  return code;
}

/** Checks the code. Throws CODE_INVALID / CODE_EXPIRED / TOO_MANY_ATTEMPTS. Deletes it when used. */
export async function verifyCode(event: H3Event, email: string, code: string): Promise<void> {
  const store = db(event);
  const record = await store.getLoginCode(email);
  const fail = (statusMessage: string) => {
    throw createError({ statusCode: 400, statusMessage, message: statusMessage });
  };

  if (!record) fail('CODE_INVALID');
  if (new Date(record!.expiresAt).getTime() < Date.now()) fail('CODE_EXPIRED');
  if (record!.attempts >= MAX_ATTEMPTS) fail('TOO_MANY_ATTEMPTS');

  const matches = (await hashCode(event, email, code)) === record!.codeHash;
  if (!matches) {
    // Count the wrong try. The code stays (with its send limits) until it expires.
    await store.saveLoginCode({ ...record!, attempts: record!.attempts + 1 });
    fail(record!.attempts + 1 >= MAX_ATTEMPTS ? 'TOO_MANY_ATTEMPTS' : 'CODE_INVALID');
  }

  // Used once: expire it now, but keep the row so the hourly send limit still applies.
  await store.saveLoginCode({ ...record!, codeHash: 'used', expiresAt: new Date(0).toISOString() });
}
