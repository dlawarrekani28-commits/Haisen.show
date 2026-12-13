import { and, eq } from 'drizzle-orm';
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
import { CATEGORIES, ITEMS, LOOKS, STORE_INFO } from '../catalog.js';
import {
  FLAGSHIP_STORE_TEXT,
  PRODUCT_TRANSLATIONS
} from '../i18n/catalogTranslations.ts';

let seededFlag = false;
let inflightSeed: Promise<void> | null = null;

interface RawCatalogItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  subCategory: string;
  type: string;
  price: number;
  badge?: string;
  description: string;
  image: string;
  sizes: string[];
  colors: Array<{ name: string; hex: string }>;
  variants: Array<{ id: number; a: boolean; o: string[]; hex?: string }>;
}

interface RawLook {
  index: number;
  name: string;
  description: string;
  model640: string;
  model1080: string;
  pins: Array<{ num: number; productId: string; x: number; y: number }>;
}

async function backfillFlagshipTranslations(shopId: number): Promise<void> {
  const [shop] = await db.select().from(shops).where(eq(shops.id, shopId)).limit(1);
  if (shop && shop.currency === 'USD') {
    await db.transaction(async (tx) => {
      const existingShopProds = await tx
        .select({
          id: products.id,
          sellingPriceCents: products.sellingPriceCents,
          wholesaleCostCents: products.wholesaleCostCents
        })
        .from(products)
        .where(eq(products.shopId, shopId));

      for (const p of existingShopProds) {
        await tx
          .update(products)
          .set({
            sellingPriceCents: Math.round((p.sellingPriceCents / 100) * 1500),
            wholesaleCostCents:
              typeof p.wholesaleCostCents === 'number'
                ? Math.round((p.wholesaleCostCents / 100) * 1500)
                : null
          })
          .where(and(eq(products.id, p.id), eq(products.shopId, shopId)));
      }

      const existingOrders = await tx
        .select({
          id: orders.id,
          totalAmountCents: orders.totalAmountCents,
          totalCostCents: orders.totalCostCents
        })
        .from(orders)
        .where(eq(orders.shopId, shopId));

      for (const o of existingOrders) {
        await tx
          .update(orders)
          .set({
            totalAmountCents: Math.round((o.totalAmountCents / 100) * 1500),
            totalCostCents:
              typeof o.totalCostCents === 'number'
                ? Math.round((o.totalCostCents / 100) * 1500)
                : null
          })
          .where(and(eq(orders.id, o.id), eq(orders.shopId, shopId)));
      }

      const existingOrderItems = await tx
        .select({
          id: orderItems.id,
          unitPriceCents: orderItems.unitPriceCents,
          unitCostCents: orderItems.unitCostCents,
          lineTotalCents: orderItems.lineTotalCents
        })
        .from(orderItems)
        .where(eq(orderItems.shopId, shopId));

      for (const it of existingOrderItems) {
        await tx
          .update(orderItems)
          .set({
            unitPriceCents: Math.round((it.unitPriceCents / 100) * 1500),
            unitCostCents:
              typeof it.unitCostCents === 'number'
                ? Math.round((it.unitCostCents / 100) * 1500)
                : null,
            lineTotalCents: Math.round((it.lineTotalCents / 100) * 1500)
          })
          .where(and(eq(orderItems.id, it.id), eq(orderItems.shopId, shopId)));
      }

      const existingCustomers = await tx
        .select({ id: customers.id, totalSpentCents: customers.totalSpentCents })
        .from(customers)
        .where(eq(customers.shopId, shopId));

      for (const c of existingCustomers) {
        await tx
          .update(customers)
          .set({ totalSpentCents: Math.round((c.totalSpentCents / 100) * 1500) })
          .where(and(eq(customers.id, c.id), eq(customers.shopId, shopId)));
      }

      await tx
        .update(shops)
        .set({ currency: 'IQD', updatedAt: new Date() })
        .where(eq(shops.id, shopId));
    });
  }

  if (shop && (!shop.kurdishName || !shop.heroTitleAr || !shop.heroTitleKu)) {
    await db
      .update(shops)
      .set({
        arabicName: shop.arabicName || FLAGSHIP_STORE_TEXT.arabicName,
        kurdishName: shop.kurdishName || FLAGSHIP_STORE_TEXT.kurdishName,
        taglineAr: shop.taglineAr || FLAGSHIP_STORE_TEXT.tagline.ar,
        taglineKu: shop.taglineKu || FLAGSHIP_STORE_TEXT.tagline.ku,
        heroTitleAr: shop.heroTitleAr || FLAGSHIP_STORE_TEXT.heroTitle.ar,
        heroTitleKu: shop.heroTitleKu || FLAGSHIP_STORE_TEXT.heroTitle.ku,
        heroSubtitleAr: shop.heroSubtitleAr || FLAGSHIP_STORE_TEXT.heroSubtitle.ar,
        heroSubtitleKu: shop.heroSubtitleKu || FLAGSHIP_STORE_TEXT.heroSubtitle.ku,
        locationAr: shop.locationAr || FLAGSHIP_STORE_TEXT.location.ar,
        locationKu: shop.locationKu || FLAGSHIP_STORE_TEXT.location.ku,
        deliveryNoteAr: shop.deliveryNoteAr || FLAGSHIP_STORE_TEXT.deliveryNote.ar,
        deliveryNoteKu: shop.deliveryNoteKu || FLAGSHIP_STORE_TEXT.deliveryNote.ku
      })
      .where(eq(shops.id, shopId));
  }

  const existingProds = await db
    .select({
      id: products.id,
      slug: products.slug,
      nameAr: products.nameAr,
      nameKu: products.nameKu,
      descriptionAr: products.descriptionAr,
      descriptionKu: products.descriptionKu
    })
    .from(products)
    .where(eq(products.shopId, shopId));

  for (const p of existingProds) {
    const tr = PRODUCT_TRANSLATIONS[p.slug];
    if (!tr) continue;
    if (!p.nameAr || !p.nameKu || !p.descriptionAr || !p.descriptionKu) {
      await db
        .update(products)
        .set({
          nameAr: p.nameAr || tr.nameAr,
          nameKu: p.nameKu || tr.nameKu,
          descriptionAr: p.descriptionAr || tr.descriptionAr,
          descriptionKu: p.descriptionKu || tr.descriptionKu
        })
        .where(and(eq(products.id, p.id), eq(products.shopId, shopId)));
    }
  }
}

