<script setup lang="ts">
/* =============================================================
 * Landing page: the page your Facebook/Instagram ads point to.
 * One promise, one action: "Probar gratis".
 * ============================================================= */
import { SITE } from '#shared/catalog';

const { t, tm } = useLocale();
const { loggedIn } = useAccount();

const ctaTo = computed(() => (loggedIn.value ? '/studio' : '/login?mode=register&redirect=/studio'));

useSeoMeta({
  title: () => `${SITE.name} · ${t('landing.title')}`,
  description: () => t('landing.subtitle'),
  ogTitle: () => t('landing.title'),
  ogDescription: () => t('landing.subtitle'),
});

const BENEFIT_ICONS = ['store', 'tag', 'bolt'];
const openFaq = ref<number | null>(0);
</script>

<template>
  <div>
    <!-- ============ HERO ============ -->
    <section class="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 md:grid-cols-2 md:pt-16">
      <div>
        <span class="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-brand-700 ring-1 ring-brand-200">
          <AppIcon name="store" class="h-4 w-4" />
          {{ t('landing.badge') }}
        </span>
        <h1 class="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-stone-900 sm:text-5xl">
          {{ t('landing.title') }}
        </h1>
        <p class="mt-5 text-lg leading-relaxed text-stone-600">{{ t('landing.subtitle') }}</p>
        <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <NuxtLink :to="ctaTo" class="btn bg-brand-600 text-lg text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700">
            <AppIcon name="sparkles" class="h-5 w-5" /> {{ t('landing.cta') }}
          </NuxtLink>
          <span class="text-sm font-medium text-stone-500">{{ t('landing.ctaNote') }}</span>
        </div>
      </div>

      <!-- Before / After -->
      <div class="grid grid-cols-2 gap-3 sm:gap-4">
        <figure class="card overflow-hidden">
          <div class="relative aspect-[4/5] bg-stone-200">
            <img v-if="SITE.landingBefore" :src="SITE.landingBefore" alt="" class="h-full w-full object-cover" />
            <!-- Illustrated placeholder: a phone photo of a t-shirt on a bed -->
            <div v-else class="flex h-full items-center justify-center bg-[repeating-linear-gradient(45deg,#e7e5e4_0_12px,#d6d3d1_12px_24px)]">
              <AppIcon name="shirt" class="h-24 w-24 -rotate-6 text-stone-500" />
            </div>
          </div>
          <figcaption class="p-3">
            <p class="text-xs font-bold uppercase tracking-wide text-stone-400">{{ t('landing.before') }}</p>
            <p class="text-sm font-semibold">{{ t('landing.beforeText') }}</p>
          </figcaption>
        </figure>
        <figure class="card overflow-hidden ring-2 ring-brand-500">
          <div class="relative aspect-[4/5] bg-linear-to-b from-brand-100 to-brand-300">
            <img v-if="SITE.landingAfter" :src="SITE.landingAfter" alt="" class="h-full w-full object-cover" />
            <!-- Illustrated placeholder: model silhouette + discount sticker -->
            <svg v-else viewBox="0 0 100 125" class="h-full w-full" aria-hidden="true">
              <circle cx="50" cy="26" r="11" fill="#7c2d12" opacity=".85" />
              <path d="M30 52c0-9 9-14 20-14s20 5 20 14l-3 26H33z" fill="#C2410C" />
              <path d="M36 78h28l-2 40H38z" fill="#1c1917" opacity=".85" />
            </svg>
            <span class="absolute right-2 top-2 grid h-14 w-14 place-items-center rounded-full border-4 border-white bg-rose-600 text-center text-[10px] font-extrabold leading-tight text-white">
              -20%<br />OFF
            </span>
          </div>
          <figcaption class="p-3">
            <p class="text-xs font-bold uppercase tracking-wide text-brand-600">{{ t('landing.after') }}</p>
            <p class="text-sm font-semibold">{{ t('landing.afterText') }}</p>
          </figcaption>
        </figure>
      </div>
    </section>

    <!-- ============ HOW IT WORKS ============ -->
    <section class="bg-white py-16">
      <div class="mx-auto max-w-6xl px-4">
        <h2 class="text-center text-3xl font-extrabold tracking-tight">{{ t('landing.stepsTitle') }}</h2>
        <ol class="mt-10 grid gap-6 md:grid-cols-3">
          <li v-for="(step, i) in tm<{ title: string; text: string }[]>('landing.steps')" :key="i" class="rounded-3xl bg-sand p-6">
            <span class="grid h-10 w-10 place-items-center rounded-full bg-brand-600 text-lg font-extrabold text-white">{{ i + 1 }}</span>
            <h3 class="mt-4 text-lg font-bold">{{ step.title }}</h3>
            <p class="mt-1 text-stone-600">{{ step.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- ============ BENEFITS + FOR WHOM ============ -->
    <section class="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2">
      <div>
        <h2 class="text-3xl font-extrabold tracking-tight">{{ t('landing.benefitsTitle') }}</h2>
        <ul class="mt-6 space-y-5">
          <li v-for="(b, i) in tm<{ title: string; text: string }[]>('landing.benefits')" :key="i" class="flex gap-4">
            <span class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-100 text-brand-700">
              <AppIcon :name="BENEFIT_ICONS[i] ?? 'check'" class="h-5 w-5" />
            </span>
            <div>
              <h3 class="font-bold">{{ b.title }}</h3>
              <p class="text-stone-600">{{ b.text }}</p>
            </div>
          </li>
        </ul>
      </div>
      <div class="card p-6 sm:p-8">
        <h2 class="text-xl font-extrabold">{{ t('landing.forTitle') }}</h2>
        <ul class="mt-4 space-y-3">
          <li v-for="(item, i) in tm<string[]>('landing.forItems')" :key="i" class="flex gap-3">
            <AppIcon name="check" class="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <span class="text-stone-700">{{ item }}</span>
          </li>
        </ul>
      </div>
    </section>

    <!-- ============ PRICING ============ -->
    <section id="precios" class="bg-white py-16">
      <div class="mx-auto max-w-5xl px-4">
        <h2 class="text-center text-3xl font-extrabold tracking-tight">{{ t('landing.pricingTitle') }}</h2>
        <p class="mt-2 text-center text-stone-600">{{ t('landing.pricingSubtitle') }}</p>
        <div class="mt-10"><PricingCards show-free /></div>
      </div>
    </section>

    <!-- ============ FAQ ============ -->
    <section class="mx-auto max-w-3xl px-4 py-16">
      <h2 class="text-center text-3xl font-extrabold tracking-tight">{{ t('landing.faqTitle') }}</h2>
      <div class="mt-8 space-y-3">
        <div v-for="(item, i) in tm<{ q: string; a: string }[]>('landing.faq')" :key="i" class="card overflow-hidden">
          <button
            type="button"
            class="flex w-full items-center justify-between gap-4 p-5 text-left font-bold"
            :aria-expanded="openFaq === i"
            @click="openFaq = openFaq === i ? null : i"
          >
            {{ item.q }}
            <AppIcon name="chevronDown" class="h-5 w-5 shrink-0 text-stone-400 transition" :class="openFaq === i && 'rotate-180'" />
          </button>
          <p v-if="openFaq === i" class="px-5 pb-5 text-stone-600">{{ item.a }}</p>
        </div>
      </div>
    </section>

    <!-- ============ FINAL CTA ============ -->
    <section class="px-4 pb-20">
      <div class="mx-auto max-w-4xl rounded-[2rem] bg-stone-900 px-6 py-12 text-center text-white sm:px-12">
        <h2 class="text-3xl font-extrabold">{{ t('landing.finalTitle') }}</h2>
        <p class="mt-2 text-stone-300">{{ t('landing.finalText') }}</p>
        <NuxtLink :to="ctaTo" class="btn mt-6 bg-brand-500 text-lg text-white hover:bg-brand-600">
          <AppIcon name="sparkles" class="h-5 w-5" /> {{ t('landing.cta') }}
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
