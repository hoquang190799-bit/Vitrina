// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  // Google login + encrypted session cookie (https://github.com/atinux/nuxt-auth-utils)
  modules: ['nuxt-auth-utils'],

  css: ['~/assets/css/main.css'],

  /**
   * Server build. `npm run build` targets Node; `npm run build:cf` targets Cloudflare Workers
   * (preset cloudflare_module). Image processing uses WebAssembly (photon + resvg), which
   * needs `experimental.wasm`. `deployConfig` writes the wrangler config so `npx wrangler deploy` works.
   */
  nitro: {
    experimental: { wasm: true },
    cloudflare: { deployConfig: true, nodeCompat: true },
  },
  vite: { plugins: [tailwindcss()] },

  app: {
    head: {
      htmlAttrs: { lang: 'es' },
      title: 'Vitrina · Fotos con modelo para tu tienda de ropa',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#C2410C' },
        {
          name: 'description',
          content:
            'Sube la foto de tu prenda y recibe 3 fotos con modelo listas para Instagram y WhatsApp. Para tiendas de ropa y emprendedoras.',
        },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
        },
      ],
    },
  },

  // The studio and gallery need the browser (uploads, localStorage-free but heavy UI): render them client-side.
  // (We use routeRules, not the global `ssr: false`, which breaks `nuxt dev` in Nuxt 4.4.)
  routeRules: {
    '/studio': { ssr: false },
    '/gallery': { ssr: false },
    '/checkout/**': { ssr: false },
  },

  /**
   * Server-only settings (never sent to the browser).
   *
   * ⚠️ Secrets are read at RUNTIME from NUXT_* variables:
   *    - local: in `.env` (npm run dev loads it)
   *    - Cloudflare: Workers → Settings → Variables and Secrets
   *    e.g. supabaseSecretKey ← NUXT_SUPABASE_SECRET_KEY, fashnApiKey ← NUXT_FASHN_API_KEY.
   * Nothing secret is read here at build time, so it never ends up inside the build output.
   * (`devOnly` also accepts the older names like SUPABASE_URL, but only in `npm run dev`.)
   */
  runtimeConfig: {
    // Login cookie: valid 30 days. Each visit (max once a day) renews it for 30 more days
    // (see server/api/me.get.ts), so users only sign in again after 30 days of inactivity.
    // The password comes from NUXT_SESSION_PASSWORD.
    session: { maxAge: 60 * 60 * 24 * 30 },

    // Supabase (database + photo storage). Empty = local files in .data/ (development only).
    supabaseUrl: devOnly('SUPABASE_URL'),
    supabaseSecretKey: devOnly('SUPABASE_SECRET_KEY'),

    // Email sign-in codes (Resend). NUXT_EMAIL_FROM must use a domain verified in Resend.
    resendApiKey: devOnly('RESEND_API_KEY'),
    emailFrom: 'Vitrina <onboarding@resend.dev>', // NUXT_EMAIL_FROM="Vitrina <hola@your-domain.com>"

    // Google Gemini image model (preferred AI when set). See server/utils/gemini.ts.
    // Vertex AI: NUXT_GOOGLE_CLOUD_CREDENTIALS = service account JSON (uses Google Cloud credits).
    // Or AI Studio: NUXT_GEMINI_API_KEY.
    googleCloudCredentials: devOnly('GOOGLE_CLOUD_CREDENTIALS'),
    googleCloudLocation: 'global',
    geminiApiKey: devOnly('GEMINI_API_KEY'),
    // Models tried in order (model@location). Nano Banana 2 first, 2.5 Flash Image when it is busy.
    geminiImageModel: 'gemini-3.1-flash-image@global,gemini-2.5-flash-image@us-central1', // NUXT_GEMINI_IMAGE_MODEL

    // FASHN (used only when Gemini is not configured)
    fashnApiKey: devOnly('FASHN_API_KEY'),
    fashnGenerationMode: 'fast', // NUXT_FASHN_GENERATION_MODE: fast | balanced | quality

    dodoApiKey: devOnly('DODO_PAYMENTS_API_KEY'),
    dodoWebhookKey: devOnly('DODO_PAYMENTS_WEBHOOK_KEY'),
    dodoEnvironment: 'test_mode', // NUXT_DODO_ENVIRONMENT: test_mode | live_mode
    dodoProductStarter: devOnly('DODO_PRODUCT_STARTER'), // one-time US$9
    dodoProductShop: devOnly('DODO_PRODUCT_SHOP'), // monthly US$19
    dodoProductPro: devOnly('DODO_PRODUCT_PRO'), // monthly US$59

    // Dev helpers (test credits panel, sign-in code shown on screen without Resend):
    // ON in dev, OFF in production (NUXT_DEMO_TOOLS=true forces it on, never do that on the real site).
    demoTools: process.env.NODE_ENV === 'production' ? 'false' : 'true',

    public: {
      siteUrl: 'http://localhost:3000', // NUXT_PUBLIC_SITE_URL=https://your-domain
    },
  },
});

/** Reads an old-style env name during `npm run dev` only (never baked into a production build). */
function devOnly(name: string): string {
  return process.env.NODE_ENV === 'production' ? '' : process.env[name] || '';
}
