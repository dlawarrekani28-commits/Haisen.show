import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Response } from 'express';
import { and, asc, desc, eq, gte, inArray, lte, ne } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  customers,
  expenses,
  garmentRenderAssets,
  inventoryMovements,
  orderItems,
  orders,
  productImages,
  products,
  productVariants,
  purchaseOrderItems,
  purchaseOrders,
  returnItems,
  returns,
  runwayModels,
  runwayPins,
  shopAccounts,
  shopCategories,
  shops,
  suppliers
} from '../db/schema.ts';
import {
  clearOwnerSessionCookie,
  hashPassword,
  requireShopOwner,
  setOwnerSessionCookie,
  signOwnerToken,
  verifyPassword,
  type AuthedRequest
} from './auth.ts';
import {
  deletePersistedMediaByUrls,
  persistShopMediaDataUrl,
  sanitizePublicAssetUrl,
  UPLOADS_ROOT
} from './mediaUpload.ts';
import { attachOwnerRetailRoutes, resolveDateRange } from './ownerRetailRoutes.ts';
import {
  ensureShopInitialized,
  recordInventoryMovement,
  transitionOrderLifecycle
} from './retailEngine.ts';
import { ensureFlagshipSeeded } from './seedFlagship.ts';
import { generateVirtualTryOnPreview, VirtualTryOnError } from './virtualTryOn.ts';

// Simple in-memory login throttle per IP + username
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkLoginThrottle(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 25) return false;
  entry.count += 1;
  return true;
}

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function parseIntId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function normalizeSearchText(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ك/g, 'ک')
    .replace(/[يىئ]/g, 'ی');
}

const CATEGORY_SEARCH_ALIASES: Record<string, string[]> = {
  jackets: ['jackets', 'السترات', 'سترات', 'جاكيت', 'چاکەت', 'چاکەتەکان'],
  tops: ['tops', 'القمصان والبلوزات', 'قمصان', 'بلوزات', 'تیشێرت و بلوز', 'تیشێرت'],
  pants: ['pants', 'البناطيل', 'بناطيل', 'بنطلون', 'پانتۆڵ', 'پانتۆڵەکان'],
  shoes: ['shoes', 'الأحذية', 'احذية', 'حذاء', 'پێڵاو', 'پێڵاوەکان'],
  accessories: ['accessories', 'الإكسسوارات', 'اكسسوارات', 'ئیکسسوارات'],
  more: ['more', 'المزيد', 'زیاتر']
};

async function getShopCurrencyMeta(shopId: number): Promise<{ currency: string; factor: number; decimals: number }> {
  const [row] = await db
    .select({ currency: shops.currency })
    .from(shops)
    .where(eq(shops.id, shopId))
    .limit(1);
  const currency = row?.currency || 'IQD';
  return currency === 'IQD'
    ? { currency, factor: 1, decimals: 0 }
    : { currency, factor: 100, decimals: 2 };
}

