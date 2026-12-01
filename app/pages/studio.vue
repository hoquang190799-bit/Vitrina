<script setup lang="ts">
/* =============================================================
 * Studio: the tool itself, in 3 simple steps
 *   1. Sube tu prenda     (photo upload, compressed in the browser)
 *   2. Modelo + escenario (one tap each, no prompts)
 *   3. Descuento          (optional, drawn later as a sticker)
 * Then "Crear 3 fotos" → wait ~20–60 s → results.
 * ============================================================= */
import { DISCOUNT_CHOICES, MAX_DISCOUNT, MODELS, SCENES } from '#shared/catalog';
import type { Job } from '#shared/types';

definePageMeta({ middleware: 'auth' });

const { t, tm, loc } = useLocale();
const route = useRoute();
const { account, status, nextGeneration, refresh } = useAccount();
const { openBuy } = useBuyModal();
const toMessage = useApiError();

useSeoMeta({ title: () => t('studio.title'), robots: 'noindex' });

/* ---------- Step 1: photo ---------- */
const fileInput = ref<HTMLInputElement | null>(null);
const photo = ref<Blob | null>(null);
const preview = ref('');
const preparing = ref(false);

async function onFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  preparing.value = true;
  error.value = '';
  photo.value = await compressImage(file);
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = URL.createObjectURL(photo.value);
  preparing.value = false;
}

/* ---------- Step 2: model + scene (remembered for next time) ---------- */
const PREFS_KEY = 'vitrina:last-choice';
const modelId = ref(MODELS[0]!.id);
const sceneId = ref(SCENES[0]!.id);
onMounted(() => {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    if (MODELS.some((m) => m.id === saved.modelId)) modelId.value = saved.modelId;
    if (SCENES.some((s) => s.id === saved.sceneId)) sceneId.value = saved.sceneId;
  } catch {
    /* storage blocked: use defaults */
  }
  if (route.query.buy) openBuy();
});
watch([modelId, sceneId], () => {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ modelId: modelId.value, sceneId: sceneId.value }));
  } catch {
    /* ignore */
  }
});

/* ---------- Step 3: discount ---------- */
const discount = ref<number | null>(null);
const customOpen = ref(false);
const customValue = ref<number | ''>('');
function pickDiscount(value: number | null) {
  discount.value = value;
  customOpen.value = false;
}
function applyCustom() {
  const n = Math.round(Number(customValue.value));
  discount.value = n >= 1 && n <= MAX_DISCOUNT ? n : null;
}

/* ---------- Generate + follow the job ---------- */
const job = ref<Job | null>(null);
const generating = ref(false);
const error = ref('');
const messageIndex = ref(0);
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let messageTimer: ReturnType<typeof setInterval> | null = null;

const working = computed(() => generating.value || job.value?.status === 'processing');
const workingMessages = computed(() => tm<string[]>('studio.working'));

const costLabel = computed(() => {
  if (nextGeneration.value === 'free') return t('studio.costFree');
  if (nextGeneration.value === 'credit') return t('studio.costPaid', { n: (account.value?.credits ?? 1) - 1 });
  return t('studio.noCredits');
});

async function generate() {
  error.value = '';
  if (!photo.value) {
    error.value = t('errors.NO_IMAGE');
    return;
  }
  if (nextGeneration.value === 'none') {
    openBuy();
    return;
  }

  const form = new FormData();
  form.append('image', photo.value, 'garment.jpg');
  form.append('modelId', modelId.value);
  form.append('sceneId', sceneId.value);
  if (discount.value) form.append('discount', String(discount.value));

  generating.value = true;
  startMessages();
  try {
    job.value = await $fetch<Job>('/api/generate', { method: 'POST', body: form });
    await refresh(); // credit was reserved
    if (job.value.status === 'processing') schedulePoll();
    else finish();
  } catch (err: any) {
    error.value = toMessage(err);
    if (err?.data?.statusMessage === 'NO_CREDITS') openBuy();
    stopMessages();
  } finally {
    generating.value = false;
  }
}

function schedulePoll() {
  pollTimer = setTimeout(poll, 3000);
}

async function poll() {
  if (!job.value) return;
  try {
    job.value = await $fetch<Job>(`/api/jobs/${job.value.id}`);
  } catch {
    /* temporary network issue: keep trying */
  }
  if (job.value.status === 'processing') schedulePoll();
  else finish();
}

async function finish() {
  stopMessages();
  if (job.value?.status === 'failed') {
    error.value = t(`errors.${job.value.errorCode ?? 'AI_FAILED'}`);
    job.value = null;
  }
  await refresh(); // a failed job refunds the credit
}

function startMessages() {
  messageIndex.value = 0;
  messageTimer = setInterval(() => (messageIndex.value = (messageIndex.value + 1) % workingMessages.value.length), 4000);
}
function stopMessages() {
  if (messageTimer) clearInterval(messageTimer);
  messageTimer = null;
}

