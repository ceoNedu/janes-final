-- ============================================================================
-- Jane's World / Glamworld Salon — Complete Supabase (PostgreSQL) Schema
--
-- Covers:
--   1. public.profiles              (username, email, phone, full_name, role)
--   2. public.website_activities    (every user action + before/after diffs)
--   3. public.orders                (complete purchase header & totals)
--   4. public.order_items           (services, tiers, wigs, add-ons, products)
--   5. public.order_bills           (formal itemized invoice / order bill)
--   6. public.transaction_receipts  (payment proofs, references, verification)
--   7. public.refund_requests       (refund payouts with 5% fee deduction)
--   8. public.referrals             (invite & purchase tracking)
--   9. public.user_purchase_summary (ready-made reporting view)
--
-- How to run in Supabase:
--   Supabase Dashboard -> SQL Editor -> New Query -> Paste this file -> Run
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper: generate readable document numbers (e.g. JW-ORD-20261218-A1B2C3)
create or replace function public.generate_doc_number(prefix text)
returns text
language sql
volatile
as $$
  select upper(prefix)
    || '-' || to_char(now() at time zone 'UTC', 'YYYYMMDD')
    || '-' || upper(substring(encode(gen_random_bytes(4), 'hex') from 1 for 6));
$$;

-- Helper: auto-update updated_at column
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. PROFILES (username, email address, phone number, role & login metrics)
-- ============================================================================
create table if not exists public.profiles (
  id              uuid primary key default gen_random_uuid(),
  auth_user_id    uuid unique references auth.users(id) on delete cascade,
  username        varchar(30) unique not null
                  check (username ~ '^[a-z0-9_]{3,30}$'),
  email           varchar(160) unique not null
                  check (position('@' in email) > 1),
  full_name       varchar(100) not null,
  phone           varchar(24),
  role            varchar(16) not null default 'user'
                  check (role in ('user', 'admin')),
  auth_method     varchar(16) not null default 'email'
                  check (auth_method in ('email', 'phone', 'google')),
  referral_code   varchar(32) unique not null
                  default ('JW-' || upper(substring(encode(gen_random_bytes(4), 'hex') from 1 for 6))),
  referred_by_code varchar(32),
  avatar_url      text,
  email_verified  boolean not null default false,
  login_count     integer not null default 0 check (login_count >= 0),
  last_login_at   timestamptz,
  last_active_at  timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_profiles_username on public.profiles (lower(username));
create index if not exists idx_profiles_email on public.profiles (lower(email));
create index if not exists idx_profiles_phone on public.profiles (phone);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Helper: check admin role safely inside RLS policies without recursion
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where auth_user_id = auth.uid()
      and role = 'admin'
  );
$$;

