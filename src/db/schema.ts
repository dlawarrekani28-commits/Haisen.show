import {
  bigint,
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex
} from 'drizzle-orm/pg-core';

// ============================================================================
// 1. PLATFORM SUPER ADMINS
// ============================================================================
export const platformUsers = pgTable('platform_users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  role: text('role').notNull().default('super_admin'),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').notNull().defaultNow()
});

// ============================================================================
// 2. REGISTERED SHOPS (TENANTS)
// ============================================================================
export const shops = pgTable('shops', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  arabicName: text('arabic_name').notNull().default(''),
  kurdishName: text('kurdish_name').notNull().default(''),
  status: text('status').notNull().default('active'), // active | suspended | pending
  tagline: text('tagline').notNull().default(''),
  taglineAr: text('tagline_ar').notNull().default(''),
  taglineKu: text('tagline_ku').notNull().default(''),
  heroTitle: text('hero_title').notNull().default('Try the Look.'),
  heroTitleAr: text('hero_title_ar').notNull().default(''),
  heroTitleKu: text('hero_title_ku').notNull().default(''),
  heroSubtitle: text('hero_subtitle').notNull().default(''),
  heroSubtitleAr: text('hero_subtitle_ar').notNull().default(''),
  heroSubtitleKu: text('hero_subtitle_ku').notNull().default(''),
  location: text('location').notNull().default(''),
  locationAr: text('location_ar').notNull().default(''),
  locationKu: text('location_ku').notNull().default(''),
  deliveryNote: text('delivery_note').notNull().default(''),
  deliveryNoteAr: text('delivery_note_ar').notNull().default(''),
  deliveryNoteKu: text('delivery_note_ku').notNull().default(''),
  phonesJson: text('phones_json').notNull().default('[]'),
  whatsappNumber: text('whatsapp_number').notNull().default(''),
  orderEmail: text('order_email').notNull().default(''),
  currency: text('currency').notNull().default('IQD'),
  costingMethod: text('costing_method').notNull().default('weighted_average'), // weighted_average | fifo
  orderConfirmPolicy: text('order_confirm_policy').notNull().default('confirm_reserve'), // confirm_reserve | manual_review
  usdRateIqd: integer('usd_rate_iqd').notNull().default(1500),
  isFlagship: boolean('is_flagship').notNull().default(false),
  createdByUid: text('created_by_uid').notNull().default(''),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
});

// ============================================================================
// 3. SHOP OWNER ACCOUNTS (PRIVATE USERNAME / PASSWORD LOGIN PER TENANT)
// ============================================================================
export const shopAccounts = pgTable(
  'shop_accounts',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    username: text('username').notNull().unique(),
    displayName: text('display_name').notNull().default(''),
    email: text('email').notNull().default(''),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull().default('shop_owner'),
    isActive: boolean('is_active').notNull().default(true),
    tokenVersion: integer('token_version').notNull().default(1),
    lastLoginAt: timestamp('last_login_at'),
    createdByUid: text('created_by_uid').notNull().default(''),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow()
  },
  (t) => [index('idx_shop_accounts_shop_id').on(t.shopId)]
);

// ============================================================================
// 4. TENANT CATEGORIES
// ============================================================================
export const shopCategories = pgTable(
  'shop_categories',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull(),
    label: text('label').notNull(),
    sortOrder: integer('sort_order').notNull().default(0)
  },
  (t) => [
    uniqueIndex('uq_shop_categories_shop_slug').on(t.shopId, t.slug),
    index('idx_shop_categories_shop_id').on(t.shopId)
  ]
);

