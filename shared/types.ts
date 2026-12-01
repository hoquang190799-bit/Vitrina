/* =============================================================
 * shared/types.ts: data shapes used by the browser and the server
 * ============================================================= */

export interface AuthUser {
  email: string; // lowercase
  name: string;
  picture?: string;
  provider: 'google' | 'email';
}

/** Account balance, stored on the server (can't be changed from the browser). */
export interface Account {
  email: string;
  credits: number; // paid generations left (1 credit = 3 photos)
  freeGenerationUsed: boolean; // every account gets 1 free, watermarked generation
  createdAt: string;
}

export type JobStatus = 'processing' | 'completed' | 'failed';

/** One "Generate" click → 3 photos. */
export interface Job {
  id: string;
  email: string;
  status: JobStatus;
  modelId: string;
  sceneId: string;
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
  emailLogin: boolean; // email + 6-digit code sign-in available (Resend configured, or dev)
  demoTools: boolean; // test credits panel (dev only)
  aiEnabled: boolean; // FASHN key configured (otherwise demo images)
  paymentsEnabled: boolean; // Dodo Payments configured
  storage: 'supabase' | 'local' | 'missing'; // where accounts, jobs and photos are saved
}

export type ImageFormat = 'feed' | 'square' | 'story';
