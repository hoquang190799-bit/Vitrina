<script setup lang="ts">
/* Top bar: logo · nav · credits · language · account */
import { SITE } from '#shared/catalog';

const { t } = useLocale();
const { loggedIn, authUser, account, signOut } = useAccount();
const { openBuy } = useBuyModal();
const menuOpen = ref(false);
const imageFailed = ref(false);

const creditLabel = computed(() => {
  if (!account.value) return '';
  if (!account.value.freeGenerationUsed && account.value.credits === 0) return t('nav.freeLeft');
  return t('nav.credits', { n: account.value.credits });
});
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-stone-200/70 bg-sand/90 backdrop-blur">
    <div class="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
      <!-- Logo -->
      <NuxtLink to="/" class="flex items-center gap-2 font-extrabold tracking-tight text-stone-900">
        <img src="/favicon.svg" alt="" class="h-8 w-8" />
        <span class="text-lg">{{ SITE.name }}</span>
      </NuxtLink>

      <nav v-if="loggedIn" class="ml-4 hidden items-center gap-1 text-sm font-semibold sm:flex">
        <NuxtLink to="/studio" class="rounded-full px-3 py-1.5 text-stone-600 hover:bg-stone-100" active-class="bg-brand-50! text-brand-700!">
          {{ t('nav.studio') }}
        </NuxtLink>
        <NuxtLink to="/gallery" class="rounded-full px-3 py-1.5 text-stone-600 hover:bg-stone-100" active-class="bg-brand-50! text-brand-700!">
          {{ t('nav.gallery') }}
        </NuxtLink>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <!-- Credits pill → buy modal -->
        <button
          v-if="loggedIn && account"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100"
          @click="openBuy"
        >
          <AppIcon name="bolt" class="h-3.5 w-3.5" />
          {{ creditLabel }}
        </button>

        <LangSwitch />

        <NuxtLink v-if="!loggedIn" to="/login" class="btn bg-stone-900 px-4! py-2! text-sm text-white hover:bg-stone-800">
          {{ t('nav.login') }}
        </NuxtLink>

        <!-- Account menu -->
        <div v-else class="relative">
          <button type="button" class="block rounded-full ring-2 ring-white" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
            <img
              v-if="authUser?.picture && !imageFailed"
              :src="authUser.picture"
              alt=""
              referrerpolicy="no-referrer"
              class="h-9 w-9 rounded-full"
              @error="imageFailed = true"
            />
            <span v-else class="grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">
              {{ authUser?.name?.charAt(0).toUpperCase() }}
            </span>
          </button>
          <Transition name="fade">
            <div v-if="menuOpen" class="card absolute right-0 top-11 w-60 p-2" @click="menuOpen = false">
              <p class="truncate px-3 pt-2 text-sm font-bold">{{ authUser?.name }}</p>
              <p class="truncate px-3 pb-2 text-xs text-stone-500">{{ authUser?.email }}</p>
              <NuxtLink to="/studio" class="block rounded-xl px-3 py-2 text-sm hover:bg-stone-50 sm:hidden">{{ t('nav.studio') }}</NuxtLink>
              <NuxtLink to="/gallery" class="block rounded-xl px-3 py-2 text-sm hover:bg-stone-50 sm:hidden">{{ t('nav.gallery') }}</NuxtLink>
              <button type="button" class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-stone-700 hover:bg-stone-50" @click="signOut">
                <AppIcon name="logout" class="h-4 w-4" /> {{ t('nav.logout') }}
              </button>
            </div>
          </Transition>
        </div>
      </div>
    </div>
  </header>
</template>