// ============================================================================
// 5. TENANT PRODUCTS (WHOLESALE COST STRICTLY PRIVATE TO SHOP OWNER)
// ============================================================================
export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull(),
    sku: text('sku').notNull(),
    barcode: text('barcode').notNull().default(''),
    name: text('name').notNull(),
    nameAr: text('name_ar').notNull().default(''),
    nameKu: text('name_ku').notNull().default(''),
    categorySlug: text('category_slug').notNull(),
    subCategory: text('sub_category').notNull().default(''),
    brandLabel: text('brand_label').notNull().default(''),
    badge: text('badge').notNull().default(''),
    description: text('description').notNull().default(''),
    descriptionAr: text('description_ar').notNull().default(''),
    descriptionKu: text('description_ku').notNull().default(''),
    sellingPriceCents: integer('selling_price_cents').notNull(),
    wholesaleCostCents: integer('wholesale_cost_cents'), // PRIVATE: Never exposed publicly
    minStockLevel: integer('min_stock_level').notNull().default(3),
    isFeatured: boolean('is_featured').notNull().default(false),
    isNewArrival: boolean('is_new_arrival').notNull().default(false),
    discountPercent: integer('discount_percent').notNull().default(0),
    isArchived: boolean('is_archived').notNull().default(false),
    primaryImageUrl: text('primary_image_url').notNull(),
    isAvailable: boolean('is_available').notNull().default(true),
    publicationStatus: text('publication_status').notNull().default('published'), // draft | published | archived
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_products_shop_slug').on(t.shopId, t.slug),
    uniqueIndex('uq_products_shop_sku').on(t.shopId, t.sku),
    index('idx_products_shop_pub').on(t.shopId, t.publicationStatus)
  ]
);

// ============================================================================
// 6. PRODUCT IMAGES (MULTI-IMAGE GALLERY PER PRODUCT)
// ============================================================================
export const productImages = pgTable(
  'product_images',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    variantId: integer('variant_id').references(() => productVariants.id, {
      onDelete: 'set null'
    }),
    url: text('url').notNull(),
    colorName: text('color_name').notNull().default(''),
    altText: text('alt_text').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    isPrimary: boolean('is_primary').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [index('idx_product_images_shop_prod').on(t.shopId, t.productId)]
);

// ============================================================================
// 7. PRODUCT VARIANTS (SIZE x COLOR + MULTI-BUCKET STOCK & WAC VALUATION)
// ============================================================================
export const productVariants = pgTable(
  'product_variants',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    sizeLabel: text('size_label').notNull(),
    colorName: text('color_name').notNull(),
    colorHex: text('color_hex').notNull().default('#1c1c1e'),
    variantSku: text('variant_sku').notNull().default(''),
    barcode: text('barcode').notNull().default(''),
    // Storefront reads stockQty (= availableQty = max(0, onHandQty - reservedQty))
    stockQty: integer('stock_qty').notNull().default(0),
    onHandQty: integer('on_hand_qty').notNull().default(0),
    reservedQty: integer('reserved_qty').notNull().default(0),
    incomingQty: integer('incoming_qty').notNull().default(0),
    damagedQty: integer('damaged_qty').notNull().default(0),
    returnedInspectQty: integer('returned_inspect_qty').notNull().default(0),
    minStockLevel: integer('min_stock_level').notNull().default(3),
    costCents: integer('cost_cents'), // PRIVATE: Optional variant cost override
    sellingPriceCents: integer('selling_price_cents'), // Optional variant selling price override
    avgCostCents: integer('avg_cost_cents').notNull().default(0), // PRIVATE: Weighted average cost
    isAvailable: boolean('is_available').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_variants_shop_prod_size_color').on(
      t.shopId,
      t.productId,
      t.sizeLabel,
      t.colorName
    ),
    index('idx_variants_shop_prod').on(t.shopId, t.productId)
  ]
);

