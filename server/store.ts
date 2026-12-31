import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AdminOverviewData,
  AuditLog,
  ComplianceChecklistItem,
  EnrichedMedicineAdmin,
  InventoryTransaction,
  Manufacturer,
  Medicine,
  MedicineBatch,
  MedicineCategory,
  MedicinePrice,
  NotificationRecord,
  Pharmacist,
  Pharmacy,
  PharmacyLicense,
  PharmacySettings,
  PublicMedicineRow,
  PublicPharmacyDetail,
  PublicPharmacySummary,
  QrCodeRecord,
  RoleId,
  SafeUser,
  StockStatus,
  WeeklyStockUpdate,
} from '../src/types/models.ts';
import { getPermissionsForRole, hashPassword, verifyPassword } from './auth.ts';

interface StoredUser {
  id: string;
  pharmacy_id: string | null;
  role_id: RoleId;
  full_name: string;
  email: string;
  password_hash: string;
  is_active: boolean;
  last_login_at: string | null;
  token_version?: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface DatabaseState {
  users: StoredUser[];
  pharmacies: Pharmacy[];
  pharmacy_licenses: PharmacyLicense[];
  pharmacists: Pharmacist[];
  medicine_categories: MedicineCategory[];
  manufacturers: Manufacturer[];
  medicines: Medicine[];
  medicine_batches: MedicineBatch[];
  inventory_transactions: InventoryTransaction[];
  medicine_prices: MedicinePrice[];
  weekly_stock_updates: WeeklyStockUpdate[];
  compliance_checklists: ComplianceChecklistItem[];
  qr_codes: QrCodeRecord[];
  notifications: NotificationRecord[];
  audit_logs: AuditLog[];
  pharmacy_settings: PharmacySettings[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'pharmacy_store.json');

const RETAIL_HERO = '/src/assets/images/pharmacy_hero_1798652836392.jpg';
const HOSPITAL_HERO = '/src/assets/images/hospital_pharmacy_1798652835582.jpg';
const MALE_DOC = '/src/assets/images/pharmacist_male_1798652834967.jpg';
const FEMALE_DOC = '/src/assets/images/pharmacist_female_1798652835636.jpg';

function nowIso() {
  return new Date().toISOString();
}

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function uuid(): string {
  return crypto.randomUUID();
}

function toSafeUser(user: StoredUser): SafeUser {
  return {
    id: user.id,
    pharmacy_id: user.pharmacy_id,
    role_id: user.role_id,
    full_name: user.full_name,
    email: user.email,
    is_active: user.is_active,
    last_login_at: user.last_login_at,
    created_at: user.created_at,
    permissions: getPermissionsForRole(user.role_id),
  };
}

function createInitialSeedState(): DatabaseState {
  const ts = nowIso();
  const retailId = '11111111-1111-4111-8111-111111111101';
  const hospitalId = '22222222-2222-4222-8222-222222222202';

  const pharmacies: Pharmacy[] = [
    {
      id: retailId,
      slug: 'gomti-retail-pharmacy',
      name: 'Gomti Nagar Medical Store',
      business_name: 'Gomti Nagar Healthcare & Retail Chemists',
      pharmacy_type: 'retail',
      logo_url: '',
      hero_image_url: RETAIL_HERO,
      address_line: 'Shop 14, Patrakarpuram Crossing, Gomti Nagar',
      city: 'Lucknow',
      district: 'Lucknow',
      state: 'Uttar Pradesh',
      pincode: '226010',
      latitude: 26.8543,
      longitude: 80.9998,
      phone: '+91 522 400 1824',
      whatsapp_number: '919800001824',
      email: 'desk@gomtimedical.example',
      opening_hours: 'Mon–Sun: 8:00 AM – 10:30 PM',
      license_holder_name: 'Rajesh Kumar Verma',
      about_text:
        'Community retail medical store maintaining public visibility of available stock, indicative MRP/selling prices, and registered pharmacist presence. All regulatory entries displayed below are self-declared records unless independently verified through an official authority.',
      last_stock_published_at: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
      next_scheduled_update_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 6).toISOString(),
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    },
    {
      id: hospitalId,
      slug: 'awadh-hospital-pharmacy',
      name: 'Awadh Care Hospital Pharmacy',
      business_name: 'Awadh Multi-Specialty Hospital Pharmacy Unit',
      pharmacy_type: 'hospital',
      logo_url: '',
      hero_image_url: HOSPITAL_HERO,
      address_line: 'Ground Floor, Block B, Civil Lines Road',
      city: 'Prayagraj',
      district: 'Prayagraj',
      state: 'Uttar Pradesh',
      pincode: '211001',
      latitude: 25.4484,
      longitude: 81.8333,
      phone: '+91 532 240 9910',
      whatsapp_number: '919800009910',
      email: 'pharmacy@awadhcare.example',
      opening_hours: 'Open 24 Hours (Inpatient & Outpatient Dispensing)',
      license_holder_name: 'Dr. Kavita Singh (Hospital Director)',
      about_text:
        'Inpatient and outpatient hospital pharmacy publishing structured medicine and medical device availability with transparent MRP and patient selling price disclosures. Requirements shown are configurable templates subject to official verification.',
      last_stock_published_at: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
      next_scheduled_update_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 5).toISOString(),
      created_at: ts,
      updated_at: ts,
      deleted_at: ts,
    },
  ];

  const pharmacy_licenses: PharmacyLicense[] = [
    {
      id: uuid(),
      pharmacy_id: retailId,
      license_number: 'UP-LKO-SAMPLE-20B-001',
      license_type: 'Retail Form 20 & 21 (Sample Record)',
      license_holder: 'Rajesh Kumar Verma',
      issuing_authority: 'Assistant Commissioner (Drugs) — Sample Placeholder',
      issue_date: '2024-04-01',
      expiry_date: daysFromNow(45),
      document_name: 'retail-licence-copy-sample.pdf',
      document_url: '',
      is_public_document: false,
      verification_status: 'self_declared',
      notes: 'Replace this sample record with your actual issued licence details before publishing.',
      is_current: true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    },
    {
      id: uuid(),
      pharmacy_id: hospitalId,
      license_number: 'UP-PRG-SAMPLE-20F-002',
      license_type: 'Hospital Pharmacy Licence (Sample Record)',
      license_holder: 'Awadh Multi-Specialty Hospital',
      issuing_authority: 'State Licensing Authority — Sample Placeholder',
      issue_date: '2023-08-15',
      expiry_date: daysFromNow(410),
      document_name: 'hospital-pharmacy-licence-sample.pdf',
      document_url: '',
      is_public_document: false,
      verification_status: 'pending_review',
      notes: 'Upload official scan in admin panel before enabling public display.',
      is_current: true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    },
  ];

