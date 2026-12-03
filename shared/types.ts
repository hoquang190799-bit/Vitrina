/* =============================================================
 * shared/types.ts: data shapes used by the browser and the server
 * ============================================================= */

export interface AuthUser {
  email: string; // lowercase
  name: string;
  picture?: string;
  provider: 'google' | 'email';
}

/** Monthly plan state (from Dodo subscription webhooks). */
export interface SubscriptionInfo {
  plan: string; // 'shop' | 'pro'
  status: string; // 'active' | 'on_hold' | 'cancelled' | 'expired' | ...
  renewsAt: string | null;
  cancelAtPeriodEnd: boolean;
}

/** Account balance, stored on the server (can't be changed from the browser). */
export interface Account {
  email: string;
  credits: number; // paid generations left (1 credit = 3 photos)
  freeGenerationUsed: boolean; // every account gets 1 free, watermarked generation
  createdAt: string;
  subscription?: SubscriptionInfo | null;
}

export type JobStatus = 'processing' | 'completed' | 'failed';

/** One "Generate" click → 3 photos. */
export interface Job {
  id: string;
  email: string;
  status: JobStatus;
  /** 'woman' | 'man' | 'curvy' (AI model) · 'preset:<id>' (catalog model photo) · 'upload' (shop's own model photo) */
  modelId: string;
  /** '<background preset id>' · 'upload' (shop's own background photo) */
  sceneId: string;
  /** 'p2m' = AI model (product-to-model) · 'tryon' = model photo (try-on → cut out → new background) */
  pipeline?: 'p2m' | 'tryon' | 'gemini';
  /** Multi-step progress for 'tryon': 'generate' → 'cutout' */
  stage?: 'generate' | 'cutout';
  cutoutIds?: string[];
  discount: number | null; // e.g. 20 → "-20% OFF" badge (drawn by code, not by AI)
  paid: boolean; // false = free generation → watermarked photos
  outputs: number; // number of stored photos
  errorCode?: string;
  fashnId?: string;
  demo: boolean; // true = made without AI (no FASHN key)
  createdAt: string;
  finishedAt?: string;
}

export interface MeResponse {
  user: AuthUser;
  account: Account;
}

export interface AppStatus {
  googleEnabled: boolean;
  emailLogin: boolean; // email + password sign-in available
  demoTools: boolean; // test credits panel (dev only)
  aiEnabled: boolean; // an AI provider is configured (otherwise demo images)
  aiProvider: 'gemini' | 'fashn' | 'demo';
  paymentsEnabled: boolean; // Dodo Payments configured
  storage: 'supabase' | 'local' | 'missing'; // where accounts, jobs and photos are saved
}

export type ImageFormat = 'feed' | 'square' | 'story';

/** Studio choices (sent to POST /api/generate). */
export type ModelChoice = { type: 'ai' | 'preset' | 'upload'; id: string };
export type BackgroundChoice = { type: 'preset' | 'upload'; id: string };