-- Optional auto-profile trigger when a user signs up via Supabase Auth
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  final_username text;
begin
  base_username := regexp_replace(
    lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1), 'guest')),
    '[^a-z0-9_]',
    '',
    'g'
  );
  if length(base_username) < 3 then
    base_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  final_username := left(base_username, 22);

  if exists (select 1 from public.profiles where username = final_username) then
    final_username := left(base_username, 22) || '_' || substr(replace(new.id::text, '-', ''), 1, 5);
  end if;

  insert into public.profiles (
    auth_user_id,
    username,
    email,
    full_name,
    phone,
    auth_method,
    email_verified
  ) values (
    new.id,
    final_username,
    lower(new.email),
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), final_username),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(nullif(new.raw_app_meta_data ->> 'provider', ''), 'email'),
    (new.email_confirmed_at is not null)
  )
  on conflict (auth_user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ============================================================================
-- 2. WEBSITE ACTIVITIES (all actions & before/after changes across the site)
-- ============================================================================
create table if not exists public.website_activities (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references public.profiles(id) on delete set null,
  username     varchar(30),
  email        varchar(160),
  user_role    varchar(16) not null default 'user'
               check (user_role in ('user', 'admin', 'guest')),
  action       varchar(64) not null,  -- e.g. auth.login, profile.updated, order.created, receipt.confirmed
  entity_type  varchar(32) not null,  -- e.g. user, page, order, bill, receipt, refund, review
  entity_id    text,
  page_path    varchar(160),
  description  varchar(300) not null,
  changes      jsonb,                 -- [{ "field": "phone", "before": "...", "after": "..." }] (redact secrets!)
  metadata     jsonb,
  ip_hash      varchar(32),           -- truncated SHA-256 hash of IP for privacy-safe audit correlation
  user_agent   varchar(200),
  created_at   timestamptz not null default now()
);

create index if not exists idx_activities_user_id on public.website_activities (user_id);
create index if not exists idx_activities_username on public.website_activities (lower(username));
create index if not exists idx_activities_action on public.website_activities (action);
create index if not exists idx_activities_created_at on public.website_activities (created_at desc);

-- ============================================================================
-- 3. ORDERS (complete purchase header — bookings, wigs, products & add-ons)
-- ============================================================================
create table if not exists public.orders (
  id                      uuid primary key default gen_random_uuid(),
  order_number            varchar(40) unique not null
                          default public.generate_doc_number('JW-ORD'),
  user_id                 uuid not null references public.profiles(id) on delete restrict,
  username                varchar(30) not null,
  email                   varchar(160) not null,
  phone                   varchar(24),
  customer_name           varchar(100) not null,
  order_type              varchar(24) not null default 'service_booking'
                          check (order_type in ('service_booking', 'product_purchase', 'mixed')),
  stylist_name            varchar(100),
  appointment_date        date,
  appointment_time        varchar(16),
  requested_date          date,
  requested_time          varchar(16),
  currency                char(3) not null default 'NGN',
  subtotal_amount         numeric(12,2) not null check (subtotal_amount >= 0),
  discount_amount         numeric(12,2) not null default 0 check (discount_amount >= 0),
  tax_vat_amount          numeric(12,2) not null default 0 check (tax_vat_amount >= 0),
  total_amount            numeric(12,2) not null check (total_amount >= 0),
  deposit_required_amount numeric(12,2) not null default 0 check (deposit_required_amount >= 0),
  balance_due_amount      numeric(12,2) not null default 0 check (balance_due_amount >= 0),
  amount_paid_confirmed   numeric(12,2) not null default 0 check (amount_paid_confirmed >= 0),
  balance_due_date        date,
  payment_status          varchar(24) not null default 'unpaid'
                          check (payment_status in (
                            'unpaid', 'deposit_pending', 'deposit_confirmed',
                            'fully_paid', 'refund_requested', 'refunded'
                          )),
  order_status            varchar(24) not null default 'pending'
                          check (order_status in (
                            'pending', 'confirmed', 'reschedule_requested',
                            'in_progress', 'completed', 'cancelled'
                          )),
  referral_code_used      varchar(32),
  delivery_or_notes       text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create index if not exists idx_orders_user_id on public.orders (user_id);
create index if not exists idx_orders_order_number on public.orders (order_number);
create index if not exists idx_orders_status on public.orders (order_status, payment_status);
create index if not exists idx_orders_created_at on public.orders (created_at desc);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. ORDER ITEMS (individual line items inside every order / purchase)
-- ============================================================================
create table if not exists public.order_items (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders(id) on delete cascade,
  item_type       varchar(16) not null
                  check (item_type in ('service', 'product', 'addon')),
  item_ref_id     text,
  item_name       varchar(140) not null,
  category        varchar(60),
  variant_or_tier varchar(80),   -- e.g. "20 inches", "Medium Knotless", "Large"
  quantity        integer not null default 1 check (quantity > 0),
  unit_price      numeric(12,2) not null check (unit_price >= 0),
  line_total      numeric(12,2) not null check (line_total >= 0),
  duration_mins   integer check (duration_mins is null or duration_mins > 0),
  created_at      timestamptz not null default now()
);

create index if not exists idx_order_items_order_id on public.order_items (order_id);

-- ============================================================================
-- 5. ORDER BILLS (official itemized invoice / bill issued for each order)
-- ============================================================================
create table if not exists public.order_bills (
  id                  uuid primary key default gen_random_uuid(),
  bill_number         varchar(40) unique not null
                      default public.generate_doc_number('JW-BILL'),
  order_id            uuid unique not null references public.orders(id) on delete cascade,
  user_id             uuid not null references public.profiles(id) on delete restrict,
  username            varchar(30) not null,
  email               varchar(160) not null,
  phone               varchar(24),
  customer_name       varchar(100) not null,
  billing_address     text,
  currency            char(3) not null default 'NGN',
  subtotal_amount     numeric(12,2) not null check (subtotal_amount >= 0),
  discount_amount     numeric(12,2) not null default 0 check (discount_amount >= 0),
  tax_vat_amount      numeric(12,2) not null default 0 check (tax_vat_amount >= 0),
  grand_total_amount  numeric(12,2) not null check (grand_total_amount >= 0),
  amount_paid         numeric(12,2) not null default 0 check (amount_paid >= 0),
  balance_remaining   numeric(12,2) not null default 0 check (balance_remaining >= 0),
  due_date            date,
  bill_status         varchar(20) not null default 'unpaid'
                      check (bill_status in ('unpaid', 'partially_paid', 'paid', 'overdue', 'voided')),
  line_items_snapshot jsonb not null default '[]'::jsonb,
  notes               text,
  issued_at           timestamptz not null default now(),
  paid_at             timestamptz,
  updated_at          timestamptz not null default now()
);

create index if not exists idx_order_bills_user_id on public.order_bills (user_id);
create index if not exists idx_order_bills_number on public.order_bills (bill_number);
create index if not exists idx_order_bills_status on public.order_bills (bill_status);

drop trigger if exists trg_order_bills_updated_at on public.order_bills;
create trigger trg_order_bills_updated_at
  before update on public.order_bills
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 6. TRANSACTION RECEIPTS (payment proof, reference, balance & verification)
-- ============================================================================
create table if not exists public.transaction_receipts (
  id                    uuid primary key default gen_random_uuid(),
  receipt_number        varchar(40) unique not null
                        default public.generate_doc_number('JW-RCP'),
  order_id              uuid not null references public.orders(id) on delete restrict,
  bill_id               uuid references public.order_bills(id) on delete set null,
  user_id               uuid not null references public.profiles(id) on delete restrict,
  username              varchar(30) not null,
  email                 varchar(160) not null,
  phone                 varchar(24),
  customer_name         varchar(100) not null,
  payment_type          varchar(20) not null
                        check (payment_type in ('deposit_60', 'balance_40', 'full_100', 'product_full')),
  payment_method        varchar(24) not null
                        check (payment_method in ('bank_transfer', 'card', 'pos', 'cash', 'transfer_gateway')),
  currency              char(3) not null default 'NGN',
  amount_paid           numeric(12,2) not null check (amount_paid > 0),
  order_total_snapshot  numeric(12,2) not null check (order_total_snapshot >= 0),
  total_paid_to_date    numeric(12,2) not null default 0 check (total_paid_to_date >= 0),
  balance_after_payment numeric(12,2) not null default 0 check (balance_after_payment >= 0),
  payment_reference     varchar(80) unique not null,
  gateway_provider      varchar(40),        -- e.g. Paystack, Flutterwave, Manual Transfer
  transfer_sender_name  varchar(100),
  transfer_bank_name    varchar(80),
  receipt_image_url     text,               -- store uploaded proof URL (Supabase Storage bucket)
  card_brand            varchar(24),
  card_last4            varchar(4) check (card_last4 is null or card_last4 ~ '^[0-9]{4}$'),
  verification_status   varchar(24) not null default 'pending_verification'
                        check (verification_status in (
                          'pending_verification', 'confirmed', 'rejected', 'refunded'
                        )),
  admin_note            text,
  verified_by_user_id   uuid references public.profiles(id) on delete set null,
  verified_by_name      varchar(100),
  issued_at             timestamptz not null default now(),
  verified_at           timestamptz,
  updated_at            timestamptz not null default now()
);

create index if not exists idx_receipts_user_id on public.transaction_receipts (user_id);
create index if not exists idx_receipts_order_id on public.transaction_receipts (order_id);
create index if not exists idx_receipts_bill_id on public.transaction_receipts (bill_id);
create index if not exists idx_receipts_number on public.transaction_receipts (receipt_number);
create index if not exists idx_receipts_status on public.transaction_receipts (verification_status);

drop trigger if exists trg_receipts_updated_at on public.transaction_receipts;
create trigger trg_receipts_updated_at
  before update on public.transaction_receipts
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 7. REFUND REQUESTS (5% fee calculation + payout account details)
-- ============================================================================
create table if not exists public.refund_requests (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders(id) on delete restrict,
  receipt_id          uuid references public.transaction_receipts(id) on delete set null,
  user_id             uuid not null references public.profiles(id) on delete restrict,
  username            varchar(30) not null,
  email               varchar(160) not null,
  gross_paid_amount   numeric(12,2) not null check (gross_paid_amount > 0),
  refund_fee_percent  numeric(5,2) not null default 5.00 check (refund_fee_percent >= 0 and refund_fee_percent <= 100),
  refund_fee_amount   numeric(12,2) not null check (refund_fee_amount >= 0),
  net_refund_amount   numeric(12,2) not null check (net_refund_amount >= 0),
  reason              text not null,
  bank_name           varchar(80) not null,
  account_number      varchar(20) not null,
  account_name        varchar(100) not null,
  status              varchar(20) not null default 'pending'
                      check (status in ('pending', 'confirmed', 'rejected')),
  admin_note          text,
  processed_by_user_id uuid references public.profiles(id) on delete set null,
  created_at          timestamptz not null default now(),
  processed_at        timestamptz,
  updated_at          timestamptz not null default now()
);

create index if not exists idx_refunds_user_id on public.refund_requests (user_id);
create index if not exists idx_refunds_order_id on public.refund_requests (order_id);

drop trigger if exists trg_refunds_updated_at on public.refund_requests;
create trigger trg_refunds_updated_at
  before update on public.refund_requests
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 8. REFERRALS (invite link conversions)
-- ============================================================================
create table if not exists public.referrals (
  id               uuid primary key default gen_random_uuid(),
  referrer_user_id uuid not null references public.profiles(id) on delete cascade,
  referrer_code    varchar(32) not null,
  referred_user_id uuid not null unique references public.profiles(id) on delete cascade,
  referred_name    varchar(100) not null,
  status           varchar(20) not null default 'registered'
                   check (status in ('registered', 'purchased')),
  created_at       timestamptz not null default now()
);

create index if not exists idx_referrals_referrer on public.referrals (referrer_user_id);

-- ============================================================================
-- 9. REPORTING VIEW: Complete User Purchase & Activity Summary
-- ============================================================================
create or replace view public.user_purchase_summary
with (security_invoker = true) as
select
  p.id                                                            as user_id,
  p.username,
  p.email,
  p.full_name,
  p.phone,
  p.role,
  p.email_verified,
  p.login_count,
  p.last_active_at,
  (select count(*) from public.orders o where o.user_id = p.id)   as total_orders,
  coalesce((
    select sum(r.amount_paid)
    from public.transaction_receipts r
    where r.user_id = p.id
      and r.verification_status = 'confirmed'
  ), 0)                                                           as confirmed_receipt_total,
  (select count(*) from public.transaction_receipts r where r.user_id = p.id)
                                                                  as total_receipts,
  (select count(*) from public.order_bills b where b.user_id = p.id)
                                                                  as total_bills,
  (select count(*) from public.website_activities a where a.user_id = p.id)
                                                                  as total_activities
from public.profiles p;

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- Users can ONLY read their own records. Admins can view & manage everything.
-- Sensitive financial confirmations (confirming receipts, updating bills,
-- granting admin role) should run from your backend using SUPABASE_SERVICE_ROLE_KEY.
-- ============================================================================
alter table public.profiles             enable row level security;
alter table public.website_activities   enable row level security;
alter table public.orders               enable row level security;
alter table public.order_items          enable row level security;
alter table public.order_bills          enable row level security;
alter table public.transaction_receipts enable row level security;
alter table public.refund_requests      enable row level security;
alter table public.referrals            enable row level security;

-- Profiles
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = auth_user_id or public.is_admin());

create policy "profiles_update_own_non_role" on public.profiles
  for update using (auth.uid() = auth_user_id or public.is_admin())
  with check (
    public.is_admin()
    or (auth.uid() = auth_user_id and role = 'user')
  );

-- Website activities (users read their own; admins read all)
create policy "activities_select_own_or_admin" on public.website_activities
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

-- Orders
create policy "orders_select_own_or_admin" on public.orders
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

create policy "orders_insert_own" on public.orders
  for insert with check (
    exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

-- Order items (inherit visibility from parent order)
create policy "order_items_select_own_or_admin" on public.order_items
  for select using (
    public.is_admin()
    or exists (
      select 1
      from public.orders o
      join public.profiles p on p.id = o.user_id
      where o.id = order_id and p.auth_user_id = auth.uid()
    )
  );

-- Order bills
create policy "order_bills_select_own_or_admin" on public.order_bills
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

-- Transaction receipts
create policy "receipts_select_own_or_admin" on public.transaction_receipts
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

create policy "receipts_insert_own_pending" on public.transaction_receipts
  for insert with check (
    verification_status = 'pending_verification'
    and exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

-- Refund requests
create policy "refunds_select_own_or_admin" on public.refund_requests
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

create policy "refunds_insert_own_pending" on public.refund_requests
  for insert with check (
    status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

-- Referrals
create policy "referrals_select_own_or_admin" on public.referrals
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = referrer_user_id and p.auth_user_id = auth.uid()
    )
  );
