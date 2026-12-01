<script setup lang="ts">
/* "Mis fotos": every generation, newest first. Tap one to see/download it. */
import { MODELS, SCENES } from '#shared/catalog';
import type { Job } from '#shared/types';

definePageMeta({ middleware: 'auth' });

const { t, loc, lang } = useLocale();
useSeoMeta({ title: () => t('gallery.title'), robots: 'noindex' });

const { data: jobs, pending } = await useFetch<Job[]>('/api/jobs', { default: () => [] });
const openId = ref<string | null>(null);

const label = (job: Job) =>
  [loc(MODELS.find((m) => m.id === job.modelId)?.label ?? { es: '', en: '' }), loc(SCENES.find((s) => s.id === job.sceneId)?.label ?? { es: '', en: '' })]
    .filter(Boolean)
    .join(' · ');

const date = (iso: string) =>
  new Date(iso).toLocaleDateString(lang.value === 'es' ? 'es' : 'en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
</script>

<template>
  <div class="mx-auto max-w-4xl px-4 py-8">
    <h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{{ t('gallery.title') }}</h1>

    <p v-if="pending" class="mt-8 text-stone-500">{{ t('common.loading') }}</p>

    <div v-else-if="!jobs.length" class="card mt-8 flex flex-col items-center px-6 py-14 text-center">
      <AppIcon name="image" class="h-12 w-12 text-stone-300" />
      <p class="mt-3 text-stone-600">{{ t('gallery.empty') }}</p>
      <NuxtLink to="/studio" class="btn mt-5 bg-brand-600 text-white hover:bg-brand-700">
        <AppIcon name="sparkles" class="h-5 w-5" /> {{ t('gallery.emptyCta') }}
      </NuxtLink>
    </div>

    <ul v-else class="mt-6 space-y-4">
      <li v-for="job in jobs" :key="job.id" class="card p-4">
        <button type="button" class="flex w-full items-center justify-between gap-3 text-left" @click="openId = openId === job.id ? null : job.id">
          <span>
            <span class="block font-bold">{{ label(job) }}</span>
            <span class="block text-xs text-stone-500">
              {{ date(job.createdAt) }}
              <template v-if="job.discount"> · -{{ job.discount }}%</template>
              <template v-if="!job.paid"> · {{ t('gallery.free') }}</template>
            </span>
          </span>
          <span v-if="job.status === 'processing'" class="text-xs font-semibold text-amber-600">{{ t('gallery.processing') }}</span>
          <span v-else-if="job.status === 'failed'" class="text-xs font-semibold text-rose-600">{{ t('gallery.failed') }}</span>
          <AppIcon v-else name="chevronDown" class="h-5 w-5 text-stone-400 transition" :class="openId === job.id && 'rotate-180'" />
        </button>

        <div v-if="job.status === 'completed'" class="mt-4">
          <PhotoResults :job="job" :compact="openId !== job.id" />
        </div>
      </li>
    </ul>
  </div>
</template>
