/* POST /api/demo/credits { amount }  (testing only): add or remove test credits */
import { requireDemoTools, requireUser } from '../../utils/auth';
import { db } from '../../utils/store';

export default defineEventHandler(async (event) => {
  requireDemoTools(event);
  const user = await requireUser(event);
  const { amount } = await readBody<{ amount?: number }>(event);
  return { credits: await db(event).addCredits(user.email, Math.max(-1000, Math.min(1000, Math.round(Number(amount) || 10)))) };
});
