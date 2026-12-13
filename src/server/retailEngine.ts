import crypto from 'node:crypto';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  customers,
  exchangeRates,
  expenses,
  financialAccounts,
  inventoryMovements,
  journalEntries,
  journalLines,
  orderItems,
  orders,
  payments,
  products,
  productVariants,
  shops
} from '../db/schema.ts';

export type TxLike = Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db;

export const DEFAULT_ACCOUNTS: Array<{
  code: string;
  name: string;
  accountType: 'asset' | 'liability' | 'equity' | 'income' | 'expense';
  subType: string;
}> = [
  { code: '1000', name: 'Cash Register', accountType: 'asset', subType: 'cash' },
  { code: '1010', name: 'Main Bank Account', accountType: 'asset', subType: 'bank' },
  { code: '1020', name: 'Mobile Wallet (ZainCash / Qi)', accountType: 'asset', subType: 'cash' },
  { code: '1100', name: 'Accounts Receivable (Customers)', accountType: 'asset', subType: 'ar' },
  { code: '1200', name: 'Inventory Asset', accountType: 'asset', subType: 'inventory' },
  { code: '2000', name: 'Accounts Payable (Suppliers)', accountType: 'liability', subType: 'ap' },
  { code: '2100', name: 'Customer Deposits & Refunds', accountType: 'liability', subType: 'refunds_payable' },
  { code: '3000', name: 'Owner Equity & Opening Capital', accountType: 'equity', subType: 'equity' },
  { code: '4000', name: 'Product Sales Revenue', accountType: 'income', subType: 'revenue' },
  { code: '4100', name: 'Delivery Fee Income', accountType: 'income', subType: 'delivery_income' },
  { code: '4200', name: 'Other Business Income', accountType: 'income', subType: 'other_income' },
  { code: '4900', name: 'Sales Returns & Allowances', accountType: 'income', subType: 'returns_contra' },
  { code: '5000', name: 'Cost of Goods Sold (COGS)', accountType: 'expense', subType: 'cogs' },
  { code: '5100', name: 'Inventory Shrinkage & Damage Loss', accountType: 'expense', subType: 'shrinkage' },
  { code: '6000', name: 'Shop Rent', accountType: 'expense', subType: 'rent' },
  { code: '6100', name: 'Employee Salaries', accountType: 'expense', subType: 'salaries' },
  { code: '6200', name: 'Electricity & Generator', accountType: 'expense', subType: 'electricity' },
  { code: '6300', name: 'Internet & Telecom', accountType: 'expense', subType: 'internet' },
  { code: '6400', name: 'Packaging Supplies', accountType: 'expense', subType: 'packaging' },
  { code: '6500', name: 'Delivery Expenses', accountType: 'expense', subType: 'delivery' },
  { code: '6600', name: 'Advertising & Marketing', accountType: 'expense', subType: 'advertising' },
  { code: '6700', name: 'Maintenance & Repairs', accountType: 'expense', subType: 'maintenance' },
  { code: '6800', name: 'Transportation', accountType: 'expense', subType: 'transportation' },
  { code: '6900', name: 'Other Operating Expenses', accountType: 'expense', subType: 'other' }
];

export const EXPENSE_CATEGORY_TO_ACCOUNT_CODE: Record<string, string> = {
  rent: '6000',
  salaries: '6100',
  electricity: '6200',
  internet: '6300',
  packaging: '6400',
  delivery: '6500',
  advertising: '6600',
  maintenance: '6700',
  transportation: '6800',
  other: '6900'
};

