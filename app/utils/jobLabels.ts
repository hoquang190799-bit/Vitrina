/* Human-readable "model · background" label for a job (gallery). */
import { BACKGROUNDS, MODELS, PRESET_MODELS, type Localized } from '#shared/catalog';
import type { Job } from '#shared/types';

export function jobLabel(job: Job, loc: (v: Localized) => string, t: (key: string) => string): string {
  let model: string;
  if (job.modelId === 'upload') model = t('studio.uploadModel');
  else if (job.modelId.startsWith('preset:')) model = PRESET_MODELS.find((m) => `preset:${m.id}` === job.modelId)?.name ?? '';
  else model = loc(MODELS.find((m) => m.id === job.modelId)?.label ?? { es: '', en: '' });

  const bg = job.sceneId === 'upload'
    ? t('studio.uploadBackground')
    : loc(BACKGROUNDS.find((b) => b.id === job.sceneId)?.label ?? { es: '', en: '' });

  return [model, bg].filter(Boolean).join(' · ');
}
