/* GET /api/jobs: the user's generations, newest first (gallery) */
import type { Job } from '#shared/types';
import { requireUser } from '../../utils/auth';
import { db } from '../../utils/store';

export default defineEventHandler(async (event): Promise<Job[]> => {
  const user = await requireUser(event);
  return db(event).listJobs(user.email);
});
