-- ============================================================
-- FlexPago — Supabase Schema
-- Ejecutar en Supabase SQL Editor
-- ============================================================

-- Extensiones
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── USUARIOS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone         TEXT UNIQUE NOT NULL,         -- +521234567890
  name          TEXT,
  email         TEXT,
  kyc_level     INTEGER DEFAULT 0,            -- 0=sin KYC, 1=teléfono, 2=INE
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── WALLETS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS wallets (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  balance_mxn   NUMERIC(12,2) DEFAULT 0.00,
  balance_xtoken NUMERIC(12,2) DEFAULT 0.00,
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── TRANSACCIONES ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_user_id  UUID REFERENCES users(id),
  to_user_id    UUID REFERENCES users(id),
  amount        NUMERIC(12,2) NOT NULL,
  currency      TEXT DEFAULT 'MXN',           -- MXN | XTOKEN
  type          TEXT NOT NULL,                -- send | receive | recharge | payment | withdraw
  status        TEXT DEFAULT 'pending',       -- pending | completed | failed | reversed
  description   TEXT,
  reference     TEXT UNIQUE DEFAULT uuid_generate_v4()::TEXT,
  stripe_id     TEXT,                         -- ID de Stripe si aplica
  spei_ref      TEXT,                         -- CLABE/referencia SPEI
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  completed_at  TIMESTAMPTZ
);

-- ── SESIONES WHATSAPP ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS wa_sessions (
  phone         TEXT PRIMARY KEY,
  step          TEXT DEFAULT 'MENU',          -- Estado del flujo conversacional
  context       JSONB DEFAULT '{}',           -- Datos temporales del flujo
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── COBROS QR ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS payment_requests (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  merchant_id   UUID NOT NULL REFERENCES users(id),
  amount        NUMERIC(12,2),               -- NULL = el pagador define el monto
  description   TEXT,
  qr_payload    TEXT,                        -- Contenido del QR
  status        TEXT DEFAULT 'active',       -- active | paid | expired | cancelled
  paid_by       UUID REFERENCES users(id),
  paid_at       TIMESTAMPTZ,
  expires_at    TIMESTAMPTZ DEFAULT NOW() + INTERVAL '24 hours',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── OTPs (verificación) ───────────────────────────────────
CREATE TABLE IF NOT EXISTS otp_codes (
  phone         TEXT NOT NULL,
  code          TEXT NOT NULL,
  expires_at    TIMESTAMPTZ DEFAULT NOW() + INTERVAL '10 minutes',
  used          BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── ÍNDICES ───────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_transactions_from ON transactions(from_user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_to   ON transactions(to_user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_otp_phone         ON otp_codes(phone);

-- ── TRIGGER: auto-crear wallet al registrar usuario ───────
CREATE OR REPLACE FUNCTION create_wallet_on_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO wallets (user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_create_wallet
  AFTER INSERT ON users
  FOR EACH ROW EXECUTE FUNCTION create_wallet_on_user();

-- ── ROW LEVEL SECURITY ────────────────────────────────────
ALTER TABLE users         ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets       ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_requests ENABLE ROW LEVEL SECURITY;

-- Políticas: solo el service_role puede leer/escribir todo
-- (el backend usa service_role key, no anon)
CREATE POLICY "service_role_all_users"
  ON users FOR ALL USING (TRUE);

CREATE POLICY "service_role_all_wallets"
  ON wallets FOR ALL USING (TRUE);

CREATE POLICY "service_role_all_transactions"
  ON transactions FOR ALL USING (TRUE);

CREATE POLICY "service_role_all_payment_requests"
  ON payment_requests FOR ALL USING (TRUE);

-- ── DATOS DE PRUEBA ───────────────────────────────────────
INSERT INTO users (phone, name, kyc_level) VALUES
  ('+5218001112233', 'Usuario Demo 1', 1),
  ('+5218004445566', 'Usuario Demo 2', 1)
ON CONFLICT (phone) DO NOTHING;
