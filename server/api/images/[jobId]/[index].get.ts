/* GET /api/images/:jobId/:index?format=feed|square|story&discount=20&lang=es&w=400&download=1
 * Returns the final JPEG: chosen format + optional discount badge.
 * Free (unpaid) generations ALWAYS get the watermark: enforced here on the server. */
import { MAX_DISCOUNT } from '#shared/catalog';
import type { ImageFormat } from '#shared/types';
import { fail, requireUser } from '../../../utils/auth';
import { renderPhoto } from '../../../utils/imaging';
import { db } from '../../../utils/store';

const FORMATS: ImageFormat[] = ['feed', 'square', 'story'];

export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const job = await db(event).getJob(getRouterParam(event, 'jobId') ?? '');
  const index = Number(getRouterParam(event, 'index'));
  if (!job || job.email !== user.email || !Number.isInteger(index)) fail(404, 'NOT_FOUND');

  const source = await db(event).getImage(job.id, index);
  if (!source) fail(404, 'NOT_FOUND');

  const q = getQuery(event);
  const format = FORMATS.includes(q.format as ImageFormat) ? (q.format as ImageFormat) : 'feed';
  const discount = q.discount === undefined ? job.discount : Math.round(Number(q.discount));
  const width = Number(q.w) > 0 ? Math.min(1080, Math.round(Number(q.w))) : undefined;

  const image = await renderPhoto(source, {
    format,
    discount: discount && discount >= 1 && discount <= MAX_DISCOUNT ? discount : null,
    watermarkText: job.paid ? null : q.lang === 'en' ? 'SAMPLE · VITRINA' : 'MUESTRA · VITRINA',
    width,
  });

  setHeader(event, 'Content-Type', 'image/jpeg');
  setHeader(event, 'Cache-Control', 'private, max-age=86400');
  if (q.download) {
    setHeader(event, 'Content-Disposition', `attachment; filename="vitrina-${format}-${job.id.slice(0, 8)}-${index + 1}.jpg"`);
  }
  return image;
});
