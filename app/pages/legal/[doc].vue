<script setup lang="ts">
/* /legal/terms · /legal/privacy · /legal/refunds */
import { SITE } from '#shared/catalog';
import { LEGAL } from '~/i18n/legal';

const route = useRoute();
const { lang } = useLocale();

const key = computed(() => String(route.params.doc) as 'terms' | 'privacy' | 'refunds');
const doc = computed(() => LEGAL[lang.value][key.value]);
if (!LEGAL.es[key.value]) throw createError({ statusCode: 404, statusMessage: 'Not found' });

const fill = (text: string) =>
  text.replaceAll('{name}', SITE.name).replaceAll('{legal}', SITE.legalName).replaceAll('{email}', SITE.contactEmail);

useSeoMeta({ title: () => `${doc.value.title} · ${SITE.name}` });
</script>

<template>
  <article class="mx-auto max-w-3xl px-4 py-12">
    <h1 class="text-3xl font-extrabold tracking-tight">{{ doc.title }}</h1>
    <p class="mt-1 text-sm text-stone-500">{{ doc.updated }}</p>
    <section v-for="s in doc.sections" :key="s.h" class="mt-8">
      <h2 class="text-lg font-bold">{{ s.h }}</h2>
      <p class="mt-2 leading-relaxed text-stone-700">{{ fill(s.p) }}</p>
    </section>
  </article>
</template>
