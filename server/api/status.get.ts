/* GET /api/status: which features are configured (never returns secrets) */
import type { AppStatus } from '#shared/types';
import { demoToolsEnabled, googleEnabled } from '../utils/auth';
import { paymentsEnabled } from '../utils/dodo';
import { emailConfigured } from '../utils/email';
import { fashnApiKey } from '../utils/fashn';
import { db } from '../utils/store';

export default defineEventHandler((event): AppStatus => {
  let storage: AppStatus['storage'] = 'missing';
  try {
    storage = db(event).kind;
  } catch {
    /* Supabase not configured on Cloudflare: reported as 'missing' */
  }
  return {
    googleEnabled: googleEnabled(event),
    // Email sign-in works with Resend, or in development (code shown on screen).
    emailLogin: emailConfigured(event) || demoToolsEnabled(event),
    demoTools: demoToolsEnabled(event),
    aiEnabled: Boolean(fashnApiKey(event)),
    paymentsEnabled: paymentsEnabled(event),
    storage,
  };
});
