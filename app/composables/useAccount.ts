/* =============================================================
 * useAccount: signed-in user, credit balance and app features
 * -------------------------------------------------------------
 * Login comes from nuxt-auth-utils (cookie). Credits live on the
 * server (GET /api/me) so they can't be changed from the browser.
 * ============================================================= */
import type { Account, AppStatus, AuthUser, MeResponse } from '#shared/types';

export function useAccount() {
  const { loggedIn, user, fetch: fetchSession, clear } = useUserSession();
  const account = useState<Account | null>('account', () => null);
  const status = useState<AppStatus | null>('appStatus', () => null);

  const authUser = computed(() => (loggedIn.value ? (user.value as AuthUser) : null));

  /** What the next "Generate" click costs: 'free', 'credit' or 'none'. */
  const nextGeneration = computed<'free' | 'credit' | 'none'>(() => {
    if (!account.value) return 'none';
    if (!account.value.freeGenerationUsed) return 'free';
    return account.value.credits > 0 ? 'credit' : 'none';
  });

  async function refresh() {
    if (!loggedIn.value) {
      account.value = null;
      return;
    }
    try {
      account.value = (await $fetch<MeResponse>('/api/me')).account;
    } catch (err: any) {
      if (err?.statusCode === 401) await signOut();
    }
  }

  async function loadStatus() {
    if (!status.value) status.value = await $fetch<AppStatus>('/api/status').catch(() => null);
  }

  /** Full-page redirect to Google, then back to `redirect`. */
  function signInWithGoogle(redirect = '/studio') {
    useCookie('login_redirect', { maxAge: 600, sameSite: 'lax' }).value = redirect;
    window.location.href = '/auth/google';
  }

  /** Step 1 of email sign-in: send a 6-digit code to this address. */
  async function sendEmailCode(email: string, lang: 'es' | 'en') {
    return $fetch<{ ok: boolean; cooldown: number; devCode?: string }>('/api/auth/email/send', {
      method: 'POST',
      body: { email, lang },
    });
  }

  /** Step 2: check the code; on success the user is signed in. */
  async function verifyEmailCode(email: string, code: string) {
    await $fetch('/api/auth/email/verify', { method: 'POST', body: { email, code } });
    await fetchSession();
    await refresh();
  }

  async function signOut() {
    await clear();
    account.value = null;
    await navigateTo('/');
  }

  return { loggedIn, authUser, account, status, nextGeneration, refresh, loadStatus, signInWithGoogle, sendEmailCode, verifyEmailCode, signOut };
}
