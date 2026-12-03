<script setup lang="ts">
/* Small floating panel for testing (only when the server has DEMO_TOOLS on). */
const { t } = useLocale();
const { status, loggedIn, account, refresh } = useAccount();
const open = ref(false);
const busy = ref(false);

async function call(url: string, body?: object) {
  busy.value = true;
  try {
    await $fetch(url, { method: 'POST', body });
    await refresh();
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div v-if="status?.demoTools && loggedIn" class="fixed bottom-24 left-3 z-30 sm:bottom-4">
    <button
      type="button"
      class="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1.5 text-xs font-bold text-stone-900 shadow-lg"
      @click="open = !open"
    >
      <AppIcon name="flask" class="h-3.5 w-3.5" /> DEMO
    </button>
    <div v-if="open" class="card mt-2 w-60 p-3 text-xs">
      <p class="font-bold">{{ t('demo.title') }}</p>
      <p class="mt-1 text-stone-500">
        IA: {{ status.aiEnabled ? `${status.aiProvider} ✓` : 'demo (sin IA)' }} · Pagos: {{ status.paymentsEnabled ? 'Dodo ✓' : 'simulados' }} ·
        Datos: {{ status.storage === 'supabase' ? 'Supabase ✓' : 'local' }}
      </p>
      <p v-if="account" class="mt-1 text-stone-500">
        credits: {{ account.credits }} · free: {{ account.freeGenerationUsed ? 'used' : 'available' }}
      </p>
      <div class="mt-2 flex gap-2">
        <button type="button" :disabled="busy" class="rounded-lg bg-stone-900 px-2 py-1.5 font-semibold text-white" @click="call('/api/demo/credits', { amount: 10 })">
          {{ t('demo.add') }}
        </button>
        <button type="button" :disabled="busy" class="rounded-lg bg-stone-100 px-2 py-1.5 font-semibold" @click="call('/api/demo/reset')">
          {{ t('demo.reset') }}
        </button>
      </div>
    </div>
  </div>
</template>
