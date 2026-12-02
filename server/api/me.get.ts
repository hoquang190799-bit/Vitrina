/* GET /api/me: signed-in user + credit balance.
 * The app calls this every time it opens, so it's also where the login is
 * kept alive: if the session was last renewed more than a day ago, it is
 * re-issued for another 30 days (sliding expiration, see nuxt.config.ts). */
import type { MeResponse } from '#shared/types';
import { requireUser } from '../utils/auth';
import { db } from '../utils/store';

const RENEW_AFTER_MS = 24 * 60 * 60 * 1000; // renew at most once a day

export default defineEventHandler(async (event): Promise<MeResponse> => {
  const user = await requireUser(event);

  const session = await getUserSession(event);
  const lastRenewal = new Date(String(session.renewedAt || session.loggedInAt || 0)).getTime();
  if (!lastRenewal || Date.now() - lastRenewal > RENEW_AFTER_MS) {
    await replaceUserSession(event, {
      user: session.user!,
      loggedInAt: session.loggedInAt ?? new Date().toISOString(),
      renewedAt: new Date().toISOString(),
    });
  }

  return { user, account: await db(event).getAccount(user.email) };
});