// ============================================================================
// 8. VIRTUAL FASHION RUNWAY MODELS & PINS
// ============================================================================
export const runwayModels = pgTable(
  'runway_models',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    modelIndex: integer('model_index').notNull(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    subtitle: text('subtitle').notNull().default(''),
    description: text('description').notNull().default(''),
    image640Url: text('image_640_url').notNull(),
    image1080Url: text('image_1080_url').notNull(),
    originalImageUrl: text('original_image_url').notNull().default(''),
    cutoutImageUrl: text('cutout_image_url').notNull().default(''),
    activeImageMode: text('active_image_mode').notNull().default('original'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_runway_models_shop_idx').on(t.shopId, t.modelIndex),
    index('idx_runway_models_shop').on(t.shopId)
  ]
);

export const runwayPins = pgTable(
  'runway_pins',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    runwayModelId: integer('runway_model_id')
      .references(() => runwayModels.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    pinNumber: integer('pin_number').notNull(),
    posX: integer('pos_x').notNull().default(50),
    posY: integer('pos_y').notNull().default(50)
  },
  (t) => [index('idx_runway_pins_shop_model').on(t.shopId, t.runwayModelId)]
);

// ============================================================================
// 9. GARMENT RENDER ASSETS
// ============================================================================
export const garmentRenderAssets = pgTable(
  'garment_render_assets',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    runwayModelId: integer('runway_model_id').references(() => runwayModels.id, {
      onDelete: 'cascade'
    }),
    variantId: integer('variant_id').references(() => productVariants.id, {
      onDelete: 'set null'
    }),
    colorName: text('color_name').notNull().default(''),
    assetType: text('asset_type').notNull().default('on_model_photo'),
    assetUrl: text('asset_url').notNull(),
    secondaryUrl: text('secondary_url').notNull().default(''),
    caption: text('caption').notNull().default(''),
    visibleProductSlugsJson: text('visible_product_slugs_json').notNull().default('[]'),
    calibrationJson: text('calibration_json').notNull().default('{}'),
    status: text('status').notNull().default('ready'),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [index('idx_render_assets_shop_prod').on(t.shopId, t.productId)]
);

// ============================================================================
// 10. CUSTOMERS & SALES ORDERS (STRICTLY TENANT-ISOLATED)
// ============================================================================
export const customers = pgTable(
  'customers',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    fullName: text('full_name').notNull(),
    normalizedPhone: text('normalized_phone').notNull(),
    governorate: text('governorate').notNull(),
    city: text('city').notNull(),
    lastAddress: text('last_address').notNull(),
    orderCount: integer('order_count').notNull().default(0),
    totalSpentCents: integer('total_spent_cents').notNull().default(0),
    lastOrderAt: timestamp('last_order_at').notNull().defaultNow(),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_customers_shop_phone').on(t.shopId, t.normalizedPhone),
    index('idx_customers_shop').on(t.shopId)
  ]
);

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    customerId: integer('customer_id').references(() => customers.id, {
      onDelete: 'set null'
    }),
    orderNumber: text('order_number').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    status: text('status').notNull().default('confirmed'), // pending | confirmed | processing | shipped | delivered | cancelled
    customerFullName: text('customer_full_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    governorate: text('governorate').notNull(),
    city: text('city').notNull(),
    address: text('address').notNull(),
    notes: text('notes').notNull().default(''),
    totalQuantity: integer('total_quantity').notNull(),
    discountCents: integer('discount_cents').notNull().default(0),
    deliveryFeeCents: integer('delivery_fee_cents').notNull().default(0),
    totalAmountCents: integer('total_amount_cents').notNull(),
    totalCostCents: integer('total_cost_cents'), // PRIVATE: Owner profit & COGS calculation
    paymentMethod: text('payment_method').notNull().default('cod'), // cod | cash | bank | card
    paymentStatus: text('payment_status').notNull().default('unpaid'), // unpaid | partial | paid | refunded
    paidAmountCents: integer('paid_amount_cents').notNull().default(0),
    fulfillmentStatus: text('fulfillment_status').notNull().default('reserved'), // pending | reserved | processing | shipped | delivered | cancelled
    currency: text('currency').notNull().default('IQD'),
    exchangeRateMicros: bigint('exchange_rate_micros', { mode: 'number' }).notNull().default(1000000),
    revenueRecognized: boolean('revenue_recognized').notNull().default(false),
    cogsRecognized: boolean('cogs_recognized').notNull().default(false),
    sourceChannel: text('source_channel').notNull().default('storefront'), // storefront | pos
    baghdadTime: text('baghdad_time').notNull(),
    emailDelivered: boolean('email_delivered').notNull().default(false),
    deliveryProvider: text('delivery_provider').notNull().default('none'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_orders_shop_idemp').on(t.shopId, t.idempotencyKey),
    uniqueIndex('uq_orders_shop_number').on(t.shopId, t.orderNumber),
    index('idx_orders_shop_created').on(t.shopId, t.createdAt)
  ]
);

export const orderItems = pgTable(
  'order_items',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    orderId: integer('order_id')
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id').references(() => products.id, {
      onDelete: 'set null'
    }),
    variantId: integer('variant_id').references(() => productVariants.id, {
      onDelete: 'set null'
    }),
    productSlug: text('product_slug').notNull(),
    sku: text('sku').notNull(),
    productName: text('product_name').notNull(),
    sizeLabel: text('size_label').notNull(),
    colorName: text('color_name').notNull(),
    quantity: integer('quantity').notNull(),
    unitPriceCents: integer('unit_price_cents').notNull(),
    unitCostCents: integer('unit_cost_cents'), // PRIVATE: Owner reporting & COGS
    lineTotalCents: integer('line_total_cents').notNull(),
    imageUrl: text('image_url').notNull().default('')
  },
  (t) => [index('idx_order_items_shop_order').on(t.shopId, t.orderId)]
);

