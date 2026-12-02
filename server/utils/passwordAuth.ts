/* =============================================================
 * server/utils/passwordAuth.ts: sign up / sign in with email + password
 * -------------------------------------------------------------
 * • Passwords are stored as scrypt hashes (nuxt-auth-utils hashPassword).
 * • 5 wrong passwords → the account is locked for 15 minutes.
 * • Emails are NOT verified yet (no code is sent). Because of that, when
 *   someone signs in with Google (Google DOES prove the email), any
 *   password set on that email is removed, so a stranger who registered
 *   that address first can't keep access to the real owner's account.
 * ============================================================= */
import type { H3Event } from 'h3';
import { fail } from './auth';
import { db } from './store';

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60_000;

export function normalizeEmail(raw: unknown): string {
  const email = String(raw ?? '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 200) fail(400, 'BAD_EMAIL');
  return email;
}

function checkPassword(password: string) {
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) fail(400, 'WEAK_PASSWORD');
}

async function startSession(event: H3Event, email: string) {
  await setUserSession(event, {
    user: { email, name: email.split('@')[0]!, provider: 'email' },
    loggedInAt: new Date().toISOString(),
  });
}

/** Creates a new account. Fails with EMAIL_TAKEN if the email already has an account. */
export async function registerWithPassword(event: H3Event, email: string, password: string, confirm: string) {
  checkPassword(password);
  if (password !== confirm) fail(400, 'PASSWORD_MISMATCH');

  const store = db(event);
  // Any existing account (password or Google) → sign in instead; never overwrite it.
  if (await store.getCredentials(email)) fail(409, 'EMAIL_TAKEN');

  const account = await store.upsertProfile({ email, provider: 'email' }); // includes the free try
  await store.updateCredentials(email, { passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null });
  await startSession(event, email);
  return account;
}

/** Signs in. Same error for "no account" and "wrong password" so emails can't be probed. */
export async function loginWithPassword(event: H3Event, email: string, password: string) {
  const store = db(event);
  const creds = await store.getCredentials(email);

  if (creds?.lockedUntil && new Date(creds.lockedUntil).getTime() > Date.now()) fail(429, 'TOO_MANY_ATTEMPTS');
  if (!creds?.passwordHash) fail(401, 'INVALID_CREDENTIALS');

  if (!(await verifyPassword(creds.passwordHash, password))) {
    const failed = (creds.failedLogins ?? 0) + 1;
    await store.updateCredentials(email, {
      failedLogins: failed >= MAX_FAILED ? 0 : failed,
      lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MS).toISOString() : null,
    });
    fail(failed >= MAX_FAILED ? 429 : 401, failed >= MAX_FAILED ? 'TOO_MANY_ATTEMPTS' : 'INVALID_CREDENTIALS');
  }

  await store.updateCredentials(email, { failedLogins: 0, lockedUntil: null });
  await startSession(event, email);
  return store.upsertProfile({ email, provider: 'email' });
}
