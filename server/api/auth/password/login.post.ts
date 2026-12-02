/* POST /api/auth/password/login { email, password } */
import { loginWithPassword, normalizeEmail } from '../../../utils/passwordAuth';

export default defineEventHandler(async (event) => {
  const body = await readBody<{ email?: string; password?: string }>(event);
  const email = normalizeEmail(body?.email);
  return { account: await loginWithPassword(event, email, String(body?.password ?? '')) };
});
