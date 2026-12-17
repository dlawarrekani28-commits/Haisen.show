import {
  getLang,
  getLocalizedColorName,
  getLocalizedLook,
  getLocalizedProduct,
  getLocalizedSizeLabel
} from '../i18n/index.ts';
import { getLiveItemMap, getLiveLooks, getLiveRenderAssets } from '../store/tenantStore.ts';
import type { CustomizerSlot, OutfitState, WornItemSelection } from './catalogAssets';

export interface OnModelPhotoEntry {
  modelIndex: number;
  productId: string;
  variantId?: number | null;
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
  displayMode: 'on_model_photo' | 'ai_preview' | 'garment_flat' | 'default';
  matchedEntry: OnModelPhotoEntry | null;
  pendingPieces: PendingRenderPiece[];
}

export function getGarmentFlatImage(productId: string, defaultImage: string): string {
  const custom = getLiveRenderAssets().find(
    (e) => e.productId === productId && (e.garmentImageUrl || e.assetType === 'garment_flat')
  );
  if (custom?.assetType === 'garment_flat' && custom.modelImageUrl) {
    return custom.modelImageUrl;
  }
  return custom?.garmentImageUrl || defaultImage;
}

export function getModelPhotoEntry(
  modelIndex: number,
  productId: string,
  colorName?: string,
  variantId?: number | null
): OnModelPhotoEntry | null {
  const assets = getLiveRenderAssets().filter((e) => e.assetType !== '3d_glb');
  if (variantId) {
    const exactVar = assets.find(
      (entry) =>
        entry.productId === productId &&
        entry.variantId === variantId &&
        (entry.assetType === 'garment_flat' || entry.modelIndex === modelIndex)
    );
    if (exactVar) return exactVar;
  }
  const colorMatch = assets.find(
    (entry) =>
      entry.productId === productId &&
      (entry.assetType === 'garment_flat' || entry.modelIndex === modelIndex) &&
      (!colorName || !entry.colorName || entry.colorName.toLowerCase() === colorName.toLowerCase())
  );
  return colorMatch || null;
}

export function hasAnyOnModelPhotoForModel(modelIndex: number, productId: string): boolean {
  const looks = getLiveLooks();
  const baseLook = looks[modelIndex];
  if (baseLook && baseLook.pins.some((p) => p.productId === productId)) {
    return true;
  }
  return getLiveRenderAssets().some(
    (entry) =>
      entry.assetType !== '3d_glb' &&
      entry.productId === productId &&
      (entry.assetType === 'garment_flat' || entry.modelIndex === modelIndex)
  );
}

export function getQuickTryJacketForModel(modelIndex: number): OnModelPhotoEntry | null {
  return (
    getLiveRenderAssets().find(
      (entry) => entry.assetType !== '3d_glb' && entry.modelIndex === modelIndex
    ) || null
  );
}

export function resolveStageVisual(modelIndex: number, outfit: OutfitState): ResolvedStageVisual {
  const lang = getLang();
  const looks = getLiveLooks();
  const itemMap = getLiveItemMap();
  const baseLook = looks[modelIndex] || looks[0];
  const locLook = baseLook ? getLocalizedLook(baseLook, lang) : null;
  const codeNum = `0${modelIndex + 1}`;

  let primaryPhotoUrl = baseLook?.model1080 || baseLook?.model640 || '';
  let displayMode: ResolvedStageVisual['displayMode'] = 'default';
  let activeLabel = baseLook && locLook
    ? lang === 'ar'
      ? `العارض ${codeNum} · ${locLook.name} — الإطلالة الأصلية للعرض`
      : lang === 'ku'
        ? `مۆدێلی ${codeNum} · ${locLook.name} — ستایلی بنەڕەتی نمایش`
        : `Model ${codeNum} · ${locLook.name} — Original Runway Look`
    : lang === 'ar'
      ? `العارض ${codeNum}`
      : lang === 'ku'
        ? `مۆدێلی ${codeNum}`
        : `Model ${codeNum}`;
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
    const prod = itemMap.get(sel.productId);
    const matchedVar = prod?.variants.find(
      (v) => v.o[0] === sel.size && v.o[1] === sel.color
    );
    const match = getModelPhotoEntry(modelIndex, sel.productId, sel.color, matchedVar?.id ?? null);
    if (match) {
      matchedEntry = match;
      if (match.assetType === 'garment_flat') {
        displayMode = 'garment_flat';
        primaryPhotoUrl = match.modelImageUrl || match.garmentImageUrl || prod?.image || primaryPhotoUrl;
        const prodName = prod ? getLocalizedProduct(prod, lang).name : match.caption;
        const colName = getLocalizedColorName(sel.color, lang);
        activeLabel =
          match.caption ||
          (lang === 'ar'
            ? `${prodName} (${colName}) — صورة القطعة منفردة`
            : lang === 'ku'
              ? `${prodName} (${colName}) — وێنەی جل بە تەنها`
              : `${prodName} (${colName}) — Clothing Image Only`);
      } else {
        displayMode = match.assetType === 'ai_preview' ? 'ai_preview' : 'on_model_photo';
        primaryPhotoUrl = match.modelImageUrl;
        const prodName = prod ? getLocalizedProduct(prod, lang).name : match.caption;
        const colName = getLocalizedColorName(sel.color, lang);
        activeLabel =
          lang === 'ar'
            ? `العارض ${codeNum} يرتدي ${prodName} (${colName})`
            : lang === 'ku'
              ? `مۆدێلی ${codeNum} لەبەری کردووە: ${prodName} (${colName})`
              : match.caption || `Model ${codeNum} wearing ${prodName} (${colName})`;
      }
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
      const shownColor = getLocalizedColorName(sel.color, lang);
      const photoColor = getLocalizedColorName(
        availableColorEntry ? availableColorEntry.colorName : defaultColorName,
        lang
      );

      let reason: string;
      if (!isVisibleInPhoto) {
        reason =
          lang === 'ar'
            ? `صورة الإطلالة على العارض ${codeNum} غير مرفوعة بعد. يتم عرض صورة الاستوديو المرجعية للقطعة.`
            : lang === 'ku'
              ? `وێنەی سەر مۆدێل بۆ مۆدێلی ${codeNum} هێشتا دانەنراوە. وێنەی ستۆدیۆی پارچەکە نیشان دەدرێت.`
              : `On-model look photo not yet uploaded for this piece on Model ${codeNum}. Showing studio product reference.`;
      } else {
        reason =
          lang === 'ar'
            ? `الصورة على العارض مصوّرة حالياً بلون ${photoColor}. يتم عرض مرجع لون ${shownColor}.`
            : lang === 'ku'
              ? `وێنەی سەر مۆدێل لە ئێستادا بە ڕەنگی ${photoColor}ـە. وێنەی سەرچاوەی ${shownColor} نیشان دەدرێت.`
              : `On-model look photo currently photographed in ${photoColor}. Showing ${shownColor} product reference.`;
      }

      const colorImg = item.images?.find(
        (im) => im.colorName && im.colorName.toLowerCase() === sel.color.toLowerCase()
      )?.url;

      pendingPieces.push({
        slot,
        productId: item.id,
        name: getLocalizedProduct(item, lang).name,
        color: shownColor,
        colorHex: colorObj?.hex || '#444444',
        size: getLocalizedSizeLabel(sel.size, lang),
        imageUrl: colorImg || getGarmentFlatImage(item.id, item.image),
        reason
      });
    }
  }

  return {
    primaryPhotoUrl,
    primaryAlt: activeLabel,
    activeLabel,
    displayMode,
    matchedEntry,
    pendingPieces
  };
}
