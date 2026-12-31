import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import QRCode from 'qrcode';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  assertTenantAccess,
  createAuthMiddleware,
  getPermissionsForRole,
  hasPermission,
  isStrongPassword,
  requirePermission,
  revokeSessionToken,
  ROLES,
  signSessionToken,
  type AuthedRequest,
} from './server/auth.ts';
import { db, hashPassword, nowIso, uuid } from './server/store.ts';
import type { RoleId } from './src/types/models.ts';

dotenv.config();

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    frameguard: false,
  })
);
app.use(express.json({ limit: '4mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 400,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many registration attempts. Please try again later.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);
app.use(['/api/auth', '/api/admin'], (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  next();
});

const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1)(:\d+)?$/i;
const VALID_HOST_RE = /^[a-zA-Z0-9.-]+(:\d+)?$/;

// Block unexpected cross-origin state mutations while keeping same-origin/iFrame requests smooth
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        const allowedHosts = host.split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
        const targetIsLocal = allowedHosts.some((h) => LOCAL_HOST_RE.test(h));
        const originIsLocal = LOCAL_HOST_RE.test(originHost);
        const isAllowedLocal =
          originIsLocal && (targetIsLocal || process.env.NODE_ENV !== 'production');
        if (!allowedHosts.includes(originHost.toLowerCase()) && !isAllowedLocal) {
          res.status(403).json({ error: 'Cross-origin request rejected.' });
          return;
        }
      } catch {
        res.status(400).json({ error: 'Invalid Origin header.' });
        return;
      }
    }
  }
  next();
});

const requireAuth = createAuthMiddleware(db.getUserAuthState);

function getBaseUrl(req: express.Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured !== 'MY_APP_URL') {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return configured.replace(/\/$/, '');
      }
    } catch {
      // fall through to validated request host
    }
  }
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim().toLowerCase();
  const proto = rawProto === 'https' ? 'https' : 'http';
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
  const host = VALID_HOST_RE.test(rawHost) ? rawHost : 'localhost:3000';
  return `${proto}://${host}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  const len = Math.max(bufA.length, bufB.length, 1);
  const padA = Buffer.alloc(len);
  const padB = Buffer.alloc(len);
  bufA.copy(padA);
  bufB.copy(padB);
  const match = crypto.timingSafeEqual(padA, padB);
  return match && bufA.length === bufB.length;
}

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(120)
  .refine(isStrongPassword, 'Password must include at least one letter and one number.');

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const isoDateSchema = z.string().refine(isValidIsoDate, 'Date must be a valid YYYY-MM-DD value.');

function stripControlChars(value: string): string {
  return value.replace(/[\x00-\x1F\x7F]/g, '').trim();
}

function sanitizeFilename(name: string): string {
  const base = name.replace(/[/\\]/g, '_').replace(/[\x00-\x1F\x7F"<>|:*?]/g, '').trim();
  return base.slice(0, 180);
}

function handleError(res: express.Response, err: unknown, fallback = 'Request could not be processed.') {
  if (err instanceof z.ZodError) {
    res.status(400).json({
      error: err.issues[0]?.message || 'Validation failed.',
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }
  if (err instanceof Error && err.message) {
    console.error('[API Error]', err.message);
  }
  res.status(500).json({ error: fallback });
}

function ensureTenant(req: AuthedRequest, res: express.Response): string | null {
  const pharmacyId = String(req.params.pharmacyId || req.query.pharmacyId || req.authUser?.pharmacy_id || '');
  if (!pharmacyId) {
    res.status(400).json({ error: 'Pharmacy ID is required.' });
    return null;
  }
  const user = req.authUser!;
  if (!assertTenantAccess(user, pharmacyId)) {
    res.status(403).json({ error: 'Access denied for this pharmacy record.' });
    return null;
  }
  const exists = db.getRawState().pharmacies.some((p) => p.id === pharmacyId && !p.deleted_at);
  if (!exists) {
    res.status(404).json({ error: 'Pharmacy not found.' });
    return null;
  }
  return pharmacyId;
}

function matchesMagicBytes(buf: Buffer, mime: string): boolean {
  if (mime === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mime === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mime === 'application/pdf') {
    return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  return false;
}

function isSafeRelativeOrHttpUrl(value: string): boolean {
  if (value.startsWith('/')) {
    // Reject protocol-relative URLs (//evil.example) and backslashes
    return !value.startsWith('//') && !value.includes('\\');
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function verifyDataUrl(value: string, allowedMimes: string[], maxDecodedBytes: number): boolean {
  const match = value.match(/^data:([a-z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return false;
  const mime = match[1].toLowerCase();
  const b64 = match[2];
  if (!allowedMimes.includes(mime)) return false;
  if (b64.length === 0 || b64.length % 4 !== 0) return false;
  const buf = Buffer.from(b64, 'base64');
  if (buf.length === 0 || buf.length > maxDecodedBytes) return false;
  return matchesMagicBytes(buf, mime);
}

function isSafeImageUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('data:')) {
    return verifyDataUrl(value, ['image/png', 'image/jpeg', 'image/webp'], 900_000);
  }
  return isSafeRelativeOrHttpUrl(value);
}

function isSafeDocumentUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('data:')) {
    return verifyDataUrl(value, ['application/pdf', 'image/png', 'image/jpeg'], 1_200_000);
  }
  return isSafeRelativeOrHttpUrl(value);
}

// ============================================================
// SEO: Sitemap & Robots
// ============================================================
app.get('/robots.txt', (req, res) => {
  const base = getBaseUrl(req).replace(/[\r\n]/g, '');
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/admin/\nSitemap: ${base}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (req, res) => {
  const base = getBaseUrl(req);
  const pharmacies = db.getPublicPharmacySummaries();
  const urls = [
    `<url><loc>${escapeXml(`${base}/`)}</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
    ...pharmacies.map(
      (p) =>
        `<url><loc>${escapeXml(`${base}/?pharmacy=${encodeURIComponent(p.slug)}`)}</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>`
    ),
  ];
  res
    .type('application/xml')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
    );
});

// ============================================================
// PUBLIC API (Strictly Redacted — No Private Costs / Contacts)
// ============================================================
app.get('/api/public/pharmacies', (_req, res) => {
  try {
    res.json({ pharmacies: db.getPublicPharmacySummaries() });
  } catch (err) {
    handleError(res, err, 'Unable to load pharmacy directory.');
  }
});

app.get('/api/public/pharmacies/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '');
    const detail = db.getPublicPharmacyDetail(slug);
    if (!detail) {
      res.status(404).json({ error: 'Pharmacy website not found.' });
      return;
    }
    const base = getBaseUrl(req);
    const rawTarget = detail.qr?.target_url || '';
    const isStale = !rawTarget || rawTarget.includes('MY_APP_URL') || rawTarget.includes('localhost:3000');
    const targetUrl = isStale
      ? `${base}/?pharmacy=${encodeURIComponent(slug)}${detail.qr?.token ? `&qr=${detail.qr.token}` : ''}`
      : rawTarget;
    const qrDataUrl = await QRCode.toDataURL(targetUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 360,
      color: { dark: '#0F2744', light: '#FFFFFF' },
    });
    res.json({
      ...detail,
      qr: detail.qr ? { ...detail.qr, target_url: targetUrl } : null,
      qr_data_url: qrDataUrl,
    });
  } catch (err) {
    handleError(res, err, 'Unable to load pharmacy information.');
  }
});

app.get('/api/public/pharmacies/:slug/medicines', (req, res) => {
  try {
    const slug = String(req.params.slug || '');
    const result = db.getPublicMedicines(slug, {
      search: String(req.query.search || ''),
      brand: String(req.query.brand || ''),
      generic: String(req.query.generic || ''),
      manufacturer: String(req.query.manufacturer || ''),
      category: String(req.query.category || ''),
      availability: String(req.query.availability || ''),
      page: Number(req.query.page || 1),
      pageSize: Number(req.query.pageSize || 12),
    });
    if (!result) {
      res.status(404).json({ error: 'Pharmacy not found.' });
      return;
    }
    res.json(result);
  } catch (err) {
    handleError(res, err, 'Unable to search medicine availability.');
  }
});

app.get('/api/public/pharmacies/:slug/medicines/:id', (req, res) => {
  try {
    const slug = String(req.params.slug || '');
    const id = String(req.params.id || '');
    const item = db.getPublicMedicineById(slug, id);
    if (!item) {
      res.status(404).json({ error: 'Medicine record not found.' });
      return;
    }
    res.json({ medicine: item });
  } catch (err) {
    handleError(res, err, 'Unable to load medicine details.');
  }
});

app.get('/api/public/pharmacies/:slug/qr', async (req, res) => {
  try {
    const slug = String(req.params.slug || '');
    const pharmacy = db.getRawState().pharmacies.find((p) => p.slug === slug && !p.deleted_at);
    if (!pharmacy) {
      res.status(404).json({ error: 'Pharmacy not found.' });
      return;
    }
    const qr = db.getRawState().qr_codes.find((q) => q.pharmacy_id === pharmacy.id);
    const base = getBaseUrl(req);
    const rawTarget = qr?.target_url || '';
    const isStale = !rawTarget || rawTarget.includes('MY_APP_URL') || rawTarget.includes('localhost:3000');
    const targetUrl = isStale
      ? `${base}/?pharmacy=${encodeURIComponent(slug)}${qr?.token ? `&qr=${qr.token}` : ''}`
      : rawTarget;
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      width: 480,
      margin: 2,
      color: { dark: '#0F2744', light: '#FFFFFF' },
    });
    res.json({ targetUrl, dataUrl, regeneratedAt: qr?.regenerated_at ?? nowIso() });
  } catch (err) {
    handleError(res, err, 'Unable to generate QR code.');
  }
});

