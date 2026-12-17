import { CATEGORIES, ITEMS, LOOKS, STORE_INFO } from '../catalog.js';
import { FLAGSHIP_STORE_TEXT, PRODUCT_TRANSLATIONS } from '../i18n/catalogTranslations.ts';

export interface LiveVariant {
  id: number;
  a: boolean;
  stockQty: number;
  o: string[];
  hex: string;
}

export interface LiveProductImage {
  url: string;
  colorName: string;
  variantId?: number | null;
  alt: string;
  isPrimary: boolean;
}

export interface LiveProduct {
  dbId?: number;
  id: string;
  sku: string;
  name: string;
  nameAr?: string;
  nameKu?: string;
  category: string;
  subCategory: string;
  type: string;
  price: number;
  badge: string;
  description: string;
  descriptionAr?: string;
  descriptionKu?: string;
  image: string;
  images?: LiveProductImage[];
  sizes: string[];
  colors: Array<{ name: string; hex: string }>;
  variants: LiveVariant[];
  totalStock?: number;
}

export interface LiveCategory {
  id: string;
  label: string;
  countLabel: string;
}

export interface LiveLookPin {
  num: number;
  productId: string;
  x: number;
  y: number;
}

export interface LiveLook {
  dbId?: number;
  index: number;
  code?: string;
  name: string;
  subtitle?: string;
  description: string;
  model640: string;
  model1080: string;
  pins: LiveLookPin[];
}

export interface LiveStoreInfo {
  slug: string;
  brand: string;
  name: string;
  arabicName: string;
  kurdishName?: string;
  heroTitle: string;
  heroTitleAr?: string;
  heroTitleKu?: string;
  heroSubtitle: string;
  heroSubtitleAr?: string;
  heroSubtitleKu?: string;
  location: string;
  locationAr?: string;
  locationKu?: string;
  phones: string[];
  whatsappNumber: string;
  delivery: string;
  deliveryNoteAr?: string;
  deliveryNoteKu?: string;
  booking?: string;
  offerings: string;
  taglineAr?: string;
  taglineKu?: string;
  currency: string;
}

export interface LiveRenderAsset {
  modelIndex: number;
  productId: string;
  variantId?: number | null;
  colorName: string;
  assetType: string;
  modelImageUrl: string;
  garmentImageUrl?: string;
  caption: string;
  visibleProductIds: string[];
  status?: string;
}

export interface PublicStoreSummary {
  id: number;
  slug: string;
  name: string;
  arabicName: string;
  kurdishName?: string;
  tagline: string;
  taglineAr?: string;
  taglineKu?: string;
  location: string;
  locationAr?: string;
  locationKu?: string;
  isFlagship: boolean;
}

const DEFAULT_STORE_INFO: LiveStoreInfo = {
  slug: 'haisen',
  brand: STORE_INFO.brand,
  name: 'HAISEN',
  arabicName: FLAGSHIP_STORE_TEXT.arabicName,
  kurdishName: FLAGSHIP_STORE_TEXT.kurdishName,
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
  phones: [...STORE_INFO.phones],
  whatsappNumber: '9647732517586',
  delivery: STORE_INFO.delivery,
  deliveryNoteAr: FLAGSHIP_STORE_TEXT.deliveryNote.ar,
  deliveryNoteKu: FLAGSHIP_STORE_TEXT.deliveryNote.ku,
  offerings: STORE_INFO.offerings,
  taglineAr: FLAGSHIP_STORE_TEXT.tagline.ar,
  taglineKu: FLAGSHIP_STORE_TEXT.tagline.ku,
  currency: 'IQD'
};

const DEFAULT_RENDER_ASSETS: LiveRenderAsset[] = [
  {
    modelIndex: 0,
    productId: 'harrington-blouson-jacket',
    colorName: 'Warm Taupe',
    assetType: 'on_model_photo',
    modelImageUrl: '/assets/aistudio/IMG_6240_ae00fbf4.jpeg',
    garmentImageUrl: '/assets/aistudio/IMG_6238_b9eb3062.webp',
    caption: 'Model 01 wearing Structured Cotton Harrington Jacket (Warm Taupe)',
    visibleProductIds: [
      'harrington-blouson-jacket',
      'charcoal-crewneck-knit',
      'black-leather-buckle-belt',
      'relaxed-wide-denim',
      'grey-suede-mesh-runners'
    ],
    status: 'ready'
  }
];

function wrapDefaultItems(): LiveProduct[] {
  return (ITEMS as unknown as Array<Record<string, unknown>>).map((it) => {
    const id = String(it['id']);
    const tr = PRODUCT_TRANSLATIONS[id];
    const vars = Array.isArray(it['variants']) ? it['variants'] : [];
    return {
      id,
      sku: String(it['sku']),
      name: String(it['name']),
      nameAr: tr?.nameAr || '',
      nameKu: tr?.nameKu || '',
      category: String(it['category']),
      subCategory: String(it['subCategory'] || ''),
      type: String(it['type'] || 'HAISEN | هايسن'),
      price: Number(it['price']),
      badge: String(it['badge'] || ''),
      description: String(it['description'] || ''),
      descriptionAr: tr?.descriptionAr || '',
      descriptionKu: tr?.descriptionKu || '',
      image: String(it['image'] || ''),
      sizes: Array.isArray(it['sizes']) ? (it['sizes'] as string[]) : ['One Size'],
      colors: Array.isArray(it['colors'])
        ? (it['colors'] as Array<{ name: string; hex: string }>)
        : [],
      variants: vars.map((v: Record<string, unknown>) => ({
        id: Number(v['id']),
        a: Boolean(v['a']),
        stockQty: v['a'] ? 12 : 0,
        o: Array.isArray(v['o']) ? (v['o'] as string[]) : [],
        hex: String(v['hex'] || '#1c1c1e')
      }))
    };
  });
}

