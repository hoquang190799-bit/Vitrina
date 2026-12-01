/* POST /api/auth/email/send { email, lang }
 * Emails a 6-digit sign-in code (valid 10 minutes).
 * Without Resend in development, the code is printed in the terminal and
 * returned as `devCode` so you can test without sending real emails. */
import { demoToolsEnabled, fail } from '../../../utils/auth';
import { emailConfigured, loginCodeEmail, sendEmail } from '../../../utils/email';
import { EMAIL_PATTERN, RESEND_COOLDOWN_MS, issueCode } from '../../../utils/emailLogin';

export default defineEventHandler(async (event) => {
  const body = await readBody<{ email?: string; lang?: string }>(event);
  const email = String(body?.email ?? '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 200) fail(400, 'BAD_EMAIL');
  const lang = body?.lang === 'en' ? 'en' : 'es';

  const canSend = emailConfigured(event);
  const devMode = !canSend && demoToolsEnabled(event);
  if (!canSend && !devMode) fail(503, 'EMAIL_OFF');

  const code = await issueCode(event, email);

  if (devMode) {
    console.info(`[email-login] DEV code for ${email}: ${code}`);
    return { ok: true, cooldown: RESEND_COOLDOWN_MS / 1000, devCode: code };
  }

  await sendEmail(event, { to: email, ...loginCodeEmail(code, lang) });
  return { ok: true, cooldown: RESEND_COOLDOWN_MS / 1000 };
});
