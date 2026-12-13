import crypto from 'node:crypto';
import express from 'express';
import type { Response } from 'express';
import { and, asc, desc, eq, gte, inArray, lte } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  customers,
  exchangeRates,
  expenseAudits,
  expenses,
  financialAccounts,
  inventoryMovements,
  journalEntries,
  journalLines,
  orderItems,
  orders,
  payments,
  productImages,
  products,
  productVariants,
  purchaseOrderItems,
  purchaseOrders,
  purchaseReceiptItems,
  purchaseReceipts,
  returnItems,
  returns,
  shopCategories,
  shops,
  suppliers
} from '../db/schema.ts';
import type { AuthedRequest } from './auth.ts';
import {
  EXPENSE_CATEGORY_TO_ACCOUNT_CODE,
  ensureShopInitialized,
  getAccountMapByCode,
  makeDocNumber,
  postBalancedJournalEntry,
  recordInventoryMovement,
  resolveCurrencyAmount,
  transitionOrderLifecycle
} from './retailEngine.ts';
import { sanitizePublicAssetUrl } from './mediaUpload.ts';

function parseIntId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function resolveDateRange(query: Record<string, unknown>): {
  preset: string;
  start: Date;
  end: Date;
} {
  const preset = typeof query['preset'] === 'string' ? query['preset'] : 'this_month';
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  if (preset === 'today') {
    return { preset, start: startOfDay(now), end: endOfDay(now) };
  }
  if (preset === 'yesterday') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return { preset, start: startOfDay(y), end: endOfDay(y) };
  }
  if (preset === 'last7') {
    const s = new Date(now);
    s.setDate(s.getDate() - 6);
    return { preset, start: startOfDay(s), end: endOfDay(now) };
  }
  if (preset === 'last_month') {
    const s = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
    const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    return { preset, start: s, end: e };
  }
  if (preset === 'all') {
    return { preset, start: new Date(2020, 0, 1), end: endOfDay(now) };
  }
  if (preset === 'custom') {
    const fromStr = typeof query['from'] === 'string' ? query['from'] : '';
    const toStr = typeof query['to'] === 'string' ? query['to'] : '';
    const s = fromStr ? new Date(fromStr) : new Date(now.getFullYear(), now.getMonth(), 1);
    const e = toStr ? new Date(toStr) : now;
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
      return { preset, start: startOfDay(s), end: endOfDay(e) };
    }
  }
  // default: this_month
  return {
    preset: 'this_month',
    start: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0),
    end: endOfDay(now)
  };
}