// ============================================================
// AUTHENTICATION API
// ============================================================
app.get('/api/auth/status', (_req, res) => {
  const hasUsers = db.hasUsers();
  const rawCode = process.env.ADMIN_SETUP_CODE?.trim() || '';
  const setupCodeRequired = Boolean(rawCode && !rawCode.startsWith('MY_'));
  res.json({ hasUsers, setupRequired: !hasUsers, setupCodeRequired, roles: ROLES });
});

app.post('/api/auth/setup', (req, res) => {
  try {
    if (db.hasUsers()) {
      res.status(409).json({ error: 'Admin account is already initialized. Please sign in.' });
      return;
    }
    const schema = z.object({
      fullName: z.string().min(2).max(120),
      email: z.string().email().max(160),
      password: strongPasswordSchema,
      setupCode: z.string().optional(),
    });
    const parsed = schema.parse(req.body);
    const rawCode = process.env.ADMIN_SETUP_CODE?.trim() || '';
    const requiredCode = rawCode && !rawCode.startsWith('MY_') ? rawCode : '';
    if (requiredCode && !timingSafeStringEqual(parsed.setupCode || '', requiredCode)) {
      res.status(403).json({ error: 'Invalid setup code.' });
      return;
    }
    const user = db.createFirstAdmin(parsed);
    const token = signSessionToken(user, db.getUserTokenVersion(user.id));
    res.status(201).json({ token, user });
  } catch (err) {
    handleError(res, err, 'Unable to initialize admin account.');
  }
});

app.post('/api/auth/register', registerLimiter, (req, res) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2).max(120),
      email: z.string().email().max(160),
      password: strongPasswordSchema,
      pharmacyName: z.string().min(3).max(160),
      pharmacyType: z.enum(['retail', 'hospital']),
      city: z.string().min(2).max(100),
      district: z.string().min(2).max(100),
      phone: z.string().min(6).max(30),
    });
    const parsed = schema.parse(req.body);
    const { user, pharmacy } = db.registerPharmacyOwner({
      ...parsed,
      baseUrl: getBaseUrl(req),
    });
    const token = signSessionToken(user, db.getUserTokenVersion(user.id));
    res.status(201).json({ token, user, pharmacy });
  } catch (err) {
    if (err instanceof Error && err.message.includes('already exists')) {
      res.status(409).json({ error: err.message });
      return;
    }
    handleError(res, err, 'Unable to register pharmacy account.');
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email().max(160),
      password: z.string().min(1).max(120),
    });
    const parsed = schema.parse(req.body);
    const user = db.authenticate(parsed.email, parsed.password);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = signSessionToken(user, db.getUserTokenVersion(user.id));
    res.json({ token, user });
  } catch (err) {
    handleError(res, err, 'Unable to sign in.');
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const state = db.getRawState();
  const pharmacies = state.pharmacies.filter((p) => {
    if (p.deleted_at) return false;
    return user.role_id === 'super_admin' || p.id === user.pharmacy_id;
  });
  res.json({ user, pharmacies, roles: ROLES });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (req.authToken) {
    revokeSessionToken(req.authToken);
  }
  db.logAudit({
    pharmacy_id: user.pharmacy_id,
    user_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role_id,
    action: 'USER_LOGOUT',
    entity_type: 'user',
    entity_id: user.id,
    details: 'User signed out and session token was revoked.',
  });
  db.save();
  res.json({ ok: true });
});

// ============================================================
// PROTECTED ADMIN API
// ============================================================
app.get('/api/admin/pharmacies', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const pharmacies = db
    .getRawState()
    .pharmacies.filter((p) => !p.deleted_at && (user.role_id === 'super_admin' || p.id === user.pharmacy_id));
  res.json({ pharmacies });
});

app.post('/api/admin/pharmacies', requireAuth, requirePermission('platform:manage'), (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().min(3).max(160),
      business_name: z.string().min(3).max(200),
      pharmacy_type: z.enum(['retail', 'hospital']),
      address_line: z.string().min(3).max(240),
      city: z.string().min(2).max(100),
      district: z.string().min(2).max(100),
      pincode: z.string().min(5).max(10),
      phone: z.string().min(6).max(30),
      email: z.string().email().optional().or(z.literal('')),
      license_holder_name: z.string().min(2).max(140),
      opening_hours: z.string().min(2).max(120),
    });
    const parsed = schema.parse(req.body);
    const ts = nowIso();
    const id = uuid();
    const slugBase = parsed.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
    const slug = `${slugBase || 'pharmacy'}-${crypto.randomBytes(2).toString('hex')}`;
    const pharmacy = {
      id,
      slug,
      name: parsed.name,
      business_name: parsed.business_name,
      pharmacy_type: parsed.pharmacy_type,
      logo_url: '',
      hero_image_url:
        parsed.pharmacy_type === 'hospital'
          ? '/src/assets/images/hospital_pharmacy_1798652835582.jpg'
          : '/src/assets/images/pharmacy_hero_1798652836392.jpg',
      address_line: parsed.address_line,
      city: parsed.city,
      district: parsed.district,
      state: 'Uttar Pradesh',
      pincode: parsed.pincode,
      latitude: null,
      longitude: null,
      phone: parsed.phone,
      whatsapp_number: parsed.phone.replace(/\D/g, ''),
      email: parsed.email || '',
      opening_hours: parsed.opening_hours,
      license_holder_name: parsed.license_holder_name,
      about_text: '',
      last_stock_published_at: null,
      next_scheduled_update_at: new Date(Date.now() + 7 * 86400000).toISOString(),
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    };
    const state = db.getRawState();
    state.pharmacies.push(pharmacy);
    state.pharmacy_settings.push({
      pharmacy_id: id,
      website_title: parsed.name,
      hero_subtitle: '',
      footer_text: 'Self-maintained pharmacy transparency portal.',
      seo_title: parsed.name,
      seo_description: '',
      privacy_policy: '',
      terms_conditions: '',
      show_batch_publicly: false,
      show_expiry_publicly: false,
      show_licence_docs_publicly: false,
      show_purchase_price_publicly: false,
      weekly_reminder_day: 'Monday',
      updated_at: ts,
    });
    state.qr_codes.push({
      id: uuid(),
      pharmacy_id: id,
      token: crypto.randomBytes(10).toString('hex'),
      target_url: `${getBaseUrl(req)}/?pharmacy=${slug}`,
      regenerated_at: ts,
      created_at: ts,
    });
    db.logAudit({
      pharmacy_id: id,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'CREATE_PHARMACY',
      entity_type: 'pharmacy',
      entity_id: id,
      details: `Created pharmacy ${pharmacy.name} (${pharmacy.pharmacy_type}).`,
    });
    db.save();
    res.status(201).json({ pharmacy });
  } catch (err) {
    handleError(res, err, 'Unable to create pharmacy.');
  }
});

app.get('/api/admin/overview', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  res.json(db.getAdminOverview(pharmacyId, req.authUser!.role_id === 'super_admin'));
});

app.put('/api/admin/pharmacy/:pharmacyId', requireAuth, requirePermission('pharmacy:write'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const schema = z.object({
      name: z.string().min(2).max(160),
      business_name: z.string().min(2).max(200),
      pharmacy_type: z.enum(['retail', 'hospital']),
      logo_url: z.string().max(1_300_000).refine(isSafeImageUrl, 'Invalid logo URL or image file content. Only verified PNG, JPG, or WEBP images up to 900 KB are allowed.').optional(),
      address_line: z.string().min(3).max(240),
      city: z.string().min(2).max(100),
      district: z.string().min(2).max(100),
      pincode: z.string().min(5).max(10),
      latitude: z.number().nullable().optional(),
      longitude: z.number().nullable().optional(),
      phone: z.string().min(6).max(30),
      whatsapp_number: z.string().max(30).optional(),
      email: z.string().email().optional().or(z.literal('')),
      opening_hours: z.string().min(2).max(160),
      license_holder_name: z.string().min(2).max(160),
      about_text: z.string().max(1200).optional(),
    });
    const parsed = schema.parse(req.body);
    const pharmacy = db.getRawState().pharmacies.find((p) => p.id === pharmacyId)!;
    Object.assign(pharmacy, parsed, { updated_at: nowIso() });
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'UPDATE_PHARMACY',
      entity_type: 'pharmacy',
      entity_id: pharmacyId,
      details: `Updated pharmacy profile for ${pharmacy.name}.`,
    });
    db.save();
    res.json({ pharmacy });
  } catch (err) {
    handleError(res, err, 'Unable to update pharmacy profile.');
  }
});

// ---------------- Drug Licences ----------------
app.get('/api/admin/pharmacy/:pharmacyId/licenses', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const licenses = db.getRawState().pharmacy_licenses.filter((l) => l.pharmacy_id === pharmacyId && !l.deleted_at);
  res.json({ licenses });
});

