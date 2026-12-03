<script setup lang="ts">
/* Pricing cards: on the landing page (with the free card) and inside the buy modal.
 * One-time pack + 2 monthly plans. A shop with an active plan sees "Your plan" + "Manage plan". */
import { PACKS, PHOTOS_PER_GENERATION, type Pack } from '#shared/catalog';

const props = defineProps<{ showFree?: boolean }>();
const { t, lang } = useLocale();
const { buy, manage, changePlan, buying, error } = useBuyModal();
const { account } = useAccount();

const usd = (n: number) => `US$${n % 1 === 0 ? n : n.toFixed(2)}`;
const perPhoto = (price: number, credits: number) => `US$${(price / (credits * PHOTOS_PER_GENERATION)).toFixed(2)}`;

const LIVE = ['active', 'on_hold', 'past_due', 'pending', 'paused'];
const sub = computed(() => {
  const s = account.value?.subscription;
  return s && LIVE.includes(s.status) ? s : null;
});
const isCurrent = (p: Pack) => sub.value?.plan === p.id;

// Plan switch: our own confirm dialog (what is charged today, what changes).
const pending = ref<Pack | null>(null);
const currentPack = computed(() => PACKS.find((x) => x.id === sub.value?.plan) ?? null);
const isUpgrade = computed(() => !!pending.value && (!currentPack.value || pending.value.credits > currentPack.value.credits));
async function confirmSwitch() {
  const p = pending.value;
  if (!p) return;
  await changePlan(p.id);
  if (!error.value) pending.value = null; // on error the dialog stays open and shows it
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && pending.value && !buying.value) {
    e.stopImmediatePropagation();
    pending.value = null;
  }
}
onMounted(() => window.addEventListener('keydown', onKey, true));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true));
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

        <!-- Monthly plan while another plan is live → switch to it (upgrade pays the difference) -->
        <button
          v-if="pack.interval === 'month' && sub"
          type="button"
          :disabled="!!buying || isCurrent(pack) || sub.status !== 'active'"
          class="btn mt-6 bg-stone-100 text-stone-900 hover:bg-stone-200 disabled:opacity-60"
          @click="pending = pack"
        >
          <AppIcon v-if="buying === pack.id" name="refresh" class="h-5 w-5 animate-spin" />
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

    <!-- Confirm plan switch -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="pending && currentPack"
          class="fixed inset-0 z-60 flex items-end justify-center bg-stone-900/50 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="switch-title"
          @click.self="!buying && (pending = null)"
        >
          <div class="w-full rounded-t-3xl bg-white p-6 shadow-xl sm:max-w-md sm:rounded-3xl sm:p-7">
            <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <AppIcon :name="isUpgrade ? 'sparkles' : 'refresh'" class="h-6 w-6" />
            </div>
            <h3 id="switch-title" class="mt-4 text-xl font-extrabold">
              {{ t('pricing.switchTitle', { plan: t(`pricing.${pending.id}`) }) }}
            </h3>

            <!-- From → to -->
            <div class="mt-4 flex items-center gap-3 rounded-2xl bg-sand p-3 text-sm">
              <div class="flex-1 text-center">
                <p class="text-xs font-bold uppercase tracking-wide text-stone-500">{{ t(`pricing.${currentPack.id}`) }}</p>
                <p class="mt-0.5 font-semibold text-stone-600">{{ t('pricing.creditsMonth', { n: currentPack.credits }) }}</p>
              </div>
              <span class="text-lg text-stone-400">→</span>
              <div class="flex-1 text-center">
                <p class="text-xs font-bold uppercase tracking-wide text-brand-700">{{ t(`pricing.${pending.id}`) }}</p>
                <p class="mt-0.5 font-bold">{{ t('pricing.creditsMonth', { n: pending.credits }) }}</p>
              </div>
            </div>

            <!-- What happens -->
            <ul class="mt-4 space-y-2.5 text-sm">
              <li class="flex gap-2.5">
                <AppIcon name="card" class="h-5 w-5 shrink-0 text-stone-500" />
                <span v-if="isUpgrade">
                  {{ t('pricing.chargeToday') }}
                  <strong>~{{ usd(pending.priceUsd - currentPack.priceUsd) }}</strong>
                  <span class="text-stone-500"> · {{ t('pricing.savedCard') }}</span>
                </span>
                <span v-else>{{ t('pricing.noChargeToday') }}</span>
              </li>
              <li class="flex gap-2.5">
                <AppIcon name="bolt" class="h-5 w-5 shrink-0 text-brand-600" />
                <span v-if="isUpgrade">
                  <strong class="text-brand-700">+{{ pending.credits - currentPack.credits }}</strong> {{ t('pricing.addedNow') }}
                </span>
                <span v-else>{{ t('pricing.keepCredits') }}</span>
              </li>
              <li class="flex gap-2.5">
                <AppIcon name="refresh" class="h-5 w-5 shrink-0 text-stone-500" />
                <span>{{ t('pricing.thenRenews', { date: renewDate, price: usd(pending.priceUsd) }) }}</span>
              </li>
            </ul>

            <p v-if="error" role="alert" class="mt-4 text-sm font-medium text-rose-600">{{ error }}</p>

            <div class="mt-6 grid grid-cols-2 gap-3">
              <button type="button" class="btn bg-stone-100 text-stone-900 hover:bg-stone-200" :disabled="!!buying" @click="pending = null">
                {{ t('pricing.cancel') }}
              </button>
              <button type="button" class="btn bg-brand-600 text-white hover:bg-brand-700" :disabled="!!buying" @click="confirmSwitch">
                <AppIcon v-if="buying" name="refresh" class="h-5 w-5 animate-spin" />
                {{ t('pricing.confirmSwitch') }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