export function makeDocNumber(prefix: string): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rnd = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${y}${m}${d}-${rnd}`;
}

export async function ensureShopInitialized(shopId: number, tx: TxLike = db): Promise<void> {
  const [shopRow] = await tx
    .select({ id: shops.id, currency: shops.currency, usdRateIqd: shops.usdRateIqd })
    .from(shops)
    .where(eq(shops.id, shopId))
    .limit(1);

  if (!shopRow) return;

  const currency = shopRow.currency || 'IQD';
  await tx
    .insert(financialAccounts)
    .values(
      DEFAULT_ACCOUNTS.map((acc) => ({
        shopId,
        code: acc.code,
        name: acc.name,
        accountType: acc.accountType,
        subType: acc.subType,
        currency,
        isSystem: true,
        isActive: true
      }))
    )
    .onConflictDoNothing();

  const existingRates = await tx
    .select({ id: exchangeRates.id })
    .from(exchangeRates)
    .where(eq(exchangeRates.shopId, shopId))
    .limit(1);

  if (existingRates.length === 0) {
    await tx.insert(exchangeRates).values({
      shopId,
      fromCurrency: 'USD',
      toCurrency: currency,
      rateMicros: Math.max(1, shopRow.usdRateIqd || 1500) * 1_000_000,
      createdBy: 'system'
    });
  }

  // Backfill onHandQty and avgCostCents on legacy variants safely
  const variants = await tx
    .select({
      id: productVariants.id,
      productId: productVariants.productId,
      stockQty: productVariants.stockQty,
      onHandQty: productVariants.onHandQty,
      reservedQty: productVariants.reservedQty,
      avgCostCents: productVariants.avgCostCents,
      costCents: productVariants.costCents
    })
    .from(productVariants)
    .where(eq(productVariants.shopId, shopId));

  if (variants.length > 0) {
    const prods = await tx
      .select({ id: products.id, wholesaleCostCents: products.wholesaleCostCents })
      .from(products)
      .where(eq(products.shopId, shopId));
    const prodCostMap = new Map(prods.map((p) => [p.id, p.wholesaleCostCents]));

    const existingMovs = await tx
      .select({ variantId: inventoryMovements.variantId })
      .from(inventoryMovements)
      .where(eq(inventoryMovements.shopId, shopId))
      .limit(1);
    const needsInitialMovs = existingMovs.length === 0;

    for (const v of variants) {
      const updates: Partial<typeof productVariants.$inferInsert> = {};
      let effectiveOnHand = v.onHandQty;
      if (v.onHandQty === 0 && v.reservedQty === 0 && v.stockQty > 0) {
        effectiveOnHand = v.stockQty;
        updates.onHandQty = v.stockQty;
      }
      const pCost = prodCostMap.get(v.productId);
      const effectiveCost = v.avgCostCents || v.costCents || (typeof pCost === 'number' ? pCost : 0);
      if (v.avgCostCents === 0 && effectiveCost > 0) {
        updates.avgCostCents = effectiveCost;
      }
      if (Object.keys(updates).length > 0) {
        await tx
          .update(productVariants)
          .set(updates)
          .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, shopId)));
      }
      if (needsInitialMovs && effectiveOnHand > 0) {
        await tx.insert(inventoryMovements).values({
          shopId,
          productId: v.productId,
          variantId: v.id,
          movementType: 'initial_stock',
          bucket: 'on_hand',
          qtyBefore: 0,
          qtyDelta: effectiveOnHand,
          qtyAfter: effectiveOnHand,
          unitCost: effectiveCost,
          totalValue: effectiveCost * effectiveOnHand,
          reason: 'Opening catalog inventory sync',
          locationName: 'Main Store',
          actorUsername: 'system',
          referenceType: 'initial_sync',
          referenceId: String(v.id),
          idempotencyKey: `init-sync-${shopId}-${v.id}`
        });
      }
    }
  }
}

export async function getAccountMapByCode(
  tx: TxLike,
  shopId: number
): Promise<Map<string, { id: number; code: string; name: string; accountType: string; subType: string }>> {
  const rows = await tx
    .select({
      id: financialAccounts.id,
      code: financialAccounts.code,
      name: financialAccounts.name,
      accountType: financialAccounts.accountType,
      subType: financialAccounts.subType
    })
    .from(financialAccounts)
    .where(eq(financialAccounts.shopId, shopId));

  if (rows.length === 0) {
    await ensureShopInitialized(shopId, tx);
    const seeded = await tx
      .select({
        id: financialAccounts.id,
        code: financialAccounts.code,
        name: financialAccounts.name,
        accountType: financialAccounts.accountType,
        subType: financialAccounts.subType
      })
      .from(financialAccounts)
      .where(eq(financialAccounts.shopId, shopId));
    return new Map(seeded.map((r) => [r.code, r]));
  }
  return new Map(rows.map((r) => [r.code, r]));
}

export async function resolveCurrencyAmount(
  tx: TxLike,
  shopId: number,
  currency: string,
  amountInput: number,
  customRate?: number | null
): Promise<{
  currency: string;
  baseCurrency: string;
  exchangeRateMicros: number;
  originalAmount: number;
  baseAmount: number;
}> {
  const [shopRow] = await tx
    .select({ currency: shops.currency, usdRateIqd: shops.usdRateIqd })
    .from(shops)
    .where(eq(shops.id, shopId))
    .limit(1);

  const baseCurrency = shopRow?.currency || 'IQD';
  const cur = (currency || baseCurrency).toUpperCase().trim();
  const baseFactor = baseCurrency === 'IQD' ? 1 : 100;
  const origFactor = cur === 'IQD' ? 1 : 100;

  if (cur === baseCurrency) {
    const amt = Math.round(amountInput * baseFactor);
    return {
      currency: cur,
      baseCurrency,
      exchangeRateMicros: 1_000_000,
      originalAmount: amt,
      baseAmount: amt
    };
  }

  let rate = typeof customRate === 'number' && customRate > 0 ? customRate : 0;
  if (!rate) {
    const [latest] = await tx
      .select({ rateMicros: exchangeRates.rateMicros })
      .from(exchangeRates)
      .where(and(eq(exchangeRates.shopId, shopId), eq(exchangeRates.fromCurrency, cur)))
      .orderBy(desc(exchangeRates.effectiveAt), desc(exchangeRates.id))
      .limit(1);
    if (latest && latest.rateMicros > 0) {
      rate = latest.rateMicros / 1_000_000;
    } else if (cur === 'USD' && baseCurrency === 'IQD') {
      rate = shopRow?.usdRateIqd || 1500;
    } else if (cur === 'IQD' && baseCurrency === 'USD') {
      rate = 1 / (shopRow?.usdRateIqd || 1500);
    } else {
      rate = 1;
    }
  }

  const originalAmount = Math.round(amountInput * origFactor);
  const baseAmount = Math.round(amountInput * rate * baseFactor);
  return {
    currency: cur,
    baseCurrency,
    exchangeRateMicros: Math.max(1, Math.round(rate * 1_000_000)),
    originalAmount,
    baseAmount
  };
}

export interface JournalLineSpec {
  accountCode?: string;
  accountId?: number;
  debitAmount: number;
  creditAmount: number;
  memo?: string;
}

export async function postBalancedJournalEntry(
  tx: TxLike,
  params: {
    shopId: number;
    entryDate?: Date;
    description: string;
    category: string;
    currency?: string;
    exchangeRateMicros?: number;
    originalAmount?: number;
    baseAmount?: number;
    paymentStatus?: string;
    sourceType: string;
    sourceId: string;
    idempotencyKey: string;
    createdBy: string;
    lines: JournalLineSpec[];
  }
): Promise<number | null> {
  const [existing] = await tx
    .select({ id: journalEntries.id })
    .from(journalEntries)
    .where(and(eq(journalEntries.shopId, params.shopId), eq(journalEntries.idempotencyKey, params.idempotencyKey)))
    .limit(1);

  if (existing) return existing.id;

  const cleanLines = params.lines.filter((l) => l.debitAmount > 0 || l.creditAmount > 0);
  if (cleanLines.length === 0) return null;

  const totalDebit = cleanLines.reduce((s, l) => s + Math.round(l.debitAmount), 0);
  const totalCredit = cleanLines.reduce((s, l) => s + Math.round(l.creditAmount), 0);
  if (totalDebit <= 0 || totalDebit !== totalCredit) {
    throw new Error(
      `Unbalanced journal entry rejected (${params.description}): Dr ${totalDebit} != Cr ${totalCredit}`
    );
  }

  const accMap = await getAccountMapByCode(tx, params.shopId);
  const accIds = new Set(Array.from(accMap.values()).map((a) => a.id));

  const resolvedLines = cleanLines.map((l) => {
    let accountId = l.accountId;
    if (!accountId && l.accountCode) {
      accountId = accMap.get(l.accountCode)?.id;
    }
    if (!accountId || !accIds.has(accountId)) {
      throw new Error(`Invalid ledger account for shop ${params.shopId}: ${l.accountCode || l.accountId}`);
    }
    return {
      accountId,
      debitAmount: Math.round(l.debitAmount),
      creditAmount: Math.round(l.creditAmount),
      memo: (l.memo || '').slice(0, 240)
    };
  });

  const baseAmt = params.baseAmount ?? totalDebit;
  const origAmt = params.originalAmount ?? baseAmt;

  const [entry] = await tx
    .insert(journalEntries)
    .values({
      shopId: params.shopId,
      entryNumber: makeDocNumber('JE'),
      entryDate: params.entryDate || new Date(),
      description: params.description.slice(0, 300),
      category: params.category,
      currency: params.currency || 'IQD',
      exchangeRateMicros: params.exchangeRateMicros || 1_000_000,
      originalAmount: Math.round(origAmt),
      baseAmount: Math.round(baseAmt),
      paymentStatus: params.paymentStatus || 'posted',
      sourceType: params.sourceType,
      sourceId: params.sourceId,
      idempotencyKey: params.idempotencyKey,
      createdBy: params.createdBy || 'system'
    })
    .returning({ id: journalEntries.id });

  await tx.insert(journalLines).values(
    resolvedLines.map((rl) => ({
      shopId: params.shopId,
      journalEntryId: entry.id,
      accountId: rl.accountId,
      debitAmount: rl.debitAmount,
      creditAmount: rl.creditAmount,
      memo: rl.memo
    }))
  );

  return entry.id;
}

export async function recordInventoryMovement(
  tx: TxLike,
  params: {
    shopId: number;
    productId: number;
    variantId: number;
    movementType: string;
    bucket: 'on_hand' | 'reserved' | 'incoming' | 'damaged' | 'returned_inspect';
    qtyBefore: number;
    qtyDelta: number;
    qtyAfter: number;
    unitCost?: number;
    reason?: string;
    locationName?: string;
    actorUsername: string;
    referenceType?: string;
    referenceId?: string;
    idempotencyKey?: string;
  }
): Promise<void> {
  const unitCost = Math.max(0, Math.round(params.unitCost || 0));
  const totalValue = Math.abs(params.qtyDelta) * unitCost;
  await tx.insert(inventoryMovements).values({
    shopId: params.shopId,
    productId: params.productId,
    variantId: params.variantId,
    movementType: params.movementType,
    bucket: params.bucket,
    qtyBefore: params.qtyBefore,
    qtyDelta: params.qtyDelta,
    qtyAfter: params.qtyAfter,
    unitCost,
    totalValue,
    reason: (params.reason || '').slice(0, 260),
    locationName: (params.locationName || 'Main Store').slice(0, 80),
    actorUsername: (params.actorUsername || 'system').slice(0, 80),
    referenceType: params.referenceType || '',
    referenceId: params.referenceId || '',
    idempotencyKey: params.idempotencyKey || ''
  });
}

export async function transitionOrderLifecycle(
  tx: TxLike,
  params: {
    shopId: number;
    orderId: number;
    nextStatus: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
    actorUsername: string;
    markPaid?: boolean;
    paymentMethod?: string;
    accountId?: number;
  }
): Promise<{ status: string; totalCostCents: number | null }> {
  const [order] = await tx
    .select()
    .from(orders)
    .where(and(eq(orders.id, params.orderId), eq(orders.shopId, params.shopId)))
    .limit(1);

  if (!order) {
    throw new Error('ORDER_NOT_FOUND');
  }

  const normalizedCurrent = order.status === 'dispatched' ? 'shipped' : order.status;
  const target = params.nextStatus;
  if (normalizedCurrent === 'cancelled' && target !== 'cancelled') {
    throw new Error('CANNOT_REOPEN_CANCELLED');
  }
  if (
    (normalizedCurrent === 'shipped' || normalizedCurrent === 'delivered') &&
    target === 'cancelled'
  ) {
    throw new Error('USE_RETURNS_FOR_FULFILLED_ORDER');
  }

  const lines = await tx
    .select()
    .from(orderItems)
    .where(and(eq(orderItems.orderId, order.id), eq(orderItems.shopId, params.shopId)));

  const now = new Date();
  const variantIds = Array.from(
    new Set(lines.map((l) => l.variantId).filter((v): v is number => typeof v === 'number' && v > 0))
  ).sort((a, b) => a - b);

  const lockedVars =
    variantIds.length > 0
      ? await tx
          .select({
            id: productVariants.id,
            productId: productVariants.productId,
            onHandQty: productVariants.onHandQty,
            reservedQty: productVariants.reservedQty,
            stockQty: productVariants.stockQty,
            avgCostCents: productVariants.avgCostCents,
            costCents: productVariants.costCents,
            wholesaleCostCents: products.wholesaleCostCents
          })
          .from(productVariants)
          .innerJoin(products, eq(productVariants.productId, products.id))
          .where(and(eq(productVariants.shopId, params.shopId), inArray(productVariants.id, variantIds)))
          .for('update')
      : [];

  const varMap = new Map(lockedVars.map((v) => [v.id, v]));

  // 1. Cancelling a pending/confirmed/processing order releases reserved stock back to available
  if (target === 'cancelled' && normalizedCurrent !== 'cancelled') {
    for (const line of lines) {
      if (!line.variantId) continue;
      const v = varMap.get(line.variantId);
      if (!v) continue;

      const effectiveOnHand = v.onHandQty === 0 && v.reservedQty === 0 && v.stockQty >= 0 ? v.stockQty : v.onHandQty;
      const nextReserved = Math.max(0, v.reservedQty - line.quantity);
      // If reservation wasn't tracked in reservedQty (legacy), ensure available returns up by line.quantity
      const nextOnHand = v.reservedQty >= line.quantity ? effectiveOnHand : effectiveOnHand + line.quantity;
      const nextAvail = Math.max(0, nextOnHand - nextReserved);

      await tx
        .update(productVariants)
        .set({
          onHandQty: nextOnHand,
          reservedQty: nextReserved,
          stockQty: nextAvail,
          updatedAt: now
        })
        .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, params.shopId)));

      await recordInventoryMovement(tx, {
        shopId: params.shopId,
        productId: v.productId,
        variantId: v.id,
        movementType: 'stock_correction',
        bucket: 'reserved',
        qtyBefore: v.reservedQty,
        qtyDelta: -Math.min(v.reservedQty, line.quantity),
        qtyAfter: nextReserved,
        unitCost: v.avgCostCents || v.costCents || v.wholesaleCostCents || 0,
        reason: `Order #${order.orderNumber} cancelled — reservation released`,
        actorUsername: params.actorUsername,
        referenceType: 'order',
        referenceId: String(order.id)
      });
    }

    await tx
      .update(orders)
      .set({ status: 'cancelled', fulfillmentStatus: 'cancelled', updatedAt: now })
      .where(and(eq(orders.id, order.id), eq(orders.shopId, params.shopId)));

    return { status: 'cancelled', totalCostCents: order.totalCostCents };
  }

  // 2. Fulfilling (shipped or delivered): deduct physical onHand, clear reservation, recognize Revenue + COGS
  let computedTotalCost = order.totalCostCents;
  const isFulfilling = target === 'shipped' || target === 'delivered';
  if (isFulfilling && !order.cogsRecognized) {
    let totalCost = 0;
    for (const line of lines) {
      if (!line.variantId) continue;
      const v = varMap.get(line.variantId);
      if (!v) continue;

      const unitCost =
        v.avgCostCents || v.costCents || v.wholesaleCostCents || line.unitCostCents || 0;
      totalCost += unitCost * line.quantity;

      const prevOnHand = v.onHandQty > 0 || v.reservedQty > 0 ? v.onHandQty : v.stockQty + line.quantity;
      const nextOnHand = Math.max(0, prevOnHand - line.quantity);
      const nextReserved = Math.max(0, v.reservedQty - line.quantity);
      const nextAvail = Math.max(0, nextOnHand - nextReserved);

      await tx
        .update(productVariants)
        .set({
          onHandQty: nextOnHand,
          reservedQty: nextReserved,
          stockQty: nextAvail,
          updatedAt: now
        })
        .where(and(eq(productVariants.id, v.id), eq(productVariants.shopId, params.shopId)));

      await tx
        .update(orderItems)
        .set({ unitCostCents: unitCost })
        .where(and(eq(orderItems.id, line.id), eq(orderItems.shopId, params.shopId)));

      await recordInventoryMovement(tx, {
        shopId: params.shopId,
        productId: v.productId,
        variantId: v.id,
        movementType: 'sale',
        bucket: 'on_hand',
        qtyBefore: prevOnHand,
        qtyDelta: -line.quantity,
        qtyAfter: nextOnHand,
        unitCost,
        reason: `Order #${order.orderNumber} fulfilled (${target})`,
        actorUsername: params.actorUsername,
        referenceType: 'order',
        referenceId: String(order.id),
        idempotencyKey: `sale-fulfill-${order.id}-${line.id}`
      });
    }

    computedTotalCost = totalCost;
    const productRevenue = Math.max(0, order.totalAmountCents - (order.deliveryFeeCents || 0));
    const deliveryIncome = Math.max(0, order.deliveryFeeCents || 0);

    // Revenue + COGS double-entry recognition
    const revLines: JournalLineSpec[] = [
      { accountCode: '1100', debitAmount: order.totalAmountCents, creditAmount: 0, memo: `Sale #${order.orderNumber}` }
    ];
    if (productRevenue > 0) {
      revLines.push({
        accountCode: '4000',
        debitAmount: 0,
        creditAmount: productRevenue,
        memo: `Product sales #${order.orderNumber}`
      });
    }
    if (deliveryIncome > 0) {
      revLines.push({
        accountCode: '4100',
        debitAmount: 0,
        creditAmount: deliveryIncome,
        memo: `Delivery charge #${order.orderNumber}`
      });
    }
    await postBalancedJournalEntry(tx, {
      shopId: params.shopId,
      entryDate: now,
      description: `Sales revenue recognized for Order #${order.orderNumber}`,
      category: 'sale',
      currency: order.currency || 'IQD',
      exchangeRateMicros: order.exchangeRateMicros || 1_000_000,
      originalAmount: order.totalAmountCents,
      baseAmount: order.totalAmountCents,
      paymentStatus: order.paymentStatus,
      sourceType: 'order',
      sourceId: String(order.id),
      idempotencyKey: `je-sale-rev-${order.id}`,
      createdBy: params.actorUsername,
      lines: revLines
    });

    if (totalCost > 0) {
      await postBalancedJournalEntry(tx, {
        shopId: params.shopId,
        entryDate: now,
        description: `COGS recognized for Order #${order.orderNumber}`,
        category: 'sale',
        currency: order.currency || 'IQD',
        exchangeRateMicros: order.exchangeRateMicros || 1_000_000,
        originalAmount: totalCost,
        baseAmount: totalCost,
        paymentStatus: 'posted',
        sourceType: 'order',
        sourceId: String(order.id),
        idempotencyKey: `je-sale-cogs-${order.id}`,
        createdBy: params.actorUsername,
        lines: [
          { accountCode: '5000', debitAmount: totalCost, creditAmount: 0, memo: `COGS #${order.orderNumber}` },
          { accountCode: '1200', debitAmount: 0, creditAmount: totalCost, memo: `Inventory out #${order.orderNumber}` }
        ]
      });
    }
  }

  let nextPaymentStatus = order.paymentStatus;
  let nextPaidAmount = order.paidAmountCents;
  if (params.markPaid && order.paidAmountCents < order.totalAmountCents) {
    const remaining = order.totalAmountCents - order.paidAmountCents;
    const accMap = await getAccountMapByCode(tx, params.shopId);
    const defaultCashAcc = accMap.get(params.paymentMethod === 'bank' ? '1010' : '1000')?.id;
    const payAccountId = params.accountId || defaultCashAcc;
    if (payAccountId && remaining > 0) {
      const [payRow] = await tx
        .insert(payments)
        .values({
          shopId: params.shopId,
          paymentNumber: makeDocNumber('PAY'),
          direction: 'inbound',
          partyType: 'customer',
          partyId: order.customerId || 0,
          orderId: order.id,
          accountId: payAccountId,
          paymentMethod: params.paymentMethod || order.paymentMethod || 'cash',
          currency: order.currency || 'IQD',
          exchangeRateMicros: order.exchangeRateMicros || 1_000_000,
          originalAmount: remaining,
          baseAmount: remaining,
          paidAt: now,
          reference: order.orderNumber,
          notes: `Payment collected on order #${order.orderNumber}`,
          createdBy: params.actorUsername
        })
        .returning({ id: payments.id });

      await postBalancedJournalEntry(tx, {
        shopId: params.shopId,
        entryDate: now,
        description: `Customer payment for Order #${order.orderNumber}`,
        category: 'payment',
        currency: order.currency || 'IQD',
        exchangeRateMicros: order.exchangeRateMicros || 1_000_000,
        originalAmount: remaining,
        baseAmount: remaining,
        paymentStatus: 'paid',
        sourceType: 'payment',
        sourceId: String(payRow.id),
        idempotencyKey: `je-pay-order-${payRow.id}`,
        createdBy: params.actorUsername,
        lines: [
          { accountId: payAccountId, debitAmount: remaining, creditAmount: 0, memo: `Cash/Bank receipt #${order.orderNumber}` },
          { accountCode: '1100', debitAmount: 0, creditAmount: remaining, memo: `Settle AR #${order.orderNumber}` }
        ]
      });

      nextPaidAmount = order.totalAmountCents;
      nextPaymentStatus = 'paid';
    }
  }

  await tx
    .update(orders)
    .set({
      status: target,
      fulfillmentStatus: isFulfilling ? target : target === 'processing' ? 'processing' : 'reserved',
      totalCostCents: computedTotalCost,
      revenueRecognized: order.revenueRecognized || isFulfilling,
      cogsRecognized: order.cogsRecognized || isFulfilling,
      paymentStatus: nextPaymentStatus,
      paidAmountCents: nextPaidAmount,
      updatedAt: now
    })
    .where(and(eq(orders.id, order.id), eq(orders.shopId, params.shopId)));

  return { status: target, totalCostCents: computedTotalCost };
}

export async function getCustomerAndSupplierReceivablePayableSummary(
  shopId: number
): Promise<{ customerReceivable: number; supplierPayable: number }> {
  const [ordRows, expRows] = await Promise.all([
    db
      .select({
        status: orders.status,
        totalAmountCents: orders.totalAmountCents,
        paidAmountCents: orders.paidAmountCents,
        revenueRecognized: orders.revenueRecognized
      })
      .from(orders)
      .where(eq(orders.shopId, shopId)),
    db
      .select({ id: expenses.id })
      .from(expenses)
      .where(eq(expenses.shopId, shopId))
      .limit(1)
  ]);

  void expRows;
  let customerReceivable = 0;
  for (const o of ordRows) {
    if (o.status === 'cancelled') continue;
    customerReceivable += Math.max(0, o.totalAmountCents - (o.paidAmountCents || 0));
  }
  return { customerReceivable, supplierPayable: 0 };
}

export { customers };
