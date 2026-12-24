-- ============================================================================
-- JANE'S WORLD / GLAMWORLD SALON — COMPLETE ALL-IN-ONE SUPABASE SQL SETUP
--
-- Safe to run on:
--   • A brand-new EMPTY Supabase database, OR
--   • Your existing Supabase database (re-running will NOT wipe your data!)
--
-- Paste this entire file into:
--   Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Organized into 6 clear groups:
--   GROUP 1: Helpers (document numbers, timestamps, admin check)
--   GROUP 2: Accounts & Activity (profiles, website_activities, referrals)
--   GROUP 3: Salon Menu & Team (services, catalog_products, stylists)
--   GROUP 4: Bookings, Orders & Bills (bookings, orders, order_items, order_bills)
--   GROUP 5: Payments, Receipts, Refunds, Reviews & Inquiries
--   GROUP 6: Reporting Views, Row-Level Security (RLS) & Seed Data
-- ============================================================================

-- ============================================================================
-- GROUP 1: HELPERS
-- ============================================================================
create extension if not exists "pgcrypto";

create or replace function public.generate_doc_number(prefix text)
returns text
language sql
volatile
as $$
  select upper(prefix)
    || '-' || to_char(now() at time zone 'UTC', 'YYYYMMDD')
    || '-' || upper(substring(encode(gen_random_bytes(4), 'hex') from 1 for 6));
