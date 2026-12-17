import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response } from 'express';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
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
  shopCategories,
  shops
} from '../db/schema.ts';
import { ensureFlagshipSeeded } from './seedFlagship.ts';
import { dispatchStoreOrderEmail, isEmailConfigured } from './emailService.ts';
import { recordInventoryMovement } from './retailEngine.ts';

class OrderError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const ALLOWED_GOVERNORATES = new Set([
  'Baghdad',
  'Erbil',
  'Sulaymaniyah',
  'Duhok',
  'Basra',
  'Nineveh (Mosul)',
  'Najaf',
  'Karbala',
  'Kirkuk',
  'Anbar',
  'Babil',
  'Wasit',
  'Maysan',
  'Dhi Qar',
  'Al-Muthanna',
  'Al-Qadisiyyah',
  'Diyala',
  'Saladin',
  'Halabja'
]);

function normalizePhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[\s()-]+/g, '');
  if (!/^\+?\d{9,16}$/.test(cleaned)) return '';
  return cleaned;
}

function generateOrderNumber(shopSlug: string): string {
  const prefix = shopSlug
    .replace(/[^a-z0-9]/gi, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, 'X');
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${y}${m}${d}-${code}`;
}

function formatBaghdadTime(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Baghdad',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function safeJsonArray<T = string>(raw: string): T[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

async function handleCreateOrder(req: Request, res: Response, shopSlug: string) {
  await ensureFlagshipSeeded();

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Invalid order payload.' });
    return;
  }
  const payload = body as Record<string, unknown>;

  const rawKey = typeof payload['idempotencyKey'] === 'string' ? payload['idempotencyKey'].trim() : '';
  if (!rawKey || !/^[a-zA-Z0-9_-]{8,80}$/.test(rawKey)) {
    res.status(400).json({ error: 'Missing or invalid order submission key.' });
    return;
  }

  const rawCustomer = payload['customer'];
  if (!rawCustomer || typeof rawCustomer !== 'object' || Array.isArray(rawCustomer)) {
    res.status(400).json({ error: 'Customer delivery details are required.' });
    return;
  }
  const c = rawCustomer as Record<string, unknown>;
  const fullName = typeof c['fullName'] === 'string' ? c['fullName'].trim() : '';
  const phone = normalizePhone(c['phone']);
  const governorate = typeof c['governorate'] === 'string' ? c['governorate'].trim() : '';
  const city = typeof c['city'] === 'string' ? c['city'].trim() : '';
  const address = typeof c['address'] === 'string' ? c['address'].trim() : '';
  const notes = typeof c['notes'] === 'string' ? c['notes'].trim().slice(0, 300) : '';

  if (fullName.length < 2 || fullName.length > 100) {
    res.status(400).json({ error: 'Please enter your full name (2–100 characters).' });
    return;
  }
  if (!phone) {
    res.status(400).json({ error: 'Please enter a valid Iraqi mobile phone number (9–15 digits).' });
    return;
  }
  if (
    !governorate ||
    (!ALLOWED_GOVERNORATES.has(governorate) && (governorate.length < 2 || governorate.length > 60))
  ) {
    res.status(400).json({ error: 'Please select your governorate.' });
    return;
  }
  if (city.length < 2 || city.length > 80) {
    res.status(400).json({ error: 'Please enter your city or district.' });
    return;
  }
  if (address.length < 5 || address.length > 240) {
    res.status(400).json({ error: 'Please enter your complete delivery address (street, nearest landmark).' });
    return;
  }

  const rawItems = payload['items'];
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 60) {
    res.status(400).json({ error: 'Your bag is empty or contains too many line items.' });
    return;
  }

  const mergedQuantities = new Map<number, number>();
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') {
      res.status(400).json({ error: 'Invalid bag item entry.' });
      return;
    }
    const e = entry as Record<string, unknown>;
    const variantId = Number(e['id']);
    const qty = Number(e['quantity']);
    if (!Number.isSafeInteger(variantId) || variantId <= 0 || !Number.isSafeInteger(qty) || qty < 1 || qty > 20) {
      res.status(400).json({ error: 'Invalid item variant or quantity.' });
      return;
    }
    mergedQuantities.set(variantId, Math.min(20, (mergedQuantities.get(variantId) || 0) + qty));
  }

  const [shopRow] = await db
    .select()
    .from(shops)
    .where(eq(shops.slug, shopSlug.toLowerCase()))
    .limit(1);

  if (!shopRow) {
    res.status(404).json({ error: 'Storefront not found.' });
    return;
  }
  if (shopRow.status !== 'active') {
    res.status(403).json({ error: 'This store is currently unavailable for orders.' });
    return;
  }

  // Idempotency check before mutating stock
  const [existingOrder] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.shopId, shopRow.id), eq(orders.idempotencyKey, rawKey)))
    .limit(1);

  const minorFactor = shopRow.currency === 'IQD' ? 1 : 100;
  const priceDecimals = shopRow.currency === 'IQD' ? 0 : 2;
  const toPublicAmount = (rawUnits: number) =>
    Number((rawUnits / minorFactor).toFixed(priceDecimals));

  if (existingOrder) {
    const existingLines = await db
      .select({
        productId: orderItems.productSlug,
        sku: orderItems.sku,
        name: orderItems.productName,
        variantId: orderItems.variantId,
        size: orderItems.sizeLabel,
        color: orderItems.colorName,
        quantity: orderItems.quantity,
        unitPriceCents: orderItems.unitPriceCents,
        lineTotalCents: orderItems.lineTotalCents,
        image: orderItems.imageUrl
      })
      .from(orderItems)
      .where(and(eq(orderItems.shopId, shopRow.id), eq(orderItems.orderId, existingOrder.id)));

    res.status(200).json({
      ok: true,
      duplicate: true,
      order: {
        orderNumber: existingOrder.orderNumber,
        createdAt: existingOrder.createdAt.toISOString(),
        baghdadTime: existingOrder.baghdadTime,
        customer: {
          fullName: existingOrder.customerFullName,
          phone: existingOrder.customerPhone,
          governorate: existingOrder.governorate,
          city: existingOrder.city,
          address: existingOrder.address,
          notes: existingOrder.notes
        },
        items: existingLines.map((l) => ({
          productId: l.productId,
          sku: l.sku,
          name: l.name,
          variantId: l.variantId,
          size: l.size,
          color: l.color,
          quantity: l.quantity,
          unitPrice: toPublicAmount(l.unitPriceCents),
          lineTotal: toPublicAmount(l.lineTotalCents),
          image: l.image
        })),
        totalQuantity: existingOrder.totalQuantity,
        totalAmount: toPublicAmount(existingOrder.totalAmountCents),
        emailDelivered: existingOrder.emailDelivered
      }
    });
    return;
  }

  const now = new Date();
  const baghdadTime = formatBaghdadTime(now);
  const orderNumber = generateOrderNumber(shopRow.slug);
  const variantIds = Array.from(mergedQuantities.keys()).sort((a, b) => a - b);

  try {
    const txResult = await db.transaction(async (tx) => {
      // Lock requested variant rows scoped strictly to this shopId
      const lockedVariants = await tx
        .select({
          variantId: productVariants.id,
          variantShopId: productVariants.shopId,
          productId: productVariants.productId,
          sizeLabel: productVariants.sizeLabel,
          colorName: productVariants.colorName,
          stockQty: productVariants.stockQty,
          onHandQty: productVariants.onHandQty,
          reservedQty: productVariants.reservedQty,
          variantAvailable: productVariants.isAvailable,
          variantSellingPriceCents: productVariants.sellingPriceCents,
          variantAvgCostCents: productVariants.avgCostCents,
          variantCostCents: productVariants.costCents,
          productSlug: products.slug,
          sku: products.sku,
          productName: products.name,
          sellingPriceCents: products.sellingPriceCents,
          wholesaleCostCents: products.wholesaleCostCents,
          discountPercent: products.discountPercent,
          isArchived: products.isArchived,
          primaryImageUrl: products.primaryImageUrl,
          productAvailable: products.isAvailable,
          publicationStatus: products.publicationStatus
        })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .where(
          and(
            eq(productVariants.shopId, shopRow.id),
            inArray(productVariants.id, variantIds)
          )
        )
        .for('update');

      const variantMap = new Map(lockedVariants.map((row) => [row.variantId, row]));

      let totalQuantity = 0;
      let totalAmountCents = 0;
      let totalDiscountCents = 0;
      let totalCostCents = 0;
      let hasAllCosts = true;
      const shouldReserve = shopRow.orderConfirmPolicy !== 'manual_review';

      const preparedLines: Array<{
        productId: number;
        variantId: number;
        productSlug: string;
        sku: string;
        productName: string;
        sizeLabel: string;
        colorName: string;
        quantity: number;
        unitPriceCents: number;
        unitCostCents: number | null;
        lineTotalCents: number;
        imageUrl: string;
      }> = [];

      for (const vid of variantIds) {
        const qty = mergedQuantities.get(vid)!;
        const row = variantMap.get(vid);
        if (!row) {
          throw new OrderError(
            404,
            'VARIANT_NOT_FOUND',
            'One of the selected items does not belong to this store.'
          );
        }
        if (
          row.isArchived ||
          row.publicationStatus !== 'published' ||
          !row.productAvailable ||
          !row.variantAvailable
        ) {
          throw new OrderError(
            409,
            'VARIANT_UNAVAILABLE',
            `${row.productName} (${row.sizeLabel} / ${row.colorName}) is currently unavailable.`
          );
        }

        const baseOnHand =
          row.onHandQty === 0 && row.reservedQty === 0 && row.stockQty > 0
            ? row.stockQty
            : row.onHandQty;
        const availableQty = Math.max(0, Math.min(row.stockQty, baseOnHand - row.reservedQty));

        if (availableQty < qty) {
          throw new OrderError(
            409,
            'INSUFFICIENT_STOCK',
            availableQty <= 0
              ? `${row.productName} (${row.sizeLabel} / ${row.colorName}) is sold out.`
              : `Only ${availableQty} left for ${row.productName} (${row.sizeLabel} / ${row.colorName}).`
          );
        }

        const nextReserved = row.reservedQty + qty;
        const nextStock = Math.max(0, baseOnHand - nextReserved);
        await tx
          .update(productVariants)
          .set({
            onHandQty: baseOnHand,
            reservedQty: nextReserved,
            stockQty: nextStock,
            updatedAt: now
          })
          .where(and(eq(productVariants.id, vid), eq(productVariants.shopId, shopRow.id)));

        const basePrice = row.variantSellingPriceCents ?? row.sellingPriceCents;
        const discPct = Math.max(0, Math.min(90, row.discountPercent || 0));
        const unitPriceCents =
          discPct > 0 ? Math.round(basePrice * (1 - discPct / 100)) : basePrice;
        totalDiscountCents += Math.max(0, basePrice - unitPriceCents) * qty;

        const effectiveUnitCost =
          row.variantAvgCostCents > 0
            ? row.variantAvgCostCents
            : row.variantCostCents ?? row.wholesaleCostCents;

        await recordInventoryMovement(tx, {
          shopId: shopRow.id,
          productId: row.productId,
          variantId: vid,
          movementType: 'stock_correction',
          bucket: 'reserved',
          qtyBefore: row.reservedQty,
          qtyDelta: qty,
          qtyAfter: nextReserved,
          unitCost: typeof effectiveUnitCost === 'number' ? effectiveUnitCost : 0,
          reason: `Reserved for storefront order #${orderNumber}`,
          actorUsername: 'storefront',
          referenceType: 'order_number',
          referenceId: orderNumber,
          idempotencyKey: `reserve-${rawKey}-${vid}`
        });

        const lineTotalCents = unitPriceCents * qty;
        totalQuantity += qty;
        totalAmountCents += lineTotalCents;

        if (typeof effectiveUnitCost === 'number') {
          totalCostCents += effectiveUnitCost * qty;
        } else {
          hasAllCosts = false;
        }

        preparedLines.push({
          productId: row.productId,
          variantId: vid,
          productSlug: row.productSlug,
          sku: row.sku,
          productName: row.productName,
          sizeLabel: row.sizeLabel,
          colorName: row.colorName,
          quantity: qty,
          unitPriceCents,
          unitCostCents: typeof effectiveUnitCost === 'number' ? effectiveUnitCost : null,
          lineTotalCents,
          imageUrl: row.primaryImageUrl
        });
      }

      const [customerRow] = await tx
        .insert(customers)
        .values({
          shopId: shopRow.id,
          fullName,
          normalizedPhone: phone,
          governorate,
          city,
          lastAddress: address,
          orderCount: 1,
          totalSpentCents: totalAmountCents,
          lastOrderAt: now
        })
        .onConflictDoUpdate({
          target: [customers.shopId, customers.normalizedPhone],
          set: {
            fullName,
            governorate,
            city,
            lastAddress: address,
            orderCount: sql`${customers.orderCount} + 1`,
            totalSpentCents: sql`${customers.totalSpentCents} + ${totalAmountCents}`,
            lastOrderAt: now
          }
        })
        .returning({ id: customers.id });

      const [insertedOrder] = await tx
        .insert(orders)
        .values({
          shopId: shopRow.id,
          customerId: customerRow.id,
          orderNumber,
          idempotencyKey: rawKey,
          status: shouldReserve ? 'confirmed' : 'pending',
          customerFullName: fullName,
          customerPhone: phone,
          governorate,
          city,
          address,
          notes,
          totalQuantity,
          discountCents: totalDiscountCents,
          deliveryFeeCents: 0,
          totalAmountCents,
          totalCostCents: hasAllCosts ? totalCostCents : null,
          paymentMethod: 'cod',
          paymentStatus: 'unpaid',
          paidAmountCents: 0,
          fulfillmentStatus: shouldReserve ? 'reserved' : 'pending',
          currency: shopRow.currency || 'IQD',
          exchangeRateMicros: 1_000_000,
          revenueRecognized: false,
          cogsRecognized: false,
          sourceChannel: 'storefront',
          baghdadTime,
          emailDelivered: false,
          deliveryProvider: 'none'
        })
        .returning();

      await tx.insert(orderItems).values(
        preparedLines.map((line) => ({
          shopId: shopRow.id,
          orderId: insertedOrder.id,
          productId: line.productId,
          variantId: line.variantId,
          productSlug: line.productSlug,
          sku: line.sku,
          productName: line.productName,
          sizeLabel: line.sizeLabel,
          colorName: line.colorName,
          quantity: line.quantity,
          unitPriceCents: line.unitPriceCents,
          unitCostCents: line.unitCostCents,
          lineTotalCents: line.lineTotalCents,
          imageUrl: line.imageUrl
        }))
      );

      return { insertedOrder, preparedLines, totalQuantity, totalAmountCents };
    });

    // Attempt per-shop email delivery without leaking credentials or failing DB persistence
    let emailDelivered = false;
    let deliveryProvider = 'none';
    if (isEmailConfigured().configured && shopRow.orderEmail) {
      try {
        const resEmail = await dispatchStoreOrderEmail({
          shopName: shopRow.name,
          shopArabicName: shopRow.arabicName,
          shopLocation: shopRow.location,
          shopDelivery: shopRow.deliveryNote,
          recipientEmail: shopRow.orderEmail,
          currency: shopRow.currency,
          orderNumber: txResult.insertedOrder.orderNumber,
          baghdadTime,
          customer: { fullName, phone, governorate, city, address, notes },
          items: txResult.preparedLines.map((l) => ({
            name: l.productName,
            sku: l.sku,
            size: l.sizeLabel,
            color: l.colorName,
            quantity: l.quantity,
            unitPrice: toPublicAmount(l.unitPriceCents),
            lineTotal: toPublicAmount(l.lineTotalCents)
          })),
          totalQuantity: txResult.totalQuantity,
          totalAmount: toPublicAmount(txResult.totalAmountCents)
        });
        emailDelivered = resEmail.delivered;
        deliveryProvider = resEmail.provider;
        if (emailDelivered) {
          await db
            .update(orders)
            .set({ emailDelivered: true, deliveryProvider })
            .where(and(eq(orders.id, txResult.insertedOrder.id), eq(orders.shopId, shopRow.id)));
        }
      } catch (emailErr) {
        console.error('Order notification email warning:', emailErr);
      }
    }

    // Strip all private cost fields before sending public receipt
    res.status(201).json({
      ok: true,
      order: {
        orderNumber: txResult.insertedOrder.orderNumber,
        createdAt: txResult.insertedOrder.createdAt.toISOString(),
        baghdadTime,
        customer: { fullName, phone, governorate, city, address, notes },
        items: txResult.preparedLines.map((l) => ({
          productId: l.productSlug,
          sku: l.sku,
          name: l.productName,
          variantId: l.variantId,
          size: l.sizeLabel,
          color: l.colorName,
          quantity: l.quantity,
          unitPrice: toPublicAmount(l.unitPriceCents),
          lineTotal: toPublicAmount(l.lineTotalCents),
          image: l.imageUrl
        })),
        totalQuantity: txResult.totalQuantity,
        totalAmount: toPublicAmount(txResult.totalAmountCents),
        emailDelivered
      }
    });
  } catch (err) {
    if (err instanceof OrderError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    console.error('Order placement failed:', err);
    res.status(500).json({ error: 'Could not complete your order. Please try again.' });
  }
}

