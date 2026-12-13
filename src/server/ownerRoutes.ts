import express from 'express';
import type { Response } from 'express';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  customers,
  garmentRenderAssets,
  orderItems,
  orders,
  productImages,
  products,
  productVariants,
  runwayModels,
  runwayPins,
  shopAccounts,
  shopCategories,
  shops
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
import { sanitizePublicAssetUrl, saveShopMediaDataUrl } from './mediaUpload.ts';
import { ensureFlagshipSeeded } from './seedFlagship.ts';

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

  router.get('/me', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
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
          currency: shop.currency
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

  // Overview KPIs (Strictly scoped to req.owner.shopId)
  router.get('/overview', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const [meta, prodRows, varRows, orderRows, custRows] = await Promise.all([
        getShopCurrencyMeta(shopId),
        db
          .select({
            id: products.id,
            publicationStatus: products.publicationStatus,
            isAvailable: products.isAvailable
          })
          .from(products)
          .where(eq(products.shopId, shopId)),
        db
          .select({
            stockQty: productVariants.stockQty,
            isAvailable: productVariants.isAvailable
          })
          .from(productVariants)
          .where(eq(productVariants.shopId, shopId)),
        db
          .select({
            status: orders.status,
            totalAmountCents: orders.totalAmountCents,
            totalCostCents: orders.totalCostCents
          })
          .from(orders)
          .where(eq(orders.shopId, shopId)),
        db
          .select({ id: customers.id })
          .from(customers)
          .where(eq(customers.shopId, shopId))
      ]);

      const activeOrders = orderRows.filter((o) => o.status !== 'cancelled');
      const totalRevenueCents = activeOrders.reduce((s, o) => s + o.totalAmountCents, 0);
      const trackedCostOrders = activeOrders.filter((o) => typeof o.totalCostCents === 'number');
      const totalCostCents = trackedCostOrders.reduce((s, o) => s + (o.totalCostCents || 0), 0);

      res.json({
        overview: {
          totalProducts: prodRows.length,
          publishedProducts: prodRows.filter((p) => p.publicationStatus === 'published' && p.isAvailable).length,
          totalVariants: varRows.length,
          lowStockVariants: varRows.filter((v) => v.isAvailable && v.stockQty > 0 && v.stockQty <= 3).length,
          outOfStockVariants: varRows.filter((v) => !v.isAvailable || v.stockQty === 0).length,
          totalOrders: orderRows.length,
          totalCustomers: custRows.length,
          totalRevenue: Number((totalRevenueCents / meta.factor).toFixed(meta.decimals)),
          totalTrackedCost: Number((totalCostCents / meta.factor).toFixed(meta.decimals)),
          estimatedProfit:
            trackedCostOrders.length > 0
              ? Number(
                  (
                    (trackedCostOrders.reduce((s, o) => s + o.totalAmountCents, 0) - totalCostCents) /
                    meta.factor
                  ).toFixed(meta.decimals)
                )
              : null
        }
      });
    } catch (err) {
      console.error('Owner overview failed:', err);
      res.status(500).json({ error: 'Failed to load store analytics.' });
    }
  });

  // Upload product/model image confined to this shopId
  router.post('/media', (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const body = (req.body || {}) as Record<string, unknown>;
      const dataUrl = typeof body['dataUrl'] === 'string' ? body['dataUrl'] : '';
      if (!dataUrl) {
        res.status(400).json({ error: 'Image dataUrl is required.' });
        return;
      }
      const saved = saveShopMediaDataUrl(shopId, dataUrl);
      res.status(201).json({ ok: true, url: saved.url, mime: saved.mime });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to upload image.';
      res.status(400).json({ error: msg });
    }
  });

  // Owner Products CRUD (Includes private wholesaleCostCents & full variant stock)
  router.get('/products', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const [meta, cats, prodRows, imgRows, varRows] = await Promise.all([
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
          .orderBy(asc(productVariants.sortOrder), asc(productVariants.id))
      ]);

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

      res.json({
        categories: cats,
        products: prodRows.map((p) => {
          const pVars = varsByProd.get(p.id) || [];
          const pImgs = imgsByProd.get(p.id) || [];
          return {
            id: p.id,
            slug: p.slug,
            sku: p.sku,
            name: p.name,
            nameAr: p.nameAr || '',
            nameKu: p.nameKu || '',
            categorySlug: p.categorySlug,
            subCategory: p.subCategory,
            badge: p.badge,
            description: p.description,
            descriptionAr: p.descriptionAr || '',
            descriptionKu: p.descriptionKu || '',
            sellingPrice: Number((p.sellingPriceCents / meta.factor).toFixed(meta.decimals)),
            wholesaleCost:
              typeof p.wholesaleCostCents === 'number'
                ? Number((p.wholesaleCostCents / meta.factor).toFixed(meta.decimals))
                : null,
            primaryImageUrl: p.primaryImageUrl,
            images: pImgs.map((im) => ({
              id: im.id,
              url: im.url,
              colorName: im.colorName,
              altText: im.altText,
              isPrimary: im.isPrimary
            })),
            variants: pVars.map((v) => ({
              id: v.id,
              sizeLabel: v.sizeLabel,
              colorName: v.colorName,
              colorHex: v.colorHex,
              variantSku: v.variantSku,
              stockQty: v.stockQty,
              isAvailable: v.isAvailable
            })),
            isAvailable: p.isAvailable,
            publicationStatus: p.publicationStatus,
            totalStock: pVars.reduce((s, v) => s + (v.isAvailable ? v.stockQty : 0), 0),
            updatedAt: p.updatedAt.toISOString()
          };
        })
      });
    } catch (err) {
      console.error('Owner products fetch error:', err);
      res.status(500).json({ error: 'Failed to load store products.' });
    }
  });

  router.post('/products', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const body = (req.body || {}) as Record<string, unknown>;

      const name = typeof body['name'] === 'string' ? body['name'].trim().slice(0, 120) : '';
      const nameAr = typeof body['nameAr'] === 'string' ? body['nameAr'].trim().slice(0, 140) : '';
      const nameKu = typeof body['nameKu'] === 'string' ? body['nameKu'].trim().slice(0, 140) : '';
      const skuRaw = typeof body['sku'] === 'string' ? body['sku'].trim().slice(0, 48) : '';
      const categorySlug = slugify(typeof body['categorySlug'] === 'string' ? body['categorySlug'] : 'more') || 'more';
      const subCategory = typeof body['subCategory'] === 'string' ? body['subCategory'].trim().slice(0, 80) : '';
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
          const url =
            typeof im === 'string'
              ? sanitizePublicAssetUrl(im)
              : im && typeof im === 'object' && typeof (im as Record<string, unknown>)['url'] === 'string'
              ? sanitizePublicAssetUrl(String((im as Record<string, unknown>)['url']))
              : '';
          const colorName =
            im && typeof im === 'object' && typeof (im as Record<string, unknown>)['colorName'] === 'string'
              ? String((im as Record<string, unknown>)['colorName']).trim().slice(0, 40)
              : '';
          return url ? { url, colorName } : null;
        })
        .filter((x): x is { url: string; colorName: string } => x !== null)
        .slice(0, 12);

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
        stockQty: number;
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
        const varAvail = r['isAvailable'] !== false;
        const key = `${sizeLabel.toLowerCase()}::${colorName.toLowerCase()}`;
        if (seenVarKey.has(key)) continue;
        seenVarKey.add(key);
        cleanVariants.push({ sizeLabel, colorName, colorHex, stockQty, isAvailable: varAvail });
      }

      if (cleanVariants.length === 0) {
        res.status(400).json({ error: 'At least one valid size and color variant is required.' });
        return;
      }

      const baseSlug = slugify(name) || `item-${Date.now()}`;
      const uniqueSuffix = Date.now().toString(36).slice(-4);
      const slug = `${baseSlug}-${uniqueSuffix}`;
      const sku = skuRaw || `SKU-${uniqueSuffix.toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;

      const created = await db.transaction(async (tx) => {
        // Ensure category exists for this shop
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
            name,
            nameAr,
            nameKu,
            categorySlug,
            subCategory,
            brandLabel: req.owner!.shopName,
            badge,
            description,
            descriptionAr,
            descriptionKu,
            sellingPriceCents: Math.round(sellingPriceNum * meta.factor),
            wholesaleCostCents:
              wholesalePriceNum !== null ? Math.round(wholesalePriceNum * meta.factor) : null,
            primaryImageUrl,
            isAvailable,
            publicationStatus,
            sortOrder: 0
          })
          .returning();

        const imagesToInsert =
          cleanImages.length > 0 ? cleanImages : [{ url: primaryImageUrl, colorName: '' }];
        await tx.insert(productImages).values(
          imagesToInsert.map((im, idx) => ({
            shopId,
            productId: prod.id,
            url: im.url,
            colorName: im.colorName,
            altText: name,
            sortOrder: idx,
            isPrimary: idx === 0
          }))
        );

        await tx.insert(productVariants).values(
          cleanVariants.map((v, idx) => ({
            shopId,
            productId: prod.id,
            sizeLabel: v.sizeLabel,
            colorName: v.colorName,
            colorHex: v.colorHex,
            variantSku: `${sku}-${v.sizeLabel.replace(/\s+/g, '')}-${idx + 1}`,
            stockQty: v.stockQty,
            isAvailable: v.isAvailable,
            sortOrder: idx
          }))
        );

        return prod;
      });

      res.status(201).json({ ok: true, productId: created.id, slug: created.slug });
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
      if (typeof body['categorySlug'] === 'string' && body['categorySlug'].trim()) {
        updates.categorySlug = slugify(body['categorySlug']) || existing.categorySlug;
      }
      if (typeof body['subCategory'] === 'string') {
        updates.subCategory = body['subCategory'].trim().slice(0, 80);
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
      if (typeof body['isAvailable'] === 'boolean') {
        updates.isAvailable = body['isAvailable'];
      }
      if (
        body['publicationStatus'] === 'draft' ||
        body['publicationStatus'] === 'published' ||
        body['publicationStatus'] === 'archived'
      ) {
        updates.publicationStatus = body['publicationStatus'];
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

        if (Array.isArray(body['images'])) {
          const cleanImages = body['images']
            .map((im) => {
              const url =
                typeof im === 'string'
                  ? sanitizePublicAssetUrl(im)
                  : im && typeof im === 'object' && typeof (im as Record<string, unknown>)['url'] === 'string'
                  ? sanitizePublicAssetUrl(String((im as Record<string, unknown>)['url']))
                  : '';
              const colorName =
                im && typeof im === 'object' && typeof (im as Record<string, unknown>)['colorName'] === 'string'
                  ? String((im as Record<string, unknown>)['colorName']).trim().slice(0, 40)
                  : '';
              return url ? { url, colorName } : null;
            })
            .filter((x): x is { url: string; colorName: string } => x !== null)
            .slice(0, 12);

          if (cleanImages.length > 0) {
            await tx
              .delete(productImages)
              .where(and(eq(productImages.productId, productId), eq(productImages.shopId, shopId)));
            await tx.insert(productImages).values(
              cleanImages.map((im, idx) => ({
                shopId,
                productId,
                url: im.url,
                colorName: im.colorName,
                altText: updates.name || existing.name,
                sortOrder: idx,
                isPrimary: idx === 0
              }))
            );
            if (!updates.primaryImageUrl) {
              await tx
                .update(products)
                .set({ primaryImageUrl: cleanImages[0].url })
                .where(and(eq(products.id, productId), eq(products.shopId, shopId)));
            }
          }
        }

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
            const stockQty = Math.max(0, Math.min(100000, Math.floor(Number(r['stockQty']) || 0)));
            const varAvail = r['isAvailable'] !== false;

            if (vid) {
              await tx
                .update(productVariants)
                .set({
                  sizeLabel,
                  colorName,
                  colorHex,
                  stockQty,
                  isAvailable: varAvail,
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(productVariants.id, vid),
                    eq(productVariants.productId, productId),
                    eq(productVariants.shopId, shopId)
                  )
                );
            } else {
              await tx
                .insert(productVariants)
                .values({
                  shopId,
                  productId,
                  sizeLabel,
                  colorName,
                  colorHex,
                  variantSku: `${updates.sku || existing.sku}-${sizeLabel.replace(/\s+/g, '')}-${idx + 1}`,
                  stockQty,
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
                    stockQty,
                    isAvailable: varAvail,
                    updatedAt: new Date()
                  }
                });
            }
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

      const deleted = await db
        .delete(products)
        .where(and(eq(products.id, productId), eq(products.shopId, shopId)))
        .returning({ id: products.id });

      if (deleted.length === 0) {
        res.status(404).json({ error: 'Product not found in your store.' });
        return;
      }

      res.json({ ok: true, deletedId: productId });
    } catch (err) {
      console.error('Owner delete product error:', err);
      res.status(500).json({ error: 'Failed to delete product.' });
    }
  });

  // Inline Variant Stock & Availability Control
  router.patch('/variants/:variantId', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const variantId = parseIntId(req.params['variantId']);
      if (!variantId) {
        res.status(400).json({ error: 'Invalid variant ID.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const updates: Partial<typeof productVariants.$inferInsert> = {
        updatedAt: new Date()
      };

      if (body['stockQty'] !== undefined) {
        const qty = Number(body['stockQty']);
        if (!Number.isFinite(qty) || qty < 0 || qty > 100000) {
          res.status(400).json({ error: 'Stock quantity must be a non-negative number.' });
          return;
        }
        updates.stockQty = Math.floor(qty);
      }

      if (typeof body['isAvailable'] === 'boolean') {
        updates.isAvailable = body['isAvailable'];
      }

      const updated = await db
        .update(productVariants)
        .set(updates)
        .where(and(eq(productVariants.id, variantId), eq(productVariants.shopId, shopId)))
        .returning();

      if (updated.length === 0) {
        res.status(404).json({ error: 'Variant not found in your store.' });
        return;
      }

      res.json({ ok: true, variant: updated[0] });
    } catch (err) {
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
          .limit(120)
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

      res.json({
        orders: orderRows.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          status: o.status,
          customerFullName: o.customerFullName,
          customerPhone: o.customerPhone,
          governorate: o.governorate,
          city: o.city,
          address: o.address,
          notes: o.notes,
          totalQuantity: o.totalQuantity,
          totalAmount: Number((o.totalAmountCents / meta.factor).toFixed(meta.decimals)),
          totalCost:
            typeof o.totalCostCents === 'number'
              ? Number((o.totalCostCents / meta.factor).toFixed(meta.decimals))
              : null,
          baghdadTime: o.baghdadTime,
          emailDelivered: o.emailDelivered,
          createdAt: o.createdAt.toISOString(),
          items: (itemsByOrder.get(o.id) || []).map((it) => ({
            id: it.id,
            sku: it.sku,
            productName: it.productName,
            sizeLabel: it.sizeLabel,
            colorName: it.colorName,
            quantity: it.quantity,
            unitPrice: Number((it.unitPriceCents / meta.factor).toFixed(meta.decimals)),
            unitCost:
              typeof it.unitCostCents === 'number'
                ? Number((it.unitCostCents / meta.factor).toFixed(meta.decimals))
                : null,
            lineTotal: Number((it.lineTotalCents / meta.factor).toFixed(meta.decimals))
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
      const orderId = parseIntId(req.params['orderId']);
      const nextStatus =
        typeof (req.body as Record<string, unknown>)?.['status'] === 'string'
          ? String((req.body as Record<string, unknown>)['status'])
          : '';

      if (
        !orderId ||
        !['pending', 'confirmed', 'dispatched', 'delivered', 'cancelled'].includes(nextStatus)
      ) {
        res.status(400).json({ error: 'Invalid order status update.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.shopId, shopId)))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Order not found in your store.' });
        return;
      }

      await db.transaction(async (tx) => {
        // Restore variant stock when cancelling an active order
        if (existing.status !== 'cancelled' && nextStatus === 'cancelled') {
          const lines = await tx
            .select()
            .from(orderItems)
            .where(and(eq(orderItems.orderId, orderId), eq(orderItems.shopId, shopId)));

          for (const line of lines) {
            if (!line.variantId) continue;
            const [variantRow] = await tx
              .select({ id: productVariants.id, stockQty: productVariants.stockQty })
              .from(productVariants)
              .where(
                and(eq(productVariants.id, line.variantId), eq(productVariants.shopId, shopId))
              )
              .limit(1);
            if (variantRow) {
              await tx
                .update(productVariants)
                .set({
                  stockQty: variantRow.stockQty + line.quantity,
                  updatedAt: new Date()
                })
                .where(
                  and(eq(productVariants.id, variantRow.id), eq(productVariants.shopId, shopId))
                );
            }
          }
        }

        await tx
          .update(orders)
          .set({ status: nextStatus, updatedAt: new Date() })
          .where(and(eq(orders.id, orderId), eq(orders.shopId, shopId)));
      });

      res.json({ ok: true, status: nextStatus });
    } catch (err) {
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

      if (!name || !img) {
        res.status(400).json({ error: 'Model look name and valid image URL are required.' });
        return;
      }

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
          image640Url: img,
          image1080Url: img,
          isActive: true
        })
        .returning();

      res.status(201).json({ ok: true, model: created });
    } catch (err) {
      console.error('Create runway model error:', err);
      res.status(500).json({ error: 'Failed to add runway model.' });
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
      const colorName = typeof body['colorName'] === 'string' ? body['colorName'].trim().slice(0, 40) : '';
      const assetType = ['on_model_photo', 'garment_flat', 'ai_preview', '3d_glb'].includes(
        String(body['assetType'])
      )
        ? String(body['assetType'])
        : 'on_model_photo';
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
        .select({ id: products.id, slug: products.slug })
        .from(products)
        .where(and(eq(products.id, productId), eq(products.shopId, shopId)))
        .limit(1);

      if (!ownedProd) {
        res.status(404).json({ error: 'Product not found in your store.' });
        return;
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
          colorName,
          assetType,
          assetUrl,
          secondaryUrl,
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

  return router;
}
