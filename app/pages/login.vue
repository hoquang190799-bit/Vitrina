<script setup lang="ts">
/* =============================================================
 * Sign-in page
 *   • "Continuar con Google"
 *   • or email + 6-digit code (works everywhere, including the
 *     Instagram/Facebook in-app browser where Google is blocked)
 * Same email = same account, whichever method is used.
 * ============================================================= */
const { t } = useLocale();
const route = useRoute();
const { loggedIn, status, signInWithGoogle, registerWithPassword, loginWithPassword } = useAccount();
const toMessage = useApiError();

const redirect = computed(() => {
  const r = String(route.query.redirect ?? '/studio');
  return r.startsWith('/') && !r.startsWith('//') ? r : '/studio';
});

// Already signed in → go straight to the app.
watchEffect(() => {
  if (loggedIn.value) navigateTo(redirect.value, { replace: true });
});

const errorKey = computed(() => String(route.query.error ?? ''));

/* ---------- Google ---------- */
const redirecting = ref(false);
function google() {
  redirecting.value = true;
  signInWithGoogle(redirect.value);
}

/* ---------- Instagram / Facebook in-app browser (Google blocks sign-in there) ---------- */
const inApp = ref<string | null>(null);
const android = ref(false);
const copied = ref(false);
onMounted(() => {
  inApp.value = detectInAppBrowser();
  android.value = isAndroid();
});
async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2500);
  } catch {
    /* clipboard blocked: the user can still use the ⋯ menu */
  }
}

/* ---------- Email + password ---------- */
const mode = ref<'login' | 'register'>(route.query.mode === 'register' ? 'register' : 'login');
const email = ref('');
const password = ref('');
const confirm = ref('');
const showPassword = ref(false);
const busy = ref(false);
const emailError = ref('');

function switchMode(next: 'login' | 'register') {
  mode.value = next;
  emailError.value = '';
  confirm.value = '';
}

async function submitEmail() {
  emailError.value = '';
  if (mode.value === 'register' && password.value !== confirm.value) {
    emailError.value = t('login.mismatch');
    return;
  }
  busy.value = true;
  try {
    if (mode.value === 'register') await registerWithPassword(email.value.trim(), password.value, confirm.value);
    else await loginWithPassword(email.value.trim(), password.value);
    // watchEffect above redirects once signed in
  } catch (err: any) {
    emailError.value = toMessage(err);
    if (err?.data?.statusMessage === 'EMAIL_TAKEN') switchMode('login');
    password.value = '';
    confirm.value = '';
  } finally {
    busy.value = false;
  }
}

useSeoMeta({ title: () => t('login.title'), robots: 'noindex' });
</script>

