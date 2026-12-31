export type RoleId =
  | 'super_admin'
  | 'pharmacy_owner'
  | 'pharmacist'
  | 'inventory_manager'
  | 'staff';

export type PharmacyType = 'retail' | 'hospital';
export type StockStatus = 'available' | 'low_stock' | 'out_of_stock';
export type ComplianceStatus = 'complete' | 'pending' | 'needs_review';
export type VerificationStatus = 'self_declared' | 'pending_review' | 'user_marked_verified';
export type ItemKind = 'medicine' | 'medical_device';
export type TransactionType = 'stock_in' | 'stock_out' | 'adjustment';
export type Language = 'en' | 'hi';

export interface Role {
  id: RoleId;
  name: string;
  description: string;
  permissions: string[];
}

export interface SafeUser {
  id: string;
  pharmacy_id: string | null;
  role_id: RoleId;
  full_name: string;
  email: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  permissions: string[];
}

export interface Pharmacy {
  id: string;
  slug: string;
  name: string;
  business_name: string;
  pharmacy_type: PharmacyType;
  logo_url: string;
  hero_image_url: string;
  address_line: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  phone: string;
  whatsapp_number: string;
  email: string;
  opening_hours: string;
  license_holder_name: string;
  about_text: string;
  last_stock_published_at: string | null;
  next_scheduled_update_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PharmacyLicense {
  id: string;
  pharmacy_id: string;
  license_number: string;
  license_type: string;
  license_holder: string;
  issuing_authority: string;
  issue_date: string;
  expiry_date: string | null;
  document_name: string;
  document_url: string;
  is_public_document: boolean;
  verification_status: VerificationStatus;
  notes: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Pharmacist {
  id: string;
  pharmacy_id: string;
  full_name: string;
  registration_number: string;
  registration_council: string;
  qualification: string;
  photo_url: string;
  registration_valid_until: string | null;
  professional_details: string;
  private_phone: string;
  private_email: string;
  is_public: boolean;
  verification_status: VerificationStatus;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type PublicPharmacist = Omit<Pharmacist, 'private_phone' | 'private_email'>;

export interface MedicineCategory {
  id: string;
  pharmacy_id: string;
  name: string;
  description: string;
  created_at: string;
  deleted_at: string | null;
}

export interface Manufacturer {
  id: string;
  pharmacy_id: string;
  name: string;
  contact_info: string;
  created_at: string;
  deleted_at: string | null;
}

export interface Medicine {
  id: string;
  pharmacy_id: string;
  category_id: string | null;
  manufacturer_id: string | null;
  medicine_name: string;
  brand_name: string;
  generic_name: string;
  composition: string;
  strength: string;
  dosage_form: string;
  pack_size: string;
  item_kind: ItemKind;
  reorder_level: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface MedicineBatch {
  id: string;
  pharmacy_id: string;
  medicine_id: string;
  batch_number: string;
  expiry_date: string;
  quantity_available: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface InventoryTransaction {
  id: string;
  pharmacy_id: string;
  medicine_id: string;
  medicine_name?: string;
  batch_id: string | null;
  batch_number?: string;
  transaction_type: TransactionType;
  quantity_delta: number;
  balance_after: number;
  reason: string;
  performed_by: string | null;
  actor_name?: string;
  created_at: string;
}

export interface MedicinePrice {
  id: string;
  pharmacy_id: string;
  medicine_id: string;
  purchase_price: number;
  mrp: number;
  selling_price: number;
  discount_percent: number;
  patient_selling_price: number | null;
  effective_date: string;
  is_current: boolean;
  created_by: string | null;
  created_at: string;
}

export interface EnrichedMedicineAdmin extends Medicine {
  category_name: string;
  manufacturer_name: string;
  total_quantity: number;
  stock_status: StockStatus;
  nearest_expiry: string | null;
  batch_count: number;
  current_price: MedicinePrice | null;
}

export interface PublicMedicineRow {
  id: string;
  medicine_name: string;
  brand_name: string;
  generic_name: string;
  manufacturer_name: string;
  category_name: string;
  composition: string;
  strength: string;
  dosage_form: string;
  pack_size: string;
  item_kind: ItemKind;
  available_quantity: number;
  stock_status: StockStatus;
  batch_number?: string;
  expiry_date?: string;
  mrp: number | null;
  selling_price: number | null;
  patient_selling_price?: number | null;
  purchase_price?: number | null;
  discount_percent: number | null;
  last_price_updated_at: string | null;
  last_updated_at: string;
}

export interface WeeklyStockUpdate {
  id: string;
  pharmacy_id: string;
  published_by: string | null;
  actor_name: string;
  total_medicines: number;
  available_count: number;
  low_stock_count: number;
  out_of_stock_count: number;
  summary_note: string;
  next_scheduled_at: string | null;
  published_at: string;
}

export interface ComplianceChecklistItem {
  id: string;
  pharmacy_id: string;
  title: string;
  description: string;
  requirement_kind: 'regulatory_reference' | 'optional_recommendation';
  notification_version: string;
  effective_date: string | null;
  status: ComplianceStatus;
  evidence_note: string;
  updated_by: string | null;
  updated_at: string;
}

export interface QrCodeRecord {
  id: string;
  pharmacy_id: string;
  token: string;
  target_url: string;
  regenerated_at: string;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  pharmacy_id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'urgent';
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  pharmacy_id: string | null;
  user_id: string | null;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string;
  created_at: string;
}

export interface PharmacySettings {
  pharmacy_id: string;
  website_title: string;
  hero_subtitle: string;
  footer_text: string;
  seo_title: string;
  seo_description: string;
  privacy_policy: string;
  terms_conditions: string;
  show_batch_publicly: boolean;
  show_expiry_publicly: boolean;
  show_licence_docs_publicly: boolean;
  show_purchase_price_publicly: boolean;
  weekly_reminder_day: string;
  updated_at: string;
}

export interface PublicPharmacySummary {
  id: string;
  slug: string;
  name: string;
  pharmacy_type: PharmacyType;
  city: string;
  district: string;
  license_number: string;
  medicine_count: number;
  last_stock_published_at: string | null;
}

export interface PublicPharmacyDetail {
  pharmacy: Pharmacy;
  settings: PharmacySettings;
  licenses: PharmacyLicense[];
  pharmacists: PublicPharmacist[];
  categories: string[];
  manufacturers: string[];
  qr: QrCodeRecord | null;
  qr_data_url: string;
  stock_summary: {
    total_published: number;
    available: number;
    low_stock: number;
    out_of_stock: number;
  };
}

export interface AdminOverviewData {
  kpis: {
    total_medicines: number;
    available_medicines: number;
    low_stock_medicines: number;
    out_of_stock_medicines: number;
    expiring_soon_batches: number;
    total_published_medicines: number;
    last_stock_update: string | null;
    next_scheduled_update: string | null;
  };
  stock_distribution: { name: string; value: number; fill: string }[];
  category_breakdown: { name: string; available: number; low_stock: number; out_of_stock: number }[];
  expiry_buckets: { label: string; batches: number }[];
  compliance_summary: { complete: number; pending: number; needs_review: number; total: number };
  recent_activity: AuditLog[];
  unread_notifications: number;
  latest_weekly_update: WeeklyStockUpdate | null;
}