  const pharmacists: Pharmacist[] = [
    {
      id: uuid(),
      pharmacy_id: retailId,
      full_name: 'Ankit Sharma',
      registration_number: 'UPPC-REG-SAMPLE-48210',
      registration_council: 'Uttar Pradesh Pharmacy Council (Sample)',
      qualification: 'B.Pharm',
      photo_url: MALE_DOC,
      registration_valid_until: daysFromNow(620),
      professional_details: 'Supervising retail pharmacist focusing on prescription counseling, cold-chain storage monitoring, and batch reconciliation.',
      private_phone: '+91 98000 11223',
      private_email: 'ankit.sharma@gomtimedical.example',
      is_public: true,
      verification_status: 'self_declared',
      is_active: true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    },
    {
      id: uuid(),
      pharmacy_id: hospitalId,
      full_name: 'Priya Mishra',
      registration_number: 'UPPC-REG-SAMPLE-59104',
      registration_council: 'Uttar Pradesh Pharmacy Council (Sample)',
      qualification: 'M.Pharm (Clinical Pharmacy)',
      photo_url: FEMALE_DOC,
      registration_valid_until: daysFromNow(480),
      professional_details: 'Lead hospital pharmacist overseeing inpatient dispensing safety, formulary reviews, and medical device pricing documentation.',
      private_phone: '+91 98000 44556',
      private_email: 'priya.mishra@awadhcare.example',
      is_public: true,
      verification_status: 'self_declared',
      is_active: true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    },
  ];

  const rCatAnalgesic = uuid();
  const rCatAntibiotic = uuid();
  const rCatCardiac = uuid();
  const rCatDiabetes = uuid();
  const hCatEssential = uuid();
  const hCatInject = uuid();
  const hCatDevice = uuid();

  const medicine_categories: MedicineCategory[] = [
    { id: rCatAnalgesic, pharmacy_id: retailId, name: 'Analgesic & Fever', description: 'Pain relief and antipyretic formulations', created_at: ts, deleted_at: null },
    { id: rCatAntibiotic, pharmacy_id: retailId, name: 'Antibiotics', description: 'Prescription antimicrobial therapy', created_at: ts, deleted_at: null },
    { id: rCatCardiac, pharmacy_id: retailId, name: 'Cardiac Care', description: 'Blood pressure and lipid management', created_at: ts, deleted_at: null },
    { id: rCatDiabetes, pharmacy_id: retailId, name: 'Diabetes Care', description: 'Oral hypoglycemics and glucose care', created_at: ts, deleted_at: null },
    { id: hCatEssential, pharmacy_id: hospitalId, name: 'Essential Oral Drugs', description: 'Inpatient and discharge tablets/capsules', created_at: ts, deleted_at: null },
    { id: hCatInject, pharmacy_id: hospitalId, name: 'Injectables & IV Fluids', description: 'Hospital parenteral stock', created_at: ts, deleted_at: null },
    { id: hCatDevice, pharmacy_id: hospitalId, name: 'Medical Devices', description: 'Surgical consumables & diagnostic devices', created_at: ts, deleted_at: null },
  ];

  const mCipla = uuid();
  const mSun = uuid();
  const mDrReddy = uuid();
  const mMankind = uuid();
  const mLupin = uuid();
  const hMfgCipla = uuid();
  const hMfgAbbott = uuid();
  const hMfgPoly = uuid();

  const manufacturers: Manufacturer[] = [
    { id: mCipla, pharmacy_id: retailId, name: 'Cipla Ltd', contact_info: 'Regional distributor — Lucknow', created_at: ts, deleted_at: null },
    { id: mSun, pharmacy_id: retailId, name: 'Sun Pharma', contact_info: 'Wholesale depot — Kanpur', created_at: ts, deleted_at: null },
    { id: mDrReddy, pharmacy_id: retailId, name: 'Dr. Reddy’s Laboratories', contact_info: 'Authorized stockist', created_at: ts, deleted_at: null },
    { id: mMankind, pharmacy_id: retailId, name: 'Mankind Pharma', contact_info: 'Lucknow hub', created_at: ts, deleted_at: null },
    { id: mLupin, pharmacy_id: retailId, name: 'Lupin Ltd', contact_info: 'State C&F agent', created_at: ts, deleted_at: null },
    { id: hMfgCipla, pharmacy_id: hospitalId, name: 'Cipla Hospital Division', contact_info: 'Institutional supply', created_at: ts, deleted_at: null },
    { id: hMfgAbbott, pharmacy_id: hospitalId, name: 'Abbott Healthcare', contact_info: 'Prayagraj institutional desk', created_at: ts, deleted_at: null },
    { id: hMfgPoly, pharmacy_id: hospitalId, name: 'Polymed Medical Devices', contact_info: 'Hospital consumables channel', created_at: ts, deleted_at: null },
  ];

  const retailMedSpecs = [
    { name: 'Paracetamol 650mg Tablet', brand: 'Dolo 650', generic: 'Paracetamol', comp: 'Acetaminophen IP 650mg', strength: '650 mg', form: 'Tablet', pack: 'Strip of 15', cat: rCatAnalgesic, mfg: mMankind, reorder: 25, qty: 140, expiry: 320, batch: 'DL26A14', pp: 22.4, mrp: 33.8, sp: 30.5 },
    { name: 'Amoxicillin + Clavulanic Acid 625', brand: 'Moxikind-CV 625', generic: 'Amoxycillin / Clavulanate', comp: 'Amoxycillin 500mg + Clavulanic Acid 125mg', strength: '625 mg', form: 'Tablet', pack: 'Strip of 10', cat: rCatAntibiotic, mfg: mMankind, reorder: 20, qty: 12, expiry: 28, batch: 'MX25C08', pp: 148.0, mrp: 204.5, sp: 185.0 },
    { name: 'Metformin Hydrochloride SR 500mg', brand: 'Glycomet GP', generic: 'Metformin HCl', comp: 'Metformin HCl IP 500mg (Sustained Release)', strength: '500 mg', form: 'Tablet', pack: 'Strip of 15', cat: rCatDiabetes, mfg: mSun, reorder: 20, qty: 86, expiry: 245, batch: 'GM26B11', pp: 31.2, mrp: 48.0, sp: 43.2 },
    { name: 'Telmisartan 40mg Tablet', brand: 'Telma 40', generic: 'Telmisartan', comp: 'Telmisartan IP 40mg', strength: '40 mg', form: 'Tablet', pack: 'Strip of 15', cat: rCatCardiac, mfg: mLupin, reorder: 15, qty: 0, expiry: 190, batch: 'TM26D03', pp: 152.0, mrp: 228.0, sp: 205.2 },
    { name: 'Azithromycin 500mg Tablet', brand: 'Azee 500', generic: 'Azithromycin', comp: 'Azithromycin Dihydrate IP 500mg', strength: '500 mg', form: 'Tablet', pack: 'Strip of 5', cat: rCatAntibiotic, mfg: mCipla, reorder: 15, qty: 54, expiry: 410, batch: 'AZ26E19', pp: 82.0, mrp: 119.5, sp: 108.0 },
    { name: 'Atorvastatin 10mg Tablet', brand: 'Atorva 10', generic: 'Atorvastatin Calcium', comp: 'Atorvastatin IP 10mg', strength: '10 mg', form: 'Tablet', pack: 'Strip of 15', cat: rCatCardiac, mfg: mDrReddy, reorder: 20, qty: 14, expiry: 52, batch: 'AT25F21', pp: 58.5, mrp: 98.0, sp: 88.0 },
    { name: 'Ibuprofen 400mg + Paracetamol 325mg', brand: 'Combiflam', generic: 'Ibuprofen / Paracetamol', comp: 'Ibuprofen 400mg + Paracetamol 325mg', strength: '400/325 mg', form: 'Tablet', pack: 'Strip of 20', cat: rCatAnalgesic, mfg: mCipla, reorder: 20, qty: 95, expiry: 380, batch: 'CF26G07', pp: 30.0, mrp: 45.6, sp: 41.0 },
    { name: 'Pantoprazole 40mg Gastro-Resistant', brand: 'Pan 40', generic: 'Pantoprazole', comp: 'Pantoprazole Sodium IP 40mg', strength: '40 mg', form: 'Tablet', pack: 'Strip of 15', cat: rCatAnalgesic, mfg: mSun, reorder: 25, qty: 118, expiry: 290, batch: 'PN26H12', pp: 94.0, mrp: 155.0, sp: 139.5 },
  ];

