/* POST /api/auth/password/register { email, password, confirm }
 * Creates an account (with its free try) and signs the user in. */
import { normalizeEmail, registerWithPassword } from '../../../utils/passwordAuth';

export default defineEventHandler(async (event) => {
  const body = await readBody<{ email?: string; password?: string; confirm?: string }>(event);
  const email = normalizeEmail(body?.email);
  const account = await registerWithPassword(event, email, String(body?.password ?? ''), String(body?.confirm ?? ''));
  return { account };
});
