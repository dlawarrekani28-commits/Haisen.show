import { getLiveItemMap, getLiveLooks, getLiveRenderAssets } from '../store/tenantStore.ts';
import type { CustomizerSlot, OutfitState, WornItemSelection } from './catalogAssets';

export interface OnModelPhotoEntry {
  modelIndex: number;
  productId: string;
  colorName: string;
  assetType?: string;
  modelImageUrl: string;
  garmentImageUrl?: string;
  caption: string;
  visibleProductIds: string[];
}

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
  const custom = getLiveRenderAssets().find(
    (e) => e.productId === productId && e.garmentImageUrl
  );
  return custom?.garmentImageUrl || defaultImage;
}

export function getModelPhotoEntry(
  modelIndex: number,
  productId: string,
  colorName?: string
): OnModelPhotoEntry | null {
  return (
    getLiveRenderAssets().find(
      (entry) =>
        entry.modelIndex === modelIndex &&
        entry.productId === productId &&
        (!colorName || !entry.colorName || entry.colorName === colorName)
    ) || null
  );
}

export function hasAnyOnModelPhotoForModel(modelIndex: number, productId: string): boolean {
  const looks = getLiveLooks();
  const baseLook = looks[modelIndex];
  if (baseLook && baseLook.pins.some((p) => p.productId === productId)) {
    return true;
  }
  return getLiveRenderAssets().some(
    (entry) => entry.modelIndex === modelIndex && entry.productId === productId
  );
}

export function getQuickTryJacketForModel(modelIndex: number): OnModelPhotoEntry | null {
  return getLiveRenderAssets().find((entry) => entry.modelIndex === modelIndex) || null;
}

export function resolveStageVisual(modelIndex: number, outfit: OutfitState): ResolvedStageVisual {
  const looks = getLiveLooks();
  const itemMap = getLiveItemMap();
  const baseLook = looks[modelIndex] || looks[0];

  let primaryPhotoUrl = baseLook?.model1080 || baseLook?.model640 || '';
  let activeLabel = baseLook
    ? `Model 0${modelIndex + 1} · ${baseLook.name} — Original Runway Look`
    : `Model 0${modelIndex + 1}`;
  let matchedEntry: OnModelPhotoEntry | null = null;
  let visibleIds = new Set<string>(baseLook ? baseLook.pins.map((p) => p.productId) : []);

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
    const item = itemMap.get(sel.productId);
    if (!item) continue;

    const defaultColorName = item.colors[0]?.name || '';
    const isVisibleInPhoto = visibleIds.has(sel.productId);
    const matchedColorOk =
      matchedEntry && matchedEntry.productId === sel.productId
        ? !matchedEntry.colorName || matchedEntry.colorName === sel.color
        : sel.color === defaultColorName;

    if (!isVisibleInPhoto || !matchedColorOk) {
      const colorObj =
        item.colors.find((c) => c.name === sel.color) || item.colors[0];
      const availableColorEntry = getModelPhotoEntry(modelIndex, sel.productId);
      const reason = !isVisibleInPhoto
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