function startOver() {
  job.value = null;
  error.value = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

onBeforeUnmount(() => {
  if (pollTimer) clearTimeout(pollTimer);
  stopMessages();
  if (preview.value) URL.revokeObjectURL(preview.value);
});
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 pb-40 pt-6">
    <h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{{ t('studio.title') }}</h1>
    <p v-if="status && !status.aiEnabled" class="mt-2 rounded-2xl bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 ring-1 ring-amber-200">
      {{ t('studio.demoNotice') }}
    </p>

    <!-- ================= WORKING ================= -->
    <div v-if="working" class="card mt-6 flex flex-col items-center px-6 py-14 text-center" aria-live="polite">
      <div class="relative h-24 w-24">
        <img v-if="preview" :src="preview" alt="" class="h-24 w-24 rounded-2xl object-cover opacity-60" />
        <span class="absolute inset-0 grid place-items-center">
          <AppIcon name="sparkles" class="h-10 w-10 animate-pulse text-brand-600" />
        </span>
      </div>
      <p class="mt-6 text-lg font-bold">{{ workingMessages[messageIndex] }}</p>
      <p class="mt-1 max-w-sm text-sm text-stone-500">{{ t('studio.workingNote') }}</p>
      <div class="mt-6 h-1.5 w-56 overflow-hidden rounded-full bg-stone-100">
        <div class="h-full w-1/3 animate-[slide_1.6s_ease-in-out_infinite] rounded-full bg-brand-500" />
      </div>
    </div>

    <!-- ================= RESULTS ================= -->
    <div v-else-if="job?.status === 'completed'" class="mt-6">
      <div class="card p-4 sm:p-6">
        <h2 class="text-xl font-extrabold">🎉 {{ t('studio.resultsTitle') }}</h2>
        <div class="mt-4"><PhotoResults :job="job" /></div>
      </div>
      <div class="mt-4 flex flex-col gap-3 sm:flex-row">
        <button type="button" class="btn flex-1 bg-brand-600 text-white hover:bg-brand-700" @click="startOver">
          <AppIcon name="refresh" class="h-5 w-5" /> {{ t('studio.newPhotos') }}
        </button>
        <button v-if="!job.paid" type="button" class="btn flex-1 bg-stone-900 text-white hover:bg-stone-800" @click="openBuy">
          <AppIcon name="card" class="h-5 w-5" /> {{ t('studio.buyCredits') }}
        </button>
      </div>
    </div>

    <!-- ================= FORM (3 steps) ================= -->
    <div v-else class="mt-6 space-y-5">
      <!-- Step 1 -->
      <section class="card p-5" aria-labelledby="step1">
        <h2 id="step1" class="flex items-center gap-3 text-lg font-extrabold">
          <span class="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-sm text-white">1</span>
          {{ t('studio.step1') }}
        </h2>
        <input ref="fileInput" type="file" accept="image/*" class="sr-only" @change="onFile" />
        <button
          v-if="!preview"
          type="button"
          class="mt-4 flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/50 px-4 py-10 text-center transition hover:bg-brand-50"
          @click="fileInput?.click()"
        >
          <AppIcon :name="preparing ? 'refresh' : 'camera'" class="h-10 w-10 text-brand-600" :class="preparing && 'animate-spin'" />
          <span class="text-base font-bold text-stone-900">{{ t('studio.uploadCta') }}</span>
          <span class="text-sm text-stone-500">{{ t('studio.uploadHint') }}</span>
        </button>
        <div v-else class="mt-4 flex items-center gap-4">
          <img :src="preview" alt="" class="h-28 w-28 rounded-2xl object-cover ring-1 ring-stone-200" />
          <button type="button" class="btn bg-stone-100 px-4! py-2! text-sm text-stone-800 hover:bg-stone-200" @click="fileInput?.click()">
            <AppIcon name="camera" class="h-4 w-4" /> {{ t('studio.change') }}
          </button>
        </div>
        <p class="mt-3 text-xs text-stone-500">💡 {{ t('studio.tips') }}</p>
      </section>

      <!-- Step 2 -->
      <section class="card p-5" aria-labelledby="step2">
        <h2 id="step2" class="flex items-center gap-3 text-lg font-extrabold">
          <span class="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-sm text-white">2</span>
          {{ t('studio.step2') }}
        </h2>

        <p class="mt-4 text-sm font-bold text-stone-600">{{ t('studio.model') }}</p>
        <div class="mt-2 flex flex-wrap gap-2" role="radiogroup">
          <button
            v-for="m in MODELS"
            :key="m.id"
            type="button"
            role="radio"
            :aria-checked="modelId === m.id"
            class="rounded-full px-5 py-2.5 text-sm font-bold ring-1 transition"
            :class="modelId === m.id ? 'bg-stone-900 text-white ring-stone-900' : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-50'"
            @click="modelId = m.id"
          >
            {{ loc(m.label) }}
          </button>
        </div>

        <p class="mt-5 text-sm font-bold text-stone-600">{{ t('studio.scene') }}</p>
        <div class="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup">
          <button
            v-for="s in SCENES"
            :key="s.id"
            type="button"
            role="radio"
            :aria-checked="sceneId === s.id"
            class="overflow-hidden rounded-2xl text-left ring-2 transition"
            :class="sceneId === s.id ? 'ring-brand-600' : 'ring-transparent hover:ring-stone-300'"
            @click="sceneId = s.id"
          >
            <span class="relative block h-20" :style="{ background: `linear-gradient(135deg, ${s.colors[0]}, ${s.colors[1]})` }">
              <AppIcon v-if="sceneId === s.id" name="check" class="absolute right-2 top-2 h-6 w-6 rounded-full bg-brand-600 p-1 text-white" />
            </span>
            <span class="block bg-white px-3 py-2">
              <span class="block text-sm font-bold">{{ loc(s.label) }}</span>
              <span class="block truncate text-xs text-stone-500">{{ loc(s.hint) }}</span>
            </span>
          </button>
        </div>
      </section>

      <!-- Step 3 -->
      <section class="card p-5" aria-labelledby="step3">
        <h2 id="step3" class="flex items-center gap-3 text-lg font-extrabold">
          <span class="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-sm text-white">3</span>
          {{ t('studio.step3') }}
        </h2>
        <div class="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            class="rounded-full px-4 py-2 text-sm font-bold ring-1 transition"
            :class="discount === null && !customOpen ? 'bg-stone-900 text-white ring-stone-900' : 'bg-white text-stone-700 ring-stone-300'"
            @click="pickDiscount(null)"
          >
            {{ t('studio.noDiscount') }}
          </button>
          <button
            v-for="d in DISCOUNT_CHOICES"
            :key="d"
            type="button"
            class="rounded-full px-4 py-2 text-sm font-bold ring-1 transition"
            :class="discount === d && !customOpen ? 'bg-rose-600 text-white ring-rose-600' : 'bg-white text-stone-700 ring-stone-300'"
            @click="pickDiscount(d)"
          >
            -{{ d }}%
          </button>
          <button
            type="button"
            class="rounded-full px-4 py-2 text-sm font-bold ring-1 transition"
            :class="customOpen ? 'bg-rose-600 text-white ring-rose-600' : 'bg-white text-stone-700 ring-stone-300'"
            @click="customOpen = true"
          >
            {{ t('studio.custom') }}
          </button>
        </div>
        <div v-if="customOpen" class="mt-3 flex items-center gap-2">
          <input
            v-model.number="customValue"
            type="number"
            inputmode="numeric"
            min="1"
            :max="MAX_DISCOUNT"
            placeholder="25"
            class="w-24 rounded-full border border-stone-300 px-4 py-2 text-center font-bold focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            @input="applyCustom"
          />
          <span class="font-bold">%</span>
        </div>
        <p class="mt-3 text-xs text-stone-500">{{ t('studio.discountHint') }}</p>
      </section>

      <p v-if="error" role="alert" class="flex gap-2 rounded-2xl bg-rose-50 p-4 text-sm font-medium text-rose-800 ring-1 ring-rose-200">
        <AppIcon name="alert" class="h-5 w-5 shrink-0" /> {{ error }}
      </p>
    </div>

    <!-- ================= STICKY ACTION BAR ================= -->
    <div v-if="!working && job?.status !== 'completed'" class="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 px-4 pt-3 backdrop-blur">
      <div class="mx-auto flex max-w-3xl items-center gap-3">
        <p class="hidden flex-1 text-sm font-medium text-stone-500 sm:block">{{ costLabel }}</p>
        <button
          v-if="nextGeneration === 'none'"
          type="button"
          class="btn w-full bg-stone-900 text-white hover:bg-stone-800 sm:w-auto"
          @click="openBuy"
        >
          <AppIcon name="card" class="h-5 w-5" /> {{ t('studio.buyCredits') }}
        </button>
        <button
          v-else
          type="button"
          :disabled="preparing || !account"
          class="btn w-full bg-brand-600 text-lg text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700 sm:w-auto"
          @click="generate"
        >
          <AppIcon name="sparkles" class="h-5 w-5" />
          {{ nextGeneration === 'free' ? t('studio.generateFree') : t('studio.generate') }}
        </button>
      </div>
      <p class="mx-auto mt-1 max-w-3xl text-center text-xs text-stone-500 sm:hidden">{{ costLabel }}</p>
    </div>
  </div>
</template>
