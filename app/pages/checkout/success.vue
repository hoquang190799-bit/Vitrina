<script setup lang="ts">
/* =============================================================
 * Return page after Dodo Payments checkout.
 * Credits are added by the webhook (server → server), which can
 * arrive a few seconds after the customer lands here, so we poll
 * the balance until it goes up.
 * ============================================================= */
definePageMeta({ middleware: 'auth' });

const { t } = useLocale();
const route = useRoute();
const { account, refresh } = useAccount();

const isDemo = computed(() => route.query.demo === '1');
// Dodo adds the payment status to the return URL; "failed"/"cancelled" = no charge.
const failed = computed(() => ['failed', 'cancelled'].includes(String(route.query.status ?? '')));
const confirmed = ref(isDemo.value);

let timer: ReturnType<typeof setInterval> | null = null;

onMounted(async () => {
  await refresh();
  if (confirmed.value || failed.value) return;
  const startCredits = account.value?.credits ?? 0;
  let tries = 0;
  timer = setInterval(async () => {
    tries++;
    await refresh();
    if ((account.value?.credits ?? 0) > startCredits || (startCredits > 0 && tries > 2) || tries > 20) {
      confirmed.value = true;
      if (timer) clearInterval(timer);
    }
  }, 2000);
});
onBeforeUnmount(() => timer && clearInterval(timer));

useSeoMeta({ title: () => t('checkout.successTitle'), robots: 'noindex' });
</script>

<template>
  <section class="mx-auto max-w-md px-4 py-16 text-center">
    <div class="card p-8">
      <template v-if="failed">
        <AppIcon name="alert" class="mx-auto h-12 w-12 text-rose-500" />
        <h1 class="mt-4 text-2xl font-extrabold">{{ t('checkout.failedTitle') }}</h1>
        <p class="mt-2 text-stone-600">{{ t('checkout.failedText') }}</p>
      </template>
      <template v-else-if="confirmed">
        <p class="text-5xl">🎉</p>
        <h1 class="mt-4 text-2xl font-extrabold">{{ t('checkout.successTitle') }}</h1>
        <p class="mt-2 text-stone-600">{{ t('checkout.successText') }}</p>
        <p v-if="account" class="mt-4 text-3xl font-extrabold text-brand-700">{{ t('nav.credits', { n: account.credits }) }}</p>
        <p v-if="isDemo" class="mt-3 text-xs text-amber-700">{{ t('checkout.demoNote') }}</p>
      </template>
      <template v-else>
        <AppIcon name="refresh" class="mx-auto h-10 w-10 animate-spin text-brand-600" />
        <h1 class="mt-4 text-xl font-extrabold">{{ t('checkout.waiting') }}</h1>
        <p class="mt-2 text-sm text-stone-600">{{ t('checkout.waitingText') }}</p>
      </template>

      <NuxtLink to="/studio" class="btn mt-8 w-full bg-brand-600 text-white hover:bg-brand-700">
        <AppIcon name="sparkles" class="h-5 w-5" /> {{ t('checkout.backToStudio') }}
      </NuxtLink>
    </div>
  </section>
</template>
