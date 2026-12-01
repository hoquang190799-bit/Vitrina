/* =============================================================
 * server/utils/email.ts: send emails with Resend (https://resend.com)
 * -------------------------------------------------------------
 * Plain HTTPS call, so it works on Node and Cloudflare Workers.
 *   NUXT_RESEND_API_KEY = re_…
 *   NUXT_EMAIL_FROM     = "Vitrina <hola@your-domain.com>"  (domain verified in Resend)
 * ============================================================= */
import type { H3Event } from 'h3';
import { SITE } from '#shared/catalog';

export function emailConfig(event: H3Event) {
  const c = useRuntimeConfig(event);
  return { apiKey: String(c.resendApiKey || ''), from: String(c.emailFrom || '') };
}

export const emailConfigured = (event: H3Event) => Boolean(emailConfig(event).apiKey && emailConfig(event).from);

export async function sendEmail(event: H3Event, msg: { to: string; subject: string; html: string; text: string }) {
  const { apiKey, from } = emailConfig(event);
  try {
    await $fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: { from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text },
      timeout: 15_000,
    });
  } catch (err: any) {
    console.error('[email] Resend failed:', err?.response?.status, err?.data?.message || err?.message);
    throw createError({ statusCode: 502, statusMessage: 'EMAIL_FAILED', message: 'Could not send the email.' });
  }
}

/** The sign-in code email, in Spanish or English. */
export function loginCodeEmail(code: string, lang: 'es' | 'en') {
  const t =
    lang === 'en'
      ? {
          subject: `${code} is your ${SITE.name} code`,
          title: 'Your sign-in code',
          intro: `Use this code to sign in to ${SITE.name}:`,
          expires: 'It expires in 10 minutes.',
          ignore: 'If you didn’t request it, you can ignore this email.',
        }
      : {
          subject: `${code} es tu código de ${SITE.name}`,
          title: 'Tu código para ingresar',
          intro: `Usa este código para ingresar a ${SITE.name}:`,
          expires: 'Vence en 10 minutos.',
          ignore: 'Si no lo pediste, puedes ignorar este correo.',
        };

  const html = `<!doctype html><html><body style="margin:0;background:#fbf7f2;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
  <div style="max-width:440px;margin:0 auto;padding:32px 20px">
    <p style="font-size:20px;font-weight:800;margin:0 0 24px;color:#c2410c">${SITE.name}</p>
    <div style="background:#ffffff;border:1px solid #e7e5e4;border-radius:20px;padding:28px">
      <h1 style="font-size:20px;margin:0 0 8px">${t.title}</h1>
      <p style="margin:0 0 20px;color:#57534e">${t.intro}</p>
      <p style="font-size:34px;font-weight:800;letter-spacing:8px;margin:0 0 20px;text-align:center;background:#fff7ed;border-radius:14px;padding:14px 0">${code}</p>
      <p style="margin:0;color:#57534e;font-size:14px">${t.expires}</p>
    </div>
    <p style="margin:20px 4px 0;color:#a8a29e;font-size:12px">${t.ignore}</p>
  </div></body></html>`;

  const text = `${t.intro}\n\n${code}\n\n${t.expires}\n${t.ignore}`;
  return { subject: t.subject, html, text };
}
