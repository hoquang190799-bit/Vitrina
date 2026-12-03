<script setup lang="ts">
/* "Compra créditos" modal (bottom sheet on phones). */
const { t } = useLocale();
const { open, closeBuy } = useBuyModal();

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') closeBuy();
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <Transition name="fade">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="buy-title"
      @click.self="closeBuy"
    >
      <div class="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-sand p-5 sm:max-w-4xl sm:rounded-3xl sm:p-8">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2 id="buy-title" class="text-2xl font-extrabold">{{ t('buy.title') }}</h2>
            <p class="mt-1 text-sm text-stone-600">{{ t('buy.subtitle') }}</p>
          </div>
          <button type="button" class="rounded-full p-2 text-stone-500 hover:bg-stone-200" :aria-label="t('buy.close')" @click="closeBuy">
            <AppIcon name="x" class="h-5 w-5" />
          </button>
        </div>
        <div class="mt-6"><PricingCards /></div>
        <p class="mt-4 flex items-center justify-center gap-1.5 text-xs text-stone-500">
          <AppIcon name="shield" class="h-4 w-4" /> {{ t('buy.secure') }}
        </p>
      </div>
    </div>
  </Transition>
</template>