// ============================================================================
// 11. SUPPLIERS & PURCHASE ORDERS (RESTOCKING + PARTIAL RECEIVING)
// ============================================================================
export const suppliers = pgTable(
  'suppliers',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    companyName: text('company_name').notNull().default(''),
    contactPerson: text('contact_person').notNull().default(''),
    phone: text('phone').notNull().default(''),
    email: text('email').notNull().default(''),
    address: text('address').notNull().default(''),
    paymentTerms: text('payment_terms').notNull().default('Net 30'),
    notes: text('notes').notNull().default(''),
    status: text('status').notNull().default('active'), // active | archived
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow()
  },
  (t) => [index('idx_suppliers_shop').on(t.shopId)]
);

export const purchaseOrders = pgTable(
  'purchase_orders',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    supplierId: integer('supplier_id')
      .references(() => suppliers.id, { onDelete: 'restrict' })
      .notNull(),
    poNumber: text('po_number').notNull(),
    status: text('status').notNull().default('draft'), // draft | ordered | partially_received | received | cancelled
    currency: text('currency').notNull().default('IQD'),
    exchangeRateMicros: bigint('exchange_rate_micros', { mode: 'number' }).notNull().default(1000000),
    subtotalAmount: bigint('subtotal_amount', { mode: 'number' }).notNull().default(0),
    shippingFee: bigint('shipping_fee', { mode: 'number' }).notNull().default(0),
    otherFees: bigint('other_fees', { mode: 'number' }).notNull().default(0),
    totalAmount: bigint('total_amount', { mode: 'number' }).notNull().default(0), // Stored in store base IQD
    originalAmount: bigint('original_amount', { mode: 'number' }).notNull().default(0),
    paidAmount: bigint('paid_amount', { mode: 'number' }).notNull().default(0),
    paymentStatus: text('payment_status').notNull().default('unpaid'), // unpaid | partial | paid
    supplierInvoiceNo: text('supplier_invoice_no').notNull().default(''),
    expectedDate: timestamp('expected_date'),
    orderedAt: timestamp('ordered_at'),
    receivedAt: timestamp('received_at'),
    notes: text('notes').notNull().default(''),
    createdBy: text('created_by').notNull().default(''),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_po_shop_number').on(t.shopId, t.poNumber),
    index('idx_po_shop_status').on(t.shopId, t.status)
  ]
);

export const purchaseOrderItems = pgTable(
  'purchase_order_items',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    purchaseOrderId: integer('purchase_order_id')
      .references(() => purchaseOrders.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'restrict' })
      .notNull(),
    variantId: integer('variant_id')
      .references(() => productVariants.id, { onDelete: 'restrict' })
      .notNull(),
    productName: text('product_name').notNull(),
    sizeLabel: text('size_label').notNull(),
    colorName: text('color_name').notNull(),
    sku: text('sku').notNull(),
    orderedQty: integer('ordered_qty').notNull(),
    receivedQty: integer('received_qty').notNull().default(0),
    damagedQty: integer('damaged_qty').notNull().default(0),
    missingQty: integer('missing_qty').notNull().default(0),
    unitCost: bigint('unit_cost', { mode: 'number' }).notNull(),
    lineTotal: bigint('line_total', { mode: 'number' }).notNull()
  },
  (t) => [index('idx_po_items_shop_po').on(t.shopId, t.purchaseOrderId)]
);

export const purchaseReceipts = pgTable(
  'purchase_receipts',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    purchaseOrderId: integer('purchase_order_id')
      .references(() => purchaseOrders.id, { onDelete: 'cascade' })
      .notNull(),
    receiptNumber: text('receipt_number').notNull(),
    supplierInvoiceNo: text('supplier_invoice_no').notNull().default(''),
    allocatedShipping: bigint('allocated_shipping', { mode: 'number' }).notNull().default(0),
    totalReceivedValue: bigint('total_received_value', { mode: 'number' }).notNull().default(0),
    notes: text('notes').notNull().default(''),
    receivedBy: text('received_by').notNull().default(''),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_pr_shop_number').on(t.shopId, t.receiptNumber),
    index('idx_pr_shop_po').on(t.shopId, t.purchaseOrderId)
  ]
);

