/* =============================================================
 * server/utils/store.ts: ONE place for everything we save
 * -------------------------------------------------------------
 * Two interchangeable backends with the same functions:
 *   • Supabase (production): Postgres tables + Storage bucket.
 *     Used automatically when SUPABASE_URL + SUPABASE_SECRET_KEY are set.
 *   • Local files (.data/kv): zero setup, for development only.
 * API routes only call `db().something(...)`, never a backend directly.
 * ============================================================= */
import type { H3Event } from 'h3';
import type { Account, Job } from '#shared/types';
import { demoToolsEnabled, fail } from './auth';
import { createLocalStore } from './db/local';
import { createSupabaseStore, supabaseConfigured } from './db/supabase';

export interface ProfileInput {
  email: string;
  name?: string;
  picture?: string;
  provider?: 'google' | 'email';
}

/** Dodo billing data of an account (server-only: never sent to the browser as-is). */
export interface Billing {
  customerId: string | null;
  subscriptionId: string | null;
  plan: string | null;
  status: string | null;
  renewsAt: string | null;
  cancelAtPeriodEnd: boolean;
}

/** Password sign-in data of an account (null passwordHash = no password, e.g. Google-only). */
export interface Credentials {
  passwordHash: string | null;
  failedLogins: number;
  lockedUntil: string | null;
}

/** An emailed sign-in code (only its hash is stored). */
export interface LoginCode {
  email: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  lastSentAt: string;
  windowStart: string;
  sendsInWindow: number;
}

export interface PaymentInput {
  paymentId: string;
  email: string;
  packId: string;
  credits: number;
}

export interface Store {
  readonly kind: 'supabase' | 'local';

  /* Accounts & credits */
  upsertProfile(profile: ProfileInput): Promise<Account>; // on every login
  getAccount(email: string): Promise<Account>; // creates the account if missing
  reserveGeneration(email: string): Promise<{ paid: boolean }>; // throws 402 NO_CREDITS
  refundGeneration(email: string, paid: boolean): Promise<void>;
  addCredits(email: string, amount: number): Promise<number>; // negative = remove (min 0)
  resetAccount(email: string): Promise<Account>; // testing only

  /* Jobs (one per "Create 3 photos") */
  createJob(job: Job): Promise<void>;
  getJob(id: string): Promise<Job | null>;
  /** Updates a job ONLY if it is still 'processing'. Returns false if someone else finished it first. */
  finishJob(id: string, patch: Pick<Job, 'status'> & Partial<Job>): Promise<boolean>;
  listJobs(email: string, limit?: number): Promise<Job[]>;

  /* Photos */
  saveImage(jobId: string, index: number, data: Uint8Array): Promise<void>;
  getImage(jobId: string, index: number): Promise<Uint8Array | null>;

  /* Payments (each Dodo payment credited exactly once) */
  creditPayment(payment: PaymentInput): Promise<boolean>; // false = already credited
  refundPayment(paymentId: string): Promise<boolean>; // false = unknown or already refunded

  /* Monthly plans (Dodo subscriptions) */
  getBilling(email: string): Promise<Billing | null>;
  updateBilling(email: string, patch: Partial<Billing>): Promise<void>;
  findEmailBySubscription(subscriptionId: string): Promise<string | null>;

  /* Email + password */
  getCredentials(email: string): Promise<Credentials | null>; // null = no account with this email
  updateCredentials(email: string, patch: Partial<Credentials>): Promise<void>;

  /* Email sign-in codes (kept for a future "forgot password" flow) */
  getLoginCode(email: string): Promise<LoginCode | null>;
  saveLoginCode(code: LoginCode): Promise<void>;
  deleteLoginCode(email: string): Promise<void>;
}

let instance: Store | null = null;

/** True when running on Cloudflare Workers (no local disk there). */
const onCloudflare = () => typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

/**
 * The active store (Supabase if configured, otherwise local files).
 * Pass the request `event`: on Cloudflare, secrets are read per request.
 */
export function db(event?: H3Event): Store {
  if (instance) return instance;

  if (supabaseConfigured(event)) {
    instance = createSupabaseStore(event);
  } else if (onCloudflare() && !(event && demoToolsEnabled(event))) {
    // Cloudflare has no disk: without Supabase every account and photo would be lost.
    console.error('[store] Supabase is not configured. Set NUXT_SUPABASE_URL and NUXT_SUPABASE_SECRET_KEY.');
    fail(500, 'SUPABASE_REQUIRED');
  } else {
    instance = createLocalStore(); // dev: files in .data/ · Cloudflare + demo tools: memory only (testing)
  }
  console.info(`[store] using ${instance.kind} storage`);
  return instance;
}
