<script setup lang="ts">
/* =============================================================
 * ModelPicker: who wears the garment
 *   • AI model (Mujer / Hombre / Curvy): the AI invents the person
 *   • Catalog model: AI-generated people with a fixed photo
 *   • Upload: the shop's own model photo (compressed in the browser)
 * v-model        → { type: 'ai' | 'preset' | 'upload', id }
 * v-model:file   → the uploaded model photo (Blob) or null
 * ============================================================= */
import { ALLOW_MODEL_UPLOAD, MODELS, PRESET_MODELS, presetModelImage } from '#shared/catalog';
import type { ModelChoice } from '#shared/types';

const choice = defineModel<ModelChoice>({ required: true });
const file = defineModel<Blob | null>('file', { default: null });

const { t, loc } = useLocale();
const readyModels = computed(() => PRESET_MODELS.filter((m) => m.ready));

const input = ref<HTMLInputElement | null>(null);
const preview = ref('');
async function onFile(event: Event) {
  const picked = (event.target as HTMLInputElement).files?.[0];
  if (!picked) return;
  file.value = await compressImage(picked);
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = URL.createObjectURL(file.value);
  choice.value = { type: 'upload', id: 'upload' };
}
onBeforeUnmount(() => preview.value && URL.revokeObjectURL(preview.value));

const isSelected = (type: ModelChoice['type'], id: string) => choice.value.type === type && choice.value.id === id;
</script>

<template>
  <div>
    <!-- AI models -->
    <p class="text-sm font-bold text-stone-600">{{ t('studio.modelAi') }}</p>
    <div class="mt-2 flex flex-wrap gap-2" role="radiogroup">
      <button
        v-for="m in MODELS"
        :key="m.id"
        type="button"
        role="radio"
        :aria-checked="isSelected('ai', m.id)"
        class="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold ring-1 transition"
        :class="isSelected('ai', m.id) ? 'bg-stone-900 text-white ring-stone-900' : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-50'"
        @click="choice = { type: 'ai', id: m.id }"
      >
        <AppIcon name="sparkles" class="h-4 w-4" /> {{ loc(m.label) }}
      </button>
    </div>

    <!-- Catalog models + upload -->
    <p class="mt-5 text-sm font-bold text-stone-600">{{ t('studio.modelCatalog') }}</p>
    <div class="no-scrollbar -mx-1 mt-2 flex gap-3 overflow-x-auto px-1 pb-1" role="radiogroup">
      <!-- Upload your own -->
      <template v-if="ALLOW_MODEL_UPLOAD">
      <input ref="input" type="file" accept="image/*" class="sr-only" @change="onFile" />
      <button
        type="button"
        role="radio"
        :aria-checked="choice.type === 'upload'"
        class="w-28 shrink-0 overflow-hidden rounded-2xl text-left ring-2 transition"
        :class="choice.type === 'upload' ? 'ring-brand-600' : 'ring-transparent hover:ring-stone-300'"
        @click="input?.click()"
      >
        <span class="relative block aspect-3/4 bg-stone-100">
          <img v-if="preview" :src="preview" alt="" class="absolute inset-0 h-full w-full object-cover" />
          <span v-else class="absolute inset-0 grid place-items-center border-2 border-dashed border-brand-300 bg-brand-50/60 text-brand-600">
            <AppIcon name="camera" class="h-8 w-8" />
          </span>
        </span>
        <span class="block bg-white px-2 py-1.5 text-xs font-bold">{{ preview ? t('studio.change') : t('studio.uploadModel') }}</span>
      </button>
      </template>

      <!-- Catalog -->
      <button
        v-for="m in readyModels"
        :key="m.id"
        type="button"
        role="radio"
        :aria-checked="isSelected('preset', m.id)"
        class="w-28 shrink-0 overflow-hidden rounded-2xl text-left ring-2 transition"
        :class="isSelected('preset', m.id) ? 'ring-brand-600' : 'ring-transparent hover:ring-stone-300'"
        @click="choice = { type: 'preset', id: m.id }"
      >
        <span class="relative block aspect-3/4 bg-stone-100">
          <img :src="presetModelImage(m.id)" :alt="m.name" loading="lazy" class="absolute inset-0 h-full w-full object-cover" />
          <AppIcon v-if="isSelected('preset', m.id)" name="check" class="absolute right-1.5 top-1.5 h-6 w-6 rounded-full bg-brand-600 p-1 text-white" />
        </span>
        <span class="block bg-white px-2 py-1.5">
          <span class="block text-xs font-bold">{{ m.name }}</span>
          <span class="block text-[11px] text-stone-500">{{ loc(m.label) }}</span>
        </span>
      </button>

      <p v-if="!readyModels.length" class="self-center text-xs text-stone-400">{{ t('studio.modelCatalogEmpty') }}</p>
    </div>
    <p v-if="choice.type === 'upload'" class="mt-2 text-xs text-stone-500">💡 {{ t('studio.uploadModelHint') }}</p>
  </div>
</template>
