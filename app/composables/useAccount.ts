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

  /** Create an account with email + password (signs the user in). */
  async function registerWithPassword(email: string, password: string, confirm: string) {
    await $fetch('/api/auth/password/register', { method: 'POST', body: { email, password, confirm } });
    await fetchSession();
    await refresh();
  }

  /** Sign in with email + password. */
  async function loginWithPassword(email: string, password: string) {
    await $fetch('/api/auth/password/login', { method: 'POST', body: { email, password } });
    await fetchSession();
    await refresh();
  }

  async function signOut() {
    await clear();
    account.value = null;
    await navigateTo('/');
  }

  return { loggedIn, authUser, account, status, nextGeneration, refresh, loadStatus, signInWithGoogle, registerWithPassword, loginWithPassword, signOut };
}