$$;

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
-- GROUP 2: ACCOUNTS & ACTIVITY
-- ============================================================================
create table if not exists public.profiles (
  id               uuid primary key default gen_random_uuid(),
  auth_user_id     uuid unique references auth.users(id) on delete cascade,
  username         varchar(30) unique not null check (username ~ '^[a-z0-9_]{3,30}$'),
  email            varchar(160) unique not null check (position('@' in email) > 1),
  full_name        varchar(100) not null,
  phone            varchar(24),
  role             varchar(16) not null default 'user' check (role in ('user', 'admin')),
  auth_method      varchar(16) not null default 'email' check (auth_method in ('email', 'phone', 'google')),
  referral_code    varchar(32) unique not null
                   default ('JW-' || upper(substring(encode(gen_random_bytes(4), 'hex') from 1 for 6))),
  referred_by_code varchar(32),
  avatar_url       text,
  email_verified   boolean not null default false,
  login_count      integer not null default 0 check (login_count >= 0),
  last_login_at    timestamptz,
  last_active_at   timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists idx_profiles_username on public.profiles (lower(username));
create index if not exists idx_profiles_email on public.profiles (lower(email));
create index if not exists idx_profiles_phone on public.profiles (phone);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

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
    auth_user_id, username, email, full_name, phone, auth_method, email_verified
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

create table if not exists public.website_activities (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles(id) on delete set null,
  username    varchar(30),
  email       varchar(160),
  user_role   varchar(16) not null default 'user' check (user_role in ('user', 'admin', 'guest')),
  action      varchar(64) not null,
  entity_type varchar(32) not null,
  entity_id   text,
  page_path   varchar(160),
  description varchar(300) not null,
  changes     jsonb,
  metadata    jsonb,
  ip_hash     varchar(32),
  user_agent  varchar(200),
  created_at  timestamptz not null default now()
);

create index if not exists idx_activities_user_id on public.website_activities (user_id);
create index if not exists idx_activities_username on public.website_activities (lower(username));
create index if not exists idx_activities_action on public.website_activities (action);
create index if not exists idx_activities_created_at on public.website_activities (created_at desc);

create table if not exists public.referrals (
  id               uuid primary key default gen_random_uuid(),
  referrer_user_id uuid not null references public.profiles(id) on delete cascade,
  referrer_code    varchar(32) not null,
  referred_user_id uuid not null unique references public.profiles(id) on delete cascade,
  referred_name    varchar(100) not null,
  status           varchar(20) not null default 'registered' check (status in ('registered', 'purchased')),
  created_at       timestamptz not null default now()
);

create index if not exists idx_referrals_referrer on public.referrals (referrer_user_id);

-- ============================================================================
-- GROUP 3: SALON MENU & TEAM
-- ============================================================================
create table if not exists public.services (
  id            varchar(64) primary key,
  name          varchar(140) not null,
  category      varchar(40) not null
                check (category in ('Wigs & Frontals', 'Braids', 'Styling', 'Hair Care', 'Haircuts')),
  description   text not null,
  price_min     numeric(12,2) not null check (price_min >= 0),
  price_max     numeric(12,2) not null check (price_max >= price_min),
  duration_mins integer not null check (duration_mins > 0),
  image_url     text not null,
  rating        numeric(3,2) not null default 5.00 check (rating >= 0 and rating <= 5),
  review_count  integer not null default 0 check (review_count >= 0),
  featured      boolean not null default false,
  active        boolean not null default true,
  tiers         jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

drop trigger if exists trg_services_updated_at on public.services;
create trigger trg_services_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

create table if not exists public.catalog_products (
  id             varchar(64) primary key,
  name           varchar(140) not null,
  category       varchar(40) not null
                 check (category in ('Wigs', 'Hair Bundles', 'Attachments', 'Hair Care Products')),
  description    text not null,
  price          numeric(12,2) not null check (price >= 0),
  stock          integer not null default 0 check (stock >= 0),
  image_url      text not null,
  featured       boolean not null default false,
  length_or_size varchar(80),
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

drop trigger if exists trg_catalog_products_updated_at on public.catalog_products;
create trigger trg_catalog_products_updated_at
  before update on public.catalog_products
  for each row execute function public.set_updated_at();

create table if not exists public.stylists (
  id               varchar(64) primary key,
  name             varchar(100) not null,
  title            varchar(120) not null,
  specialties      text[] not null default '{}',
  experience_years integer not null default 1 check (experience_years >= 0),
  bio              text,
  image_url        text not null,
  rating           numeric(3,2) not null default 5.00 check (rating >= 0 and rating <= 5),
  review_count     integer not null default 0 check (review_count >= 0),
  completed_jobs   integer not null default 0 check (completed_jobs >= 0),
  recommended      boolean not null default false,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

drop trigger if exists trg_stylists_updated_at on public.stylists;
create trigger trg_stylists_updated_at
  before update on public.stylists
  for each row execute function public.set_updated_at();

-- ============================================================================
-- GROUP 4: BOOKINGS, ORDERS & BILLS
-- ============================================================================
create table if not exists public.orders (
  id                      uuid primary key default gen_random_uuid(),
  order_number            varchar(40) unique not null default public.generate_doc_number('JW-ORD'),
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
create index if not exists idx_orders_status on public.orders (order_status, payment_status);
create index if not exists idx_orders_created_at on public.orders (created_at desc);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table if not exists public.order_items (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders(id) on delete cascade,
  item_type       varchar(16) not null check (item_type in ('service', 'product', 'addon')),
  item_ref_id     text,
  item_name       varchar(140) not null,
  category        varchar(60),
  variant_or_tier varchar(80),
  quantity        integer not null default 1 check (quantity > 0),
  unit_price      numeric(12,2) not null check (unit_price >= 0),
  line_total      numeric(12,2) not null check (line_total >= 0),
  duration_mins   integer check (duration_mins is null or duration_mins > 0),
  created_at      timestamptz not null default now()
);

create index if not exists idx_order_items_order_id on public.order_items (order_id);

create table if not exists public.order_bills (
  id                  uuid primary key default gen_random_uuid(),
  bill_number         varchar(40) unique not null default public.generate_doc_number('JW-BILL'),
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
create index if not exists idx_order_bills_status on public.order_bills (bill_status);

drop trigger if exists trg_order_bills_updated_at on public.order_bills;
create trigger trg_order_bills_updated_at
  before update on public.order_bills
  for each row execute function public.set_updated_at();

create table if not exists public.bookings (
  id                    uuid primary key default gen_random_uuid(),
  booking_number        varchar(40) unique not null default public.generate_doc_number('JW-BKG'),
  order_id              uuid references public.orders(id) on delete set null,
  user_id               uuid not null references public.profiles(id) on delete restrict,
  customer_name         varchar(100) not null,
  customer_email        varchar(160) not null,
  customer_phone        varchar(24),
  service_id            varchar(64) references public.services(id) on delete set null,
  service_name          varchar(140) not null,
  service_category      varchar(40) not null,
  selected_tier_label   varchar(100),
  service_price         numeric(12,2) not null check (service_price >= 0),
  catalog_addon_id      varchar(64) references public.catalog_products(id) on delete set null,
  catalog_addon_name    varchar(140),
  catalog_addon_price   numeric(12,2) not null default 0 check (catalog_addon_price >= 0),
  stylist_id            varchar(64) references public.stylists(id) on delete set null,
  stylist_name          varchar(100) not null,
  appointment_date      date not null,
  appointment_time      varchar(16) not null,
  requested_date        date,
  requested_time        varchar(16),
  total_amount          numeric(12,2) not null check (total_amount >= 0),
  deposit_amount        numeric(12,2) not null check (deposit_amount >= 0),
  balance_amount        numeric(12,2) not null check (balance_amount >= 0),
  amount_paid_confirmed numeric(12,2) not null default 0 check (amount_paid_confirmed >= 0),
  balance_due_date      date,
  notes                 text,
  status                varchar(24) not null default 'pending'
                        check (status in ('pending', 'confirmed', 'reschedule_requested', 'completed', 'cancelled')),
  payment_status        varchar(24) not null default 'unpaid'
                        check (payment_status in (
                          'unpaid', 'deposit_pending', 'deposit_confirmed',
                          'fully_paid', 'refund_requested', 'refunded'
                        )),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists idx_bookings_user_id on public.bookings (user_id);
create index if not exists idx_bookings_date_time on public.bookings (appointment_date, appointment_time);
create index if not exists idx_bookings_status on public.bookings (status, payment_status);
create index if not exists idx_bookings_stylist on public.bookings (stylist_id);

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- ============================================================================
-- GROUP 5: PAYMENTS, RECEIPTS, REFUNDS, REVIEWS & INQUIRIES
-- ============================================================================
create table if not exists public.transaction_receipts (
  id                    uuid primary key default gen_random_uuid(),
  receipt_number        varchar(40) unique not null default public.generate_doc_number('JW-RCP'),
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
  gateway_provider      varchar(40),
  transfer_sender_name  varchar(100),
  transfer_bank_name    varchar(80),
  receipt_image_url     text,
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
create index if not exists idx_receipts_status on public.transaction_receipts (verification_status);

drop trigger if exists trg_receipts_updated_at on public.transaction_receipts;
create trigger trg_receipts_updated_at
  before update on public.transaction_receipts
  for each row execute function public.set_updated_at();

create table if not exists public.payments (
  id                   uuid primary key default gen_random_uuid(),
  booking_id           uuid references public.bookings(id) on delete set null,
  order_id             uuid references public.orders(id) on delete set null,
  receipt_id           uuid references public.transaction_receipts(id) on delete set null,
  user_id              uuid not null references public.profiles(id) on delete restrict,
  customer_name        varchar(100) not null,
  customer_email       varchar(160) not null,
  customer_phone       varchar(24),
  service_or_item_name varchar(140) not null,
  payment_type         varchar(20) not null
                       check (payment_type in ('deposit_60', 'balance_40', 'full_100', 'product_full')),
  method               varchar(24) not null
                       check (method in ('bank_transfer', 'card', 'pos', 'cash', 'card_simulated')),
  amount               numeric(12,2) not null check (amount > 0),
  currency             char(3) not null default 'NGN',
  reference            varchar(80) unique not null,
  transfer_sender_name varchar(100),
  receipt_image_url    text,
  card_brand           varchar(24),
  card_last4           varchar(4) check (card_last4 is null or card_last4 ~ '^[0-9]{4}$'),
  status               varchar(20) not null default 'pending'
                       check (status in ('pending', 'confirmed', 'rejected', 'refunded')),
  admin_note           text,
  created_at           timestamptz not null default now(),
  confirmed_at         timestamptz,
  updated_at           timestamptz not null default now()
);

create index if not exists idx_payments_user_id on public.payments (user_id);
create index if not exists idx_payments_booking_id on public.payments (booking_id);
create index if not exists idx_payments_status on public.payments (status);
create index if not exists idx_payments_created_at on public.payments (created_at desc);

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

create table if not exists public.refund_requests (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid not null references public.orders(id) on delete restrict,
  receipt_id           uuid references public.transaction_receipts(id) on delete set null,
  user_id              uuid not null references public.profiles(id) on delete restrict,
  username             varchar(30) not null,
  email                varchar(160) not null,
  gross_paid_amount    numeric(12,2) not null check (gross_paid_amount > 0),
  refund_fee_percent   numeric(5,2) not null default 5.00 check (refund_fee_percent >= 0 and refund_fee_percent <= 100),
  refund_fee_amount    numeric(12,2) not null check (refund_fee_amount >= 0),
  net_refund_amount    numeric(12,2) not null check (net_refund_amount >= 0),
  reason               text not null,
  bank_name            varchar(80) not null,
  account_number       varchar(20) not null,
  account_name         varchar(100) not null,
  status               varchar(20) not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  admin_note           text,
  processed_by_user_id uuid references public.profiles(id) on delete set null,
  created_at           timestamptz not null default now(),
  processed_at         timestamptz,
  updated_at           timestamptz not null default now()
);

create index if not exists idx_refunds_user_id on public.refund_requests (user_id);

drop trigger if exists trg_refunds_updated_at on public.refund_requests;
create trigger trg_refunds_updated_at
  before update on public.refund_requests
  for each row execute function public.set_updated_at();

create table if not exists public.service_reviews (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  user_name    varchar(100) not null,
  service_id   varchar(64) references public.services(id) on delete set null,
  service_name varchar(140) not null,
  stylist_id   varchar(64) references public.stylists(id) on delete set null,
  stylist_name varchar(100),
  booking_id   uuid references public.bookings(id) on delete set null,
  rating       integer not null check (rating >= 1 and rating <= 5),
  comment      text not null,
  created_at   timestamptz not null default now()
);

create index if not exists idx_reviews_service_id on public.service_reviews (service_id);

create table if not exists public.inquiries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles(id) on delete set null,
  name        varchar(100) not null,
  contact     varchar(160) not null,
  subject     varchar(160) not null,
  message     text not null,
  status      varchar(16) not null default 'open' check (status in ('open', 'resolved')),
  admin_reply text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_inquiries_status on public.inquiries (status);

drop trigger if exists trg_inquiries_updated_at on public.inquiries;
create trigger trg_inquiries_updated_at
  before update on public.inquiries
  for each row execute function public.set_updated_at();

-- ============================================================================
-- GROUP 6: REPORTING VIEWS, ROW-LEVEL SECURITY (RLS) & SEED DATA
-- ============================================================================
drop view if exists public.user_bookings_history_view;
drop view if exists public.user_payments_history_view;
drop view if exists public.user_purchase_summary;

create view public.user_purchase_summary
with (security_invoker = true) as
select
  p.id as user_id,
  p.username,
  p.email,
  p.full_name,
  p.phone,
  p.role,
  p.email_verified,
  p.login_count,
  p.last_login_at,
  p.last_active_at,
  (select count(*) from public.bookings b where b.user_id = p.id) as total_bookings,
  (select max(b.appointment_date) from public.bookings b where b.user_id = p.id) as last_booking_date,
  (select count(*) from public.orders o where o.user_id = p.id) as total_orders,
  coalesce((
    select sum(pay.amount)
    from public.payments pay
    where pay.user_id = p.id and pay.status = 'confirmed'
  ), 0) as total_paid_confirmed,
  coalesce((
    select sum(r.amount_paid)
    from public.transaction_receipts r
    where r.user_id = p.id and r.verification_status = 'confirmed'
  ), 0) as confirmed_receipt_total,
  (select count(*) from public.transaction_receipts r where r.user_id = p.id) as total_receipts,
  (select count(*) from public.order_bills bl where bl.user_id = p.id) as total_bills,
  (select count(*) from public.website_activities a where a.user_id = p.id) as total_activities
from public.profiles p;

create view public.user_bookings_history_view
with (security_invoker = true) as
select
  b.id as booking_id,
  b.booking_number,
  p.username,
  p.email,
  p.full_name,
  p.phone,
  b.service_name,
  b.service_category,
  b.selected_tier_label,
  b.catalog_addon_name,
  b.stylist_name,
  b.appointment_date,
  b.appointment_time,
  b.total_amount,
  b.deposit_amount,
  b.balance_amount,
  b.amount_paid_confirmed,
  greatest(0, b.total_amount - b.amount_paid_confirmed) as remaining_balance,
  b.status as booking_status,
  b.payment_status,
  b.created_at
from public.bookings b
join public.profiles p on p.id = b.user_id;

create view public.user_payments_history_view
with (security_invoker = true) as
select
  pay.id as payment_id,
  pay.reference as payment_reference,
  r.receipt_number,
  o.order_number,
  bl.bill_number,
  p.username,
  p.email,
  p.full_name,
  p.phone,
  pay.service_or_item_name,
  pay.payment_type,
  pay.method as payment_method,
  pay.amount,
  pay.currency,
  pay.status as payment_status,
  r.verification_status as receipt_status,
  pay.created_at as submitted_at,
  pay.confirmed_at
from public.payments pay
join public.profiles p on p.id = pay.user_id
left join public.transaction_receipts r on r.id = pay.receipt_id
left join public.orders o on o.id = pay.order_id
left join public.order_bills bl on bl.order_id = pay.order_id;

-- Enable RLS on ALL 15 tables
alter table public.profiles             enable row level security;
alter table public.website_activities   enable row level security;
alter table public.referrals            enable row level security;
alter table public.services             enable row level security;
alter table public.catalog_products     enable row level security;
alter table public.stylists             enable row level security;
alter table public.orders               enable row level security;
alter table public.order_items          enable row level security;
alter table public.order_bills          enable row level security;
alter table public.bookings             enable row level security;
alter table public.transaction_receipts enable row level security;
alter table public.payments             enable row level security;
alter table public.refund_requests      enable row level security;
alter table public.service_reviews      enable row level security;
alter table public.inquiries            enable row level security;

-- Profiles policies
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = auth_user_id or public.is_admin());

drop policy if exists "profiles_update_own_non_role" on public.profiles;
create policy "profiles_update_own_non_role" on public.profiles
  for update using (auth.uid() = auth_user_id or public.is_admin())
  with check (public.is_admin() or (auth.uid() = auth_user_id and role = 'user'));

create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow service_role (server backend) and verified admins to manage privileged columns.
  if current_user = 'postgres' or auth.role() = 'service_role' or public.is_admin() then
    return new;
  end if;
  if new.id is distinct from old.id
     or new.auth_user_id is distinct from old.auth_user_id
     or new.role is distinct from old.role
     or new.email_verified is distinct from old.email_verified
     or new.referral_code is distinct from old.referral_code
     or new.login_count is distinct from old.login_count then
    raise exception 'Protected profile fields can only be updated by the server or an administrator.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_columns on public.profiles;
create trigger trg_protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_sensitive_columns();

-- Website activities policies
drop policy if exists "activities_select_own_or_admin" on public.website_activities;
create policy "activities_select_own_or_admin" on public.website_activities
  for select using (
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );

-- Referrals policies
drop policy if exists "referrals_select_own_or_admin" on public.referrals;
create policy "referrals_select_own_or_admin" on public.referrals
  for select using (
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = referrer_user_id and p.auth_user_id = auth.uid())
  );

-- Public catalog / services / stylists policies
drop policy if exists "services_public_read" on public.services;
create policy "services_public_read" on public.services
  for select using (active = true or public.is_admin());
drop policy if exists "services_admin_write" on public.services;
create policy "services_admin_write" on public.services
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "catalog_public_read" on public.catalog_products;
create policy "catalog_public_read" on public.catalog_products
  for select using (active = true or public.is_admin());
drop policy if exists "catalog_admin_write" on public.catalog_products;
create policy "catalog_admin_write" on public.catalog_products
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "stylists_public_read" on public.stylists;
create policy "stylists_public_read" on public.stylists
  for select using (active = true or public.is_admin());
drop policy if exists "stylists_admin_write" on public.stylists;
create policy "stylists_admin_write" on public.stylists
  for all using (public.is_admin()) with check (public.is_admin());

-- Orders, order_items, order_bills policies
drop policy if exists "orders_select_own_or_admin" on public.orders;
create policy "orders_select_own_or_admin" on public.orders
  for select using (
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );
drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own" on public.orders
  for insert with check (
    order_status = 'pending'
    and payment_status = 'unpaid'
    and amount_paid_confirmed = 0
    and exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );

drop policy if exists "order_items_select_own_or_admin" on public.order_items;
create policy "order_items_select_own_or_admin" on public.order_items
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      join public.profiles p on p.id = o.user_id
      where o.id = order_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "order_bills_select_own_or_admin" on public.order_bills;
create policy "order_bills_select_own_or_admin" on public.order_bills
  for select using (
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );

-- Bookings policies
drop policy if exists "bookings_select_own_or_admin" on public.bookings;
create policy "bookings_select_own_or_admin" on public.bookings
  for select using (
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );
drop policy if exists "bookings_insert_own" on public.bookings;
create policy "bookings_insert_own" on public.bookings
  for insert with check (
    status = 'pending'
    and payment_status in ('unpaid', 'deposit_pending')
    and amount_paid_confirmed = 0
    and exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );
drop policy if exists "bookings_admin_update" on public.bookings;
create policy "bookings_admin_update" on public.bookings
  for update using (public.is_admin()) with check (public.is_admin());

-- Receipts, payments, refunds policies
drop policy if exists "receipts_select_own_or_admin" on public.transaction_receipts;
create policy "receipts_select_own_or_admin" on public.transaction_receipts
  for select using (
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );
drop policy if exists "receipts_insert_own_pending" on public.transaction_receipts;
create policy "receipts_insert_own_pending" on public.transaction_receipts
  for insert with check (
    verification_status = 'pending_verification'
    and admin_note is null
    and verified_at is null
    and verified_by_user_id is null
    and verified_by_name is null
    and exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );

drop policy if exists "payments_select_own_or_admin" on public.payments;
create policy "payments_select_own_or_admin" on public.payments
  for select using (
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );
drop policy if exists "payments_insert_own_pending" on public.payments;
create policy "payments_insert_own_pending" on public.payments
  for insert with check (
    status = 'pending'
    and admin_note is null
    and confirmed_at is null
    and exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );
drop policy if exists "payments_admin_update" on public.payments;
create policy "payments_admin_update" on public.payments
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "refunds_select_own_or_admin" on public.refund_requests;
create policy "refunds_select_own_or_admin" on public.refund_requests
  for select using (
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );
drop policy if exists "refunds_insert_own_pending" on public.refund_requests;
create policy "refunds_insert_own_pending" on public.refund_requests
  for insert with check (
    status = 'pending'
    and admin_note is null
    and processed_at is null
    and processed_by_user_id is null
    and exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );

-- Reviews & Inquiries policies
drop policy if exists "reviews_public_read" on public.service_reviews;
create policy "reviews_public_read" on public.service_reviews for select using (true);
drop policy if exists "reviews_insert_own" on public.service_reviews;
create policy "reviews_insert_own" on public.service_reviews
  for insert with check (
    exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
  );
drop policy if exists "reviews_admin_delete" on public.service_reviews;
create policy "reviews_admin_delete" on public.service_reviews for delete using (public.is_admin());

drop policy if exists "inquiries_insert_any" on public.inquiries;
create policy "inquiries_insert_any" on public.inquiries
  for insert with check (status = 'open' and admin_reply is null);
drop policy if exists "inquiries_select_own_or_admin" on public.inquiries;
create policy "inquiries_select_own_or_admin" on public.inquiries
  for select using (
    public.is_admin()
    or (
      user_id is not null and exists (
        select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid()
      )
    )
  );
drop policy if exists "inquiries_admin_update" on public.inquiries;
create policy "inquiries_admin_update" on public.inquiries
  for update using (public.is_admin()) with check (public.is_admin());

-- Seed data (safe to re-run — skips rows that already exist)
insert into public.services (id, name, category, description, price_min, price_max, duration_mins, image_url, featured, tiers)
values
  ('svc_wig_install', 'Wig & Frontal Installation', 'Wigs & Frontals', 'Custom hairline plucking, HD lace melt, sleek cornrow base, and precision styling.', 20000, 25000, 120, 'https://images.pexels.com/photos/6954127/pexels-photo-6954127.jpeg?auto=compress&cs=tinysrgb&w=900', true, '[{"label":"Closure Wig Installation","price":20000},{"label":"13x4 / 13x6 Frontal Installation","price":25000}]'::jsonb),
  ('svc_knotless_with_attach', 'Knotless Braid with Attachment', 'Braids', 'Tension-free knotless braids finished with salon-supplied silky pre-stretched attachments.', 15000, 15000, 240, 'https://images.pexels.com/photos/13767165/pexels-photo-13767165.jpeg?auto=compress&cs=tinysrgb&w=900', true, '[]'::jsonb),
  ('svc_knotless_without_attach', 'Knotless Braid without Attachment', 'Braids', 'Full-volume extra-long bespoke knotless braiding tailored with brought-in extensions.', 30000, 30000, 300, 'https://images.pexels.com/photos/36587243/pexels-photo-36587243.jpeg?auto=compress&cs=tinysrgb&w=900', true, '[]'::jsonb),
  ('svc_packing_gel', 'Packing Gel', 'Styling', 'Ultra-sleek edge-laid packing gel ponytail or sculpted low bun with satin finish.', 8000, 8000, 75, 'https://images.pexels.com/photos/5319504/pexels-photo-5319504.jpeg?auto=compress&cs=tinysrgb&w=900', true, '[]'::jsonb),
  ('svc_revamping', 'Hair Revamping', 'Wigs & Frontals', 'Deep clarifying wash, steam hydration bath, lace restoration, and blow-dry on tired wigs.', 12000, 12000, 90, 'https://images.pexels.com/photos/3993328/pexels-photo-3993328.jpeg?auto=compress&cs=tinysrgb&w=900', false, '[]'::jsonb),
  ('svc_classic_braid', 'Classic Braid', 'Braids', 'Timeless neat box braids, Ghana weaving, or sleek cornrow lines crafted for comfort.', 10000, 10000, 180, 'https://images.pexels.com/photos/7446909/pexels-photo-7446909.jpeg?auto=compress&cs=tinysrgb&w=900', false, '[]'::jsonb),
  ('svc_female_styling', 'Female Hair Styling', 'Styling', 'Event-ready curls, silk presses, bridal updos, wand waves, and tailored blow-outs.', 12000, 12000, 90, 'https://images.pexels.com/photos/28743778/pexels-photo-28743778.jpeg?auto=compress&cs=tinysrgb&w=900', true, '[]'::jsonb),
  ('svc_hair_maintenance', 'Hair Maintenance', 'Hair Care', 'Full scalp detox, nourishing wash, deep conditioning steam treatment, and moisture seal.', 10000, 10000, 75, 'https://images.pexels.com/photos/3993461/pexels-photo-3993461.jpeg?auto=compress&cs=tinysrgb&w=900', false, '[]'::jsonb),
  ('svc_men_haircut', 'Haircut for Men (Mature)', 'Haircuts', 'Sharp fade, low cut, or sculpted Afro taper with razor lineup and hot towel finish.', 3000, 3000, 40, 'https://images.pexels.com/photos/7447146/pexels-photo-7447146.jpeg?auto=compress&cs=tinysrgb&w=900', true, '[]'::jsonb),
  ('svc_child_haircut', 'Haircut for Children', 'Haircuts', 'Gentle, patient, school-ready haircut for kids in a welcoming chair.', 1500, 1500, 30, 'https://images.pexels.com/photos/36741613/pexels-photo-36741613.jpeg?auto=compress&cs=tinysrgb&w=900', false, '[]'::jsonb)
on conflict (id) do nothing;

insert into public.catalog_products (id, name, category, description, price, stock, image_url, featured, length_or_size)
values
  ('cat_bone_straight_wig', 'Silk Bone Straight Frontal Wig', 'Wigs', '100% double-drawn Vietnamese human hair with transparent 13x4 HD lace.', 145000, 9, 'https://images.pexels.com/photos/2269878/pexels-photo-2269878.jpeg?auto=compress&cs=tinysrgb&w=900', true, '20 inches · 200% Density'),
  ('cat_curly_bounce_wig', 'Water Curl Glueless Unit', 'Wigs', 'Defined bouncy curl pattern with breathable stretch cap and pre-cut hairline.', 118000, 6, 'https://images.pexels.com/photos/4718638/pexels-photo-4718638.jpeg?auto=compress&cs=tinysrgb&w=900', true, '16 inches · 180% Density'),
  ('cat_raw_bundles', 'Raw Virgin Hair Bundles (3 pcs)', 'Hair Bundles', 'Unprocessed tangle-free weft bundles with rich natural luster.', 88000, 14, 'https://images.pexels.com/photos/6954127/pexels-photo-6954127.jpeg?auto=compress&cs=tinysrgb&w=900', true, '18" / 20" / 22" Set'),
  ('cat_braid_attachment', 'Featherlight Pre-Stretched Attachment', 'Attachments', 'Itch-free, hot-water-set braiding hair fibers formulated for silky knotless braids.', 6500, 48, 'https://images.pexels.com/photos/13767165/pexels-photo-13767165.jpeg?auto=compress&cs=tinysrgb&w=900', false, '2 Packs · 26 inches'),
  ('cat_growth_oil', 'Botanical Scalp & Growth Elixir', 'Hair Care Products', 'Cold-pressed rosemary, castor, and jojoba oil blend for roots under braids and wigs.', 7500, 32, 'https://images.pexels.com/photos/40557468/pexels-photo-40557468.jpeg?auto=compress&cs=tinysrgb&w=900', false, '100 ml Dropper Bottle'),
  ('cat_care_kit', 'Complete Wig & Hair Care Kit', 'Hair Care Products', 'Sulfate-free hydrating shampoo, silk conditioner, heat protectant mist, and melting band.', 18500, 21, 'https://images.pexels.com/photos/7440140/pexels-photo-7440140.jpeg?auto=compress&cs=tinysrgb&w=900', true, '4-Piece Studio Set')
on conflict (id) do nothing;

insert into public.stylists (id, name, title, specialties, experience_years, bio, image_url, recommended)
values
  ('sty_jane', 'Jane Okafor', 'Founder & Lead Wig Specialist', array['Wigs & Frontals','Styling','Hair Care'], 10, 'Undetectable HD frontal melts, bridal styling, and wig revamping.', 'https://images.pexels.com/photos/3065017/pexels-photo-3065017.jpeg?auto=compress&cs=tinysrgb&w=700', true),
  ('sty_amaka', 'Amaka Eze', 'Senior Knotless & Braid Artist', array['Braids','Styling'], 7, 'Lightweight, tension-free knotless braids and crisp parting geometry.', 'https://images.pexels.com/photos/14296197/pexels-photo-14296197.jpeg?auto=compress&cs=tinysrgb&w=700', true),
  ('sty_tunde', 'Tunde Balogun', 'Master Barber & Kids Groomer', array['Haircuts'], 8, 'Razor-sharp skin fades, classic cuts, and calm kids haircuts.', 'https://images.pexels.com/photos/12706272/pexels-photo-12706272.jpeg?auto=compress&cs=tinysrgb&w=700', true),
  ('sty_chisom', 'Chisom Nwosu', 'Hair Maintenance & Styling Lead', array['Hair Care','Styling','Wigs & Frontals'], 6, 'Healthy scalp therapy, sleek packing gel, and deep steam hydration.', 'https://images.pexels.com/photos/5368632/pexels-photo-5368632.jpeg?auto=compress&cs=tinysrgb&w=700', false)
on conflict (id) do nothing;
