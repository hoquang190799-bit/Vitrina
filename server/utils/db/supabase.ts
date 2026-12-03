/* =============================================================
 * Supabase backend (production)
 * -------------------------------------------------------------
 * Setup: run supabase/schema.sql once in the Supabase SQL editor, then set
 *   SUPABASE_URL         = https://<project>.supabase.co
 *   SUPABASE_SECRET_KEY  = the secret key (sb_secret_…) or legacy service_role key
 * The secret key bypasses RLS: keep it on the server only (never NUXT_PUBLIC_…).
 * ============================================================= */
import type { H3Event } from 'h3';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Account, Job } from '#shared/types';
import { fail } from '../auth';
import type { ProfileInput, Store } from '../store';

const BUCKET = 'generated';

export function supabaseConfigured(event?: H3Event): boolean {
  const c = useRuntimeConfig(event);
  return Boolean(c.supabaseUrl && c.supabaseSecretKey);
}

/* ---------- Row ⇄ app object mapping (snake_case in SQL, camelCase in code) ---------- */
type AccountRow = {
  email: string; credits: number; free_generation_used: boolean; created_at: string;
  dodo_customer_id?: string | null; subscription_id?: string | null; subscription_plan?: string | null;
  subscription_status?: string | null; subscription_renews_at?: string | null; subscription_cancel_at_period_end?: boolean | null;
};
type JobRow = {
  id: string; email: string; status: Job['status']; model_id: string; scene_id: string; discount: number | null;
  paid: boolean; outputs: number; error_code: string | null; fashn_id: string | null; demo: boolean;
  created_at: string; finished_at: string | null;
  meta: { pipeline?: Job['pipeline']; stage?: Job['stage']; cutoutIds?: string[] } | null;
};

const toAccount = (r: AccountRow): Account => ({
  email: r.email,
  credits: r.credits,
  freeGenerationUsed: r.free_generation_used,
  createdAt: r.created_at,
  subscription:
    r.subscription_plan && r.subscription_status
      ? {
          plan: r.subscription_plan,
          status: r.subscription_status,
          renewsAt: r.subscription_renews_at ?? null,
          cancelAtPeriodEnd: Boolean(r.subscription_cancel_at_period_end),
        }
      : null,
});

const toJob = (r: JobRow): Job => ({
  id: r.id, email: r.email, status: r.status, modelId: r.model_id, sceneId: r.scene_id, discount: r.discount,
  paid: r.paid, outputs: r.outputs, errorCode: r.error_code ?? undefined, fashnId: r.fashn_id ?? undefined,
  demo: r.demo, createdAt: r.created_at, finishedAt: r.finished_at ?? undefined,
  pipeline: r.meta?.pipeline, stage: r.meta?.stage, cutoutIds: r.meta?.cutoutIds,
});

const jobMeta = (j: Partial<Job>) => ({ pipeline: j.pipeline, stage: j.stage, cutoutIds: j.cutoutIds });

function jobPatchToRow(p: Partial<Job>): Partial<JobRow> {
  const row: Partial<JobRow> = {};
  // Callers send pipeline + stage + cutoutIds together when the AI progress changes.
  if (p.pipeline !== undefined || p.stage !== undefined || p.cutoutIds !== undefined) row.meta = jobMeta(p);
  if (p.status !== undefined) row.status = p.status;
  if (p.outputs !== undefined) row.outputs = p.outputs;
  if (p.errorCode !== undefined) row.error_code = p.errorCode;
  if (p.fashnId !== undefined) row.fashn_id = p.fashnId;
  if (p.finishedAt !== undefined) row.finished_at = p.finishedAt;
  return row;
}

/** Throws a logged 500 for unexpected database errors. */
function check<T>(result: { data: T; error: { message: string } | null }, what: string): T {
  if (result.error) {
    console.error(`[supabase] ${what}:`, result.error.message);
    fail(500, 'DB_ERROR');
  }
  return result.data;
}