app.post('/api/admin/pharmacy/:pharmacyId/licenses', requireAuth, requirePermission('license:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const schema = z.object({
      license_number: z.string().min(3).max(120),
      license_type: z.string().min(2).max(120),
      license_holder: z.string().min(2).max(160),
      issuing_authority: z.string().min(2).max(180),
      issue_date: isoDateSchema,
      expiry_date: isoDateSchema.nullable().optional(),
      document_name: z.string().max(180).transform(sanitizeFilename).optional(),
      document_url: z.string().max(1_700_000).refine(isSafeDocumentUrl, 'Invalid document format. Only verified PDF, PNG, or JPG files up to 1.2 MB are allowed.').optional(),
      is_public_document: z.boolean().optional(),
      verification_status: z.enum(['self_declared', 'pending_review', 'user_marked_verified']).optional(),
      notes: z.string().max(600).optional(),
    });
    const parsed = schema.parse(req.body);
    const ts = nowIso();
    const record = {
      id: uuid(),
      pharmacy_id: pharmacyId,
      license_number: parsed.license_number,
      license_type: parsed.license_type,
      license_holder: parsed.license_holder,
      issuing_authority: parsed.issuing_authority,
      issue_date: parsed.issue_date,
      expiry_date: parsed.expiry_date || null,
      document_name: parsed.document_name || '',
      document_url: parsed.document_url || '',
      is_public_document: Boolean(parsed.is_public_document),
      // Never auto-verify as government verified
      verification_status: parsed.verification_status ?? 'self_declared',
      notes: parsed.notes || '',
      is_current: true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    };
    db.getRawState().pharmacy_licenses.unshift(record);
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'CREATE_LICENSE',
      entity_type: 'pharmacy_license',
      entity_id: record.id,
      details: `Added drug licence ${record.license_number} (${record.verification_status}).`,
    });
    db.save();
    res.status(201).json({ license: record });
  } catch (err) {
    handleError(res, err, 'Unable to save drug licence.');
  }
});

app.put('/api/admin/pharmacy/:pharmacyId/licenses/:id', requireAuth, requirePermission('license:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const item = db
      .getRawState()
      .pharmacy_licenses.find((l) => l.id === req.params.id && l.pharmacy_id === pharmacyId && !l.deleted_at);
    if (!item) {
      res.status(404).json({ error: 'Licence record not found.' });
      return;
    }
    const schema = z.object({
      license_number: z.string().min(3).max(120).optional(),
      license_type: z.string().min(2).max(120).optional(),
      license_holder: z.string().min(2).max(160).optional(),
      issuing_authority: z.string().min(2).max(180).optional(),
      issue_date: isoDateSchema.optional(),
      expiry_date: isoDateSchema.nullable().optional(),
      document_name: z.string().max(180).transform(sanitizeFilename).optional(),
      document_url: z.string().max(1_700_000).refine(isSafeDocumentUrl, 'Invalid document format. Only verified PDF, PNG, or JPG files up to 1.2 MB are allowed.').optional(),
      is_public_document: z.boolean().optional(),
      verification_status: z.enum(['self_declared', 'pending_review', 'user_marked_verified']).optional(),
      notes: z.string().max(600).optional(),
      is_current: z.boolean().optional(),
    });
    Object.assign(item, schema.parse(req.body), { updated_at: nowIso() });
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'UPDATE_LICENSE',
      entity_type: 'pharmacy_license',
      entity_id: item.id,
      details: `Updated drug licence ${item.license_number}.`,
    });
    db.save();
    res.json({ license: item });
  } catch (err) {
    handleError(res, err, 'Unable to update drug licence.');
  }
});

app.delete('/api/admin/pharmacy/:pharmacyId/licenses/:id', requireAuth, requirePermission('license:manage'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const item = db
    .getRawState()
    .pharmacy_licenses.find((l) => l.id === req.params.id && l.pharmacy_id === pharmacyId && !l.deleted_at);
  if (!item) {
    res.status(404).json({ error: 'Licence not found.' });
    return;
  }
  item.deleted_at = nowIso();
  db.logAudit({
    pharmacy_id: pharmacyId,
    user_id: req.authUser!.id,
    actor_name: req.authUser!.full_name,
    actor_role: req.authUser!.role_id,
    action: 'DELETE_LICENSE',
    entity_type: 'pharmacy_license',
    entity_id: item.id,
    details: `Archived licence ${item.license_number}.`,
  });
  db.save();
  res.json({ ok: true });
});

// ---------------- Pharmacists ----------------
app.get('/api/admin/pharmacy/:pharmacyId/pharmacists', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const user = req.authUser!;
  const canViewPrivateContacts =
    hasPermission(user, 'pharmacist:manage') || hasPermission(user, 'pharmacy:write');
  const pharmacists = db
    .getRawState()
    .pharmacists.filter((p) => p.pharmacy_id === pharmacyId && !p.deleted_at)
    .map((p) =>
      canViewPrivateContacts ? p : { ...p, private_phone: '', private_email: '' }
    );
  res.json({ pharmacists });
});

app.post('/api/admin/pharmacy/:pharmacyId/pharmacists', requireAuth, requirePermission('pharmacist:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const schema = z.object({
      full_name: z.string().min(2).max(140),
      registration_number: z.string().min(2).max(100),
      registration_council: z.string().min(2).max(180),
      qualification: z.string().min(2).max(140),
      photo_url: z.string().max(1_300_000).refine(isSafeImageUrl, 'Invalid photo URL or image file content. Only verified PNG, JPG, or WEBP images up to 900 KB are allowed.').optional(),
      registration_valid_until: isoDateSchema.nullable().optional(),
      professional_details: z.string().max(600).optional(),
      private_phone: z.string().max(30).optional(),
      private_email: z.string().email().optional().or(z.literal('')),
      is_public: z.boolean().optional(),
      verification_status: z.enum(['self_declared', 'pending_review', 'user_marked_verified']).optional(),
    });
    const parsed = schema.parse(req.body);
    const ts = nowIso();
    const record = {
      id: uuid(),
      pharmacy_id: pharmacyId,
      full_name: parsed.full_name,
      registration_number: parsed.registration_number,
      registration_council: parsed.registration_council,
      qualification: parsed.qualification,
      photo_url: parsed.photo_url || '',
      registration_valid_until: parsed.registration_valid_until || null,
      professional_details: parsed.professional_details || '',
      private_phone: parsed.private_phone || '',
      private_email: parsed.private_email || '',
      is_public: parsed.is_public ?? true,
      verification_status: parsed.verification_status ?? 'self_declared',
      is_active: true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    };
    db.getRawState().pharmacists.unshift(record);
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'CREATE_PHARMACIST',
      entity_type: 'pharmacist',
      entity_id: record.id,
      details: `Added pharmacist ${record.full_name} (${record.registration_number}).`,
    });
    db.save();
    res.status(201).json({ pharmacist: record });
  } catch (err) {
    handleError(res, err, 'Unable to save pharmacist record.');
  }
});

app.put('/api/admin/pharmacy/:pharmacyId/pharmacists/:id', requireAuth, requirePermission('pharmacist:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const item = db
      .getRawState()
      .pharmacists.find((p) => p.id === req.params.id && p.pharmacy_id === pharmacyId && !p.deleted_at);
    if (!item) {
      res.status(404).json({ error: 'Pharmacist not found.' });
      return;
    }
    const schema = z.object({
      full_name: z.string().min(2).max(140).optional(),
      registration_number: z.string().min(2).max(100).optional(),
      registration_council: z.string().min(2).max(180).optional(),
      qualification: z.string().min(2).max(140).optional(),
      photo_url: z.string().max(1_300_000).refine(isSafeImageUrl, 'Invalid photo URL or image file content. Only verified PNG, JPG, or WEBP images up to 900 KB are allowed.').optional(),
      registration_valid_until: isoDateSchema.nullable().optional(),
      professional_details: z.string().max(600).optional(),
      private_phone: z.string().max(30).optional(),
      private_email: z.string().email().optional().or(z.literal('')),
      is_public: z.boolean().optional(),
      verification_status: z.enum(['self_declared', 'pending_review', 'user_marked_verified']).optional(),
      is_active: z.boolean().optional(),
    });
    Object.assign(item, schema.parse(req.body), { updated_at: nowIso() });
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'UPDATE_PHARMACIST',
      entity_type: 'pharmacist',
      entity_id: item.id,
      details: `Updated pharmacist ${item.full_name}.`,
    });
    db.save();
    res.json({ pharmacist: item });
  } catch (err) {
    handleError(res, err, 'Unable to update pharmacist.');
  }
});

app.delete('/api/admin/pharmacy/:pharmacyId/pharmacists/:id', requireAuth, requirePermission('pharmacist:manage'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const item = db
    .getRawState()
    .pharmacists.find((p) => p.id === req.params.id && p.pharmacy_id === pharmacyId && !p.deleted_at);
  if (!item) {
    res.status(404).json({ error: 'Pharmacist not found.' });
    return;
  }
  item.deleted_at = nowIso();
  db.logAudit({
    pharmacy_id: pharmacyId,
    user_id: req.authUser!.id,
    actor_name: req.authUser!.full_name,
    actor_role: req.authUser!.role_id,
    action: 'DELETE_PHARMACIST',
    entity_type: 'pharmacist',
    entity_id: item.id,
    details: `Removed pharmacist ${item.full_name}.`,
  });
  db.save();
  res.json({ ok: true });
});

