<script setup lang="ts">
/* ES | EN switch. */
const { lang, setLang, t } = useLocale();
</script>

<template>
  <div class="inline-flex items-center rounded-full bg-stone-100 p-0.5 text-xs font-bold" role="group" :aria-label="t('common.language')">
    <button
      v-for="code in (['es', 'en'] as const)"
      :key="code"
      type="button"
      class="rounded-full px-2.5 py-1 transition"
      :class="lang === code ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'"
      :aria-pressed="lang === code"
      @click="setLang(code)"
    >
      {{ code.toUpperCase() }}
    </button>
  </div>
</template>
