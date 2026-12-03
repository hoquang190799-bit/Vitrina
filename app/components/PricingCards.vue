<script setup lang="ts">
/* Pricing cards: on the landing page (with the free card) and inside the buy modal.
 * One-time pack + 2 monthly plans. A shop with an active plan sees "Your plan" + "Manage plan". */
import { PACKS, PHOTOS_PER_GENERATION, type Pack } from '#shared/catalog';

const props = defineProps<{ showFree?: boolean }>();
const { t, lang } = useLocale();
const { buy, manage, buying, error } = useBuyModal();
const { account } = useAccount();

const usd = (n: number) => `US$${n % 1 === 0 ? n : n.toFixed(2)}`;
const perPhoto = (price: number, credits: number) => `US$${(price / (credits * PHOTOS_PER_GENERATION)).toFixed(2)}`;

const LIVE = ['active', 'on_hold', 'past_due', 'pending', 'paused'];
const sub = computed(() => {
  const s = account.value?.subscription;
  return s && LIVE.includes(s.status) ? s : null;
});
const isCurrent = (p: Pack) => sub.value?.plan === p.id;
const renewDate = computed(() =>
  sub.value?.renewsAt
    ? new Date(sub.value.renewsAt).toLocaleDateString(lang.value === 'en' ? 'en-US' : 'es-CL', { day: 'numeric', month: 'long' })
    : ''
);
</script>

<template>
  <div>
    <!-- Current plan banner -->
    <div v-if="sub" class="card mb-5 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
      <p>
        <strong>{{ t('pricing.yourPlan') }}: {{ t(`pricing.${sub.plan}`) }}</strong>
        <span class="text-stone-500">
          ·
          {{
            sub.status !== 'active'
              ? t('pricing.planProblem')
              : sub.cancelAtPeriodEnd
                ? t('pricing.endsOn', { date: renewDate })
                : t('pricing.renewsOn', { date: renewDate })
          }}
        </span>
      </p>
      <button type="button" class="btn bg-stone-100 px-4 py-2 text-sm text-stone-900 hover:bg-stone-200" :disabled="!!buying" @click="manage">
        <AppIcon :name="buying === 'manage' ? 'refresh' : 'card'" class="h-4 w-4" :class="buying === 'manage' && 'animate-spin'" />
        {{ t('pricing.manage') }}
      </button>
    </div>

    <div class="grid gap-4" :class="props.showFree ? 'sm:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'">
      <!-- Free -->
      <div v-if="props.showFree" class="card flex flex-col p-6">
        <p class="text-sm font-bold uppercase tracking-wide text-stone-500">{{ t('pricing.free') }}</p>
        <p class="mt-2 text-4xl font-extrabold">US$0</p>
        <p class="mt-1 text-sm text-stone-500">{{ t('pricing.freeDesc') }}</p>
        <ul class="mt-5 flex-1 space-y-2 text-sm">
          <li class="flex gap-2"><AppIcon name="check" class="h-5 w-5 shrink-0 text-brand-600" />{{ t('pricing.photos', { n: PHOTOS_PER_GENERATION }) }}</li>
          <li class="flex gap-2"><AppIcon name="check" class="h-5 w-5 shrink-0 text-brand-600" />{{ t('pricing.allScenes') }}</li>
        </ul>
        <NuxtLink to="/studio" class="btn mt-6 bg-stone-100 text-stone-900 hover:bg-stone-200">{{ t('pricing.start') }}</NuxtLink>
      </div>

      <!-- Paid packs / plans -->
      <div
        v-for="pack in PACKS"
        :key="pack.id"
        class="card relative flex flex-col p-6"
        :class="(isCurrent(pack) || (!sub && pack.highlight)) && 'ring-2 ring-brand-500'"
      >
        <span
          v-if="isCurrent(pack) || (!sub && pack.highlight)"
          class="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-1 text-xs font-bold text-white"
        >
          {{ isCurrent(pack) ? t('pricing.yourPlan') : t('pricing.popular') }}
        </span>
        <p class="text-sm font-bold uppercase tracking-wide text-stone-500">{{ t(`pricing.${pack.id}`) }}</p>
        <p class="mt-2 text-4xl font-extrabold">
          {{ usd(pack.priceUsd) }}<span v-if="pack.interval === 'month'" class="text-base font-semibold text-stone-500">{{ t('pricing.perMonth') }}</span>
        </p>
        <p class="mt-1 text-sm text-stone-500">{{ pack.interval === 'month' ? t('pricing.monthly') : t('pricing.oneTime') }}</p>
        <ul class="mt-5 flex-1 space-y-2 text-sm">
          <li class="flex gap-2">
            <AppIcon name="check" class="h-5 w-5 shrink-0 text-brand-600" />
            <span>
              <strong>{{ t(pack.interval === 'month' ? 'pricing.creditsMonth' : 'pricing.credits', { n: pack.credits }) }}</strong>
              = {{ t('pricing.photos', { n: pack.credits * PHOTOS_PER_GENERATION }) }}
            </span>
          </li>
          <li class="flex gap-2"><AppIcon name="check" class="h-5 w-5 shrink-0 text-brand-600" />{{ t('pricing.noWatermark') }}</li>
          <li class="flex gap-2">
            <AppIcon name="check" class="h-5 w-5 shrink-0 text-brand-600" />
            {{ pack.interval === 'month' ? t('pricing.carryOver') : t('pricing.noExpiry') }}
          </li>
          <li v-if="pack.interval === 'month'" class="flex gap-2">
            <AppIcon name="check" class="h-5 w-5 shrink-0 text-brand-600" />{{ t('pricing.cancelAnytime') }}
          </li>
          <li class="flex gap-2 text-stone-500">
            <AppIcon name="tag" class="h-5 w-5 shrink-0" />{{ t('pricing.perPhoto', { price: perPhoto(pack.priceUsd, pack.credits) }) }}
          </li>
        </ul>

        <!-- Monthly plan while another plan is live → change it in the portal -->
        <button
          v-if="pack.interval === 'month' && sub"
          type="button"
          :disabled="!!buying || isCurrent(pack)"
          class="btn mt-6 bg-stone-100 text-stone-900 hover:bg-stone-200 disabled:opacity-60"
          @click="manage"
        >
          {{ isCurrent(pack) ? t('pricing.current') : t('pricing.change') }}
        </button>
        <button
          v-else
          type="button"
          :disabled="!!buying"
          class="btn mt-6 text-white"
          :class="pack.highlight && !sub ? 'bg-brand-600 hover:bg-brand-700' : 'bg-stone-900 hover:bg-stone-800'"
          @click="buy(pack.id)"
        >
          <AppIcon :name="buying === pack.id ? 'refresh' : 'card'" class="h-5 w-5" :class="buying === pack.id && 'animate-spin'" />
          {{ pack.interval === 'month' ? t('pricing.subscribe') : t('pricing.buy') }}
        </button>
      </div>
    </div>
    <p v-if="error" role="alert" class="mt-4 text-center text-sm font-medium text-rose-600">{{ error }}</p>
    <p class="mt-4 text-center text-xs text-stone-500">{{ t('pricing.taxNote') }}</p>
  </div>
</template>