  const hospitalMedSpecs = [
    { name: 'Ceftriaxone 1g Injection', brand: 'Monocef 1g', generic: 'Ceftriaxone Sodium', comp: 'Ceftriaxone Sodium IP 1g', strength: '1 g', form: 'Injection Vial', pack: '1 Vial + WFI', cat: hCatInject, mfg: hMfgCipla, reorder: 30, qty: 120, expiry: 240, batch: 'CFH26A01', kind: 'medicine' as const, pp: 44.0, mrp: 68.5, sp: 58.0 },
    { name: 'Normal Saline 0.9% IV Infusion', brand: 'NS 500mL', generic: 'Sodium Chloride 0.9%', comp: 'Sodium Chloride IP 0.9% w/v', strength: '500 mL', form: 'IV Bottle', pack: 'Single Bottle', cat: hCatInject, mfg: hMfgAbbott, reorder: 50, qty: 280, expiry: 400, batch: 'NSH26B09', kind: 'medicine' as const, pp: 22.0, mrp: 46.0, sp: 38.0 },
    { name: 'Sterile IV Cannula 20G', brand: 'Polyflon 20G', generic: 'IV Catheter with Wing', comp: 'Medical-grade PTFE catheter, radiopaque', strength: '20 G', form: 'Medical Device', pack: '1 Unit (Sterile)', cat: hCatDevice, mfg: hMfgPoly, reorder: 40, qty: 22, expiry: 720, batch: 'PF26C02', kind: 'medical_device' as const, pp: 28.0, mrp: 112.0, sp: 65.0 },
    { name: 'Digital Infrared Thermometer', brand: 'CareSense IR', generic: 'Non-contact IR Thermometer', comp: 'Class II clinical temperature device', strength: 'Standard', form: 'Diagnostic Device', pack: '1 Box', cat: hCatDevice, mfg: hMfgPoly, reorder: 5, qty: 9, expiry: 1095, batch: 'IR26D10', kind: 'medical_device' as const, pp: 680.0, mrp: 1650.0, sp: 1190.0 },
    { name: 'Ondansetron 4mg Tablet', brand: 'Emeset 4', generic: 'Ondansetron', comp: 'Ondansetron HCl IP 4mg', strength: '4 mg', form: 'Tablet', pack: 'Strip of 10', cat: hCatEssential, mfg: hMfgCipla, reorder: 20, qty: 75, expiry: 22, batch: 'EM25E04', kind: 'medicine' as const, pp: 31.0, mrp: 54.0, sp: 46.0 },
  ];

  const medicines: Medicine[] = [];
  const medicine_batches: MedicineBatch[] = [];
  const medicine_prices: MedicinePrice[] = [];
  const inventory_transactions: InventoryTransaction[] = [];

  for (const s of retailMedSpecs) {
    const medId = uuid();
    const batchId = uuid();
    medicines.push({
      id: medId,
      pharmacy_id: retailId,
      category_id: s.cat,
      manufacturer_id: s.mfg,
      medicine_name: s.name,
      brand_name: s.brand,
      generic_name: s.generic,
      composition: s.comp,
      strength: s.strength,
      dosage_form: s.form,
      pack_size: s.pack,
      item_kind: 'medicine',
      reorder_level: s.reorder,
      is_published: true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    });
    medicine_batches.push({
      id: batchId,
      pharmacy_id: retailId,
      medicine_id: medId,
      batch_number: s.batch,
      expiry_date: daysFromNow(s.expiry),
      quantity_available: s.qty,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    });
    const discount = Number((((s.mrp - s.sp) / s.mrp) * 100).toFixed(2));
    medicine_prices.push({
      id: uuid(),
      pharmacy_id: retailId,
      medicine_id: medId,
      purchase_price: s.pp,
      mrp: s.mrp,
      selling_price: s.sp,
      discount_percent: Math.max(0, discount),
      patient_selling_price: null,
      effective_date: daysFromNow(-7),
      is_current: true,
      created_by: null,
      created_at: ts,
    });
    inventory_transactions.push({
      id: uuid(),
      pharmacy_id: retailId,
      medicine_id: medId,
      batch_id: batchId,
      transaction_type: 'stock_in',
      quantity_delta: s.qty,
      balance_after: s.qty,
      reason: 'Opening inventory entry',
      performed_by: null,
      actor_name: 'System Seed',
      created_at: ts,
    });
  }

  for (const s of hospitalMedSpecs) {
    const medId = uuid();
    const batchId = uuid();
    medicines.push({
      id: medId,
      pharmacy_id: hospitalId,
      category_id: s.cat,
      manufacturer_id: s.mfg,
      medicine_name: s.name,
      brand_name: s.brand,
      generic_name: s.generic,
      composition: s.comp,
      strength: s.strength,
      dosage_form: s.form,
      pack_size: s.pack,
      item_kind: s.kind,
      reorder_level: s.reorder,
      is_published: true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    });
    medicine_batches.push({
      id: batchId,
      pharmacy_id: hospitalId,
      medicine_id: medId,
      batch_number: s.batch,
      expiry_date: daysFromNow(s.expiry),
      quantity_available: s.qty,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    });
    const discount = Number((((s.mrp - s.sp) / s.mrp) * 100).toFixed(2));
    medicine_prices.push({
      id: uuid(),
      pharmacy_id: hospitalId,
      medicine_id: medId,
      purchase_price: s.pp,
      mrp: s.mrp,
      selling_price: s.sp,
      discount_percent: Math.max(0, discount),
      patient_selling_price: s.sp,
      effective_date: daysFromNow(-5),
      is_current: true,
      created_by: null,
      created_at: ts,
    });
    inventory_transactions.push({
      id: uuid(),
      pharmacy_id: hospitalId,
      medicine_id: medId,
      batch_id: batchId,
      transaction_type: 'stock_in',
      quantity_delta: s.qty,
      balance_after: s.qty,
      reason: 'Hospital formulary opening stock',
      performed_by: null,
      actor_name: 'System Seed',
      created_at: ts,
    });
  }

