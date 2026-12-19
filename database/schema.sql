-- ============================================================================
-- Jane's World / Glamworld Salon — Production PostgreSQL Database Schema
-- Includes users (username, phone, email), activity & change-tracking audit
-- logs, appointments, payments, transaction receipts, refunds, reviews,
-- referrals, inquiries, and Row-Level Security (RLS) policies.
--
-- Usage:
--   1. Create a PostgreSQL database (Supabase, Neon, Railway, Render, or Cloud SQL)
--   2. Set DATABASE_URL in your server .env file
--   3. Run: psql "$DATABASE_URL" -f database/schema.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users (stores username, full name, phone, email, verification & login metrics)
CREATE TABLE IF NOT EXISTS users (
  id                            TEXT PRIMARY KEY,
  username                      VARCHAR(30) UNIQUE NOT NULL,
  name                          VARCHAR(100) NOT NULL,
  email                         VARCHAR(160) UNIQUE,
  phone                         VARCHAR(24),
  password_hash                 TEXT NOT NULL,
  role                          VARCHAR(16) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  auth_method                   VARCHAR(16) NOT NULL DEFAULT 'email' CHECK (auth_method IN ('email', 'phone', 'google')),
  referral_code                 VARCHAR(32) UNIQUE NOT NULL,
  referred_by_code              VARCHAR(32),
  avatar_url                    TEXT,
  email_verified                BOOLEAN NOT NULL DEFAULT FALSE,
  email_verification_token_hash TEXT,
  email_verification_expires_at TIMESTAMPTZ,
  login_count                   INTEGER NOT NULL DEFAULT 0,
  last_login_at                 TIMESTAMPTZ,
  last_active_at                TIMESTAMPTZ,
  joined_at                     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(LOWER(username));

-- 2. Services, Catalog & Stylists
CREATE TABLE IF NOT EXISTS services (
  id            TEXT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  category      VARCHAR(40) NOT NULL,
  description   TEXT NOT NULL,
  price_min     INTEGER NOT NULL CHECK (price_min >= 0),
  price_max     INTEGER NOT NULL CHECK (price_max >= price_min),
  duration_mins INTEGER NOT NULL CHECK (duration_mins >= 15),
  image_url     TEXT NOT NULL,
  rating        NUMERIC(3,2) NOT NULL DEFAULT 5.00,
  review_count  INTEGER NOT NULL DEFAULT 0,
  featured      BOOLEAN NOT NULL DEFAULT FALSE,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  tiers_json    JSONB
);

CREATE TABLE IF NOT EXISTS catalog_products (
  id             TEXT PRIMARY KEY,
  name           VARCHAR(120) NOT NULL,
  category       VARCHAR(40) NOT NULL,
  description    TEXT NOT NULL,
  price          INTEGER NOT NULL CHECK (price >= 0),
  stock          INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  length_or_size VARCHAR(60) NOT NULL,
  image_url      TEXT NOT NULL,
  featured       BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS stylists (
  id               TEXT PRIMARY KEY,
  name             VARCHAR(100) NOT NULL,
  title            VARCHAR(80) NOT NULL,
  specialties      TEXT[] NOT NULL,
  experience_years INTEGER NOT NULL CHECK (experience_years >= 1),
  bio              TEXT,
  image_url        TEXT NOT NULL,
  rating           NUMERIC(3,2) NOT NULL DEFAULT 5.00,
  review_count     INTEGER NOT NULL DEFAULT 0,
  completed_jobs   INTEGER NOT NULL DEFAULT 0,
  recommended      BOOLEAN NOT NULL DEFAULT FALSE,
  active           BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. Appointments
CREATE TABLE IF NOT EXISTS appointments (
  id                    TEXT PRIMARY KEY,
  user_id               TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name             VARCHAR(100) NOT NULL,
  user_phone            VARCHAR(160) NOT NULL,
  service_id            TEXT NOT NULL REFERENCES services(id),
  service_name          VARCHAR(120) NOT NULL,
  service_category      VARCHAR(40) NOT NULL,
  selected_tier_label   VARCHAR(80),
  service_price         INTEGER NOT NULL,
  catalog_add_on_id     TEXT REFERENCES catalog_products(id),
  catalog_add_on_name   VARCHAR(120),
  catalog_add_on_price  INTEGER NOT NULL DEFAULT 0,
  stylist_id            TEXT NOT NULL REFERENCES stylists(id),
  stylist_name          VARCHAR(100) NOT NULL,
  appointment_date      DATE NOT NULL,
  appointment_time      VARCHAR(16) NOT NULL,
  requested_date        DATE,
  requested_time        VARCHAR(16),
  total_amount          INTEGER NOT NULL,
  deposit_amount        INTEGER NOT NULL,
  balance_amount        INTEGER NOT NULL,
  amount_paid_confirmed INTEGER NOT NULL DEFAULT 0,
  balance_due_date      DATE,
  notes                 TEXT,
  status                VARCHAR(24) NOT NULL DEFAULT 'pending',
  payment_status        VARCHAR(24) NOT NULL DEFAULT 'unpaid',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_user ON appointments(user_id);
CREATE INDEX IF NOT EXISTS idx_appointments_slot ON appointments(stylist_id, appointment_date, appointment_time);

-- 4. Payments
CREATE TABLE IF NOT EXISTS payments (
  id                   TEXT PRIMARY KEY,
  appointment_id       TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  user_id              TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name            VARCHAR(100) NOT NULL,
  service_name         VARCHAR(120) NOT NULL,
  payment_type         VARCHAR(16) NOT NULL CHECK (payment_type IN ('deposit_60', 'balance_40', 'full_100')),
  method               VARCHAR(24) NOT NULL CHECK (method IN ('bank_transfer', 'card_simulated')),
  amount               INTEGER NOT NULL CHECK (amount > 0),
  reference            VARCHAR(64) NOT NULL,
  transfer_sender_name VARCHAR(100),
  receipt_image        TEXT,
  card_brand           VARCHAR(24),
  card_last4           VARCHAR(4),
  status               VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected')),
  admin_note           TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at         TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_appointment ON payments(appointment_id);

-- 5. Transaction Receipts (full auditable receipt store linked to payments & users)
CREATE TABLE IF NOT EXISTS transaction_receipts (
  id                       TEXT PRIMARY KEY,
  receipt_number           VARCHAR(40) UNIQUE NOT NULL,
  payment_id               TEXT UNIQUE NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  appointment_id           TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  user_id                  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name                VARCHAR(100) NOT NULL,
  username                 VARCHAR(30),
  user_email               VARCHAR(160),
  user_phone               VARCHAR(24),
  service_name             VARCHAR(120) NOT NULL,
  stylist_name             VARCHAR(100),
  appointment_date         DATE,
  appointment_time         VARCHAR(16),
  payment_type             VARCHAR(16) NOT NULL,
  method                   VARCHAR(24) NOT NULL,
  amount                   INTEGER NOT NULL,
  total_appointment_amount INTEGER,
  total_paid_to_date       INTEGER,
  remaining_balance        INTEGER,
  currency                 CHAR(3) NOT NULL DEFAULT 'NGN',
  reference                VARCHAR(64) NOT NULL,
  transfer_sender_name     VARCHAR(100),
  receipt_image            TEXT,
  card_brand               VARCHAR(24),
  card_last4               VARCHAR(4),
  status                   VARCHAR(24) NOT NULL DEFAULT 'pending_verification'
                           CHECK (status IN ('pending_verification', 'confirmed', 'rejected')),
  admin_note               TEXT,
  confirmed_by_user_id     TEXT REFERENCES users(id),
  confirmed_by_name        VARCHAR(100),
  issued_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at             TIMESTAMPTZ,
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_receipts_user ON transaction_receipts(user_id);
CREATE INDEX IF NOT EXISTS idx_receipts_number ON transaction_receipts(receipt_number);

-- 6. Refunds, Reviews, Referrals & Inquiries
CREATE TABLE IF NOT EXISTS refund_requests (
  id                 TEXT PRIMARY KEY,
  appointment_id     TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  user_id            TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name          VARCHAR(100) NOT NULL,
  service_name       VARCHAR(120) NOT NULL,
  gross_paid         INTEGER NOT NULL,
  refund_fee_percent INTEGER NOT NULL DEFAULT 5,
  refund_fee_amount  INTEGER NOT NULL,
  net_refund_amount  INTEGER NOT NULL,
  reason             TEXT NOT NULL,
  bank_name          VARCHAR(80) NOT NULL,
  account_number     VARCHAR(20) NOT NULL,
  account_name       VARCHAR(80) NOT NULL,
  status             VARCHAR(16) NOT NULL DEFAULT 'pending',
  admin_note         TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at       TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS service_reviews (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name    VARCHAR(100) NOT NULL,
  service_id   TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  service_name VARCHAR(120) NOT NULL,
  stylist_id   TEXT REFERENCES stylists(id) ON DELETE SET NULL,
  stylist_name VARCHAR(100),
  rating       INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS referrals (
  id               TEXT PRIMARY KEY,
  referrer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referrer_code    VARCHAR(32) NOT NULL,
  referred_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referred_name    VARCHAR(100) NOT NULL,
  status           VARCHAR(16) NOT NULL DEFAULT 'registered',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inquiries (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  name        VARCHAR(100) NOT NULL,
  contact     VARCHAR(120) NOT NULL,
  subject     VARCHAR(120) NOT NULL,
  message     TEXT NOT NULL,
  status      VARCHAR(16) NOT NULL DEFAULT 'open',
  admin_reply TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Website Activity & Change-Tracking Audit Log (append-only)
CREATE TABLE IF NOT EXISTS activity_logs (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  user_name   VARCHAR(100) NOT NULL,
  username    VARCHAR(30),
  user_role   VARCHAR(16) NOT NULL,
  action      VARCHAR(64) NOT NULL,
  entity_type VARCHAR(24) NOT NULL,
  entity_id   TEXT,
  description VARCHAR(280) NOT NULL,
  changes     JSONB,       -- Array of { field, before, after } with secrets redacted
  metadata    JSONB,
  ip_hash     VARCHAR(32), -- Truncated SHA-256 hash of client IP
  user_agent  VARCHAR(160),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_action ON activity_logs(action);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC);

-- ============================================================================
-- Row-Level Security (RLS) Policies
-- Your Express backend sets per-request session settings inside a transaction:
--   SET LOCAL app.current_user_id = '<uid>';
--   SET LOCAL app.current_user_role = 'user' | 'admin';
-- ============================================================================

ALTER TABLE users                ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments         ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments             ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE refund_requests      ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals            ENABLE ROW LEVEL SECURITY;
ALTER TABLE inquiries            ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs        ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_self_or_admin ON users
  FOR ALL USING (
    current_setting('app.current_user_role', TRUE) = 'admin'
    OR id = current_setting('app.current_user_id', TRUE)
  );

CREATE POLICY appointments_owner_or_admin ON appointments
  FOR ALL USING (
    current_setting('app.current_user_role', TRUE) = 'admin'
    OR user_id = current_setting('app.current_user_id', TRUE)
  );

CREATE POLICY payments_owner_or_admin ON payments
  FOR ALL USING (
    current_setting('app.current_user_role', TRUE) = 'admin'
    OR user_id = current_setting('app.current_user_id', TRUE)
  );

CREATE POLICY receipts_owner_or_admin ON transaction_receipts
  FOR ALL USING (
    current_setting('app.current_user_role', TRUE) = 'admin'
    OR user_id = current_setting('app.current_user_id', TRUE)
  );

CREATE POLICY refunds_owner_or_admin ON refund_requests
  FOR ALL USING (
    current_setting('app.current_user_role', TRUE) = 'admin'
    OR user_id = current_setting('app.current_user_id', TRUE)
  );

CREATE POLICY referrals_owner_or_admin ON referrals
  FOR ALL USING (
    current_setting('app.current_user_role', TRUE) = 'admin'
    OR referrer_user_id = current_setting('app.current_user_id', TRUE)
  );

CREATE POLICY inquiries_owner_or_admin ON inquiries
  FOR ALL USING (
    current_setting('app.current_user_role', TRUE) = 'admin'
    OR user_id = current_setting('app.current_user_id', TRUE)
  );

CREATE POLICY activity_logs_owner_or_admin ON activity_logs
  FOR SELECT USING (
    current_setting('app.current_user_role', TRUE) = 'admin'
    OR user_id = current_setting('app.current_user_id', TRUE)
  );
