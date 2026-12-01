<script setup lang="ts">
/* Pricing cards: on the landing page (with the free card) and inside the buy modal. */
import { PACKS, PHOTOS_PER_GENERATION } from '#shared/catalog';

const props = defineProps<{ showFree?: boolean }>();
const { t } = useLocale();
const { buy, buying, error } = useBuyModal();

const usd = (n: number) => `US$${n % 1 === 0 ? n : n.toFixed(2)}`;
const perPhoto = (price: number, credits: number) => `US$${(price / (credits * PHOTOS_PER_GENERATION)).toFixed(2)}`;
</script>

<template>
  <div>
    <div class="grid gap-4" :class="props.showFree ? 'md:grid-cols-3' : 'sm:grid-cols-2'">
      <!-- Free -->
      <div v-if="props.showFree" class="card flex flex-col p-6">
        <p class="text-sm font-bold uppercase tracking-wide text-stone-500">{{ t('pricing.free') }}</p>
        <p class="mt-2 text-4xl font-extrabold">US$0</p>
        <p class="mt-1 text-sm text-stone-500">{{ t('pricing.freeDesc') }}</p>
        <ul class="mt-5 flex-1 space-y-2 text-sm">
          <li class="flex gap-2"><AppIcon name="check" class="h-5 w-5 text-brand-600" />{{ t('pricing.photos', { n: PHOTOS_PER_GENERATION }) }}</li>
          <li class="flex gap-2"><AppIcon name="check" class="h-5 w-5 text-brand-600" />{{ t('pricing.allScenes') }}</li>
        </ul>
        <NuxtLink to="/studio" class="btn mt-6 bg-stone-100 text-stone-900 hover:bg-stone-200">{{ t('pricing.start') }}</NuxtLink>
      </div>

      <!-- Paid packs -->
      <div
        v-for="pack in PACKS"
        :key="pack.id"
        class="card relative flex flex-col p-6"
        :class="pack.highlight && 'ring-2 ring-brand-500'"
      >
        <span v-if="pack.highlight" class="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-1 text-xs font-bold text-white">
          {{ t('pricing.popular') }}
        </span>
        <p class="text-sm font-bold uppercase tracking-wide text-stone-500">{{ t(`pricing.${pack.id}`) }}</p>
        <p class="mt-2 text-4xl font-extrabold">{{ usd(pack.priceUsd) }}</p>
        <p class="mt-1 text-sm text-stone-500">{{ t('pricing.oneTime') }}</p>
        <ul class="mt-5 flex-1 space-y-2 text-sm">
          <li class="flex gap-2">
            <AppIcon name="check" class="h-5 w-5 text-brand-600" />
            <span><strong>{{ t('pricing.credits', { n: pack.credits }) }}</strong> = {{ t('pricing.photos', { n: pack.credits * PHOTOS_PER_GENERATION }) }}</span>
          </li>
          <li class="flex gap-2"><AppIcon name="check" class="h-5 w-5 text-brand-600" />{{ t('pricing.noWatermark') }}</li>
          <li class="flex gap-2"><AppIcon name="check" class="h-5 w-5 text-brand-600" />{{ t('pricing.allScenes') }}</li>
          <li class="flex gap-2 text-stone-500"><AppIcon name="tag" class="h-5 w-5" />{{ t('pricing.perPhoto', { price: perPhoto(pack.priceUsd, pack.credits) }) }}</li>
        </ul>
        <button
          type="button"
          :disabled="!!buying"
          class="btn mt-6 text-white"
          :class="pack.highlight ? 'bg-brand-600 hover:bg-brand-700' : 'bg-stone-900 hover:bg-stone-800'"
          @click="buy(pack.id)"
        >
          <AppIcon :name="buying === pack.id ? 'refresh' : 'card'" class="h-5 w-5" :class="buying === pack.id && 'animate-spin'" />
          {{ t('pricing.buy') }}
        </button>
      </div>
    </div>
    <p v-if="error" role="alert" class="mt-4 text-center text-sm font-medium text-rose-600">{{ error }}</p>
    <p class="mt-4 text-center text-xs text-stone-500">{{ t('pricing.taxNote') }}</p>
  </div>
</template>