  const buildChecklist = (pharmacyId: string, isHospital: boolean): ComplianceChecklistItem[] => [
    {
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: 'Drug Licence (Form 20 / Form 21) & Premises Display',
      description: 'Maintain valid licences for general (Form 20) and Sch. C/C(1) (Form 21) drugs, and display framed originals prominently on premises open to the public. Verify Form 20-F if Sch. X applies.',
      requirement_kind: 'regulatory_reference',
      notification_version: 'Drugs & Cosmetics Rules, 1945 — Rule 61, 64, 65; Form 20/21',
      effective_date: null,
      status: 'needs_review',
      evidence_note: 'Sample placeholder present; replace with issued licence copy and confirm physical counter display.',
      updated_by: null,
      updated_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: '5-Year Licence Retention Fee Tracking',
      description: 'Under the retention-fee framework (abolishing periodic renewal), track the original issue date and pay the retention fee every 5 years (2%/month late fee up to 6 months; deemed cancelled thereafter).',
      requirement_kind: 'regulatory_reference',
      notification_version: 'Drugs & Cosmetics Rules, 1945 — Rule 63 (G.S.R. 1337(E))',
      effective_date: null,
      status: 'needs_review',
      evidence_note: 'Confirm original issue date and latest paid retention receipt on UP FSDA portal.',
      updated_by: null,
      updated_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: 'Registered Pharmacist Personal Supervision',
      description: 'Prescription dispensing and compounding must occur only by or under personal supervision of a registered pharmacist. Notify the licensing authority of staff changes. Keep personal phone/email private.',
      requirement_kind: 'regulatory_reference',
      notification_version: 'Rule 65(2)/(15) & Pharmacy Act, 1948 — Sec. 42',
      effective_date: null,
      status: 'needs_review',
      evidence_note: 'Confirm active State Pharmacy Council registration validity independently.',
      updated_by: null,
      updated_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: 'Prescription Registers, Cash Memos & Record Retention',
      description: 'Maintain serially numbered prescription registers/cash memos with drug, quantity, batch/expiry (where applicable for Sch. C/H/H1). Preserve general records for 2 years and Sch. H1 / memos for 3 years.',
      requirement_kind: 'regulatory_reference',
      notification_version: 'Drugs & Cosmetics Rules, 1945 — Rule 65(3), 65(4), 65(5), 65(7)',
      effective_date: null,
      status: 'pending',
      evidence_note: 'Not automated by this public transparency portal; maintain in billing/ERP registers and inspect locally.',
      updated_by: null,
      updated_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: 'Expired Stock Segregation ("Not for Sale")',
      description: 'Do not sell or stock date-expired drugs alongside trade inventory. Segregate expired stock pending withdrawal/disposal in packages clearly marked "Not for Sale".',
      requirement_kind: 'regulatory_reference',
      notification_version: 'Drugs & Cosmetics Rules, 1945 — Rule 65(17)',
      effective_date: null,
      status: 'needs_review',
      evidence_note: 'Use batch expiry dashboard for alerts; verify physical segregation at the premises.',
      updated_by: null,
      updated_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: 'Price List Display (Form V / Form VI)',
      description: 'Display current manufacturer price lists and supplementary lists conspicuously and make them easily accessible for consultation (including on electronic portals per NPPA direction).',
      requirement_kind: 'regulatory_reference',
      notification_version: 'DPCO, 2013 — Para 24(4) & Para 25(3)',
      effective_date: null,
      status: 'pending',
      evidence_note: 'Confirm Form V/VI manufacturer price lists and patient selling prices against current NPPA orders.',
      updated_by: null,
      updated_at: ts,
    },
    ...(isHospital
      ? [
          {
            id: uuid(),
            pharmacy_id: pharmacyId,
            title: 'Hospital Licensing vs. Schedule K Exemption Check',
            description: 'Schedule K Item 5-A exemption covers only Government / local-body hospitals and dispensaries. Private hospitals must verify required retail/institutional drug licences with UP FSDA.',
            requirement_kind: 'regulatory_reference' as const,
            notification_version: 'Drugs & Cosmetics Rules, 1945 — Rule 123 & Schedule K (Item 5-A)',
            effective_date: null,
            status: 'needs_review' as const,
            evidence_note: 'Verify ownership classification and licence scope with legal counsel / Drug Inspector.',
            updated_by: null,
            updated_at: ts,
          },
        ]
      : []),
    {
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: isHospital
        ? 'Reported UP FSDA Website, QR & PTR/PTC Disclosure (Verify Official PDF)'
        : 'Reported UP FSDA Website, QR & Weekly Stock Disclosure (Verify Official PDF)',
      description: isHospital
        ? 'Reported order requires a login-free public website showing licence details, pharmacist photo/registration, weekly stock updates, counter QR code, and hospital PTR/PTC disclosures. Verify signed circular text directly with UP FSDA.'
        : 'Reported order requires a login-free public website showing Form 20/21 licence details, pharmacist photo/registration, weekly stock updates, and a counter QR code. Verify signed circular text directly with UP FSDA.',
      requirement_kind: 'regulatory_reference',
      notification_version: 'Reported UP FSDA Ref. FSDA/2026-27/838 & FSDA/OC/2026-27/3208 (Verify)',
      effective_date: '2026-11-01',
      status: 'needs_review',
      evidence_note: isHospital
        ? 'Public PTR (purchase price) toggle defaults to OFF; confirm signed circular scope before enabling public disclosure.'
        : 'Obtain signed circular copy from fsdaup.gov.in / local Drug Inspector to verify applicability.',
      updated_by: null,
      updated_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: 'Public Contact Info & Bilingual Portal Usability',
      description: 'Complete street address, opening hours, phone, WhatsApp, and English/Hindi access so patients can confirm availability before visiting.',
      requirement_kind: 'optional_recommendation',
      notification_version: 'Optional Best Practice',
      effective_date: null,
      status: 'complete',
      evidence_note: 'Core profile and bilingual toggle enabled.',
      updated_by: null,
      updated_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: 'In-Store QR Standee Display',
      description: 'Download and print the unique QR poster for the billing counter so customers and inspectors can reach the public stock page without signing in.',
      requirement_kind: 'optional_recommendation',
      notification_version: 'Optional Best Practice (verify if locally mandated)',
      effective_date: null,
      status: 'complete',
      evidence_note: 'QR code ready for print; verify placement if required by local DI directive.',
      updated_by: null,
      updated_at: ts,
    },
  ];

  const baseAppUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');

  const qr_codes: QrCodeRecord[] = [
    {
      id: uuid(),
      pharmacy_id: retailId,
      token: crypto.randomBytes(10).toString('hex'),
      target_url: `${baseAppUrl}/?pharmacy=gomti-retail-pharmacy`,
      regenerated_at: ts,
      created_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: hospitalId,
      token: crypto.randomBytes(10).toString('hex'),
      target_url: `${baseAppUrl}/?pharmacy=awadh-hospital-pharmacy`,
      regenerated_at: ts,
      created_at: ts,
    },
  ];