// ---------------- Catalog (Categories & Manufacturers) ----------------
app.get('/api/admin/pharmacy/:pharmacyId/catalog', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const state = db.getRawState();
  res.json({
    categories: state.medicine_categories.filter((c) => c.pharmacy_id === pharmacyId && !c.deleted_at),
    manufacturers: state.manufacturers.filter((m) => m.pharmacy_id === pharmacyId && !m.deleted_at),
  });
});

app.post('/api/admin/pharmacy/:pharmacyId/categories', requireAuth, requirePermission('medicine:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const { name, description } = z.object({ name: z.string().min(2).max(100), description: z.string().max(300).optional() }).parse(req.body);
    const cat = { id: uuid(), pharmacy_id: pharmacyId, name, description: description || '', created_at: nowIso(), deleted_at: null };
    db.getRawState().medicine_categories.push(cat);
    db.save();
    res.status(201).json({ category: cat });
  } catch (err) {
    handleError(res, err, 'Unable to add category.');
  }
});

app.post('/api/admin/pharmacy/:pharmacyId/manufacturers', requireAuth, requirePermission('medicine:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const { name, contact_info } = z.object({ name: z.string().min(2).max(160), contact_info: z.string().max(300).optional() }).parse(req.body);
    const mfg = { id: uuid(), pharmacy_id: pharmacyId, name, contact_info: contact_info || '', created_at: nowIso(), deleted_at: null };
    db.getRawState().manufacturers.push(mfg);
    db.save();
    res.status(201).json({ manufacturer: mfg });
  } catch (err) {
    handleError(res, err, 'Unable to add manufacturer.');
  }
});

// ---------------- Medicine Master ----------------
app.get('/api/admin/pharmacy/:pharmacyId/medicines', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const canViewPurchasePrice = hasPermission(req.authUser!, 'price:manage');
  const medicines = db.getEnrichedMedicinesAdmin(pharmacyId).map((m) =>
    canViewPurchasePrice || !m.current_price
      ? m
      : {
          ...m,
          current_price: { ...m.current_price, purchase_price: null as unknown as number },
        }
  );
  res.json({ medicines });
});

app.post('/api/admin/pharmacy/:pharmacyId/medicines', requireAuth, requirePermission('medicine:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const schema = z.object({
      medicine_name: z.string().min(2).max(180),
      brand_name: z.string().min(1).max(140),
      generic_name: z.string().min(1).max(160),
      category_id: z.string().nullable().optional(),
      manufacturer_id: z.string().nullable().optional(),
      composition: z.string().max(300).optional(),
      strength: z.string().max(80).optional(),
      dosage_form: z.string().max(80).optional(),
      pack_size: z.string().max(80).optional(),
      item_kind: z.enum(['medicine', 'medical_device']).optional(),
      reorder_level: z.number().int().min(0).max(10000).optional(),
      is_published: z.boolean().optional(),
    });
    const parsed = schema.parse(req.body);
    const state = db.getRawState();
    if (
      parsed.category_id &&
      !state.medicine_categories.some(
        (c) => c.id === parsed.category_id && c.pharmacy_id === pharmacyId && !c.deleted_at
      )
    ) {
      res.status(400).json({ error: 'Selected category does not belong to this pharmacy.' });
      return;
    }
    if (
      parsed.manufacturer_id &&
      !state.manufacturers.some(
        (m) => m.id === parsed.manufacturer_id && m.pharmacy_id === pharmacyId && !m.deleted_at
      )
    ) {
      res.status(400).json({ error: 'Selected manufacturer does not belong to this pharmacy.' });
      return;
    }
    const ts = nowIso();
    const med = {
      id: uuid(),
      pharmacy_id: pharmacyId,
      category_id: parsed.category_id || null,
      manufacturer_id: parsed.manufacturer_id || null,
      medicine_name: parsed.medicine_name,
      brand_name: parsed.brand_name,
      generic_name: parsed.generic_name,
      composition: parsed.composition || '',
      strength: parsed.strength || '',
      dosage_form: parsed.dosage_form || 'Tablet',
      pack_size: parsed.pack_size || '',
      item_kind: parsed.item_kind ?? 'medicine',
      reorder_level: parsed.reorder_level ?? 15,
      is_published: parsed.is_published ?? true,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    };
    db.getRawState().medicines.unshift(med);
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'CREATE_MEDICINE',
      entity_type: 'medicine',
      entity_id: med.id,
      details: `Added medicine ${med.medicine_name} (${med.brand_name}).`,
    });
    db.save();
    res.status(201).json({ medicine: med });
  } catch (err) {
    handleError(res, err, 'Unable to add medicine.');
  }
});

app.put('/api/admin/pharmacy/:pharmacyId/medicines/:id', requireAuth, requirePermission('medicine:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const med = db.getRawState().medicines.find((m) => m.id === req.params.id && m.pharmacy_id === pharmacyId && !m.deleted_at);
    if (!med) {
      res.status(404).json({ error: 'Medicine not found.' });
      return;
    }
    const schema = z.object({
      medicine_name: z.string().min(2).max(180).optional(),
      brand_name: z.string().min(1).max(140).optional(),
      generic_name: z.string().min(1).max(160).optional(),
      category_id: z.string().nullable().optional(),
      manufacturer_id: z.string().nullable().optional(),
      composition: z.string().max(300).optional(),
      strength: z.string().max(80).optional(),
      dosage_form: z.string().max(80).optional(),
      pack_size: z.string().max(80).optional(),
      item_kind: z.enum(['medicine', 'medical_device']).optional(),
      reorder_level: z.number().int().min(0).max(10000).optional(),
      is_published: z.boolean().optional(),
    });
    const parsed = schema.parse(req.body);
    const state = db.getRawState();
    if (
      parsed.category_id &&
      !state.medicine_categories.some(
        (c) => c.id === parsed.category_id && c.pharmacy_id === pharmacyId && !c.deleted_at
      )
    ) {
      res.status(400).json({ error: 'Selected category does not belong to this pharmacy.' });
      return;
    }
    if (
      parsed.manufacturer_id &&
      !state.manufacturers.some(
        (m) => m.id === parsed.manufacturer_id && m.pharmacy_id === pharmacyId && !m.deleted_at
      )
    ) {
      res.status(400).json({ error: 'Selected manufacturer does not belong to this pharmacy.' });
      return;
    }
    Object.assign(med, parsed, { updated_at: nowIso() });
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'UPDATE_MEDICINE',
      entity_type: 'medicine',
      entity_id: med.id,
      details: `Updated medicine ${med.medicine_name}.`,
    });
    db.save();
    res.json({ medicine: med });
  } catch (err) {
    handleError(res, err, 'Unable to update medicine.');
  }
});

app.delete('/api/admin/pharmacy/:pharmacyId/medicines/:id', requireAuth, requirePermission('medicine:manage'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const med = db.getRawState().medicines.find((m) => m.id === req.params.id && m.pharmacy_id === pharmacyId && !m.deleted_at);
  if (!med) {
    res.status(404).json({ error: 'Medicine not found.' });
    return;
  }
  med.deleted_at = nowIso();
  db.logAudit({
    pharmacy_id: pharmacyId,
    user_id: req.authUser!.id,
    actor_name: req.authUser!.full_name,
    actor_role: req.authUser!.role_id,
    action: 'DELETE_MEDICINE',
    entity_type: 'medicine',
    entity_id: med.id,
    details: `Archived medicine ${med.medicine_name}.`,
  });
  db.save();
  res.json({ ok: true });
});

