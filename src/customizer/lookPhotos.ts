import { ITEM_MAP, LOOKS } from '../catalog.js';
import type { CustomizerSlot, OutfitState, WornItemSelection } from './catalogAssets';

export interface OnModelPhotoEntry {
  modelIndex: number;
  productId: string;
  colorName: string;
  modelImageUrl: string;
  garmentImageUrl?: string;
  caption: string;
  visibleProductIds: string[];
}

/**
 * Registry of real studio on-model look photographs.
 * Add new entries here whenever additional model-wearing product photos are provided.
 */
export const ON_MODEL_LOOK_PHOTOS: OnModelPhotoEntry[] = [
  {
    modelIndex: 0,
    productId: 'harrington-blouson-jacket',
    colorName: 'Warm Taupe',
    modelImageUrl: '/assets/aistudio/IMG_6240_ae00fbf4.jpeg',
    garmentImageUrl: '/assets/aistudio/IMG_6238_b9eb3062.webp',
    caption: 'Model 01 wearing Structured Cotton Harrington Jacket (Warm Taupe)',
    visibleProductIds: [
      'harrington-blouson-jacket',
      'charcoal-crewneck-knit',
      'black-leather-buckle-belt',
      'relaxed-wide-denim',
      'grey-suede-mesh-runners'
    ]
  }
];

export interface PendingRenderPiece {
  slot: CustomizerSlot;
  productId: string;
  name: string;
  color: string;
  colorHex: string;
  size: string;
  imageUrl: string;
  reason: string;
}

export interface ResolvedStageVisual {
  primaryPhotoUrl: string;
  primaryAlt: string;
  activeLabel: string;
  matchedEntry: OnModelPhotoEntry | null;
  pendingPieces: PendingRenderPiece[];
}

export function getGarmentFlatImage(productId: string, defaultImage: string): string {
  const custom = ON_MODEL_LOOK_PHOTOS.find((e) => e.productId === productId && e.garmentImageUrl);
  return custom?.garmentImageUrl || defaultImage;
}

export function getModelPhotoEntry(
  modelIndex: number,
  productId: string,
  colorName?: string
): OnModelPhotoEntry | null {
  return (
    ON_MODEL_LOOK_PHOTOS.find(
      (entry) =>
        entry.modelIndex === modelIndex &&
        entry.productId === productId &&
        (!colorName || entry.colorName === colorName)
    ) || null
  );
}

export function hasAnyOnModelPhotoForModel(modelIndex: number, productId: string): boolean {
  const baseLook = LOOKS[modelIndex];
  if (baseLook && baseLook.pins.some((p: { productId: string }) => p.productId === productId)) {
    return true;
  }
  return ON_MODEL_LOOK_PHOTOS.some(
    (entry) => entry.modelIndex === modelIndex && entry.productId === productId
  );
}

export function getQuickTryJacketForModel(modelIndex: number): OnModelPhotoEntry | null {
  return ON_MODEL_LOOK_PHOTOS.find((entry) => entry.modelIndex === modelIndex) || null;
}

export function resolveStageVisual(modelIndex: number, outfit: OutfitState): ResolvedStageVisual {
  const baseLook = LOOKS[modelIndex] || LOOKS[0];
  let primaryPhotoUrl = baseLook.model1080 || baseLook.model640;
  let activeLabel = `Model 0${modelIndex + 1} · ${baseLook.name} — Original Runway Look`;
  let matchedEntry: OnModelPhotoEntry | null = null;
  let visibleIds = new Set<string>(
    baseLook.pins.map((p: { productId: string }) => p.productId)
  );

  // Prioritize any worn item that has a dedicated studio on-model look photograph for this model
  const slotPriority: CustomizerSlot[] = [
    'jacket',
    'top',
    'pants',
    'shoes',
    'bag',
    'headwear',
    'scarf',
    'eyewear',
    'belt',
    'watch',
    'necklace'
  ];

  for (const slot of slotPriority) {
    const sel: WornItemSelection | undefined = outfit[slot];
    if (!sel) continue;
    const match = getModelPhotoEntry(modelIndex, sel.productId, sel.color);
    if (match) {
      matchedEntry = match;
      primaryPhotoUrl = match.modelImageUrl;
      activeLabel = match.caption;
      visibleIds = new Set(match.visibleProductIds);
      break;
    }
  }

  const pendingPieces: PendingRenderPiece[] = [];

  for (const slot of slotPriority) {
    const sel = outfit[slot];
    if (!sel) continue;
    const item = ITEM_MAP.get(sel.productId);
    if (!item) continue;

    const defaultColorName = item.colors[0]?.name || '';
    const isVisibleInPhoto = visibleIds.has(sel.productId);
    const matchedColorOk = matchedEntry && matchedEntry.productId === sel.productId
      ? matchedEntry.colorName === sel.color
      : sel.color === defaultColorName;

    if (!isVisibleInPhoto || !matchedColorOk) {
      const colorObj = item.colors.find((c: { name: string }) => c.name === sel.color) || item.colors[0];
      const availableColorEntry = getModelPhotoEntry(modelIndex, sel.productId);
      const reason =
        !isVisibleInPhoto
          ? `On-model look photo not yet uploaded for this piece on Model 0${modelIndex + 1}. Showing studio product reference.`
          : availableColorEntry
          ? `On-model photo currently photographed in ${availableColorEntry.colorName}. Showing ${sel.color} product reference.`
          : `On-model look photo currently photographed in ${defaultColorName}. Showing ${sel.color} product reference.`;

      pendingPieces.push({
        slot,
        productId: item.id,
        name: item.name,
        color: sel.color,
        colorHex: colorObj?.hex || '#444444',
        size: sel.size,
        imageUrl: getGarmentFlatImage(item.id, item.image),
        reason
      });
    }
  }

  return {
    primaryPhotoUrl,
    primaryAlt: activeLabel,
    activeLabel,
    matchedEntry,
    pendingPieces
  };
}