export function attachOwnerRetailRoutes(router: express.Router): void {
  // ============================================================================
  // A. INVENTORY LEDGER, STOCK MOVEMENTS & LOW-STOCK ALERTS
  // ============================================================================
  router.get('/inventory/movements', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const variantId = parseIntId(req.query['variantId']);
      const movementType =
        typeof req.query['movementType'] === 'string' ? req.query['movementType'].trim() : '';

      const whereConds = [eq(inventoryMovements.shopId, shopId)];
      if (variantId) whereConds.push(eq(inventoryMovements.variantId, variantId));
      if (movementType && movementType !== 'all') {
        whereConds.push(eq(inventoryMovements.movementType, movementType));
      }

      const [movs, prods, vars] = await Promise.all([
        db
          .select()
          .from(inventoryMovements)
          .where(and(...whereConds))
          .orderBy(desc(inventoryMovements.createdAt), desc(inventoryMovements.id))
          .limit(250),
        db
          .select({ id: products.id, name: products.name, sku: products.sku })
          .from(products)
          .where(eq(products.shopId, shopId)),
        db
          .select({
            id: productVariants.id,
            sizeLabel: productVariants.sizeLabel,
            colorName: productVariants.colorName,
            variantSku: productVariants.variantSku
          })
          .from(productVariants)
          .where(eq(productVariants.shopId, shopId))
      ]);

      const prodMap = new Map(prods.map((p) => [p.id, p]));
      const varMap = new Map(vars.map((v) => [v.id, v]));

      res.json({
        movements: movs.map((m) => {
          const p = prodMap.get(m.productId);
          const v = varMap.get(m.variantId);
          return {
            ...m,
            productName: p?.name || 'Product',
            sku: v?.variantSku || p?.sku || '',
            sizeLabel: v?.sizeLabel || '',
            colorName: v?.colorName || '',
            createdAt: m.createdAt.toISOString()
          };
        })
      });
    } catch (err) {
      console.error('Load inventory movements failed:', err);
      res.status(500).json({ error: 'Failed to load inventory movements.' });
    }
  });

  router.post('/inventory/adjust', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const body = (req.body || {}) as Record<string, unknown>;
      const variantId = parseIntId(body['variantId']);
      const movementType =
        typeof body['movementType'] === 'string' ? body['movementType'].trim() : 'stock_correction';
      const quantity = Math.floor(Number(body['quantity']) || 0);
      const reason = typeof body['reason'] === 'string' ? body['reason'].trim().slice(0, 240) : '';
      const locationName =
        typeof body['locationName'] === 'string' && body['locationName'].trim()
          ? body['locationName'].trim().slice(0, 80)
          : 'Main Store';

      const allowedTypes = new Set([
        'manual_increase',
        'manual_decrease',
        'damaged_goods',
        'lost_stolen',
        'stock_correction',
        'location_transfer'
      ]);
      if (!variantId || !allowedTypes.has(movementType)) {
        res.status(400).json({ error: 'Valid variant and movement type are required.' });
        return;
      }
      if (movementType !== 'stock_correction' && quantity <= 0) {
        res.status(400).json({ error: 'Adjustment quantity must be positive.' });
        return;
      }
      if (movementType === 'stock_correction' && quantity < 0) {
        res.status(400).json({ error: 'Target stock count cannot be negative.' });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const [v] = await tx
          .select({
            id: productVariants.id,
            productId: productVariants.productId,
            stockQty: productVariants.stockQty,
            onHandQty: productVariants.onHandQty,
            reservedQty: productVariants.reservedQty,
            damagedQty: productVariants.damagedQty,
            avgCostCents: productVariants.avgCostCents,
            costCents: productVariants.costCents,
            wholesaleCostCents: products.wholesaleCostCents,
            productName: products.name
          })
          .from(productVariants)
          .innerJoin(products, eq(productVariants.productId, products.id))
          .where(and(eq(productVariants.id, variantId), eq(productVariants.shopId, shopId)))
          .for('update');

        if (!v) {
          throw new Error('VARIANT_NOT_FOUND');
        }

        const prevOnHand =
          v.onHandQty === 0 && v.reservedQty === 0 && v.stockQty > 0 ? v.stockQty : v.onHandQty;
        const unitCost = v.avgCostCents || v.costCents || v.wholesaleCostCents || 0;
        let nextOnHand = prevOnHand;
        let nextDamaged = v.damagedQty;
        let delta = 0;

        if (movementType === 'manual_increase') {
          delta = quantity;
          nextOnHand = prevOnHand + quantity;
        } else if (movementType === 'manual_decrease' || movementType === 'lost_stolen') {
          const dec = Math.min(prevOnHand, quantity);
          if (dec <= 0) throw new Error('NO_STOCK_TO_DEDUCT');
          delta = -dec;
          nextOnHand = prevOnHand - dec;
        } else if (movementType === 'damaged_goods') {
          const dec = Math.min(prevOnHand, quantity);
          if (dec <= 0) throw new Error('NO_STOCK_TO_DEDUCT');
          delta = -dec;
          nextOnHand = prevOnHand - dec;
          nextDamaged = v.damagedQty + dec;
        } else if (movementType === 'stock_correction') {
          nextOnHand = Math.max(v.reservedQty, quantity);
          delta = nextOnHand - prevOnHand;
        } else if (movementType === 'location_transfer') {
          delta = 0;
        }

        const nextAvail = Math.max(0, nextOnHand - v.reservedQty);
        await tx
          .update(productVariants)
          .set({
            onHandQty: nextOnHand,
            damagedQty: nextDamaged,
            stockQty: nextAvail,
            updatedAt: new Date()
          })
          .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, shopId)));

        await recordInventoryMovement(tx, {
          shopId,
          productId: v.productId,
          variantId: v.id,
          movementType,
          bucket: 'on_hand',
          qtyBefore: prevOnHand,
          qtyDelta: delta,
          qtyAfter: nextOnHand,
          unitCost,
          reason: reason || movementType.replace(/_/g, ' '),
          locationName,
          actorUsername: req.owner!.username,
          referenceType: 'manual'
        });

        // Bookkeeping entry for shrinkage/damage or manual inventory adjustment with cost
        const adjValue = Math.abs(delta) * unitCost;
        if (adjValue > 0 && (movementType === 'damaged_goods' || movementType === 'lost_stolen')) {
          await postBalancedJournalEntry(tx, {
            shopId,
            description: `Inventory ${movementType.replace(/_/g, ' ')} — ${v.productName}`,
            category: 'adjustment',
            sourceType: 'inventory_adjustment',
            sourceId: String(v.id),
            idempotencyKey: `je-adj-${shopId}-${v.id}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            createdBy: req.owner!.username,
            lines: [
              { accountCode: '5100', debitAmount: adjValue, creditAmount: 0, memo: reason || movementType },
              { accountCode: '1200', debitAmount: 0, creditAmount: adjValue, memo: v.productName }
            ]
          });
        }

        return { nextOnHand, nextAvail, nextDamaged };
      });

      res.json({ ok: true, ...result });
    } catch (err) {
      if (err instanceof Error && err.message === 'VARIANT_NOT_FOUND') {
        res.status(404).json({ error: 'Variant not found in your store.' });
        return;
      }
      if (err instanceof Error && err.message === 'NO_STOCK_TO_DEDUCT') {
        res.status(409).json({ error: 'Not enough physical stock on hand to deduct.' });
        return;
      }
      console.error('Inventory adjust failed:', err);
      res.status(500).json({ error: 'Failed to record stock movement.' });
    }
  });

  router.get('/inventory/alerts', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const [prodRows, varRows, recentOrdRows] = await Promise.all([
        db
          .select()
          .from(products)
          .where(and(eq(products.shopId, shopId), eq(products.isArchived, false))),
        db.select().from(productVariants).where(eq(productVariants.shopId, shopId)),
        db
          .select({
            variantId: orderItems.variantId,
            quantity: orderItems.quantity,
            status: orders.status
          })
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .where(and(eq(orders.shopId, shopId), gte(orders.createdAt, since30d)))
      ]);

      const sold30dByVariant = new Map<number, number>();
      for (const r of recentOrdRows) {
        if (r.status === 'cancelled' || !r.variantId) continue;
        sold30dByVariant.set(r.variantId, (sold30dByVariant.get(r.variantId) || 0) + r.quantity);
      }
      const prodMap = new Map(prodRows.map((p) => [p.id, p]));

      const alerts = varRows
        .filter((v) => prodMap.has(v.productId))
        .map((v) => {
          const p = prodMap.get(v.productId)!;
          const minLvl = Math.max(1, v.minStockLevel || p.minStockLevel || 3);
          const avail = v.stockQty;
          const sold30d = sold30dByVariant.get(v.id) || 0;
          const suggestedReorder = Math.max(0, minLvl * 3 - avail - v.incomingQty);
          return {
            variantId: v.id,
            productId: p.id,
            productName: p.name,
            sku: v.variantSku || p.sku,
            sizeLabel: v.sizeLabel,
            colorName: v.colorName,
            availableQty: avail,
            onHandQty: v.onHandQty,
            reservedQty: v.reservedQty,
            incomingQty: v.incomingQty,
            minStockLevel: minLvl,
            sold30d,
            unitCost: v.avgCostCents || v.costCents || p.wholesaleCostCents || 0,
            suggestedReorderQty: avail <= minLvl ? Math.max(5, suggestedReorder) : 0,
            alertType:
              avail <= 0
                ? 'out_of_stock'
                : avail <= minLvl
                ? 'low_stock'
                : sold30d >= 5
                ? 'fast_moving'
                : sold30d === 0 && avail > 0
                ? 'slow_moving'
                : 'healthy'
          };
        });

      res.json({
        lowStock: alerts.filter((a) => a.alertType === 'low_stock'),
        outOfStock: alerts.filter((a) => a.alertType === 'out_of_stock'),
        fastMoving: alerts.filter((a) => a.alertType === 'fast_moving').sort((a, b) => b.sold30d - a.sold30d),
        slowMoving: alerts.filter((a) => a.alertType === 'slow_moving'),
        incoming: alerts.filter((a) => a.incomingQty > 0)
      });
    } catch (err) {
      console.error('Load inventory alerts failed:', err);
      res.status(500).json({ error: 'Failed to compute stock alerts.' });
    }
  });

  // ============================================================================
  // B. SUPPLIERS MANAGEMENT
  // ============================================================================
  router.get('/suppliers', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const [supRows, poRows, poItems, payRows] = await Promise.all([
        db.select().from(suppliers).where(eq(suppliers.shopId, shopId)).orderBy(asc(suppliers.name)),
        db.select().from(purchaseOrders).where(eq(purchaseOrders.shopId, shopId)),
        db.select().from(purchaseOrderItems).where(eq(purchaseOrderItems.shopId, shopId)),
        db
          .select()
          .from(payments)
          .where(and(eq(payments.shopId, shopId), eq(payments.partyType, 'supplier')))
      ]);

      const poStats = new Map<number, { count: number; total: number; paid: number; poIds: Set<number> }>();
      for (const po of poRows) {
        if (po.status === 'cancelled' || po.status === 'draft') continue;
        const st = poStats.get(po.supplierId) || { count: 0, total: 0, paid: 0, poIds: new Set() };
        st.count += 1;
        st.total += po.totalAmount;
        st.paid += po.paidAmount;
        st.poIds.add(po.id);
        poStats.set(po.supplierId, st);
      }

      const prodNamesByPo = new Map<number, Set<string>>();
      for (const it of poItems) {
        const set = prodNamesByPo.get(it.purchaseOrderId) || new Set<string>();
        set.add(it.productName);
        prodNamesByPo.set(it.purchaseOrderId, set);
      }

      const directPaymentsBySup = new Map<number, number>();
      for (const p of payRows) {
        if (p.status === 'voided') continue;
        directPaymentsBySup.set(p.partyId, (directPaymentsBySup.get(p.partyId) || 0) + p.baseAmount);
      }

      res.json({
        suppliers: supRows.map((s) => {
          const st = poStats.get(s.id) || { count: 0, total: 0, paid: 0, poIds: new Set<number>() };
          const prodSet = new Set<string>();
          for (const poId of st.poIds) {
            for (const pname of prodNamesByPo.get(poId) || []) prodSet.add(pname);
          }
          const totalPaid = Math.max(st.paid, directPaymentsBySup.get(s.id) || 0);
          return {
            ...s,
            poCount: st.count,
            totalPurchases: st.total,
            totalPayments: totalPaid,
            outstandingBalance: Math.max(0, st.total - totalPaid),
            productsSupplied: Array.from(prodSet),
            createdAt: s.createdAt.toISOString()
          };
        })
      });
    } catch (err) {
      console.error('Load suppliers failed:', err);
      res.status(500).json({ error: 'Failed to load suppliers.' });
    }
  });

  router.post('/suppliers', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const body = (req.body || {}) as Record<string, unknown>;
      const name = typeof body['name'] === 'string' ? body['name'].trim().slice(0, 120) : '';
      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Supplier name is required.' });
        return;
      }

      const [created] = await db
        .insert(suppliers)
        .values({
          shopId,
          name,
          companyName: typeof body['companyName'] === 'string' ? body['companyName'].trim().slice(0, 120) : '',
          contactPerson:
            typeof body['contactPerson'] === 'string' ? body['contactPerson'].trim().slice(0, 100) : '',
          phone: typeof body['phone'] === 'string' ? body['phone'].trim().slice(0, 40) : '',
          email: typeof body['email'] === 'string' ? body['email'].trim().slice(0, 120) : '',
          address: typeof body['address'] === 'string' ? body['address'].trim().slice(0, 240) : '',
          paymentTerms:
            typeof body['paymentTerms'] === 'string' && body['paymentTerms'].trim()
              ? body['paymentTerms'].trim().slice(0, 80)
              : 'Net 30',
          notes: typeof body['notes'] === 'string' ? body['notes'].trim().slice(0, 500) : '',
          status: 'active'
        })
        .returning();

      res.status(201).json({ ok: true, supplier: created });
    } catch (err) {
      console.error('Create supplier failed:', err);
      res.status(500).json({ error: 'Failed to create supplier.' });
    }
  });

  router.patch('/suppliers/:supplierId', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const supplierId = parseIntId(req.params['supplierId']);
      if (!supplierId) {
        res.status(400).json({ error: 'Invalid supplier ID.' });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const updates: Partial<typeof suppliers.$inferInsert> = { updatedAt: new Date() };
      if (typeof body['name'] === 'string' && body['name'].trim().length >= 2) {
        updates.name = body['name'].trim().slice(0, 120);
      }
      if (typeof body['companyName'] === 'string') updates.companyName = body['companyName'].trim().slice(0, 120);
      if (typeof body['contactPerson'] === 'string')
        updates.contactPerson = body['contactPerson'].trim().slice(0, 100);
      if (typeof body['phone'] === 'string') updates.phone = body['phone'].trim().slice(0, 40);
      if (typeof body['email'] === 'string') updates.email = body['email'].trim().slice(0, 120);
      if (typeof body['address'] === 'string') updates.address = body['address'].trim().slice(0, 240);
      if (typeof body['paymentTerms'] === 'string') updates.paymentTerms = body['paymentTerms'].trim().slice(0, 80);
      if (typeof body['notes'] === 'string') updates.notes = body['notes'].trim().slice(0, 500);
      if (body['status'] === 'active' || body['status'] === 'archived') updates.status = body['status'];

      const updated = await db
        .update(suppliers)
        .set(updates)
        .where(and(eq(suppliers.id, supplierId), eq(suppliers.shopId, shopId)))
        .returning();

      if (updated.length === 0) {
        res.status(404).json({ error: 'Supplier not found in your store.' });
        return;
      }
      res.json({ ok: true, supplier: updated[0] });
    } catch (err) {
      console.error('Update supplier failed:', err);
      res.status(500).json({ error: 'Failed to update supplier.' });
    }
  });

  // ============================================================================
  // C. PURCHASE ORDERS & PARTIAL RECEIVING (RESTOCKING ENGINE)
  // ============================================================================
  router.get('/purchase-orders', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const [poRows, itemRows, receiptRows, supRows] = await Promise.all([
        db
          .select()
          .from(purchaseOrders)
          .where(eq(purchaseOrders.shopId, shopId))
          .orderBy(desc(purchaseOrders.createdAt)),
        db.select().from(purchaseOrderItems).where(eq(purchaseOrderItems.shopId, shopId)),
        db
          .select()
          .from(purchaseReceipts)
          .where(eq(purchaseReceipts.shopId, shopId))
          .orderBy(desc(purchaseReceipts.createdAt)),
        db.select().from(suppliers).where(eq(suppliers.shopId, shopId))
      ]);

      const supMap = new Map(supRows.map((s) => [s.id, s]));
      const itemsByPo = new Map<number, typeof itemRows>();
      for (const it of itemRows) {
        const arr = itemsByPo.get(it.purchaseOrderId) || [];
        arr.push(it);
        itemsByPo.set(it.purchaseOrderId, arr);
      }
      const receiptsByPo = new Map<number, typeof receiptRows>();
      for (const r of receiptRows) {
        const arr = receiptsByPo.get(r.purchaseOrderId) || [];
        arr.push(r);
        receiptsByPo.set(r.purchaseOrderId, arr);
      }

      res.json({
        purchaseOrders: poRows.map((po) => ({
          ...po,
          supplierName: supMap.get(po.supplierId)?.name || 'Supplier',
          expectedDate: po.expectedDate ? po.expectedDate.toISOString() : null,
          orderedAt: po.orderedAt ? po.orderedAt.toISOString() : null,
          receivedAt: po.receivedAt ? po.receivedAt.toISOString() : null,
          createdAt: po.createdAt.toISOString(),
          items: itemsByPo.get(po.id) || [],
          receipts: (receiptsByPo.get(po.id) || []).map((r) => ({
            ...r,
            createdAt: r.createdAt.toISOString()
          }))
        }))
      });
    } catch (err) {
      console.error('Load purchase orders failed:', err);
      res.status(500).json({ error: 'Failed to load purchase orders.' });
    }
  });

  router.post('/purchase-orders', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const body = (req.body || {}) as Record<string, unknown>;
      const supplierId = parseIntId(body['supplierId']);
      const status = body['status'] === 'ordered' ? 'ordered' : 'draft';
      const currency = typeof body['currency'] === 'string' ? body['currency'].toUpperCase() : 'IQD';
      const customRate = body['exchangeRate'] ? Number(body['exchangeRate']) : null;
      const shippingRaw = Math.max(0, Number(body['shippingFee']) || 0);
      const otherRaw = Math.max(0, Number(body['otherFees']) || 0);
      const expectedDateStr = typeof body['expectedDate'] === 'string' ? body['expectedDate'] : '';
      const supplierInvoiceNo =
        typeof body['supplierInvoiceNo'] === 'string' ? body['supplierInvoiceNo'].trim().slice(0, 80) : '';
      const notes = typeof body['notes'] === 'string' ? body['notes'].trim().slice(0, 400) : '';
      const rawItems = Array.isArray(body['items']) ? body['items'] : [];
      const inlineNewProduct =
        body['newProduct'] && typeof body['newProduct'] === 'object'
          ? (body['newProduct'] as Record<string, unknown>)
          : null;

      if (!supplierId) {
        res.status(400).json({ error: 'Select a supplier for this purchase order.' });
        return;
      }

      const [sup] = await db
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.id, supplierId), eq(suppliers.shopId, shopId)))
        .limit(1);
      if (!sup) {
        res.status(404).json({ error: 'Supplier not found in your store.' });
        return;
      }

      const poResult = await db.transaction(async (tx) => {
        const linesToInsert: Array<{
          productId: number;
          variantId: number;
          productName: string;
          sizeLabel: string;
          colorName: string;
          sku: string;
          orderedQty: number;
          unitCost: number;
        }> = [];

        // Support creating a completely new product while drafting a PO (zero initial onHand until received!)
        if (inlineNewProduct && typeof inlineNewProduct['name'] === 'string' && inlineNewProduct['name'].trim()) {
          const npName = inlineNewProduct['name'].trim().slice(0, 120);
          const npCategory = slugify(String(inlineNewProduct['categorySlug'] || 'more')) || 'more';
          const npSelling = Math.max(1, Math.round(Number(inlineNewProduct['sellingPrice']) || 15000));
          const npUnitCost = Math.max(0, Number(inlineNewProduct['unitCost']) || 0);
          const convCost = await resolveCurrencyAmount(tx, shopId, currency, npUnitCost, customRate);
          const npQty = Math.max(1, Math.floor(Number(inlineNewProduct['orderedQty']) || 1));
          const npSize = String(inlineNewProduct['sizeLabel'] || 'M').trim().slice(0, 24);
          const npColor = String(inlineNewProduct['colorName'] || 'Black').trim().slice(0, 40);
          const npHex =
            typeof inlineNewProduct['colorHex'] === 'string' &&
            /^#[0-9a-fA-F]{3,8}$/.test(inlineNewProduct['colorHex'])
              ? inlineNewProduct['colorHex']
              : '#18181b';
          const npImg =
            sanitizePublicAssetUrl(String(inlineNewProduct['imageUrl'] || '/assets/look-01-640.jpg')) ||
            '/assets/look-01-640.jpg';
          const unique = Date.now().toString(36).slice(-4);
          const npSku =
            (typeof inlineNewProduct['sku'] === 'string' && inlineNewProduct['sku'].trim()) ||
            `PO-${unique.toUpperCase()}`;

          await tx
            .insert(shopCategories)
            .values({
              shopId,
              slug: npCategory,
              label: npCategory.charAt(0).toUpperCase() + npCategory.slice(1),
              sortOrder: 99
            })
            .onConflictDoNothing();

          const [newProd] = await tx
            .insert(products)
            .values({
              shopId,
              slug: `${slugify(npName) || 'item'}-${unique}`,
              sku: npSku,
              name: npName,
              nameAr: String(inlineNewProduct['nameAr'] || '').trim().slice(0, 140),
              nameKu: String(inlineNewProduct['nameKu'] || '').trim().slice(0, 140),
              categorySlug: npCategory,
              subCategory: String(inlineNewProduct['subCategory'] || 'Menswear').trim().slice(0, 80),
              brandLabel: req.owner!.shopName,
              sellingPriceCents: npSelling,
              wholesaleCostCents: convCost.baseAmount,
              primaryImageUrl: npImg,
              publicationStatus: 'published',
              isAvailable: true
            })
            .returning();

          await tx.insert(productImages).values({
            shopId,
            productId: newProd.id,
            url: npImg,
            colorName: npColor,
            altText: npName,
            isPrimary: true,
            sortOrder: 0
          });

          const [newVar] = await tx
            .insert(productVariants)
            .values({
              shopId,
              productId: newProd.id,
              sizeLabel: npSize,
              colorName: npColor,
              colorHex: npHex,
              variantSku: `${npSku}-${npSize}-1`,
              stockQty: 0,
              onHandQty: 0,
              reservedQty: 0,
              incomingQty: 0,
              avgCostCents: convCost.baseAmount,
              costCents: convCost.baseAmount,
              isAvailable: true
            })
            .returning();

          linesToInsert.push({
            productId: newProd.id,
            variantId: newVar.id,
            productName: newProd.name,
            sizeLabel: npSize,
            colorName: npColor,
            sku: newVar.variantSku || newProd.sku,
            orderedQty: npQty,
            unitCost: convCost.baseAmount
          });
        }

        for (const item of rawItems) {
          if (!item || typeof item !== 'object') continue;
          const r = item as Record<string, unknown>;
          const vid = parseIntId(r['variantId']);
          const qty = Math.floor(Number(r['orderedQty']) || 0);
          const rawUnitCost = Math.max(0, Number(r['unitCost']) || 0);
          if (!vid || qty <= 0) continue;

          const [vRow] = await tx
            .select({
              id: productVariants.id,
              productId: productVariants.productId,
              sizeLabel: productVariants.sizeLabel,
              colorName: productVariants.colorName,
              variantSku: productVariants.variantSku,
              productName: products.name,
              productSku: products.sku
            })
            .from(productVariants)
            .innerJoin(products, eq(productVariants.productId, products.id))
            .where(and(eq(productVariants.id, vid), eq(productVariants.shopId, shopId)))
            .limit(1);

          if (!vRow) continue;
          const convUnit = await resolveCurrencyAmount(tx, shopId, currency, rawUnitCost, customRate);
          linesToInsert.push({
            productId: vRow.productId,
            variantId: vRow.id,
            productName: vRow.productName,
            sizeLabel: vRow.sizeLabel,
            colorName: vRow.colorName,
            sku: vRow.variantSku || vRow.productSku,
            orderedQty: qty,
            unitCost: convUnit.baseAmount
          });
        }

        if (linesToInsert.length === 0) {
          throw new Error('NO_PO_ITEMS');
        }

        const convShip = await resolveCurrencyAmount(tx, shopId, currency, shippingRaw, customRate);
        const convOther = await resolveCurrencyAmount(tx, shopId, currency, otherRaw, customRate);
        const subtotalBase = linesToInsert.reduce((s, l) => s + l.orderedQty * l.unitCost, 0);
        const totalBase = subtotalBase + convShip.baseAmount + convOther.baseAmount;

        const now = new Date();
        const poNumber = makeDocNumber('PO');
        const [createdPo] = await tx
          .insert(purchaseOrders)
          .values({
            shopId,
            supplierId: sup.id,
            poNumber,
            status,
            currency,
            exchangeRateMicros: convShip.exchangeRateMicros,
            subtotalAmount: subtotalBase,
            shippingFee: convShip.baseAmount,
            otherFees: convOther.baseAmount,
            totalAmount: totalBase,
            originalAmount: totalBase,
            paidAmount: 0,
            paymentStatus: 'unpaid',
            supplierInvoiceNo,
            expectedDate: expectedDateStr ? new Date(expectedDateStr) : null,
            orderedAt: status === 'ordered' ? now : null,
            notes,
            createdBy: req.owner!.username
          })
          .returning();

        await tx.insert(purchaseOrderItems).values(
          linesToInsert.map((l) => ({
            shopId,
            purchaseOrderId: createdPo.id,
            productId: l.productId,
            variantId: l.variantId,
            productName: l.productName,
            sizeLabel: l.sizeLabel,
            colorName: l.colorName,
            sku: l.sku,
            orderedQty: l.orderedQty,
            receivedQty: 0,
            damagedQty: 0,
            missingQty: 0,
            unitCost: l.unitCost,
            lineTotal: l.orderedQty * l.unitCost
          }))
        );

        // IMPORTANT RESTOCKING RULE: Ordering updates incomingQty ONLY, NEVER onHand/available stock!
        if (status === 'ordered') {
          for (const l of linesToInsert) {
            const [v] = await tx
              .select({ incomingQty: productVariants.incomingQty })
              .from(productVariants)
              .where(and(eq(productVariants.id, l.variantId), eq(productVariants.shopId, shopId)))
              .for('update');
            if (v) {
              await tx
                .update(productVariants)
                .set({ incomingQty: v.incomingQty + l.orderedQty, updatedAt: now })
                .where(and(eq(productVariants.id, l.variantId), eq(productVariants.shopId, shopId)));
            }
          }
        }

        return createdPo;
      });

      res.status(201).json({ ok: true, purchaseOrder: poResult });
    } catch (err) {
      if (err instanceof Error && err.message === 'NO_PO_ITEMS') {
        res.status(400).json({ error: 'Add at least one product variant with quantity to the purchase order.' });
        return;
      }
      console.error('Create PO failed:', err);
      res.status(500).json({ error: 'Failed to create purchase order.' });
    }
  });

  router.patch('/purchase-orders/:poId/status', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const poId = parseIntId(req.params['poId']);
      const nextStatus = typeof (req.body as Record<string, unknown>)?.['status'] === 'string'
        ? String((req.body as Record<string, unknown>)['status'])
        : '';

      if (!poId || !['ordered', 'cancelled'].includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid purchase order status update.' });
        return;
      }

      await db.transaction(async (tx) => {
        const [po] = await tx
          .select()
          .from(purchaseOrders)
          .where(and(eq(purchaseOrders.id, poId), eq(purchaseOrders.shopId, shopId)))
          .for('update');
        if (!po) throw new Error('PO_NOT_FOUND');
        if (po.status === 'received' || po.status === 'cancelled') {
          throw new Error('PO_FINALIZED');
        }

        const items = await tx
          .select()
          .from(purchaseOrderItems)
          .where(and(eq(purchaseOrderItems.purchaseOrderId, po.id), eq(purchaseOrderItems.shopId, shopId)));

        const now = new Date();
        if (po.status === 'draft' && nextStatus === 'ordered') {
          for (const it of items) {
            const [v] = await tx
              .select({ incomingQty: productVariants.incomingQty })
              .from(productVariants)
              .where(and(eq(productVariants.id, it.variantId), eq(productVariants.shopId, shopId)))
              .for('update');
            if (v) {
              await tx
                .update(productVariants)
                .set({ incomingQty: v.incomingQty + it.orderedQty, updatedAt: now })
                .where(and(eq(productVariants.id, it.variantId), eq(productVariants.shopId, shopId)));
            }
          }
          await tx
            .update(purchaseOrders)
            .set({ status: 'ordered', orderedAt: now, updatedAt: now })
            .where(and(eq(purchaseOrders.id, po.id), eq(purchaseOrders.shopId, shopId)));
        } else if (nextStatus === 'cancelled') {
          if (po.status === 'ordered' || po.status === 'partially_received') {
            for (const it of items) {
              const remaining = Math.max(0, it.orderedQty - it.receivedQty - it.damagedQty - it.missingQty);
              if (remaining > 0) {
                const [v] = await tx
                  .select({ incomingQty: productVariants.incomingQty })
                  .from(productVariants)
                  .where(and(eq(productVariants.id, it.variantId), eq(productVariants.shopId, shopId)))
                  .for('update');
                if (v) {
                  await tx
                    .update(productVariants)
                    .set({ incomingQty: Math.max(0, v.incomingQty - remaining), updatedAt: now })
                    .where(and(eq(productVariants.id, it.variantId), eq(productVariants.shopId, shopId)));
                }
              }
            }
          }
          await tx
            .update(purchaseOrders)
            .set({ status: 'cancelled', updatedAt: now })
            .where(and(eq(purchaseOrders.id, po.id), eq(purchaseOrders.shopId, shopId)));
        }
      });

      res.json({ ok: true, status: nextStatus });
    } catch (err) {
      if (err instanceof Error && err.message === 'PO_NOT_FOUND') {
        res.status(404).json({ error: 'Purchase order not found.' });
        return;
      }
      if (err instanceof Error && err.message === 'PO_FINALIZED') {
        res.status(409).json({ error: 'Completed or cancelled purchase orders cannot change status.' });
        return;
      }
      console.error('PO status update failed:', err);
      res.status(500).json({ error: 'Failed to update purchase order status.' });
    }
  });

  // Partial or Full Receiving of a Purchase Order
  router.post('/purchase-orders/:poId/receive', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const poId = parseIntId(req.params['poId']);
      const body = (req.body || {}) as Record<string, unknown>;
      const supplierInvoiceNo =
        typeof body['supplierInvoiceNo'] === 'string' ? body['supplierInvoiceNo'].trim().slice(0, 80) : '';
      const notes = typeof body['notes'] === 'string' ? body['notes'].trim().slice(0, 300) : '';
      const rawLines = Array.isArray(body['lines']) ? body['lines'] : [];

      if (!poId || rawLines.length === 0) {
        res.status(400).json({ error: 'Purchase order and receiving quantities are required.' });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const [po] = await tx
          .select()
          .from(purchaseOrders)
          .where(and(eq(purchaseOrders.id, poId), eq(purchaseOrders.shopId, shopId)))
          .for('update');
        if (!po) throw new Error('PO_NOT_FOUND');
        if (po.status === 'cancelled' || po.status === 'received') {
          throw new Error('PO_NOT_RECEIVABLE');
        }

        const poItems = await tx
          .select()
          .from(purchaseOrderItems)
          .where(and(eq(purchaseOrderItems.purchaseOrderId, po.id), eq(purchaseOrderItems.shopId, shopId)));
        const poItemMap = new Map(poItems.map((it) => [it.id, it]));

        const reqLines = rawLines
          .map((rl) => {
            const r = (rl || {}) as Record<string, unknown>;
            const poItemId = parseIntId(r['poItemId']);
            const receivedQty = Math.max(0, Math.floor(Number(r['receivedQty']) || 0));
            const damagedQty = Math.max(0, Math.floor(Number(r['damagedQty']) || 0));
            const missingQty = Math.max(0, Math.floor(Number(r['missingQty']) || 0));
            return poItemId ? { poItemId, receivedQty, damagedQty, missingQty } : null;
          })
          .filter(
            (x): x is { poItemId: number; receivedQty: number; damagedQty: number; missingQty: number } =>
              Boolean(x) && (x!.receivedQty > 0 || x!.damagedQty > 0 || x!.missingQty > 0)
          );

        if (reqLines.length === 0) throw new Error('EMPTY_RECEIPT');

        const totalOrderedUnits = Math.max(
          1,
          poItems.reduce((s, it) => s + it.orderedQty, 0)
        );
        const totalReceivedUnitsNow = reqLines.reduce((s, l) => s + l.receivedQty, 0);
        const totalPoExtraFees = po.shippingFee + po.otherFees;
        // Allocate proportional shipping & handling per received unit
        const feePerUnit = Math.round(totalPoExtraFees / totalOrderedUnits);
        const allocatedShippingNow = feePerUnit * totalReceivedUnitsNow;

        const now = new Date();
        const receiptNumber = makeDocNumber('RCV');
        const [receipt] = await tx
          .insert(purchaseReceipts)
          .values({
            shopId,
            purchaseOrderId: po.id,
            receiptNumber,
            supplierInvoiceNo: supplierInvoiceNo || po.supplierInvoiceNo,
            allocatedShipping: allocatedShippingNow,
            totalReceivedValue: 0,
            notes,
            receivedBy: req.owner!.username
          })
          .returning();

        let totalGoodValue = 0;
        let totalDamagedValue = 0;

        for (const rl of reqLines) {
          const poIt = poItemMap.get(rl.poItemId);
          if (!poIt) continue;

          const remaining = Math.max(
            0,
            poIt.orderedQty - poIt.receivedQty - poIt.damagedQty - poIt.missingQty
          );
          const goodQty = Math.min(remaining, rl.receivedQty);
          const dmgQty = Math.min(Math.max(0, remaining - goodQty), rl.damagedQty);
          const misQty = Math.min(Math.max(0, remaining - goodQty - dmgQty), rl.missingQty);
          if (goodQty === 0 && dmgQty === 0 && misQty === 0) continue;

          const effectiveUnitCost = poIt.unitCost + feePerUnit;

          const [v] = await tx
            .select({
              id: productVariants.id,
              productId: productVariants.productId,
              stockQty: productVariants.stockQty,
              onHandQty: productVariants.onHandQty,
              reservedQty: productVariants.reservedQty,
              incomingQty: productVariants.incomingQty,
              damagedQty: productVariants.damagedQty,
              avgCostCents: productVariants.avgCostCents,
              costCents: productVariants.costCents
            })
            .from(productVariants)
            .where(and(eq(productVariants.id, poIt.variantId), eq(productVariants.shopId, shopId)))
            .for('update');

          if (!v) continue;

          const prevOnHand =
            v.onHandQty === 0 && v.reservedQty === 0 && v.stockQty > 0 ? v.stockQty : v.onHandQty;
          const prevAvgCost = v.avgCostCents || v.costCents || effectiveUnitCost;
          const nextOnHand = prevOnHand + goodQty;
          const nextAvail = Math.max(0, nextOnHand - v.reservedQty);
          const nextIncoming =
            po.status === 'draft'
              ? v.incomingQty
              : Math.max(0, v.incomingQty - (goodQty + dmgQty + misQty));
          const nextDamaged = v.damagedQty + dmgQty;

          // Weighted Average Cost recalculation on good receipt
          const nextAvgCost =
            goodQty > 0 && nextOnHand > 0
              ? Math.round((prevOnHand * prevAvgCost + goodQty * effectiveUnitCost) / nextOnHand)
              : prevAvgCost;

          await tx
            .update(productVariants)
            .set({
              onHandQty: nextOnHand,
              stockQty: nextAvail,
              incomingQty: nextIncoming,
              damagedQty: nextDamaged,
              avgCostCents: nextAvgCost,
              costCents: goodQty > 0 ? effectiveUnitCost : v.costCents,
              updatedAt: now
            })
            .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, shopId)));

          if (goodQty > 0) {
            totalGoodValue += goodQty * effectiveUnitCost;
            await recordInventoryMovement(tx, {
              shopId,
              productId: v.productId,
              variantId: v.id,
              movementType: 'purchase_received',
              bucket: 'on_hand',
              qtyBefore: prevOnHand,
              qtyDelta: goodQty,
              qtyAfter: nextOnHand,
              unitCost: effectiveUnitCost,
              reason: `PO #${po.poNumber} receipt #${receiptNumber}`,
              actorUsername: req.owner!.username,
              referenceType: 'purchase_receipt',
              referenceId: String(receipt.id),
              idempotencyKey: `po-rcv-${receipt.id}-${poIt.id}`
            });
          }

          if (dmgQty > 0) {
            totalDamagedValue += dmgQty * poIt.unitCost;
            await recordInventoryMovement(tx, {
              shopId,
              productId: v.productId,
              variantId: v.id,
              movementType: 'damaged_goods',
              bucket: 'damaged',
              qtyBefore: v.damagedQty,
              qtyDelta: dmgQty,
              qtyAfter: nextDamaged,
              unitCost: poIt.unitCost,
              reason: `Damaged on delivery for PO #${po.poNumber}`,
              actorUsername: req.owner!.username,
              referenceType: 'purchase_receipt',
              referenceId: String(receipt.id)
            });
          }

          await tx
            .update(purchaseOrderItems)
            .set({
              receivedQty: poIt.receivedQty + goodQty,
              damagedQty: poIt.damagedQty + dmgQty,
              missingQty: poIt.missingQty + misQty
            })
            .where(and(eq(purchaseOrderItems.id, poIt.id), eq(purchaseOrderItems.shopId, shopId)));

          await tx.insert(purchaseReceiptItems).values({
            shopId,
            receiptId: receipt.id,
            poItemId: poIt.id,
            variantId: v.id,
            receivedQty: goodQty,
            damagedQty: dmgQty,
            missingQty: misQty,
            effectiveUnitCost
          });
        }

        await tx
          .update(purchaseReceipts)
          .set({ totalReceivedValue: totalGoodValue })
          .where(and(eq(purchaseReceipts.id, receipt.id), eq(purchaseReceipts.shopId, shopId)));

        // Recompute PO completion status
        const updatedItems = await tx
          .select()
          .from(purchaseOrderItems)
          .where(and(eq(purchaseOrderItems.purchaseOrderId, po.id), eq(purchaseOrderItems.shopId, shopId)));

        const allDone = updatedItems.every(
          (it) => it.receivedQty + it.damagedQty + it.missingQty >= it.orderedQty
        );
        const anyReceived = updatedItems.some((it) => it.receivedQty > 0 || it.damagedQty > 0);
        const nextPoStatus = allDone ? 'received' : anyReceived ? 'partially_received' : po.status;

        await tx
          .update(purchaseOrders)
          .set({
            status: nextPoStatus,
            supplierInvoiceNo: supplierInvoiceNo || po.supplierInvoiceNo,
            orderedAt: po.orderedAt || now,
            receivedAt: allDone ? now : po.receivedAt,
            updatedAt: now
          })
          .where(and(eq(purchaseOrders.id, po.id), eq(purchaseOrders.shopId, shopId)));

        // Post balanced double-entry ledger recognition for actual received inventory (Asset + AP)
        const jeLines = [];
        if (totalGoodValue > 0) {
          jeLines.push({
            accountCode: '1200',
            debitAmount: totalGoodValue,
            creditAmount: 0,
            memo: `Inventory received PO #${po.poNumber}`
          });
        }
        if (totalDamagedValue > 0) {
          jeLines.push({
            accountCode: '5100',
            debitAmount: totalDamagedValue,
            creditAmount: 0,
            memo: `Damaged goods on PO #${po.poNumber}`
          });
        }
        const totalLiability = totalGoodValue + totalDamagedValue;
        if (totalLiability > 0) {
          jeLines.push({
            accountCode: '2000',
            debitAmount: 0,
            creditAmount: totalLiability,
            memo: `Supplier payable PO #${po.poNumber}`
          });
          await postBalancedJournalEntry(tx, {
            shopId,
            entryDate: now,
            description: `Purchase receipt #${receiptNumber} for PO #${po.poNumber}`,
            category: 'purchase',
            currency: po.currency,
            exchangeRateMicros: po.exchangeRateMicros,
            originalAmount: totalLiability,
            baseAmount: totalLiability,
            paymentStatus: po.paymentStatus,
            sourceType: 'purchase_receipt',
            sourceId: String(receipt.id),
            idempotencyKey: `je-po-rcv-${receipt.id}`,
            createdBy: req.owner!.username,
            lines: jeLines
          });
        }

        return { receiptNumber, nextPoStatus, totalGoodValue };
      });

      res.json({ ok: true, ...result });
    } catch (err) {
      if (err instanceof Error && err.message === 'PO_NOT_FOUND') {
        res.status(404).json({ error: 'Purchase order not found.' });
        return;
      }
      if (err instanceof Error && err.message === 'PO_NOT_RECEIVABLE') {
        res.status(409).json({ error: 'Purchase order is already received or cancelled.' });
        return;
      }
      if (err instanceof Error && err.message === 'EMPTY_RECEIPT') {
        res.status(400).json({ error: 'Enter at least one received, damaged, or missing quantity.' });
        return;
      }
      console.error('PO receive failed:', err);
      res.status(500).json({ error: 'Failed to receive purchase order items.' });
    }
  });

  router.post('/purchase-orders/:poId/pay', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const poId = parseIntId(req.params['poId']);
      const body = (req.body || {}) as Record<string, unknown>;
      const rawAmount = Number(body['amount']);
      const currency = typeof body['currency'] === 'string' ? body['currency'].toUpperCase() : 'IQD';
      const accountId = parseIntId(body['accountId']);
      const paymentMethod = typeof body['paymentMethod'] === 'string' ? body['paymentMethod'] : 'cash';
      const reference = typeof body['reference'] === 'string' ? body['reference'].trim().slice(0, 100) : '';

      if (!poId || !Number.isFinite(rawAmount) || rawAmount <= 0) {
        res.status(400).json({ error: 'Valid payment amount is required.' });
        return;
      }

      const out = await db.transaction(async (tx) => {
        const [po] = await tx
          .select()
          .from(purchaseOrders)
          .where(and(eq(purchaseOrders.id, poId), eq(purchaseOrders.shopId, shopId)))
          .for('update');
        if (!po) throw new Error('PO_NOT_FOUND');

        const conv = await resolveCurrencyAmount(tx, shopId, currency, rawAmount);
        const remaining = Math.max(0, po.totalAmount - po.paidAmount);
        const payBase = Math.min(remaining > 0 ? remaining : conv.baseAmount, conv.baseAmount);

        const accMap = await getAccountMapByCode(tx, shopId);
        const fallbackAcc = accMap.get(paymentMethod === 'bank' ? '1010' : '1000')?.id;
        const payAccId = accountId || fallbackAcc;
        if (!payAccId) throw new Error('NO_ACCOUNT');

        const [payRow] = await tx
          .insert(payments)
          .values({
            shopId,
            paymentNumber: makeDocNumber('PAY'),
            direction: 'outbound',
            partyType: 'supplier',
            partyId: po.supplierId,
            purchaseOrderId: po.id,
            accountId: payAccId,
            paymentMethod,
            currency: conv.currency,
            exchangeRateMicros: conv.exchangeRateMicros,
            originalAmount: conv.originalAmount,
            baseAmount: payBase,
            reference: reference || po.poNumber,
            notes: `Supplier payment for PO #${po.poNumber}`,
            createdBy: req.owner!.username
          })
          .returning();

        const nextPaid = po.paidAmount + payBase;
        const nextStatus = nextPaid >= po.totalAmount ? 'paid' : 'partial';
        await tx
          .update(purchaseOrders)
          .set({ paidAmount: nextPaid, paymentStatus: nextStatus, updatedAt: new Date() })
          .where(and(eq(purchaseOrders.id, po.id), eq(purchaseOrders.shopId, shopId)));

        await postBalancedJournalEntry(tx, {
          shopId,
          description: `Supplier payment for PO #${po.poNumber}`,
          category: 'payment',
          currency: conv.currency,
          exchangeRateMicros: conv.exchangeRateMicros,
          originalAmount: conv.originalAmount,
          baseAmount: payBase,
          paymentStatus: nextStatus,
          sourceType: 'payment',
          sourceId: String(payRow.id),
          idempotencyKey: `je-po-pay-${payRow.id}`,
          createdBy: req.owner!.username,
          lines: [
            { accountCode: '2000', debitAmount: payBase, creditAmount: 0, memo: `Settle AP PO #${po.poNumber}` },
            { accountId: payAccId, debitAmount: 0, creditAmount: payBase, memo: `Payment PO #${po.poNumber}` }
          ]
        });

        return { paidAmount: nextPaid, paymentStatus: nextStatus };
      });

      res.json({ ok: true, ...out });
    } catch (err) {
      if (err instanceof Error && err.message === 'PO_NOT_FOUND') {
        res.status(404).json({ error: 'Purchase order not found.' });
        return;
      }
      console.error('PO payment failed:', err);
      res.status(500).json({ error: 'Failed to record supplier payment.' });
    }
  });

  // ============================================================================
  // D. ORDER FULFILLMENT, MANUAL POS ORDERS & CUSTOMER PAYMENTS
  // ============================================================================
  router.post('/orders/:orderId/payment', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const orderId = parseIntId(req.params['orderId']);
      const body = (req.body || {}) as Record<string, unknown>;
      const rawAmount = Number(body['amount']);
      const paymentMethod = typeof body['paymentMethod'] === 'string' ? body['paymentMethod'] : 'cash';
      const accountId = parseIntId(body['accountId']);

      if (!orderId || !Number.isFinite(rawAmount) || rawAmount <= 0) {
        res.status(400).json({ error: 'Valid payment amount is required.' });
        return;
      }

      const out = await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(orders)
          .where(and(eq(orders.id, orderId), eq(orders.shopId, shopId)))
          .for('update');
        if (!order) throw new Error('ORDER_NOT_FOUND');

        const payAmount = Math.round(rawAmount);
        const accMap = await getAccountMapByCode(tx, shopId);
        const payAccId = accountId || accMap.get(paymentMethod === 'bank' ? '1010' : '1000')?.id;
        if (!payAccId) throw new Error('NO_ACCOUNT');

        const [payRow] = await tx
          .insert(payments)
          .values({
            shopId,
            paymentNumber: makeDocNumber('PAY'),
            direction: 'inbound',
            partyType: 'customer',
            partyId: order.customerId || 0,
            orderId: order.id,
            accountId: payAccId,
            paymentMethod,
            currency: order.currency || 'IQD',
            exchangeRateMicros: order.exchangeRateMicros || 1_000_000,
            originalAmount: payAmount,
            baseAmount: payAmount,
            reference: order.orderNumber,
            notes: `Payment received for order #${order.orderNumber}`,
            createdBy: req.owner!.username
          })
          .returning();

        const nextPaid = Math.min(order.totalAmountCents, order.paidAmountCents + payAmount);
        const nextStatus = nextPaid >= order.totalAmountCents ? 'paid' : 'partial';

        await tx
          .update(orders)
          .set({ paidAmountCents: nextPaid, paymentStatus: nextStatus, updatedAt: new Date() })
          .where(and(eq(orders.id, order.id), eq(orders.shopId, shopId)));

        const creditCode = order.revenueRecognized ? '1100' : '2100';
        await postBalancedJournalEntry(tx, {
          shopId,
          description: `Customer payment for Order #${order.orderNumber}`,
          category: 'payment',
          currency: order.currency || 'IQD',
          exchangeRateMicros: order.exchangeRateMicros || 1_000_000,
          originalAmount: payAmount,
          baseAmount: payAmount,
          paymentStatus: nextStatus,
          sourceType: 'payment',
          sourceId: String(payRow.id),
          idempotencyKey: `je-cust-pay-${payRow.id}`,
          createdBy: req.owner!.username,
          lines: [
            { accountId: payAccId, debitAmount: payAmount, creditAmount: 0, memo: `Payment #${order.orderNumber}` },
            { accountCode: creditCode, debitAmount: 0, creditAmount: payAmount, memo: `Order #${order.orderNumber}` }
          ]
        });

        return { paidAmount: nextPaid, paymentStatus: nextStatus };
      });

      res.json({ ok: true, ...out });
    } catch (err) {
      if (err instanceof Error && err.message === 'ORDER_NOT_FOUND') {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      console.error('Order payment failed:', err);
      res.status(500).json({ error: 'Failed to record customer payment.' });
    }
  });

  router.post('/orders/manual', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const body = (req.body || {}) as Record<string, unknown>;
      const customerName =
        typeof body['customerFullName'] === 'string' && body['customerFullName'].trim()
          ? body['customerFullName'].trim().slice(0, 100)
          : 'Walk-in Customer';
      const customerPhone =
        typeof body['customerPhone'] === 'string' && body['customerPhone'].trim()
          ? body['customerPhone'].trim().slice(0, 24)
          : '07700000000';
      const governorate =
        typeof body['governorate'] === 'string' && body['governorate'].trim()
          ? body['governorate'].trim()
          : 'Baghdad';
      const city = typeof body['city'] === 'string' && body['city'].trim() ? body['city'].trim() : 'Baghdad';
      const address =
        typeof body['address'] === 'string' && body['address'].trim() ? body['address'].trim() : 'In-store POS';
      const discount = Math.max(0, Math.round(Number(body['discount']) || 0));
      const deliveryFee = Math.max(0, Math.round(Number(body['deliveryFee']) || 0));
      const paymentMethod = typeof body['paymentMethod'] === 'string' ? body['paymentMethod'] : 'cash';
      const markPaid = body['markPaid'] !== false;
      const fulfillNow = body['fulfillNow'] === true;
      const rawItems = Array.isArray(body['items']) ? body['items'] : [];

      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Select at least one variant to create an order.' });
        return;
      }

      const created = await db.transaction(async (tx) => {
        const now = new Date();
        const orderNumber = makeDocNumber('POS');
        let totalQty = 0;
        let subtotal = 0;
        let totalCost = 0;
        const lines: Array<{
          productId: number;
          variantId: number;
          productSlug: string;
          sku: string;
          productName: string;
          sizeLabel: string;
          colorName: string;
          quantity: number;
          unitPriceCents: number;
          unitCostCents: number;
          lineTotalCents: number;
          imageUrl: string;
        }> = [];

        for (const item of rawItems) {
          if (!item || typeof item !== 'object') continue;
          const r = item as Record<string, unknown>;
          const vid = parseIntId(r['variantId']);
          const qty = Math.floor(Number(r['quantity']) || 0);
          if (!vid || qty <= 0) continue;

          const [v] = await tx
            .select({
              id: productVariants.id,
              productId: productVariants.productId,
              sizeLabel: productVariants.sizeLabel,
              colorName: productVariants.colorName,
              stockQty: productVariants.stockQty,
              onHandQty: productVariants.onHandQty,
              reservedQty: productVariants.reservedQty,
              avgCostCents: productVariants.avgCostCents,
              costCents: productVariants.costCents,
              vSelling: productVariants.sellingPriceCents,
              pSlug: products.slug,
              pSku: products.sku,
              pName: products.name,
              pSelling: products.sellingPriceCents,
              pWholesale: products.wholesaleCostCents,
              pImg: products.primaryImageUrl
            })
            .from(productVariants)
            .innerJoin(products, eq(productVariants.productId, products.id))
            .where(and(eq(productVariants.id, vid), eq(productVariants.shopId, shopId)))
            .for('update');

          if (!v) throw new Error('VARIANT_NOT_FOUND');
          const baseOnHand = v.onHandQty === 0 && v.reservedQty === 0 && v.stockQty > 0 ? v.stockQty : v.onHandQty;
          const avail = Math.max(0, baseOnHand - v.reservedQty);
          if (avail < qty) throw new Error(`INSUFFICIENT_STOCK:${v.pName}`);

          const nextReserved = v.reservedQty + qty;
          const nextAvail = Math.max(0, baseOnHand - nextReserved);
          await tx
            .update(productVariants)
            .set({ onHandQty: baseOnHand, reservedQty: nextReserved, stockQty: nextAvail, updatedAt: now })
            .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, shopId)));

          const unitPrice = v.vSelling ?? v.pSelling;
          const unitCost = v.avgCostCents || v.costCents || v.pWholesale || 0;
          const lineTotal = unitPrice * qty;
          totalQty += qty;
          subtotal += lineTotal;
          totalCost += unitCost * qty;

          await recordInventoryMovement(tx, {
            shopId,
            productId: v.productId,
            variantId: v.id,
            movementType: 'stock_correction',
            bucket: 'reserved',
            qtyBefore: v.reservedQty,
            qtyDelta: qty,
            qtyAfter: nextReserved,
            unitCost,
            reason: `Reserved for POS order #${orderNumber}`,
            actorUsername: req.owner!.username,
            referenceType: 'order_number',
            referenceId: orderNumber
          });

          lines.push({
            productId: v.productId,
            variantId: v.id,
            productSlug: v.pSlug,
            sku: v.pSku,
            productName: v.pName,
            sizeLabel: v.sizeLabel,
            colorName: v.colorName,
            quantity: qty,
            unitPriceCents: unitPrice,
            unitCostCents: unitCost,
            lineTotalCents: lineTotal,
            imageUrl: v.pImg
          });
        }

        if (lines.length === 0) throw new Error('EMPTY_ITEMS');
        const totalAmount = Math.max(0, subtotal - discount + deliveryFee);

        const [cust] = await tx
          .insert(customers)
          .values({
            shopId,
            fullName: customerName,
            normalizedPhone: customerPhone,
            governorate,
            city,
            lastAddress: address,
            orderCount: 1,
            totalSpentCents: totalAmount,
            lastOrderAt: now
          })
          .onConflictDoUpdate({
            target: [customers.shopId, customers.normalizedPhone],
            set: {
              fullName: customerName,
              orderCount: 1,
              lastOrderAt: now
            }
          })
          .returning({ id: customers.id });

        const [ord] = await tx
          .insert(orders)
          .values({
            shopId,
            customerId: cust.id,
            orderNumber,
            idempotencyKey: `pos-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            status: 'confirmed',
            customerFullName: customerName,
            customerPhone,
            governorate,
            city,
            address,
            totalQuantity: totalQty,
            discountCents: discount,
            deliveryFeeCents: deliveryFee,
            totalAmountCents: totalAmount,
            totalCostCents: totalCost,
            paymentMethod,
            paymentStatus: 'unpaid',
            paidAmountCents: 0,
            fulfillmentStatus: 'reserved',
            currency: 'IQD',
            exchangeRateMicros: 1_000_000,
            sourceChannel: 'pos',
            baghdadTime: now.toISOString(),
            emailDelivered: false,
            deliveryProvider: 'none'
          })
          .returning();

        await tx.insert(orderItems).values(
          lines.map((l) => ({
            shopId,
            orderId: ord.id,
            ...l
          }))
        );

        if (fulfillNow) {
          await transitionOrderLifecycle(tx, {
            shopId,
            orderId: ord.id,
            nextStatus: 'delivered',
            actorUsername: req.owner!.username,
            markPaid,
            paymentMethod
          });
        }

        return ord;
      });

      res.status(201).json({ ok: true, order: created });
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('INSUFFICIENT_STOCK:')) {
        res.status(409).json({ error: `Insufficient stock for ${err.message.split(':')[1]}` });
        return;
      }
      console.error('Manual order failed:', err);
      res.status(500).json({ error: 'Failed to create POS order.' });
    }
  });

  // ============================================================================
  // E. OPERATING EXPENSES & AUDIT HISTORY
  // ============================================================================
  router.get('/expenses', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const [expRows, auditRows, supRows, accRows] = await Promise.all([
        db
          .select()
          .from(expenses)
          .where(eq(expenses.shopId, shopId))
          .orderBy(desc(expenses.expenseDate), desc(expenses.id)),
        db
          .select()
          .from(expenseAudits)
          .where(eq(expenseAudits.shopId, shopId))
          .orderBy(desc(expenseAudits.createdAt))
          .limit(100),
        db.select({ id: suppliers.id, name: suppliers.name }).from(suppliers).where(eq(suppliers.shopId, shopId)),
        db
          .select({ id: financialAccounts.id, name: financialAccounts.name, code: financialAccounts.code })
          .from(financialAccounts)
          .where(eq(financialAccounts.shopId, shopId))
      ]);

      const supMap = new Map(supRows.map((s) => [s.id, s.name]));
      const accMap = new Map(accRows.map((a) => [a.id, `${a.code} · ${a.name}`]));

      res.json({
        expenses: expRows.map((e) => ({
          ...e,
          supplierName: e.supplierId ? supMap.get(e.supplierId) || '' : '',
          accountLabel: accMap.get(e.accountId) || '',
          expenseDate: e.expenseDate.toISOString(),
          createdAt: e.createdAt.toISOString()
        })),
        audits: auditRows.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() }))
      });
    } catch (err) {
      console.error('Load expenses failed:', err);
      res.status(500).json({ error: 'Failed to load expenses.' });
    }
  });

  router.post('/expenses', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const body = (req.body || {}) as Record<string, unknown>;
      const category = typeof body['category'] === 'string' ? body['category'].trim() : 'other';
      const description = typeof body['description'] === 'string' ? body['description'].trim().slice(0, 240) : '';
      const rawAmount = Number(body['amount']);
      const currency = typeof body['currency'] === 'string' ? body['currency'].toUpperCase() : 'IQD';
      const customRate = body['exchangeRate'] ? Number(body['exchangeRate']) : null;
      const dateStr = typeof body['expenseDate'] === 'string' ? body['expenseDate'] : '';
      const paymentMethod = typeof body['paymentMethod'] === 'string' ? body['paymentMethod'] : 'cash';
      const accountId = parseIntId(body['accountId']);
      const supplierId = parseIntId(body['supplierId']);
      const payeeName = typeof body['payeeName'] === 'string' ? body['payeeName'].trim().slice(0, 120) : '';
      const attachmentUrl = sanitizePublicAssetUrl(
        typeof body['attachmentUrl'] === 'string' ? body['attachmentUrl'] : ''
      );
      const notes = typeof body['notes'] === 'string' ? body['notes'].trim().slice(0, 400) : '';

      if (!description || !Number.isFinite(rawAmount) || rawAmount <= 0) {
        res.status(400).json({ error: 'Description and positive expense amount are required.' });
        return;
      }

      const created = await db.transaction(async (tx) => {
        const conv = await resolveCurrencyAmount(tx, shopId, currency, rawAmount, customRate);
        const accMap = await getAccountMapByCode(tx, shopId);
        const expCode = EXPENSE_CATEGORY_TO_ACCOUNT_CODE[category] || '6900';
        const payAccId = accountId || accMap.get(paymentMethod === 'bank' ? '1010' : '1000')?.id;
        if (!payAccId) throw new Error('NO_ACCOUNT');

        const expenseDate = dateStr ? new Date(dateStr) : new Date();
        const expenseNumber = makeDocNumber('EXP');

        const [expRow] = await tx
          .insert(expenses)
          .values({
            shopId,
            expenseNumber,
            category,
            description,
            currency: conv.currency,
            exchangeRateMicros: conv.exchangeRateMicros,
            originalAmount: conv.originalAmount,
            baseAmount: conv.baseAmount,
            expenseDate: Number.isNaN(expenseDate.getTime()) ? new Date() : expenseDate,
            paymentMethod,
            accountId: payAccId,
            supplierId,
            payeeName,
            attachmentUrl,
            notes,
            status: 'active',
            createdBy: req.owner!.username
          })
          .returning();

        await tx.insert(expenseAudits).values({
          shopId,
          expenseId: expRow.id,
          action: 'created',
          actorUsername: req.owner!.username,
          snapshotJson: JSON.stringify(expRow)
        });

        await postBalancedJournalEntry(tx, {
          shopId,
          entryDate: expRow.expenseDate,
          description: `Expense #${expenseNumber} (${category}): ${description}`,
          category: 'expense',
          currency: conv.currency,
          exchangeRateMicros: conv.exchangeRateMicros,
          originalAmount: conv.originalAmount,
          baseAmount: conv.baseAmount,
          paymentStatus: 'paid',
          sourceType: 'expense',
          sourceId: String(expRow.id),
          idempotencyKey: `je-exp-${expRow.id}`,
          createdBy: req.owner!.username,
          lines: [
            { accountCode: expCode, debitAmount: conv.baseAmount, creditAmount: 0, memo: description },
            { accountId: payAccId, debitAmount: 0, creditAmount: conv.baseAmount, memo: `Paid ${expenseNumber}` }
          ]
        });

        return expRow;
      });

      res.status(201).json({ ok: true, expense: created });
    } catch (err) {
      console.error('Create expense failed:', err);
      res.status(500).json({ error: 'Failed to record expense.' });
    }
  });

  router.post('/expenses/:expenseId/void', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const expenseId = parseIntId(req.params['expenseId']);
      const reason =
        typeof (req.body as Record<string, unknown>)?.['reason'] === 'string'
          ? String((req.body as Record<string, unknown>)['reason']).trim().slice(0, 200)
          : 'Voided by shop owner';

      if (!expenseId) {
        res.status(400).json({ error: 'Invalid expense ID.' });
        return;
      }

      await db.transaction(async (tx) => {
        const [exp] = await tx
          .select()
          .from(expenses)
          .where(and(eq(expenses.id, expenseId), eq(expenses.shopId, shopId)))
          .for('update');
        if (!exp) throw new Error('EXPENSE_NOT_FOUND');
        if (exp.status === 'voided') throw new Error('ALREADY_VOIDED');

        const [updated] = await tx
          .update(expenses)
          .set({ status: 'voided', voidReason: reason, updatedAt: new Date() })
          .where(and(eq(expenses.id, exp.id), eq(expenses.shopId, shopId)))
          .returning();

        await tx.insert(expenseAudits).values({
          shopId,
          expenseId: exp.id,
          action: 'voided',
          actorUsername: req.owner!.username,
          snapshotJson: JSON.stringify(updated)
        });

        // Reversing balanced journal entry (never delete accounting records!)
        const expCode = EXPENSE_CATEGORY_TO_ACCOUNT_CODE[exp.category] || '6900';
        await postBalancedJournalEntry(tx, {
          shopId,
          entryDate: new Date(),
          description: `VOID Expense #${exp.expenseNumber}: ${reason}`,
          category: 'adjustment',
          currency: exp.currency,
          exchangeRateMicros: exp.exchangeRateMicros,
          originalAmount: exp.originalAmount,
          baseAmount: exp.baseAmount,
          paymentStatus: 'voided',
          sourceType: 'expense_void',
          sourceId: String(exp.id),
          idempotencyKey: `je-exp-void-${exp.id}`,
          createdBy: req.owner!.username,
          lines: [
            { accountId: exp.accountId, debitAmount: exp.baseAmount, creditAmount: 0, memo: `Reverse ${exp.expenseNumber}` },
            { accountCode: expCode, debitAmount: 0, creditAmount: exp.baseAmount, memo: `Void ${exp.expenseNumber}` }
          ]
        });
      });

      res.json({ ok: true });
    } catch (err) {
      if (err instanceof Error && err.message === 'EXPENSE_NOT_FOUND') {
        res.status(404).json({ error: 'Expense not found.' });
        return;
      }
      if (err instanceof Error && err.message === 'ALREADY_VOIDED') {
        res.status(409).json({ error: 'Expense is already voided.' });
        return;
      }
      console.error('Void expense failed:', err);
      res.status(500).json({ error: 'Failed to void expense.' });
    }
  });

  // ============================================================================
  // F. RETURNS, REFUNDS & EXCHANGES (INSPECTION GATE)
  // ============================================================================
  router.get('/returns', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const [retRows, itemRows, prodRows, varRows, ordRows] = await Promise.all([
        db.select().from(returns).where(eq(returns.shopId, shopId)).orderBy(desc(returns.createdAt)),
        db.select().from(returnItems).where(eq(returnItems.shopId, shopId)),
        db.select({ id: products.id, name: products.name }).from(products).where(eq(products.shopId, shopId)),
        db
          .select({ id: productVariants.id, sizeLabel: productVariants.sizeLabel, colorName: productVariants.colorName })
          .from(productVariants)
          .where(eq(productVariants.shopId, shopId)),
        db.select({ id: orders.id, orderNumber: orders.orderNumber }).from(orders).where(eq(orders.shopId, shopId))
      ]);

      const prodMap = new Map(prodRows.map((p) => [p.id, p.name]));
      const varMap = new Map(varRows.map((v) => [v.id, v]));
      const ordMap = new Map(ordRows.map((o) => [o.id, o.orderNumber]));

      const itemsByRet = new Map<number, typeof itemRows>();
      for (const it of itemRows) {
        const arr = itemsByRet.get(it.returnId) || [];
        arr.push(it);
        itemsByRet.set(it.returnId, arr);
      }

      res.json({
        returns: retRows.map((r) => ({
          ...r,
          orderNumber: r.orderId ? ordMap.get(r.orderId) || '' : '',
          createdAt: r.createdAt.toISOString(),
          items: (itemsByRet.get(r.id) || []).map((it) => ({
            ...it,
            productName: prodMap.get(it.productId) || 'Product',
            sizeLabel: varMap.get(it.variantId)?.sizeLabel || '',
            colorName: varMap.get(it.variantId)?.colorName || ''
          }))
        }))
      });
    } catch (err) {
      console.error('Load returns failed:', err);
      res.status(500).json({ error: 'Failed to load returns.' });
    }
  });

  router.post('/returns', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const body = (req.body || {}) as Record<string, unknown>;
      const returnType =
        body['returnType'] === 'exchange' || body['returnType'] === 'supplier_return'
          ? String(body['returnType'])
          : 'customer_return';
      const orderId = parseIntId(body['orderId']);
      const supplierId = parseIntId(body['supplierId']);
      const purchaseOrderId = parseIntId(body['purchaseOrderId']);
      const refundMethod = typeof body['refundMethod'] === 'string' ? body['refundMethod'] : 'cash';
      const refundAccountId = parseIntId(body['refundAccountId']);
      const reason = typeof body['reason'] === 'string' ? body['reason'].trim().slice(0, 240) : '';
      const immediateDisposition =
        body['disposition'] === 'sellable' || body['disposition'] === 'damaged'
          ? String(body['disposition'])
          : 'awaiting_inspection';
      const rawItems = Array.isArray(body['items']) ? body['items'] : [];

      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Select at least one item to return.' });
        return;
      }

      const created = await db.transaction(async (tx) => {
        const now = new Date();
        const returnNumber = makeDocNumber('RET');
        const accMap = await getAccountMapByCode(tx, shopId);
        const payAccId = refundAccountId || accMap.get(refundMethod === 'bank' ? '1010' : '1000')?.id;

        let totalRefund = 0;
        let totalCostRecovered = 0;

        const [retRow] = await tx
          .insert(returns)
          .values({
            shopId,
            returnNumber,
            returnType,
            orderId,
            supplierId,
            purchaseOrderId,
            status: returnType === 'supplier_return' || immediateDisposition !== 'awaiting_inspection'
              ? 'completed'
              : 'awaiting_inspection',
            refundAmount: 0,
            refundAccountId: payAccId || null,
            refundMethod,
            reason,
            createdBy: req.owner!.username
          })
          .returning();

        for (const item of rawItems) {
          if (!item || typeof item !== 'object') continue;
          const r = item as Record<string, unknown>;
          const vid = parseIntId(r['variantId']);
          const qty = Math.floor(Number(r['quantity']) || 0);
          const exchangeVariantId = parseIntId(r['exchangeVariantId']);
          if (!vid || qty <= 0) continue;

          const [v] = await tx
            .select({
              id: productVariants.id,
              productId: productVariants.productId,
              stockQty: productVariants.stockQty,
              onHandQty: productVariants.onHandQty,
              reservedQty: productVariants.reservedQty,
              damagedQty: productVariants.damagedQty,
              returnedInspectQty: productVariants.returnedInspectQty,
              avgCostCents: productVariants.avgCostCents,
              costCents: productVariants.costCents,
              vPrice: productVariants.sellingPriceCents,
              pPrice: products.sellingPriceCents,
              pCost: products.wholesaleCostCents
            })
            .from(productVariants)
            .innerJoin(products, eq(productVariants.productId, products.id))
            .where(and(eq(productVariants.id, vid), eq(productVariants.shopId, shopId)))
            .for('update');

          if (!v) continue;

          let unitPrice = Number(r['unitPrice']) || v.vPrice || v.pPrice;
          let unitCost = v.avgCostCents || v.costCents || v.pCost || 0;
          if (orderId) {
            const [oi] = await tx
              .select()
              .from(orderItems)
              .where(
                and(
                  eq(orderItems.orderId, orderId),
                  eq(orderItems.variantId, v.id),
                  eq(orderItems.shopId, shopId)
                )
              )
              .limit(1);
            if (oi) {
              unitPrice = oi.unitPriceCents;
              if (typeof oi.unitCostCents === 'number') unitCost = oi.unitCostCents;
            }
          }

          if (returnType === 'supplier_return') {
            const baseOnHand =
              v.onHandQty === 0 && v.reservedQty === 0 && v.stockQty > 0 ? v.stockQty : v.onHandQty;
            const deduct = Math.min(baseOnHand, qty);
            const nextOnHand = baseOnHand - deduct;
            const nextAvail = Math.max(0, nextOnHand - v.reservedQty);

            await tx
              .update(productVariants)
              .set({ onHandQty: nextOnHand, stockQty: nextAvail, updatedAt: now })
              .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, shopId)));

            await recordInventoryMovement(tx, {
              shopId,
              productId: v.productId,
              variantId: v.id,
              movementType: 'supplier_return',
              bucket: 'on_hand',
              qtyBefore: baseOnHand,
              qtyDelta: -deduct,
              qtyAfter: nextOnHand,
              unitCost,
              reason: reason || `Returned to supplier (#${returnNumber})`,
              actorUsername: req.owner!.username,
              referenceType: 'return',
              referenceId: String(retRow.id)
            });

            totalRefund += unitCost * deduct;
            totalCostRecovered += unitCost * deduct;
            await tx.insert(returnItems).values({
              shopId,
              returnId: retRow.id,
              productId: v.productId,
              variantId: v.id,
              quantity: deduct,
              unitPrice: unitCost,
              unitCost,
              disposition: 'returned_to_supplier',
              inspectedBy: req.owner!.username,
              inspectedAt: now
            });
          } else {
            // Customer return or exchange: inspect condition carefully!
            const lineRefund = Math.round(unitPrice * qty);
            totalRefund += lineRefund;

            if (immediateDisposition === 'sellable') {
              const baseOnHand =
                v.onHandQty === 0 && v.reservedQty === 0 && v.stockQty > 0 ? v.stockQty : v.onHandQty;
              const nextOnHand = baseOnHand + qty;
              const nextAvail = Math.max(0, nextOnHand - v.reservedQty);
              await tx
                .update(productVariants)
                .set({ onHandQty: nextOnHand, stockQty: nextAvail, updatedAt: now })
                .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, shopId)));

              await recordInventoryMovement(tx, {
                shopId,
                productId: v.productId,
                variantId: v.id,
                movementType: 'customer_return',
                bucket: 'on_hand',
                qtyBefore: baseOnHand,
                qtyDelta: qty,
                qtyAfter: nextOnHand,
                unitCost,
                reason: `Customer return sellable (#${returnNumber})`,
                actorUsername: req.owner!.username,
                referenceType: 'return',
                referenceId: String(retRow.id)
              });
              totalCostRecovered += unitCost * qty;
            } else if (immediateDisposition === 'damaged') {
              const nextDamaged = v.damagedQty + qty;
              await tx
                .update(productVariants)
                .set({ damagedQty: nextDamaged, updatedAt: now })
                .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, shopId)));

              await recordInventoryMovement(tx, {
                shopId,
                productId: v.productId,
                variantId: v.id,
                movementType: 'damaged_goods',
                bucket: 'damaged',
                qtyBefore: v.damagedQty,
                qtyDelta: qty,
                qtyAfter: nextDamaged,
                unitCost,
                reason: `Customer return damaged (#${returnNumber})`,
                actorUsername: req.owner!.username,
                referenceType: 'return',
                referenceId: String(retRow.id)
              });
            } else {
              // awaiting_inspection -> available stock does NOT increase yet!
              const nextInspect = v.returnedInspectQty + qty;
              await tx
                .update(productVariants)
                .set({ returnedInspectQty: nextInspect, updatedAt: now })
                .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, shopId)));

              await recordInventoryMovement(tx, {
                shopId,
                productId: v.productId,
                variantId: v.id,
                movementType: 'customer_return',
                bucket: 'returned_inspect',
                qtyBefore: v.returnedInspectQty,
                qtyDelta: qty,
                qtyAfter: nextInspect,
                unitCost,
                reason: `Returned awaiting inspection (#${returnNumber})`,
                actorUsername: req.owner!.username,
                referenceType: 'return',
                referenceId: String(retRow.id)
              });
            }

            // If exchange, deduct replacement variant
            if (returnType === 'exchange' && exchangeVariantId) {
              const [exV] = await tx
                .select()
                .from(productVariants)
                .where(and(eq(productVariants.id, exchangeVariantId), eq(productVariants.shopId, shopId)))
                .for('update');
              if (exV && exV.stockQty >= qty) {
                const exBase = exV.onHandQty === 0 && exV.reservedQty === 0 && exV.stockQty > 0 ? exV.stockQty : exV.onHandQty;
                const exNext = Math.max(0, exBase - qty);
                await tx
                  .update(productVariants)
                  .set({ onHandQty: exNext, stockQty: Math.max(0, exNext - exV.reservedQty), updatedAt: now })
                  .where(and(eq(productVariants.id, exV.id), eq(productVariants.shopId, shopId)));
                await recordInventoryMovement(tx, {
                  shopId,
                  productId: exV.productId,
                  variantId: exV.id,
                  movementType: 'sale',
                  bucket: 'on_hand',
                  qtyBefore: exBase,
                  qtyDelta: -qty,
                  qtyAfter: exNext,
                  unitCost: exV.avgCostCents || exV.costCents || 0,
                  reason: `Exchange dispatch (#${returnNumber})`,
                  actorUsername: req.owner!.username,
                  referenceType: 'return',
                  referenceId: String(retRow.id)
                });
              }
            }

            await tx.insert(returnItems).values({
              shopId,
              returnId: retRow.id,
              productId: v.productId,
              variantId: v.id,
              exchangeVariantId,
              quantity: qty,
              unitPrice,
              unitCost,
              disposition: immediateDisposition,
              inspectedBy: immediateDisposition !== 'awaiting_inspection' ? req.owner!.username : '',
              inspectedAt: immediateDisposition !== 'awaiting_inspection' ? now : null
            });
          }
        }

        const explicitRefund = body['refundAmount'] !== undefined ? Math.max(0, Math.round(Number(body['refundAmount']) || 0)) : totalRefund;
        await tx
          .update(returns)
          .set({ refundAmount: explicitRefund, updatedAt: now })
          .where(and(eq(returns.id, retRow.id), eq(returns.shopId, shopId)));

        if (returnType === 'supplier_return' && totalCostRecovered > 0) {
          await postBalancedJournalEntry(tx, {
            shopId,
            description: `Supplier return #${returnNumber}`,
            category: 'return',
            sourceType: 'return',
            sourceId: String(retRow.id),
            idempotencyKey: `je-sup-ret-${retRow.id}`,
            createdBy: req.owner!.username,
            lines: [
              { accountCode: '2000', debitAmount: totalCostRecovered, creditAmount: 0, memo: returnNumber },
              { accountCode: '1200', debitAmount: 0, creditAmount: totalCostRecovered, memo: returnNumber }
            ]
          });
        } else {
          if (explicitRefund > 0 && payAccId && returnType === 'customer_return') {
            await postBalancedJournalEntry(tx, {
              shopId,
              description: `Customer refund for Return #${returnNumber}`,
              category: 'return',
              sourceType: 'return',
              sourceId: String(retRow.id),
              idempotencyKey: `je-cust-refund-${retRow.id}`,
              createdBy: req.owner!.username,
              lines: [
                { accountCode: '4900', debitAmount: explicitRefund, creditAmount: 0, memo: `Refund #${returnNumber}` },
                { accountId: payAccId, debitAmount: 0, creditAmount: explicitRefund, memo: `Cash/Bank refund` }
              ]
            });
          }
          if (totalCostRecovered > 0 && immediateDisposition === 'sellable') {
            await postBalancedJournalEntry(tx, {
              shopId,
              description: `Inventory restored for Return #${returnNumber}`,
              category: 'return',
              sourceType: 'return',
              sourceId: String(retRow.id),
              idempotencyKey: `je-cust-ret-inv-${retRow.id}`,
              createdBy: req.owner!.username,
              lines: [
                { accountCode: '1200', debitAmount: totalCostRecovered, creditAmount: 0, memo: `Sellable return` },
                { accountCode: '5000', debitAmount: 0, creditAmount: totalCostRecovered, memo: `COGS reversal` }
              ]
            });
          }
        }

        return retRow;
      });

      res.status(201).json({ ok: true, returnRecord: created });
    } catch (err) {
      console.error('Create return failed:', err);
      res.status(500).json({ error: 'Failed to record return.' });
    }
  });

  // Inspect awaiting return -> move to sellable (available) or damaged (never available!)
  router.post('/returns/:returnId/inspect', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const returnId = parseIntId(req.params['returnId']);
      const disposition =
        (req.body as Record<string, unknown>)?.['disposition'] === 'damaged' ? 'damaged' : 'sellable';

      if (!returnId) {
        res.status(400).json({ error: 'Invalid return ID.' });
        return;
      }

      await db.transaction(async (tx) => {
        const [ret] = await tx
          .select()
          .from(returns)
          .where(and(eq(returns.id, returnId), eq(returns.shopId, shopId)))
          .for('update');
        if (!ret) throw new Error('RETURN_NOT_FOUND');

        const items = await tx
          .select()
          .from(returnItems)
          .where(and(eq(returnItems.returnId, ret.id), eq(returnItems.shopId, shopId)));

        const now = new Date();
        let recoveredCost = 0;

        for (const it of items) {
          if (it.disposition !== 'awaiting_inspection') continue;
          const [v] = await tx
            .select()
            .from(productVariants)
            .where(and(eq(productVariants.id, it.variantId), eq(productVariants.shopId, shopId)))
            .for('update');
          if (!v) continue;

          const nextInspect = Math.max(0, v.returnedInspectQty - it.quantity);
          if (disposition === 'sellable') {
            const nextOnHand = v.onHandQty + it.quantity;
            const nextAvail = Math.max(0, nextOnHand - v.reservedQty);
            await tx
              .update(productVariants)
              .set({
                returnedInspectQty: nextInspect,
                onHandQty: nextOnHand,
                stockQty: nextAvail,
                updatedAt: now
              })
              .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, shopId)));

            await recordInventoryMovement(tx, {
              shopId,
              productId: v.productId,
              variantId: v.id,
              movementType: 'customer_return',
              bucket: 'on_hand',
              qtyBefore: v.onHandQty,
              qtyDelta: it.quantity,
              qtyAfter: nextOnHand,
              unitCost: it.unitCost,
              reason: `Inspection approved sellable (#${ret.returnNumber})`,
              actorUsername: req.owner!.username,
              referenceType: 'return',
              referenceId: String(ret.id)
            });
            recoveredCost += it.unitCost * it.quantity;
          } else {
            const nextDamaged = v.damagedQty + it.quantity;
            await tx
              .update(productVariants)
              .set({
                returnedInspectQty: nextInspect,
                damagedQty: nextDamaged,
                updatedAt: now
              })
              .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, shopId)));

            await recordInventoryMovement(tx, {
              shopId,
              productId: v.productId,
              variantId: v.id,
              movementType: 'damaged_goods',
              bucket: 'damaged',
              qtyBefore: v.damagedQty,
              qtyDelta: it.quantity,
              qtyAfter: nextDamaged,
              unitCost: it.unitCost,
              reason: `Inspection marked damaged (#${ret.returnNumber})`,
              actorUsername: req.owner!.username,
              referenceType: 'return',
              referenceId: String(ret.id)
            });
          }

          await tx
            .update(returnItems)
            .set({ disposition, inspectedBy: req.owner!.username, inspectedAt: now })
            .where(and(eq(returnItems.id, it.id), eq(returnItems.shopId, shopId)));
        }

        if (recoveredCost > 0) {
          await postBalancedJournalEntry(tx, {
            shopId,
            description: `Sellable return inventory restored (#${ret.returnNumber})`,
            category: 'return',
            sourceType: 'return_inspect',
            sourceId: String(ret.id),
            idempotencyKey: `je-ret-insp-${ret.id}`,
            createdBy: req.owner!.username,
            lines: [
              { accountCode: '1200', debitAmount: recoveredCost, creditAmount: 0, memo: ret.returnNumber },
              { accountCode: '5000', debitAmount: 0, creditAmount: recoveredCost, memo: ret.returnNumber }
            ]
          });
        }

        await tx
          .update(returns)
          .set({ status: 'completed', updatedAt: now })
          .where(and(eq(returns.id, ret.id), eq(returns.shopId, shopId)));
      });

      res.json({ ok: true, disposition });
    } catch (err) {
      if (err instanceof Error && err.message === 'RETURN_NOT_FOUND') {
        res.status(404).json({ error: 'Return record not found.' });
        return;
      }
      console.error('Inspect return failed:', err);
      res.status(500).json({ error: 'Failed to inspect returned stock.' });
    }
  });

  // ============================================================================
  // G. BOOKKEEPING: CHART OF ACCOUNTS, BALANCES, JOURNAL & MULTI-CURRENCY RATES
  // ============================================================================
  router.get('/accounting', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const [accounts, entries, lines, rates, shopRow] = await Promise.all([
        db
          .select()
          .from(financialAccounts)
          .where(eq(financialAccounts.shopId, shopId))
          .orderBy(asc(financialAccounts.code)),
        db
          .select()
          .from(journalEntries)
          .where(eq(journalEntries.shopId, shopId))
          .orderBy(desc(journalEntries.entryDate), desc(journalEntries.id))
          .limit(150),
        db.select().from(journalLines).where(eq(journalLines.shopId, shopId)),
        db
          .select()
          .from(exchangeRates)
          .where(eq(exchangeRates.shopId, shopId))
          .orderBy(desc(exchangeRates.effectiveAt)),
        db
          .select({ currency: shops.currency, costingMethod: shops.costingMethod, usdRateIqd: shops.usdRateIqd })
          .from(shops)
          .where(eq(shops.id, shopId))
          .limit(1)
      ]);

      const accTotals = new Map<number, { debit: number; credit: number }>();
      const linesByEntry = new Map<number, typeof lines>();
      for (const l of lines) {
        const cur = accTotals.get(l.accountId) || { debit: 0, credit: 0 };
        cur.debit += l.debitAmount;
        cur.credit += l.creditAmount;
        accTotals.set(l.accountId, cur);

        const arr = linesByEntry.get(l.journalEntryId) || [];
        arr.push(l);
        linesByEntry.set(l.journalEntryId, arr);
      }

      const accById = new Map(accounts.map((a) => [a.id, a]));
      const accountsWithBalances = accounts.map((a) => {
        const tot = accTotals.get(a.id) || { debit: 0, credit: 0 };
        const normalDebit = a.accountType === 'asset' || a.accountType === 'expense' || a.subType === 'returns_contra';
        const balance = normalDebit ? tot.debit - tot.credit : tot.credit - tot.debit;
        return {
          ...a,
          debitTotal: tot.debit,
          creditTotal: tot.credit,
          balance
        };
      });

      res.json({
        settings: shopRow[0] || { currency: 'IQD', costingMethod: 'weighted_average', usdRateIqd: 1500 },
        accounts: accountsWithBalances,
        exchangeRates: rates.map((r) => ({
          ...r,
          rate: r.rateMicros / 1_000_000,
          effectiveAt: r.effectiveAt.toISOString()
        })),
        entries: entries.map((e) => ({
          ...e,
          entryDate: e.entryDate.toISOString(),
          createdAt: e.createdAt.toISOString(),
          lines: (linesByEntry.get(e.id) || []).map((l) => ({
            ...l,
            accountCode: accById.get(l.accountId)?.code || '',
            accountName: accById.get(l.accountId)?.name || ''
          }))
        }))
      });
    } catch (err) {
      console.error('Load accounting failed:', err);
      res.status(500).json({ error: 'Failed to load financial ledger.' });
    }
  });

  router.post('/accounting/accounts', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const body = (req.body || {}) as Record<string, unknown>;
      const code = typeof body['code'] === 'string' ? body['code'].trim().slice(0, 16) : '';
      const name = typeof body['name'] === 'string' ? body['name'].trim().slice(0, 80) : '';
      const accountType = ['asset', 'liability', 'equity', 'income', 'expense'].includes(String(body['accountType']))
        ? String(body['accountType'])
        : 'asset';
      const subType = typeof body['subType'] === 'string' ? body['subType'].trim().slice(0, 40) : 'bank';
      const currency = typeof body['currency'] === 'string' ? body['currency'].toUpperCase() : 'IQD';

      if (!code || !name) {
        res.status(400).json({ error: 'Account code and name are required.' });
        return;
      }

      const [created] = await db
        .insert(financialAccounts)
        .values({ shopId, code, name, accountType, subType, currency, isSystem: false, isActive: true })
        .returning();

      res.status(201).json({ ok: true, account: created });
    } catch (err) {
      console.error('Create financial account failed:', err);
      res.status(409).json({ error: 'Account code already exists for this store.' });
    }
  });

  router.post('/accounting/manual-journal', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const body = (req.body || {}) as Record<string, unknown>;
      const description = typeof body['description'] === 'string' ? body['description'].trim().slice(0, 240) : '';
      const debitAccountId = parseIntId(body['debitAccountId']);
      const creditAccountId = parseIntId(body['creditAccountId']);
      const rawAmount = Number(body['amount']);
      const currency = typeof body['currency'] === 'string' ? body['currency'].toUpperCase() : 'IQD';

      if (!description || !debitAccountId || !creditAccountId || debitAccountId === creditAccountId || !Number.isFinite(rawAmount) || rawAmount <= 0) {
        res.status(400).json({ error: 'Select distinct debit/credit accounts and a positive amount.' });
        return;
      }

      const entryId = await db.transaction(async (tx) => {
        const conv = await resolveCurrencyAmount(tx, shopId, currency, rawAmount);
        return postBalancedJournalEntry(tx, {
          shopId,
          description,
          category: 'adjustment',
          currency: conv.currency,
          exchangeRateMicros: conv.exchangeRateMicros,
          originalAmount: conv.originalAmount,
          baseAmount: conv.baseAmount,
          sourceType: 'manual',
          sourceId: String(Date.now()),
          idempotencyKey: `je-manual-${shopId}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          createdBy: req.owner!.username,
          lines: [
            { accountId: debitAccountId, debitAmount: conv.baseAmount, creditAmount: 0, memo: description },
            { accountId: creditAccountId, debitAmount: 0, creditAmount: conv.baseAmount, memo: description }
          ]
        });
      });

      res.status(201).json({ ok: true, entryId });
    } catch (err) {
      console.error('Manual journal failed:', err);
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post journal entry.' });
    }
  });

  router.post('/accounting/rates', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      const body = (req.body || {}) as Record<string, unknown>;
      const fromCurrency = typeof body['fromCurrency'] === 'string' ? body['fromCurrency'].toUpperCase().trim() : 'USD';
      const rate = Number(body['rate']);

      if (!fromCurrency || !Number.isFinite(rate) || rate <= 0) {
        res.status(400).json({ error: 'Valid currency code and positive exchange rate are required.' });
        return;
      }

      const [created] = await db.transaction(async (tx) => {
        const [r] = await tx
          .insert(exchangeRates)
          .values({
            shopId,
            fromCurrency,
            toCurrency: 'IQD',
            rateMicros: Math.round(rate * 1_000_000),
            createdBy: req.owner!.username
          })
          .returning();

        if (fromCurrency === 'USD') {
          await tx
            .update(shops)
            .set({ usdRateIqd: Math.round(rate), updatedAt: new Date() })
            .where(eq(shops.id, shopId));
        }
        return [r];
      });

      res.status(201).json({ ok: true, exchangeRate: { ...created, rate: created.rateMicros / 1_000_000 } });
    } catch (err) {
      console.error('Update exchange rate failed:', err);
      res.status(500).json({ error: 'Failed to save exchange rate.' });
    }
  });

  // ============================================================================
  // H. REPORTS & ANALYTICS (FILTERED SERVER CALCULATIONS FOR CSV & PDF EXPORT)
  // ============================================================================
  router.get('/reports', async (req: AuthedRequest, res: Response) => {
    try {
      const shopId = req.owner!.shopId;
      await ensureShopInitialized(shopId);
      const reportType = typeof req.query['type'] === 'string' ? req.query['type'] : 'profit_loss';
      const categoryFilter = typeof req.query['category'] === 'string' ? req.query['category'] : 'all';
      const supplierFilter = parseIntId(req.query['supplierId']);
      const payFilter = typeof req.query['paymentStatus'] === 'string' ? req.query['paymentStatus'] : 'all';
      const { preset, start, end } = resolveDateRange(req.query as Record<string, unknown>);

      const [prodRows, varRows, ordRows, ordItems, poRows, supRows, expRows, movRows, retRows, custRows, accRows, jLines, jEntries] =
        await Promise.all([
          db.select().from(products).where(eq(products.shopId, shopId)),
          db.select().from(productVariants).where(eq(productVariants.shopId, shopId)),
          db
            .select()
            .from(orders)
            .where(and(eq(orders.shopId, shopId), gte(orders.createdAt, start), lte(orders.createdAt, end)))
            .orderBy(desc(orders.createdAt)),
          db.select().from(orderItems).where(eq(orderItems.shopId, shopId)),
          db
            .select()
            .from(purchaseOrders)
            .where(eq(purchaseOrders.shopId, shopId))
            .orderBy(desc(purchaseOrders.createdAt)),
          db.select().from(suppliers).where(eq(suppliers.shopId, shopId)),
          db
            .select()
            .from(expenses)
            .where(and(eq(expenses.shopId, shopId), gte(expenses.expenseDate, start), lte(expenses.expenseDate, end)))
            .orderBy(desc(expenses.expenseDate)),
          db
            .select()
            .from(inventoryMovements)
            .where(and(eq(inventoryMovements.shopId, shopId), gte(inventoryMovements.createdAt, start), lte(inventoryMovements.createdAt, end)))
            .orderBy(desc(inventoryMovements.createdAt))
            .limit(400),
          db
            .select()
            .from(returns)
            .where(and(eq(returns.shopId, shopId), gte(returns.createdAt, start), lte(returns.createdAt, end)))
            .orderBy(desc(returns.createdAt)),
          db.select().from(customers).where(eq(customers.shopId, shopId)),
          db.select().from(financialAccounts).where(eq(financialAccounts.shopId, shopId)),
          db.select().from(journalLines).where(eq(journalLines.shopId, shopId)),
          db
            .select()
            .from(journalEntries)
            .where(and(eq(journalEntries.shopId, shopId), gte(journalEntries.entryDate, start), lte(journalEntries.entryDate, end)))
        ]);

      const prodMap = new Map(prodRows.map((p) => [p.id, p]));
      const supMap = new Map(supRows.map((s) => [s.id, s]));
      const filteredOrders = ordRows.filter((o) => {
        if (o.status === 'cancelled') return false;
        if (payFilter !== 'all' && o.paymentStatus !== payFilter) return false;
        return true;
      });
      const ordIdSet = new Set(filteredOrders.map((o) => o.id));
      const itemsInRange = ordItems.filter((it) => {
        if (!ordIdSet.has(it.orderId)) return false;
        if (categoryFilter !== 'all' && it.productId && prodMap.get(it.productId)?.categorySlug !== categoryFilter) {
          return false;
        }
        return true;
      });

      const activeExp = expRows.filter((e) => e.status === 'active');
      const totalExp = activeExp.reduce((s, e) => s + e.baseAmount, 0);
      const totalRev = filteredOrders.reduce((s, o) => s + o.totalAmountCents, 0);
      const totalCogs = filteredOrders.reduce((s, o) => s + (o.totalCostCents || 0), 0);
      const totalReturnsRefund = retRows
        .filter((r) => r.returnType === 'customer_return')
        .reduce((s, r) => s + r.refundAmount, 0);
      const netRevenue = Math.max(0, totalRev - totalReturnsRefund);
      const grossProfit = netRevenue - totalCogs;
      const netProfit = grossProfit - totalExp;

      let columns: string[] = [];
      let rows: Array<Array<string | number>> = [];
      const summary: Array<{ label: string; value: string | number; isMoney?: boolean }> = [];

      if (reportType === 'profit_loss') {
        columns = ['Line Item', 'Category', 'Amount'];
        rows = [
          ['Gross Sales Revenue', 'Income', totalRev],
          ['Sales Returns & Refunds', 'Contra Income', -totalReturnsRefund],
          ['Net Sales Revenue', 'Income', netRevenue],
          ['Cost of Goods Sold (COGS)', 'Cost of Sales', -totalCogs],
          ['Gross Profit', 'Margin', grossProfit],
          ...activeExp.map((e) => [`Expense: ${e.description}`, e.category, -e.baseAmount]),
          ['Total Operating Expenses', 'Expenses', -totalExp],
          ['Net Operating Profit', 'Bottom Line', netProfit]
        ];
        summary.push(
          { label: 'Net Revenue', value: netRevenue, isMoney: true },
          { label: 'COGS', value: totalCogs, isMoney: true },
          { label: 'Gross Profit', value: grossProfit, isMoney: true },
          { label: 'Net Profit', value: netProfit, isMoney: true }
        );
      } else if (reportType === 'cash_flow') {
        const cashAccIds = new Set(
          accRows.filter((a) => a.subType === 'cash' || a.subType === 'bank').map((a) => a.id)
        );
        const entryMap = new Map(jEntries.map((e) => [e.id, e]));
        let inflow = 0;
        let outflow = 0;
        columns = ['Date', 'Entry #', 'Description', 'Inflow', 'Outflow'];
        for (const l of jLines) {
          if (!cashAccIds.has(l.accountId)) continue;
          const je = entryMap.get(l.journalEntryId);
          if (!je) continue;
          inflow += l.debitAmount;
          outflow += l.creditAmount;
          rows.push([
            je.entryDate.toISOString().slice(0, 10),
            je.entryNumber,
            je.description,
            l.debitAmount,
            l.creditAmount
          ]);
        }
        summary.push(
          { label: 'Cash Inflow', value: inflow, isMoney: true },
          { label: 'Cash Outflow', value: outflow, isMoney: true },
          { label: 'Net Cash Flow', value: inflow - outflow, isMoney: true }
        );
      } else if (reportType === 'inventory_valuation') {
        columns = ['Product', 'SKU', 'Variant', 'On Hand', 'Reserved', 'Available', 'Avg Unit Cost', 'Total Value'];
        let totVal = 0;
        let totUnits = 0;
        for (const v of varRows) {
          const p = prodMap.get(v.productId);
          if (!p || p.isArchived) continue;
          if (categoryFilter !== 'all' && p.categorySlug !== categoryFilter) continue;
          const cost = v.avgCostCents || v.costCents || p.wholesaleCostCents || 0;
          const val = v.onHandQty * cost;
          totVal += val;
          totUnits += v.onHandQty;
          rows.push([
            p.name,
            v.variantSku || p.sku,
            `${v.sizeLabel} / ${v.colorName}`,
            v.onHandQty,
            v.reservedQty,
            v.stockQty,
            cost,
            val
          ]);
        }
        summary.push(
          { label: 'Physical Units', value: totUnits },
          { label: 'Inventory Value', value: totVal, isMoney: true }
        );
      } else if (
        reportType === 'daily_sales' ||
        reportType === 'weekly_sales' ||
        reportType === 'monthly_sales' ||
        reportType === 'annual_sales'
      ) {
        columns = ['Period', 'Orders', 'Units', 'Revenue', 'COGS', 'Gross Profit'];
        const buckets = new Map<string, { orders: number; qty: number; rev: number; cogs: number }>();
        for (const o of filteredOrders) {
          const d = o.createdAt;
          let key = d.toISOString().slice(0, 10);
          if (reportType === 'monthly_sales') key = d.toISOString().slice(0, 7);
          else if (reportType === 'annual_sales') key = String(d.getUTCFullYear());
          else if (reportType === 'weekly_sales') {
            const tmp = new Date(d);
            tmp.setUTCDate(tmp.getUTCDate() - tmp.getUTCDay());
            key = `Week of ${tmp.toISOString().slice(0, 10)}`;
          }
          const b = buckets.get(key) || { orders: 0, qty: 0, rev: 0, cogs: 0 };
          b.orders += 1;
          b.qty += o.totalQuantity;
          b.rev += o.totalAmountCents;
          b.cogs += o.totalCostCents || 0;
          buckets.set(key, b);
        }
        for (const [k, b] of buckets.entries()) {
          rows.push([k, b.orders, b.qty, b.rev, b.cogs, b.rev - b.cogs]);
        }
        summary.push(
          { label: 'Orders', value: filteredOrders.length },
          { label: 'Revenue', value: totalRev, isMoney: true },
          { label: 'Gross Profit', value: totalRev - totalCogs, isMoney: true }
        );
      } else if (reportType === 'purchases' || reportType === 'supplier_history' || reportType === 'outstanding_suppliers') {
        columns = ['PO #', 'Supplier', 'Status', 'Payment', 'Total', 'Paid', 'Balance', 'Date'];
        const pos = poRows.filter((po) => {
          if (supplierFilter && po.supplierId !== supplierFilter) return false;
          if (payFilter !== 'all' && po.paymentStatus !== payFilter) return false;
          if (reportType === 'outstanding_suppliers' && po.totalAmount - po.paidAmount <= 0) return false;
          return po.status !== 'cancelled';
        });
        for (const po of pos) {
          rows.push([
            po.poNumber,
            supMap.get(po.supplierId)?.name || 'Supplier',
            po.status,
            po.paymentStatus,
            po.totalAmount,
            po.paidAmount,
            Math.max(0, po.totalAmount - po.paidAmount),
            po.createdAt.toISOString().slice(0, 10)
          ]);
        }
        const totPo = pos.reduce((s, p) => s + p.totalAmount, 0);
        const totBal = pos.reduce((s, p) => s + Math.max(0, p.totalAmount - p.paidAmount), 0);
        summary.push(
          { label: 'Total Purchases', value: totPo, isMoney: true },
          { label: 'Outstanding AP', value: totBal, isMoney: true }
        );
      } else if (reportType === 'expenses') {
        columns = ['Date', 'Expense #', 'Category', 'Description', 'Payee', 'Status', 'Amount'];
        for (const e of expRows) {
          rows.push([
            e.expenseDate.toISOString().slice(0, 10),
            e.expenseNumber,
            e.category,
            e.description,
            e.payeeName || supMap.get(e.supplierId || 0)?.name || '-',
            e.status,
            e.baseAmount
          ]);
        }
        summary.push({ label: 'Active Expenses', value: totalExp, isMoney: true });
      } else if (reportType === 'inventory_movements' || reportType === 'stock_adjustments') {
        columns = ['Date', 'Product', 'Type', 'Bucket', 'Before', 'Delta', 'After', 'Reason', 'User'];
        const list =
          reportType === 'stock_adjustments'
            ? movRows.filter((m) =>
                ['manual_increase', 'manual_decrease', 'damaged_goods', 'lost_stolen', 'stock_correction'].includes(
                  m.movementType
                )
              )
            : movRows;
        for (const m of list) {
          rows.push([
            m.createdAt.toISOString().slice(0, 16).replace('T', ' '),
            prodMap.get(m.productId)?.name || 'Product',
            m.movementType,
            m.bucket,
            m.qtyBefore,
            m.qtyDelta,
            m.qtyAfter,
            m.reason,
            m.actorUsername
          ]);
        }
        summary.push({ label: 'Movements', value: list.length });
      } else if (reportType === 'low_stock' || reportType === 'out_of_stock') {
        columns = ['Product', 'SKU', 'Variant', 'Available', 'Min Stock', 'Incoming', 'Suggested Reorder'];
        for (const v of varRows) {
          const p = prodMap.get(v.productId);
          if (!p || p.isArchived) continue;
          const minLvl = Math.max(1, v.minStockLevel || p.minStockLevel || 3);
          const match = reportType === 'out_of_stock' ? v.stockQty <= 0 : v.stockQty > 0 && v.stockQty <= minLvl;
          if (!match) continue;
          rows.push([
            p.name,
            v.variantSku || p.sku,
            `${v.sizeLabel} / ${v.colorName}`,
            v.stockQty,
            minLvl,
            v.incomingQty,
            Math.max(5, minLvl * 3 - v.stockQty - v.incomingQty)
          ]);
        }
        summary.push({ label: 'Alert Variants', value: rows.length });
      } else if (reportType === 'best_selling' || reportType === 'profit_by_product' || reportType === 'slow_moving') {
        const byProd = new Map<number, { name: string; sku: string; qty: number; rev: number; cogs: number }>();
        for (const p of prodRows) {
          if (p.isArchived) continue;
          if (categoryFilter !== 'all' && p.categorySlug !== categoryFilter) continue;
          byProd.set(p.id, { name: p.name, sku: p.sku, qty: 0, rev: 0, cogs: 0 });
        }
        for (const it of itemsInRange) {
          if (!it.productId || !byProd.has(it.productId)) continue;
          const rec = byProd.get(it.productId)!;
          rec.qty += it.quantity;
          rec.rev += it.lineTotalCents;
          rec.cogs += (it.unitCostCents || 0) * it.quantity;
        }
        const arr = Array.from(byProd.values()).filter((x) =>
          reportType === 'slow_moving' ? x.qty === 0 : x.qty > 0
        );
        arr.sort((a, b) => (reportType === 'slow_moving' ? a.name.localeCompare(b.name) : b.qty - a.qty));
        columns = ['Product', 'SKU', 'Units Sold', 'Revenue', 'COGS', 'Gross Profit'];
        rows = arr.map((x) => [x.name, x.sku, x.qty, x.rev, x.cogs, x.rev - x.cogs]);
        summary.push({ label: 'Products Listed', value: rows.length });
      } else if (reportType === 'profit_by_category') {
        const byCat = new Map<string, { qty: number; rev: number; cogs: number }>();
        for (const it of itemsInRange) {
          const cat = (it.productId && prodMap.get(it.productId)?.categorySlug) || 'other';
          const rec = byCat.get(cat) || { qty: 0, rev: 0, cogs: 0 };
          rec.qty += it.quantity;
          rec.rev += it.lineTotalCents;
          rec.cogs += (it.unitCostCents || 0) * it.quantity;
          byCat.set(cat, rec);
        }
        columns = ['Category', 'Units Sold', 'Revenue', 'COGS', 'Gross Profit'];
        rows = Array.from(byCat.entries()).map(([cat, r]) => [cat, r.qty, r.rev, r.cogs, r.rev - r.cogs]);
        summary.push({ label: 'Categories', value: rows.length });
      } else if (reportType === 'customer_balances') {
        const unpaidByCust = new Map<number, number>();
        for (const o of ordRows) {
          if (o.status === 'cancelled' || !o.customerId) continue;
          unpaidByCust.set(
            o.customerId,
            (unpaidByCust.get(o.customerId) || 0) + Math.max(0, o.totalAmountCents - o.paidAmountCents)
          );
        }
        columns = ['Customer', 'Phone', 'Governorate', 'Orders', 'Total Spent', 'Outstanding Balance'];
        rows = custRows.map((c) => [
          c.fullName,
          c.normalizedPhone,
          c.governorate,
          c.orderCount,
          c.totalSpentCents,
          unpaidByCust.get(c.id) || 0
        ]);
        const totAr = rows.reduce((s, r) => s + Number(r[5]), 0);
        summary.push({ label: 'Total Customer Receivable', value: totAr, isMoney: true });
      } else if (reportType === 'returns_refunds') {
        columns = ['Return #', 'Type', 'Status', 'Refund Amount', 'Reason', 'Date'];
        rows = retRows.map((r) => [
          r.returnNumber,
          r.returnType,
          r.status,
          r.refundAmount,
          r.reason,
          r.createdAt.toISOString().slice(0, 10)
        ]);
        summary.push({ label: 'Total Refunds', value: totalReturnsRefund, isMoney: true });
      } else if (reportType === 'trial_balance') {
        const totals = new Map<number, { dr: number; cr: number }>();
        for (const l of jLines) {
          const cur = totals.get(l.accountId) || { dr: 0, cr: 0 };
          cur.dr += l.debitAmount;
          cur.cr += l.creditAmount;
          totals.set(l.accountId, cur);
        }
        let sumDr = 0;
        let sumCr = 0;
        columns = ['Code', 'Account', 'Type', 'Debit', 'Credit'];
        rows = accRows
          .slice()
          .sort((a, b) => a.code.localeCompare(b.code))
          .map((a) => {
            const t = totals.get(a.id) || { dr: 0, cr: 0 };
            sumDr += t.dr;
            sumCr += t.cr;
            return [a.code, a.name, a.accountType, t.dr, t.cr];
          });
        summary.push(
          { label: 'Total Debit', value: sumDr, isMoney: true },
          { label: 'Total Credit', value: sumCr, isMoney: true },
          { label: 'Out of Balance', value: Math.abs(sumDr - sumCr), isMoney: true }
        );
      } else if (reportType === 'balance_sheet') {
        const totals = new Map<number, { dr: number; cr: number }>();
        for (const l of jLines) {
          const cur = totals.get(l.accountId) || { dr: 0, cr: 0 };
          cur.dr += l.debitAmount;
          cur.cr += l.creditAmount;
          totals.set(l.accountId, cur);
        }
        let assets = 0;
        let liabilities = 0;
        let equity = 0;
        columns = ['Code', 'Account', 'Category', 'Balance'];
        for (const a of accRows.slice().sort((a, b) => a.code.localeCompare(b.code))) {
          const t = totals.get(a.id) || { dr: 0, cr: 0 };
          if (a.accountType === 'asset') {
            const bal = t.dr - t.cr;
            assets += bal;
            rows.push([a.code, a.name, 'Asset', bal]);
          } else if (a.accountType === 'liability') {
            const bal = t.cr - t.dr;
            liabilities += bal;
            rows.push([a.code, a.name, 'Liability', bal]);
          } else if (a.accountType === 'equity') {
            const bal = t.cr - t.dr;
            equity += bal;
            rows.push([a.code, a.name, 'Equity', bal]);
          }
        }
        const netEarn = totalRev - totalReturnsRefund - totalCogs - totalExp;
        rows.push(['3999', 'Current Period Net Profit / Loss', 'Equity', netEarn]);
        equity += netEarn;
        summary.push(
          { label: 'Total Assets', value: assets, isMoney: true },
          { label: 'Total Liabilities', value: liabilities, isMoney: true },
          { label: 'Total Equity + Earnings', value: equity, isMoney: true }
        );
      } else if (reportType === 'damaged_goods') {
        columns = ['Product', 'SKU', 'Variant', 'Damaged Qty', 'Awaiting Inspect', 'Avg Unit Cost', 'Damaged Value'];
        let totDmgVal = 0;
        for (const v of varRows) {
          if (v.damagedQty <= 0 && v.returnedInspectQty <= 0) continue;
          const p = prodMap.get(v.productId);
          if (!p) continue;
          const cost = v.avgCostCents || v.costCents || p.wholesaleCostCents || 0;
          const val = v.damagedQty * cost;
          totDmgVal += val;
          rows.push([
            p.name,
            v.variantSku || p.sku,
            `${v.sizeLabel} / ${v.colorName}`,
            v.damagedQty,
            v.returnedInspectQty,
            cost,
            val
          ]);
        }
        summary.push({ label: 'Damaged Stock Cost', value: totDmgVal, isMoney: true });
      } else if (reportType === 'fast_moving') {
        const byProd = new Map<number, { name: string; sku: string; qty: number; rev: number; cogs: number }>();
        for (const it of itemsInRange) {
          if (!it.productId) continue;
          const p = prodMap.get(it.productId);
          if (!p) continue;
          const rec = byProd.get(p.id) || { name: p.name, sku: p.sku, qty: 0, rev: 0, cogs: 0 };
          rec.qty += it.quantity;
          rec.rev += it.lineTotalCents;
          rec.cogs += (it.unitCostCents || 0) * it.quantity;
          byProd.set(p.id, rec);
        }
        const sorted = Array.from(byProd.values()).sort((a, b) => b.qty - a.qty).slice(0, 30);
        columns = ['Product', 'SKU', 'Units Sold', 'Revenue', 'COGS', 'Gross Profit'];
        rows = sorted.map((x) => [x.name, x.sku, x.qty, x.rev, x.cogs, x.rev - x.cogs]);
        summary.push({ label: 'Fast-Moving Items', value: rows.length });
      }

      res.json({
        reportType,
        preset,
        from: start.toISOString(),
        to: end.toISOString(),
        columns,
        rows,
        summary
      });
    } catch (err) {
      console.error('Generate report failed:', err);
      res.status(500).json({ error: 'Failed to generate report.' });
    }
  });
}