app.post('/api/admin/pharmacy/:pharmacyId/medicines/bulk-import', requireAuth, requirePermission('medicine:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const normalizeExpiryDate = (val: unknown): string | undefined => {
      if (val === null || val === undefined || val === '') return undefined;
      if (typeof val === 'number' && Number.isFinite(val)) {
        const utcDays = Math.floor(val - 25569);
        const d = new Date(utcDays * 86400 * 1000);
        if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
      }
      const s = stripControlChars(String(val));
      if (!s) return undefined;
      if (isValidIsoDate(s)) return s;
      const parsedDate = new Date(s);
      if (!Number.isNaN(parsedDate.getTime())) return parsedDate.toISOString().slice(0, 10);
      return undefined;
    };
    const optionalInt = (max: number) =>
      z.preprocess(
        (v) => (v === '' || v === null || v === undefined ? undefined : v),
        z.coerce.number().int().min(0).max(max).optional()
      );
    const optionalFloat = (max: number) =>
      z.preprocess(
        (v) => (v === '' || v === null || v === undefined ? undefined : v),
        z.coerce.number().min(0).max(max).optional()
      );
    const safeStr = (min: number, max: number) =>
      z.string().transform(stripControlChars).pipe(z.string().min(min).max(max));
    const rowSchema = z.object({
      medicine_name: safeStr(2, 180),
      brand_name: z.string().transform(stripControlChars).pipe(z.string().max(140)).optional(),
      generic_name: z.string().transform(stripControlChars).pipe(z.string().max(160)).optional(),
      category: z.string().transform(stripControlChars).pipe(z.string().max(100)).optional(),
      manufacturer: z.string().transform(stripControlChars).pipe(z.string().max(160)).optional(),
      composition: z.string().transform(stripControlChars).pipe(z.string().max(300)).optional(),
      strength: z.string().transform(stripControlChars).pipe(z.string().max(80)).optional(),
      dosage_form: z.string().transform(stripControlChars).pipe(z.string().max(80)).optional(),
      pack_size: z.string().transform(stripControlChars).pipe(z.string().max(80)).optional(),
      reorder_level: optionalInt(10000),
      quantity: optionalInt(100000),
      batch_number: z.union([z.string(), z.number()]).transform((v) => stripControlChars(String(v)).slice(0, 80)).optional(),
      expiry_date: z.union([z.string(), z.number(), z.null()]).transform(normalizeExpiryDate).optional(),
      mrp: optionalFloat(100000),
      selling_price: optionalFloat(100000),
      purchase_price: optionalFloat(100000),
    });
    const { rows } = z.object({ rows: z.array(rowSchema).min(1).max(300) }).parse(req.body);
    const state = db.getRawState();
    const ts = nowIso();
    const canManagePrice = hasPermission(req.authUser!, 'price:manage');
    let importedCount = 0;

    for (const r of rows) {
      let catId: string | null = null;
      if (r.category) {
        const existingCat = state.medicine_categories.find(
          (c) => c.pharmacy_id === pharmacyId && !c.deleted_at && c.name.toLowerCase() === r.category!.toLowerCase()
        );
        if (existingCat) catId = existingCat.id;
        else {
          catId = uuid();
          state.medicine_categories.push({ id: catId, pharmacy_id: pharmacyId, name: r.category, description: '', created_at: ts, deleted_at: null });
        }
      }
      let mfgId: string | null = null;
      if (r.manufacturer) {
        const existingMfg = state.manufacturers.find(
          (m) => m.pharmacy_id === pharmacyId && !m.deleted_at && m.name.toLowerCase() === r.manufacturer!.toLowerCase()
        );
        if (existingMfg) mfgId = existingMfg.id;
        else {
          mfgId = uuid();
          state.manufacturers.push({ id: mfgId, pharmacy_id: pharmacyId, name: r.manufacturer, contact_info: '', created_at: ts, deleted_at: null });
        }
      }
      const medId = uuid();
      state.medicines.unshift({
        id: medId,
        pharmacy_id: pharmacyId,
        category_id: catId,
        manufacturer_id: mfgId,
        medicine_name: r.medicine_name,
        brand_name: r.brand_name || r.medicine_name,
        generic_name: r.generic_name || r.medicine_name,
        composition: r.composition || '',
        strength: r.strength || '',
        dosage_form: r.dosage_form || 'Tablet',
        pack_size: r.pack_size || '',
        item_kind: 'medicine',
        reorder_level: r.reorder_level ?? 15,
        is_published: true,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      });
      if (typeof r.quantity === 'number') {
        const exp = r.expiry_date || new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10);
        state.medicine_batches.push({
          id: uuid(),
          pharmacy_id: pharmacyId,
          medicine_id: medId,
          batch_number: r.batch_number || `IMP-${importedCount + 1}`,
          expiry_date: exp,
          quantity_available: r.quantity,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        });
      }
      if (canManagePrice && typeof r.mrp === 'number' && r.mrp > 0) {
        const sp = typeof r.selling_price === 'number' && r.selling_price <= r.mrp ? r.selling_price : r.mrp;
        const discount = Number((((r.mrp - sp) / r.mrp) * 100).toFixed(2));
        state.medicine_prices.push({
          id: uuid(),
          pharmacy_id: pharmacyId,
          medicine_id: medId,
          purchase_price: r.purchase_price ?? 0,
          mrp: r.mrp,
          selling_price: sp,
          discount_percent: Math.max(0, discount),
          patient_selling_price: sp,
          effective_date: ts.slice(0, 10),
          is_current: true,
          created_by: req.authUser!.id,
          created_at: ts,
        });
      }
      importedCount += 1;
    }
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'BULK_IMPORT_MEDICINES',
      entity_type: 'medicine',
      entity_id: null,
      details: `Imported ${importedCount} medicine rows.`,
    });
    db.save();
    res.status(201).json({ importedCount });
  } catch (err) {
    handleError(res, err, 'Unable to bulk import medicines.');
  }
});

// ---------------- Batch Inventory & Stock Movements ----------------
app.get('/api/admin/pharmacy/:pharmacyId/batches', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const state = db.getRawState();
  const activeMeds = state.medicines.filter((m) => m.pharmacy_id === pharmacyId && !m.deleted_at);
  const medMap = new Map(activeMeds.map((m) => [m.id, m.medicine_name]));
  const batches = state.medicine_batches
    .filter((b) => b.pharmacy_id === pharmacyId && !b.deleted_at && medMap.has(b.medicine_id))
    .map((b) => ({ ...b, medicine_name: medMap.get(b.medicine_id) ?? 'Unknown' }))
    .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
  res.json({ batches });
});

app.post('/api/admin/pharmacy/:pharmacyId/batches/movement', requireAuth, requirePermission('inventory:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const schema = z.object({
      medicine_id: z.string().min(1),
      batch_id: z.string().optional().nullable(),
      batch_number: z.string().max(80).optional(),
      expiry_date: isoDateSchema.optional(),
      transaction_type: z.enum(['stock_in', 'stock_out', 'adjustment']),
      quantity: z.number().int().min(0).max(100000),
      reason: z.string().min(2).max(240),
    });
    const parsed = schema.parse(req.body);
    if (parsed.transaction_type !== 'adjustment' && parsed.quantity < 1) {
      res.status(400).json({ error: 'Quantity must be at least 1 for stock in or stock out.' });
      return;
    }
    const state = db.getRawState();
    const med = state.medicines.find((m) => m.id === parsed.medicine_id && m.pharmacy_id === pharmacyId && !m.deleted_at);
    if (!med) {
      res.status(404).json({ error: 'Medicine not found in this pharmacy.' });
      return;
    }
    const ts = nowIso();
    let batch = parsed.batch_id
      ? state.medicine_batches.find(
          (b) => b.id === parsed.batch_id && b.pharmacy_id === pharmacyId && b.medicine_id === med.id && !b.deleted_at
        )
      : undefined;
    if (parsed.batch_id && !batch) {
      res.status(404).json({ error: 'Selected batch does not belong to this medicine.' });
      return;
    }

    let delta = parsed.quantity;
    if (parsed.transaction_type === 'stock_in') {
      if (batch) {
        batch.quantity_available += parsed.quantity;
        batch.updated_at = ts;
      } else {
        if (!parsed.batch_number || !parsed.expiry_date) {
          res.status(400).json({ error: 'Batch number and expiry date are required for a new batch.' });
          return;
        }
        batch = {
          id: uuid(),
          pharmacy_id: pharmacyId,
          medicine_id: med.id,
          batch_number: parsed.batch_number.trim(),
          expiry_date: parsed.expiry_date,
          quantity_available: parsed.quantity,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        };
        state.medicine_batches.push(batch);
      }
    } else if (parsed.transaction_type === 'stock_out') {
      if (!batch) {
        res.status(400).json({ error: 'Select an existing batch for stock out.' });
        return;
      }
      if (batch.quantity_available < parsed.quantity) {
        res.status(400).json({ error: `Insufficient batch balance (${batch.quantity_available} available).` });
        return;
      }
      batch.quantity_available -= parsed.quantity;
      batch.updated_at = ts;
      delta = -parsed.quantity;
    } else {
      if (!batch) {
        res.status(400).json({ error: 'Select an existing batch for adjustment.' });
        return;
      }
      delta = parsed.quantity - batch.quantity_available;
      batch.quantity_available = parsed.quantity;
      batch.updated_at = ts;
    }

    med.updated_at = ts;
    const tx = {
      id: uuid(),
      pharmacy_id: pharmacyId,
      medicine_id: med.id,
      medicine_name: med.medicine_name,
      batch_id: batch.id,
      batch_number: batch.batch_number,
      transaction_type: parsed.transaction_type,
      quantity_delta: delta,
      balance_after: batch.quantity_available,
      reason: parsed.reason,
      performed_by: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      created_at: ts,
    };
    state.inventory_transactions.unshift(tx);
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: `INVENTORY_${parsed.transaction_type.toUpperCase()}`,
      entity_type: 'medicine_batch',
      entity_id: batch.id,
      details: `${med.medicine_name} (${batch.batch_number}): ${delta >= 0 ? '+' : ''}${delta} units — ${parsed.reason}`,
    });
    db.save();
    res.status(201).json({ batch, transaction: tx });
  } catch (err) {
    handleError(res, err, 'Unable to record stock movement.');
  }
});

app.get('/api/admin/pharmacy/:pharmacyId/transactions', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const transactions = db
    .getRawState()
    .inventory_transactions.filter((t) => t.pharmacy_id === pharmacyId)
    .slice(0, 150);
  res.json({ transactions });
});

