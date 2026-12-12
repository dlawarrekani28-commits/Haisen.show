import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  index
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
  currency: text('currency').notNull().default('USD'),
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
// 7. PRODUCT VARIANTS (SIZE x COLOR + INDIVIDUAL STOCK QUANTITIES)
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
    stockQty: integer('stock_qty').notNull().default(0),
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
// 8. VIRTUAL FASHION RUNWAY MODELS & PINS (6+ MODELS PER SHOP)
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
// 9. GARMENT RENDER ASSETS (ON-MODEL PHOTOS, AI PREVIEWS & 3D GLB PIPELINE)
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
    colorName: text('color_name').notNull().default(''),
    assetType: text('asset_type').notNull().default('on_model_photo'), // on_model_photo | garment_flat | ai_preview | 3d_glb
    assetUrl: text('asset_url').notNull(),
    secondaryUrl: text('secondary_url').notNull().default(''),
    caption: text('caption').notNull().default(''),
    visibleProductSlugsJson: text('visible_product_slugs_json').notNull().default('[]'),
    calibrationJson: text('calibration_json').notNull().default('{}'),
    status: text('status').notNull().default('ready'), // ready | processing | pending
    createdAt: timestamp('created_at').notNull().defaultNow()
  },
  (t) => [index('idx_render_assets_shop_prod').on(t.shopId, t.productId)]
);

// ============================================================================
// 10. CUSTOMERS & ORDERS (STRICTLY TENANT-ISOLATED)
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
    status: text('status').notNull().default('confirmed'), // pending | confirmed | dispatched | delivered | cancelled
    customerFullName: text('customer_full_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    governorate: text('governorate').notNull(),
    city: text('city').notNull(),
    address: text('address').notNull(),
    notes: text('notes').notNull().default(''),
    totalQuantity: integer('total_quantity').notNull(),
    totalAmountCents: integer('total_amount_cents').notNull(),
    totalCostCents: integer('total_cost_cents'), // PRIVATE: Owner profit calculation only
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
    unitCostCents: integer('unit_cost_cents'), // PRIVATE: Owner reporting only
    lineTotalCents: integer('line_total_cents').notNull(),
    imageUrl: text('image_url').notNull().default('')
  },
  (t) => [
    index('idx_order_items_shop_order').on(t.shopId, t.orderId)
  ]
);

// ============================================================================
// 11. PLATFORM AUDIT LOGS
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
