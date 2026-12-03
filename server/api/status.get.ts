/* GET /api/status: which features are configured (never returns secrets) */
import type { AppStatus } from '#shared/types';
import { demoToolsEnabled, googleEnabled } from '../utils/auth';
import { paymentsEnabled } from '../utils/dodo';
import { fashnApiKey } from '../utils/fashn';
import { geminiEnabled } from '../utils/gemini';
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
    emailLogin: true, // email + password sign-in is always available
    demoTools: demoToolsEnabled(event),
    aiEnabled: geminiEnabled(event) || Boolean(fashnApiKey(event)),
    aiProvider: geminiEnabled(event) ? 'gemini' : fashnApiKey(event) ? 'fashn' : 'demo',
    paymentsEnabled: paymentsEnabled(event),
    storage,
  };
});