// ---------------- Pricing ----------------
app.get('/api/admin/pharmacy/:pharmacyId/prices', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const canViewPurchasePrice = hasPermission(req.authUser!, 'price:manage');
  const state = db.getRawState();
  const activeMeds = state.medicines.filter((m) => m.pharmacy_id === pharmacyId && !m.deleted_at);
  const medMap = new Map(activeMeds.map((m) => [m.id, m.medicine_name]));
  const prices = state.medicine_prices
    .filter((p) => p.pharmacy_id === pharmacyId && medMap.has(p.medicine_id))
    .map((p) => ({
      ...p,
      purchase_price: canViewPurchasePrice ? p.purchase_price : null,
      medicine_name: medMap.get(p.medicine_id) ?? 'Unknown',
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  res.json({ prices });
});

app.post('/api/admin/pharmacy/:pharmacyId/prices', requireAuth, requirePermission('price:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const schema = z.object({
      medicine_id: z.string().min(1),
      purchase_price: z.number().min(0).max(500000),
      mrp: z.number().positive().max(500000),
      selling_price: z.number().positive().max(500000),
      patient_selling_price: z.number().min(0).max(500000).nullable().optional(),
      effective_date: isoDateSchema,
    });
    const parsed = schema.parse(req.body);
    if (parsed.selling_price > parsed.mrp) {
      res.status(400).json({ error: 'Selling price cannot exceed MRP.' });
      return;
    }
    if (parsed.patient_selling_price != null && parsed.patient_selling_price > parsed.mrp) {
      res.status(400).json({ error: 'Patient selling price cannot exceed MRP.' });
      return;
    }
    const state = db.getRawState();
    const med = state.medicines.find((m) => m.id === parsed.medicine_id && m.pharmacy_id === pharmacyId && !m.deleted_at);
    if (!med) {
      res.status(404).json({ error: 'Medicine not found.' });
      return;
    }
    state.medicine_prices
      .filter((p) => p.medicine_id === med.id && p.is_current)
      .forEach((p) => {
        p.is_current = false;
      });
    const discount = Number((((parsed.mrp - parsed.selling_price) / parsed.mrp) * 100).toFixed(2));
    const entry = {
      id: uuid(),
      pharmacy_id: pharmacyId,
      medicine_id: med.id,
      purchase_price: parsed.purchase_price,
      mrp: parsed.mrp,
      selling_price: parsed.selling_price,
      discount_percent: Math.max(0, discount),
      patient_selling_price: parsed.patient_selling_price ?? parsed.selling_price,
      effective_date: parsed.effective_date,
      is_current: true,
      created_by: req.authUser!.id,
      created_at: nowIso(),
    };
    state.medicine_prices.unshift(entry);
    med.updated_at = nowIso();
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'UPDATE_PRICE',
      entity_type: 'medicine_price',
      entity_id: entry.id,
      details: `Updated price for ${med.medicine_name}: MRP ₹${parsed.mrp}, Selling ₹${parsed.selling_price}.`,
    });
    db.save();
    res.status(201).json({ price: entry });
  } catch (err) {
    handleError(res, err, 'Unable to update price.');
  }
});

// ---------------- Weekly Stock Updates ----------------
app.get('/api/admin/pharmacy/:pharmacyId/weekly-updates', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const state = db.getRawState();
  const pharmacy = state.pharmacies.find((p) => p.id === pharmacyId)!;
  const updates = state.weekly_stock_updates
    .filter((w) => w.pharmacy_id === pharmacyId)
    .sort((a, b) => b.published_at.localeCompare(a.published_at));
  const canViewPurchasePrice = hasPermission(req.authUser!, 'price:manage');
  const preview = db.getEnrichedMedicinesAdmin(pharmacyId).filter((m) => m.is_published);
  const redactedPreview = preview.slice(0, 50).map((m) =>
    canViewPurchasePrice || !m.current_price
      ? m
      : {
          ...m,
          current_price: { ...m.current_price, purchase_price: null as unknown as number },
        }
  );
  res.json({
    updates,
    next_scheduled_update_at: pharmacy.next_scheduled_update_at,
    last_stock_published_at: pharmacy.last_stock_published_at,
    reminder_day: db.getSettings(pharmacyId).weekly_reminder_day,
    preview_summary: {
      total: preview.length,
      available: preview.filter((m) => m.stock_status === 'available').length,
      low_stock: preview.filter((m) => m.stock_status === 'low_stock').length,
      out_of_stock: preview.filter((m) => m.stock_status === 'out_of_stock').length,
      items: redactedPreview,
    },
  });
});

app.post('/api/admin/pharmacy/:pharmacyId/weekly-updates/publish', requireAuth, requirePermission('weekly:publish'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const { summary_note, next_scheduled_at } = z
      .object({
        summary_note: z.string().max(400).optional(),
        next_scheduled_at: z
          .string()
          .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid scheduled update date.')
          .optional(),
      })
      .parse(req.body);
    const state = db.getRawState();
    const pharmacy = state.pharmacies.find((p) => p.id === pharmacyId)!;
    const publishedItems = db.getEnrichedMedicinesAdmin(pharmacyId).filter((m) => m.is_published);
    const ts = nowIso();
    const nextDate = next_scheduled_at
      ? new Date(next_scheduled_at).toISOString()
      : new Date(Date.now() + 7 * 86400000).toISOString();

    const record = {
      id: uuid(),
      pharmacy_id: pharmacyId,
      published_by: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      total_medicines: publishedItems.length,
      available_count: publishedItems.filter((m) => m.stock_status === 'available').length,
      low_stock_count: publishedItems.filter((m) => m.stock_status === 'low_stock').length,
      out_of_stock_count: publishedItems.filter((m) => m.stock_status === 'out_of_stock').length,
      summary_note: summary_note || 'Weekly stock snapshot published for public transparency.',
      next_scheduled_at: nextDate,
      published_at: ts,
    };
    state.weekly_stock_updates.unshift(record);
    pharmacy.last_stock_published_at = ts;
    pharmacy.next_scheduled_update_at = nextDate;
    pharmacy.updated_at = ts;
    state.notifications.unshift({
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: 'Stock Snapshot Published',
      message: `${record.total_medicines} published items refreshed on the public website. Publication alone does not certify legal compliance.`,
      severity: 'info',
      is_read: false,
      created_at: ts,
    });
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'PUBLISH_WEEKLY_STOCK',
      entity_type: 'weekly_stock_update',
      entity_id: record.id,
      details: `Published weekly stock update (${record.total_medicines} medicines).`,
    });
    db.save();
    res.status(201).json({ update: record });
  } catch (err) {
    handleError(res, err, 'Unable to publish weekly stock update.');
  }
});

// ---------------- Compliance Checklist ----------------
app.get('/api/admin/pharmacy/:pharmacyId/compliance', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const items = db.getRawState().compliance_checklists.filter((c) => c.pharmacy_id === pharmacyId);
  res.json({ items });
});

app.post('/api/admin/pharmacy/:pharmacyId/compliance', requireAuth, requirePermission('compliance:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const schema = z.object({
      title: z.string().min(3).max(200),
      description: z.string().min(3).max(600),
      requirement_kind: z.enum(['regulatory_reference', 'optional_recommendation']),
      notification_version: z.string().min(1).max(80),
      effective_date: isoDateSchema.nullable().optional(),
      status: z.enum(['complete', 'pending', 'needs_review']),
      evidence_note: z.string().max(400).optional(),
    });
    const parsed = schema.parse(req.body);
    const item = {
      id: uuid(),
      pharmacy_id: pharmacyId,
      title: parsed.title,
      description: parsed.description,
      requirement_kind: parsed.requirement_kind,
      notification_version: parsed.notification_version,
      effective_date: parsed.effective_date || null,
      status: parsed.status,
      evidence_note: parsed.evidence_note || '',
      updated_by: req.authUser!.id,
      updated_at: nowIso(),
    };
    db.getRawState().compliance_checklists.push(item);
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'CREATE_COMPLIANCE_ITEM',
      entity_type: 'compliance_checklist',
      entity_id: item.id,
      details: `Added checklist item: ${item.title}.`,
    });
    db.save();
    res.status(201).json({ item });
  } catch (err) {
    handleError(res, err, 'Unable to add checklist item.');
  }
});

app.put('/api/admin/pharmacy/:pharmacyId/compliance/:id', requireAuth, requirePermission('compliance:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const item = db
      .getRawState()
      .compliance_checklists.find((c) => c.id === req.params.id && c.pharmacy_id === pharmacyId);
    if (!item) {
      res.status(404).json({ error: 'Checklist item not found.' });
      return;
    }
    const schema = z.object({
      title: z.string().min(3).max(200).optional(),
      description: z.string().min(3).max(600).optional(),
      requirement_kind: z.enum(['regulatory_reference', 'optional_recommendation']).optional(),
      notification_version: z.string().min(1).max(80).optional(),
      effective_date: isoDateSchema.nullable().optional(),
      status: z.enum(['complete', 'pending', 'needs_review']).optional(),
      evidence_note: z.string().max(400).optional(),
    });
    Object.assign(item, schema.parse(req.body), { updated_by: req.authUser!.id, updated_at: nowIso() });
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'UPDATE_COMPLIANCE_ITEM',
      entity_type: 'compliance_checklist',
      entity_id: item.id,
      details: `Updated status of "${item.title}" to ${item.status}.`,
    });
    db.save();
    res.json({ item });
  } catch (err) {
    handleError(res, err, 'Unable to update checklist item.');
  }
});

app.delete('/api/admin/pharmacy/:pharmacyId/compliance/:id', requireAuth, requirePermission('compliance:manage'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const state = db.getRawState();
  const idx = state.compliance_checklists.findIndex((c) => c.id === req.params.id && c.pharmacy_id === pharmacyId);
  if (idx === -1) {
    res.status(404).json({ error: 'Checklist item not found.' });
    return;
  }
  const [removed] = state.compliance_checklists.splice(idx, 1);
  db.logAudit({
    pharmacy_id: pharmacyId,
    user_id: req.authUser!.id,
    actor_name: req.authUser!.full_name,
    actor_role: req.authUser!.role_id,
    action: 'DELETE_COMPLIANCE_ITEM',
    entity_type: 'compliance_checklist',
    entity_id: removed.id,
    details: `Deleted checklist item: ${removed.title}.`,
  });
  db.save();
  res.json({ ok: true });
});

