import {
  formatPrice,
  getLang,
  getLocalizedColorName,
  getLocalizedProduct,
  getLocalizedSizeLabel,
  getLocalizedStoreInfo,
  subscribeLang
} from '../i18n/index.ts';
import { getLiveItemMap, getLiveStoreInfo, type LiveProduct } from '../store/tenantStore.ts';
import type {
  CustomizerSlot,
  OutfitState,
  WornItemSelection
} from './catalogAssets.ts';
import {
  buildLookInitialOutfit,
  getItemsForTab,
  getModelProfiles,
  getNonWearableReason,
  getSlotForProduct,
  getWearableSlotLabel
} from './catalogAssets.ts';
import {
  getGarmentFlatImage,
  getQuickTryJacketForModel,
  hasAnyOnModelPhotoForModel,
  resolveStageVisual
} from './lookPhotos.ts';

type StudioTab = 'look' | 'jackets' | 'tops' | 'pants' | 'shoes' | 'accessories';
type StageFrameMode = 'full' | 'upper' | 'lower';

function czMsg(en: string, ar: string, ku: string): string {
  const l = getLang();
  return l === 'ar' ? ar : l === 'ku' ? ku : en;
}

const SLOT_ORDER: CustomizerSlot[] = [
  'jacket',
  'top',
  'pants',
  'shoes',
  'eyewear',
  'watch',
  'belt',
  'bag',
  'necklace',
  'headwear',
  'scarf'
];

const REMOVABLE_SLOTS = new Set<CustomizerSlot>([
  'jacket',
  'eyewear',
  'watch',
  'belt',
  'bag',
  'necklace',
  'headwear',
  'scarf'
]);

const formatMoney = (n: number) =>
  formatPrice(n, getLang(), getLiveStoreInfo().currency || 'IQD');

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slotToTab(slot: CustomizerSlot): StudioTab {
  switch (slot) {
    case 'jacket':
      return 'jackets';
    case 'top':
      return 'tops';
    case 'pants':
      return 'pants';
    case 'shoes':
      return 'shoes';
    default:
      return 'accessories';
  }
}

function isVariantInStock(v: { a: boolean; stockQty?: number }): boolean {
  return Boolean(v.a) && (typeof v.stockQty !== 'number' || v.stockQty > 0);
}

function findVariant(item: LiveProduct, size: string, color: string) {
  return item.variants.find(
    (v) => isVariantInStock(v) && v.o[0] === size && v.o[1] === color
  );
}

function findFirstAvailableVariant(item: LiveProduct) {
  return item.variants.find((v) => isVariantInStock(v));
}

export interface CustomizeModalCallbacks {
  onAddToBag: (items: Array<{ id: number; quantity: number }>) => void;
  onOpenBag: () => void;
  onToast: (message: string) => void;
  onStateChange?: (open: boolean) => void;
}

export class CustomizeModal {
  private dialog: HTMLDialogElement | null;
  private kickerEl: HTMLElement | null;
  private photoEl: HTMLImageElement | null;
  private stageWrapEl: HTMLElement | null;
  private stageCaptionEl: HTMLElement | null;
  private pendingTrayEl: HTMLElement | null;
  private closeBtn: HTMLButtonElement | null;
  private resetBtn: HTMLButtonElement | null;
  private modelSwitchEl: HTMLElement | null;
  private modelThumbEl: HTMLImageElement | null;
  private modelTitleEl: HTMLElement | null;
  private modelMetaEl: HTMLElement | null;
  private tabsEl: HTMLElement | null;
  private inspectorEl: HTMLElement | null;
  private listEl: HTMLElement | null;
  private countEl: HTMLElement | null;
  private totalEl: HTMLElement | null;
  private addOutfitBtn: HTMLButtonElement | null;

  private callbacks: CustomizeModalCallbacks;

  private modelIndex = 0;
  private outfit: OutfitState = {};
  private focusedSlot: CustomizerSlot = 'jacket';
  private activeTab: StudioTab = 'look';
  private frameMode: StageFrameMode = 'full';

  constructor(callbacks: CustomizeModalCallbacks) {
    this.callbacks = callbacks;
    this.dialog = document.getElementById('customize-dialog') as HTMLDialogElement | null;
    this.kickerEl = document.getElementById('cz-dialog-title');
    this.photoEl = document.getElementById('cz-model-photo') as HTMLImageElement | null;
    this.stageWrapEl = document.getElementById('cz-stage-wrap');
    this.stageCaptionEl = document.getElementById('cz-stage-caption');
    this.pendingTrayEl = document.getElementById('cz-pending-tray');
    this.closeBtn = document.getElementById('cz-close') as HTMLButtonElement | null;
    this.resetBtn = document.getElementById('cz-reset') as HTMLButtonElement | null;
    this.modelSwitchEl = document.getElementById('cz-model-switch');
    this.modelThumbEl = document.getElementById('cz-model-thumb') as HTMLImageElement | null;
    this.modelTitleEl = document.getElementById('cz-model-title');
    this.modelMetaEl = document.getElementById('cz-model-meta');
    this.tabsEl = document.getElementById('cz-tabs');
    this.inspectorEl = document.getElementById('cz-inspector');
    this.listEl = document.getElementById('cz-list');
    this.countEl = document.getElementById('cz-count');
    this.totalEl = document.getElementById('cz-total');
    this.addOutfitBtn = document.getElementById('cz-add-outfit') as HTMLButtonElement | null;

    this.bindEvents();
    subscribeLang(() => {
      if (this.dialog?.open) {
        this.renderAll();
      }
    });
  }