export const purchaseReceiptItems = pgTable(
  'purchase_receipt_items',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    receiptId: integer('receipt_id')
      .references(() => purchaseReceipts.id, { onDelete: 'cascade' })
      .notNull(),
    poItemId: integer('po_item_id')
      .references(() => purchaseOrderItems.id, { onDelete: 'cascade' })
      .notNull(),
    variantId: integer('variant_id')
      .references(() => productVariants.id, { onDelete: 'restrict' })
      .notNull(),
    receivedQty: integer('received_qty').notNull().default(0),
    damagedQty: integer('damaged_qty').notNull().default(0),
    missingQty: integer('missing_qty').notNull().default(0),
    effectiveUnitCost: bigint('effective_unit_cost', { mode: 'number' }).notNull()
  },
  (t) => [index('idx_pri_shop_receipt').on(t.shopId, t.receiptId)]
);

// ============================================================================
// 12. INVENTORY MOVEMENTS LEDGER (APPEND-ONLY AUDIT TRAIL)
// ============================================================================
export const inventoryMovements = pgTable(
  'inventory_movements',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'restrict' })
      .notNull(),
    variantId: integer('variant_id')
      .references(() => productVariants.id, { onDelete: 'restrict' })
      .notNull(),
    movementType: text('movement_type').notNull(),
    // initial_stock | purchase_received | sale | customer_return | supplier_return | manual_increase | manual_decrease | damaged_goods | lost_stolen | stock_correction | location_transfer
    bucket: text('bucket').notNull().default('on_hand'), // on_hand | reserved | incoming | damaged | returned_inspect
    qtyBefore: integer('qty_before').notNull(),
    qtyDelta: integer('qty_delta').notNull(),
    qtyAfter: integer('qty_after').notNull(),
    unitCost: bigint('unit_cost', { mode: 'number' }).notNull().default(0),
    totalValue: bigint('total_value', { mode: 'number' }).notNull().default(0),
    reason: text('reason').notNull().default(''),
    locationName: text('location_name').notNull().default('Main Store'),
    actorUsername: text('actor_username').notNull().default('system'),
    referenceType: text('reference_type').notNull().default(''), // order | purchase_order | purchase_receipt | return | manual
    referenceId: text('reference_id').notNull().default(''),
    idempotencyKey: text('idempotency_key').notNull().default(''),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [
    index('idx_inv_mov_shop_var').on(t.shopId, t.variantId),
    index('idx_inv_mov_shop_created').on(t.shopId, t.createdAt)
  ]
);

// ============================================================================
// 13. BOOKKEEPING: ACCOUNTS, JOURNAL ENTRIES, JOURNAL LINES, PAYMENTS, RATES
// ============================================================================
export const financialAccounts = pgTable(
  'financial_accounts',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    accountType: text('account_type').notNull(), // asset | liability | equity | income | expense
    subType: text('sub_type').notNull().default('general'), // cash | bank | ar | inventory | ap | cogs | operating_expense | revenue
    currency: text('currency').notNull().default('IQD'),
    isSystem: boolean('is_system').notNull().default(true),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_fin_acc_shop_code').on(t.shopId, t.code),
    index('idx_fin_acc_shop').on(t.shopId)
  ]
);

export const journalEntries = pgTable(
  'journal_entries',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    entryNumber: text('entry_number').notNull(),
    entryDate: timestamp('entry_date').notNull().defaultNow(),
    description: text('description').notNull(),
    category: text('category').notNull().default('general'), // sale | purchase | expense | payment | return | adjustment
    currency: text('currency').notNull().default('IQD'),
    exchangeRateMicros: bigint('exchange_rate_micros', { mode: 'number' }).notNull().default(1000000),
    originalAmount: bigint('original_amount', { mode: 'number' }).notNull().default(0),
    baseAmount: bigint('base_amount', { mode: 'number' }).notNull().default(0),
    paymentStatus: text('payment_status').notNull().default('posted'), // posted | voided
    sourceType: text('source_type').notNull().default('manual'), // order | purchase_order | purchase_receipt | expense | payment | return | manual
    sourceId: text('source_id').notNull().default(''),
    idempotencyKey: text('idempotency_key').notNull(),
    createdBy: text('created_by').notNull().default('system'),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_je_shop_idemp').on(t.shopId, t.idempotencyKey),
    uniqueIndex('uq_je_shop_number').on(t.shopId, t.entryNumber),
    index('idx_je_shop_date').on(t.shopId, t.entryDate)
  ]
);

