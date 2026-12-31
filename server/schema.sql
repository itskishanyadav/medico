-- Normalized PostgreSQL Schema Blueprint for AushadhiSetu
-- Supports multi-pharmacy tenant isolation, soft deletes, foreign keys, and audit logs.
-- Requirements and checklists are configurable by notification version and effective date.

CREATE TABLE roles (
  id VARCHAR(40) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE permissions (
  id VARCHAR(80) PRIMARY KEY,
  module VARCHAR(60) NOT NULL,
  action VARCHAR(40) NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE role_permissions (
  role_id VARCHAR(40) NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id VARCHAR(80) NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE pharmacies (
  id UUID PRIMARY KEY,
  slug VARCHAR(120) UNIQUE NOT NULL,
  name VARCHAR(200) NOT NULL,
  business_name VARCHAR(220) NOT NULL,
  pharmacy_type VARCHAR(20) NOT NULL CHECK (pharmacy_type IN ('retail', 'hospital')),
  logo_url TEXT,
  address_line TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  state VARCHAR(80) NOT NULL DEFAULT 'Uttar Pradesh',
  pincode VARCHAR(10) NOT NULL,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  phone VARCHAR(30) NOT NULL,
  whatsapp_number VARCHAR(30),
  email VARCHAR(160),
  opening_hours TEXT NOT NULL,
  license_holder_name VARCHAR(160) NOT NULL,
  about_text TEXT,
  last_stock_published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE users (
  id UUID PRIMARY KEY,
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE SET NULL,
  role_id VARCHAR(40) NOT NULL REFERENCES roles(id),
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_users_pharmacy ON users(pharmacy_id);

CREATE TABLE pharmacy_licenses (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  license_number VARCHAR(120) NOT NULL,
  license_type VARCHAR(100) NOT NULL,
  license_holder VARCHAR(160) NOT NULL,
  issuing_authority VARCHAR(180) NOT NULL,
  issue_date DATE,
  expiry_date DATE,
  document_name TEXT,
  document_url TEXT,
  is_public_document BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status VARCHAR(30) NOT NULL DEFAULT 'self_declared'
    CHECK (verification_status IN ('self_declared', 'pending_review', 'user_marked_verified')),
  notes TEXT,
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_licenses_pharmacy ON pharmacy_licenses(pharmacy_id);
CREATE INDEX idx_licenses_expiry ON pharmacy_licenses(expiry_date);

CREATE TABLE pharmacists (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  full_name VARCHAR(160) NOT NULL,
  registration_number VARCHAR(100) NOT NULL,
  registration_council VARCHAR(180) NOT NULL,
  qualification VARCHAR(160) NOT NULL,
  photo_url TEXT,
  registration_valid_until DATE,
  professional_details TEXT,
  private_phone VARCHAR(30),
  private_email VARCHAR(160),
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  verification_status VARCHAR(30) NOT NULL DEFAULT 'self_declared'
    CHECK (verification_status IN ('self_declared', 'pending_review', 'user_marked_verified')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_pharmacists_pharmacy ON pharmacists(pharmacy_id);

CREATE TABLE medicine_categories (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE manufacturers (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  name VARCHAR(180) NOT NULL,
  contact_info TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE medicines (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  category_id UUID REFERENCES medicine_categories(id) ON DELETE SET NULL,
  manufacturer_id UUID REFERENCES manufacturers(id) ON DELETE SET NULL,
  medicine_name VARCHAR(200) NOT NULL,
  brand_name VARCHAR(160) NOT NULL,
  generic_name VARCHAR(180) NOT NULL,
  composition TEXT NOT NULL,
  strength VARCHAR(80) NOT NULL,
  dosage_form VARCHAR(80) NOT NULL,
  pack_size VARCHAR(80) NOT NULL,
  item_kind VARCHAR(30) NOT NULL DEFAULT 'medicine' CHECK (item_kind IN ('medicine', 'medical_device')),
  reorder_level INT NOT NULL DEFAULT 15,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_medicines_pharmacy ON medicines(pharmacy_id);
CREATE INDEX idx_medicines_search ON medicines(pharmacy_id, medicine_name, generic_name, brand_name);

CREATE TABLE medicine_batches (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  batch_number VARCHAR(80) NOT NULL,
  expiry_date DATE NOT NULL,
  quantity_available INT NOT NULL CHECK (quantity_available >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_batches_medicine ON medicine_batches(medicine_id);
CREATE INDEX idx_batches_expiry ON medicine_batches(pharmacy_id, expiry_date);

CREATE TABLE inventory_transactions (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  batch_id UUID REFERENCES medicine_batches(id) ON DELETE SET NULL,
  transaction_type VARCHAR(20) NOT NULL CHECK (transaction_type IN ('stock_in', 'stock_out', 'adjustment')),
  quantity_delta INT NOT NULL,
  balance_after INT NOT NULL,
  reason TEXT,
  performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_inv_tx_pharmacy ON inventory_transactions(pharmacy_id, created_at DESC);

CREATE TABLE medicine_prices (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  purchase_price NUMERIC(10, 2) NOT NULL CHECK (purchase_price >= 0),
  mrp NUMERIC(10, 2) NOT NULL CHECK (mrp >= 0),
  selling_price NUMERIC(10, 2) NOT NULL CHECK (selling_price >= 0),
  discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  patient_selling_price NUMERIC(10, 2),
  effective_date DATE NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_prices_medicine ON medicine_prices(medicine_id, is_current);

CREATE TABLE weekly_stock_updates (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  published_by UUID REFERENCES users(id) ON DELETE SET NULL,
  total_medicines INT NOT NULL,
  available_count INT NOT NULL,
  low_stock_count INT NOT NULL,
  out_of_stock_count INT NOT NULL,
  summary_note TEXT,
  next_scheduled_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_weekly_pharmacy ON weekly_stock_updates(pharmacy_id, published_at DESC);

CREATE TABLE compliance_checklists (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  requirement_kind VARCHAR(30) NOT NULL CHECK (requirement_kind IN ('regulatory_reference', 'optional_recommendation')),
  notification_version VARCHAR(80) NOT NULL,
  effective_date DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('complete', 'pending', 'needs_review')),
  evidence_note TEXT,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_compliance_pharmacy ON compliance_checklists(pharmacy_id);

CREATE TABLE qr_codes (
  id UUID PRIMARY KEY,
  pharmacy_id UUID UNIQUE NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  token VARCHAR(64) UNIQUE NOT NULL,
  target_url TEXT NOT NULL,
  regenerated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY,
  pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('info', 'warning', 'urgent')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_pharmacy ON notifications(pharmacy_id, is_read);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY,
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name VARCHAR(160) NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(120),
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_pharmacy ON audit_logs(pharmacy_id, created_at DESC);

CREATE TABLE pharmacy_settings (
  pharmacy_id UUID PRIMARY KEY REFERENCES pharmacies(id) ON DELETE CASCADE,
  website_title VARCHAR(200) NOT NULL,
  hero_subtitle TEXT,
  footer_text TEXT,
  seo_title VARCHAR(200),
  seo_description TEXT,
  privacy_policy TEXT,
  terms_conditions TEXT,
  show_batch_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  show_expiry_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  show_licence_docs_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  show_purchase_price_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  weekly_reminder_day VARCHAR(20) NOT NULL DEFAULT 'Monday',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