export function createSupabaseStore(event?: H3Event): Store {
  const c = useRuntimeConfig(event);
  const sb: SupabaseClient = createClient(String(c.supabaseUrl), String(c.supabaseSecretKey), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async function ensureAccount(email: string) {
    check(await sb.from('accounts').upsert({ email }, { onConflict: 'email', ignoreDuplicates: true }), 'ensure account');
  }

  async function getAccount(email: string): Promise<Account> {
    const found = check(await sb.from('accounts').select('*').eq('email', email).maybeSingle(), 'get account');
    if (found) return toAccount(found as AccountRow);
    await ensureAccount(email);
    return toAccount(check(await sb.from('accounts').select('*').eq('email', email).single(), 'get account') as AccountRow);
  }

  return {
    kind: 'supabase',

    async upsertProfile(p: ProfileInput) {
      await ensureAccount(p.email);
      // Only overwrite fields we actually received (email sign-in has no name/photo).
      const changes: Record<string, string> = { last_login_at: new Date().toISOString() };
      if (p.name) changes.name = p.name;
      if (p.picture) changes.picture = p.picture;
      if (p.provider) changes.provider = p.provider;
      check(await sb.from('accounts').update(changes).eq('email', p.email), 'update profile');
      return getAccount(p.email);
    },

    getAccount,

    async reserveGeneration(email) {
      await ensureAccount(email);
      const { data, error } = await sb.rpc('reserve_generation', { p_email: email });
      if (error) {
        if (error.message.includes('NO_CREDITS')) fail(402, 'NO_CREDITS', 'No credits left.');
        console.error('[supabase] reserve_generation:', error.message);
        fail(500, 'DB_ERROR');
      }
      return { paid: Boolean(data) };
    },

    async refundGeneration(email, paid) {
      check(await sb.rpc('refund_generation', { p_email: email, p_paid: paid }), 'refund generation');
    },

    async addCredits(email, amount) {
      await ensureAccount(email);
      return Number(check(await sb.rpc('add_credits', { p_email: email, p_amount: amount }), 'add credits')) || 0;
    },

    async resetAccount(email) {
      await ensureAccount(email);
      check(await sb.from('accounts').update({ credits: 0, free_generation_used: false }).eq('email', email), 'reset account');
      return getAccount(email);
    },

    async createJob(job) {
      check(
        await sb.from('jobs').insert({
          id: job.id, email: job.email, status: job.status, model_id: job.modelId, scene_id: job.sceneId,
          discount: job.discount, paid: job.paid, outputs: job.outputs, error_code: job.errorCode ?? null,
          fashn_id: job.fashnId ?? null, demo: job.demo, created_at: job.createdAt, finished_at: job.finishedAt ?? null,
          meta: jobMeta(job),
        }),
        'create job'
      );
    },

    async getJob(id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null; // not a uuid → avoid a SQL error
      const row = check(await sb.from('jobs').select('*').eq('id', id).maybeSingle(), 'get job');
      return row ? toJob(row as JobRow) : null;
    },

    async finishJob(id, patch) {
      const rows = check(
        await sb.from('jobs').update(jobPatchToRow(patch)).eq('id', id).eq('status', 'processing').select('id'),
        'finish job'
      );
      return Array.isArray(rows) && rows.length > 0;
    },

    async listJobs(email, limit = 50) {
      const rows = check(
        await sb.from('jobs').select('*').eq('email', email).order('created_at', { ascending: false }).limit(limit),
        'list jobs'
      );
      return (rows as JobRow[]).map(toJob);
    },

    async saveImage(jobId, index, data) {
      const { error } = await sb.storage.from(BUCKET).upload(`${jobId}/${index}.jpg`, data, { contentType: 'image/jpeg', upsert: true });
      if (error) {
        console.error('[supabase] upload image:', error.message);
        fail(500, 'DB_ERROR');
      }
    },

    async getImage(jobId, index) {
      const { data, error } = await sb.storage.from(BUCKET).download(`${jobId}/${index}.jpg`);
      if (error || !data) return null;
      return new Uint8Array(await data.arrayBuffer());
    },

    async creditPayment(p) {
      return Boolean(
        check(
          await sb.rpc('credit_payment', { p_payment_id: p.paymentId, p_email: p.email, p_pack_id: p.packId, p_credits: p.credits }),
          'credit payment'
        )
      );
    },

    async refundPayment(paymentId) {
      return Boolean(check(await sb.rpc('refund_payment', { p_payment_id: paymentId }), 'refund payment'));
    },

    async getBilling(email) {
      const r = check(await sb.from('accounts').select('*').eq('email', email).maybeSingle(), 'get billing') as AccountRow | null;
      if (!r) return null;
      return {
        customerId: r.dodo_customer_id ?? null,
        subscriptionId: r.subscription_id ?? null,
        plan: r.subscription_plan ?? null,
        status: r.subscription_status ?? null,
        renewsAt: r.subscription_renews_at ?? null,
        cancelAtPeriodEnd: Boolean(r.subscription_cancel_at_period_end),
      };
    },

    async updateBilling(email, patch) {
      await ensureAccount(email);
      const row: Record<string, unknown> = {};
      if (patch.customerId !== undefined) row.dodo_customer_id = patch.customerId;
      if (patch.subscriptionId !== undefined) row.subscription_id = patch.subscriptionId;
      if (patch.plan !== undefined) row.subscription_plan = patch.plan;
      if (patch.status !== undefined) row.subscription_status = patch.status;
      if (patch.renewsAt !== undefined) row.subscription_renews_at = patch.renewsAt;
      if (patch.cancelAtPeriodEnd !== undefined) row.subscription_cancel_at_period_end = patch.cancelAtPeriodEnd;
      if (Object.keys(row).length) check(await sb.from('accounts').update(row).eq('email', email), 'update billing');
    },

    async findEmailBySubscription(subscriptionId) {
      const r = check(
        await sb.from('accounts').select('email').eq('subscription_id', subscriptionId).maybeSingle(),
        'find subscription'
      ) as { email: string } | null;
      return r?.email ?? null;
    },

    async getCredentials(email) {
      const r = check(
        await sb.from('accounts').select('password_hash, failed_logins, locked_until').eq('email', email).maybeSingle(),
        'get credentials'
      ) as any;
      if (!r) return null;
      return { passwordHash: r.password_hash, failedLogins: r.failed_logins ?? 0, lockedUntil: r.locked_until };
    },

    async updateCredentials(email, patch) {
      const row: Record<string, unknown> = {};
      if (patch.passwordHash !== undefined) row.password_hash = patch.passwordHash;
      if (patch.failedLogins !== undefined) row.failed_logins = patch.failedLogins;
      if (patch.lockedUntil !== undefined) row.locked_until = patch.lockedUntil;
      check(await sb.from('accounts').update(row).eq('email', email), 'update credentials');
    },

    async getLoginCode(email) {
      const r = check(await sb.from('login_codes').select('*').eq('email', email).maybeSingle(), 'get login code') as any;
      if (!r) return null;
      return {
        email: r.email, codeHash: r.code_hash, expiresAt: r.expires_at, attempts: r.attempts,
        lastSentAt: r.last_sent_at, windowStart: r.window_start, sendsInWindow: r.sends_in_window,
      };
    },

    async saveLoginCode(c) {
      check(
        await sb.from('login_codes').upsert(
          {
            email: c.email, code_hash: c.codeHash, expires_at: c.expiresAt, attempts: c.attempts,
            last_sent_at: c.lastSentAt, window_start: c.windowStart, sends_in_window: c.sendsInWindow,
          },
          { onConflict: 'email' }
        ),
        'save login code'
      );
    },

    async deleteLoginCode(email) {
      check(await sb.from('login_codes').delete().eq('email', email), 'delete login code');
    },
  };
}