// ---------------- QR Management ----------------
app.get('/api/admin/pharmacy/:pharmacyId/qr', requireAuth, requirePermission('pharmacy:read'), async (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const state = db.getRawState();
    const pharmacy = state.pharmacies.find((p) => p.id === pharmacyId)!;
    let qr = state.qr_codes.find((q) => q.pharmacy_id === pharmacyId);
    const base = getBaseUrl(req);
    if (!qr) {
      const token = crypto.randomBytes(10).toString('hex');
      const targetUrl = `${base}/?pharmacy=${encodeURIComponent(pharmacy.slug)}&qr=${token}`;
      qr = { id: uuid(), pharmacy_id: pharmacyId, token, target_url: targetUrl, regenerated_at: nowIso(), created_at: nowIso() };
      state.qr_codes.push(qr);
      db.save();
    }
    const rawTarget = qr.target_url || '';
    const isStale = !rawTarget || rawTarget.includes('MY_APP_URL') || rawTarget.includes('localhost:3000');
    const resolvedUrl = isStale
      ? `${base}/?pharmacy=${encodeURIComponent(pharmacy.slug)}${qr.token ? `&qr=${qr.token}` : ''}`
      : rawTarget;
    const dataUrl = await QRCode.toDataURL(resolvedUrl, {
      width: 512,
      margin: 2,
      color: { dark: '#0F2744', light: '#FFFFFF' },
    });
    res.json({ qr: { ...qr, target_url: resolvedUrl }, dataUrl, slug: pharmacy.slug, pharmacyName: pharmacy.name });
  } catch (err) {
    handleError(res, err, 'Unable to load QR code.');
  }
});

app.post('/api/admin/pharmacy/:pharmacyId/qr/regenerate', requireAuth, requirePermission('settings:manage'), async (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const state = db.getRawState();
    const pharmacy = state.pharmacies.find((p) => p.id === pharmacyId)!;
    const token = crypto.randomBytes(10).toString('hex');
    const targetUrl = `${getBaseUrl(req)}/?pharmacy=${encodeURIComponent(pharmacy.slug)}&qr=${token}`;
    const ts = nowIso();
    let qr = state.qr_codes.find((q) => q.pharmacy_id === pharmacyId);
    if (qr) {
      qr.token = token;
      qr.target_url = targetUrl;
      qr.regenerated_at = ts;
    } else {
      qr = { id: uuid(), pharmacy_id: pharmacyId, token, target_url: targetUrl, regenerated_at: ts, created_at: ts };
      state.qr_codes.push(qr);
    }
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'REGENERATE_QR',
      entity_type: 'qr_code',
      entity_id: qr.id,
      details: `Regenerated QR code for ${pharmacy.name}.`,
    });
    db.save();
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      width: 512,
      margin: 2,
      color: { dark: '#0F2744', light: '#FFFFFF' },
    });
    res.json({ qr, dataUrl });
  } catch (err) {
    handleError(res, err, 'Unable to regenerate QR code.');
  }
});

// ---------------- Website Settings ----------------
app.get('/api/admin/pharmacy/:pharmacyId/settings', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  res.json({ settings: db.getSettings(pharmacyId) });
});

app.put('/api/admin/pharmacy/:pharmacyId/settings', requireAuth, requirePermission('settings:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const schema = z.object({
      website_title: z.string().min(2).max(160),
      hero_subtitle: z.string().max(400),
      footer_text: z.string().max(400),
      seo_title: z.string().max(180),
      seo_description: z.string().max(320),
      privacy_policy: z.string().max(2500),
      terms_conditions: z.string().max(2500),
      show_batch_publicly: z.boolean(),
      show_expiry_publicly: z.boolean(),
      show_licence_docs_publicly: z.boolean(),
      show_purchase_price_publicly: z.boolean(),
      weekly_reminder_day: z.enum(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']),
    });
    const parsed = schema.parse(req.body);
    const state = db.getRawState();
    let settings = state.pharmacy_settings.find((s) => s.pharmacy_id === pharmacyId);
    const prevDay = settings?.weekly_reminder_day;
    if (settings) {
      Object.assign(settings, parsed, { updated_at: nowIso() });
    } else {
      settings = { pharmacy_id: pharmacyId, ...parsed, updated_at: nowIso() };
      state.pharmacy_settings.push(settings);
    }
    const pharmacy = state.pharmacies.find((p) => p.id === pharmacyId);
    if (pharmacy && parsed.weekly_reminder_day && parsed.weekly_reminder_day !== prevDay) {
      const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const targetIdx = weekdays.indexOf(parsed.weekly_reminder_day);
      if (targetIdx !== -1) {
        const next = new Date();
        let diff = (targetIdx - next.getDay() + 7) % 7;
        if (diff === 0) diff = 7;
        next.setDate(next.getDate() + diff);
        next.setHours(9, 0, 0, 0);
        pharmacy.next_scheduled_update_at = next.toISOString();
        pharmacy.updated_at = nowIso();
      }
    }
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'UPDATE_SETTINGS',
      entity_type: 'pharmacy_settings',
      entity_id: pharmacyId,
      details: 'Updated website branding, SEO, and public visibility toggles.',
    });
    db.save();
    res.json({ settings });
  } catch (err) {
    handleError(res, err, 'Unable to save settings.');
  }
});

// ---------------- Users, Roles, Notifications & Audit ----------------
app.get('/api/admin/pharmacy/:pharmacyId/users', requireAuth, requirePermission('users:manage'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const isSuper = req.authUser!.role_id === 'super_admin';
  const users = db
    .getRawState()
    .users.filter((u) => !u.deleted_at && (u.pharmacy_id === pharmacyId || (isSuper && u.pharmacy_id === null)));
  res.json({ users: db.toSafeUsers(users), roles: ROLES });
});

app.post('/api/admin/pharmacy/:pharmacyId/users', requireAuth, requirePermission('users:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const schema = z.object({
      full_name: z.string().min(2).max(140),
      email: z.string().email().max(160),
      password: strongPasswordSchema,
      role_id: z.enum(['super_admin', 'pharmacy_owner', 'pharmacist', 'inventory_manager', 'staff']),
    });
    const parsed = schema.parse(req.body);
    if (parsed.role_id === 'super_admin' && req.authUser!.role_id !== 'super_admin') {
      res.status(403).json({ error: 'Only a Super Admin can create Super Admin accounts.' });
      return;
    }
    const state = db.getRawState();
    const normEmail = parsed.email.trim().toLowerCase();
    if (state.users.some((u) => u.email === normEmail && !u.deleted_at)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const ts = nowIso();
    const user = {
      id: uuid(),
      pharmacy_id: parsed.role_id === 'super_admin' ? null : pharmacyId,
      role_id: parsed.role_id as RoleId,
      full_name: parsed.full_name.trim(),
      email: normEmail,
      password_hash: hashPassword(parsed.password),
      is_active: true,
      last_login_at: null,
      token_version: 0,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    };
    state.users.push(user);
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'CREATE_USER',
      entity_type: 'user',
      entity_id: user.id,
      details: `Created ${user.role_id} account for ${user.email}.`,
    });
    db.save();
    res.status(201).json({
      user: {
        id: user.id,
        pharmacy_id: user.pharmacy_id,
        role_id: user.role_id,
        full_name: user.full_name,
        email: user.email,
        is_active: user.is_active,
        last_login_at: null,
        created_at: ts,
        permissions: getPermissionsForRole(user.role_id),
      },
    });
  } catch (err) {
    handleError(res, err, 'Unable to create user.');
  }
});

app.put('/api/admin/pharmacy/:pharmacyId/users/:id', requireAuth, requirePermission('users:manage'), (req: AuthedRequest, res) => {
  try {
    const pharmacyId = ensureTenant(req, res);
    if (!pharmacyId) return;
    const state = db.getRawState();
    const target = state.users.find((u) => u.id === req.params.id && !u.deleted_at);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    if (req.authUser!.role_id !== 'super_admin' && target.pharmacy_id !== pharmacyId) {
      res.status(403).json({ error: 'Cannot modify users from another pharmacy.' });
      return;
    }
    const schema = z.object({
      role_id: z.enum(['super_admin', 'pharmacy_owner', 'pharmacist', 'inventory_manager', 'staff']).optional(),
      is_active: z.boolean().optional(),
      full_name: z.string().min(2).max(140).optional(),
    });
    const parsed = schema.parse(req.body);
    if (target.id === req.authUser!.id && parsed.is_active === false) {
      res.status(400).json({ error: 'You cannot deactivate your own active account.' });
      return;
    }
    if (target.id === req.authUser!.id && parsed.role_id && parsed.role_id !== target.role_id) {
      res.status(400).json({ error: 'You cannot change your own role. Ask another authorized administrator.' });
      return;
    }
    if (req.authUser!.role_id !== 'super_admin' && (parsed.role_id === 'super_admin' || target.role_id === 'super_admin')) {
      res.status(403).json({ error: 'Only a Super Admin can assign or modify Super Admin accounts.' });
      return;
    }
    let invalidateSessions = false;
    if (parsed.full_name) target.full_name = parsed.full_name.trim();
    if (parsed.role_id && parsed.role_id !== target.role_id) {
      target.role_id = parsed.role_id as RoleId;
      target.pharmacy_id = parsed.role_id === 'super_admin' ? null : (target.pharmacy_id || pharmacyId);
      invalidateSessions = true;
    }
    if (typeof parsed.is_active === 'boolean' && parsed.is_active !== target.is_active) {
      target.is_active = parsed.is_active;
      invalidateSessions = true;
    }
    if (invalidateSessions) {
      db.bumpTokenVersion(target.id);
    }
    target.updated_at = nowIso();
    db.logAudit({
      pharmacy_id: pharmacyId,
      user_id: req.authUser!.id,
      actor_name: req.authUser!.full_name,
      actor_role: req.authUser!.role_id,
      action: 'UPDATE_USER',
      entity_type: 'user',
      entity_id: target.id,
      details: `Updated user ${target.email} (role: ${target.role_id}, active: ${target.is_active}).`,
    });
    db.save();
    res.json({ user: db.toSafeUsers([target])[0] });
  } catch (err) {
    handleError(res, err, 'Unable to update user.');
  }
});