<template>
  <section class="mx-auto max-w-md px-4 py-12">
    <div class="card p-6 sm:p-8">
      <div class="text-center">
        <img src="/favicon.svg" alt="" class="mx-auto h-14 w-14" />
        <h1 class="mt-4 text-2xl font-extrabold">{{ t('login.title') }}</h1>
        <p class="mt-1 text-stone-600">{{ t('login.subtitle') }}</p>
      </div>

      <p v-if="errorKey" role="alert" class="mt-5 rounded-2xl bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-rose-200">
        {{ t(`login.errors.${errorKey}`) }}
      </p>

      <!-- Opened from an Instagram/Facebook ad? Google won't work there, email will. -->
      <div v-if="inApp" class="mt-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
        <p class="font-bold">{{ t('login.inAppTitle') }}</p>
        <p class="mt-1">{{ t('login.inAppText', { app: inApp }) }}</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <a v-if="android" :href="openInChromeUrl()" class="btn bg-amber-600 px-4! py-2! text-sm text-white">{{ t('login.openChrome') }}</a>
          <button type="button" class="btn bg-white px-4! py-2! text-sm text-amber-900 ring-1 ring-amber-300" @click="copyLink">
            {{ copied ? t('login.copied') : t('login.copyLink') }}
          </button>
        </div>
      </div>

      <div class="mt-6 flex flex-col gap-5">
        <!-- ===== Google (white button + G logo, per Google branding guidelines) ===== -->
        <div :class="inApp && 'order-last'">
          <button
            type="button"
            :disabled="redirecting || (status && !status.googleEnabled)"
            class="btn w-full border border-stone-300 bg-white text-stone-800 hover:bg-stone-50"
            @click="google"
          >
            <svg class="h-5 w-5" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            {{ redirecting ? t('login.redirecting') : t('login.google') }}
          </button>
          <p v-if="status && !status.googleEnabled" class="mt-2 text-center text-xs text-amber-700">{{ t('login.googleOff') }}</p>
        </div>

        <!-- ===== Email + password ===== -->
        <div v-if="status?.emailLogin">
          <div class="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-stone-400" :class="inApp && 'hidden'">
            <span class="h-px flex-1 bg-stone-200" />{{ t('login.or') }}<span class="h-px flex-1 bg-stone-200" />
          </div>

          <!-- Sign in / Create account tabs -->
          <div class="mt-4 grid grid-cols-2 rounded-full bg-stone-100 p-1 text-sm font-bold" role="tablist">
            <button
              v-for="m in (['login', 'register'] as const)"
              :key="m"
              type="button"
              role="tab"
              :aria-selected="mode === m"
              class="rounded-full py-2 transition"
              :class="mode === m ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'"
              @click="switchMode(m)"
            >
              {{ m === 'login' ? t('login.tabLogin') : t('login.tabRegister') }}
            </button>
          </div>

          <form class="mt-4 space-y-3" @submit.prevent="submitEmail">
            <div>
              <label for="login-email" class="text-sm font-bold text-stone-700">{{ t('login.emailLabel') }}</label>
              <input
                id="login-email"
                v-model="email"
                type="email"
                required
                inputmode="email"
                autocomplete="email"
                :placeholder="t('login.emailPlaceholder')"
                class="mt-1.5 w-full rounded-full border border-stone-300 bg-white px-5 py-3 text-[15px] focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            <div>
              <div class="flex items-center justify-between">
                <label for="login-password" class="text-sm font-bold text-stone-700">{{ t('login.passwordLabel') }}</label>
                <button type="button" class="text-xs font-semibold text-stone-500 hover:text-stone-800" @click="showPassword = !showPassword">
                  {{ showPassword ? t('login.hidePassword') : t('login.showPassword') }}
                </button>
              </div>
              <input
                id="login-password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                required
                minlength="8"
                :autocomplete="mode === 'register' ? 'new-password' : 'current-password'"
                class="mt-1.5 w-full rounded-full border border-stone-300 bg-white px-5 py-3 text-[15px] focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              <p v-if="mode === 'register'" class="mt-1 px-2 text-xs text-stone-500">{{ t('login.passwordHint') }}</p>
            </div>

            <div v-if="mode === 'register'">
              <label for="login-confirm" class="text-sm font-bold text-stone-700">{{ t('login.confirmLabel') }}</label>
              <input
                id="login-confirm"
                v-model="confirm"
                :type="showPassword ? 'text' : 'password'"
                required
                minlength="8"
                autocomplete="new-password"
                class="mt-1.5 w-full rounded-full border bg-white px-5 py-3 text-[15px] focus:outline-none focus:ring-2"
                :class="confirm && confirm !== password ? 'border-rose-400 focus:ring-rose-500/20' : 'border-stone-300 focus:border-brand-500 focus:ring-brand-500/20'"
              />
              <p v-if="confirm && confirm !== password" class="mt-1 px-2 text-xs text-rose-600">{{ t('login.mismatch') }}</p>
            </div>

            <button
              type="submit"
              :disabled="busy || !email.trim() || password.length < 8 || (mode === 'register' && confirm !== password)"
              class="btn w-full text-white"
              :class="mode === 'register' ? 'bg-brand-600 hover:bg-brand-700' : 'bg-stone-900 hover:bg-stone-800'"
            >
              <AppIcon :name="busy ? 'refresh' : mode === 'register' ? 'sparkles' : 'arrowRight'" class="h-5 w-5" :class="busy && 'animate-spin'" />
              {{ busy ? t('login.working') : mode === 'register' ? t('login.submitRegister') : t('login.submitLogin') }}
            </button>

            <p class="text-center text-sm text-stone-500">
              {{ mode === 'login' ? t('login.noAccount') : t('login.haveAccount') }}
              <button type="button" class="font-bold text-brand-700 hover:underline" @click="switchMode(mode === 'login' ? 'register' : 'login')">
                {{ mode === 'login' ? t('login.tabRegister') : t('login.tabLogin') }}
              </button>
            </p>
          </form>

          <p v-if="emailError" role="alert" class="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-rose-200">{{ emailError }}</p>
        </div>
      </div>

      <p class="mt-6 text-center text-xs text-stone-500">{{ t('login.privacy') }}</p>
    </div>
  </section>
</template>
