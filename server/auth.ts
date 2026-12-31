import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Role, RoleId, SafeUser } from '../src/types/models.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SECRET;
}

export const ROLES: Role[] = [
  {
    id: 'super_admin',
    name: 'Super Admin',
    description: 'Platform-wide administration across all pharmacies, roles, backups, and settings.',
    permissions: [
      'platform:manage',
      'pharmacy:read',
      'pharmacy:write',
      'license:manage',
      'pharmacist:manage',
      'medicine:manage',
      'inventory:manage',
      'price:manage',
      'weekly:publish',
      'compliance:manage',
      'reports:view',
      'settings:manage',
      'users:manage',
      'audit:view',
      'backup:export',
    ],
  },
  {
    id: 'pharmacy_owner',
    name: 'Pharmacy Owner',
    description: 'Full operational management for their assigned pharmacy tenant.',
    permissions: [
      'pharmacy:read',
      'pharmacy:write',
      'license:manage',
      'pharmacist:manage',
      'medicine:manage',
      'inventory:manage',
      'price:manage',
      'weekly:publish',
      'compliance:manage',
      'reports:view',
      'settings:manage',
      'users:manage',
      'audit:view',
      'backup:export',
    ],
  },
  {
    id: 'pharmacist',
    name: 'Registered Pharmacist',
    description: 'Pharmacist profile management, authorized stock review, weekly publishing, and compliance.',
    permissions: [
      'pharmacy:read',
      'pharmacist:manage',
      'inventory:manage',
      'weekly:publish',
      'compliance:manage',
      'reports:view',
    ],
  },
  {
    id: 'inventory_manager',
    name: 'Inventory Manager',
    description: 'Medicine catalog, batch stock-in/out adjustments, expiry review, and pricing updates.',
    permissions: [
      'pharmacy:read',
      'medicine:manage',
      'inventory:manage',
      'price:manage',
      'reports:view',
    ],
  },
  {
    id: 'staff',
    name: 'Restricted Staff',
    description: 'Read-only visibility into pharmacy stock and operational reports.',
    permissions: ['pharmacy:read', 'reports:view'],
  },
];

export function getPermissionsForRole(roleId: RoleId): string[] {
  return ROLES.find((r) => r.id === roleId)?.permissions ?? [];
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

interface TokenPayload {
  sub: string;
  role: RoleId;
  pharmacyId: string | null;
  jti: string;
  tv: number;
  exp: number;
}

// In-memory revocation list for signed-out tokens (pruned automatically)
const revokedJtis = new Map<string, number>();

function pruneRevokedTokens(now = Date.now()) {
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp <= now) revokedJtis.delete(jti);
  }
}

export function isStrongPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 120 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export function signSessionToken(
  user: {
    id: string;
    role_id: RoleId;
    pharmacy_id: string | null;
  },
  tokenVersion = 0
): string {
  const payload: TokenPayload = {
    sub: user.id,
    role: user.role_id,
    pharmacyId: user.pharmacy_id,
    jti: crypto.randomUUID(),
    tv: tokenVersion,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (
      !payload.sub ||
      !payload.role ||
      typeof payload.jti !== 'string' ||
      !payload.jti ||
      typeof payload.tv !== 'number' ||
      typeof payload.exp !== 'number'
    ) {
      return null;
    }
    const now = Date.now();
    if (payload.exp < now) return null;
    pruneRevokedTokens(now);
    if (revokedJtis.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string): boolean {
  const payload = verifySessionToken(token);
  if (!payload) return false;
  pruneRevokedTokens();
  revokedJtis.set(payload.jti, payload.exp);
  return true;
}

export interface AuthedRequest extends Request {
  authUser?: SafeUser;
  authToken?: string;
}

export function createAuthMiddleware(
  getUserAuthState: (id: string) => { user: SafeUser; tokenVersion: number } | null
) {
  return function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    const authState = getUserAuthState(payload.sub);
    if (!authState || !authState.user.is_active) {
      res.status(401).json({ error: 'Account is inactive or unavailable.' });
      return;
    }
    if (authState.tokenVersion !== payload.tv) {
      res.status(401).json({ error: 'Session invalidated after account changes. Please sign in again.' });
      return;
    }
    req.authUser = authState.user;
    req.authToken = token;
    next();
  };
}

export function requirePermission(permission: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.role_id === 'super_admin' || user.permissions.includes(permission)) {
      next();
      return;
    }
    res.status(403).json({ error: 'You do not have permission for this action.' });
  };
}

export function hasPermission(user: SafeUser, permission: string): boolean {
  return user.role_id === 'super_admin' || user.permissions.includes(permission);
}

export function assertTenantAccess(user: SafeUser, pharmacyId: string): boolean {
  if (user.role_id === 'super_admin') return true;
  return Boolean(user.pharmacy_id && user.pharmacy_id === pharmacyId);
}
