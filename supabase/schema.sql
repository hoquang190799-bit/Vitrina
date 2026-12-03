-- =================================================================
-- Vitrina: Supabase schema
-- Run once in Supabase → SQL Editor → "New query" → paste → Run.
-- Safe to run again (uses IF NOT EXISTS / OR REPLACE).
--
-- Only the SERVER talks to Supabase (with the secret / service_role key).
-- RLS is ON with no policies, so the public "anon" key can read NOTHING.
-- =================================================================

-- ---------- Users and their credit balance ----------
create table if not exists public.accounts (
  email                text primary key,                 -- lowercase Google email
  name                 text,
  picture              text,
  provider             text not null default 'google',   -- 'google' | 'email' (last sign-in method)
  credits              integer not null default 0 check (credits >= 0),
  free_generation_used boolean not null default false,   -- 1 free watermarked generation per account
  created_at           timestamptz not null default now(),
  last_login_at        timestamptz
);

-- Email + password sign-in (Google-only accounts have no password_hash).
alter table public.accounts add column if not exists password_hash text;          -- scrypt hash, never the password
alter table public.accounts add column if not exists failed_logins integer not null default 0;
alter table public.accounts add column if not exists locked_until  timestamptz;   -- 15 min lock after 5 wrong passwords

-- Monthly plans (Dodo Payments subscriptions). One-time packs don't use these columns.
alter table public.accounts add column if not exists dodo_customer_id       text;        -- for the "Manage plan" portal
alter table public.accounts add column if not exists subscription_id        text;
alter table public.accounts add column if not exists subscription_plan      text;        -- 'shop' | 'pro'
alter table public.accounts add column if not exists subscription_status    text;        -- active | on_hold | cancelled | expired | ...
alter table public.accounts add column if not exists subscription_renews_at timestamptz;
alter table public.accounts add column if not exists subscription_cancel_at_period_end boolean not null default false;

-- ---------- One row per "Create 3 photos" click ----------
create table if not exists public.jobs (
  id          uuid primary key,
  email       text not null references public.accounts(email) on delete cascade,
  status      text not null check (status in ('processing', 'completed', 'failed')),
  model_id    text not null,
  scene_id    text not null,
  discount    integer check (discount between 1 and 90),
  paid        boolean not null,           -- false = free generation → watermark
  outputs     integer not null default 0, -- number of stored photos
  error_code  text,
  fashn_id    text,
  demo        boolean not null default false,
  created_at  timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists jobs_email_created_idx on public.jobs (email, created_at desc);
-- Extra job details (model/background choice, multi-step AI progress) as JSON.
alter table public.jobs add column if not exists meta jsonb not null default '{}'::jsonb;

-- ---------- Dodo Payments (each payment credited exactly once) ----------
create table if not exists public.payments (
  payment_id text primary key,            -- Dodo payment_id
  email      text not null,
  pack_id    text not null,
  credits    integer not null,
  refunded   boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Email sign-in codes (one active code per email) ----------
-- Only a SHA-256 hash of the 6-digit code is stored, never the code itself.
create table if not exists public.login_codes (
  email           text primary key,
  code_hash       text not null,
  expires_at      timestamptz not null,            -- 10 minutes after sending
  attempts        integer not null default 0,      -- wrong guesses (max 5)
  last_sent_at    timestamptz not null default now(),
  window_start    timestamptz not null default now(),
  sends_in_window integer not null default 1       -- max 5 emails per hour
);

alter table public.accounts    enable row level security;
alter table public.jobs        enable row level security;
alter table public.payments    enable row level security;
alter table public.login_codes enable row level security;

-- Newer Supabase projects no longer grant table access to the API roles automatically.
-- The server (secret / service_role key) needs it explicitly; anon/authenticated get nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.accounts, public.jobs, public.payments, public.login_codes to service_role;
revoke all on public.accounts, public.jobs, public.payments, public.login_codes from anon, authenticated;

-- ---------- Private bucket for generated photos ----------
insert into storage.buckets (id, name, public)
values ('generated', 'generated', false)
on conflict (id) do nothing;

-- =================================================================
-- Credit functions: each runs in ONE transaction with a row lock,
-- so two clicks / two servers can never spend the same credit twice.
-- =================================================================

-- Spend one generation: the free one first, then paid credits.
-- Returns true = paid credit used, false = free (watermarked) generation.
-- Raises 'NO_CREDITS' when nothing is left.
create or replace function public.reserve_generation(p_email text)
returns boolean
language plpgsql
as $$
declare
  acc public.accounts%rowtype;
begin
  select * into acc from public.accounts where email = p_email for update;
  if not found then
    raise exception 'NO_ACCOUNT';
  end if;

  if not acc.free_generation_used then
    update public.accounts set free_generation_used = true where email = p_email;
    return false;
  end if;

  if acc.credits > 0 then
    update public.accounts set credits = credits - 1 where email = p_email;
    return true;
  end if;

  raise exception 'NO_CREDITS';
end;
$$;

-- Give a generation back (the AI failed).
create or replace function public.refund_generation(p_email text, p_paid boolean)
returns void
language sql
as $$
  update public.accounts
     set credits = credits + case when p_paid then 1 else 0 end,
         free_generation_used = case when p_paid then free_generation_used else false end
   where email = p_email;
$$;

-- Add (or remove, with a negative amount) credits. Never goes below 0.
create or replace function public.add_credits(p_email text, p_amount integer)
returns integer
language sql
as $$
  update public.accounts
     set credits = greatest(0, credits + p_amount)
   where email = p_email
  returning credits;
$$;

-- Record a Dodo payment and add its credits, once per payment_id.
-- Returns false if this payment was already credited (webhook retry).
create or replace function public.credit_payment(p_payment_id text, p_email text, p_pack_id text, p_credits integer)
returns boolean
language plpgsql
as $$
begin
  insert into public.payments (payment_id, email, pack_id, credits)
  values (p_payment_id, p_email, p_pack_id, p_credits)
  on conflict (payment_id) do nothing;
  if not found then
    return false;
  end if;

  insert into public.accounts (email) values (p_email) on conflict (email) do nothing;
  update public.accounts set credits = credits + p_credits where email = p_email;
  return true;
end;
$$;

-- Undo a refunded payment's credits, once.
create or replace function public.refund_payment(p_payment_id text)
returns boolean
language plpgsql
as $$
declare
  pay public.payments%rowtype;
begin
  update public.payments set refunded = true
   where payment_id = p_payment_id and not refunded
  returning * into pay;
  if not found then
    return false;
  end if;

  update public.accounts set credits = greatest(0, credits - pay.credits) where email = pay.email;
  return true;
end;
$$;

-- The functions are for the server only.
revoke execute on function public.reserve_generation(text)               from public, anon, authenticated;
revoke execute on function public.refund_generation(text, boolean)       from public, anon, authenticated;
revoke execute on function public.add_credits(text, integer)             from public, anon, authenticated;
revoke execute on function public.credit_payment(text, text, text, integer) from public, anon, authenticated;
revoke execute on function public.refund_payment(text)                   from public, anon, authenticated;

grant execute on function public.reserve_generation(text)                to service_role;
grant execute on function public.refund_generation(text, boolean)        to service_role;
grant execute on function public.add_credits(text, integer)              to service_role;
grant execute on function public.credit_payment(text, text, text, integer) to service_role;
grant execute on function public.refund_payment(text)                    to service_role;
