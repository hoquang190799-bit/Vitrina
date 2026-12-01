/* GET /api/jobs/:id: job status (the browser polls this while the AI works) */
import type { Job } from '#shared/types';
import { fail, requireUser } from '../../utils/auth';
import { refreshJob } from '../../utils/jobs';
import { db } from '../../utils/store';

export default defineEventHandler(async (event): Promise<Job> => {
  const user = await requireUser(event);
  const job = await db(event).getJob(getRouterParam(event, 'id') ?? '');
  if (!job || job.email !== user.email) fail(404, 'NOT_FOUND');
  return refreshJob(event, job);
});
