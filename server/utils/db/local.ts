/* =============================================================
 * Local backend (development only)
 * -------------------------------------------------------------
 * Saves everything as files in .data/kv/ using Nitro storage.
 * Works with zero setup, but only on ONE server process and the data
 * disappears if the server's disk is wiped. Use Supabase in production.
 * ============================================================= */
import type { Account, Job } from '#shared/types';
import { fail } from '../auth';
import type { Billing, Credentials, LoginCode, Store } from '../store';

interface PaymentRecord {
  paymentId: string;
  email: string;
  packId: string;
  credits: number;
  refunded?: boolean;
  createdAt: string;
}

const kv = () => useStorage('data');
const accountKey = (email: string) => `accounts:${email}`;
const jobKey = (id: string) => `jobs:${id}`;
const userJobsKey = (email: string) => `userjobs:${email}`;
const imageKey = (jobId: string, i: number) => `images:${jobId}:${i}`;
const paymentKey = (id: string) => `payments:${id}`;
const codeKey = (email: string) => `logincodes:${email}`;
const credKey = (email: string) => `credentials:${email}`;
const billingKey = (email: string) => `billing:${email}`;
const subKey = (id: string) => `subscriptions:${id}`;

const EMPTY_BILLING: Billing = {
  customerId: null, subscriptionId: null, plan: null, status: null, renewsAt: null, cancelAtPeriodEnd: false,
};

/** Runs account/payment changes one at a time per key (single-process lock). */
const locks = new Map<string, Promise<unknown>>();
function withLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const next = (locks.get(key) ?? Promise.resolve()).catch(() => {}).then(task);
  locks.set(key, next);
  next
    .finally(() => {
      if (locks.get(key) === next) locks.delete(key);
    })
    .catch(() => {}); // the caller handles the error; this only cleans up
  return next;
}

async function rawAccount(email: string): Promise<Account> {
  const existing = await kv().getItem<Account>(accountKey(email));
  if (existing) return existing;
  const fresh: Account = { email, credits: 0, freeGenerationUsed: false, createdAt: new Date().toISOString() };
  await kv().setItem(accountKey(email), fresh);
  return fresh;
}

/** Account + its monthly plan (kept in a separate key). */
async function getAccount(email: string): Promise<Account> {
  const account = await rawAccount(email);
  const b = await kv().getItem<Billing>(billingKey(email));
  return {
    ...account,
    subscription: b?.plan && b.status
      ? { plan: b.plan, status: b.status, renewsAt: b.renewsAt, cancelAtPeriodEnd: b.cancelAtPeriodEnd }
      : null,
  };
}

const saveAccount = ({ subscription: _s, ...a }: Account) => kv().setItem(accountKey(a.email), a);

function updateAccount<T>(email: string, change: (a: Account) => T): Promise<T> {
  return withLock(`acc:${email}`, async () => {
    const account = await rawAccount(email);
    const result = change(account);
    await saveAccount(account);
    return result;
  });
}

export function createLocalStore(): Store {
  return {
    kind: 'local',

    upsertProfile: (p) => getAccount(p.email), // profile comes from the login cookie in local mode
    getAccount,

    reserveGeneration: (email) =>
      updateAccount(email, (a) => {
        if (!a.freeGenerationUsed) {
          a.freeGenerationUsed = true;
          return { paid: false };
        }
        if (a.credits > 0) {
          a.credits -= 1;
          return { paid: true };
        }
        fail(402, 'NO_CREDITS', 'No credits left.');
      }),

    refundGeneration: (email, paid) =>
      updateAccount(email, (a) => {
        if (paid) a.credits += 1;
        else a.freeGenerationUsed = false;
      }),

    addCredits: (email, amount) =>
      updateAccount(email, (a) => {
        a.credits = Math.max(0, a.credits + amount);
        return a.credits;
      }),

    resetAccount: (email) =>
      updateAccount(email, (a) => {
        a.credits = 0;
        a.freeGenerationUsed = false;
        return { ...a };
      }),

    async createJob(job) {
      await kv().setItem(jobKey(job.id), job);
      const ids = (await kv().getItem<string[]>(userJobsKey(job.email))) ?? [];
      await kv().setItem(userJobsKey(job.email), [job.id, ...ids].slice(0, 200));
    },

    getJob: (id) => kv().getItem<Job>(jobKey(id)),

    finishJob: (id, patch) =>
      withLock(`job:${id}`, async () => {
        const job = await kv().getItem<Job>(jobKey(id));
        if (!job || job.status !== 'processing') return false;
        await kv().setItem(jobKey(id), { ...job, ...patch });
        return true;
      }),

    async listJobs(email, limit = 50) {
      const ids = ((await kv().getItem<string[]>(userJobsKey(email))) ?? []).slice(0, limit);
      const jobs = await Promise.all(ids.map((id) => kv().getItem<Job>(jobKey(id))));
      return jobs.filter((j): j is Job => !!j);
    },

    async saveImage(jobId, index, data) {
      await kv().setItemRaw(imageKey(jobId, index), data);
    },

    async getImage(jobId, index) {
      const raw = await kv().getItemRaw(imageKey(jobId, index));
      if (!raw) return null;
      return raw instanceof Uint8Array ? raw : new Uint8Array(raw as ArrayBuffer);
    },

    creditPayment: (p) =>
      withLock(`pay:${p.paymentId}`, async () => {
        if (await kv().getItem(paymentKey(p.paymentId))) return false;
        const record: PaymentRecord = { ...p, createdAt: new Date().toISOString() };
        await kv().setItem(paymentKey(p.paymentId), record);
        await updateAccount(p.email, (a) => {
          a.credits += p.credits;
        });
        return true;
      }),

    refundPayment: (paymentId) =>
      withLock(`pay:${paymentId}`, async () => {
        const record = await kv().getItem<PaymentRecord>(paymentKey(paymentId));
        if (!record || record.refunded) return false;
        await kv().setItem(paymentKey(paymentId), { ...record, refunded: true });
        await updateAccount(record.email, (a) => {
          a.credits = Math.max(0, a.credits - record.credits);
        });
        return true;
      }),

    async getBilling(email) {
      if (!(await kv().hasItem(accountKey(email)))) return null;
      return (await kv().getItem<Billing>(billingKey(email))) ?? { ...EMPTY_BILLING };
    },

    async updateBilling(email, patch) {
      await withLock(`bill:${email}`, async () => {
        await getAccount(email);
        const current = (await kv().getItem<Billing>(billingKey(email))) ?? { ...EMPTY_BILLING };
        const next = { ...current, ...patch };
        await kv().setItem(billingKey(email), next);
        if (next.subscriptionId) await kv().setItem(subKey(next.subscriptionId), email);
      });
    },

    findEmailBySubscription: (id) => kv().getItem<string>(subKey(id)),

    async getCredentials(email) {
      if (!(await kv().hasItem(accountKey(email)))) return null;
      return (await kv().getItem<Credentials>(credKey(email))) ?? { passwordHash: null, failedLogins: 0, lockedUntil: null };
    },

    async updateCredentials(email, patch) {
      const current = (await kv().getItem<Credentials>(credKey(email))) ?? { passwordHash: null, failedLogins: 0, lockedUntil: null };
      await kv().setItem(credKey(email), { ...current, ...patch });
    },

    getLoginCode: (email) => kv().getItem<LoginCode>(codeKey(email)),
    saveLoginCode: async (code) => {
      await kv().setItem(codeKey(code.email), code);
    },
    deleteLoginCode: async (email) => {
      await kv().removeItem(codeKey(email));
    },
  };
}
