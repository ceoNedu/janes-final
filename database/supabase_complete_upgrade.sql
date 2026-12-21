-- ============================================================================
-- Jane's World / Glamworld Salon — Supabase Upgrade Schema (Tables + Views + Queries)
--
-- Safe to run on top of your existing database/supabase_schema.sql!
-- Adds the 7 missing app tables, reporting views, strict RLS policies, and
-- ready-to-run SQL queries for users, bookings, purchases, and payments.
--
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Paste -> Run
-- ============================================================================

create extension if not exists "pgcrypto";

-- Ensure updated_at trigger helper exists (safe to re-run)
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
-- 1. SERVICES (Wigs & Frontals, Braids, Styling, Hair Care, Haircuts)
-- ============================================================================
create table if not exists public.services (
  id             varchar(64) primary key,
  name           varchar(140) not null,
  category       varchar(40) not null
                 check (category in ('Wigs & Frontals', 'Braids', 'Styling', 'Hair Care', 'Haircuts')),
  description    text not null,
  price_min      numeric(12,2) not null check (price_min >= 0),
  price_max      numeric(12,2) not null check (price_max >= price_min),
  duration_mins  integer not null check (duration_mins > 0),
  image_url      text not null,
  rating         numeric(3,2) not null default 5.00 check (rating >= 0 and rating <= 5),
  review_count   integer not null default 0 check (review_count >= 0),
  featured       boolean not null default false,
  active         boolean not null default true,
  tiers          jsonb not null default '[]'::jsonb, -- [{ "label": "...", "price": 20000 }]
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

drop trigger if exists trg_services_updated_at on public.services;
create trigger trg_services_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 2. CATALOG PRODUCTS (Wigs, Hair Bundles, Attachments, Hair Care Products)
-- ============================================================================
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

-- ============================================================================
-- 3. STYLISTS (Team members & specialties)
-- ============================================================================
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
-- 4. BOOKINGS (Complete appointment & booking history — 60% deposit / 40% balance)
-- ============================================================================
create table if not exists public.bookings (
  id                    uuid primary key default gen_random_uuid(),
  booking_number        varchar(40) unique not null
                        default public.generate_doc_number('JW-BKG'),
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
  deposit_amount        numeric(12,2) not null check (deposit_amount >= 0), -- 60% upfront
  balance_amount        numeric(12,2) not null check (balance_amount >= 0), -- 40% balance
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
-- 5. PAYMENTS (Full purchase & payment history ledger)
-- ============================================================================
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
create index if not exists idx_payments_order_id on public.payments (order_id);
create index if not exists idx_payments_status on public.payments (status);
create index if not exists idx_payments_created_at on public.payments (created_at desc);

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 6. SERVICE REVIEWS (Customer ratings & testimonials)
-- ============================================================================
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
create index if not exists idx_reviews_stylist_id on public.service_reviews (stylist_id);

-- ============================================================================
-- 7. INQUIRIES (Contact form messages & admin replies)
-- ============================================================================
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
-- 8. REPORTING VIEWS (security_invoker respects every RLS policy!)
-- ============================================================================

drop view if exists public.user_bookings_history_view;
drop view if exists public.user_payments_history_view;
drop view if exists public.user_purchase_summary;

-- A. Enhanced user directory with bookings, payments, orders, and activity totals
create view public.user_purchase_summary
with (security_invoker = true) as
select
  p.id                                                              as user_id,
  p.username,
  p.email,
  p.full_name,
  p.phone,
  p.role,
  p.email_verified,
  p.login_count,
  p.last_login_at,
  p.last_active_at,
  (select count(*) from public.bookings b where b.user_id = p.id)   as total_bookings,
  (select max(b.appointment_date) from public.bookings b where b.user_id = p.id)
                                                                    as last_booking_date,
  (select count(*) from public.orders o where o.user_id = p.id)     as total_orders,
  coalesce((
    select sum(pay.amount)
    from public.payments pay
    where pay.user_id = p.id and pay.status = 'confirmed'
  ), 0)                                                             as total_paid_confirmed,
  coalesce((
    select sum(r.amount_paid)
    from public.transaction_receipts r
    where r.user_id = p.id and r.verification_status = 'confirmed'
  ), 0)                                                             as confirmed_receipt_total,
  (select count(*) from public.transaction_receipts r where r.user_id = p.id)
                                                                    as total_receipts,
  (select count(*) from public.order_bills bl where bl.user_id = p.id)
                                                                    as total_bills,
  (select count(*) from public.website_activities a where a.user_id = p.id)
                                                                    as total_activities
from public.profiles p;

-- B. Complete bookings history view (name, email, phone, service, stylist, balance)
create view public.user_bookings_history_view
with (security_invoker = true) as
select
  b.id as booking_id,
  b.booking_number,
  p.username,
  p.full_name,
  p.email,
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

-- C. Complete payments & receipts history view
create or replace view public.user_payments_history_view
with (security_invoker = true) as
select
  pay.id as payment_id,
  pay.reference as payment_reference,
  r.receipt_number,
  o.order_number,
  bl.bill_number,
  p.username,
  p.full_name,
  p.email,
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

-- ============================================================================
-- 9. ROW-LEVEL SECURITY (RLS) POLICIES — idempotent & locked down
-- ============================================================================
alter table public.services         enable row level security;
alter table public.catalog_products enable row level security;
alter table public.stylists         enable row level security;
alter table public.bookings         enable row level security;
alter table public.payments         enable row level security;
alter table public.service_reviews  enable row level security;
alter table public.inquiries        enable row level security;

-- Public catalog / service / stylist reads (admin writes)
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

-- Bookings (users see/create their own; admins manage all)
drop policy if exists "bookings_select_own_or_admin" on public.bookings;
create policy "bookings_select_own_or_admin" on public.bookings
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "bookings_insert_own" on public.bookings;
create policy "bookings_insert_own" on public.bookings
  for insert with check (
    status = 'pending'
    and payment_status in ('unpaid', 'deposit_pending')
    and amount_paid_confirmed = 0
    and exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "bookings_admin_update" on public.bookings;
create policy "bookings_admin_update" on public.bookings
  for update using (public.is_admin()) with check (public.is_admin());

-- Payments (users see their own and can only submit pending payments; admins confirm/reject)
drop policy if exists "payments_select_own_or_admin" on public.payments;
create policy "payments_select_own_or_admin" on public.payments
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "payments_insert_own_pending" on public.payments;
create policy "payments_insert_own_pending" on public.payments
  for insert with check (
    status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "payments_admin_update" on public.payments;
create policy "payments_admin_update" on public.payments
  for update using (public.is_admin()) with check (public.is_admin());

-- Service reviews (publicly readable; signed-in users insert own; admins delete)
drop policy if exists "reviews_public_read" on public.service_reviews;
create policy "reviews_public_read" on public.service_reviews
  for select using (true);

drop policy if exists "reviews_insert_own" on public.service_reviews;
create policy "reviews_insert_own" on public.service_reviews
  for insert with check (
    exists (
      select 1 from public.profiles p
      where p.id = user_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "reviews_admin_delete" on public.service_reviews;
create policy "reviews_admin_delete" on public.service_reviews
  for delete using (public.is_admin());

-- Inquiries (anyone can submit; only owner or admin can read; only admin updates)
drop policy if exists "inquiries_insert_any" on public.inquiries;
create policy "inquiries_insert_any" on public.inquiries
  for insert with check (status = 'open' and admin_reply is null);

drop policy if exists "inquiries_select_own_or_admin" on public.inquiries;
create policy "inquiries_select_own_or_admin" on public.inquiries
  for select using (
    public.is_admin()
    or (
      user_id is not null and exists (
        select 1 from public.profiles p
        where p.id = user_id and p.auth_user_id = auth.uid()
      )
    )
  );

drop policy if exists "inquiries_admin_update" on public.inquiries;
create policy "inquiries_admin_update" on public.inquiries
  for update using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- 10. INITIAL SEED DATA (matches Jane's World — safe to re-run)
-- ============================================================================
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

-- ============================================================================
-- 11. READY-TO-RUN ADMIN & REPORTING QUERIES (uncomment any query to run)
-- ============================================================================
/*
-- All users (name, username, email, phone, bookings, total paid)
select * from public.user_purchase_summary order by total_paid_confirmed desc;

-- Full bookings history
select * from public.user_bookings_history_view order by appointment_date desc, created_at desc;

-- Full purchase & payment history with receipt & bill numbers
select * from public.user_payments_history_view order by submitted_at desc;

-- Unpaid 40% balances still owed
select booking_number, full_name, email, phone, service_name, remaining_balance, appointment_date
from public.user_bookings_history_view
where remaining_balance > 0 and booking_status <> 'cancelled'
order by appointment_date asc;

-- Pending bank transfers awaiting admin confirmation
select payment_reference, full_name, email, phone, service_or_item_name, amount, submitted_at
from public.user_payments_history_view
where payment_status = 'pending'
order by submitted_at asc;

-- Daily confirmed revenue summary
select date_trunc('day', confirmed_at)::date as day, count(*) as payments_count, sum(amount) as revenue_ngn
from public.payments
where status = 'confirmed'
group by 1
order by 1 desc;

-- Full website activity & change-tracking log
select created_at, username, email, user_role, action, entity_type, description, changes
from public.website_activities
order by created_at desc
limit 100;
*/
