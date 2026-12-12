import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { platformUsers, shopAccounts, shops } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
function getSessionSecret(): string {
  const configured = process.env['SESSION_SECRET']?.trim();
  return configured || EPHEMERAL_SESSION_SECRET;
}

export const OWNER_COOKIE_NAME = 'haisen_owner_session';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface OwnerSessionPayload {
  sub: number;
  shopId: number;
  tv: number;
  role: 'shop_owner';
  exp: number;
}

export interface AuthenticatedOwner {
  accountId: number;
  shopId: number;
  shopSlug: string;
  shopName: string;
  username: string;
  displayName: string;
}

export interface AuthenticatedSuperAdmin {
  uid: string;
  email: string;
}

export interface AuthedRequest extends Request {
  owner?: AuthenticatedOwner;
  superAdmin?: AuthenticatedSuperAdmin;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signOwnerToken(payload: Omit<OwnerSessionPayload, 'exp'>): string {
  const full: OwnerSessionPayload = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS
  };
  const body = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyOwnerToken(token: string): OwnerSessionPayload | null {
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as OwnerSessionPayload;
    if (
      typeof parsed.sub !== 'number' ||
      typeof parsed.shopId !== 'number' ||
      typeof parsed.tv !== 'number' ||
      parsed.role !== 'shop_owner' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setOwnerSessionCookie(res: Response, token: string): void {
  res.cookie(OWNER_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: TOKEN_TTL_MS
  });
}

export function clearOwnerSessionCookie(res: Response): void {
  res.clearCookie(OWNER_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/'
  });
}

function parseCookieValue(cookieHeader: string | undefined, name: string): string {
  if (!cookieHeader) return '';
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return '';
}

function verifyCsrfIfCookieAuth(req: Request, usedCookie: boolean): boolean {
  if (!usedCookie) return true;
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  if (req.headers['x-requested-with'] === 'HaisenApp') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0]?.trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

export async function requireShopOwner(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  let token = '';
  let usedCookie = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice('Bearer '.length).trim();
  } else {
    token = parseCookieValue(req.headers.cookie, OWNER_COOKIE_NAME);
    usedCookie = Boolean(token);
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in to your shop account.' });
    return;
  }

  if (!verifyCsrfIfCookieAuth(req, usedCookie)) {
    res.status(403).json({ error: 'Cross-site request validation failed.' });
    return;
  }

  const payload = verifyOwnerToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired shop session. Please sign in again.' });
    return;
  }

  try {
    const rows = await db
      .select({
        accountId: shopAccounts.id,
        shopId: shopAccounts.shopId,
        username: shopAccounts.username,
        displayName: shopAccounts.displayName,
        isActive: shopAccounts.isActive,
        tokenVersion: shopAccounts.tokenVersion,
        shopSlug: shops.slug,
        shopName: shops.name,
        shopStatus: shops.status
      })
      .from(shopAccounts)
      .innerJoin(shops, eq(shopAccounts.shopId, shops.id))
      .where(eq(shopAccounts.id, payload.sub))
      .limit(1);

    const record = rows[0];
    if (!record || record.shopId !== payload.shopId || !record.isActive) {
      res.status(401).json({ error: 'Shop account is inactive or no longer exists.' });
      return;
    }

    if (record.tokenVersion !== payload.tv) {
      res.status(401).json({ error: 'Session invalidated after password update. Please sign in again.' });
      return;
    }

    if (record.shopStatus !== 'active') {
      res.status(403).json({
        code: 'SHOP_SUSPENDED',
        error: 'This shop is currently suspended or pending activation. Contact the platform administrator.'
      });
      return;
    }

    req.owner = {
      accountId: record.accountId,
      shopId: record.shopId,
      shopSlug: record.shopSlug,
      shopName: record.shopName,
      username: record.username,
      displayName: record.displayName
    };
    next();
  } catch (err) {
    console.error('Shop owner auth verification failed:', err);
    res.status(500).json({ error: 'Authentication check failed.' });
  }
}

export async function verifyFirebaseBearer(req: Request): Promise<AuthenticatedSuperAdmin | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email) return null;
    return {
      uid: decoded.uid,
      email: decoded.email.toLowerCase().trim()
    };
  } catch {
    return null;
  }
}

export function getConfiguredSuperAdminEmail(): string {
  return (process.env['SUPER_ADMIN_EMAIL'] || '').toLowerCase().trim();
}

export async function requireSuperAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const identity = await verifyFirebaseBearer(req);
  if (!identity) {
    res.status(401).json({ error: 'Platform Super Admin Google authentication is required.' });
    return;
  }

  try {
    const configuredEmail = getConfiguredSuperAdminEmail();
    if (configuredEmail && identity.email === configuredEmail) {
      await db
        .insert(platformUsers)
        .values({
          uid: identity.uid,
          email: identity.email,
          role: 'super_admin',
          isActive: true,
          lastLoginAt: new Date()
        })
        .onConflictDoUpdate({
          target: platformUsers.email,
          set: {
            uid: identity.uid,
            isActive: true,
            lastLoginAt: new Date()
          }
        });
      req.superAdmin = identity;
      next();
      return;
    }

    const existing = await db
      .select({
        id: platformUsers.id,
        uid: platformUsers.uid,
        email: platformUsers.email,
        role: platformUsers.role,
        isActive: platformUsers.isActive
      })
      .from(platformUsers)
      .where(eq(platformUsers.email, identity.email))
      .limit(1);

    const adminRow = existing[0];
    if (!adminRow || !adminRow.isActive || adminRow.role !== 'super_admin') {
      res.status(403).json({
        error: 'Access denied. Only an authorized Platform Super Admin may perform this action.'
      });
      return;
    }

    req.superAdmin = identity;
    next();
  } catch (err) {
    console.error('Super Admin auth check failed:', err);
    res.status(500).json({ error: 'Platform authentication check failed.' });
  }
}