export async function ensureFlagshipSeeded(): Promise<void> {
  if (seededFlag) return;
  if (inflightSeed) {
    await inflightSeed;
    return;
  }

  inflightSeed = (async () => {
    try {
      const existing = await db
        .select({ id: shops.id })
        .from(shops)
        .where(eq(shops.slug, 'haisen'))
        .limit(1);

      if (existing.length > 0) {
        await backfillFlagshipTranslations(existing[0].id);
        seededFlag = true;
        return;
      }

      const defaultOrderEmail = (
        process.env['STORE_ORDER_EMAIL'] || 'dilwerrekani3@gmail.com'
      ).trim();

      await db.transaction(async (tx) => {
        const recheck = await tx
          .select({ id: shops.id })
          .from(shops)
          .where(eq(shops.slug, 'haisen'))
          .limit(1);
        if (recheck.length > 0) return;

        const [flagship] = await tx
          .insert(shops)
          .values({
            slug: 'haisen',
            name: 'HAISEN',
            arabicName: FLAGSHIP_STORE_TEXT.arabicName,
            kurdishName: FLAGSHIP_STORE_TEXT.kurdishName,
            status: 'active',
            tagline: STORE_INFO.offerings,
            taglineAr: FLAGSHIP_STORE_TEXT.tagline.ar,
            taglineKu: FLAGSHIP_STORE_TEXT.tagline.ku,
            heroTitle: 'Try the Look.',
            heroTitleAr: FLAGSHIP_STORE_TEXT.heroTitle.ar,
            heroTitleKu: FLAGSHIP_STORE_TEXT.heroTitle.ku,
            heroSubtitle:
              'HAISEN | هايسن (Haisen للملابس الرجالية) — Men’s casual & winter wear in Al-Mansour, Al-Mutahhid Center (مجمع المتحد سنتر), next to Maxi Mall, Baghdad. Delivery across all governorates of Iraq, including Duhok.',
            heroSubtitleAr: FLAGSHIP_STORE_TEXT.heroSubtitle.ar,
            heroSubtitleKu: FLAGSHIP_STORE_TEXT.heroSubtitle.ku,
            location: STORE_INFO.location,
            locationAr: FLAGSHIP_STORE_TEXT.location.ar,
            locationKu: FLAGSHIP_STORE_TEXT.location.ku,
            deliveryNote: STORE_INFO.delivery,
            deliveryNoteAr: FLAGSHIP_STORE_TEXT.deliveryNote.ar,
            deliveryNoteKu: FLAGSHIP_STORE_TEXT.deliveryNote.ku,
            phonesJson: JSON.stringify(STORE_INFO.phones),
            whatsappNumber: '9647732517586',
            orderEmail: defaultOrderEmail,
            currency: 'IQD',
            isFlagship: true
          })
          .returning({ id: shops.id });

        const shopId = flagship.id;

        const seedCats = CATEGORIES.filter((c: { id: string }) => c.id !== 'all');
        if (seedCats.length > 0) {
          await tx.insert(shopCategories).values(
            seedCats.map((c: { id: string; label: string }, idx: number) => ({
              shopId,
              slug: c.id,
              label: c.label,
              sortOrder: idx
            }))
          );
        }

        const slugToProductId = new Map<string, number>();
        const rawItems = ITEMS as RawCatalogItem[];

        for (let idx = 0; idx < rawItems.length; idx++) {
          const item = rawItems[idx];
          const tr = PRODUCT_TRANSLATIONS[item.id];
          const [insertedProd] = await tx
            .insert(products)
            .values({
              shopId,
              slug: item.id,
              sku: item.sku,
              name: item.name,
              nameAr: tr?.nameAr || '',
              nameKu: tr?.nameKu || '',
              categorySlug: item.category,
              subCategory: item.subCategory || '',
              brandLabel: item.type || 'HAISEN | هايسن',
              badge: item.badge || '',
              description: item.description || '',
              descriptionAr: tr?.descriptionAr || '',
              descriptionKu: tr?.descriptionKu || '',
              sellingPriceCents: Math.round(Number(item.price)),
              wholesaleCostCents: null,
              primaryImageUrl: item.image,
              isAvailable: true,
              publicationStatus: 'published',
              sortOrder: idx
            })
            .returning({ id: products.id });

          slugToProductId.set(item.id, insertedProd.id);

          const imgRows: Array<{
            shopId: number;
            productId: number;
            url: string;
            colorName: string;
            altText: string;
            sortOrder: number;
            isPrimary: boolean;
          }> = [
            {
              shopId,
              productId: insertedProd.id,
              url: item.image,
              colorName: item.colors[0]?.name || '',
              altText: item.name,
              sortOrder: 0,
              isPrimary: true
            }
          ];

          if (item.id === 'harrington-blouson-jacket') {
            imgRows.push({
              shopId,
              productId: insertedProd.id,
              url: '/assets/aistudio/IMG_6238_b9eb3062.webp',
              colorName: 'Warm Taupe',
              altText: `${item.name} — Studio Garment`,
              sortOrder: 1,
              isPrimary: false
            });
          }

          await tx.insert(productImages).values(imgRows);

          if (item.variants.length > 0) {
            await tx.insert(productVariants).values(
              item.variants.map((v, vIdx) => {
                const sizeLabel = v.o[0] || 'One Size';
                const colorName = v.o[1] || 'Standard';
                const matchedColor = item.colors.find((c) => c.name === colorName);
                return {
                  shopId,
                  productId: insertedProd.id,
                  sizeLabel,
                  colorName,
                  colorHex: v.hex || matchedColor?.hex || '#1c1c1e',
                  variantSku: `${item.sku}-${sizeLabel.replace(/\s+/g, '')}-${vIdx + 1}`,
                  stockQty: v.a ? 12 : 0,
                  isAvailable: Boolean(v.a),
                  sortOrder: vIdx
                };
              })
            );
          }
        }

        const rawLooks = LOOKS as RawLook[];
        const modelSubtitles = [
          'Model 01 · Athletic Tailored',
          'Model 02 · Broad Urban',
          'Model 03 · Editorial Lean',
          'Model 04 · Baghdad Studio',
          'Model 05 · Layered Knit',
          'Model 06 · Everyday Winter'
        ];
        const modelIdxToId = new Map<number, number>();

        for (const look of rawLooks) {
          const [insertedModel] = await tx
            .insert(runwayModels)
            .values({
              shopId,
              modelIndex: look.index,
              code: String(look.index + 1).padStart(2, '0'),
              name: look.name,
              subtitle: modelSubtitles[look.index] || `Model 0${look.index + 1}`,
              description: look.description,
              image640Url: look.model640,
              image1080Url: look.model1080,
              isActive: true
            })
            .returning({ id: runwayModels.id });

          modelIdxToId.set(look.index, insertedModel.id);

          const pinRows = look.pins
            .map((pin) => {
              const prodId = slugToProductId.get(pin.productId);
              if (!prodId) return null;
              return {
                shopId,
                runwayModelId: insertedModel.id,
                productId: prodId,
                pinNumber: pin.num,
                posX: Math.round(pin.x),
                posY: Math.round(pin.y)
              };
            })
            .filter((row): row is NonNullable<typeof row> => row !== null);

          if (pinRows.length > 0) {
            await tx.insert(runwayPins).values(pinRows);
          }
        }

        const harringtonId = slugToProductId.get('harrington-blouson-jacket');
        const model1Id = modelIdxToId.get(0);
        if (harringtonId && model1Id) {
          await tx.insert(garmentRenderAssets).values({
            shopId,
            productId: harringtonId,
            runwayModelId: model1Id,
            colorName: 'Warm Taupe',
            assetType: 'on_model_photo',
            assetUrl: '/assets/aistudio/IMG_6240_ae00fbf4.jpeg',
            secondaryUrl: '/assets/aistudio/IMG_6238_b9eb3062.webp',
            caption: 'Model 01 wearing Structured Cotton Harrington Jacket (Warm Taupe)',
            visibleProductSlugsJson: JSON.stringify([
              'harrington-blouson-jacket',
              'charcoal-crewneck-knit',
              'black-leather-buckle-belt',
              'relaxed-wide-denim',
              'grey-suede-mesh-runners'
            ]),
            calibrationJson: JSON.stringify({ source: 'studio-photo' }),
            status: 'ready'
          });
        }
      });

      seededFlag = true;
    } finally {
      inflightSeed = null;
    }
  })();

  await inflightSeed;
}