  const weekly_stock_updates: WeeklyStockUpdate[] = [
    {
      id: uuid(),
      pharmacy_id: retailId,
      published_by: null,
      actor_name: 'Initial Seed Record',
      total_medicines: 8,
      available_count: 5,
      low_stock_count: 2,
      out_of_stock_count: 1,
      summary_note: 'Initial published availability snapshot (sample data — verify physically before use).',
      next_scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 6).toISOString(),
      published_at: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
    },
    {
      id: uuid(),
      pharmacy_id: hospitalId,
      published_by: null,
      actor_name: 'Initial Seed Record',
      total_medicines: 5,
      available_count: 4,
      low_stock_count: 1,
      out_of_stock_count: 0,
      summary_note: 'Hospital pharmacy initial availability & device price disclosure.',
      next_scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 5).toISOString(),
      published_at: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
    },
  ];

  const pharmacy_settings: PharmacySettings[] = [
    {
      pharmacy_id: retailId,
      website_title: 'Gomti Nagar Medical Store',
      hero_subtitle: 'Public medicine availability, indicative pricing transparency, and registered pharmacist details for Lucknow residents.',
      footer_text: 'Information published here is maintained by the pharmacy operator for public reference and is not an official government certification.',
      seo_title: 'Gomti Nagar Medical Store | Lucknow Pharmacy Transparency Portal',
      seo_description: 'Search live medicine stock availability, MRP & selling prices, and registered pharmacist details in Gomti Nagar, Lucknow.',
      privacy_policy:
        'This portal publishes pharmacy profile details, authorized pharmacist registration identifiers, and general medicine stock availability. Private supplier costs, customer prescriptions, and staff contact numbers are never exposed publicly.',
      terms_conditions:
        'Displayed availability is updated periodically and may change due to walk-in dispensing. Always confirm stock and valid prescription requirements at the counter. This platform does not claim government approval or automated legal certification.',
      show_batch_publicly: false,
      show_expiry_publicly: false,
      show_licence_docs_publicly: false,
      show_purchase_price_publicly: false,
      weekly_reminder_day: 'Monday',
      updated_at: ts,
    },
    {
      pharmacy_id: hospitalId,
      website_title: 'Awadh Care Hospital Pharmacy',
      hero_subtitle: 'Inpatient and outpatient formulary availability with structured MRP and patient selling price transparency for medicines and medical devices.',
      footer_text: 'Maintained by Awadh Multi-Specialty Hospital Pharmacy Unit. Subject to periodic audit and legal verification.',
      seo_title: 'Awadh Care Hospital Pharmacy | Prayagraj Price & Stock Transparency',
      seo_description: 'Hospital pharmacy medicine stock, medical device pricing disclosures, and pharmacist directory in Civil Lines, Prayagraj.',
      privacy_policy:
        'Internal procurement contracts and staff personal details remain restricted to authorized administrators. Public disclosures cover only approved availability and price transparency fields.',
      terms_conditions:
        'Hospital dispensing follows attending physician prescriptions and inpatient protocols. Prices shown reflect the latest published update and remain subject to official manufacturer MRP revision.',
      show_batch_publicly: false,
      show_expiry_publicly: false,
      show_licence_docs_publicly: false,
      show_purchase_price_publicly: false,
      weekly_reminder_day: 'Wednesday',
      updated_at: ts,
    },
  ];

  const notifications: NotificationRecord[] = [
    {
      id: uuid(),
      pharmacy_id: retailId,
      title: 'Sample Drug Licence Expiring Within 60 Days',
      message: 'Review UP-LKO-SAMPLE-20B-001 and replace with actual issued licence documents.',
      severity: 'warning',
      is_read: false,
      created_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: retailId,
      title: 'Stock Alert: 1 Out of Stock, 2 Low Stock',
      message: 'Telma 40 is out of stock. Moxikind-CV 625 and Atorva 10 are below reorder threshold.',
      severity: 'urgent',
      is_read: false,
      created_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: hospitalId,
      title: 'Batch Expiry Review Recommended',
      message: 'Emeset 4 batch EM25E04 is approaching expiry within 30 days.',
      severity: 'warning',
      is_read: false,
      created_at: ts,
    },
  ];

  const audit_logs: AuditLog[] = [
    {
      id: uuid(),
      pharmacy_id: retailId,
      user_id: null,
      actor_name: 'System Setup',
      actor_role: 'system',
      action: 'INITIALIZE_TENANT',
      entity_type: 'pharmacy',
      entity_id: retailId,
      details: 'Created sample retail pharmacy record. Claim an admin account to manage live data.',
      created_at: ts,
    },
    {
      id: uuid(),
      pharmacy_id: hospitalId,
      user_id: null,
      actor_name: 'System Setup',
      actor_role: 'system',
      action: 'INITIALIZE_TENANT',
      entity_type: 'pharmacy',
      entity_id: hospitalId,
      details: 'Created sample hospital pharmacy record with medical device pricing enabled.',
      created_at: ts,
    },
  ];

  return {
    users: [],
    pharmacies,
    pharmacy_licenses,
    pharmacists,
    medicine_categories,
    manufacturers,
    medicines,
    medicine_batches,
    inventory_transactions,
    medicine_prices,
    weekly_stock_updates,
    compliance_checklists: [...buildChecklist(retailId, false), ...buildChecklist(hospitalId, true)],
    qr_codes,
    notifications,
    audit_logs,
    pharmacy_settings,
  };
}

class PharmacyStore {
  private state: DatabaseState;

  constructor() {
    this.state = this.load();
  }

