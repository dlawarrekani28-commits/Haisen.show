import { getLang, getLocalizedLook } from '../i18n/index.ts';
import { getLiveItemMap, getLiveItems, getLiveLooks } from '../store/tenantStore.ts';

export type CustomizerSlot =
  | 'jacket'
  | 'top'
  | 'pants'
  | 'shoes'
  | 'eyewear'
  | 'watch'
  | 'belt'
  | 'bag'
  | 'necklace'
  | 'headwear'
  | 'scarf';

export interface ModelIdentityProfile {
  index: number;
  code: string;
  name: string;
  subtitle: string;
  portraitUrl: string;
  fullPhotoUrl: string;
}

export function getModelProfiles(): ModelIdentityProfile[] {
  return getLiveLooks().map((look, idx) => {
    const loc = getLocalizedLook(look);
    return {
      index: look.index ?? idx,
      code: look.code || String(idx + 1).padStart(2, '0'),
      name: loc.name,
      subtitle: loc.subtitle || `Model 0${idx + 1}`,
      portraitUrl: look.model640,
      fullPhotoUrl: look.model1080 || look.model640
    };
  });
}

const PRODUCT_SLOT_MAP: Record<string, CustomizerSlot | null> = {
  'matte-steel-chronograph': 'watch',
  'leather-dress-watch': 'watch',
  'steel-bracelet-watch': 'watch',
  'matte-black-sunglasses': 'eyewear',
  'tortoise-rectangle-sunglasses': 'eyewear',
  'smoked-grey-sunglasses': 'eyewear',
  'black-leather-buckle-belt': 'belt',
  'espresso-reversible-belt': 'belt',
  'black-matte-pin-belt': 'belt',
  'black-canvas-tote': 'bag',
  'brown-leather-backpack': 'bag',
  'black-nylon-backpack': 'bag',
  'rfid-espresso-bifold-wallet': null,
  'cognac-bridle-passport-wallet': null,
  'saddle-tan-zip-card-wallet': null,
  'tan-leather-utility-folio': null,
  'black-ribbed-cotton-socks': null,
  'ecru-ribbed-cotton-socks': null,
  'sterling-box-chain': 'necklace',
  'charcoal-merino-beanie': 'headwear',
  'olive-ribbed-beanie': 'headwear',
  'washed-black-twill-cap': 'headwear',
  'camel-cashmere-scarf': 'scarf',
  'midnight-wool-scarf': 'scarf'
};

export function getSlotForProduct(productId: string): CustomizerSlot | null {
  if (productId in PRODUCT_SLOT_MAP) {
    return PRODUCT_SLOT_MAP[productId];
  }
  const item = getLiveItemMap().get(productId);
  if (!item) return null;

  const sub = `${item.subCategory} ${item.name}`.toLowerCase();
  if (item.category === 'jackets') return 'jacket';
  if (item.category === 'tops') return 'top';
  if (item.category === 'pants') return 'pants';
  if (item.category === 'shoes') return 'shoes';
  if (sub.includes('sunglass') || sub.includes('eyewear')) return 'eyewear';
  if (sub.includes('watch')) return 'watch';
  if (sub.includes('belt')) return 'belt';
  if (sub.includes('bag') || sub.includes('tote') || sub.includes('backpack')) return 'bag';
  if (sub.includes('chain') || sub.includes('necklace')) return 'necklace';
  if (sub.includes('beanie') || sub.includes('cap') || sub.includes('hat')) return 'headwear';
  if (sub.includes('scarf')) return 'scarf';
  return null;
}

export function getNonWearableReason(productId: string): string | null {
  const lang = getLang();
  if (productId.includes('wallet')) {
    if (lang === 'ar') return 'محفظة جيب جلدية — ليست طبقة خارجية، ويمكن شراؤها مباشرة من الكتالوج.';
    if (lang === 'ku') return 'جزدانی چەرمی گیرفان — پارچەی دەرەکی نییە و دەتوانرێت ڕاستەوخۆ بکڕدرێت.';
    return 'Pocket leather accessory — not an exterior garment layer. Purchase directly from catalog.';
  }
  if (productId.includes('folio')) {
    if (lang === 'ar') return 'حافظة سفر تُحمل باليد — لا توجد صورة ارتداء خارجية.';
    if (lang === 'ku') return 'فایلی گەشتی دەستی — وێنەی لەبەرکردنی دەرەکی نییە.';
    return 'Hand-carried travel folio — no on-model exterior look photo.';
  }
  if (productId.includes('socks')) {
    if (lang === 'ar') return 'جوارب تحت البنطال — مغطاة بالبنطال والحذاء.';
    if (lang === 'ku') return 'گۆرەوی ژێر پانتۆڵ — بە پانتۆڵ و پێڵاو داپۆشراوە.';
    return 'Under-trouser hosiery — concealed by trousers & footwear.';
  }
  return null;
}

export interface WornItemSelection {
  productId: string;
  color: string;
  size: string;
}

export type OutfitState = Partial<Record<CustomizerSlot, WornItemSelection>>;

export function buildLookInitialOutfit(lookIndex: number): OutfitState {
  const looks = getLiveLooks();
  const itemMap = getLiveItemMap();
  const look = looks[lookIndex] || looks[0];
  const outfit: OutfitState = {};
  if (!look) return outfit;
  for (const pin of look.pins) {
    const item = itemMap.get(pin.productId);
    const slot = getSlotForProduct(pin.productId);
    if (!item || !slot) continue;
    const firstAvail = item.variants.find((v) => v.a && v.stockQty > 0) || item.variants[0];
    outfit[slot] = {
      productId: item.id,
      color: firstAvail?.o[1] || item.colors[0]?.name || '',
      size: firstAvail?.o[0] || item.sizes[0] || ''
    };
  }
  return outfit;
}

export function getItemsForTab(tabId: 'jackets' | 'tops' | 'pants' | 'shoes' | 'accessories') {
  const items = getLiveItems();
  if (tabId === 'accessories') {
    return items.filter((it) => it.category === 'accessories' || it.category === 'more');
  }
  return items.filter((it) => it.category === tabId);
}

export function getWearableSlotLabel(slot: CustomizerSlot): string {
  const lang = getLang();
  const labels: Record<CustomizerSlot, { en: string; ar: string; ku: string }> = {
    jacket: { en: 'Outerwear', ar: 'جاكيت / معطف', ku: 'چاکەت / پاڵتۆ' },
    top: { en: 'Top / Knitwear', ar: 'كنزة / تيشيرت', ku: 'بلوز / تیشێرت' },
    pants: { en: 'Trousers & Jeans', ar: 'بناطيل وجينز', ku: 'پانتۆڵ و جینز' },
    shoes: { en: 'Footwear', ar: 'الأحذية', ku: 'پێڵاو' },
    eyewear: { en: 'Sunglasses', ar: 'نظارات شمسية', ku: 'چاویلکەی خۆر' },
    watch: { en: 'Watch', ar: 'ساعة', ku: 'کاتژمێر' },
    belt: { en: 'Belt', ar: 'حزام', ku: 'قایش' },
    bag: { en: 'Bag', ar: 'حقيبة', ku: 'جانتا' },
    necklace: { en: 'Jewelry', ar: 'سلسلة', ku: 'زنجیر' },
    headwear: { en: 'Headwear', ar: 'قبعة', ku: 'کڵاو' },
    scarf: { en: 'Scarf', ar: 'وشاح', ku: 'ملپێچ' }
  };
  return labels[slot][lang] || labels[slot].en;
}