export const journalLines = pgTable(
  'journal_lines',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    journalEntryId: integer('journal_entry_id')
      .references(() => journalEntries.id, { onDelete: 'cascade' })
      .notNull(),
    accountId: integer('account_id')
      .references(() => financialAccounts.id, { onDelete: 'restrict' })
      .notNull(),
    debitAmount: bigint('debit_amount', { mode: 'number' }).notNull().default(0),
    creditAmount: bigint('credit_amount', { mode: 'number' }).notNull().default(0),
    memo: text('memo').notNull().default('')
  },
  (t) => [
    index('idx_jl_shop_entry').on(t.shopId, t.journalEntryId),
    index('idx_jl_shop_acc').on(t.shopId, t.accountId)
  ]
);

export const payments = pgTable(
  'payments',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    paymentNumber: text('payment_number').notNull(),
    direction: text('direction').notNull(), // inbound (customer) | outbound (supplier)
    partyType: text('party_type').notNull(), // customer | supplier
    partyId: integer('party_id').notNull(),
    orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
    purchaseOrderId: integer('purchase_order_id').references(() => purchaseOrders.id, {
      onDelete: 'set null'
    }),
    accountId: integer('account_id')
      .references(() => financialAccounts.id, { onDelete: 'restrict' })
      .notNull(),
    paymentMethod: text('payment_method').notNull().default('cash'), // cash | bank | card
    currency: text('currency').notNull().default('IQD'),
    exchangeRateMicros: bigint('exchange_rate_micros', { mode: 'number' }).notNull().default(1000000),
    originalAmount: bigint('original_amount', { mode: 'number' }).notNull(),
    baseAmount: bigint('base_amount', { mode: 'number' }).notNull(),
    paidAt: timestamp('paid_at').notNull().defaultNow(),
    reference: text('reference').notNull().default(''),
    notes: text('notes').notNull().default(''),
    status: text('status').notNull().default('completed'), // completed | voided
    createdBy: text('created_by').notNull().default(''),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_payments_shop_num').on(t.shopId, t.paymentNumber),
    index('idx_payments_shop_date').on(t.shopId, t.paidAt)
  ]
);

// ============================================================================
// 14. OPERATING EXPENSES & AUDIT HISTORY
// ============================================================================
export const expenses = pgTable(
  'expenses',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    expenseNumber: text('expense_number').notNull(),
    category: text('category').notNull(), // rent | salaries | electricity | internet | packaging | delivery | advertising | maintenance | transportation | other
    description: text('description').notNull(),
    currency: text('currency').notNull().default('IQD'),
    exchangeRateMicros: bigint('exchange_rate_micros', { mode: 'number' }).notNull().default(1000000),
    originalAmount: bigint('original_amount', { mode: 'number' }).notNull(),
    baseAmount: bigint('base_amount', { mode: 'number' }).notNull(),
    expenseDate: timestamp('expense_date').notNull().defaultNow(),
    paymentMethod: text('payment_method').notNull().default('cash'),
    accountId: integer('account_id')
      .references(() => financialAccounts.id, { onDelete: 'restrict' })
      .notNull(),
    supplierId: integer('supplier_id').references(() => suppliers.id, { onDelete: 'set null' }),
    payeeName: text('payee_name').notNull().default(''),
    attachmentUrl: text('attachment_url').notNull().default(''),
    notes: text('notes').notNull().default(''),
    status: text('status').notNull().default('active'), // active | voided
    voidReason: text('void_reason').notNull().default(''),
    createdBy: text('created_by').notNull().default(''),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_expenses_shop_num').on(t.shopId, t.expenseNumber),
    index('idx_expenses_shop_date').on(t.shopId, t.expenseDate)
  ]
);

export const expenseAudits = pgTable(
  'expense_audits',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    expenseId: integer('expense_id')
      .references(() => expenses.id, { onDelete: 'cascade' })
      .notNull(),
    action: text('action').notNull(), // created | edited | voided
    actorUsername: text('actor_username').notNull(),
    snapshotJson: text('snapshot_json').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [index('idx_exp_audits_shop_exp').on(t.shopId, t.expenseId)]
);

