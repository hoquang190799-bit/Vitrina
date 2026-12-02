<script setup lang="ts">
/* =============================================================
 * BackgroundPicker: where the photo is taken
 *   • 5 preset backgrounds (public/presets/backgrounds/)
 *   • Upload: the shop's own background photo
 * v-model        → { type: 'preset' | 'upload', id }
 * v-model:file   → the uploaded background (Blob) or null
 * ============================================================= */
import { BACKGROUNDS } from '#shared/catalog';
import type { BackgroundChoice } from '#shared/types';

const choice = defineModel<BackgroundChoice>({ required: true });
const file = defineModel<Blob | null>('file', { default: null });

const { t, loc } = useLocale();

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
</script>

<template>
  <div>
    <p class="text-sm font-bold text-stone-600">{{ t('studio.background') }}</p>
    <div class="no-scrollbar -mx-1 mt-2 flex gap-3 overflow-x-auto px-1 pb-1" role="radiogroup">
      <button
        v-for="b in BACKGROUNDS"
        :key="b.id"
        type="button"
        role="radio"
        :aria-checked="choice.type === 'preset' && choice.id === b.id"
        class="w-28 shrink-0 overflow-hidden rounded-2xl text-left ring-2 transition"
        :class="choice.type === 'preset' && choice.id === b.id ? 'ring-brand-600' : 'ring-transparent hover:ring-stone-300'"
        @click="choice = { type: 'preset', id: b.id }"
      >
        <span class="relative block aspect-4/5 bg-stone-100">
          <img :src="b.image" :alt="loc(b.label)" loading="lazy" class="absolute inset-0 h-full w-full object-cover" />
          <AppIcon
            v-if="choice.type === 'preset' && choice.id === b.id"
            name="check"
            class="absolute right-1.5 top-1.5 h-6 w-6 rounded-full bg-brand-600 p-1 text-white"
          />
        </span>
        <span class="block bg-white px-2 py-1.5 text-xs font-bold">{{ loc(b.label) }}</span>
      </button>

      <!-- Upload your own -->
      <input ref="input" type="file" accept="image/*" class="sr-only" @change="onFile" />
      <button
        type="button"
        role="radio"
        :aria-checked="choice.type === 'upload'"
        class="w-28 shrink-0 overflow-hidden rounded-2xl text-left ring-2 transition"
        :class="choice.type === 'upload' ? 'ring-brand-600' : 'ring-transparent hover:ring-stone-300'"
        @click="input?.click()"
      >
        <span class="relative block aspect-4/5 bg-stone-100">
          <img v-if="preview" :src="preview" alt="" class="absolute inset-0 h-full w-full object-cover" />
          <span v-else class="absolute inset-0 grid place-items-center border-2 border-dashed border-brand-300 bg-brand-50/60 text-brand-600">
            <AppIcon name="image" class="h-8 w-8" />
          </span>
        </span>
        <span class="block bg-white px-2 py-1.5 text-xs font-bold">{{ preview ? t('studio.change') : t('studio.uploadBackground') }}</span>
      </button>
    </div>
    <p v-if="choice.type === 'upload'" class="mt-2 text-xs text-stone-500">💡 {{ t('studio.uploadBackgroundHint') }}</p>
  </div>
</template>
