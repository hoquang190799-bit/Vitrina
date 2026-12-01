<script setup lang="ts">
/* =============================================================
 * Sign-in page
 *   • "Continuar con Google"
 *   • or email + 6-digit code (works everywhere, including the
 *     Instagram/Facebook in-app browser where Google is blocked)
 * Same email = same account, whichever method is used.
 * ============================================================= */
const { t, lang } = useLocale();
const route = useRoute();
const { loggedIn, status, signInWithGoogle, sendEmailCode, verifyEmailCode } = useAccount();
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

/* ---------- Email + code ---------- */
const step = ref<'email' | 'code'>('email');
const email = ref('');
const code = ref('');
const busy = ref(false);
const emailError = ref('');
const devCode = ref(''); // only in development without Resend
const cooldown = ref(0);
const codeInput = ref<HTMLInputElement | null>(null);
let timer: ReturnType<typeof setInterval> | null = null;

function startCooldown(seconds: number) {
  cooldown.value = seconds;
  if (timer) clearInterval(timer);
  timer = setInterval(() => {
    cooldown.value = Math.max(0, cooldown.value - 1);
    if (!cooldown.value && timer) clearInterval(timer);
  }, 1000);
}
onBeforeUnmount(() => timer && clearInterval(timer));

async function sendCode() {
  emailError.value = '';
  busy.value = true;
  try {
    const res = await sendEmailCode(email.value.trim(), lang.value);
    devCode.value = res.devCode ?? '';
    step.value = 'code';
    code.value = '';
    startCooldown(res.cooldown);
    await nextTick();
    codeInput.value?.focus();
  } catch (err: any) {
    emailError.value = toMessage(err);
    const retryAfter = Number(err?.data?.data?.retryAfter);
    if (retryAfter > 0 && step.value === 'code') startCooldown(retryAfter);
  } finally {
    busy.value = false;
  }
}

async function verify() {
  emailError.value = '';
  busy.value = true;
  try {
    await verifyEmailCode(email.value.trim(), code.value);
    // watchEffect above redirects once signed in
  } catch (err) {
    emailError.value = toMessage(err);
    code.value = '';
    codeInput.value?.focus();
  } finally {
    busy.value = false;
  }
}

// Submit automatically when 6 digits are typed or pasted.
watch(code, (value) => {
  const digits = value.replace(/\D/g, '').slice(0, 6);
  if (digits !== value) code.value = digits;
  else if (digits.length === 6 && !busy.value) verify();
});

function changeEmail() {
  step.value = 'email';
  code.value = '';
  devCode.value = '';
  emailError.value = '';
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

        <!-- ===== Email + 6-digit code ===== -->
        <div v-if="status?.emailLogin">
          <div class="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-stone-400" :class="inApp && 'hidden'">
            <span class="h-px flex-1 bg-stone-200" />{{ t('login.or') }}<span class="h-px flex-1 bg-stone-200" />
          </div>

          <!-- Step 1: email -->
          <form v-if="step === 'email'" class="mt-4" @submit.prevent="sendCode">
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
            <button type="submit" :disabled="busy || !email.trim()" class="btn mt-3 w-full bg-stone-900 text-white hover:bg-stone-800">
              <AppIcon :name="busy ? 'refresh' : 'arrowRight'" class="h-5 w-5" :class="busy && 'animate-spin'" />
              {{ busy ? t('login.sending') : t('login.sendCode') }}
            </button>
          </form>

          <!-- Step 2: code -->
          <form v-else class="mt-4" @submit.prevent="verify">
            <p class="text-sm font-semibold text-stone-800">{{ t('login.codeSentTo', { email }) }}</p>
            <p class="mt-0.5 text-xs text-stone-500">{{ t('login.codeHint') }}</p>
            <p v-if="devCode" class="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
              {{ t('login.devCode', { code: devCode }) }}
            </p>
            <label for="login-code" class="sr-only">{{ t('login.codeLabel') }}</label>
            <input
              id="login-code"
              ref="codeInput"
              v-model="code"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              placeholder="••••••"
              class="mt-3 w-full rounded-2xl border border-stone-300 bg-white py-3 text-center text-3xl font-extrabold tracking-[0.5em] focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            <button type="submit" :disabled="busy || code.length !== 6" class="btn mt-3 w-full bg-brand-600 text-white hover:bg-brand-700">
              <AppIcon :name="busy ? 'refresh' : 'check'" class="h-5 w-5" :class="busy && 'animate-spin'" />
              {{ busy ? t('login.verifying') : t('login.verify') }}
            </button>
            <div class="mt-3 flex items-center justify-between text-sm">
              <button type="button" class="font-semibold text-stone-500 hover:text-stone-800" @click="changeEmail">{{ t('login.changeEmail') }}</button>
              <button type="button" :disabled="cooldown > 0 || busy" class="font-semibold text-brand-700 hover:underline disabled:text-stone-400 disabled:no-underline" @click="sendCode">
                {{ cooldown > 0 ? t('login.resendIn', { s: cooldown }) : t('login.resend') }}
              </button>
            </div>
          </form>

          <p v-if="emailError" role="alert" class="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-rose-200">{{ emailError }}</p>
        </div>
      </div>

      <p class="mt-6 text-center text-xs text-stone-500">{{ t('login.privacy') }}</p>
    </div>
  </section>
</template>