  private load(): DatabaseState {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.pharmacies) && Array.isArray(parsed.medicines)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to load database store; reinitializing sample data.', err);
    }
    const seeded = createInitialSeedState();
    this.persist(seeded);
    return seeded;
  }

  private persist(nextState: DatabaseState = this.state) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(nextState, null, 2), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  }

  public save() {
    this.persist(this.state);
  }

  public logAudit(entry: Omit<AuditLog, 'id' | 'created_at'>) {
    this.state.audit_logs.unshift({
      ...entry,
      id: uuid(),
      created_at: nowIso(),
    });
    if (this.state.audit_logs.length > 500) {
      this.state.audit_logs = this.state.audit_logs.slice(0, 500);
    }
  }

  public hasUsers(): boolean {
    return this.state.users.filter((u) => !u.deleted_at).length > 0;
  }

  public getUserById = (id: string): SafeUser | null => {
    const found = this.state.users.find((u) => u.id === id && !u.deleted_at);
    return found ? toSafeUser(found) : null;
  };

  public getUserAuthState = (id: string): { user: SafeUser; tokenVersion: number } | null => {
    const found = this.state.users.find((u) => u.id === id && !u.deleted_at);
    if (!found) return null;
    return { user: toSafeUser(found), tokenVersion: found.token_version ?? 0 };
  };

  public getUserTokenVersion(id: string): number {
    const found = this.state.users.find((u) => u.id === id && !u.deleted_at);
    return found?.token_version ?? 0;
  }

  public bumpTokenVersion(id: string): void {
    const found = this.state.users.find((u) => u.id === id && !u.deleted_at);
    if (found) {
      found.token_version = (found.token_version ?? 0) + 1;
    }
  }

  public createFirstAdmin(input: { fullName: string; email: string; password: string }): SafeUser {
    if (this.hasUsers()) {
      throw new Error('Admin account already initialized.');
    }
    const ts = nowIso();
    const user: StoredUser = {
      id: uuid(),
      pharmacy_id: null,
      role_id: 'super_admin',
      full_name: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      password_hash: hashPassword(input.password),
      is_active: true,
      last_login_at: ts,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    };
    this.state.users.push(user);
    this.logAudit({
      pharmacy_id: null,
      user_id: user.id,
      actor_name: user.full_name,
      actor_role: user.role_id,
      action: 'BOOTSTRAP_SUPER_ADMIN',
      entity_type: 'user',
      entity_id: user.id,
      details: 'Initial super admin account claimed.',
    });
    this.save();
    return toSafeUser(user);
  }

  public registerPharmacyOwner(input: {
    fullName: string;
    email: string;
    password: string;
    pharmacyName: string;
    pharmacyType: 'retail' | 'hospital';
    city: string;
    district: string;
    phone: string;
    baseUrl: string;
  }): { user: SafeUser; pharmacy: Pharmacy } {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (this.state.users.some((u) => u.email === normalizedEmail && !u.deleted_at)) {
      throw new Error('An account with this email already exists.');
    }
    const ts = nowIso();
    const pharmacyId = uuid();
    const slugBase = input.pharmacyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const slug = `${slugBase || 'pharmacy'}-${crypto.randomBytes(2).toString('hex')}`;

    const pharmacy: Pharmacy = {
      id: pharmacyId,
      slug,
      name: input.pharmacyName.trim(),
      business_name: input.pharmacyName.trim(),
      pharmacy_type: input.pharmacyType,
      logo_url: '',
      hero_image_url: input.pharmacyType === 'hospital' ? HOSPITAL_HERO : RETAIL_HERO,
      address_line: `${input.city.trim()}, ${input.district.trim()}`,
      city: input.city.trim(),
      district: input.district.trim(),
      state: 'Uttar Pradesh',
      pincode: '226001',
      latitude: null,
      longitude: null,
      phone: input.phone.trim(),
      whatsapp_number: input.phone.replace(/\D/g, ''),
      email: normalizedEmail,
      opening_hours: 'Mon–Sat: 9:00 AM – 9:00 PM',
      license_holder_name: input.fullName.trim(),
      about_text: 'New pharmacy tenant awaiting profile, drug licence, pharmacist, and medicine stock entries.',
      last_stock_published_at: null,
      next_scheduled_update_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    };

    const user: StoredUser = {
      id: uuid(),
      pharmacy_id: pharmacyId,
      role_id: 'pharmacy_owner',
      full_name: input.fullName.trim(),
      email: normalizedEmail,
      password_hash: hashPassword(input.password),
      is_active: true,
      last_login_at: ts,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    };

    this.state.pharmacies.push(pharmacy);
    this.state.users.push(user);
    this.state.pharmacy_settings.push({
      pharmacy_id: pharmacyId,
      website_title: pharmacy.name,
      hero_subtitle: 'Pharmacy availability and public compliance information portal.',
      footer_text: 'Self-maintained pharmacy transparency portal. Not an official government certification.',
      seo_title: `${pharmacy.name} | Pharmacy Information Portal`,
      seo_description: `Public medicine availability and pharmacist details for ${pharmacy.name}, ${pharmacy.city}.`,
      privacy_policy: 'Personal staff contacts and internal purchase costs remain private.',
      terms_conditions: 'Stock availability is informational and updated periodically.',
      show_batch_publicly: false,
      show_expiry_publicly: false,
      show_licence_docs_publicly: false,
      show_purchase_price_publicly: false,
      weekly_reminder_day: 'Monday',
      updated_at: ts,
    });
    this.state.qr_codes.push({
      id: uuid(),
      pharmacy_id: pharmacyId,
      token: crypto.randomBytes(10).toString('hex'),
      target_url: `${input.baseUrl.replace(/\/$/, '')}/?pharmacy=${slug}`,
      regenerated_at: ts,
      created_at: ts,
    });
    this.state.compliance_checklists.push(
      {
        id: uuid(),
        pharmacy_id: pharmacyId,
        title: 'Drug Licence (Form 20 / Form 21) & Premises Display',
        description: 'Record issued Form 20/21 licence details, track 5-year retention fees (Rule 63), and display framed originals on premises.',
        requirement_kind: 'regulatory_reference',
        notification_version: 'Drugs & Cosmetics Rules, 1945 — Rule 61, 63, 64, 65',
        effective_date: null,
        status: 'pending',
        evidence_note: 'Replace with actual issued licence copy and confirm physical display.',
        updated_by: user.id,
        updated_at: ts,
      },
      {
        id: uuid(),
        pharmacy_id: pharmacyId,
        title: 'Registered Pharmacist Personal Supervision',
        description: 'Ensure prescription dispensing is supervised by a registered pharmacist and keep personal contact details private.',
        requirement_kind: 'regulatory_reference',
        notification_version: 'Rule 65(2)/(15) & Pharmacy Act, 1948 — Sec. 42',
        effective_date: null,
        status: 'pending',
        evidence_note: 'Verify active State Pharmacy Council registration.',
        updated_by: user.id,
        updated_at: ts,
      },
      {
        id: uuid(),
        pharmacy_id: pharmacyId,
        title: 'Reported UP FSDA Website / QR / Stock Circular (Verify Official PDF)',
        description: 'Confirm signed circular text on fsdaup.gov.in regarding public website disclosures, weekly stock updates, QR display, and hospital PTR/PTC (if applicable).',
        requirement_kind: 'regulatory_reference',
        notification_version: 'Reported UP FSDA Ref. FSDA/2026-27/838 & FSDA/OC/2026-27/3208 (Verify)',
        effective_date: '2026-11-01',
        status: 'needs_review',
        evidence_note: 'Confirm applicability with local Drug Inspector / legal counsel.',
        updated_by: user.id,
        updated_at: ts,
      }
    );
    this.logAudit({
      pharmacy_id: pharmacyId,
      user_id: user.id,
      actor_name: user.full_name,
      actor_role: user.role_id,
      action: 'REGISTER_PHARMACY',
      entity_type: 'pharmacy',
      entity_id: pharmacyId,
      details: `Registered new ${pharmacy.pharmacy_type} pharmacy: ${pharmacy.name}.`,
    });
    this.save();
    return { user: toSafeUser(user), pharmacy };
  }

  public authenticate(email: string, password: string): SafeUser | null {
    const normalized = email.trim().toLowerCase();
    const user = this.state.users.find((u) => u.email === normalized && !u.deleted_at);
    if (!user || !user.is_active) return null;
    if (!verifyPassword(password, user.password_hash)) return null;
    user.last_login_at = nowIso();
    this.logAudit({
      pharmacy_id: user.pharmacy_id,
      user_id: user.id,
      actor_name: user.full_name,
      actor_role: user.role_id,
      action: 'USER_LOGIN',
      entity_type: 'user',
      entity_id: user.id,
      details: 'Successful sign-in.',
    });
    this.save();
    return toSafeUser(user);
  }

  public getPublicPharmacySummaries(): PublicPharmacySummary[] {
    return this.state.pharmacies
      .filter((p) => !p.deleted_at)
      .map((p) => {
        const lic = this.state.pharmacy_licenses.find(
          (l) => l.pharmacy_id === p.id && l.is_current && !l.deleted_at
        );
        const medCount = this.state.medicines.filter(
          (m) => m.pharmacy_id === p.id && m.is_published && !m.deleted_at
        ).length;
        return {
          id: p.id,
          slug: p.slug,
          name: p.name,
          pharmacy_type: p.pharmacy_type,
          city: p.city,
          district: p.district,
          license_number: lic?.license_number ?? 'Not declared',
          medicine_count: medCount,
          last_stock_published_at: p.last_stock_published_at,
        };
      });
  }

  public computeStockStatus(quantity: number, reorderLevel: number): StockStatus {
    if (quantity <= 0) return 'out_of_stock';
    if (quantity <= reorderLevel) return 'low_stock';
    return 'available';
  }

  public getEnrichedMedicinesAdmin(pharmacyId: string): EnrichedMedicineAdmin[] {
    const categories = new Map(
      this.state.medicine_categories
        .filter((c) => c.pharmacy_id === pharmacyId && !c.deleted_at)
        .map((c) => [c.id, c.name])
    );
    const manufacturers = new Map(
      this.state.manufacturers
        .filter((m) => m.pharmacy_id === pharmacyId && !m.deleted_at)
        .map((m) => [m.id, m.name])
    );

    return this.state.medicines
      .filter((m) => m.pharmacy_id === pharmacyId && !m.deleted_at)
      .map((m) => {
        const batches = this.state.medicine_batches
          .filter((b) => b.medicine_id === m.id && !b.deleted_at)
          .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
        const totalQty = batches.reduce((acc, b) => acc + Math.max(0, b.quantity_available), 0);
        const currentPrice =
          this.state.medicine_prices.find((pr) => pr.medicine_id === m.id && pr.is_current) ?? null;
        return {
          ...m,
          category_name: m.category_id ? categories.get(m.category_id) ?? 'Uncategorized' : 'Uncategorized',
          manufacturer_name: m.manufacturer_id ? manufacturers.get(m.manufacturer_id) ?? 'Not specified' : 'Not specified',
          total_quantity: totalQty,
          stock_status: this.computeStockStatus(totalQty, m.reorder_level),
          nearest_expiry: batches.find((b) => b.quantity_available > 0)?.expiry_date ?? batches[0]?.expiry_date ?? null,
          batch_count: batches.length,
          current_price: currentPrice,
        };
      })
      .sort((a, b) => a.medicine_name.localeCompare(b.medicine_name));
  }

  public getPublicMedicines(
    slug: string,
    query: {
      search?: string;
      brand?: string;
      generic?: string;
      manufacturer?: string;
      category?: string;
      availability?: string;
      page?: number;
      pageSize?: number;
    }
  ): { items: PublicMedicineRow[]; total: number; page: number; pageSize: number } | null {
    const pharmacy = this.state.pharmacies.find((p) => p.slug === slug && !p.deleted_at);
    if (!pharmacy) return null;
    const settings = this.getSettings(pharmacy.id);
    const enriched = this.getEnrichedMedicinesAdmin(pharmacy.id).filter((m) => m.is_published);

    let rows: PublicMedicineRow[] = enriched.map((m) => {
      const firstBatch = this.state.medicine_batches
        .filter((b) => b.medicine_id === m.id && !b.deleted_at)
        .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))[0];
      const row: PublicMedicineRow = {
        id: m.id,
        medicine_name: m.medicine_name,
        brand_name: m.brand_name,
        generic_name: m.generic_name,
        manufacturer_name: m.manufacturer_name,
        category_name: m.category_name,
        composition: m.composition,
        strength: m.strength,
        dosage_form: m.dosage_form,
        pack_size: m.pack_size,
        item_kind: m.item_kind,
        available_quantity: m.total_quantity,
        stock_status: m.stock_status,
        mrp: m.current_price?.mrp ?? null,
        selling_price: m.current_price?.selling_price ?? null,
        discount_percent: m.current_price?.discount_percent ?? null,
        last_price_updated_at: m.current_price?.effective_date ?? null,
        last_updated_at: m.updated_at,
      };
      if (settings.show_batch_publicly && firstBatch) row.batch_number = firstBatch.batch_number;
      if (settings.show_expiry_publicly && firstBatch) row.expiry_date = firstBatch.expiry_date;
      if (pharmacy.pharmacy_type === 'hospital') {
        row.patient_selling_price = m.current_price?.patient_selling_price ?? m.current_price?.selling_price ?? null;
        if (settings.show_purchase_price_publicly) {
          row.purchase_price = m.current_price?.purchase_price ?? null;
        }
      }
      return row;
    });

    const s = (query.search || '').trim().toLowerCase();
    if (s) {
      rows = rows.filter(
        (r) =>
          r.medicine_name.toLowerCase().includes(s) ||
          r.brand_name.toLowerCase().includes(s) ||
          r.generic_name.toLowerCase().includes(s) ||
          r.manufacturer_name.toLowerCase().includes(s) ||
          r.composition.toLowerCase().includes(s)
      );
    }
    if (query.brand) {
      const b = query.brand.toLowerCase();
      rows = rows.filter((r) => r.brand_name.toLowerCase().includes(b));
    }
    if (query.generic) {
      const g = query.generic.toLowerCase();
      rows = rows.filter((r) => r.generic_name.toLowerCase().includes(g));
    }
    if (query.manufacturer && query.manufacturer !== 'all') {
      rows = rows.filter((r) => r.manufacturer_name === query.manufacturer);
    }
    if (query.category && query.category !== 'all') {
      rows = rows.filter((r) => r.category_name === query.category);
    }
    if (query.availability && query.availability !== 'all') {
      rows = rows.filter((r) => r.stock_status === query.availability);
    }

    const pageSize = Math.min(50, Math.max(5, query.pageSize || 12));
    const page = Math.max(1, query.page || 1);
    const total = rows.length;
    const start = (page - 1) * pageSize;
    return { items: rows.slice(start, start + pageSize), total, page, pageSize };
  }

  public getPublicMedicineById(slug: string, id: string): PublicMedicineRow | null {
    const pharmacy = this.state.pharmacies.find((p) => p.slug === slug && !p.deleted_at);
    if (!pharmacy) return null;
    const settings = this.getSettings(pharmacy.id);
    const m = this.getEnrichedMedicinesAdmin(pharmacy.id).find((x) => x.id === id && x.is_published);
    if (!m) return null;
    const firstBatch = this.state.medicine_batches
      .filter((b) => b.medicine_id === m.id && !b.deleted_at)
      .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))[0];
    const row: PublicMedicineRow = {
      id: m.id,
      medicine_name: m.medicine_name,
      brand_name: m.brand_name,
      generic_name: m.generic_name,
      manufacturer_name: m.manufacturer_name,
      category_name: m.category_name,
      composition: m.composition,
      strength: m.strength,
      dosage_form: m.dosage_form,
      pack_size: m.pack_size,
      item_kind: m.item_kind,
      available_quantity: m.total_quantity,
      stock_status: m.stock_status,
      mrp: m.current_price?.mrp ?? null,
      selling_price: m.current_price?.selling_price ?? null,
      discount_percent: m.current_price?.discount_percent ?? null,
      last_price_updated_at: m.current_price?.effective_date ?? null,
      last_updated_at: m.updated_at,
    };
    if (settings.show_batch_publicly && firstBatch) row.batch_number = firstBatch.batch_number;
    if (settings.show_expiry_publicly && firstBatch) row.expiry_date = firstBatch.expiry_date;
    if (pharmacy.pharmacy_type === 'hospital') {
      row.patient_selling_price = m.current_price?.patient_selling_price ?? m.current_price?.selling_price ?? null;
      if (settings.show_purchase_price_publicly) {
        row.purchase_price = m.current_price?.purchase_price ?? null;
      }
    }
    return row;
  }

  public getPublicPharmacyDetail(slug: string): Omit<PublicPharmacyDetail, 'qr_data_url'> | null {
    const pharmacy = this.state.pharmacies.find((p) => p.slug === slug && !p.deleted_at);
    if (!pharmacy) return null;
    const settings = this.getSettings(pharmacy.id);
    const licenses = this.state.pharmacy_licenses
      .filter((l) => l.pharmacy_id === pharmacy.id && !l.deleted_at && l.is_current)
      .map((l) => ({
        id: l.id,
        pharmacy_id: l.pharmacy_id,
        license_number: l.license_number,
        license_type: l.license_type,
        license_holder: l.license_holder,
        issuing_authority: l.issuing_authority,
        issue_date: l.issue_date,
        expiry_date: l.expiry_date,
        document_url: settings.show_licence_docs_publicly && l.is_public_document ? l.document_url : '',
        document_name: settings.show_licence_docs_publicly && l.is_public_document ? l.document_name : '',
        is_public_document: settings.show_licence_docs_publicly && l.is_public_document,
        verification_status: l.verification_status,
        notes: '',
        is_current: l.is_current,
        created_at: l.created_at,
        updated_at: l.updated_at,
        deleted_at: null,
      }));

    const pharmacists = this.state.pharmacists
      .filter((ph) => ph.pharmacy_id === pharmacy.id && !ph.deleted_at && ph.is_public && ph.is_active)
      .map(({ private_phone: _p, private_email: _e, ...pub }) => ({ ...pub, deleted_at: null }));

    const enriched = this.getEnrichedMedicinesAdmin(pharmacy.id).filter((m) => m.is_published);
    const categories = Array.from(new Set(enriched.map((m) => m.category_name))).sort();
    const manufacturers = Array.from(new Set(enriched.map((m) => m.manufacturer_name))).sort();
    const qr = this.state.qr_codes.find((q) => q.pharmacy_id === pharmacy.id) ?? null;

    const { deleted_at: _deleted, ...publicPharmacy } = pharmacy;

    return {
      pharmacy: { ...publicPharmacy, deleted_at: null },
      settings,
      licenses,
      pharmacists,
      categories,
      manufacturers,
      qr,
      stock_summary: {
        total_published: enriched.length,
        available: enriched.filter((m) => m.stock_status === 'available').length,
        low_stock: enriched.filter((m) => m.stock_status === 'low_stock').length,
        out_of_stock: enriched.filter((m) => m.stock_status === 'out_of_stock').length,
      },
    };
  }

  public getSettings(pharmacyId: string): PharmacySettings {
    const found = this.state.pharmacy_settings.find((s) => s.pharmacy_id === pharmacyId);
    if (found) return found;
    const p = this.state.pharmacies.find((x) => x.id === pharmacyId);
    return {
      pharmacy_id: pharmacyId,
      website_title: p?.name ?? 'Pharmacy Portal',
      hero_subtitle: '',
      footer_text: '',
      seo_title: p?.name ?? 'Pharmacy Portal',
      seo_description: '',
      privacy_policy: '',
      terms_conditions: '',
      show_batch_publicly: false,
      show_expiry_publicly: false,
      show_licence_docs_publicly: false,
      show_purchase_price_publicly: false,
      weekly_reminder_day: 'Monday',
      updated_at: nowIso(),
    };
  }

  public getAdminOverview(pharmacyId: string, includePlatformLogs = false): AdminOverviewData {
    const enriched = this.getEnrichedMedicinesAdmin(pharmacyId);
    const available = enriched.filter((m) => m.stock_status === 'available').length;
    const lowStock = enriched.filter((m) => m.stock_status === 'low_stock').length;
    const outOfStock = enriched.filter((m) => m.stock_status === 'out_of_stock').length;
    const published = enriched.filter((m) => m.is_published).length;

    const activeMedIds = new Set(
      this.state.medicines
        .filter((m) => m.pharmacy_id === pharmacyId && !m.deleted_at)
        .map((m) => m.id)
    );
    const now = Date.now();
    const batches = this.state.medicine_batches.filter(
      (b) =>
        b.pharmacy_id === pharmacyId &&
        !b.deleted_at &&
        activeMedIds.has(b.medicine_id) &&
        b.quantity_available > 0
    );
    const expiringSoon = batches.filter((b) => {
      const diffDays = (new Date(b.expiry_date).getTime() - now) / (1000 * 60 * 60 * 24);
      return diffDays <= 60;
    }).length;

    const catMap = new Map<string, { name: string; available: number; low_stock: number; out_of_stock: number }>();
    for (const m of enriched) {
      const entry = catMap.get(m.category_name) ?? { name: m.category_name, available: 0, low_stock: 0, out_of_stock: 0 };
      entry[m.stock_status] += 1;
      catMap.set(m.category_name, entry);
    }

    const bucket30 = batches.filter((b) => (new Date(b.expiry_date).getTime() - now) / 86400000 <= 30).length;
    const bucket60 = batches.filter((b) => {
      const d = (new Date(b.expiry_date).getTime() - now) / 86400000;
      return d > 30 && d <= 60;
    }).length;
    const bucket180 = batches.filter((b) => {
      const d = (new Date(b.expiry_date).getTime() - now) / 86400000;
      return d > 60 && d <= 180;
    }).length;
    const bucketSafe = batches.filter((b) => (new Date(b.expiry_date).getTime() - now) / 86400000 > 180).length;

    const checklists = this.state.compliance_checklists.filter((c) => c.pharmacy_id === pharmacyId);
    const pharmacy = this.state.pharmacies.find((p) => p.id === pharmacyId);
    const latestWeekly =
      this.state.weekly_stock_updates
        .filter((w) => w.pharmacy_id === pharmacyId)
        .sort((a, b) => b.published_at.localeCompare(a.published_at))[0] ?? null;

    return {
      kpis: {
        total_medicines: enriched.length,
        available_medicines: available,
        low_stock_medicines: lowStock,
        out_of_stock_medicines: outOfStock,
        expiring_soon_batches: expiringSoon,
        total_published_medicines: published,
        last_stock_update: pharmacy?.last_stock_published_at ?? null,
        next_scheduled_update: pharmacy?.next_scheduled_update_at ?? null,
      },
      stock_distribution: [
        { name: 'Available', value: available, fill: '#0D6E52' },
        { name: 'Low Stock', value: lowStock, fill: '#D97706' },
        { name: 'Out of Stock', value: outOfStock, fill: '#DC2626' },
      ],
      category_breakdown: Array.from(catMap.values()),
      expiry_buckets: [
        { label: '≤ 30 days', batches: bucket30 },
        { label: '31–60 days', batches: bucket60 },
        { label: '61–180 days', batches: bucket180 },
        { label: '> 180 days', batches: bucketSafe },
      ],
      compliance_summary: {
        complete: checklists.filter((c) => c.status === 'complete').length,
        pending: checklists.filter((c) => c.status === 'pending').length,
        needs_review: checklists.filter((c) => c.status === 'needs_review').length,
        total: checklists.length,
      },
      recent_activity: this.state.audit_logs
        .filter((a) => a.pharmacy_id === pharmacyId || (includePlatformLogs && a.pharmacy_id === null))
        .slice(0, 10),
      unread_notifications: this.state.notifications.filter(
        (n) => n.pharmacy_id === pharmacyId && !n.is_read
      ).length,
      latest_weekly_update: latestWeekly,
    };
  }

  public getRawState(): DatabaseState {
    return this.state;
  }

  public toSafeUsers(users: StoredUser[]): SafeUser[] {
    return users.map(toSafeUser);
  }
}

export const db = new PharmacyStore();
export { hashPassword, uuid, nowIso };
