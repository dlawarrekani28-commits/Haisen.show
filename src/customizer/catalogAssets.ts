import { ITEMS, ITEM_MAP, LOOKS } from '../catalog.js';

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

export const MODEL_PROFILES: ModelIdentityProfile[] = [
  {
    index: 0,
    code: '01',
    name: LOOKS[0].name,
    subtitle: 'Model 01 · Athletic Tailored',
    portraitUrl: LOOKS[0].model640,
    fullPhotoUrl: LOOKS[0].model1080
  },
  {
    index: 1,
    code: '02',
    name: LOOKS[1].name,
    subtitle: 'Model 02 · Broad Urban',
    portraitUrl: LOOKS[1].model640,
    fullPhotoUrl: LOOKS[1].model1080
  },
  {
    index: 2,
    code: '03',
    name: LOOKS[2].name,
    subtitle: 'Model 03 · Editorial Lean',
    portraitUrl: LOOKS[2].model640,
    fullPhotoUrl: LOOKS[2].model1080
  },
  {
    index: 3,
    code: '04',
    name: LOOKS[3].name,
    subtitle: 'Model 04 · Baghdad Studio',
    portraitUrl: LOOKS[3].model640,
    fullPhotoUrl: LOOKS[3].model1080
  },
  {
    index: 4,
    code: '05',
    name: LOOKS[4].name,
    subtitle: 'Model 05 · Layered Knit',
    portraitUrl: LOOKS[4].model640,
    fullPhotoUrl: LOOKS[4].model1080
  },
  {
    index: 5,
    code: '06',
    name: LOOKS[5].name,
    subtitle: 'Model 06 · Everyday Winter',
    portraitUrl: LOOKS[5].model640,
    fullPhotoUrl: LOOKS[5].model1080
  }
];

const PRODUCT_SLOT_MAP: Record<string, CustomizerSlot | null> = {
  // Watches
  'matte-steel-chronograph': 'watch',
  'leather-dress-watch': 'watch',
  'steel-bracelet-watch': 'watch',
  // Eyewear
  'matte-black-sunglasses': 'eyewear',
  'tortoise-rectangle-sunglasses': 'eyewear',
  'smoked-grey-sunglasses': 'eyewear',
  // Belts
  'black-leather-buckle-belt': 'belt',
  'espresso-reversible-belt': 'belt',
  'black-matte-pin-belt': 'belt',
  // Bags
  'black-canvas-tote': 'bag',
  'brown-leather-backpack': 'bag',
  'black-nylon-backpack': 'bag',
  // Non-wearable pocket goods & hosiery
  'rfid-espresso-bifold-wallet': null,
  'cognac-bridle-passport-wallet': null,
  'saddle-tan-zip-card-wallet': null,
  'tan-leather-utility-folio': null,
  'black-ribbed-cotton-socks': null,
  'ecru-ribbed-cotton-socks': null,
  // Necklaces, headwear, scarves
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
  const item = ITEM_MAP.get(productId);
  if (!item) return null;
  switch (item.category) {
    case 'jackets':
      return 'jacket';
    case 'tops':
      return 'top';
    case 'pants':
      return 'pants';
    case 'shoes':
      return 'shoes';
    default:
      return null;
  }
}

export function getNonWearableReason(productId: string): string | null {
  if (productId.includes('wallet')) {
    return 'Pocket leather accessory — not an exterior garment layer. Purchase directly from catalog.';
  }
  if (productId.includes('folio')) {
    return 'Hand-carried travel folio — no on-model exterior look photo.';
  }
  if (productId.includes('socks')) {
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
  const look = LOOKS[lookIndex] || LOOKS[0];
  const outfit: OutfitState = {};
  for (const pin of look.pins) {
    const item = ITEM_MAP.get(pin.productId);
    const slot = getSlotForProduct(pin.productId);
    if (!item || !slot) continue;
    outfit[slot] = {
      productId: item.id,
      color: item.colors[0]?.name || '',
      size: item.sizes[0] || ''
    };
  }
  return outfit;
}

export function getItemsForTab(tabId: 'jackets' | 'tops' | 'pants' | 'shoes' | 'accessories') {
  if (tabId === 'accessories') {
    return ITEMS.filter((it) => it.category === 'accessories' || it.category === 'more');
  }
  return ITEMS.filter((it) => it.category === tabId);
}

export function getWearableSlotLabel(slot: CustomizerSlot): string {
  switch (slot) {
    case 'jacket':
      return 'Outerwear';
    case 'top':
      return 'Top / Knitwear';
    case 'pants':
      return 'Trousers & Jeans';
    case 'shoes':
      return 'Footwear';
    case 'eyewear':
      return 'Sunglasses';
    case 'watch':
      return 'Watch';
    case 'belt':
      return 'Belt';
    case 'bag':
      return 'Bag';
    case 'necklace':
      return 'Jewelry';
    case 'headwear':
      return 'Headwear';
    case 'scarf':
      return 'Scarf';
  }
}