app.get('/api/admin/pharmacy/:pharmacyId/audit-logs', requireAuth, requirePermission('audit:view'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const logs = db
    .getRawState()
    .audit_logs.filter((a) => a.pharmacy_id === pharmacyId || (req.authUser!.role_id === 'super_admin' && a.pharmacy_id === null))
    .slice(0, 150);
  res.json({ logs });
});

app.get('/api/admin/pharmacy/:pharmacyId/notifications', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const notifications = db.getRawState().notifications.filter((n) => n.pharmacy_id === pharmacyId);
  res.json({ notifications });
});

app.put('/api/admin/pharmacy/:pharmacyId/notifications/:id/read', requireAuth, requirePermission('pharmacy:read'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const n = db.getRawState().notifications.find((x) => x.id === req.params.id && x.pharmacy_id === pharmacyId);
  if (n) {
    n.is_read = true;
    db.save();
  }
  res.json({ ok: true });
});

// ---------------- Reports ----------------
app.get('/api/admin/pharmacy/:pharmacyId/reports/:type', requireAuth, requirePermission('reports:view'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const type = String(req.params.type);
  const state = db.getRawState();
  const enriched = db.getEnrichedMedicinesAdmin(pharmacyId);

  switch (type) {
    case 'stock':
      res.json({
        title: 'Medicine Stock Report',
        rows: enriched.map((m) => ({
          Medicine: m.medicine_name,
          Brand: m.brand_name,
          Generic: m.generic_name,
          Category: m.category_name,
          Manufacturer: m.manufacturer_name,
          Quantity: m.total_quantity,
          Status: m.stock_status.replace('_', ' '),
          Published: m.is_published ? 'Yes' : 'No',
          Updated: m.updated_at.slice(0, 10),
        })),
      });
      break;
    case 'weekly':
      res.json({
        title: 'Weekly Stock Update Report',
        rows: state.weekly_stock_updates
          .filter((w) => w.pharmacy_id === pharmacyId)
          .map((w) => ({
            PublishedAt: w.published_at.slice(0, 16).replace('T', ' '),
            PublishedBy: w.actor_name,
            Total: w.total_medicines,
            Available: w.available_count,
            LowStock: w.low_stock_count,
            OutOfStock: w.out_of_stock_count,
            Notes: w.summary_note,
          })),
      });
      break;
    case 'expiry': {
      const medMap = new Map(
        state.medicines
          .filter((m) => m.pharmacy_id === pharmacyId && !m.deleted_at)
          .map((m) => [m.id, m.medicine_name])
      );
      res.json({
        title: 'Batch Expiry Report',
        rows: state.medicine_batches
          .filter((b) => b.pharmacy_id === pharmacyId && !b.deleted_at && medMap.has(b.medicine_id))
          .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
          .map((b) => ({
            Medicine: medMap.get(b.medicine_id) ?? 'Unknown',
            BatchNumber: b.batch_number,
            ExpiryDate: b.expiry_date,
            Quantity: b.quantity_available,
            DaysRemaining: Math.ceil((new Date(b.expiry_date).getTime() - Date.now()) / 86400000),
          })),
      });
      break;
    }
    case 'price': {
      const canViewPurchasePrice = hasPermission(req.authUser!, 'price:manage');
      res.json({
        title: canViewPurchasePrice ? 'Medicine Price List Report (Internal)' : 'Medicine Price List Report',
        rows: enriched.map((m) => {
          const baseRow: Record<string, unknown> = {
            Medicine: m.medicine_name,
            Manufacturer: m.manufacturer_name,
            MRP: m.current_price?.mrp ?? 0,
            SellingPrice: m.current_price?.selling_price ?? 0,
            DiscountPct: m.current_price?.discount_percent ?? 0,
            EffectiveDate: m.current_price?.effective_date ?? '-',
          };
          if (canViewPurchasePrice) {
            return {
              Medicine: baseRow.Medicine,
              Manufacturer: baseRow.Manufacturer,
              PurchasePricePrivate: m.current_price?.purchase_price ?? 0,
              MRP: baseRow.MRP,
              SellingPrice: baseRow.SellingPrice,
              DiscountPct: baseRow.DiscountPct,
              EffectiveDate: baseRow.EffectiveDate,
            };
          }
          return baseRow;
        }),
      });
      break;
    }
    case 'pharmacist':
      res.json({
        title: 'Pharmacist Directory Report',
        rows: state.pharmacists
          .filter((p) => p.pharmacy_id === pharmacyId && !p.deleted_at)
          .map((p) => ({
            Name: p.full_name,
            RegistrationNo: p.registration_number,
            Council: p.registration_council,
            Qualification: p.qualification,
            ValidUntil: p.registration_valid_until || 'Not specified',
            PublicProfile: p.is_public ? 'Visible' : 'Private',
            VerificationStatus: p.verification_status,
          })),
      });
      break;
    case 'licence':
      res.json({
        title: 'Drug Licence Report',
        rows: state.pharmacy_licenses
          .filter((l) => l.pharmacy_id === pharmacyId && !l.deleted_at)
          .map((l) => ({
            LicenceNumber: l.license_number,
            Type: l.license_type,
            Holder: l.license_holder,
            Authority: l.issuing_authority,
            IssueDate: l.issue_date,
            ExpiryDate: l.expiry_date || 'N/A',
            Status: l.verification_status,
          })),
      });
      break;
    case 'compliance':
      res.json({
        title: 'Compliance Checklist Report',
        rows: state.compliance_checklists
          .filter((c) => c.pharmacy_id === pharmacyId)
          .map((c) => ({
            Item: c.title,
            Category: c.requirement_kind === 'regulatory_reference' ? 'Regulatory Ref' : 'Recommended',
            RuleVersion: c.notification_version,
            Status: c.status.replace('_', ' '),
            EvidenceNote: c.evidence_note,
          })),
      });
      break;
    case 'movement':
      res.json({
        title: 'Stock Movement Ledger',
        rows: state.inventory_transactions
          .filter((t) => t.pharmacy_id === pharmacyId)
          .map((t) => ({
            Timestamp: t.created_at.slice(0, 16).replace('T', ' '),
            Medicine: t.medicine_name || '',
            Batch: t.batch_number || '',
            Type: t.transaction_type,
            Delta: t.quantity_delta,
            BalanceAfter: t.balance_after,
            Actor: t.actor_name || '',
            Reason: t.reason,
          })),
      });
      break;
    default:
      res.status(400).json({ error: 'Unknown report type.' });
  }
});

// ---------------- Tenant Backup Export ----------------
app.get('/api/admin/pharmacy/:pharmacyId/backup', requireAuth, requirePermission('backup:export'), (req: AuthedRequest, res) => {
  const pharmacyId = ensureTenant(req, res);
  if (!pharmacyId) return;
  const s = db.getRawState();
  const payload = {
    exportedAt: nowIso(),
    pharmacy: s.pharmacies.find((p) => p.id === pharmacyId),
    settings: s.pharmacy_settings.find((x) => x.pharmacy_id === pharmacyId),
    licenses: s.pharmacy_licenses.filter((x) => x.pharmacy_id === pharmacyId),
    pharmacists: s.pharmacists.filter((x) => x.pharmacy_id === pharmacyId),
    categories: s.medicine_categories.filter((x) => x.pharmacy_id === pharmacyId),
    manufacturers: s.manufacturers.filter((x) => x.pharmacy_id === pharmacyId),
    medicines: s.medicines.filter((x) => x.pharmacy_id === pharmacyId),
    batches: s.medicine_batches.filter((x) => x.pharmacy_id === pharmacyId),
    transactions: s.inventory_transactions.filter((x) => x.pharmacy_id === pharmacyId),
    prices: s.medicine_prices.filter((x) => x.pharmacy_id === pharmacyId),
    weekly_updates: s.weekly_stock_updates.filter((x) => x.pharmacy_id === pharmacyId),
    compliance: s.compliance_checklists.filter((x) => x.pharmacy_id === pharmacyId),
  };
  db.logAudit({
    pharmacy_id: pharmacyId,
    user_id: req.authUser!.id,
    actor_name: req.authUser!.full_name,
    actor_role: req.authUser!.role_id,
    action: 'EXPORT_BACKUP',
    entity_type: 'backup',
    entity_id: pharmacyId,
    details: 'Exported pharmacy JSON backup snapshot.',
  });
  db.save();
  res.json(payload);
});

// ============================================================
// Serve Vite Dev Middleware or Production Dist
// ============================================================
const PORT = Number(process.env.PORT || 3000);

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AushadhiSetu server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
