/* Open the "Buy credits" modal from anywhere, and start a Dodo checkout. */
export function useBuyModal() {
  const open = useState('buyModalOpen', () => false);
  const buying = useState<string | null>('buyingPack', () => null);
  const error = useState('buyError', () => '');
  const { lang } = useLocale();
  const toMessage = useApiError();

  async function buy(packId: string) {
    const { loggedIn } = useUserSession();
    if (!loggedIn.value) return navigateTo({ path: '/login', query: { redirect: '/studio?buy=1' } });

    buying.value = packId;
    error.value = '';
    try {
      const { url } = await $fetch<{ url: string }>('/api/checkout', { method: 'POST', body: { packId, lang: lang.value } });
      if (url.startsWith('/')) await navigateTo(url); // demo purchase
      else window.location.href = url; // Dodo Payments hosted checkout
    } catch (err) {
      error.value = toMessage(err);
      buying.value = null;
    }
  }

  /** Change or cancel the monthly plan (Dodo customer portal). */
  async function manage() {
    buying.value = 'manage';
    error.value = '';
    try {
      const { url } = await $fetch<{ url: string | null }>('/api/billing/portal', { method: 'POST', body: { lang: lang.value } });
      if (url) window.location.href = url;
      else {
        await useAccount().refresh(); // demo mode: toggled locally
        buying.value = null;
      }
    } catch (err) {
      error.value = toMessage(err);
      buying.value = null;
    }
  }

  return { open, buying, error, buy, manage, openBuy: () => (open.value = true), closeBuy: () => (open.value = false) };
}
