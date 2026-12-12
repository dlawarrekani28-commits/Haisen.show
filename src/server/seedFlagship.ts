import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  garmentRenderAssets,
  productImages,
  products,
  productVariants,
  runwayModels,
  runwayPins,
  shopCategories,
  shops
} from '../db/schema.ts';
import { CATEGORIES, ITEMS, LOOKS, STORE_INFO } from '../catalog.js';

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
            arabicName: 'هايسن',
            status: 'active',
            tagline: STORE_INFO.offerings,
            heroTitle: 'Try the Look.',
            heroSubtitle:
              'HAISEN | هايسن (Haisen للملابس الرجالية) — Men’s casual & winter wear in Al-Mansour, Al-Mutahhid Center (مجمع المتحد سنتر), next to Maxi Mall, Baghdad. Delivery across all governorates of Iraq, including Duhok.',
            location: STORE_INFO.location,
            deliveryNote: STORE_INFO.delivery,
            phonesJson: JSON.stringify(STORE_INFO.phones),
            whatsappNumber: '9647732517586',
            orderEmail: defaultOrderEmail,
            currency: 'USD',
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
          const [insertedProd] = await tx
            .insert(products)
            .values({
              shopId,
              slug: item.id,
              sku: item.sku,
              name: item.name,
              categorySlug: item.category,
              subCategory: item.subCategory || '',
              brandLabel: item.type || 'HAISEN | هايسن',
              badge: item.badge || '',
              description: item.description || '',
              sellingPriceCents: Math.round(Number(item.price) * 100),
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
