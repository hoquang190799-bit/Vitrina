/* GET /api/me: signed-in user + credit balance */
import type { MeResponse } from '#shared/types';
import { requireUser } from '../utils/auth';
import { db } from '../utils/store';

export default defineEventHandler(async (event): Promise<MeResponse> => {
  const user = await requireUser(event);
  return { user, account: await db(event).getAccount(user.email) };
});
