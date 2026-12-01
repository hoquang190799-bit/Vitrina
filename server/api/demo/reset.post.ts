/* POST /api/demo/reset  (testing only): back to a brand-new account */
import { requireDemoTools, requireUser } from '../../utils/auth';
import { db } from '../../utils/store';

export default defineEventHandler(async (event) => {
  requireDemoTools(event);
  const user = await requireUser(event);
  return { account: await db(event).resetAccount(user.email) };
});
