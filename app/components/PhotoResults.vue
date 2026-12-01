<script setup lang="ts">
/* =============================================================
 * PhotoResults: the 3 photos of one generation
 * • Format tabs: Feed 4:5 · Cuadrada 1:1 · Historia 9:16
 * • Discount sticker on/off (drawn by the server, free to change)
 * • Download each photo
 * ============================================================= */
import type { ImageFormat, Job } from '#shared/types';

const props = defineProps<{ job: Job; compact?: boolean }>();
const { t, lang } = useLocale();

const format = ref<ImageFormat>('feed');
const showBadge = ref(true);
const loaded = ref<Record<number, boolean>>({});

const FORMATS: ImageFormat[] = ['feed', 'square', 'story'];
const ASPECT: Record<ImageFormat, string> = { feed: 'aspect-[4/5]', square: 'aspect-square', story: 'aspect-[9/16]' };

function src(index: number, download = false) {
  const params = new URLSearchParams({
    format: format.value,
    discount: String(showBadge.value && props.job.discount ? props.job.discount : 0),
    lang: lang.value,
  });
  if (!download) params.set('w', '720');
  else params.set('download', '1');
  return `/api/images/${props.job.id}/${index}?${params}`;
}

// Show a loading shimmer again whenever the image URL changes.
watch([format, showBadge, lang], () => (loaded.value = {}));
</script>

<template>
  <div>
    <!-- Controls -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="no-scrollbar flex gap-1 overflow-x-auto rounded-full bg-stone-100 p-1" role="tablist" :aria-label="t('studio.format')">
        <button
          v-for="f in FORMATS"
          :key="f"
          type="button"
          role="tab"
          :aria-selected="format === f"
          class="shrink-0 rounded-full px-4 py-2 text-sm font-bold transition"
          :class="format === f ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'"
          @click="format = f"
        >
          {{ t(`studio.formats.${f}`) }}
        </button>
      </div>

      <label v-if="job.discount" class="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-stone-700">
        <span class="relative inline-flex h-6 w-11 items-center rounded-full transition" :class="showBadge ? 'bg-rose-600' : 'bg-stone-300'">
          <input v-model="showBadge" type="checkbox" class="peer sr-only" />
          <span class="inline-block h-5 w-5 rounded-full bg-white shadow transition" :class="showBadge ? 'translate-x-5.5' : 'translate-x-0.5'" />
        </span>
        {{ t('studio.showBadge') }} (-{{ job.discount }}%)
      </label>
    </div>

    <p v-if="!job.paid" class="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
      {{ t('studio.watermarkNote') }}
    </p>

    <!-- Photos -->
    <div class="mt-4 grid gap-3" :class="compact ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-3'">
      <figure v-for="i in job.outputs" :key="i" class="overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
        <div class="relative bg-stone-100" :class="ASPECT[format]">
          <div v-if="!loaded[i - 1]" class="absolute inset-0 animate-pulse bg-linear-to-br from-stone-100 to-stone-200" />
          <img
            :src="src(i - 1)"
            :alt="`${t('nav.gallery')} ${i}`"
            class="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            @load="loaded[i - 1] = true"
          />
        </div>
        <a
          v-if="!compact"
          :href="src(i - 1, true)"
          download
          class="flex items-center justify-center gap-2 py-3 text-sm font-bold text-brand-700 hover:bg-brand-50"
        >
          <AppIcon name="download" class="h-4 w-4" /> {{ t('studio.download') }}
        </a>
      </figure>
    </div>
  </div>
</template>