  public open(lookIndex: number) {
    if (!this.dialog) return;
    const profiles = getModelProfiles();
    if (!profiles.length) {
      this.callbacks.onToast(
        czMsg(
          'No runway models configured for this store yet.',
          'لم يتم إعداد عارضي أزياء لهذا المتجر بعد.',
          'هێشتا هیچ مۆدێلێک بۆ ئەم فرۆشگایە دانەنراوە.'
        )
      );
      return;
    }

    const safeIdx = ((lookIndex % profiles.length) + profiles.length) % profiles.length;
    this.modelIndex = safeIdx;
    this.outfit = buildLookInitialOutfit(safeIdx);
    this.focusedSlot = this.outfit.jacket ? 'jacket' : this.outfit.top ? 'top' : 'pants';
    this.activeTab = 'look';
    this.frameMode = 'full';

    this.dialog.showModal();
    this.callbacks.onStateChange?.(true);
    this.renderAll();
  }

  public close() {
    if (!this.dialog || !this.dialog.open) return;
    this.dialog.close();
  }

  private bindEvents() {
    const dialog = this.dialog;
    if (!dialog) return;

    dialog.addEventListener('close', () => {
      this.callbacks.onStateChange?.(false);
    });

    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      ) {
        this.close();
      }
    });

    this.closeBtn?.addEventListener('click', () => this.close());

    this.resetBtn?.addEventListener('click', () => {
      const profiles = getModelProfiles();
      if (!profiles.length) return;
      this.outfit = buildLookInitialOutfit(this.modelIndex);
      this.focusedSlot = this.outfit.jacket ? 'jacket' : this.outfit.top ? 'top' : 'pants';
      this.frameMode = 'full';
      this.renderAll();
      const activeProfile = profiles[this.modelIndex] || profiles[0];
      const code = activeProfile?.code || '01';
      this.callbacks.onToast(
        czMsg(
          `Reset to Model ${code} original look`,
          `تمت إعادة الإطلالة الأصلية للعارض ${code}`,
          `گەڕێنرایەوە بۆ ستایلی بنەڕەتی مۆدێل ${code}`
        )
      );
    });

    dialog.addEventListener('click', (e) => {
      const tgt = e.target;
      if (!(tgt instanceof Element)) return;

      const frameBtn = tgt.closest('[data-cz-frame]');
      if (frameBtn) {
        const mode = frameBtn.getAttribute('data-cz-frame') as StageFrameMode | null;
        if (mode) {
          this.frameMode = mode;
          this.updateFrameButtons();
        }
        return;
      }

      const modelBtn = tgt.closest('[data-cz-model]');
      if (modelBtn) {
        const idx = Number(modelBtn.getAttribute('data-cz-model'));
        const profiles = getModelProfiles();
        if (Number.isInteger(idx) && idx >= 0 && idx < profiles.length) {
          this.modelIndex = idx;
          this.frameMode = 'full';
          this.renderAll();
        }
        return;
      }

      const tabBtn = tgt.closest('[data-cz-tab]');
      if (tabBtn) {
        const tab = tabBtn.getAttribute('data-cz-tab') as StudioTab | null;
        if (tab) {
          this.activeTab = tab;
          this.renderTabs();
          this.renderList();
        }
        return;
      }

      const focusBtn = tgt.closest('[data-cz-focus-slot]');
      if (focusBtn) {
        const slot = focusBtn.getAttribute('data-cz-focus-slot') as CustomizerSlot | null;
        if (slot) {
          if (this.outfit[slot]) {
            this.focusedSlot = slot;
            this.renderInspector();
            this.renderList();
          } else {
            this.activeTab = slotToTab(slot);
            this.renderTabs();
            this.renderList();
          }
        }
        return;
      }

      const browseBtn = tgt.closest('[data-cz-browse-slot]');
      if (browseBtn) {
        const slot = browseBtn.getAttribute('data-cz-browse-slot') as CustomizerSlot | null;
        if (slot) {
          this.activeTab = slotToTab(slot);
          this.renderTabs();
          this.renderList();
        }
        return;
      }

      const quickTryBtn = tgt.closest('[data-cz-quick-try]');
      if (quickTryBtn) {
        const pid = quickTryBtn.getAttribute('data-cz-quick-try');
        const col = quickTryBtn.getAttribute('data-cz-quick-color') || undefined;
        if (pid) this.equipProduct(pid, col);
        return;
      }

      const colorBtn = tgt.closest('[data-cz-color]');
      if (colorBtn) {
        const slot = colorBtn.getAttribute('data-cz-slot') as CustomizerSlot | null;
        const color = colorBtn.getAttribute('data-cz-color');
        if (slot && color && this.outfit[slot]) {
          this.setSlotColor(slot, color);
        }
        return;
      }

      const sizeBtn = tgt.closest('[data-cz-size]');
      if (sizeBtn) {
        const slot = sizeBtn.getAttribute('data-cz-slot') as CustomizerSlot | null;
        const size = sizeBtn.getAttribute('data-cz-size');
        if (slot && size && this.outfit[slot]) {
          this.setSlotSize(slot, size);
        }
        return;
      }

      const removeBtn = tgt.closest('[data-cz-remove-slot]');
      if (removeBtn) {
        const slot = removeBtn.getAttribute('data-cz-remove-slot') as CustomizerSlot | null;
        if (slot && REMOVABLE_SLOTS.has(slot) && this.outfit[slot]) {
          delete this.outfit[slot];
          if (this.focusedSlot === slot) {
            this.focusedSlot = SLOT_ORDER.find((s) => Boolean(this.outfit[s])) || 'top';
          }
          this.renderAll();
        }
        return;
      }

      const equipBtn = tgt.closest('[data-cz-equip]');
      if (equipBtn) {
        const pid = equipBtn.getAttribute('data-cz-equip');
        if (pid) this.equipProduct(pid);
        return;
      }

      const singleAddBtn = tgt.closest('[data-cz-single-add]');
      if (singleAddBtn) {
        const pid = singleAddBtn.getAttribute('data-cz-single-add');
        if (pid) this.addSingleProduct(pid);
      }
    });

    this.addOutfitBtn?.addEventListener('click', () => {
      this.addCustomizedOutfitToBag();
    });
  }

  private equipProduct(productId: string, forcedColor?: string) {
    const item = getLiveItemMap().get(productId);
    const slot = getSlotForProduct(productId);
    if (!item || !slot) return;

    if (!findFirstAvailableVariant(item)) {
      const itemName = getLocalizedProduct(item).name;
      this.callbacks.onToast(
        czMsg(
          `${itemName} is currently sold out.`,
          `${itemName} نفد من المخزون حالياً.`,
          `${itemName} لە ئێستادا لە کۆگا نەماوە.`
        )
      );
      return;
    }

    const prev = this.outfit[slot];
    const nextColor =
      forcedColor && item.colors.some((c) => c.name === forcedColor)
        ? forcedColor
        : prev && item.colors.some((c) => c.name === prev.color)
        ? prev.color
        : item.colors[0]?.name || '';
    let nextSize = prev && item.sizes.includes(prev.size) ? prev.size : item.sizes[0] || '';

    if (!findVariant(item, nextSize, nextColor)) {
      const firstValid =
        item.variants.find((v) => isVariantInStock(v) && v.o[1] === nextColor) ||
        findFirstAvailableVariant(item);
      if (firstValid) {
        nextSize = firstValid.o[0] || nextSize;
      }
    }

    this.outfit[slot] = {
      productId: item.id,
      color: nextColor,
      size: nextSize
    };
    this.focusedSlot = slot;

    this.renderStage();
    this.renderInspector();
    this.renderList();
    this.renderFooter();
  }

  private setSlotColor(slot: CustomizerSlot, colorName: string) {
    const sel = this.outfit[slot];
    if (!sel) return;
    const item = getLiveItemMap().get(sel.productId);
    if (!item || !item.colors.some((c) => c.name === colorName)) return;

    this.outfit[slot] = { ...sel, color: colorName };
    this.focusedSlot = slot;
    this.renderStage();
    this.renderInspector();
    this.renderList();
    this.renderFooter();
  }

  private setSlotSize(slot: CustomizerSlot, size: string) {
    const sel = this.outfit[slot];
    if (!sel) return;
    const item = getLiveItemMap().get(sel.productId);
    if (!item || !item.sizes.includes(size)) return;

    this.outfit[slot] = { ...sel, size };
    this.focusedSlot = slot;
    this.renderInspector();
    this.renderList();
    this.renderFooter();
  }

  private addSingleProduct(productId: string) {
    const item = getLiveItemMap().get(productId);
    if (!item) return;
    const itemName = getLocalizedProduct(item).name;
    const match = findFirstAvailableVariant(item);
    if (!match) {
      this.callbacks.onToast(
        czMsg(
          `${itemName} is currently sold out.`,
          `${itemName} نفد من المخزون حالياً.`,
          `${itemName} لە ئێستادا لە کۆگا نەماوە.`
        )
      );
      return;
    }
    try {
      this.callbacks.onAddToBag([{ id: match.id, quantity: 1 }]);
    } catch {
      this.callbacks.onToast(
        czMsg(
          'Could not add this item right now.',
          'تعذرت إضافة هذه القطعة حالياً.',
          'نەتوانرا ئەم پارچەیە ئێستا زیاد بکرێت.'
        )
      );
    }
  }

  private addCustomizedOutfitToBag() {
    const itemMap = getLiveItemMap();
    const entries: Array<{ id: number; quantity: number }> = [];
    const unavailableNames: string[] = [];

    for (const slot of SLOT_ORDER) {
      const sel = this.outfit[slot];
      if (!sel) continue;
      const item = itemMap.get(sel.productId);
      if (!item) continue;
      const match = findVariant(item, sel.size, sel.color);
      if (match) {
        entries.push({ id: match.id, quantity: 1 });
      } else {
        const locName = getLocalizedProduct(item).name;
        const locColor = getLocalizedColorName(sel.color);
        const locSize = getLocalizedSizeLabel(sel.size);
        unavailableNames.push(`${locName} (${locSize} · ${locColor})`);
      }
    }

    if (unavailableNames.length > 0) {
      this.callbacks.onToast(
        czMsg(
          `Sold out variant selected: ${unavailableNames[0]}. Pick an in-stock size or color.`,
          `تم اختيار خيار نافد: ${unavailableNames[0]}. اختر مقاساً أو لوناً متوفراً.`,
          `جۆرێکی نەماو هەڵبژێردراوە: ${unavailableNames[0]}. قەبارە یان ڕەنگێکی بەردەست هەڵبژێرە.`
        )
      );
      return;
    }

    if (!entries.length) {
      this.callbacks.onToast(
        czMsg(
          'Select at least one garment before adding to bag.',
          'اختر قطعة واحدة على الأقل قبل الإضافة للحقيبة.',
          'پێش زیادکردن بۆ جانتا بەلایەنی کەم پارچەیەک هەڵبژێرە.'
        )
      );
      return;
    }

    try {
      this.callbacks.onAddToBag(entries);
      this.close();
      this.callbacks.onOpenBag();
    } catch {
      this.callbacks.onToast(
        czMsg(
          'Please verify available sizes and colors for your outfit.',
          'يرجى التحقق من المقاسات والألوان المتاحة لإطلالتك.',
          'تکایە دڵنیابە لە قەبارە و ڕەنگە بەردەستەکانی ستایلەکەت.'
        )
      );
    }
  }

  private renderAll() {
    this.renderChrome();
    this.renderModelHeader();
    this.renderStage();
    this.updateFrameButtons();
    this.renderTabs();
    this.renderInspector();
    this.renderList();
    this.renderFooter();
  }

  private renderChrome() {
    const locStore = getLocalizedStoreInfo(getLiveStoreInfo());
    if (this.kickerEl) {
      this.kickerEl.textContent = czMsg(
        `${locStore.name} Outfit Studio`,
        `استوديو ${locStore.name} لتخصيص الإطلالة`,
        `ستۆدیۆی ڕێکخستنی ${locStore.name}`
      );
    }
    if (this.resetBtn) {
      this.resetBtn.textContent = czMsg('Reset Look', 'إعادة الضبط', 'سەرلەنوێ دانان');
    }
    if (this.closeBtn) {
      this.closeBtn.setAttribute('aria-label', czMsg('Close outfit customizer', 'إغلاق استوديو التخصيص', 'داخستنی ستۆدیۆی دەستکاریکردن'));
    }
    if (this.dialog) {
      const fFull = this.dialog.querySelector('[data-cz-frame="full"]');
      const fUpper = this.dialog.querySelector('[data-cz-frame="upper"]');
      const fLower = this.dialog.querySelector('[data-cz-frame="lower"]');
      if (fFull) fFull.textContent = czMsg('Full Look', 'كامل الإطلالة', 'تەواوی ستایل');
      if (fUpper) fUpper.textContent = czMsg('Upper Body', 'الجزء العلوي', 'بەشی سەرەوە');
      if (fLower) fLower.textContent = czMsg('Trousers & Shoes', 'البنطال والحذاء', 'پانتۆڵ و پێڵاو');
    }
  }

  private renderModelHeader() {
    const profiles = getModelProfiles();
    const profile = profiles[this.modelIndex] || profiles[0];
    if (!profile) return;

    if (this.modelThumbEl) {
      this.modelThumbEl.src = profile.portraitUrl;
      this.modelThumbEl.alt = profile.name;
    }
    if (this.modelTitleEl) {
      this.modelTitleEl.textContent = czMsg(
        `Model ${profile.code} · ${profile.name}`,
        `العارض ${profile.code} · ${profile.name}`,
        `مۆدێلی ${profile.code} · ${profile.name}`
      );
    }
    if (this.modelMetaEl) {
      this.modelMetaEl.textContent = czMsg(
        `${profile.subtitle} · Studio Photography`,
        `${profile.subtitle} · تصوير استوديو`,
        `${profile.subtitle} · وێنەی ستۆدیۆ`
      );
    }

    if (this.modelSwitchEl) {
      this.modelSwitchEl.innerHTML = profiles
        .map(
          (m) => `
          <button
            type="button"
            class="cz-model-btn${m.index === this.modelIndex ? ' is-on' : ''}"
            data-cz-model="${m.index}"
            aria-pressed="${m.index === this.modelIndex ? 'true' : 'false'}"
            title="${escapeHtml(czMsg(`Switch to Model ${m.code}: ${m.name}`, `التبديل إلى العارض ${m.code}: ${m.name}`, `گۆڕین بۆ مۆدێل ${m.code}: ${m.name}`))}"
          >${escapeHtml(m.code)}</button>
        `
        )
        .join('');
    }
  }

  private renderStage() {
    const resolved = resolveStageVisual(this.modelIndex, this.outfit);
    const isClothingOnly = resolved.displayMode === 'garment_flat';

    this.stageWrapEl?.classList.toggle('is-clothing-only', isClothingOnly);

    if (this.photoEl) {
      this.photoEl.classList.toggle('is-clothing-only', isClothingOnly);
      if (this.photoEl.getAttribute('src') !== resolved.primaryPhotoUrl) {
        this.photoEl.src = resolved.primaryPhotoUrl;
      }
      this.photoEl.alt = resolved.primaryAlt;
    }

    if (this.stageCaptionEl) {
      this.stageCaptionEl.textContent = resolved.activeLabel;
    }

    if (this.pendingTrayEl) {
      if (!resolved.pendingPieces.length) {
        this.pendingTrayEl.hidden = true;
        this.pendingTrayEl.innerHTML = '';
      } else {
        this.pendingTrayEl.hidden = false;
        const first = resolved.pendingPieces[0];
        const extraCount = resolved.pendingPieces.length - 1;
        const refLabel = czMsg('Selected Product Reference', 'مرجع القطعة المختارة', 'سەرچاوەی پارچەی هەڵبژێردراو');
        const moreLabel = czMsg(`+${extraCount} more`, `+${extraCount} أخرى`, `+${extraCount} زیاتر`);
        const sizeLabel = czMsg(`Size ${first.size}`, `مقاس ${first.size}`, `قەبارە ${first.size}`);
        this.pendingTrayEl.innerHTML = `
          <div class="cz-pending-card">
            <img src="${escapeHtml(first.imageUrl)}" alt="${escapeHtml(first.name)}" referrerpolicy="no-referrer">
            <div class="cz-pending-copy">
              <div class="cz-pending-top">
                <span>${escapeHtml(refLabel)}</span>
                ${
                  extraCount > 0
                    ? `<span>${escapeHtml(moreLabel)}</span>`
                    : ''
                }
              </div>
              <strong>${escapeHtml(first.name)}</strong>
              <span class="cz-pending-variant">
                <span class="cz-inline-dot" style="background-color:${escapeHtml(first.colorHex)}"></span>
                ${escapeHtml(first.color)} · ${escapeHtml(sizeLabel)}
              </span>
              <p>${escapeHtml(first.reason)}</p>
            </div>
          </div>
        `;
      }
    }
  }

  private updateFrameButtons() {
    if (this.stageWrapEl) {
      this.stageWrapEl.dataset.frame = this.frameMode;
    }
    if (!this.dialog) return;
    this.dialog.querySelectorAll('[data-cz-frame]').forEach((btn) => {
      const mode = btn.getAttribute('data-cz-frame');
      const isOn = mode === this.frameMode;
      btn.classList.toggle('is-on', isOn);
      btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
    });
  }

  private renderTabs() {
    if (!this.tabsEl) return;
    const tabs: Array<{ id: StudioTab; label: string }> = [
      { id: 'look', label: czMsg('Active Look', 'الإطلالة الحالية', 'ستایلی ئێستا') },
      { id: 'jackets', label: czMsg('Jackets', 'الجاكيتات', 'چاکەت') },
      { id: 'tops', label: czMsg('Tops', 'القطع العلوية', 'بلوز و کراس') },
      { id: 'pants', label: czMsg('Pants', 'البناطيل', 'پانتۆڵ') },
      { id: 'shoes', label: czMsg('Shoes', 'الأحذية', 'پێڵاو') },
      { id: 'accessories', label: czMsg('Accessories', 'الإكسسوارات', 'ئیکسسوارات') }
    ];
    this.tabsEl.innerHTML = tabs
      .map(
        (t) => `
        <button
          type="button"
          role="tab"
          class="cz-tab${t.id === this.activeTab ? ' is-on' : ''}"
          data-cz-tab="${t.id}"
          aria-selected="${t.id === this.activeTab ? 'true' : 'false'}"
        >${escapeHtml(t.label)}</button>
      `
      )
      .join('');
  }

  private renderInspector() {
    if (!this.inspectorEl) return;
    const sel = this.outfit[this.focusedSlot];
    if (!sel) {
      this.inspectorEl.innerHTML = `
        <div class="cz-insp-empty">
          <p>${escapeHtml(czMsg('Choose a garment below to customize product, color, and size.', 'اختر قطعة أدناه لتخصيص المنتج واللون والمقاس.', 'پارچەیەکی خوارەوە هەڵبژێرە بۆ گۆڕینی بەرهەم، ڕەنگ و قەبارە.'))}</p>
        </div>
      `;
      return;
    }

    const item = getLiveItemMap().get(sel.productId);
    if (!item) return;

    const locProd = getLocalizedProduct(item);
    const locSelColor = getLocalizedColorName(sel.color);
    const locSelSize = getLocalizedSizeLabel(sel.size);
    const slotLabel = getWearableSlotLabel(this.focusedSlot);
    const canRemove = REMOVABLE_SLOTS.has(this.focusedSlot);
    const flatImg = getGarmentFlatImage(item.id, item.image);
    const activeMatch = findVariant(item, sel.size, sel.color);
    const stockNote = activeMatch
      ? activeMatch.stockQty <= 3
        ? czMsg(`Only ${activeMatch.stockQty} left`, `متبقي ${activeMatch.stockQty} فقط`, `تەنها ${activeMatch.stockQty} ماوە`)
        : czMsg('In Stock', 'متوفر', 'بەردەستە')
      : czMsg('Sold Out', 'نفد', 'نەماوە');

    const colorsHtml = item.colors
      .map((c) => {
        const hasAnyForColor = item.variants.some(
          (v) => isVariantInStock(v) && v.o[1] === c.name
        );
        const cLabel = getLocalizedColorName(c.name);
        const soldOutSuffix = czMsg(' (Sold Out)', ' (نفد)', ' (نەماوە)');
        return `
        <button
          type="button"
          class="cz-swatch${c.name === sel.color ? ' is-on' : ''}${!hasAnyForColor ? ' is-soldout' : ''}"
          data-cz-slot="${this.focusedSlot}"
          data-cz-color="${escapeHtml(c.name)}"
          aria-pressed="${c.name === sel.color ? 'true' : 'false'}"
          title="${escapeHtml(cLabel)}${!hasAnyForColor ? escapeHtml(soldOutSuffix) : ''}"
        >
          <span class="cz-swatch-dot" style="background-color:${escapeHtml(c.hex)}"></span>
          <span class="cz-swatch-name">${escapeHtml(cLabel)}</span>
        </button>
      `;
      })
      .join('');

    const sizesHtml = item.sizes
      .map((sz) => {
        const avail = Boolean(findVariant(item, sz, sel.color));
        const szLabel = getLocalizedSizeLabel(sz);
        return `
        <button
          type="button"
          class="cz-size-btn${sz === sel.size ? ' is-on' : ''}${!avail ? ' is-soldout' : ''}"
          data-cz-slot="${this.focusedSlot}"
          data-cz-size="${escapeHtml(sz)}"
          aria-pressed="${sz === sel.size ? 'true' : 'false'}"
          title="${!avail ? escapeHtml(czMsg(`Sold out in ${locSelColor}`, `نفد في لون ${locSelColor}`, `لە ڕەنگی ${locSelColor} نەماوە`)) : escapeHtml(szLabel)}"
        >${escapeHtml(szLabel)}</button>
      `;
      })
      .join('');

    this.inspectorEl.innerHTML = `
      <div class="cz-insp-card">
        <div class="cz-insp-top">
          <img class="cz-insp-img" src="${escapeHtml(flatImg)}" alt="${escapeHtml(locProd.name)}" referrerpolicy="no-referrer">
          <div class="cz-insp-info">
            <div class="cz-insp-slot-row">
              <span>${escapeHtml(slotLabel)} · <span class="ltr-num">${escapeHtml(item.sku)}</span></span>
            </div>
            <h3 class="cz-insp-title">${escapeHtml(locProd.name)}</h3>
            <p class="cz-insp-price"><span class="ltr-num">${formatMoney(item.price)}</span> <span class="cz-stock-tag${!activeMatch ? ' is-out' : ''}">· ${escapeHtml(stockNote)}</span></p>
          </div>
        </div>

        <div class="cz-insp-group">
          <div class="cz-insp-label-row">
            <span>${escapeHtml(czMsg('Color', 'اللون', 'ڕەنگ'))}</span>
            <strong>${escapeHtml(locSelColor)}</strong>
          </div>
          <div class="cz-swatches">${colorsHtml}</div>
        </div>

        <div class="cz-insp-group">
          <div class="cz-insp-label-row">
            <span>${escapeHtml(czMsg('Size', 'المقاس', 'قەبارە'))}</span>
            <strong>${escapeHtml(locSelSize)}</strong>
          </div>
          <div class="cz-sizes">${sizesHtml}</div>
        </div>

        <div class="cz-insp-actions">
          <button
            type="button"
            class="cz-btn-outline"
            data-cz-browse-slot="${this.focusedSlot}"
          >${escapeHtml(czMsg(`Change ${slotLabel}`, `تغيير ${slotLabel}`, `گۆڕینی ${slotLabel}`))}</button>
          ${
            canRemove
              ? `<button type="button" class="cz-btn-ghost" data-cz-remove-slot="${this.focusedSlot}">${escapeHtml(czMsg('Remove', 'إزالة', 'لابردن'))}</button>`
              : ''
          }
        </div>
      </div>
    `;
  }

  private renderList() {
    if (!this.listEl) return;
    const itemMap = getLiveItemMap();

    if (this.activeTab === 'look') {
      const coreSlots: CustomizerSlot[] = ['jacket', 'top', 'pants', 'shoes'];
      const activeAccSlots = (
        ['eyewear', 'watch', 'belt', 'bag', 'necklace', 'headwear', 'scarf'] as CustomizerSlot[]
      ).filter((s) => Boolean(this.outfit[s]));

      const quickJacket = !this.outfit.jacket ? getQuickTryJacketForModel(this.modelIndex) : null;

      const renderSlotRow = (slot: CustomizerSlot) => {
        const sel: WornItemSelection | undefined = this.outfit[slot];
        const label = getWearableSlotLabel(slot);

        if (!sel) {
          if (slot === 'jacket' && quickJacket) {
            const qItem = itemMap.get(quickJacket.productId);
            const qImg = quickJacket.garmentImageUrl || qItem?.image || '';
            if (qItem && findFirstAvailableVariant(qItem)) {
              const qName = getLocalizedProduct(qItem).name;
              const qCol = getLocalizedColorName(quickJacket.colorName);
              return `
                <div class="cz-look-row cz-look-try-row">
                  <div class="cz-look-try-left">
                    <img class="cz-look-thumb" src="${escapeHtml(qImg)}" alt="${escapeHtml(qName)}" referrerpolicy="no-referrer">
                    <div class="cz-look-meta">
                      <span class="cz-look-slot">${escapeHtml(czMsg('Outerwear · On-Model Photo Ready', 'جاكيت · صورة على العارض جاهزة', 'چاکەت · وێنەی سەر مۆدێل ئامادەیە'))}</span>
                      <span class="cz-look-name">${escapeHtml(qName)}</span>
                      <span class="cz-look-variant">${escapeHtml(qCol)} · <span class="ltr-num">${formatMoney(qItem.price)}</span></span>
                    </div>
                  </div>
                  <div class="cz-look-try-actions">
                    <button
                      type="button"
                      class="cz-btn-solid-sm"
                      data-cz-quick-try="${escapeHtml(quickJacket.productId)}"
                      data-cz-quick-color="${escapeHtml(quickJacket.colorName)}"
                    >${escapeHtml(czMsg('Wear Jacket', 'جرّب الجاكيت', 'چاکەت لەبەربکە'))}</button>
                    <button type="button" class="cz-btn-outline" data-cz-browse-slot="jacket">${escapeHtml(czMsg('All', 'الكل', 'هەمووی'))}</button>
                  </div>
                </div>
              `;
            }
          }

          return `
            <div class="cz-look-row is-empty">
              <div class="cz-look-empty-copy">
                <span class="cz-look-slot">${escapeHtml(label)}</span>
                <span class="cz-look-none">${escapeHtml(czMsg('None selected', 'غير محدد', 'هەڵنەبژێردراوە'))}</span>
              </div>
              <button type="button" class="cz-btn-outline" data-cz-browse-slot="${slot}">${escapeHtml(czMsg('Add', 'إضافة', 'زیادکردن'))}</button>
            </div>
          `;
        }

        const item = itemMap.get(sel.productId);
        if (!item) return '';
        const locName = getLocalizedProduct(item).name;
        const locColor = getLocalizedColorName(sel.color);
        const locSize = getLocalizedSizeLabel(sel.size);
        const isFocused = this.focusedSlot === slot;
        const flatImg = getGarmentFlatImage(item.id, item.image);
        const activeHex =
          item.colors.find((c) => c.name === sel.color)?.hex || item.colors[0]?.hex || '#333';
        const avail = Boolean(findVariant(item, sel.size, sel.color));
        const soldTag = czMsg(' · Sold Out Variant', ' · خيار غير متوفر', ' · جۆر نەماوە');
        const sizePrefix = czMsg(`Size ${locSize}`, `مقاس ${locSize}`, `قەبارە ${locSize}`);

        return `
          <div class="cz-look-row${isFocused ? ' is-focused' : ''}">
            <button type="button" class="cz-look-hit" data-cz-focus-slot="${slot}">
              <img class="cz-look-thumb" src="${escapeHtml(flatImg)}" alt="${escapeHtml(locName)}" referrerpolicy="no-referrer">
              <span class="cz-look-meta">
                <span class="cz-look-slot">${escapeHtml(label)}${!avail ? escapeHtml(soldTag) : ''}</span>
                <span class="cz-look-name">${escapeHtml(locName)}</span>
                <span class="cz-look-variant">
                  <span class="cz-inline-dot" style="background-color:${escapeHtml(activeHex)}"></span>
                  ${escapeHtml(locColor)} · ${escapeHtml(sizePrefix)}
                </span>
              </span>
              <span class="cz-look-price ltr-num">${formatMoney(item.price)}</span>
            </button>
          </div>
        `;
      };

      const rows = [...coreSlots.map(renderSlotRow), ...activeAccSlots.map(renderSlotRow)].join('');

      this.listEl.innerHTML = `
        <div class="cz-look-list">
          ${rows}
          <div class="cz-look-add-acc">
            <span>${escapeHtml(czMsg('Style sunglasses, watches, belts, bags, headwear, or scarves', 'أضف النظارات الشمسية، الساعات، الأحزمة، الحقائب، القبعات أو الأوشحة', 'چاویلکە، کاتژمێر، قایش، جانتا، کڵاو یان ملپێچ زیاد بکە'))}</span>
            <button type="button" class="cz-btn-outline" data-cz-tab="accessories">${escapeHtml(czMsg('Browse', 'تصفح', 'گەڕان'))}</button>
          </div>
        </div>
      `;
      return;
    }

    const items = getItemsForTab(this.activeTab);
    const wearableItems = items.filter((it) => Boolean(getSlotForProduct(it.id)));
    const nonWearableItems = items.filter((it) => !getSlotForProduct(it.id));

    const cardsHtml = wearableItems
      .map((item) => {
        const slot = getSlotForProduct(item.id)!;
        const loc = getLocalizedProduct(item);
        const wornInSlot = this.outfit[slot];
        const isWorn = Boolean(wornInSlot && wornInSlot.productId === item.id);
        const hasModelPhoto = hasAnyOnModelPhotoForModel(this.modelIndex, item.id);
        const flatImg = getGarmentFlatImage(item.id, item.image);
        const inStock = Boolean(findFirstAvailableVariant(item));

        const swatches = item.colors
          .map(
            (c) =>
              `<span class="cz-mini-dot" style="background-color:${escapeHtml(c.hex)}" title="${escapeHtml(getLocalizedColorName(c.name))}"></span>`
          )
          .join('');

        const subTag = !inStock
          ? czMsg('Sold Out', 'نفد', 'نەماوە')
          : isWorn
          ? czMsg('Selected on Look', 'مختار بالإطلالة', 'هەڵبژێردراوە')
          : hasModelPhoto
          ? czMsg('On-Model Photo', 'صورة على العارض', 'وێنەی سەر مۆدێل')
          : loc.subCategory;

        return `
          <div class="cz-prod-card${isWorn ? ' is-worn' : ''}${!inStock ? ' is-soldout' : ''}">
            <button type="button" class="cz-prod-select" data-cz-equip="${escapeHtml(item.id)}"${!inStock ? ' disabled' : ''}>
              <div class="cz-prod-img-wrap">
                <img src="${escapeHtml(flatImg)}" alt="${escapeHtml(loc.name)}" loading="lazy" referrerpolicy="no-referrer">
              </div>
              <div class="cz-prod-body">
                <span class="cz-prod-sub">${escapeHtml(subTag)}</span>
                <span class="cz-prod-name">${escapeHtml(loc.name)}</span>
                <div class="cz-prod-bottom">
                  <span class="cz-prod-price ltr-num">${formatMoney(item.price)}</span>
                  <span class="cz-mini-dots">${swatches}</span>
                </div>
              </div>
            </button>
          </div>
        `;
      })
      .join('');

    let nonWearableHtml = '';
    if (nonWearableItems.length) {
      nonWearableHtml = `
        <div class="cz-non3d-block">
          <div class="cz-non3d-head">
            <h4>${escapeHtml(czMsg('Catalog Pieces Without On-Model Layer', 'قطع بدون صورة ارتداء على العارض', 'پارچەکانی کەتەلۆگ بەبێ وێنەی سەر مۆدێل'))}</h4>
            <p>${escapeHtml(czMsg('Pocket accessories and socks cannot be worn visibly on-model and can be added individually.', 'إكسسوارات الجيب والجوارب لا تظهر على العارض ويمكن إضافتها بشكل فردي.', 'ئیکسسواراتی گیرفان و گۆرەوی لەسەر مۆدێل دەرناکەون و دەتوانرێت بە جیا زیاد بکرێن.'))}</p>
          </div>
          <div class="cz-non3d-grid">
            ${nonWearableItems
              .map((item) => {
                const loc = getLocalizedProduct(item);
                const reason =
                  getNonWearableReason(item.id) ||
                  czMsg('No exterior on-model photo available.', 'لا تتوفر صورة خارجية على العارض.', 'وێنەی دەرەکی سەر مۆدێل نییە.');
                const inStock = Boolean(findFirstAvailableVariant(item));
                return `
                  <div class="cz-non3d-card">
                    <img src="${escapeHtml(item.image)}" alt="${escapeHtml(loc.name)}" loading="lazy" referrerpolicy="no-referrer">
                    <div class="cz-non3d-info">
                      <span class="cz-non3d-type">${escapeHtml(czMsg('No On-Model Asset', 'صورة منتج فقط', 'بەبێ وێنەی سەر مۆدێل'))}</span>
                      <span class="cz-prod-name">${escapeHtml(loc.name)}</span>
                      <p class="cz-non3d-reason">${escapeHtml(reason)}</p>
                      <div class="cz-non3d-foot">
                        <span class="cz-prod-price ltr-num">${formatMoney(item.price)}</span>
                        <button type="button" class="cz-btn-outline" data-cz-single-add="${escapeHtml(item.id)}"${!inStock ? ' disabled' : ''}>${escapeHtml(inStock ? czMsg('Add to Bag', 'أضف للحقيبة', 'زیادکردن بۆ جانتا') : czMsg('Sold Out', 'نفد', 'نەماوە'))}</button>
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    }

    this.listEl.innerHTML = `<div class="cz-prod-grid">${cardsHtml}</div>${nonWearableHtml}`;
  }

  private renderFooter() {
    const itemMap = getLiveItemMap();
    let count = 0;
    let total = 0;
    let allAvailable = true;

    for (const slot of SLOT_ORDER) {
      const sel = this.outfit[slot];
      if (!sel) continue;
      const item = itemMap.get(sel.productId);
      if (!item) continue;
      count += 1;
      total += item.price;
      if (!findVariant(item, sel.size, sel.color)) {
        allAvailable = false;
      }
    }

    if (this.countEl) {
      this.countEl.textContent = czMsg(
        `${count} ${count === 1 ? 'piece' : 'pieces'} styled`,
        `تم تنسيق ${count} ${count === 1 ? 'قطعة' : 'قطع'}`,
        `${count} پارچە ڕێکخرا`
      );
    }
    if (this.totalEl) {
      this.totalEl.textContent = formatMoney(total);
    }
    if (this.addOutfitBtn) {
      this.addOutfitBtn.disabled = count === 0 || !allAvailable;
      this.addOutfitBtn.textContent =
        count > 0 && !allAvailable
          ? czMsg('Select In-Stock Variants to Add', 'اختر المقاسات المتوفرة للإضافة', 'قەبارە و ڕەنگی بەردەست هەڵبژێرە')
          : czMsg('Add Customized Outfit to Bag', 'أضف الإطلالة المخصّصة للحقيبة', 'ستایلە دەستکاریکراوەکە بخە ناو جانتا');
    }
  }
}