export function createOwnerRouter(): express.Router {
  const router = express.Router();

  // Shop Owner Login (Private username + password)
  router.post('/login', async (req, res: Response) => {
    try {
      await ensureFlagshipSeeded();
      const body = req.body as Record<string, unknown>;
      const username =
        typeof body?.['username'] === 'string' ? body['username'].toLowerCase().trim() : '';
      const password = typeof body?.['password'] === 'string' ? body['password'] : '';

      if (!username || !password || username.length > 64 || password.length > 128) {
        res.status(400).json({ error: 'Username and password are required.' });
        return;
      }

      const throttleKey = `${req.ip || 'ip'}:${username}`;
      if (!checkLoginThrottle(throttleKey)) {
        res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
        return;
      }

      const rows = await db
        .select({
          accountId: shopAccounts.id,
          shopId: shopAccounts.shopId,
          username: shopAccounts.username,
          displayName: shopAccounts.displayName,
          email: shopAccounts.email,
          passwordHash: shopAccounts.passwordHash,
          isActive: shopAccounts.isActive,
          tokenVersion: shopAccounts.tokenVersion,
          shopSlug: shops.slug,
          shopName: shops.name,
          shopArabicName: shops.arabicName,
          shopStatus: shops.status
        })
        .from(shopAccounts)
        .innerJoin(shops, eq(shopAccounts.shopId, shops.id))
        .where(eq(shopAccounts.username, username))
        .limit(1);

      const account = rows[0];
      if (!account || !verifyPassword(password, account.passwordHash)) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }

      if (!account.isActive) {
        res.status(403).json({ error: 'This owner login has been disabled.' });
        return;
      }

      if (account.shopStatus !== 'active') {
        res.status(403).json({
          code: 'SHOP_SUSPENDED',
          error: 'This shop is currently suspended or pending activation. Contact the platform administrator.'
        });
        return;
      }

      await db
        .update(shopAccounts)
        .set({ lastLoginAt: new Date() })
        .where(eq(shopAccounts.id, account.accountId));

      const token = signOwnerToken({
        sub: account.accountId,
        shopId: account.shopId,
        tv: account.tokenVersion,
        role: 'shop_owner'
      });

      setOwnerSessionCookie(res, token);

      res.json({
        ok: true,
        token,
        owner: {
          accountId: account.accountId,
          username: account.username,
          displayName: account.displayName,
          shopId: account.shopId,
          shopSlug: account.shopSlug,
          shopName: account.shopName,
          shopArabicName: account.shopArabicName
        }
      });
    } catch (err) {
      console.error('Owner login error:', err);
      res.status(500).json({ error: 'Sign-in failed. Please try again.' });
    }
  });

  router.post('/logout', (_req, res: Response) => {
    clearOwnerSessionCookie(res);
    res.json({ ok: true });
  });

  // Everything below strictly requires authenticated active Shop Owner
  router.use(requireShopOwner);
  attachOwnerRetailRoutes(router);

  router.get('/me', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const [shop] = await db.select().from(shops).where(eq(shops.id, shopId)).limit(1);
      if (!shop) {
        res.status(404).json({ error: 'Shop not found.' });
        return;
      }
      res.json({
        owner: req.owner,
        shop: {
          id: shop.id,
          slug: shop.slug,
          name: shop.name,
          arabicName: shop.arabicName,
          kurdishName: shop.kurdishName,
          status: shop.status,
          tagline: shop.tagline,
          taglineAr: shop.taglineAr,
          taglineKu: shop.taglineKu,
          heroTitle: shop.heroTitle,
          heroTitleAr: shop.heroTitleAr,
          heroTitleKu: shop.heroTitleKu,
          heroSubtitle: shop.heroSubtitle,
          heroSubtitleAr: shop.heroSubtitleAr,
          heroSubtitleKu: shop.heroSubtitleKu,
          location: shop.location,
          locationAr: shop.locationAr,
          locationKu: shop.locationKu,
          deliveryNote: shop.deliveryNote,
          deliveryNoteAr: shop.deliveryNoteAr,
          deliveryNoteKu: shop.deliveryNoteKu,
          phones: (() => {
            try {
              const p = JSON.parse(shop.phonesJson);
              return Array.isArray(p) ? p : [];
            } catch {
              return [];
            }
          })(),
          whatsappNumber: shop.whatsappNumber,
          orderEmail: shop.orderEmail,
          currency: shop.currency,
          costingMethod: shop.costingMethod,
          orderConfirmPolicy: shop.orderConfirmPolicy,
          usdRateIqd: shop.usdRateIqd
        }
      });
    } catch (err) {
      console.error('Owner profile load error:', err);
      res.status(500).json({ error: 'Failed to load shop profile.' });
    }
  });

  router.patch('/shop', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const body = (req.body || {}) as Record<string, unknown>;
      const updates: Partial<typeof shops.$inferInsert> = {
        updatedAt: new Date()
      };

      if (typeof body['name'] === 'string' && body['name'].trim().length >= 2) {
        updates.name = body['name'].trim().slice(0, 80);
      }
      if (typeof body['arabicName'] === 'string') {
        updates.arabicName = body['arabicName'].trim().slice(0, 80);
      }
      if (typeof body['kurdishName'] === 'string') {
        updates.kurdishName = body['kurdishName'].trim().slice(0, 80);
      }
      if (typeof body['tagline'] === 'string') {
        updates.tagline = body['tagline'].trim().slice(0, 260);
      }
      if (typeof body['taglineAr'] === 'string') {
        updates.taglineAr = body['taglineAr'].trim().slice(0, 320);
      }
      if (typeof body['taglineKu'] === 'string') {
        updates.taglineKu = body['taglineKu'].trim().slice(0, 320);
      }
      if (typeof body['heroTitle'] === 'string' && body['heroTitle'].trim()) {
        updates.heroTitle = body['heroTitle'].trim().slice(0, 80);
      }
      if (typeof body['heroTitleAr'] === 'string') {
        updates.heroTitleAr = body['heroTitleAr'].trim().slice(0, 80);
      }
      if (typeof body['heroTitleKu'] === 'string') {
        updates.heroTitleKu = body['heroTitleKu'].trim().slice(0, 80);
      }
      if (typeof body['heroSubtitle'] === 'string') {
        updates.heroSubtitle = body['heroSubtitle'].trim().slice(0, 320);
      }
      if (typeof body['heroSubtitleAr'] === 'string') {
        updates.heroSubtitleAr = body['heroSubtitleAr'].trim().slice(0, 420);
      }
      if (typeof body['heroSubtitleKu'] === 'string') {
        updates.heroSubtitleKu = body['heroSubtitleKu'].trim().slice(0, 420);
      }
      if (typeof body['location'] === 'string') {
        updates.location = body['location'].trim().slice(0, 240);
      }
      if (typeof body['locationAr'] === 'string') {
        updates.locationAr = body['locationAr'].trim().slice(0, 280);
      }
      if (typeof body['locationKu'] === 'string') {
        updates.locationKu = body['locationKu'].trim().slice(0, 280);
      }
      if (typeof body['deliveryNote'] === 'string') {
        updates.deliveryNote = body['deliveryNote'].trim().slice(0, 240);
      }
      if (typeof body['deliveryNoteAr'] === 'string') {
        updates.deliveryNoteAr = body['deliveryNoteAr'].trim().slice(0, 280);
      }
      if (typeof body['deliveryNoteKu'] === 'string') {
        updates.deliveryNoteKu = body['deliveryNoteKu'].trim().slice(0, 280);
      }
      if (typeof body['whatsappNumber'] === 'string') {
        updates.whatsappNumber = body['whatsappNumber'].replace(/\D/g, '').slice(0, 20);
      }
      if (typeof body['orderEmail'] === 'string') {
        const email = body['orderEmail'].trim().slice(0, 140);
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          res.status(400).json({ error: 'Invalid order notification email address.' });
          return;
        }
        updates.orderEmail = email;
      }
      if (Array.isArray(body['phones'])) {
        const cleanPhones = body['phones']
          .map((p) => (typeof p === 'string' ? p.trim().slice(0, 24) : ''))
          .filter(Boolean)
          .slice(0, 4);
        updates.phonesJson = JSON.stringify(cleanPhones);
      }
      if (body['costingMethod'] === 'weighted_average' || body['costingMethod'] === 'fifo') {
        updates.costingMethod = body['costingMethod'];
      }
      if (body['orderConfirmPolicy'] === 'confirm_reserve' || body['orderConfirmPolicy'] === 'manual_review') {
        updates.orderConfirmPolicy = body['orderConfirmPolicy'];
      }
      if (body['usdRateIqd'] !== undefined) {
        const r = Math.round(Number(body['usdRateIqd']));
        if (Number.isFinite(r) && r > 0) updates.usdRateIqd = r;
      }

      const [updated] = await db
        .update(shops)
        .set(updates)
        .where(eq(shops.id, shopId))
        .returning();

      res.json({ ok: true, shop: updated });
    } catch (err) {
      console.error('Shop profile update error:', err);
      res.status(500).json({ error: 'Failed to update store details.' });
    }
  });

  router.post('/password', async (req: AuthedRequest, res: Response) => {
    try {
      const accountId = req.owner!.accountId;
      const body = (req.body || {}) as Record<string, unknown>;
      const currentPassword = typeof body['currentPassword'] === 'string' ? body['currentPassword'] : '';
      const newPassword = typeof body['newPassword'] === 'string' ? body['newPassword'] : '';

      if (newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
        return;
      }

      const [account] = await db
        .select()
        .from(shopAccounts)
        .where(and(eq(shopAccounts.id, accountId), eq(shopAccounts.shopId, req.owner!.shopId)))
        .limit(1);

      if (!account || !verifyPassword(currentPassword, account.passwordHash)) {
        res.status(403).json({ error: 'Current password is incorrect.' });
        return;
      }

      const nextVersion = account.tokenVersion + 1;
      await db
        .update(shopAccounts)
        .set({
          passwordHash: hashPassword(newPassword),
          tokenVersion: nextVersion,
          updatedAt: new Date()
        })
        .where(and(eq(shopAccounts.id, accountId), eq(shopAccounts.shopId, req.owner!.shopId)));

      const newToken = signOwnerToken({
        sub: account.id,
        shopId: account.shopId,
        tv: nextVersion,
        role: 'shop_owner'
      });
      setOwnerSessionCookie(res, newToken);

      res.json({ ok: true, token: newToken });
    } catch (err) {
      console.error('Owner password update error:', err);
      res.status(500).json({ error: 'Failed to update password.' });
    }
  });

  // Overview KPIs (Strictly scoped to req.owner.shopId & real DB transactions)
  router.get('/overview', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const { preset, start, end } = resolveDateRange(req.query as Record<string, unknown>);
      const now = new Date();
      const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const startMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

      const [meta, prodRows, varRows, allOrders, poRows, expRows, movRows, custRows, supRows, retRows] =
        await Promise.all([
          getShopCurrencyMeta(shopId),
          db.select().from(products).where(eq(products.shopId, shopId)),
          db.select().from(productVariants).where(eq(productVariants.shopId, shopId)),
          db
            .select()
            .from(orders)
            .where(eq(orders.shopId, shopId))
            .orderBy(desc(orders.createdAt)),
          db
            .select()
            .from(purchaseOrders)
            .where(eq(purchaseOrders.shopId, shopId))
            .orderBy(desc(purchaseOrders.createdAt)),
          db
            .select()
            .from(expenses)
            .where(eq(expenses.shopId, shopId))
            .orderBy(desc(expenses.expenseDate), desc(expenses.id)),
          db
            .select()
            .from(inventoryMovements)
            .where(eq(inventoryMovements.shopId, shopId))
            .orderBy(desc(inventoryMovements.createdAt), desc(inventoryMovements.id))
            .limit(12),
          db.select({ id: customers.id }).from(customers).where(eq(customers.shopId, shopId)),
          db.select({ id: suppliers.id, name: suppliers.name }).from(suppliers).where(eq(suppliers.shopId, shopId)),
          db.select().from(returns).where(eq(returns.shopId, shopId))
        ]);

      const activeProds = prodRows.filter((p) => !p.isArchived);
      const activeProdMap = new Map(activeProds.map((p) => [p.id, p]));
      const prodMapAll = new Map(prodRows.map((p) => [p.id, p]));
      const supMap = new Map(supRows.map((s) => [s.id, s.name]));

      const nonCancelledOrders = allOrders.filter((o) => o.status !== 'cancelled');
      const periodOrders = nonCancelledOrders.filter((o) => o.createdAt >= start && o.createdAt <= end);
      const todayOrders = nonCancelledOrders.filter((o) => o.createdAt >= startToday);
      const monthOrders = nonCancelledOrders.filter((o) => o.createdAt >= startMonth);

      const totalSalesTodayCents = todayOrders.reduce((s, o) => s + o.totalAmountCents, 0);
      const totalSalesMonthCents = monthOrders.reduce((s, o) => s + o.totalAmountCents, 0);
      const periodSalesCents = periodOrders.reduce((s, o) => s + o.totalAmountCents, 0);

      const periodReturnsCents = retRows
        .filter((r) => r.returnType === 'customer_return' && r.createdAt >= start && r.createdAt <= end)
        .reduce((s, r) => s + r.refundAmount, 0);
      const periodCogsCents = periodOrders.reduce((s, o) => s + (o.totalCostCents || 0), 0);

      const activePos = poRows.filter((po) => po.status !== 'cancelled' && po.status !== 'draft');
      const periodPos = activePos.filter((po) => po.createdAt >= start && po.createdAt <= end);
      const totalPurchasesCents = periodPos.reduce((s, po) => s + po.totalAmount, 0);

      const activeExpenses = expRows.filter((e) => e.status === 'active');
      const periodExpenses = activeExpenses.filter(
        (e) => e.expenseDate >= start && e.expenseDate <= end
      );
      const totalExpensesCents = periodExpenses.reduce((s, e) => s + e.baseAmount, 0);

      const netSalesPeriodCents = Math.max(0, periodSalesCents - periodReturnsCents);
      const grossProfitCents = netSalesPeriodCents - periodCogsCents;
      const netProfitCents = grossProfitCents - totalExpensesCents;

      let totalInventoryValueCents = 0;
      let totalUnitsInStock = 0;
      let totalAvailableUnits = 0;
      let incomingStockUnits = 0;
      let lowStockVariants = 0;
      let outOfStockVariants = 0;
      const lowProdIds = new Set<number>();
      const outProdIds = new Set<number>();

      for (const v of varRows) {
        const p = activeProdMap.get(v.productId);
        if (!p) continue;
        const unitCost = v.avgCostCents || v.costCents || p.wholesaleCostCents || 0;
        const onHand = v.onHandQty === 0 && v.reservedQty === 0 && v.stockQty > 0 ? v.stockQty : v.onHandQty;
        totalUnitsInStock += onHand;
        totalAvailableUnits += v.stockQty;
        incomingStockUnits += v.incomingQty;
        totalInventoryValueCents += onHand * unitCost;

        const minLvl = Math.max(1, v.minStockLevel || p.minStockLevel || 3);
        if (!v.isAvailable || v.stockQty <= 0) {
          outOfStockVariants += 1;
          outProdIds.add(p.id);
        } else if (v.stockQty <= minLvl) {
          lowStockVariants += 1;
          lowProdIds.add(p.id);
        }
      }

      const outstandingSupplierCents = activePos.reduce(
        (s, po) => s + Math.max(0, po.totalAmount - po.paidAmount),
        0
      );
      const outstandingCustomerCents = nonCancelledOrders.reduce(
        (s, o) => s + Math.max(0, o.totalAmountCents - (o.paidAmountCents || 0)),
        0
      );

      const trackedCostOrders = periodOrders.filter((o) => typeof o.totalCostCents === 'number');
      const totalTrackedCostCents = trackedCostOrders.reduce((s, o) => s + (o.totalCostCents || 0), 0);

      const toAmt = (v: number) => Number((v / meta.factor).toFixed(meta.decimals));

      res.json({
        overview: {
          preset,
          from: start.toISOString(),
          to: end.toISOString(),
          totalSalesToday: toAmt(totalSalesTodayCents),
          totalSalesThisMonth: toAmt(totalSalesMonthCents),
          periodSales: toAmt(periodSalesCents),
          totalPurchases: toAmt(totalPurchasesCents),
          totalExpenses: toAmt(totalExpensesCents),
          totalCogs: toAmt(periodCogsCents),
          grossProfit: toAmt(grossProfitCents),
          netProfit: toAmt(netProfitCents),
          totalInventoryValue: toAmt(totalInventoryValueCents),
          numberOfProducts: activeProds.length,
          totalProducts: activeProds.length,
          publishedProducts: activeProds.filter((p) => p.publicationStatus === 'published' && p.isAvailable).length,
          totalVariants: varRows.filter((v) => activeProdMap.has(v.productId)).length,
          totalUnitsInStock,
          totalAvailableUnits,
          lowStockProducts: lowProdIds.size,
          outOfStockProducts: outProdIds.size,
          lowStockVariants,
          outOfStockVariants,
          incomingStockUnits,
          outstandingSupplierPayments: toAmt(outstandingSupplierCents),
          outstandingCustomerPayments: toAmt(outstandingCustomerCents),
          totalOrders: periodOrders.length,
          totalCustomers: custRows.length,
          totalRevenue: toAmt(periodSalesCents),
          totalTrackedCost: toAmt(totalTrackedCostCents),
          estimatedProfit:
            trackedCostOrders.length > 0 ? toAmt(grossProfitCents) : null,
          recentOrders: allOrders.slice(0, 6).map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            customerFullName: o.customerFullName,
            governorate: o.governorate,
            status: o.status,
            paymentStatus: o.paymentStatus,
            totalQuantity: o.totalQuantity,
            totalAmount: toAmt(o.totalAmountCents),
            createdAt: o.createdAt.toISOString()
          })),
          recentPurchases: poRows.slice(0, 6).map((po) => ({
            id: po.id,
            poNumber: po.poNumber,
            supplierName: supMap.get(po.supplierId) || 'Supplier',
            status: po.status,
            paymentStatus: po.paymentStatus,
            totalAmount: toAmt(po.totalAmount),
            createdAt: po.createdAt.toISOString()
          })),
          recentExpenses: expRows.slice(0, 6).map((e) => ({
            id: e.id,
            expenseNumber: e.expenseNumber,
            category: e.category,
            description: e.description,
            status: e.status,
            baseAmount: toAmt(e.baseAmount),
            expenseDate: e.expenseDate.toISOString()
          })),
          recentMovements: movRows.slice(0, 8).map((m) => ({
            id: m.id,
            productName: prodMapAll.get(m.productId)?.name || 'Product',
            movementType: m.movementType,
            bucket: m.bucket,
            qtyDelta: m.qtyDelta,
            qtyAfter: m.qtyAfter,
            reason: m.reason,
            actorUsername: m.actorUsername,
            createdAt: m.createdAt.toISOString()
          }))
        }
      });
    } catch (err) {
      console.error('Owner overview failed:', err);
      res.status(500).json({ error: 'Failed to load store analytics.' });
    }
  });

  // Upload product/model image confined to this shopId
  router.post('/media', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const body = (req.body || {}) as Record<string, unknown>;
      const dataUrl = typeof body['dataUrl'] === 'string' ? body['dataUrl'] : '';
      if (!dataUrl) {
        res.status(400).json({ error: 'Image dataUrl is required.' });
        return;
      }
      const saved = await persistShopMediaDataUrl(shopId, dataUrl);
      res.status(201).json({ ok: true, url: saved.url, mime: saved.mime });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to upload image.';
      res.status(400).json({ error: msg });
    }
  });

  // Record client-side AI background-removal failure diagnostics for troubleshooting
  router.post('/bg-diagnostics', (req: AuthedRequest, res: Response) => {
    const shopId = req.owner!.shopId;
    const body = (req.body || {}) as Record<string, unknown>;
    const stage = String(body['stage'] || 'unknown').slice(0, 64);
    const errorMessage = String(body['errorMessage'] || '').slice(0, 500);
    const userAgent = String(body['userAgent'] || req.headers['user-agent'] || '').slice(0, 260);
    const diagnostics = Array.isArray(body['diagnostics']) ? body['diagnostics'].slice(0, 24) : [];
    console.error('[HAISEN BG DIAGNOSTIC]', JSON.stringify({
      shopId,
      stage,
      errorMessage,
      userAgent,
      diagnostics
    }));
    res.status(202).json({ ok: true });
  });

  // Owner Products CRUD (Includes private wholesaleCostCents, multi-bucket stock, search/filter/sort, safe archive)
  router.get('/products', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const [meta, cats, prodRows, imgRows, varRows, ordRefRows, poRefRows, movRefRows, retRefRows] = await Promise.all([
        getShopCurrencyMeta(shopId),
        db
          .select()
          .from(shopCategories)
          .where(eq(shopCategories.shopId, shopId))
          .orderBy(asc(shopCategories.sortOrder)),
        db
          .select()
          .from(products)
          .where(eq(products.shopId, shopId))
          .orderBy(asc(products.sortOrder), desc(products.id)),
        db
          .select()
          .from(productImages)
          .where(eq(productImages.shopId, shopId))
          .orderBy(asc(productImages.sortOrder)),
        db
          .select()
          .from(productVariants)
          .where(eq(productVariants.shopId, shopId))
          .orderBy(asc(productVariants.sortOrder), asc(productVariants.id)),
        db.selectDistinct({ productId: orderItems.productId }).from(orderItems).where(eq(orderItems.shopId, shopId)),
        db.selectDistinct({ productId: purchaseOrderItems.productId }).from(purchaseOrderItems).where(eq(purchaseOrderItems.shopId, shopId)),
        db
          .selectDistinct({ productId: inventoryMovements.productId })
          .from(inventoryMovements)
          .where(and(eq(inventoryMovements.shopId, shopId), ne(inventoryMovements.movementType, 'initial_stock'))),
        db.selectDistinct({ productId: returnItems.productId }).from(returnItems).where(eq(returnItems.shopId, shopId))
      ]);

      const historyIds = new Set<number>();
      for (const r of [...ordRefRows, ...poRefRows, ...movRefRows, ...retRefRows]) {
        if (r.productId) historyIds.add(r.productId);
      }

      const imgsByProd = new Map<number, typeof imgRows>();
      for (const img of imgRows) {
        const arr = imgsByProd.get(img.productId) || [];
        arr.push(img);
        imgsByProd.set(img.productId, arr);
      }

      const varsByProd = new Map<number, typeof varRows>();
      for (const v of varRows) {
        const arr = varsByProd.get(v.productId) || [];
        arr.push(v);
        varsByProd.set(v.productId, arr);
      }

      const toAmt = (v: number) => Number((v / meta.factor).toFixed(meta.decimals));
      const catLabelBySlug = new Map<string, string>(cats.map((c) => [c.slug, c.label]));
      const brandSet = new Set<string>();

      const allMapped = prodRows.map((p) => {
        if (p.brandLabel?.trim()) brandSet.add(p.brandLabel.trim());
        const pVars = varsByProd.get(p.id) || [];
        const pImgs = imgsByProd.get(p.id) || [];
        const totalStock = pVars.reduce((s, v) => s + (v.isAvailable ? v.stockQty : 0), 0);
        const hasLowVariant = pVars.some((v) => {
          const minLvl = Math.max(1, v.minStockLevel || p.minStockLevel || 3);
          return v.isAvailable && v.stockQty > 0 && v.stockQty <= minLvl;
        });
        return {
          id: p.id,
          slug: p.slug,
          sku: p.sku,
          barcode: p.barcode || '',
          name: p.name,
          nameAr: p.nameAr || '',
          nameKu: p.nameKu || '',
          categorySlug: p.categorySlug,
          subCategory: p.subCategory,
          brandLabel: p.brandLabel || '',
          badge: p.badge,
          description: p.description,
          descriptionAr: p.descriptionAr || '',
          descriptionKu: p.descriptionKu || '',
          sellingPrice: toAmt(p.sellingPriceCents),
          wholesaleCost: typeof p.wholesaleCostCents === 'number' ? toAmt(p.wholesaleCostCents) : null,
          minStockLevel: p.minStockLevel,
          isFeatured: p.isFeatured,
          isNewArrival: p.isNewArrival,
          discountPercent: p.discountPercent,
          isArchived: p.isArchived,
          hasHistory: historyIds.has(p.id),
          primaryImageUrl: p.primaryImageUrl,
          images: pImgs.map((im) => ({
            id: im.id,
            url: im.url,
            colorName: im.colorName,
            variantId: im.variantId ?? null,
            altText: im.altText,
            sortOrder: im.sortOrder,
            isPrimary: im.isPrimary
          })),
          variants: pVars.map((v) => ({
            id: v.id,
            sizeLabel: v.sizeLabel,
            colorName: v.colorName,
            colorHex: v.colorHex,
            variantSku: v.variantSku,
            barcode: v.barcode || '',
            stockQty: v.stockQty,
            onHandQty: v.onHandQty,
            reservedQty: v.reservedQty,
            incomingQty: v.incomingQty,
            damagedQty: v.damagedQty,
            returnedInspectQty: v.returnedInspectQty,
            minStockLevel: v.minStockLevel,
            cost: typeof v.costCents === 'number' ? toAmt(v.costCents) : null,
            sellingPrice: typeof v.sellingPriceCents === 'number' ? toAmt(v.sellingPriceCents) : null,
            avgCost: toAmt(v.avgCostCents || v.costCents || p.wholesaleCostCents || 0),
            isAvailable: v.isAvailable
          })),
          isAvailable: p.isAvailable,
          publicationStatus: p.publicationStatus,
          totalStock,
          hasLowVariant,
          physicalStock: pVars.reduce((s, v) => s + v.onHandQty, 0),
          reservedStock: pVars.reduce((s, v) => s + v.reservedQty, 0),
          incomingStock: pVars.reduce((s, v) => s + v.incomingQty, 0),
          damagedStock: pVars.reduce((s, v) => s + v.damagedQty, 0),
          returnedInspectStock: pVars.reduce((s, v) => s + v.returnedInspectQty, 0),
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString()
        };
      });

      const qNorm = normalizeSearchText(req.query['q']);
      const categoryFilter = typeof req.query['category'] === 'string' ? req.query['category'].trim() : 'all';
      const brandFilter = typeof req.query['brand'] === 'string' ? req.query['brand'].trim().toLowerCase() : 'all';
      const stockFilter = typeof req.query['stockStatus'] === 'string' ? req.query['stockStatus'].trim() : 'all';
      const pubFilter = typeof req.query['pubStatus'] === 'string' ? req.query['pubStatus'].trim() : '';
      const sortParam = typeof req.query['sort'] === 'string' ? req.query['sort'].trim() : '';
      const langParam = req.query['lang'] === 'ar' || req.query['lang'] === 'ku' ? req.query['lang'] : 'en';

      let result = allMapped.filter((p) => {
        if (pubFilter === 'published' && (p.isArchived || p.publicationStatus !== 'published')) return false;
        if (pubFilter === 'unpublished' && (p.isArchived || p.publicationStatus === 'published')) return false;
        if (pubFilter === 'draft' && (p.isArchived || p.publicationStatus !== 'draft')) return false;
        if (pubFilter === 'archived' && !p.isArchived && p.publicationStatus !== 'archived') return false;
        if (pubFilter === 'all' && p.isArchived && req.query['includeArchived'] !== 'true') return false;

        if (categoryFilter && categoryFilter !== 'all' && p.categorySlug !== categoryFilter) return false;
        if (brandFilter && brandFilter !== 'all' && p.brandLabel.trim().toLowerCase() !== brandFilter) return false;

        if (stockFilter === 'in_stock' && (p.isArchived || !p.isAvailable || p.totalStock <= 0)) return false;
        if (stockFilter === 'low_stock' && (p.isArchived || !p.hasLowVariant)) return false;
        if (stockFilter === 'out_of_stock' && (p.isArchived || (p.totalStock > 0 && p.isAvailable))) return false;

        if (qNorm) {
          const catAliases = CATEGORY_SEARCH_ALIASES[p.categorySlug] || [];
          const catLabel = catLabelBySlug.get(p.categorySlug) || '';
          const haystack = [
            p.name,
            p.nameAr,
            p.nameKu,
            p.sku,
            p.barcode,
            p.brandLabel,
            p.categorySlug,
            catLabel,
            ...catAliases,
            p.subCategory,
            p.slug,
            String(p.id),
            `#${p.id}`,
            ...p.variants.flatMap((v) => [v.variantSku, v.barcode, v.sizeLabel, v.colorName])
          ]
            .map(normalizeSearchText)
            .join(' ');
          if (!haystack.includes(qNorm)) return false;
        }
        return true;
      });

      const getSortName = (item: (typeof allMapped)[number]) =>
        langParam === 'ar' ? item.nameAr || item.name : langParam === 'ku' ? item.nameKu || item.name : item.name;

      if (sortParam === 'newest') {
        result = [...result].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || b.id - a.id);
      } else if (sortParam === 'oldest') {
        result = [...result].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id - b.id);
      } else if (sortParam === 'name_asc') {
        result = [...result].sort((a, b) => getSortName(a).localeCompare(getSortName(b)));
      } else if (sortParam === 'price_desc') {
        result = [...result].sort((a, b) => b.sellingPrice - a.sellingPrice || b.id - a.id);
      } else if (sortParam === 'price_asc') {
        result = [...result].sort((a, b) => a.sellingPrice - b.sellingPrice || a.id - b.id);
      } else if (sortParam === 'stock_desc') {
        result = [...result].sort((a, b) => b.totalStock - a.totalStock || b.id - a.id);
      } else if (sortParam === 'stock_asc') {
        result = [...result].sort((a, b) => a.totalStock - b.totalStock || a.id - b.id);
      }

      res.json({
        categories: cats,
        brands: Array.from(brandSet).sort((a, b) => a.localeCompare(b)),
        totalCatalogCount: allMapped.length,
        products: result.map(({ hasLowVariant: _hlv, ...rest }) => rest)
      });
    } catch (err) {
      console.error('Owner products fetch error:', err);
      res.status(500).json({ error: 'Failed to load store products.' });
    }
  });

  // Bulk CSV Import for products + variants (creates products and logs initial_stock movements)
  router.post('/products/import-csv', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const body = (req.body || {}) as Record<string, unknown>;
      const rows = Array.isArray(body['rows']) ? body['rows'] : [];
      if (rows.length === 0) {
        res.status(400).json({ error: 'No product rows provided for CSV import.' });
        return;
      }

      const meta = await getShopCurrencyMeta(shopId);
      let importedCount = 0;

      await db.transaction(async (tx) => {
        for (const raw of rows.slice(0, 200)) {
          if (!raw || typeof raw !== 'object') continue;
          const r = raw as Record<string, unknown>;
          const name = typeof r['name'] === 'string' ? r['name'].trim().slice(0, 120) : '';
          if (!name) continue;
          const nameAr = typeof r['nameAr'] === 'string' ? r['nameAr'].trim().slice(0, 140) : '';
          const nameKu = typeof r['nameKu'] === 'string' ? r['nameKu'].trim().slice(0, 140) : '';
          const skuRaw = typeof r['sku'] === 'string' ? r['sku'].trim().slice(0, 48) : '';
          const barcode = typeof r['barcode'] === 'string' ? r['barcode'].trim().slice(0, 64) : '';
          const categorySlug = slugify(String(r['categorySlug'] || 'more')) || 'more';
          const subCategory = typeof r['subCategory'] === 'string' ? r['subCategory'].trim().slice(0, 80) : '';
          const brandLabel =
            typeof r['brandLabel'] === 'string' && r['brandLabel'].trim()
              ? r['brandLabel'].trim().slice(0, 80)
              : req.owner!.shopName;
          const sellingPriceNum = Math.max(1, Number(r['sellingPrice']) || 0);
          const wholesaleNum = r['wholesaleCost'] !== undefined && r['wholesaleCost'] !== '' ? Math.max(0, Number(r['wholesaleCost']) || 0) : null;
          const minStockLevel = Math.max(1, Math.floor(Number(r['minStockLevel']) || 3));
          const stockQty = Math.max(0, Math.floor(Number(r['stockQty']) || 0));
          const sizeLabel = typeof r['sizeLabel'] === 'string' && r['sizeLabel'].trim() ? r['sizeLabel'].trim().slice(0, 24) : 'M';
          const colorName = typeof r['colorName'] === 'string' && r['colorName'].trim() ? r['colorName'].trim().slice(0, 40) : 'Black';
          const img =
            sanitizePublicAssetUrl(typeof r['imageUrl'] === 'string' ? r['imageUrl'] : '') ||
            '/assets/look-01-640.jpg';

          const unique = `${Date.now().toString(36).slice(-4)}-${importedCount + 1}`;
          const sku = skuRaw || `CSV-${unique.toUpperCase()}`;
          const slug = `${slugify(name) || 'item'}-${unique}`;

          await tx
            .insert(shopCategories)
            .values({
              shopId,
              slug: categorySlug,
              label: categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1),
              sortOrder: 99
            })
            .onConflictDoNothing();

          const sellingCents = Math.round(sellingPriceNum * meta.factor);
          const costCents = wholesaleNum !== null ? Math.round(wholesaleNum * meta.factor) : null;

          const [prod] = await tx
            .insert(products)
            .values({
              shopId,
              slug,
              sku,
              barcode,
              name,
              nameAr,
              nameKu,
              categorySlug,
              subCategory,
              brandLabel,
              sellingPriceCents: sellingCents,
              wholesaleCostCents: costCents,
              minStockLevel,
              primaryImageUrl: img,
              isAvailable: true,
              publicationStatus: 'published'
            })
            .onConflictDoNothing()
            .returning();

          if (!prod) continue;
          await tx.insert(productImages).values({
            shopId,
            productId: prod.id,
            url: img,
            colorName,
            altText: name,
            isPrimary: true,
            sortOrder: 0
          });
          const [createdVar] = await tx
            .insert(productVariants)
            .values({
              shopId,
              productId: prod.id,
              sizeLabel,
              colorName,
              colorHex: '#18181b',
              variantSku: `${sku}-${sizeLabel}-1`,
              barcode,
              stockQty,
              onHandQty: stockQty,
              avgCostCents: costCents || 0,
              costCents,
              minStockLevel,
              isAvailable: true
            })
            .returning();

          if (stockQty > 0) {
            await recordInventoryMovement(tx, {
              shopId,
              productId: prod.id,
              variantId: createdVar.id,
              movementType: 'initial_stock',
              bucket: 'on_hand',
              qtyBefore: 0,
              qtyDelta: stockQty,
              qtyAfter: stockQty,
              unitCost: costCents || 0,
              reason: 'CSV product import',
              actorUsername: req.owner!.username,
              referenceType: 'csv_import',
              referenceId: String(prod.id)
            });
          }
          importedCount += 1;
        }
      });

      res.status(201).json({ ok: true, importedCount });
    } catch (err) {
      console.error('CSV import failed:', err);
      res.status(500).json({ error: 'Failed to import CSV products.' });
    }
  });

  router.post('/products', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const body = (req.body || {}) as Record<string, unknown>;

      const name = typeof body['name'] === 'string' ? body['name'].trim().slice(0, 120) : '';
      const nameAr = typeof body['nameAr'] === 'string' ? body['nameAr'].trim().slice(0, 140) : '';
      const nameKu = typeof body['nameKu'] === 'string' ? body['nameKu'].trim().slice(0, 140) : '';
      const skuRaw = typeof body['sku'] === 'string' ? body['sku'].trim().slice(0, 48) : '';
      const barcode = typeof body['barcode'] === 'string' ? body['barcode'].trim().slice(0, 64) : '';
      const categorySlug = slugify(typeof body['categorySlug'] === 'string' ? body['categorySlug'] : 'more') || 'more';
      const subCategory = typeof body['subCategory'] === 'string' ? body['subCategory'].trim().slice(0, 80) : '';
      const brandLabel =
        typeof body['brandLabel'] === 'string' && body['brandLabel'].trim()
          ? body['brandLabel'].trim().slice(0, 80)
          : req.owner!.shopName;
      const badge = typeof body['badge'] === 'string' ? body['badge'].trim().slice(0, 40) : '';
      const description = typeof body['description'] === 'string' ? body['description'].trim().slice(0, 1200) : '';
      const descriptionAr = typeof body['descriptionAr'] === 'string' ? body['descriptionAr'].trim().slice(0, 1400) : '';
      const descriptionKu = typeof body['descriptionKu'] === 'string' ? body['descriptionKu'].trim().slice(0, 1400) : '';
      const sellingPriceNum = Number(body['sellingPrice']);
      const wholesaleRaw = body['wholesaleCost'];
      const wholesalePriceNum =
        wholesaleRaw === null || wholesaleRaw === undefined || wholesaleRaw === ''
          ? null
          : Number(wholesaleRaw);
      const minStockLevel = Math.max(0, Math.min(10000, Math.floor(Number(body['minStockLevel'] ?? 3) || 3)));
      const isFeatured = body['isFeatured'] === true;
      const isNewArrival = body['isNewArrival'] === true;
      const discountPercent = Math.max(0, Math.min(95, Math.floor(Number(body['discountPercent']) || 0)));
      const publicationStatus =
        body['publicationStatus'] === 'draft' || body['publicationStatus'] === 'archived'
          ? String(body['publicationStatus'])
          : 'published';
      const isAvailable = body['isAvailable'] !== false;

      const meta = await getShopCurrencyMeta(shopId);
      const maxPrice = meta.currency === 'IQD' ? 100000000 : 100000;
      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Product name is required (at least 2 characters).' });
        return;
      }
      if (!Number.isFinite(sellingPriceNum) || sellingPriceNum <= 0 || sellingPriceNum > maxPrice) {
        res.status(400).json({ error: 'Selling price must be a positive number.' });
        return;
      }
      if (wholesalePriceNum !== null && (!Number.isFinite(wholesalePriceNum) || wholesalePriceNum < 0 || wholesalePriceNum > maxPrice)) {
        res.status(400).json({ error: 'Wholesale purchase cost must be a valid non-negative number.' });
        return;
      }

      const rawImages = Array.isArray(body['images']) ? body['images'] : [];
      const cleanImages = rawImages
        .map((im) => {
          const obj = im && typeof im === 'object' ? (im as Record<string, unknown>) : null;
          const url =
            typeof im === 'string'
              ? sanitizePublicAssetUrl(im)
              : obj && typeof obj['url'] === 'string'
              ? sanitizePublicAssetUrl(String(obj['url']))
              : '';
          const colorName =
            obj && typeof obj['colorName'] === 'string'
              ? String(obj['colorName']).trim().slice(0, 40)
              : '';
          const variantIndexRaw = obj && obj['variantIndex'] !== undefined ? Number(obj['variantIndex']) : -1;
          const variantIndex = Number.isInteger(variantIndexRaw) && variantIndexRaw >= 0 ? variantIndexRaw : null;
          const isPrimary = Boolean(obj && obj['isPrimary'] === true);
          return url ? { url, colorName, variantIndex, isPrimary } : null;
        })
        .filter(
          (x): x is { url: string; colorName: string; variantIndex: number | null; isPrimary: boolean } =>
            x !== null
        )
        .slice(0, 12);
      const primaryIdxFound = cleanImages.findIndex((im) => im.isPrimary);
      if (primaryIdxFound > 0) {
        const [pri] = cleanImages.splice(primaryIdxFound, 1);
        cleanImages.unshift(pri);
      }

      const primaryImageInput =
        typeof body['primaryImageUrl'] === 'string' ? sanitizePublicAssetUrl(body['primaryImageUrl']) : '';
      const primaryImageUrl = primaryImageInput || cleanImages[0]?.url || '';
      if (!primaryImageUrl) {
        res.status(400).json({ error: 'At least one valid product image is required.' });
        return;
      }

      const rawVariants = Array.isArray(body['variants']) ? body['variants'] : [];
      if (rawVariants.length === 0) {
        res.status(400).json({ error: 'Add at least one size and color variant with stock quantity.' });
        return;
      }

      const seenVarKey = new Set<string>();
      const cleanVariants: Array<{
        sizeLabel: string;
        colorName: string;
        colorHex: string;
        variantSku: string;
        barcode: string;
        stockQty: number;
        costCents: number | null;
        sellingPriceCents: number | null;
        minStockLevel: number;
        isAvailable: boolean;
      }> = [];

      for (const rv of rawVariants) {
        if (!rv || typeof rv !== 'object') continue;
        const r = rv as Record<string, unknown>;
        const sizeLabel = typeof r['sizeLabel'] === 'string' ? r['sizeLabel'].trim().slice(0, 24) : 'One Size';
        const colorName = typeof r['colorName'] === 'string' ? r['colorName'].trim().slice(0, 40) : 'Standard';
        const colorHexRaw = typeof r['colorHex'] === 'string' ? r['colorHex'].trim() : '#1c1c1e';
        const colorHex = /^#[0-9a-fA-F]{3,8}$/.test(colorHexRaw) ? colorHexRaw : '#1c1c1e';
        const stockQty = Math.max(0, Math.min(100000, Math.floor(Number(r['stockQty']) || 0)));
        const variantSku = typeof r['variantSku'] === 'string' ? r['variantSku'].trim().slice(0, 64) : '';
        const vBarcode = typeof r['barcode'] === 'string' ? r['barcode'].trim().slice(0, 64) : '';
        const vCost = r['cost'] !== null && r['cost'] !== undefined && r['cost'] !== '' ? Math.round(Math.max(0, Number(r['cost']) || 0) * meta.factor) : null;
        const vSelling = r['sellingPrice'] !== null && r['sellingPrice'] !== undefined && r['sellingPrice'] !== '' ? Math.round(Math.max(1, Number(r['sellingPrice']) || 0) * meta.factor) : null;
        const vMin = Math.max(0, Math.min(10000, Math.floor(Number(r['minStockLevel'] ?? minStockLevel) || minStockLevel)));
        const varAvail = r['isAvailable'] !== false;
        const key = `${sizeLabel.toLowerCase()}::${colorName.toLowerCase()}`;
        if (seenVarKey.has(key)) continue;
        seenVarKey.add(key);
        cleanVariants.push({
          sizeLabel,
          colorName,
          colorHex,
          variantSku,
          barcode: vBarcode,
          stockQty,
          costCents: vCost,
          sellingPriceCents: vSelling,
          minStockLevel: vMin,
          isAvailable: varAvail
        });
      }

      if (cleanVariants.length === 0) {
        res.status(400).json({ error: 'At least one valid size and color variant is required.' });
        return;
      }

      const baseSlug = slugify(name) || `item-${Date.now()}`;
      const uniqueSuffix = Date.now().toString(36).slice(-4);
      const slug = `${baseSlug}-${uniqueSuffix}`;
      const sku = skuRaw || `SKU-${uniqueSuffix.toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
      const prodWholesaleCents = wholesalePriceNum !== null ? Math.round(wholesalePriceNum * meta.factor) : null;

      const created = await db.transaction(async (tx) => {
        await tx
          .insert(shopCategories)
          .values({
            shopId,
            slug: categorySlug,
            label: categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1),
            sortOrder: 99
          })
          .onConflictDoNothing();

        const [prod] = await tx
          .insert(products)
          .values({
            shopId,
            slug,
            sku,
            barcode,
            name,
            nameAr,
            nameKu,
            categorySlug,
            subCategory,
            brandLabel,
            badge,
            description,
            descriptionAr,
            descriptionKu,
            sellingPriceCents: Math.round(sellingPriceNum * meta.factor),
            wholesaleCostCents: prodWholesaleCents,
            minStockLevel,
            isFeatured,
            isNewArrival,
            discountPercent,
            isArchived: publicationStatus === 'archived',
            primaryImageUrl,
            isAvailable,
            publicationStatus,
            sortOrder: 0
          })
          .returning();

        const insertedVars = await tx
          .insert(productVariants)
          .values(
            cleanVariants.map((v, idx) => {
              const effCost = v.costCents ?? prodWholesaleCents ?? 0;
              return {
                shopId,
                productId: prod.id,
                sizeLabel: v.sizeLabel,
                colorName: v.colorName,
                colorHex: v.colorHex,
                variantSku: v.variantSku || `${sku}-${v.sizeLabel.replace(/\s+/g, '')}-${idx + 1}`,
                barcode: v.barcode,
                stockQty: v.stockQty,
                onHandQty: v.stockQty,
                reservedQty: 0,
                incomingQty: 0,
                damagedQty: 0,
                returnedInspectQty: 0,
                minStockLevel: v.minStockLevel,
                costCents: v.costCents,
                sellingPriceCents: v.sellingPriceCents,
                avgCostCents: effCost,
                isAvailable: v.isAvailable,
                sortOrder: idx
              };
            })
          )
          .returning();

        const imagesToInsert =
          cleanImages.length > 0
            ? cleanImages
            : [{ url: primaryImageUrl, colorName: '', variantIndex: null, isPrimary: true }];
        await tx.insert(productImages).values(
          imagesToInsert.map((im, idx) => {
            const linkedVar =
              im.variantIndex !== null && insertedVars[im.variantIndex] ? insertedVars[im.variantIndex] : null;
            return {
              shopId,
              productId: prod.id,
              variantId: linkedVar ? linkedVar.id : null,
              url: im.url,
              colorName: im.colorName || (linkedVar ? linkedVar.colorName : ''),
              altText: name,
              sortOrder: idx,
              isPrimary: idx === 0
            };
          })
        );

        for (const iv of insertedVars) {
          if (iv.onHandQty > 0) {
            await recordInventoryMovement(tx, {
              shopId,
              productId: prod.id,
              variantId: iv.id,
              movementType: 'initial_stock',
              bucket: 'on_hand',
              qtyBefore: 0,
              qtyDelta: iv.onHandQty,
              qtyAfter: iv.onHandQty,
              unitCost: iv.avgCostCents || prodWholesaleCents || 0,
              reason: `Initial stock on product creation (${sku})`,
              actorUsername: req.owner!.username,
              referenceType: 'product',
              referenceId: String(prod.id)
            });
          }
        }

        return prod;
      });

      res.status(201).json({ ok: true, productId: created.id, slug: created.slug, sku: created.sku });
    } catch (err) {
      console.error('Owner create product error:', err);
      res.status(500).json({ error: 'Could not create product. Ensure SKU is unique.' });
    }
  });

  router.patch('/products/:productId', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const productId = parseIntId(req.params['productId']);
      if (!productId) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(products)
        .where(and(eq(products.id, productId), eq(products.shopId, shopId)))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Product not found in your store.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const updates: Partial<typeof products.$inferInsert> = {
        updatedAt: new Date()
      };

      if (typeof body['name'] === 'string' && body['name'].trim().length >= 2) {
        updates.name = body['name'].trim().slice(0, 120);
      }
      if (typeof body['nameAr'] === 'string') {
        updates.nameAr = body['nameAr'].trim().slice(0, 140);
      }
      if (typeof body['nameKu'] === 'string') {
        updates.nameKu = body['nameKu'].trim().slice(0, 140);
      }
      if (typeof body['sku'] === 'string' && body['sku'].trim()) {
        updates.sku = body['sku'].trim().slice(0, 48);
      }
      if (typeof body['barcode'] === 'string') {
        updates.barcode = body['barcode'].trim().slice(0, 64);
      }
      if (typeof body['categorySlug'] === 'string' && body['categorySlug'].trim()) {
        updates.categorySlug = slugify(body['categorySlug']) || existing.categorySlug;
      }
      if (typeof body['subCategory'] === 'string') {
        updates.subCategory = body['subCategory'].trim().slice(0, 80);
      }
      if (typeof body['brandLabel'] === 'string') {
        updates.brandLabel = body['brandLabel'].trim().slice(0, 80);
      }
      if (typeof body['badge'] === 'string') {
        updates.badge = body['badge'].trim().slice(0, 40);
      }
      if (typeof body['description'] === 'string') {
        updates.description = body['description'].trim().slice(0, 1200);
      }
      if (typeof body['descriptionAr'] === 'string') {
        updates.descriptionAr = body['descriptionAr'].trim().slice(0, 1400);
      }
      if (typeof body['descriptionKu'] === 'string') {
        updates.descriptionKu = body['descriptionKu'].trim().slice(0, 1400);
      }
      const meta = await getShopCurrencyMeta(shopId);
      const maxPrice = meta.currency === 'IQD' ? 100000000 : 100000;
      if (body['sellingPrice'] !== undefined) {
        const sp = Number(body['sellingPrice']);
        if (!Number.isFinite(sp) || sp <= 0 || sp > maxPrice) {
          res.status(400).json({ error: 'Selling price must be positive.' });
          return;
        }
        updates.sellingPriceCents = Math.round(sp * meta.factor);
      }
      if (body['wholesaleCost'] !== undefined) {
        if (body['wholesaleCost'] === null || body['wholesaleCost'] === '') {
          updates.wholesaleCostCents = null;
        } else {
          const wc = Number(body['wholesaleCost']);
          if (!Number.isFinite(wc) || wc < 0 || wc > maxPrice) {
            res.status(400).json({ error: 'Wholesale cost must be non-negative.' });
            return;
          }
          updates.wholesaleCostCents = Math.round(wc * meta.factor);
        }
      }
      if (body['minStockLevel'] !== undefined) {
        updates.minStockLevel = Math.max(0, Math.min(10000, Math.floor(Number(body['minStockLevel']) || 3)));
      }
      if (typeof body['isFeatured'] === 'boolean') updates.isFeatured = body['isFeatured'];
      if (typeof body['isNewArrival'] === 'boolean') updates.isNewArrival = body['isNewArrival'];
      if (body['discountPercent'] !== undefined) {
        updates.discountPercent = Math.max(0, Math.min(95, Math.floor(Number(body['discountPercent']) || 0)));
      }
      if (typeof body['isArchived'] === 'boolean') updates.isArchived = body['isArchived'];
      if (typeof body['isAvailable'] === 'boolean') {
        updates.isAvailable = body['isAvailable'];
      }
      if (
        body['publicationStatus'] === 'draft' ||
        body['publicationStatus'] === 'published' ||
        body['publicationStatus'] === 'archived'
      ) {
        updates.publicationStatus = body['publicationStatus'];
        updates.isArchived = body['publicationStatus'] === 'archived';
      }
      if (typeof body['primaryImageUrl'] === 'string') {
        const safeUrl = sanitizePublicAssetUrl(body['primaryImageUrl']);
        if (safeUrl) updates.primaryImageUrl = safeUrl;
      }

      await db.transaction(async (tx) => {
        await tx
          .update(products)
          .set(updates)
          .where(and(eq(products.id, productId), eq(products.shopId, shopId)));

        const varIdByIndex = new Map<number, { id: number; colorName: string }>();
        if (Array.isArray(body['variants'])) {
          for (let idx = 0; idx < body['variants'].length; idx++) {
            const rv = body['variants'][idx];
            if (!rv || typeof rv !== 'object') continue;
            const r = rv as Record<string, unknown>;
            const vid = parseIntId(r['id']);
            const sizeLabel = typeof r['sizeLabel'] === 'string' ? r['sizeLabel'].trim().slice(0, 24) : 'One Size';
            const colorName = typeof r['colorName'] === 'string' ? r['colorName'].trim().slice(0, 40) : 'Standard';
            const colorHexRaw = typeof r['colorHex'] === 'string' ? r['colorHex'].trim() : '#1c1c1e';
            const colorHex = /^#[0-9a-fA-F]{3,8}$/.test(colorHexRaw) ? colorHexRaw : '#1c1c1e';
            const targetAvailQty = Math.max(0, Math.min(100000, Math.floor(Number(r['stockQty']) || 0)));
            const varAvail = r['isAvailable'] !== false;
            const variantSku = typeof r['variantSku'] === 'string' ? r['variantSku'].trim().slice(0, 64) : '';
            const vBarcode = typeof r['barcode'] === 'string' ? r['barcode'].trim().slice(0, 64) : '';
            const vCost = r['cost'] !== undefined && r['cost'] !== null && r['cost'] !== ''
              ? Math.round(Math.max(0, Number(r['cost']) || 0) * meta.factor)
              : undefined;
            const vSelling = r['sellingPrice'] !== undefined && r['sellingPrice'] !== null && r['sellingPrice'] !== ''
              ? Math.round(Math.max(1, Number(r['sellingPrice']) || 0) * meta.factor)
              : r['sellingPrice'] === null || r['sellingPrice'] === '' ? null : undefined;
            const vMin = r['minStockLevel'] !== undefined
              ? Math.max(0, Math.min(10000, Math.floor(Number(r['minStockLevel']) || 3)))
              : undefined;

            if (vid) {
              const [curVar] = await tx
                .select()
                .from(productVariants)
                .where(
                  and(
                    eq(productVariants.id, vid),
                    eq(productVariants.productId, productId),
                    eq(productVariants.shopId, shopId)
                  )
                )
                .for('update');
              if (!curVar) continue;

              varIdByIndex.set(idx, { id: curVar.id, colorName });

              const prevOnHand = curVar.onHandQty === 0 && curVar.reservedQty === 0 && curVar.stockQty > 0
                ? curVar.stockQty
                : curVar.onHandQty;
              const nextOnHand = targetAvailQty + curVar.reservedQty;
              const delta = nextOnHand - prevOnHand;

              const varUpdates: Partial<typeof productVariants.$inferInsert> = {
                sizeLabel,
                colorName,
                colorHex,
                stockQty: targetAvailQty,
                onHandQty: nextOnHand,
                isAvailable: varAvail,
                updatedAt: new Date()
              };
              if (variantSku) varUpdates.variantSku = variantSku;
              if (r['barcode'] !== undefined) varUpdates.barcode = vBarcode;
              if (vCost !== undefined) {
                varUpdates.costCents = vCost;
                if (curVar.avgCostCents === 0) varUpdates.avgCostCents = vCost;
              }
              if (vSelling !== undefined) varUpdates.sellingPriceCents = vSelling;
              if (vMin !== undefined) varUpdates.minStockLevel = vMin;

              await tx
                .update(productVariants)
                .set(varUpdates)
                .where(and(eq(productVariants.id, vid), eq(productVariants.shopId, shopId)));

              if (delta !== 0) {
                await recordInventoryMovement(tx, {
                  shopId,
                  productId,
                  variantId: vid,
                  movementType: 'stock_correction',
                  bucket: 'on_hand',
                  qtyBefore: prevOnHand,
                  qtyDelta: delta,
                  qtyAfter: nextOnHand,
                  unitCost: curVar.avgCostCents || vCost || existing.wholesaleCostCents || 0,
                  reason: 'Product editor stock update',
                  actorUsername: req.owner!.username,
                  referenceType: 'product',
                  referenceId: String(productId)
                });
              }
            } else {
              const effCost = vCost ?? updates.wholesaleCostCents ?? existing.wholesaleCostCents ?? 0;
              const [insVar] = await tx
                .insert(productVariants)
                .values({
                  shopId,
                  productId,
                  sizeLabel,
                  colorName,
                  colorHex,
                  variantSku: variantSku || `${updates.sku || existing.sku}-${sizeLabel.replace(/\s+/g, '')}-${idx + 1}`,
                  barcode: vBarcode,
                  stockQty: targetAvailQty,
                  onHandQty: targetAvailQty,
                  minStockLevel: vMin ?? updates.minStockLevel ?? existing.minStockLevel,
                  costCents: vCost ?? null,
                  sellingPriceCents: vSelling ?? null,
                  avgCostCents: effCost,
                  isAvailable: varAvail,
                  sortOrder: idx
                })
                .onConflictDoUpdate({
                  target: [
                    productVariants.shopId,
                    productVariants.productId,
                    productVariants.sizeLabel,
                    productVariants.colorName
                  ],
                  set: {
                    colorHex,
                    stockQty: targetAvailQty,
                    onHandQty: targetAvailQty,
                    isAvailable: varAvail,
                    updatedAt: new Date()
                  }
                })
                .returning();

              if (insVar) {
                varIdByIndex.set(idx, { id: insVar.id, colorName: insVar.colorName });
              }

              if (targetAvailQty > 0 && insVar) {
                await recordInventoryMovement(tx, {
                  shopId,
                  productId,
                  variantId: insVar.id,
                  movementType: 'initial_stock',
                  bucket: 'on_hand',
                  qtyBefore: 0,
                  qtyDelta: targetAvailQty,
                  qtyAfter: targetAvailQty,
                  unitCost: effCost,
                  reason: 'New variant stock added',
                  actorUsername: req.owner!.username,
                  referenceType: 'product',
                  referenceId: String(productId)
                });
              }
            }
          }
        }

        if (Array.isArray(body['images'])) {
          const ownedProdVars = await tx
            .select({ id: productVariants.id, colorName: productVariants.colorName })
            .from(productVariants)
            .where(and(eq(productVariants.productId, productId), eq(productVariants.shopId, shopId)));
          const ownedVarMap = new Map(ownedProdVars.map((v) => [v.id, v]));

          const cleanImages = body['images']
            .map((im) => {
              const obj = im && typeof im === 'object' ? (im as Record<string, unknown>) : null;
              const url =
                typeof im === 'string'
                  ? sanitizePublicAssetUrl(im)
                  : obj && typeof obj['url'] === 'string'
                  ? sanitizePublicAssetUrl(String(obj['url']))
                  : '';
              const colorName =
                obj && typeof obj['colorName'] === 'string'
                  ? String(obj['colorName']).trim().slice(0, 40)
                  : '';
              const reqVarId = obj ? parseIntId(obj['variantId']) : null;
              const reqVarIdx =
                obj && obj['variantIndex'] !== undefined && Number.isInteger(Number(obj['variantIndex']))
                  ? Number(obj['variantIndex'])
                  : -1;
              const resolvedVar =
                (reqVarId && ownedVarMap.has(reqVarId) ? ownedVarMap.get(reqVarId) : null) ||
                (reqVarIdx >= 0 ? varIdByIndex.get(reqVarIdx) || null : null);
              const isPrimary = Boolean(obj && obj['isPrimary'] === true);
              return url
                ? {
                    url,
                    colorName: colorName || resolvedVar?.colorName || '',
                    variantId: resolvedVar?.id ?? null,
                    isPrimary
                  }
                : null;
            })
            .filter(
              (
                x
              ): x is { url: string; colorName: string; variantId: number | null; isPrimary: boolean } =>
                x !== null
            )
            .slice(0, 12);

          const primaryIdxFound = cleanImages.findIndex((im) => im.isPrimary);
          if (primaryIdxFound > 0) {
            const [pri] = cleanImages.splice(primaryIdxFound, 1);
            cleanImages.unshift(pri);
          }

          if (cleanImages.length > 0) {
            await tx
              .delete(productImages)
              .where(and(eq(productImages.productId, productId), eq(productImages.shopId, shopId)));
            await tx.insert(productImages).values(
              cleanImages.map((im, idx) => ({
                shopId,
                productId,
                variantId: im.variantId,
                url: im.url,
                colorName: im.colorName,
                altText: updates.name || existing.name,
                sortOrder: idx,
                isPrimary: idx === 0
              }))
            );
            await tx
              .update(products)
              .set({ primaryImageUrl: cleanImages[0].url })
              .where(and(eq(products.id, productId), eq(products.shopId, shopId)));
          }
        }
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Owner update product error:', err);
      res.status(500).json({ error: 'Failed to update product.' });
    }
  });

  router.delete('/products/:productId', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const productId = parseIntId(req.params['productId']);
      if (!productId) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(products)
        .where(and(eq(products.id, productId), eq(products.shopId, shopId)))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Product not found in your store.' });
        return;
      }

      // Safely preserve accounting & order history: archive instead of deleting if referenced
      const [ordRef, poRef, movRef, retRef] = await Promise.all([
        db
          .select({ id: orderItems.id })
          .from(orderItems)
          .where(and(eq(orderItems.shopId, shopId), eq(orderItems.productId, productId)))
          .limit(1),
        db
          .select({ id: purchaseOrderItems.id })
          .from(purchaseOrderItems)
          .where(and(eq(purchaseOrderItems.shopId, shopId), eq(purchaseOrderItems.productId, productId)))
          .limit(1),
        db
          .select({ id: inventoryMovements.id })
          .from(inventoryMovements)
          .where(
            and(
              eq(inventoryMovements.shopId, shopId),
              eq(inventoryMovements.productId, productId),
              ne(inventoryMovements.movementType, 'initial_stock')
            )
          )
          .limit(1),
        db
          .select({ id: returnItems.id })
          .from(returnItems)
          .where(and(eq(returnItems.shopId, shopId), eq(returnItems.productId, productId)))
          .limit(1)
      ]);

      const forceArchive = req.query['archive'] === 'true' || ordRef.length > 0 || poRef.length > 0 || movRef.length > 0 || retRef.length > 0;
      if (forceArchive) {
        await db
          .update(products)
          .set({
            isArchived: true,
            publicationStatus: 'archived',
            isAvailable: false,
            updatedAt: new Date()
          })
          .where(and(eq(products.id, productId), eq(products.shopId, shopId)));
        res.json({
          ok: true,
          archived: true,
          hasHistory: ordRef.length > 0 || poRef.length > 0 || movRef.length > 0 || retRef.length > 0,
          productId
        });
        return;
      }

      // Collect uploaded image URLs tied to this product before cascade deletion
      const [prodImgs, prodAssets] = await Promise.all([
        db
          .select({ url: productImages.url })
          .from(productImages)
          .where(and(eq(productImages.shopId, shopId), eq(productImages.productId, productId))),
        db
          .select({ assetUrl: garmentRenderAssets.assetUrl, secondaryUrl: garmentRenderAssets.secondaryUrl })
          .from(garmentRenderAssets)
          .where(and(eq(garmentRenderAssets.shopId, shopId), eq(garmentRenderAssets.productId, productId)))
      ]);

      const candidateUrls = new Set<string>();
      const uploadPrefix = `/uploads/shops/${shopId}/`;
      for (const u of [
        existing.primaryImageUrl,
        ...prodImgs.map((i) => i.url),
        ...prodAssets.flatMap((a) => [a.assetUrl, a.secondaryUrl])
      ]) {
        if (u && u.startsWith(uploadPrefix)) candidateUrls.add(u);
      }

      await db.transaction(async (tx) => {
        await tx
          .delete(inventoryMovements)
          .where(
            and(
              eq(inventoryMovements.shopId, shopId),
              eq(inventoryMovements.productId, productId),
              eq(inventoryMovements.movementType, 'initial_stock')
            )
          );
        await tx.delete(products).where(and(eq(products.id, productId), eq(products.shopId, shopId)));
      });

      // Clean up orphaned local uploaded files only if no remaining record references them
      if (candidateUrls.size > 0) {
        const [remProds, remImgs, remModels, remAssets] = await Promise.all([
          db.select({ url: products.primaryImageUrl }).from(products).where(eq(products.shopId, shopId)),
          db.select({ url: productImages.url }).from(productImages).where(eq(productImages.shopId, shopId)),
          db.select({ url640: runwayModels.image640Url, url1080: runwayModels.image1080Url }).from(runwayModels).where(eq(runwayModels.shopId, shopId)),
          db.select({ assetUrl: garmentRenderAssets.assetUrl, secondaryUrl: garmentRenderAssets.secondaryUrl }).from(garmentRenderAssets).where(eq(garmentRenderAssets.shopId, shopId))
        ]);
        const stillUsed = new Set<string>([
          ...remProds.map((r) => r.url),
          ...remImgs.map((r) => r.url),
          ...remModels.flatMap((r) => [r.url640, r.url1080]),
          ...remAssets.flatMap((r) => [r.assetUrl, r.secondaryUrl])
        ]);
        const shopUploadDir = path.resolve(UPLOADS_ROOT, 'shops', String(shopId));
        for (const u of candidateUrls) {
          if (stillUsed.has(u)) continue;
          const relName = u.slice(uploadPrefix.length);
          const filePath = path.resolve(shopUploadDir, relName);
          if (filePath.startsWith(shopUploadDir + path.sep) && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        }
      }

      res.json({ ok: true, archived: false, deletedId: productId });
    } catch (err) {
      console.error('Owner delete product error:', err);
      res.status(500).json({ error: 'Failed to delete or archive product.' });
    }
  });

  // Inline Variant Stock & Availability Control (Always records inventory_movements)
  router.patch('/variants/:variantId', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const variantId = parseIntId(req.params['variantId']);
      if (!variantId) {
        res.status(400).json({ error: 'Invalid variant ID.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const reason = typeof body['reason'] === 'string' && body['reason'].trim()
        ? body['reason'].trim().slice(0, 200)
        : 'Quick stock control adjustment';

      const updated = await db.transaction(async (tx) => {
        const [cur] = await tx
          .select()
          .from(productVariants)
          .where(and(eq(productVariants.id, variantId), eq(productVariants.shopId, shopId)))
          .for('update');

        if (!cur) return null;

        const updates: Partial<typeof productVariants.$inferInsert> = {
          updatedAt: new Date()
        };

        if (body['stockQty'] !== undefined) {
          const qty = Number(body['stockQty']);
          if (!Number.isFinite(qty) || qty < 0 || qty > 100000) {
            throw new Error('INVALID_QTY');
          }
          const targetAvail = Math.floor(qty);
          const prevOnHand =
            cur.onHandQty === 0 && cur.reservedQty === 0 && cur.stockQty > 0 ? cur.stockQty : cur.onHandQty;
          const nextOnHand = targetAvail + cur.reservedQty;
          const delta = nextOnHand - prevOnHand;

          updates.stockQty = targetAvail;
          updates.onHandQty = nextOnHand;

          if (delta !== 0) {
            await recordInventoryMovement(tx, {
              shopId,
              productId: cur.productId,
              variantId: cur.id,
              movementType: delta > 0 ? 'manual_increase' : 'manual_decrease',
              bucket: 'on_hand',
              qtyBefore: prevOnHand,
              qtyDelta: delta,
              qtyAfter: nextOnHand,
              unitCost: cur.avgCostCents || cur.costCents || 0,
              reason,
              actorUsername: req.owner!.username,
              referenceType: 'manual'
            });
          }
        }

        if (typeof body['isAvailable'] === 'boolean') {
          updates.isAvailable = body['isAvailable'];
        }

        const [row] = await tx
          .update(productVariants)
          .set(updates)
          .where(and(eq(productVariants.id, variantId), eq(productVariants.shopId, shopId)))
          .returning();
        return row;
      });

      if (!updated) {
        res.status(404).json({ error: 'Variant not found in your store.' });
        return;
      }

      res.json({ ok: true, variant: updated });
    } catch (err) {
      if (err instanceof Error && err.message === 'INVALID_QTY') {
        res.status(400).json({ error: 'Stock quantity must be a non-negative number.' });
        return;
      }
      console.error('Variant stock update error:', err);
      res.status(500).json({ error: 'Failed to update stock.' });
    }
  });

  // Owner Orders & Private Profit View
  router.get('/orders', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const [meta, orderRows] = await Promise.all([
        getShopCurrencyMeta(shopId),
        db
          .select()
          .from(orders)
          .where(eq(orders.shopId, shopId))
          .orderBy(desc(orders.createdAt))
          .limit(200)
      ]);

      const orderIds = orderRows.map((o) => o.id);
      const itemRows =
        orderIds.length > 0
          ? await db
              .select()
              .from(orderItems)
              .where(and(eq(orderItems.shopId, shopId), inArray(orderItems.orderId, orderIds)))
          : [];

      const itemsByOrder = new Map<number, typeof itemRows>();
      for (const it of itemRows) {
        const arr = itemsByOrder.get(it.orderId) || [];
        arr.push(it);
        itemsByOrder.set(it.orderId, arr);
      }

      const toAmt = (v: number) => Number((v / meta.factor).toFixed(meta.decimals));

      res.json({
        orders: orderRows.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          status: o.status === 'dispatched' ? 'shipped' : o.status,
          customerFullName: o.customerFullName,
          customerPhone: o.customerPhone,
          governorate: o.governorate,
          city: o.city,
          address: o.address,
          notes: o.notes,
          totalQuantity: o.totalQuantity,
          discount: toAmt(o.discountCents || 0),
          deliveryFee: toAmt(o.deliveryFeeCents || 0),
          totalAmount: toAmt(o.totalAmountCents),
          totalCost: typeof o.totalCostCents === 'number' ? toAmt(o.totalCostCents) : null,
          paymentMethod: o.paymentMethod || 'cod',
          paymentStatus: o.paymentStatus || 'unpaid',
          paidAmount: toAmt(o.paidAmountCents || 0),
          fulfillmentStatus: o.fulfillmentStatus || 'reserved',
          sourceChannel: o.sourceChannel || 'storefront',
          currency: o.currency || meta.currency,
          baghdadTime: o.baghdadTime,
          emailDelivered: o.emailDelivered,
          createdAt: o.createdAt.toISOString(),
          items: (itemsByOrder.get(o.id) || []).map((it) => ({
            id: it.id,
            productId: it.productId,
            variantId: it.variantId,
            sku: it.sku,
            productName: it.productName,
            sizeLabel: it.sizeLabel,
            colorName: it.colorName,
            quantity: it.quantity,
            unitPrice: toAmt(it.unitPriceCents),
            unitCost: typeof it.unitCostCents === 'number' ? toAmt(it.unitCostCents) : null,
            lineTotal: toAmt(it.lineTotalCents)
          }))
        }))
      });
    } catch (err) {
      console.error('Owner orders load error:', err);
      res.status(500).json({ error: 'Failed to load orders.' });
    }
  });

  router.patch('/orders/:orderId', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const orderId = parseIntId(req.params['orderId']);
      const body = (req.body || {}) as Record<string, unknown>;
      const rawStatus = typeof body['status'] === 'string' ? body['status'].trim() : '';
      const nextStatus = (rawStatus === 'dispatched' ? 'shipped' : rawStatus) as
        | 'pending'
        | 'confirmed'
        | 'processing'
        | 'shipped'
        | 'delivered'
        | 'cancelled';

      if (
        !orderId ||
        !['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].includes(nextStatus)
      ) {
        res.status(400).json({ error: 'Invalid order status update.' });
        return;
      }

      const out = await db.transaction(async (tx) =>
        transitionOrderLifecycle(tx, {
          shopId,
          orderId,
          nextStatus,
          actorUsername: req.owner!.username,
          markPaid: body['markPaid'] === true,
          paymentMethod: typeof body['paymentMethod'] === 'string' ? body['paymentMethod'] : undefined,
          accountId: parseIntId(body['accountId']) || undefined
        })
      );

      res.json({ ok: true, status: out.status, totalCostCents: out.totalCostCents });
    } catch (err) {
      if (err instanceof Error && err.message === 'ORDER_NOT_FOUND') {
        res.status(404).json({ error: 'Order not found in your store.' });
        return;
      }
      if (err instanceof Error && err.message === 'CANNOT_REOPEN_CANCELLED') {
        res.status(409).json({ error: 'Cancelled orders cannot be reopened.' });
        return;
      }
      if (err instanceof Error && err.message === 'USE_RETURNS_FOR_FULFILLED_ORDER') {
        res.status(409).json({ error: 'Shipped or delivered orders must be processed via Returns.' });
        return;
      }
      console.error('Owner order status update error:', err);
      res.status(500).json({ error: 'Failed to update order status.' });
    }
  });

  // Owner Customers CRM (Strictly scoped to shopId)
  router.get('/customers', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const [meta, rows] = await Promise.all([
        getShopCurrencyMeta(shopId),
        db
          .select()
          .from(customers)
          .where(eq(customers.shopId, shopId))
          .orderBy(desc(customers.lastOrderAt))
          .limit(200)
      ]);

      res.json({
        customers: rows.map((c) => ({
          id: c.id,
          fullName: c.fullName,
          phone: c.normalizedPhone,
          governorate: c.governorate,
          city: c.city,
          lastAddress: c.lastAddress,
          orderCount: c.orderCount,
          totalSpent: Number((c.totalSpentCents / meta.factor).toFixed(meta.decimals)),
          lastOrderAt: c.lastOrderAt.toISOString()
        }))
      });
    } catch (err) {
      console.error('Owner customers load error:', err);
      res.status(500).json({ error: 'Failed to load customers.' });
    }
  });

  // Virtual Fashion Runway & Garment Render Assets Management
  router.get('/runway', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const [models, pins, assets] = await Promise.all([
        db
          .select()
          .from(runwayModels)
          .where(eq(runwayModels.shopId, shopId))
          .orderBy(asc(runwayModels.modelIndex)),
        db
          .select()
          .from(runwayPins)
          .where(eq(runwayPins.shopId, shopId))
          .orderBy(asc(runwayPins.pinNumber)),
        db
          .select()
          .from(garmentRenderAssets)
          .where(eq(garmentRenderAssets.shopId, shopId))
          .orderBy(desc(garmentRenderAssets.createdAt))
      ]);

      res.json({ models, pins, renderAssets: assets });
    } catch (err) {
      console.error('Owner runway load error:', err);
      res.status(500).json({ error: 'Failed to load runway configuration.' });
    }
  });

  router.post('/runway/models', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const body = (req.body || {}) as Record<string, unknown>;
      const name = typeof body['name'] === 'string' ? body['name'].trim().slice(0, 80) : '';
      const subtitle = typeof body['subtitle'] === 'string' ? body['subtitle'].trim().slice(0, 80) : '';
      const description = typeof body['description'] === 'string' ? body['description'].trim().slice(0, 260) : '';
      const img = sanitizePublicAssetUrl(
        typeof body['imageUrl'] === 'string' ? body['imageUrl'] : ''
      );
      const originalImg = sanitizePublicAssetUrl(
        typeof body['originalImageUrl'] === 'string' ? body['originalImageUrl'] : ''
      );
      const cutoutImg = sanitizePublicAssetUrl(
        typeof body['cutoutImageUrl'] === 'string' ? body['cutoutImageUrl'] : ''
      );
      const requestedMode = body['activeImageMode'] === 'cutout' ? 'cutout' : 'original';

      if (!name || !img) {
        res.status(400).json({ error: 'Model look name and valid image URL are required.' });
        return;
      }

      const resolvedOriginalUrl = originalImg || (requestedMode === 'original' ? img : '');
      const resolvedCutoutUrl = cutoutImg || (requestedMode === 'cutout' ? img : '');
      const activeMode =
        requestedMode === 'cutout' && resolvedCutoutUrl
          ? 'cutout'
          : resolvedOriginalUrl
          ? 'original'
          : requestedMode;
      const activeUrl =
        activeMode === 'cutout' && resolvedCutoutUrl
          ? resolvedCutoutUrl
          : resolvedOriginalUrl || img;

      const existingModels = await db
        .select({ modelIndex: runwayModels.modelIndex })
        .from(runwayModels)
        .where(eq(runwayModels.shopId, shopId));
      const nextIdx =
        existingModels.reduce((max, m) => Math.max(max, m.modelIndex), -1) + 1;

      const [created] = await db
        .insert(runwayModels)
        .values({
          shopId,
          modelIndex: nextIdx,
          code: String(nextIdx + 1).padStart(2, '0'),
          name,
          subtitle: subtitle || `Model ${String(nextIdx + 1).padStart(2, '0')}`,
          description,
          image640Url: activeUrl,
          image1080Url: activeUrl,
          originalImageUrl: resolvedOriginalUrl,
          cutoutImageUrl: resolvedCutoutUrl,
          activeImageMode: activeMode,
          isActive: true
        })
        .returning();

      res.status(201).json({ ok: true, model: created });
    } catch (err) {
      console.error('Create runway model error:', err);
      res.status(500).json({ error: 'Failed to add runway model.' });
    }
  });

  router.patch('/runway/models/:modelId', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const modelId = parseIntId(req.params['modelId']);
      if (!modelId) {
        res.status(400).json({ error: 'Invalid runway model ID.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(runwayModels)
        .where(and(eq(runwayModels.id, modelId), eq(runwayModels.shopId, shopId)))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Runway model not found in your store.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const nextMode = body['activeImageMode'] === 'cutout' ? 'cutout' : body['activeImageMode'] === 'original' ? 'original' : null;
      const nextCutout = typeof body['cutoutImageUrl'] === 'string' ? sanitizePublicAssetUrl(body['cutoutImageUrl']) : '';

      const updatedCutoutUrl = nextCutout || existing.cutoutImageUrl;
      const updatedOriginalUrl = existing.originalImageUrl || existing.image1080Url;

      let targetMode = existing.activeImageMode === 'cutout' ? 'cutout' : 'original';
      if (nextMode === 'original') {
        if (!updatedOriginalUrl) {
          res.status(400).json({ error: 'No original image is stored for this runway model.' });
          return;
        }
        targetMode = 'original';
      } else if (nextMode === 'cutout') {
        if (!updatedCutoutUrl) {
          res.status(400).json({ error: 'No transparent cutout image is stored for this runway model.' });
          return;
        }
        targetMode = 'cutout';
      } else if (nextCutout) {
        targetMode = 'cutout';
      }

      const activeUrl =
        targetMode === 'cutout' && updatedCutoutUrl
          ? updatedCutoutUrl
          : updatedOriginalUrl || existing.image1080Url;

      const [updated] = await db
        .update(runwayModels)
        .set({
          image640Url: activeUrl,
          image1080Url: activeUrl,
          originalImageUrl: updatedOriginalUrl,
          cutoutImageUrl: updatedCutoutUrl,
          activeImageMode: targetMode
        })
        .where(and(eq(runwayModels.id, modelId), eq(runwayModels.shopId, shopId)))
        .returning();

      res.json({ ok: true, model: updated });
    } catch (err) {
      console.error('Update runway model image mode error:', err);
      res.status(500).json({ error: 'Failed to update runway model.' });
    }
  });

  router.delete('/runway/models/:modelId', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const modelId = parseIntId(req.params['modelId']);
      if (!modelId) {
        res.status(400).json({ error: 'Invalid runway model ID.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(runwayModels)
        .where(and(eq(runwayModels.id, modelId), eq(runwayModels.shopId, shopId)))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Runway model not found in your store.' });
        return;
      }

      const modelAssets = await db
        .select({
          assetUrl: garmentRenderAssets.assetUrl,
          secondaryUrl: garmentRenderAssets.secondaryUrl
        })
        .from(garmentRenderAssets)
        .where(and(eq(garmentRenderAssets.shopId, shopId), eq(garmentRenderAssets.runwayModelId, modelId)));

      const uploadPrefix = `/uploads/shops/${shopId}/`;
      const candidateUrls = new Set<string>();
      for (const u of [
        existing.image640Url,
        existing.image1080Url,
        existing.originalImageUrl,
        existing.cutoutImageUrl,
        ...modelAssets.flatMap((a) => [a.assetUrl, a.secondaryUrl])
      ]) {
        if (u && u.startsWith(uploadPrefix)) candidateUrls.add(u);
      }

      await db
        .delete(runwayModels)
        .where(and(eq(runwayModels.id, modelId), eq(runwayModels.shopId, shopId)));

      if (candidateUrls.size > 0) {
        const [remProds, remImgs, remModels, remAssets] = await Promise.all([
          db.select({ url: products.primaryImageUrl }).from(products).where(eq(products.shopId, shopId)),
          db.select({ url: productImages.url }).from(productImages).where(eq(productImages.shopId, shopId)),
          db
            .select({
              url640: runwayModels.image640Url,
              url1080: runwayModels.image1080Url,
              orig: runwayModels.originalImageUrl,
              cutout: runwayModels.cutoutImageUrl
            })
            .from(runwayModels)
            .where(eq(runwayModels.shopId, shopId)),
          db
            .select({ assetUrl: garmentRenderAssets.assetUrl, secondaryUrl: garmentRenderAssets.secondaryUrl })
            .from(garmentRenderAssets)
            .where(eq(garmentRenderAssets.shopId, shopId))
        ]);
        const stillUsed = new Set<string>([
          ...remProds.map((r) => r.url),
          ...remImgs.map((r) => r.url),
          ...remModels.flatMap((r) => [r.url640, r.url1080, r.orig, r.cutout]),
          ...remAssets.flatMap((r) => [r.assetUrl, r.secondaryUrl])
        ]);
        const shopUploadDir = path.resolve(UPLOADS_ROOT, 'shops', String(shopId));
        const unusedUrls: string[] = [];
        for (const u of candidateUrls) {
          if (stillUsed.has(u)) continue;
          unusedUrls.push(u);
          const relName = u.slice(uploadPrefix.length);
          const filePath = path.resolve(shopUploadDir, relName);
          if (filePath.startsWith(shopUploadDir + path.sep) && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        }
        await deletePersistedMediaByUrls(unusedUrls);
      }

      res.json({ ok: true, deletedModelId: modelId });
    } catch (err) {
      console.error('Delete runway model error:', err);
      res.status(500).json({ error: 'Failed to delete runway model.' });
    }
  });

  router.put('/runway/models/:modelId/pins', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const modelId = parseIntId(req.params['modelId']);
      if (!modelId) {
        res.status(400).json({ error: 'Invalid model ID.' });
        return;
      }

      const [modelRow] = await db
        .select({ id: runwayModels.id })
        .from(runwayModels)
        .where(and(eq(runwayModels.id, modelId), eq(runwayModels.shopId, shopId)))
        .limit(1);

      if (!modelRow) {
        res.status(404).json({ error: 'Runway model not found in your store.' });
        return;
      }

      const rawPins = Array.isArray((req.body as Record<string, unknown>)?.['pins'])
        ? ((req.body as Record<string, unknown>)['pins'] as Array<Record<string, unknown>>)
        : [];

      const requestedProdIds = rawPins
        .map((p) => parseIntId(p['productId']))
        .filter((id): id is number => id !== null);

      const validProdIds = new Set<number>();
      if (requestedProdIds.length > 0) {
        const ownedProds = await db
          .select({ id: products.id })
          .from(products)
          .where(and(eq(products.shopId, shopId), inArray(products.id, requestedProdIds)));
        ownedProds.forEach((p) => validProdIds.add(p.id));
      }

      await db.transaction(async (tx) => {
        await tx
          .delete(runwayPins)
          .where(and(eq(runwayPins.shopId, shopId), eq(runwayPins.runwayModelId, modelId)));

        const toInsert = rawPins
          .map((p, idx) => {
            const productId = parseIntId(p['productId']);
            if (!productId || !validProdIds.has(productId)) return null;
            return {
              shopId,
              runwayModelId: modelId,
              productId,
              pinNumber: idx + 1,
              posX: Math.max(5, Math.min(95, Math.round(Number(p['posX']) || 50))),
              posY: Math.max(5, Math.min(95, Math.round(Number(p['posY']) || 50)))
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        if (toInsert.length > 0) {
          await tx.insert(runwayPins).values(toInsert);
        }
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Update runway pins error:', err);
      res.status(500).json({ error: 'Failed to update runway pins.' });
    }
  });

  router.post('/runway/assets', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const body = (req.body || {}) as Record<string, unknown>;
      const productId = parseIntId(body['productId']);
      const runwayModelId = parseIntId(body['runwayModelId']);
      const variantId = parseIntId(body['variantId']);
      const rawType = String(body['assetType'] || '').trim();
      const allowedTypes = ['on_model_photo', 'ai_preview', 'garment_flat'];
      if (!allowedTypes.includes(rawType)) {
        res.status(400).json({
          error: 'Display mode must be Image on Model (on_model_photo), Smart Display (ai_preview), or Clothing Image Only (garment_flat).'
        });
        return;
      }
      const assetType = rawType;
      let colorName = typeof body['colorName'] === 'string' ? body['colorName'].trim().slice(0, 40) : '';
      const assetUrl = sanitizePublicAssetUrl(
        typeof body['assetUrl'] === 'string' ? body['assetUrl'] : ''
      );
      const secondaryUrl = sanitizePublicAssetUrl(
        typeof body['secondaryUrl'] === 'string' ? body['secondaryUrl'] : ''
      );
      const caption = typeof body['caption'] === 'string' ? body['caption'].trim().slice(0, 160) : '';

      if (!productId || !assetUrl) {
        res.status(400).json({ error: 'Valid productId and assetUrl are required.' });
        return;
      }

      const [ownedProd] = await db
        .select({ id: products.id, slug: products.slug, primaryImageUrl: products.primaryImageUrl })
        .from(products)
        .where(and(eq(products.id, productId), eq(products.shopId, shopId)))
        .limit(1);

      if (!ownedProd) {
        res.status(404).json({ error: 'Product not found in your store.' });
        return;
      }

      if (variantId) {
        const [ownedVar] = await db
          .select({ id: productVariants.id, colorName: productVariants.colorName })
          .from(productVariants)
          .where(
            and(
              eq(productVariants.id, variantId),
              eq(productVariants.productId, productId),
              eq(productVariants.shopId, shopId)
            )
          )
          .limit(1);
        if (!ownedVar) {
          res.status(404).json({ error: 'Product variant not found in your store.' });
          return;
        }
        if (!colorName) colorName = ownedVar.colorName;
      }

      if (runwayModelId) {
        const [ownedModel] = await db
          .select({ id: runwayModels.id })
          .from(runwayModels)
          .where(and(eq(runwayModels.id, runwayModelId), eq(runwayModels.shopId, shopId)))
          .limit(1);
        if (!ownedModel) {
          res.status(404).json({ error: 'Runway model not found in your store.' });
          return;
        }
      }

      const [asset] = await db
        .insert(garmentRenderAssets)
        .values({
          shopId,
          productId,
          runwayModelId: runwayModelId || null,
          variantId: variantId || null,
          colorName,
          assetType,
          assetUrl,
          secondaryUrl: secondaryUrl || ownedProd.primaryImageUrl,
          caption,
          visibleProductSlugsJson: JSON.stringify([ownedProd.slug]),
          status: 'ready'
        })
        .returning();

      res.status(201).json({ ok: true, asset });
    } catch (err) {
      console.error('Create render asset error:', err);
      res.status(500).json({ error: 'Failed to save virtual fashion render asset.' });
    }
  });

  router.delete('/runway/assets/:assetId', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const assetId = parseIntId(req.params['assetId']);
      if (!assetId) {
        res.status(400).json({ error: 'Invalid display asset ID.' });
        return;
      }

      const deleted = await db
        .delete(garmentRenderAssets)
        .where(and(eq(garmentRenderAssets.id, assetId), eq(garmentRenderAssets.shopId, shopId)))
        .returning({ id: garmentRenderAssets.id });

      if (deleted.length === 0) {
        res.status(404).json({ error: 'Display asset not found in your store.' });
        return;
      }

      res.json({ ok: true });
    } catch (err) {
      console.error('Delete render asset error:', err);
      res.status(500).json({ error: 'Failed to delete display asset.' });
    }
  });

  router.post('/runway/try-on', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const body = (req.body || {}) as Record<string, unknown>;
      const productId = parseIntId(body['productId']);
      const runwayModelId = parseIntId(body['runwayModelId']);
      const variantId = parseIntId(body['variantId']);
      const saveAsset = body['saveAsset'] !== false;
      let colorName = typeof body['colorName'] === 'string' ? body['colorName'].trim().slice(0, 40) : '';
      const requestedGarmentUrl = sanitizePublicAssetUrl(
        typeof body['garmentImageUrl'] === 'string' ? body['garmentImageUrl'] : ''
      );
      const captionInput = typeof body['caption'] === 'string' ? body['caption'].trim().slice(0, 160) : '';

      if (!productId || !runwayModelId) {
        res.status(400).json({ error: 'Both a product and a runway model must be selected for AI Virtual Try-On.' });
        return;
      }

      const [ownedProd] = await db
        .select()
        .from(products)
        .where(and(eq(products.id, productId), eq(products.shopId, shopId)))
        .limit(1);

      if (!ownedProd) {
        res.status(404).json({ error: 'Product not found in your store.' });
        return;
      }

      const [ownedModel] = await db
        .select()
        .from(runwayModels)
        .where(and(eq(runwayModels.id, runwayModelId), eq(runwayModels.shopId, shopId)))
        .limit(1);

      if (!ownedModel) {
        res.status(404).json({ error: 'Runway model not found in your store.' });
        return;
      }

      let validVariantId: number | null = null;
      if (variantId) {
        const [ownedVar] = await db
          .select({ id: productVariants.id, colorName: productVariants.colorName })
          .from(productVariants)
          .where(
            and(
              eq(productVariants.id, variantId),
              eq(productVariants.productId, productId),
              eq(productVariants.shopId, shopId)
            )
          )
          .limit(1);
        if (!ownedVar) {
          res.status(404).json({ error: 'Selected variant not found in your store.' });
          return;
        }
        validVariantId = ownedVar.id;
        if (!colorName) colorName = ownedVar.colorName;
      }

      let garmentImageUrl = requestedGarmentUrl;
      if (!garmentImageUrl && validVariantId) {
        const [varImg] = await db
          .select({ url: productImages.url })
          .from(productImages)
          .where(
            and(
              eq(productImages.shopId, shopId),
              eq(productImages.productId, productId),
              eq(productImages.variantId, validVariantId)
            )
          )
          .orderBy(asc(productImages.sortOrder))
          .limit(1);
        if (varImg?.url) garmentImageUrl = varImg.url;
      }
      if (!garmentImageUrl && colorName) {
        const prodImgs = await db
          .select({ url: productImages.url, colorName: productImages.colorName })
          .from(productImages)
          .where(and(eq(productImages.shopId, shopId), eq(productImages.productId, productId)))
          .orderBy(asc(productImages.sortOrder));
        const colorMatch = prodImgs.find(
          (im) => im.colorName.trim().toLowerCase() === colorName.toLowerCase()
        );
        if (colorMatch?.url) garmentImageUrl = colorMatch.url;
      }
      if (!garmentImageUrl) {
        garmentImageUrl = ownedProd.primaryImageUrl;
      }

      const modelImageUrl = ownedModel.image1080Url || ownedModel.image640Url;
      const result = await generateVirtualTryOnPreview({
        shopId,
        modelImageUrl,
        garmentImageUrl,
        productName: ownedProd.name,
        categorySlug: ownedProd.categorySlug,
        colorName,
        modelName: ownedModel.name
      });

      const finalCaption =
        captionInput ||
        `Model ${ownedModel.code} wearing ${ownedProd.name}${colorName ? ` (${colorName})` : ''}`.slice(0, 160);

      let savedAsset = null;
      if (saveAsset) {
        const [inserted] = await db
          .insert(garmentRenderAssets)
          .values({
            shopId,
            productId,
            runwayModelId,
            variantId: validVariantId,
            colorName,
            assetType: 'on_model_photo',
            assetUrl: result.url,
            secondaryUrl: garmentImageUrl,
            caption: finalCaption,
            visibleProductSlugsJson: JSON.stringify([ownedProd.slug]),
            status: 'ready'
          })
          .returning();
        savedAsset = inserted;
      }

      res.status(201).json({
        ok: true,
        previewUrl: result.url,
        garmentImageUrl,
        modelUsed: result.modelUsed,
        asset: savedAsset
      });
    } catch (err) {
      if (err instanceof VirtualTryOnError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      console.error('AI Virtual Try-On route error:', err);
      res.status(500).json({ error: 'AI Virtual Try-On failed unexpectedly.' });
    }
  });

  return router;
}
