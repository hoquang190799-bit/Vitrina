<script setup lang="ts">
import { SITE } from '#shared/catalog';
const { t } = useLocale();
const year = new Date().getFullYear();
</script>

<template>
  <footer class="border-t border-stone-200 bg-white/60">
    <div class="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-stone-500 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p class="font-bold text-stone-800">{{ SITE.name }}</p>
        <p>{{ t('footer.made') }}</p>
      </div>
      <nav class="flex flex-wrap gap-x-4 gap-y-2">
        <NuxtLink to="/legal/terms" class="hover:text-stone-900">{{ t('footer.terms') }}</NuxtLink>
        <NuxtLink to="/legal/privacy" class="hover:text-stone-900">{{ t('footer.privacy') }}</NuxtLink>
        <NuxtLink to="/legal/refunds" class="hover:text-stone-900">{{ t('footer.refunds') }}</NuxtLink>
        <a :href="`mailto:${SITE.contactEmail}`" class="hover:text-stone-900">{{ t('footer.contact') }}</a>
      </nav>
    </div>
    <p class="pb-6 text-center text-xs text-stone-400">© {{ year }} {{ SITE.legalName }}</p>
  </footer>
</template>
