/* =============================================================
 * utils/inAppBrowser.ts
 * -------------------------------------------------------------
 * Google blocks sign-in inside in-app browsers (Instagram, Facebook,
 * Messenger, TikTok…) with "Error 403: disallowed_useragent".
 * Our ads run on Instagram/Facebook, so many visitors land in one of
 * these browsers. We detect them and ask to open Chrome/Safari.
 * ============================================================= */

/** Returns the in-app browser's name, or null for a normal browser. */
export function detectInAppBrowser(): string | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/Messenger|FB_IAB\/MESSENGER/i.test(ua)) return 'Messenger';
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return 'Facebook';
  if (/musical_ly|TikTok|BytedanceWebview/i.test(ua)) return 'TikTok';
  if (/; wv\)/.test(ua)) return 'app'; // generic Android WebView
  return null;
}

export const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

/** Android "intent" link that opens the current page in Chrome. */
export function openInChromeUrl(): string {
  const { host, pathname, search, protocol } = window.location;
  return `intent://${host}${pathname}${search}#Intent;scheme=${protocol.replace(':', '')};package=com.android.chrome;end`;
}
