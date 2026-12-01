/* =============================================================
 * useLocale: tiny translation helper (neutral Latin American Spanish + English)
 * -------------------------------------------------------------
 *   const { t, tm, lang, setLang, loc } = useLocale()
 *   t('studio.title')                 → text
 *   t('nav.credits', { n: 5 })        → "5 créditos"
 *   tm('landing.steps')               → arrays/objects from the dictionary
 *   loc({ es: 'Mujer', en: 'Woman' }) → text from catalog presets
 * The language is kept in a cookie so it survives reloads.
 * ============================================================= */
import type { Lang, Localized } from '#shared/catalog';
import es from '~/i18n/es';
import en from '~/i18n/en';

const DICTIONARIES = { es, en } as const;

function lookup(dict: unknown, path: string): unknown {
  return path.split('.').reduce<any>((node, key) => (node == null ? undefined : node[key]), dict);
}

export function useLocale() {
  const cookie = useCookie<Lang>('lang', { default: () => 'es', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  const lang = computed<Lang>(() => (cookie.value === 'en' ? 'en' : 'es'));

  function t(path: string, params: Record<string, string | number> = {}): string {
    const value = lookup(DICTIONARIES[lang.value], path) ?? lookup(DICTIONARIES.es, path);
    if (typeof value !== 'string') return path;
    return value.replace(/\{(\w+)\}/g, (_, key) => String(params[key] ?? `{${key}}`));
  }

  /** For lists/objects in the dictionary (steps, FAQ…). */
  function tm<T = any>(path: string): T {
    return (lookup(DICTIONARIES[lang.value], path) ?? lookup(DICTIONARIES.es, path)) as T;
  }

  const loc = (value: Localized) => value[lang.value] ?? value.es;

  function setLang(value: Lang) {
    cookie.value = value;
  }

  // Keep <html lang> in sync for accessibility and SEO.
  useHead({ htmlAttrs: { lang: computed(() => (lang.value === 'es' ? 'es' : 'en')) } });

  return { lang, t, tm, loc, setLang };
}

/** Turns an API error into a translated, friendly sentence. */
export function useApiError() {
  const { t } = useLocale();
  return (err: any): string => {
    const code = err?.data?.statusMessage || err?.statusMessage;
    if (code && t(`errors.${code}`) !== `errors.${code}`) return t(`errors.${code}`);
    if (!err?.statusCode && !err?.response) return t('errors.NETWORK');
    return t('errors.GENERIC');
  };
}
