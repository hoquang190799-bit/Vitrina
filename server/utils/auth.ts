/* =============================================================
 * server/utils/auth.ts: login helpers for API routes
 * ============================================================= */
import type { H3Event } from 'h3';
import type { AuthUser } from '#shared/types';

/** Returns the signed-in user or throws 401 UNAUTHORIZED. */
export async function requireUser(event: H3Event): Promise<AuthUser> {
  const session = await getUserSession(event);
  if (!session.user?.email) {
    throw createError({ statusCode: 401, statusMessage: 'UNAUTHORIZED', message: 'Please sign in.' });
  }
  return session.user as AuthUser;
}

/** Demo login + free test credits (never enable for real customers). */
export function demoToolsEnabled(event: H3Event): boolean {
  return String(useRuntimeConfig(event).demoTools).toLowerCase() === 'true';
}

export function requireDemoTools(event: H3Event) {
  if (!demoToolsEnabled(event)) {
    throw createError({ statusCode: 403, statusMessage: 'DEMO_DISABLED', message: 'Demo tools are disabled.' });
  }
}

export function googleEnabled(event: H3Event): boolean {
  const google = (useRuntimeConfig(event).oauth as any)?.google ?? {};
  return Boolean(google.clientId && google.clientSecret);
}

/** Short helper to throw an error the UI can translate (statusMessage = error code). */
export function fail(statusCode: number, code: string, message = code): never {
  throw createError({ statusCode, statusMessage: code, message });
}