export function createStorefrontRouter(): express.Router {
  const router = express.Router();

  router.get('/health', (_req: Request, res: Response) => {
    const cfg = isEmailConfigured();
    res.json({
      ok: true,
      emailConfigured: cfg.configured
    });
  });

  // Public directory of active independent storefronts
  router.get('/stores', async (_req: Request, res: Response) => {
    try {
      await ensureFlagshipSeeded();
      const activeShops = await db
        .select({
          id: shops.id,
          slug: shops.slug,
          name: shops.name,
          arabicName: shops.arabicName,
          kurdishName: shops.kurdishName,
          tagline: shops.tagline,
          taglineAr: shops.taglineAr,
          taglineKu: shops.taglineKu,
          location: shops.location,
          locationAr: shops.locationAr,
          locationKu: shops.locationKu,
          isFlagship: shops.isFlagship
        })
        .from(shops)
        .where(eq(shops.status, 'active'))
        .orderBy(asc(shops.id));

      res.json({ stores: activeShops });
    } catch (err) {
      console.error('Failed to list active stores:', err);
      res.status(500).json({ error: 'Failed to load storefronts.' });
    }
  });

  // Load complete storefront payload (STRICTLY NO wholesaleCostCents or orderEmail)
  router.get('/stores/:slug/storefront', async (req: Request, res: Response) => {
    try {
      await ensureFlagshipSeeded();
      const slug = String(req.params['slug'] || 'haisen').toLowerCase().trim();

      const [shop] = await db
        .select({
          id: shops.id,
          slug: shops.slug,
          name: shops.name,
          arabicName: shops.arabicName,
          kurdishName: shops.kurdishName,
          status: shops.status,
          tagline: shops.tagline,
          taglineAr: shops.taglineAr,
          taglineKu: shops.taglineKu,
          heroTitle: shops.heroTitle,
          heroTitleAr: shops.heroTitleAr,
          heroTitleKu: shops.heroTitleKu,
          heroSubtitle: shops.heroSubtitle,
          heroSubtitleAr: shops.heroSubtitleAr,
          heroSubtitleKu: shops.heroSubtitleKu,
          location: shops.location,
          locationAr: shops.locationAr,
          locationKu: shops.locationKu,
          deliveryNote: shops.deliveryNote,
          deliveryNoteAr: shops.deliveryNoteAr,
          deliveryNoteKu: shops.deliveryNoteKu,
          phonesJson: shops.phonesJson,
          whatsappNumber: shops.whatsappNumber,
          currency: shops.currency,
          isFlagship: shops.isFlagship
        })
        .from(shops)
        .where(eq(shops.slug, slug))
        .limit(1);

      if (!shop) {
        res.status(404).json({ error: 'Storefront not found.' });
        return;
      }

      if (shop.status !== 'active') {
        res.status(403).json({
          code: 'SHOP_SUSPENDED',
          error: 'This shop is currently unavailable.',
          shopName: shop.name
        });
        return;
      }

      const [cats, prodRows, imgRows, varRows, modelRows, pinRows, renderRows] = await Promise.all([
        db
          .select({
            slug: shopCategories.slug,
            label: shopCategories.label,
            sortOrder: shopCategories.sortOrder
          })
          .from(shopCategories)
          .where(eq(shopCategories.shopId, shop.id))
          .orderBy(asc(shopCategories.sortOrder)),
        // NOTE: wholesaleCostCents, costCents, avgCostCents explicitly omitted from SELECT
        db
          .select({
            id: products.id,
            slug: products.slug,
            sku: products.sku,
            name: products.name,
            nameAr: products.nameAr,
            nameKu: products.nameKu,
            categorySlug: products.categorySlug,
            subCategory: products.subCategory,
            brandLabel: products.brandLabel,
            badge: products.badge,
            description: products.description,
            descriptionAr: products.descriptionAr,
            descriptionKu: products.descriptionKu,
            sellingPriceCents: products.sellingPriceCents,
            discountPercent: products.discountPercent,
            isFeatured: products.isFeatured,
            isNewArrival: products.isNewArrival,
            primaryImageUrl: products.primaryImageUrl,
            isAvailable: products.isAvailable,
            sortOrder: products.sortOrder
          })
          .from(products)
          .where(
            and(
              eq(products.shopId, shop.id),
              eq(products.publicationStatus, 'published'),
              eq(products.isAvailable, true),
              eq(products.isArchived, false)
            )
          )
          .orderBy(asc(products.sortOrder), asc(products.id)),
        db
          .select({
            productId: productImages.productId,
            variantId: productImages.variantId,
            url: productImages.url,
            colorName: productImages.colorName,
            altText: productImages.altText,
            isPrimary: productImages.isPrimary,
            sortOrder: productImages.sortOrder
          })
          .from(productImages)
          .where(eq(productImages.shopId, shop.id))
          .orderBy(asc(productImages.sortOrder)),
        db
          .select({
            id: productVariants.id,
            productId: productVariants.productId,
            sizeLabel: productVariants.sizeLabel,
            colorName: productVariants.colorName,
            colorHex: productVariants.colorHex,
            stockQty: productVariants.stockQty,
            sellingPriceCents: productVariants.sellingPriceCents,
            isAvailable: productVariants.isAvailable,
            sortOrder: productVariants.sortOrder
          })
          .from(productVariants)
          .where(eq(productVariants.shopId, shop.id))
          .orderBy(asc(productVariants.sortOrder), asc(productVariants.id)),
        db
          .select({
            id: runwayModels.id,
            modelIndex: runwayModels.modelIndex,
            code: runwayModels.code,
            name: runwayModels.name,
            subtitle: runwayModels.subtitle,
            description: runwayModels.description,
            image640Url: runwayModels.image640Url,
            image1080Url: runwayModels.image1080Url
          })
          .from(runwayModels)
          .where(and(eq(runwayModels.shopId, shop.id), eq(runwayModels.isActive, true)))
          .orderBy(asc(runwayModels.modelIndex)),
        db
          .select({
            runwayModelId: runwayPins.runwayModelId,
            productId: runwayPins.productId,
            pinNumber: runwayPins.pinNumber,
            posX: runwayPins.posX,
            posY: runwayPins.posY
          })
          .from(runwayPins)
          .where(eq(runwayPins.shopId, shop.id))
          .orderBy(asc(runwayPins.pinNumber)),
        db
          .select({
            productId: garmentRenderAssets.productId,
            runwayModelId: garmentRenderAssets.runwayModelId,
            variantId: garmentRenderAssets.variantId,
            colorName: garmentRenderAssets.colorName,
            assetType: garmentRenderAssets.assetType,
            assetUrl: garmentRenderAssets.assetUrl,
            secondaryUrl: garmentRenderAssets.secondaryUrl,
            caption: garmentRenderAssets.caption,
            visibleProductSlugsJson: garmentRenderAssets.visibleProductSlugsJson,
            status: garmentRenderAssets.status
          })
          .from(garmentRenderAssets)
          .where(eq(garmentRenderAssets.shopId, shop.id))
      ]);

      const prodIdToSlug = new Map(prodRows.map((p) => [p.id, p.slug]));
      const imagesByProd = new Map<number, typeof imgRows>();
      for (const img of imgRows) {
        const list = imagesByProd.get(img.productId) || [];
        list.push(img);
        imagesByProd.set(img.productId, list);
      }

      const varsByProd = new Map<number, typeof varRows>();
      for (const v of varRows) {
        const list = varsByProd.get(v.productId) || [];
        list.push(v);
        varsByProd.set(v.productId, list);
      }

      const storeFactor = shop.currency === 'IQD' ? 1 : 100;
      const storeDecimals = shop.currency === 'IQD' ? 0 : 2;
      const categoryCounts = new Map<string, number>();
      const publicItems = prodRows.map((p) => {
        categoryCounts.set(p.categorySlug, (categoryCounts.get(p.categorySlug) || 0) + 1);
        const pVars = varsByProd.get(p.id) || [];
        const pImgs = imagesByProd.get(p.id) || [];

        const sizeSet: string[] = [];
        const colorMap = new Map<string, string>();
        const discPct = Math.max(0, Math.min(90, p.discountPercent || 0));
        const formattedVars = pVars.map((v) => {
          if (!sizeSet.includes(v.sizeLabel)) sizeSet.push(v.sizeLabel);
          if (!colorMap.has(v.colorName)) colorMap.set(v.colorName, v.colorHex);
          const inStock = v.isAvailable && v.stockQty > 0;
          const vBase = v.sellingPriceCents ?? p.sellingPriceCents;
          const vFinal = discPct > 0 ? Math.round(vBase * (1 - discPct / 100)) : vBase;
          return {
            id: v.id,
            a: inStock,
            stockQty: v.stockQty,
            price: Number((vFinal / storeFactor).toFixed(storeDecimals)),
            o: [v.sizeLabel, v.colorName],
            hex: v.colorHex
          };
        });

        const totalStock = pVars.reduce((acc, v) => acc + (v.isAvailable ? Math.max(0, v.stockQty) : 0), 0);
        const finalPriceCents =
          discPct > 0 ? Math.round(p.sellingPriceCents * (1 - discPct / 100)) : p.sellingPriceCents;

        return {
          dbId: p.id,
          id: p.slug,
          sku: p.sku,
          name: p.name,
          nameAr: p.nameAr || '',
          nameKu: p.nameKu || '',
          category: p.categorySlug,
          subCategory: p.subCategory,
          type: p.brandLabel || shop.name,
          price: Number((finalPriceCents / storeFactor).toFixed(storeDecimals)),
          originalPrice:
            discPct > 0 ? Number((p.sellingPriceCents / storeFactor).toFixed(storeDecimals)) : undefined,
          discountPercent: discPct,
          isFeatured: p.isFeatured,
          isNewArrival: p.isNewArrival,
          badge: p.badge || (p.isNewArrival ? 'New Arrival' : p.isFeatured ? 'Featured' : ''),
          description: p.description,
          descriptionAr: p.descriptionAr || '',
          descriptionKu: p.descriptionKu || '',
          image: p.primaryImageUrl,
          images: pImgs.length
            ? pImgs.map((im) => ({
                url: im.url,
                colorName: im.colorName,
                variantId: im.variantId ?? null,
                alt: im.altText || p.name,
                isPrimary: im.isPrimary
              }))
            : [{ url: p.primaryImageUrl, colorName: '', variantId: null, alt: p.name, isPrimary: true }],
          sizes: sizeSet.length ? sizeSet : ['One Size'],
          colors: Array.from(colorMap.entries()).map(([name, hex]) => ({ name, hex })),
          variants: formattedVars,
          totalStock
        };
      });

      const categories = [
        { id: 'all', label: 'All Pieces', countLabel: String(publicItems.length) },
        ...cats
          .filter((c) => categoryCounts.has(c.slug) || publicItems.length === 0)
          .map((c) => ({
            id: c.slug,
            label: c.label,
            countLabel: String(categoryCounts.get(c.slug) || 0)
          }))
      ];

      const modelIdToIdx = new Map(modelRows.map((m) => [m.id, m.modelIndex]));
      const pinsByModel = new Map<number, Array<{ num: number; productId: string; x: number; y: number }>>();
      for (const pin of pinRows) {
        const prodSlug = prodIdToSlug.get(pin.productId);
        if (!prodSlug) continue;
        const list = pinsByModel.get(pin.runwayModelId) || [];
        list.push({
          num: pin.pinNumber,
          productId: prodSlug,
          x: pin.posX,
          y: pin.posY
        });
        pinsByModel.set(pin.runwayModelId, list);
      }

      const looks = modelRows.map((m) => ({
        dbId: m.id,
        index: m.modelIndex,
        code: m.code,
        name: m.name,
        subtitle: m.subtitle || `Model ${m.code}`,
        description: m.description,
        model640: m.image640Url,
        model1080: m.image1080Url,
        pins: pinsByModel.get(m.id) || []
      }));

      const renderAssets = renderRows
        .filter((r) => prodIdToSlug.has(r.productId) && r.assetType !== '3d_glb')
        .map((r) => ({
          modelIndex: r.runwayModelId ? modelIdToIdx.get(r.runwayModelId) ?? 0 : 0,
          productId: prodIdToSlug.get(r.productId)!,
          variantId: r.variantId ?? null,
          colorName: r.colorName,
          assetType: r.assetType,
          modelImageUrl: r.assetUrl,
          garmentImageUrl: r.secondaryUrl || undefined,
          caption: r.caption,
          visibleProductIds: safeJsonArray<string>(r.visibleProductSlugsJson),
          status: r.status
        }));

      const phones = safeJsonArray<string>(shop.phonesJson);

      res.json({
        storeInfo: {
          slug: shop.slug,
          brand: shop.arabicName ? `${shop.name} | ${shop.arabicName}` : shop.name,
          name: shop.name,
          arabicName: shop.arabicName,
          kurdishName: shop.kurdishName,
          heroTitle: shop.heroTitle,
          heroTitleAr: shop.heroTitleAr,
          heroTitleKu: shop.heroTitleKu,
          heroSubtitle: shop.heroSubtitle,
          heroSubtitleAr: shop.heroSubtitleAr,
          heroSubtitleKu: shop.heroSubtitleKu,
          location: shop.location,
          locationAr: shop.locationAr,
          locationKu: shop.locationKu,
          phones,
          whatsappNumber: shop.whatsappNumber,
          delivery: shop.deliveryNote,
          deliveryNoteAr: shop.deliveryNoteAr,
          deliveryNoteKu: shop.deliveryNoteKu,
          offerings: shop.tagline,
          taglineAr: shop.taglineAr,
          taglineKu: shop.taglineKu,
          currency: shop.currency
        },
        categories,
        items: publicItems,
        looks,
        renderAssets
      });
    } catch (err) {
      console.error('Failed to load storefront:', err);
      res.status(500).json({ error: 'Failed to load storefront data.' });
    }
  });

  router.post('/stores/:slug/orders', async (req: Request, res: Response) => {
    const slug = String(req.params['slug'] || 'haisen').toLowerCase().trim();
    await handleCreateOrder(req, res, slug);
  });

  // Preserve backward-compatible flagship order route
  router.post('/orders', async (req: Request, res: Response) => {
    const rawSlug =
      req.body && typeof req.body === 'object' && typeof (req.body as Record<string, unknown>)['shopSlug'] === 'string'
        ? String((req.body as Record<string, unknown>)['shopSlug']).trim()
        : 'haisen';
    await handleCreateOrder(req, res, rawSlug || 'haisen');
  });

  return router;
}