// ============================================================================
// 15. RETURNS, REFUNDS & EXCHANGES (CUSTOMER & SUPPLIER)
// ============================================================================
export const returns = pgTable(
  'returns',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    returnNumber: text('return_number').notNull(),
    returnType: text('return_type').notNull().default('customer_return'), // customer_return | exchange | supplier_return
    orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
    supplierId: integer('supplier_id').references(() => suppliers.id, { onDelete: 'set null' }),
    purchaseOrderId: integer('purchase_order_id').references(() => purchaseOrders.id, {
      onDelete: 'set null'
    }),
    status: text('status').notNull().default('awaiting_inspection'), // awaiting_inspection | completed | rejected
    refundAmount: bigint('refund_amount', { mode: 'number' }).notNull().default(0),
    refundAccountId: integer('refund_account_id').references(() => financialAccounts.id, {
      onDelete: 'set null'
    }),
    refundMethod: text('refund_method').notNull().default('cash'),
    reason: text('reason').notNull().default(''),
    notes: text('notes').notNull().default(''),
    createdBy: text('created_by').notNull().default(''),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_returns_shop_num').on(t.shopId, t.returnNumber),
    index('idx_returns_shop_order').on(t.shopId, t.orderId)
  ]
);

export const returnItems = pgTable(
  'return_items',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    returnId: integer('return_id')
      .references(() => returns.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'restrict' })
      .notNull(),
    variantId: integer('variant_id')
      .references(() => productVariants.id, { onDelete: 'restrict' })
      .notNull(),
    exchangeVariantId: integer('exchange_variant_id').references(() => productVariants.id, {
      onDelete: 'set null'
    }),
    quantity: integer('quantity').notNull(),
    unitPrice: bigint('unit_price', { mode: 'number' }).notNull().default(0),
    unitCost: bigint('unit_cost', { mode: 'number' }).notNull().default(0),
    disposition: text('disposition').notNull().default('awaiting_inspection'), // awaiting_inspection | sellable | damaged | returned_to_supplier
    inspectedBy: text('inspected_by').notNull().default(''),
    inspectedAt: timestamp('inspected_at')
  },
  (t) => [index('idx_return_items_shop_ret').on(t.shopId, t.returnId)]
);

// ============================================================================
// 16. MULTI-CURRENCY EXCHANGE RATES (HISTORICAL RATE LOG)
// ============================================================================
export const exchangeRates = pgTable(
  'exchange_rates',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    fromCurrency: text('from_currency').notNull(), // e.g. USD
    toCurrency: text('to_currency').notNull().default('IQD'),
    rateMicros: bigint('rate_micros', { mode: 'number' }).notNull(), // e.g. 1 USD = 1500 IQD => 1500000000
    effectiveAt: timestamp('effective_at').notNull().defaultNow(),
    createdBy: text('created_by').notNull().default('system')
  },
  (t) => [index('idx_fx_rates_shop').on(t.shopId, t.fromCurrency)]
);

// ============================================================================
// 17. PLATFORM AUDIT LOGS
// ============================================================================
export const platformAuditLogs = pgTable('platform_audit_logs', {
  id: serial('id').primaryKey(),
  actorRole: text('actor_role').notNull(),
  actorId: text('actor_id').notNull(),
  shopId: integer('shop_id'),
  action: text('action').notNull(),
  detailsJson: text('details_json').notNull().default('{}'),
  createdAt: timestamp('created_at').notNull().defaultNow()
});

// ============================================================================
// 18. PERSISTED UPLOADED MEDIA (SURVIVES CONTAINER/DISK RESTARTS)
// ============================================================================
export const uploadedMedia = pgTable(
  'uploaded_media',
  {
    id: serial('id').primaryKey(),
    shopId: integer('shop_id')
      .references(() => shops.id, { onDelete: 'cascade' })
      .notNull(),
    urlPath: text('url_path').notNull(),
    mimeType: text('mime_type').notNull(),
    dataBase64: text('data_base64').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [
    uniqueIndex('uq_uploaded_media_url').on(t.urlPath),
    index('idx_uploaded_media_shop').on(t.shopId)
  ]
);
