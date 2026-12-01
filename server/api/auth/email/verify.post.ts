/* POST /api/auth/email/verify { email, code }
 * Checks the 6-digit code and signs the user in.
 * Same email as a Google account = same Vitrina account (credits are shared). */
import { fail } from '../../../utils/auth';
import { EMAIL_PATTERN, verifyCode } from '../../../utils/emailLogin';
import { db } from '../../../utils/store';

export default defineEventHandler(async (event) => {
  const body = await readBody<{ email?: string; code?: string }>(event);
  const email = String(body?.email ?? '').trim().toLowerCase();
  const code = String(body?.code ?? '').replace(/\D/g, '');
  if (!EMAIL_PATTERN.test(email)) fail(400, 'BAD_EMAIL');
  if (code.length !== 6) fail(400, 'CODE_INVALID');

  await verifyCode(event, email, code);

  await setUserSession(event, {
    user: { email, name: email.split('@')[0]!, provider: 'email' },
    loggedInAt: new Date().toISOString(),
  });
  // Creates the account (with its free try) if new. A name/photo saved from Google is kept.
  return { account: await db(event).upsertProfile({ email, provider: 'email' }) };
});