let activeSlug = 'haisen';
let storeInfo: LiveStoreInfo = DEFAULT_STORE_INFO;
let categories: LiveCategory[] = [...(CATEGORIES as LiveCategory[])];
let items: LiveProduct[] = wrapDefaultItems();
let itemMap = new Map<string, LiveProduct>(items.map((it) => [it.id, it]));
let looks: LiveLook[] = [...(LOOKS as LiveLook[])];
let renderAssets: LiveRenderAsset[] = [...DEFAULT_RENDER_ASSETS];
let storefrontUnavailableError = '';

const listeners = new Set<() => void>();

export function subscribeTenantStore(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notifyStoreListeners() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore subscriber failure
    }
  }
}

export function resolveStoreSlugFromPath(pathname = window.location.pathname): string {
  const m = /^\/s\/([a-z0-9-]+)\/?$/i.exec(pathname);
  if (m && m[1]) {
    return m[1].toLowerCase();
  }
  return 'haisen';
}

export function getActiveShopSlug(): string {
  return activeSlug;
}

export function getStorefrontError(): string {
  return storefrontUnavailableError;
}

export function getLiveStoreInfo(): LiveStoreInfo {
  return storeInfo;
}

export function getLiveCategories(): LiveCategory[] {
  return categories;
}

export function getLiveItems(): LiveProduct[] {
  return items;
}

export function getLiveItemMap(): Map<string, LiveProduct> {
  return itemMap;
}

export function getLiveLooks(): LiveLook[] {
  return looks;
}

export function getLiveRenderAssets(): LiveRenderAsset[] {
  return renderAssets;
}

export async function loadStorefront(slug: string): Promise<{ ok: boolean; error?: string }> {
  const cleanSlug = slug.toLowerCase().trim() || 'haisen';
  activeSlug = cleanSlug;
  storefrontUnavailableError = '';

  try {
    const res = await fetch(`/api/stores/${encodeURIComponent(cleanSlug)}/storefront`, {
      cache: 'no-store'
    });
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;

    const isValidStorePayload =
      res.ok &&
      data !== null &&
      typeof data['storeInfo'] === 'object' &&
      data['storeInfo'] !== null &&
      Array.isArray(data['items']);

    if (!isValidStorePayload) {
      const apiCode = data && typeof data['code'] === 'string' ? data['code'] : '';
      const msg =
        (data && typeof data['error'] === 'string' && data['error']) ||
        'This store is currently unavailable.';

      // On static deployments (e.g. Cloudflare Workers/Pages without the Node+DB server),
      // /api/* returns 404 or SPA HTML instead of JSON. Keep the flagship HAISEN showroom
      // active unless the real backend explicitly reports SHOP_SUSPENDED.
      if (cleanSlug === 'haisen' && apiCode !== 'SHOP_SUSPENDED') {
        storefrontUnavailableError = '';
        notifyStoreListeners();
        return { ok: true };
      }

      storefrontUnavailableError = msg;
      if (cleanSlug !== 'haisen') {
        items = [];
        itemMap = new Map();
        looks = [];
        categories = [{ id: 'all', label: 'All Pieces', countLabel: '0' }];
        renderAssets = [];
      }
      notifyStoreListeners();
      return { ok: false, error: msg };
    }

    storeInfo = (data['storeInfo'] as LiveStoreInfo) || DEFAULT_STORE_INFO;
    categories = Array.isArray(data['categories'])
      ? (data['categories'] as LiveCategory[])
      : [{ id: 'all', label: 'All Pieces', countLabel: '0' }];
    items = Array.isArray(data['items']) ? (data['items'] as LiveProduct[]) : [];
    itemMap = new Map(items.map((it) => [it.id, it]));
    looks = Array.isArray(data['looks']) ? (data['looks'] as LiveLook[]) : [];
    renderAssets = Array.isArray(data['renderAssets'])
      ? (data['renderAssets'] as LiveRenderAsset[])
      : [];
    storefrontUnavailableError = '';

    notifyStoreListeners();
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to connect to store.';
    if (cleanSlug !== 'haisen') {
      storefrontUnavailableError = msg;
    }
    notifyStoreListeners();
    return { ok: false, error: msg };
  }
}

export async function fetchActiveStoreDirectory(): Promise<PublicStoreSummary[]> {
  try {
    const res = await fetch('/api/stores', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as { stores?: PublicStoreSummary[] } | null;
      if (data && Array.isArray(data.stores)) {
        return data.stores;
      }
    }
  } catch {
    // fallback to flagship store entry when static hosting has no API server
  }
  return [
    {
      id: 1,
      slug: DEFAULT_STORE_INFO.slug,
      name: DEFAULT_STORE_INFO.name,
      arabicName: DEFAULT_STORE_INFO.arabicName,
      kurdishName: DEFAULT_STORE_INFO.kurdishName,
      tagline: DEFAULT_STORE_INFO.offerings,
      taglineAr: DEFAULT_STORE_INFO.taglineAr,
      taglineKu: DEFAULT_STORE_INFO.taglineKu,
      location: DEFAULT_STORE_INFO.location,
      locationAr: DEFAULT_STORE_INFO.locationAr,
      locationKu: DEFAULT_STORE_INFO.locationKu,
      isFlagship: true
    }
  ];
}

