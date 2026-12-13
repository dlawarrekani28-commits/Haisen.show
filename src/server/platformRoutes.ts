import express from 'express';
import type { Request, Response } from 'express';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  orders,
  platformAuditLogs,
  platformUsers,
  products,
  runwayModels,
  shopAccounts,
  shopCategories,
  shops
} from '../db/schema.ts';
import {
  getConfiguredSuperAdminEmail,
  hashPassword,
  requireSuperAdmin,
  verifyFirebaseBearer,
  type AuthedRequest
} from './auth.ts';
import { ensureFlagshipSeeded } from './seedFlagship.ts';
import { CATEGORIES, LOOKS } from '../catalog.js';

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function parseIntId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function createPlatformRouter(): express.Router {
  const router = express.Router();

  // Check current Firebase caller Super Admin eligibility
  router.get('/status', async (req: Request, res: Response) => {
    try {
      await ensureFlagshipSeeded();
      const identity = await verifyFirebaseBearer(req);
      if (!identity) {
        res.json({ signedIn: false, isSuperAdmin: false, canBootstrap: false });
        return;
      }

      const configuredEmail = getConfiguredSuperAdminEmail();
      const allAdmins = await db
        .select({
          id: platformUsers.id,
          email: platformUsers.email,
          isActive: platformUsers.isActive
        })
        .from(platformUsers);

      const matching = allAdmins.find(
        (a) => a.email.toLowerCase() === identity.email && a.isActive
      );

      if (matching || (configuredEmail && identity.email === configuredEmail)) {
        res.json({
          signedIn: true,
          email: identity.email,
          isSuperAdmin: true,
          canBootstrap: false
        });
        return;
      }

      const activeAdminCount = allAdmins.filter((a) => a.isActive).length;
      const canBootstrap = activeAdminCount === 0 && !configuredEmail;

      res.json({
        signedIn: true,
        email: identity.email,
        isSuperAdmin: false,
        canBootstrap
      });
    } catch (err) {
      console.error('Platform status error:', err);
      res.status(500).json({ error: 'Failed to inspect platform admin status.' });
    }
  });

  // One-time atomic bootstrap for first Super Admin (locked once claimed)
  router.post('/bootstrap', async (req: Request, res: Response) => {
    try {
      await ensureFlagshipSeeded();
      const identity = await verifyFirebaseBearer(req);
      if (!identity) {
        res.status(401).json({ error: 'Google sign-in is required before claiming Super Admin access.' });
        return;
      }

      const configuredEmail = getConfiguredSuperAdminEmail();
      if (configuredEmail && identity.email !== configuredEmail) {
        res.status(403).json({ error: 'Only the configured platform owner email may claim Super Admin.' });
        return;
      }

      await db.transaction(async (tx) => {
        const existingAdmins = await tx
          .select({ id: platformUsers.id, email: platformUsers.email, isActive: platformUsers.isActive })
          .from(platformUsers);

        const activeAdmins = existingAdmins.filter((a) => a.isActive);
        if (activeAdmins.length > 0 && !activeAdmins.some((a) => a.email === identity.email)) {
          throw new Error('ALREADY_CLAIMED');
        }

        await tx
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
            set: { uid: identity.uid, isActive: true, lastLoginAt: new Date() }
          });

        await tx.insert(platformAuditLogs).values({
          actorRole: 'super_admin',
          actorId: identity.email,
          action: 'PLATFORM_ADMIN_BOOTSTRAP',
          detailsJson: JSON.stringify({ email: identity.email })
        });
      });

      res.json({ ok: true, email: identity.email });
    } catch (err) {
      if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
        res.status(403).json({ error: 'Platform Super Admin has already been claimed by another account.' });
        return;
      }
      console.error('Platform bootstrap error:', err);
      res.status(500).json({ error: 'Failed to initialize Super Admin access.' });
    }
  });

  // Strict Super Admin RBAC gate for all management operations
  router.use(requireSuperAdmin);

  router.get('/shops', async (_req: AuthedRequest, res: Response) => {
    try {
      await ensureFlagshipSeeded();
      const [shopRows, accountRows, prodRows, orderRows] = await Promise.all([
        db.select().from(shops).orderBy(asc(shops.id)),
        db
          .select({
            id: shopAccounts.id,
            shopId: shopAccounts.shopId,
            username: shopAccounts.username,
            displayName: shopAccounts.displayName,
            isActive: shopAccounts.isActive,
            lastLoginAt: shopAccounts.lastLoginAt
          })
          .from(shopAccounts),
        db
          .select({ id: products.id, shopId: products.shopId })
          .from(products),
        db
          .select({
            id: orders.id,
            shopId: orders.shopId,
            totalAmountCents: orders.totalAmountCents
          })
          .from(orders)
      ]);

      const accountsByShop = new Map<number, typeof accountRows>();
      for (const acc of accountRows) {
        const list = accountsByShop.get(acc.shopId) || [];
        list.push(acc);
        accountsByShop.set(acc.shopId, list);
      }

      const prodCountByShop = new Map<number, number>();
      for (const p of prodRows) {
        prodCountByShop.set(p.shopId, (prodCountByShop.get(p.shopId) || 0) + 1);
      }

      const orderStatsByShop = new Map<number, { count: number; revenueCents: number }>();
      for (const o of orderRows) {
        const st = orderStatsByShop.get(o.shopId) || { count: 0, revenueCents: 0 };
        st.count += 1;
        st.revenueCents += o.totalAmountCents;
        orderStatsByShop.set(o.shopId, st);
      }

      res.json({
        shops: shopRows.map((s) => {
          const ord = orderStatsByShop.get(s.id) || { count: 0, revenueCents: 0 };
          const factor = s.currency === 'IQD' ? 1 : 100;
          const decimals = s.currency === 'IQD' ? 0 : 2;
          return {
            id: s.id,
            slug: s.slug,
            name: s.name,
            arabicName: s.arabicName,
            status: s.status,
            currency: s.currency,
            location: s.location,
            whatsappNumber: s.whatsappNumber,
            orderEmail: s.orderEmail,
            isFlagship: s.isFlagship,
            productCount: prodCountByShop.get(s.id) || 0,
            orderCount: ord.count,
            totalRevenue: Number((ord.revenueCents / factor).toFixed(decimals)),
            owners: accountsByShop.get(s.id) || [],
            createdAt: s.createdAt.toISOString()
          };
        })
      });
    } catch (err) {
      console.error('Platform list shops error:', err);
      res.status(500).json({ error: 'Failed to load registered shops.' });
    }
  });

  router.post('/shops', async (req: AuthedRequest, res: Response) => {
    try {
      await ensureFlagshipSeeded();
      const body = (req.body || {}) as Record<string, unknown>;
      const name = typeof body['name'] === 'string' ? body['name'].trim().slice(0, 80) : '';
      const rawSlug = typeof body['slug'] === 'string' ? body['slug'] : name;
      const slug = slugify(rawSlug);
      const arabicName = typeof body['arabicName'] === 'string' ? body['arabicName'].trim().slice(0, 80) : '';
      const location = typeof body['location'] === 'string' ? body['location'].trim().slice(0, 240) : '';
      const whatsappNumber =
        typeof body['whatsappNumber'] === 'string' ? body['whatsappNumber'].replace(/\D/g, '').slice(0, 20) : '';
      const orderEmail = typeof body['orderEmail'] === 'string' ? body['orderEmail'].trim().slice(0, 140) : '';
      const status = body['status'] === 'pending' || body['status'] === 'suspended' ? body['status'] : 'active';

      const ownerUsername =
        typeof body['ownerUsername'] === 'string'
          ? body['ownerUsername'].toLowerCase().trim().replace(/[^a-z0-9._-]/g, '')
          : '';
      const ownerPassword = typeof body['ownerPassword'] === 'string' ? body['ownerPassword'] : '';
      const ownerDisplayName =
        typeof body['ownerDisplayName'] === 'string' ? body['ownerDisplayName'].trim().slice(0, 80) : name;

      if (!name || !slug || slug.length < 2) {
        res.status(400).json({ error: 'Valid shop name and URL slug are required.' });
        return;
      }
      if (!ownerUsername || ownerUsername.length < 3 || ownerPassword.length < 8) {
        res.status(400).json({
          error: 'Owner username (min 3 chars) and private password (min 8 chars) are required.'
        });
        return;
      }

      const created = await db.transaction(async (tx) => {
        const [shopRow] = await tx
          .insert(shops)
          .values({
            slug,
            name,
            arabicName,
            status,
            tagline: `Curated menswear & fashion by ${name}`,
            heroTitle: 'Try the Look.',
            heroSubtitle: `${name}${arabicName ? ` | ${arabicName}` : ''} — Explore runway looks, browse available stock, and order directly.`,
            location: location || 'Baghdad, Iraq',
            deliveryNote: 'Delivery across all governorates of Iraq.',
            phonesJson: JSON.stringify(whatsappNumber ? [whatsappNumber] : []),
            whatsappNumber,
            orderEmail,
            currency: 'IQD',
            isFlagship: false,
            createdByUid: req.superAdmin!.uid
          })
          .returning();

        const defaultCats = CATEGORIES.filter((c: { id: string }) => c.id !== 'all');
        await tx.insert(shopCategories).values(
          defaultCats.map((c: { id: string; label: string }, idx: number) => ({
            shopId: shopRow.id,
            slug: c.id,
            label: c.label,
            sortOrder: idx
          }))
        );

        // Seed 6 starter runway model frames so the store has 6+ runway slots ready for its own garment mapping
        await tx.insert(runwayModels).values(
          (LOOKS as Array<{ index: number; model640: string; model1080: string }>).map((lk, idx) => ({
            shopId: shopRow.id,
            modelIndex: idx,
            code: String(idx + 1).padStart(2, '0'),
            name: `${name} Look ${String(idx + 1).padStart(2, '0')}`,
            subtitle: `Model 0${idx + 1} · Studio Runway`,
            description: `Runway presentation 0${idx + 1} for ${name}.`,
            image640Url: lk.model640,
            image1080Url: lk.model1080,
            isActive: true
          }))
        );

        const [ownerRow] = await tx
          .insert(shopAccounts)
          .values({
            shopId: shopRow.id,
            username: ownerUsername,
            displayName: ownerDisplayName,
            email: orderEmail,
            passwordHash: hashPassword(ownerPassword),
            role: 'shop_owner',
            isActive: true,
            createdByUid: req.superAdmin!.uid
          })
          .returning({
            id: shopAccounts.id,
            username: shopAccounts.username,
            displayName: shopAccounts.displayName
          });

        await tx.insert(platformAuditLogs).values({
          actorRole: 'super_admin',
          actorId: req.superAdmin!.email,
          shopId: shopRow.id,
          action: 'CREATE_SHOP',
          detailsJson: JSON.stringify({ slug, name, ownerUsername, status })
        });

        return { shopRow, ownerRow };
      });

      res.status(201).json({ ok: true, shop: created.shopRow, owner: created.ownerRow });
    } catch (err) {
      console.error('Platform create shop error:', err);
      res.status(409).json({
        error: 'Could not create shop. Ensure the shop slug and owner username are unique.'
      });
    }
  });

  router.patch('/shops/:shopId', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = parseIntId(req.params['shopId']);
      if (!shopId) {
        res.status(400).json({ error: 'Invalid shop ID.' });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const updates: Partial<typeof shops.$inferInsert> = {
        updatedAt: new Date()
      };

      if (body['status'] === 'active' || body['status'] === 'suspended' || body['status'] === 'pending') {
        updates.status = body['status'];
      }
      if (typeof body['name'] === 'string' && body['name'].trim()) {
        updates.name = body['name'].trim().slice(0, 80);
      }
      if (typeof body['arabicName'] === 'string') {
        updates.arabicName = body['arabicName'].trim().slice(0, 80);
      }
      if (typeof body['location'] === 'string') {
        updates.location = body['location'].trim().slice(0, 240);
      }

      const [updated] = await db
        .update(shops)
        .set(updates)
        .where(eq(shops.id, shopId))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Shop not found.' });
        return;
      }

      await db.insert(platformAuditLogs).values({
        actorRole: 'super_admin',
        actorId: req.superAdmin!.email,
        shopId,
        action: 'UPDATE_SHOP',
        detailsJson: JSON.stringify({ status: updated.status, name: updated.name })
      });

      res.json({ ok: true, shop: updated });
    } catch (err) {
      console.error('Platform update shop error:', err);
      res.status(500).json({ error: 'Failed to update shop.' });
    }
  });

  // Create or reset Shop Owner username/password for any shop
  router.post('/shops/:shopId/owner', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = parseIntId(req.params['shopId']);
      if (!shopId) {
        res.status(400).json({ error: 'Invalid shop ID.' });
        return;
      }

      const [shopRow] = await db.select().from(shops).where(eq(shops.id, shopId)).limit(1);
      if (!shopRow) {
        res.status(404).json({ error: 'Shop not found.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const username =
        typeof body['username'] === 'string'
          ? body['username'].toLowerCase().trim().replace(/[^a-z0-9._-]/g, '')
          : '';
      const password = typeof body['password'] === 'string' ? body['password'] : '';
      const displayName =
        typeof body['displayName'] === 'string' ? body['displayName'].trim().slice(0, 80) : shopRow.name;

      if (!username || username.length < 3 || password.length < 8) {
        res.status(400).json({
          error: 'Valid username (min 3 chars) and password (min 8 chars) are required.'
        });
        return;
      }

      const existing = await db
        .select()
        .from(shopAccounts)
        .where(eq(shopAccounts.username, username))
        .limit(1);

      if (existing[0] && existing[0].shopId !== shopId) {
        res.status(409).json({ error: 'That username is already assigned to another shop.' });
        return;
      }

      let savedAccount;
      if (existing[0]) {
        const [updated] = await db
          .update(shopAccounts)
          .set({
            displayName,
            passwordHash: hashPassword(password),
            isActive: true,
            tokenVersion: existing[0].tokenVersion + 1,
            updatedAt: new Date()
          })
          .where(eq(shopAccounts.id, existing[0].id))
          .returning({
            id: shopAccounts.id,
            username: shopAccounts.username,
            displayName: shopAccounts.displayName,
            isActive: shopAccounts.isActive
          });
        savedAccount = updated;
      } else {
        const [inserted] = await db
          .insert(shopAccounts)
          .values({
            shopId,
            username,
            displayName,
            email: shopRow.orderEmail,
            passwordHash: hashPassword(password),
            role: 'shop_owner',
            isActive: true,
            createdByUid: req.superAdmin!.uid
          })
          .returning({
            id: shopAccounts.id,
            username: shopAccounts.username,
            displayName: shopAccounts.displayName,
            isActive: shopAccounts.isActive
          });
        savedAccount = inserted;
      }

      await db.insert(platformAuditLogs).values({
        actorRole: 'super_admin',
        actorId: req.superAdmin!.email,
        shopId,
        action: 'PROVISION_OWNER_ACCOUNT',
        detailsJson: JSON.stringify({ username })
      });

      res.json({ ok: true, owner: savedAccount });
    } catch (err) {
      console.error('Platform owner provision error:', err);
      res.status(500).json({ error: 'Failed to provision shop owner credentials.' });
    }
  });

  router.get('/audit', async (_req: AuthedRequest, res: Response) => {
    try {
      const logs = await db
        .select()
        .from(platformAuditLogs)
        .orderBy(desc(platformAuditLogs.createdAt))
        .limit(50);
      res.json({ logs });
    } catch (err) {
      console.error('Audit logs load error:', err);
      res.status(500).json({ error: 'Failed to load audit logs.' });
    }
  });

  return router;
}
