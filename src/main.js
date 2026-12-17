import {
  fetchActiveStoreDirectory,
  getActiveShopSlug,
  getLiveCategories,
  getLiveItemMap,
  getLiveItems,
  getLiveLooks,
  getLiveStoreInfo,
  getStorefrontError,
  loadStorefront,
  resolveStoreSlugFromPath,
  subscribeTenantStore
} from './store/tenantStore.ts';
import { CustomizeModal } from './customizer/CustomizeModal.ts';
import { CinematicIntro } from './intro/CinematicIntro.ts';
import { OwnerPortal } from './portals/OwnerPortal.ts';
import { PlatformPortal } from './portals/PlatformPortal.ts';
import {
  formatPrice,
  getLang,
  getLocalizedCategoryLabel,
  getLocalizedColorName,
  getLocalizedGovernorate,
  getLocalizedLook,
  getLocalizedProduct,
  getLocalizedSizeLabel,
  getLocalizedStoreInfo,
  IRAQ_GOVERNORATES,
  subscribeLang,
  t,
  translateApiError
} from './i18n/index.ts';

const money = (n) => formatPrice(n, getLang(), getLiveStoreInfo().currency || 'IQD');
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getBagStorageKey() {
  return `haisen-styling-bag-v1:${getActiveShopSlug()}`;
}

function getActiveWhatsapp() {
  return getLiveStoreInfo().whatsappNumber || '9647732517586';
}

function isVariantStocked(v) {
  return Boolean(v && v.a && (typeof v.stockQty !== 'number' || v.stockQty > 0));
}

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `hsn_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

function normalizePhoneClient(raw) {
  const cleaned = String(raw || '').trim().replace(/[\s()-]+/g, '');
  return /^\+?\d{9,16}$/.test(cleaned) ? cleaned : '';
}

class StylingBag {
  constructor() {
    this.variantMap = new Map();
    this.validated = false;
    this.entries = [];
    this.toastTimer = 0;
    this.idempotencyKey = generateIdempotencyKey();
    this.isSubmitting = false;
    this.lastConfirmedOrder = null;

    this.dialog = document.getElementById('bag-dialog');
    this.activeViewEl = document.getElementById('bag-active-view');
    this.itemsEl = document.getElementById('bag-items');
    this.totalWrapEl = document.getElementById('bag-total-wrap');
    this.totalEl = document.getElementById('bag-total');
    this.summaryBarEl = document.getElementById('bag-summary-bar');
    this.summaryCountEl = document.getElementById('bag-summary-count');
    this.clearBtn = document.getElementById('clear-bag');
    this.checkoutWrapEl = document.getElementById('bag-checkout-wrap');
    this.checkoutForm = document.getElementById('checkout-form');
    this.nameInput = document.getElementById('co-name');
    this.phoneInput = document.getElementById('co-phone');
    this.govInput = document.getElementById('co-gov');
    this.cityInput = document.getElementById('co-city');
    this.addressInput = document.getElementById('co-address');
    this.notesInput = document.getElementById('co-notes');
    this.checkoutErrorEl = document.getElementById('checkout-error');
    this.placeOrderBtn = document.getElementById('place-order-btn');
    this.whatsappBtn = document.getElementById('whatsapp-order-btn');

    this.confEl = document.getElementById('order-confirmation');
    this.confOrderNumEl = document.getElementById('conf-order-number');
    this.confSubtitleEl = document.getElementById('conf-subtitle');
    this.confCustomerEl = document.getElementById('conf-customer');
    this.confItemsEl = document.getElementById('conf-items');
    this.confTotalEl = document.getElementById('conf-total');
    this.confContinueBtn = document.getElementById('conf-continue-btn');
    this.confWhatsappLink = document.getElementById('conf-whatsapp-link');

    this.statusEl = document.getElementById('bag-status');
    this.openBtn = document.getElementById('open-bag');
    this.closeBtn = document.getElementById('close-bag');
    this.onProductOpen = null;

    this.loadCatalog();
    this.entries = this.loadStorage();
    this.updateCounts();
    this.bindUI();
    subscribeTenantStore(() => {
      this.loadCatalog();
      this.entries = this.loadStorage();
      this.updateCounts();
      if (this.dialog && this.dialog.open) {
        this.render();
      }
    });
  }

  loadCatalog() {
    this.variantMap.clear();
    const liveItems = getLiveItems();
    for (const item of liveItems) {
      if (!item || typeof item.id !== 'string' || !Array.isArray(item.variants)) continue;
      for (const v of item.variants) {
        if (!v || !Number.isSafeInteger(v.id)) continue;
        this.variantMap.set(v.id, { item, variant: v });
      }
    }
    this.validated = true;
  }

  loadStorage() {
    try {
      const raw =
        localStorage.getItem(getBagStorageKey()) ||
        (getActiveShopSlug() === 'haisen' ? localStorage.getItem('haisen-styling-bag-v1') : null);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const out = [];
      for (const entry of parsed) {
        if (
          entry &&
          Number.isSafeInteger(entry.id) &&
          Number.isSafeInteger(entry.quantity) &&
          entry.quantity >= 1 &&
          entry.quantity <= 20
        ) {
          const match = this.variantMap.get(entry.id);
          if (match && isVariantStocked(match.variant)) {
            const maxCap = typeof match.variant.stockQty === 'number' ? Math.min(20, match.variant.stockQty) : 20;
            out.push({ id: entry.id, quantity: Math.min(entry.quantity, maxCap) });
            if (out.length >= 60) break;
          }
        }
      }
      return out;
    } catch {
      return [];
    }
  }

  saveStorage() {
    try {
      localStorage.setItem(getBagStorageKey(), JSON.stringify(this.entries));
    } catch {
      // ignore storage errors
    }
  }

  updateCounts() {
    const total = this.entries.reduce((sum, e) => sum + e.quantity, 0);
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = String(total);
    });
  }

  toast(msg) {
    if (!this.statusEl) return;
    clearTimeout(this.toastTimer);
    this.statusEl.textContent = msg;
    this.statusEl.classList.remove('is-on');
    void this.statusEl.offsetWidth;
    this.statusEl.classList.add('is-on');
    this.toastTimer = window.setTimeout(() => {
      this.statusEl.classList.remove('is-on');
    }, 2600);
  }

  showActiveView() {
    if (this.activeViewEl) this.activeViewEl.hidden = false;
    if (this.confEl) this.confEl.hidden = true;
    this.clearCheckoutError();
  }

  add(items) {
    if (!this.validated) throw new Error(t('bag.errEmpty'));
    if (!Array.isArray(items) || !items.length) return;

    for (const req of items) {
      const match = this.variantMap.get(Number(req.id));
      if (!match || !isVariantStocked(match.variant)) {
        throw new Error(t('cz.soldOutOutfitErr'));
      }
      const existing = this.entries.find((e) => e.id === Number(req.id));
      const nextQty = (existing ? existing.quantity : 0) + (Number(req.quantity) || 1);
      if (typeof match.variant.stockQty === 'number' && nextQty > match.variant.stockQty) {
        const locItem = getLocalizedProduct(match.item);
        throw new Error(`${locItem.name} — ${t('common.left', { qty: match.variant.stockQty })}`);
      }
    }

    for (const req of items) {
      const id = Number(req.id);
      const match = this.variantMap.get(id);
      const stockLimit = match && typeof match.variant.stockQty === 'number' ? match.variant.stockQty : 20;
      const qty = clamp(Number(req.quantity) || 1, 1, Math.min(20, stockLimit));
      const existing = this.entries.find((e) => e.id === id);
      if (existing) {
        existing.quantity = Math.min(20, stockLimit, existing.quantity + qty);
      } else if (this.entries.length < 60) {
        this.entries.push({ id, quantity: qty });
      }
    }

    this.idempotencyKey = generateIdempotencyKey();
    this.saveStorage();
    this.updateCounts();
    if (this.dialog && this.dialog.open) {
      this.showActiveView();
      this.render();
    }
    this.toast(
      items.length > 1
        ? t('runway.addedAll', { count: items.length })
        : t('pd.addedToBag')
    );
  }

  setQuantity(id, qty) {
    if (qty <= 0) {
      this.remove(id);
      return;
    }
    const target = this.entries.find((e) => e.id === id);
    if (!target) return;
    const match = this.variantMap.get(id);
    const maxCap = match && typeof match.variant.stockQty === 'number' ? Math.min(20, Math.max(1, match.variant.stockQty)) : 20;
    if (qty > maxCap) {
      this.toast(t('common.left', { qty: maxCap }));
    }
    target.quantity = clamp(qty, 1, maxCap);
    this.idempotencyKey = generateIdempotencyKey();
    this.saveStorage();
    this.updateCounts();
    this.render();
  }

  remove(id) {
    this.entries = this.entries.filter((e) => e.id !== id);
    this.idempotencyKey = generateIdempotencyKey();
    this.saveStorage();
    this.updateCounts();
    this.render();
  }

  clear() {
    this.entries = [];
    this.idempotencyKey = generateIdempotencyKey();
    this.saveStorage();
    this.updateCounts();
    this.render();
  }

  clearCheckoutError() {
    if (this.checkoutErrorEl) {
      this.checkoutErrorEl.hidden = true;
      this.checkoutErrorEl.textContent = '';
    }
    [
      this.nameInput,
      this.phoneInput,
      this.govInput,
      this.cityInput,
      this.addressInput
    ].forEach((el) => {
      if (el) el.classList.remove('is-invalid');
    });
  }

  showCheckoutError(message, invalidEl = null) {
    if (this.checkoutErrorEl) {
      this.checkoutErrorEl.textContent = message;
      this.checkoutErrorEl.hidden = false;
    }
    if (invalidEl) {
      invalidEl.classList.add('is-invalid');
      invalidEl.focus({ preventScroll: false });
    }
  }

  readCustomerDraft() {
    return {
      fullName: this.nameInput ? this.nameInput.value.trim() : '',
      phone: this.phoneInput ? this.phoneInput.value.trim() : '',
      governorate: this.govInput ? this.govInput.value.trim() : '',
      city: this.cityInput ? this.cityInput.value.trim() : '',
      address: this.addressInput ? this.addressInput.value.trim() : '',
      notes: this.notesInput ? this.notesInput.value.trim().slice(0, 300) : ''
    };
  }

  getValidatedCustomer() {
    this.clearCheckoutError();
    const draft = this.readCustomerDraft();
    if (draft.fullName.length < 2 || draft.fullName.length > 100) {
      this.showCheckoutError(t('bag.errFullName'), this.nameInput);
      return null;
    }
    const cleanPhone = normalizePhoneClient(draft.phone);
    if (!cleanPhone) {
      this.showCheckoutError(t('bag.errPhone'), this.phoneInput);
      return null;
    }
    if (!draft.governorate) {
      this.showCheckoutError(t('bag.errGov'), this.govInput);
      return null;
    }
    if (draft.city.length < 2 || draft.city.length > 80) {
      this.showCheckoutError(t('bag.errCity'), this.cityInput);
      return null;
    }
    if (draft.address.length < 5 || draft.address.length > 240) {
      this.showCheckoutError(t('bag.errAddress'), this.addressInput);
      return null;
    }
    return {
      fullName: draft.fullName,
      phone: cleanPhone,
      governorate: draft.governorate,
      city: draft.city,
      address: draft.address,
      notes: draft.notes
    };
  }

  buildWhatsAppUrl(customer, orderSnapshot = null) {
    const info = getLiveStoreInfo();
    const locStore = getLocalizedStoreInfo(info);
    const waNumber = getActiveWhatsapp();
    const itemsList = orderSnapshot ? orderSnapshot.items : this.getLineSnapshot();
    const liveMap = getLiveItemMap();
    let subtotal = 0;
    const lines = [];
    lines.push(t('bag.waHeader', { store: locStore.displayTitle }));
    if (orderSnapshot && orderSnapshot.orderNumber) {
      lines.push(`${t('conf.orderNo')}: ${orderSnapshot.orderNumber}`);
    }
    lines.push('');
    lines.push(t('bag.waCustomer', { name: customer.fullName || '-' }));
    lines.push(t('bag.waPhone', { phone: customer.phone || '-' }));
    lines.push(
      t('bag.waAddress', {
        city: customer.city || '-',
        gov: customer.governorate ? getLocalizedGovernorate(customer.governorate) : '-',
        address: customer.address || '-'
      })
    );
    if (customer.notes) {
      lines.push(t('bag.waNotes', { notes: customer.notes }));
    }
    lines.push('');
    itemsList.forEach((it, idx) => {
      const lineTotal = it.lineTotal ?? it.unitPrice * it.quantity;
      subtotal += lineTotal;
      const liveItem = liveMap.get(it.productId);
      const itemName = liveItem ? getLocalizedProduct(liveItem).name : it.name;
      const szLabel = getLocalizedSizeLabel(it.size || 'One Size');
      const colLabel = getLocalizedColorName(it.color || 'Standard');
      lines.push(
        `${idx + 1}. ${itemName} (${it.sku}) | ${szLabel} | ${colLabel} | ×${it.quantity} | ${money(lineTotal)}`
      );
    });
    const finalTotal = orderSnapshot ? orderSnapshot.totalAmount : subtotal;
    lines.push('');
    lines.push(t('bag.waTotal', { total: money(finalTotal) }));
    lines.push(locStore.deliveryNote);
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
  }

  getLineSnapshot() {
    const list = [];
    for (const entry of this.entries) {
      const match = this.variantMap.get(entry.id);
      if (!match) continue;
      const { item, variant } = match;
      list.push({
        productId: item.id,
        sku: item.sku,
        name: item.name,
        variantId: variant.id,
        size: variant.o[0] || '',
        color: variant.o[1] || '',
        quantity: entry.quantity,
        unitPrice: item.price,
        lineTotal: item.price * entry.quantity,
        image: item.image
      });
    }
    return list;
  }

  updateWhatsAppLink() {
    if (!this.whatsappBtn) return;
    if (!this.entries.length) {
      this.whatsappBtn.href = `https://wa.me/${getActiveWhatsapp()}`;
      return;
    }
    this.whatsappBtn.href = this.buildWhatsAppUrl(this.readCustomerDraft());
  }

  render() {
    if (!this.itemsEl || !this.totalEl) return;
    this.itemsEl.innerHTML = '';

    const totalItems = this.entries.reduce((sum, e) => sum + e.quantity, 0);
    const hasItems = this.entries.length > 0;

    if (this.summaryBarEl) this.summaryBarEl.hidden = !hasItems;
    if (this.totalWrapEl) this.totalWrapEl.hidden = !hasItems;
    if (this.checkoutWrapEl) this.checkoutWrapEl.hidden = !hasItems;

    if (this.summaryCountEl) {
      this.summaryCountEl.textContent = t('common.itemsCount', { count: totalItems });
    }

    if (!hasItems) {
      const p = document.createElement('p');
      p.className = 'bag-note';
      p.textContent = `${t('bag.empty')} ${t('bag.emptyHint')}`;
      this.itemsEl.appendChild(p);
      this.totalEl.textContent = '';
      this.updateWhatsAppLink();
      return;
    }

    let subtotal = 0;

    for (const entry of this.entries) {
      const match = this.variantMap.get(entry.id);
      if (!match) continue;
      const { item, variant } = match;
      const locItem = getLocalizedProduct(item);
      const lineTotal = item.price * entry.quantity;
      subtotal += lineTotal;

      const row = document.createElement('div');
      row.className = 'bag-row';

      const imgBtn = document.createElement('button');
      imgBtn.type = 'button';
      imgBtn.className = 'bag-thumb-btn';
      imgBtn.setAttribute('aria-label', locItem.name);
      imgBtn.addEventListener('click', () => {
        if (this.dialog && this.dialog.open) this.dialog.close();
        if (typeof this.onProductOpen === 'function') {
          this.onProductOpen(item.id, { size: variant.o[0], color: variant.o[1] });
        }
      });

      const img = document.createElement('img');
      img.src = item.image;
      img.alt = locItem.name;
      img.width = 72;
      img.height = 90;
      imgBtn.appendChild(img);
      row.appendChild(imgBtn);

      const info = document.createElement('div');
      info.className = 'bag-info';

      const h3 = document.createElement('h3');
      const titleBtn = document.createElement('button');
      titleBtn.type = 'button';
      titleBtn.className = 'bag-item-title';
      titleBtn.textContent = locItem.name;
      titleBtn.addEventListener('click', () => {
        if (this.dialog && this.dialog.open) this.dialog.close();
        if (typeof this.onProductOpen === 'function') {
          this.onProductOpen(item.id, { size: variant.o[0], color: variant.o[1] });
        }
      });
      h3.appendChild(titleBtn);
      info.appendChild(h3);

      const size = variant.o[0] || '';
      const colorName = variant.o[1] || '';
      const colorLoc = colorName ? getLocalizedColorName(colorName) : '';
      const sizeLoc = size ? getLocalizedSizeLabel(size) : '';

      const meta = document.createElement('p');
      meta.className = 'bag-meta';
      if (variant.hex) {
        const dot = document.createElement('span');
        dot.className = 'bag-color-dot';
        dot.style.backgroundColor = variant.hex;
        meta.appendChild(dot);
      }
      const metaTxt = document.createElement('span');
      metaTxt.textContent = `${colorLoc ? `${colorLoc} · ` : ''}${sizeLoc} · ${money(item.price)}`;
      meta.appendChild(metaTxt);
      info.appendChild(meta);

      const controls = document.createElement('div');
      controls.className = 'bag-row-actions';

      const stepper = document.createElement('div');
      stepper.className = 'bag-qty';
      stepper.setAttribute('role', 'group');
      stepper.setAttribute('aria-label', locItem.name);

      const minus = document.createElement('button');
      minus.type = 'button';
      minus.textContent = '−';
      minus.setAttribute('aria-label', `${t('bag.remove')} ${locItem.name}`);
      minus.addEventListener('click', () => this.setQuantity(entry.id, entry.quantity - 1));

      const qtyVal = document.createElement('span');
      qtyVal.textContent = String(entry.quantity);

      const plus = document.createElement('button');
      plus.type = 'button';
      plus.textContent = '+';
      plus.setAttribute('aria-label', `${t('common.add')} ${locItem.name}`);
      plus.addEventListener('click', () => this.setQuantity(entry.id, entry.quantity + 1));

      stepper.append(minus, qtyVal, plus);
      controls.appendChild(stepper);

      const lineEl = document.createElement('span');
      lineEl.className = 'bag-line-price ltr-num';
      lineEl.textContent = money(lineTotal);
      controls.appendChild(lineEl);

      info.appendChild(controls);
      row.appendChild(info);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'bag-remove';
      removeBtn.setAttribute('aria-label', `${t('bag.remove')} ${locItem.name}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => this.remove(entry.id));
      row.appendChild(removeBtn);

      this.itemsEl.appendChild(row);
    }

    const totalPrefix = t('bag.total', {
      count: totalItems,
      unit: totalItems === 1 ? t('bag.totalUnitSingle') : t('bag.totalUnitPlural')
    });
    this.totalEl.textContent = `${totalPrefix}: ${money(subtotal)}`;
    this.updateWhatsAppLink();
  }

  renderConfirmation(order) {
    if (!this.confEl || !order) return;
    this.lastConfirmedOrder = order;
    if (this.activeViewEl) this.activeViewEl.hidden = true;
    this.confEl.hidden = false;

    const info = getLiveStoreInfo();
    const locStore = getLocalizedStoreInfo(info);
    const liveMap = getLiveItemMap();

    if (this.confOrderNumEl) {
      this.confOrderNumEl.textContent = `${t('conf.orderNo')} #${order.orderNumber}`;
    }
    if (this.confSubtitleEl) {
      const statusSentence = order.emailDelivered
        ? t('conf.emailSent')
        : t('conf.recorded', { store: locStore.name });
      this.confSubtitleEl.textContent = `${order.baghdadTime} (${t('conf.baghdadTime')}) — ${statusSentence}`;
    }
    if (this.confCustomerEl) {
      this.confCustomerEl.innerHTML = '';
      const addLine = (label, val) => {
        if (!val) return;
        const p = document.createElement('p');
        const strong = document.createElement('strong');
        strong.textContent = `${label}: `;
        p.appendChild(strong);
        p.appendChild(document.createTextNode(val));
        this.confCustomerEl.appendChild(p);
      };
      addLine(t('conf.recipient'), order.customer.fullName);
      addLine(t('conf.phone'), order.customer.phone);
      addLine(
        t('conf.destination'),
        `${getLocalizedGovernorate(order.customer.governorate)}, ${order.customer.city}`
      );
      addLine(t('bag.address').replace(' *', ''), order.customer.address);
      if (order.customer.notes) addLine(t('bag.notes'), order.customer.notes);
    }
    if (this.confItemsEl) {
      this.confItemsEl.innerHTML = '';
      for (const it of order.items) {
        const row = document.createElement('div');
        row.className = 'bag-conf-item';
        const liveItem = liveMap.get(it.productId);
        const itemName = liveItem ? getLocalizedProduct(liveItem).name : it.name;

        const img = document.createElement('img');
        img.src = it.image;
        img.alt = itemName;
        img.width = 44;
        img.height = 55;
        row.appendChild(img);

        const infoEl = document.createElement('div');
        infoEl.className = 'bag-conf-item-info';
        const nameEl = document.createElement('strong');
        nameEl.textContent = itemName;
        const metaEl = document.createElement('span');
        const colText = it.color ? `${getLocalizedColorName(it.color)} · ` : '';
        metaEl.textContent = `${colText}${getLocalizedSizeLabel(it.size)} · ×${it.quantity}`;
        infoEl.append(nameEl, metaEl);
        row.appendChild(infoEl);

        const priceEl = document.createElement('span');
        priceEl.className = 'bag-conf-item-price ltr-num';
        priceEl.textContent = money(it.lineTotal);
        row.appendChild(priceEl);

        this.confItemsEl.appendChild(row);
      }
    }
    if (this.confTotalEl) {
      this.confTotalEl.textContent = `${t('conf.totalDue')}: ${money(order.totalAmount)} (${t('common.piecesCount', { count: order.totalQuantity })})`;
    }
    if (this.confWhatsappLink) {
      this.confWhatsappLink.href = this.buildWhatsAppUrl(order.customer, order);
    }
    if (this.dialog) {
      this.dialog.scrollTop = 0;
    }
  }

  async submitOrder(e) {
    e.preventDefault();
    if (this.isSubmitting || !this.entries.length) return;

    const customer = this.getValidatedCustomer();
    if (!customer) return;

    this.isSubmitting = true;
    if (this.placeOrderBtn) {
      this.placeOrderBtn.disabled = true;
      this.placeOrderBtn.textContent = t('bag.submittingOrder');
    }
    if (this.checkoutWrapEl) {
      this.checkoutWrapEl.classList.add('is-submitting');
    }

    try {
      const slug = getActiveShopSlug();
      const res = await fetch(`/api/stores/${encodeURIComponent(slug)}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: this.idempotencyKey,
          customer,
          items: this.entries
        })
      });
      const data = await res.json().catch(() => null);

      if (!data) {
        const lang = getLang();
        const fallbackMsg =
          lang === 'ar'
            ? 'الطلب المباشر عبر الموقع يتطلب اتصال الخادم حالياً. يمكنك إرسال طلبك فوراً عبر زر واتساب أدناه.'
            : lang === 'ku'
              ? 'ناردنی داواکاری ئۆنلاین لە ئێستادا پێویستی بە سێرڤەر هەیە. دەتوانیت داواکارییەکەت ڕاستەوخۆ لە ڕێگەی دوگمەی واتسئەپ لە خوارەوە بنێریت.'
              : 'Online checkout requires the live store server. Please tap "Order via WhatsApp" below to send your order directly.';
        this.showCheckoutError(fallbackMsg);
        return;
      }

      if (!res.ok || !data.ok || !data.order) {
        const msg = translateApiError(data.error, data.code);
        this.showCheckoutError(msg);
        return;
      }

      this.entries = [];
      this.idempotencyKey = generateIdempotencyKey();
      this.saveStorage();
      this.updateCounts();
      this.renderConfirmation(data.order);
      this.toast(`#${data.order.orderNumber} — ${t('conf.title')}`);
      void loadStorefront(slug);
    } catch {
      this.showCheckoutError(t('portal.requestFailed', { status: 'Network' }));
    } finally {
      this.isSubmitting = false;
      if (this.placeOrderBtn) {
        this.placeOrderBtn.disabled = false;
        this.placeOrderBtn.textContent = t('bag.submitOrder');
      }
      if (this.checkoutWrapEl) {
        this.checkoutWrapEl.classList.remove('is-submitting');
      }
    }
  }

  bindUI() {
    if (this.openBtn && this.dialog) {
      this.openBtn.addEventListener('click', () => {
        this.showActiveView();
        this.render();
        this.dialog.showModal();
      });
    }
    if (this.clearBtn) {
      this.clearBtn.addEventListener('click', () => {
        this.clear();
        this.toast(t('bag.empty'));
      });
    }
    document.addEventListener('click', (e) => {
      const trigger = e.target instanceof Element ? e.target.closest('[data-open-store]') : null;
      if (!trigger || !this.dialog) return;
      e.preventDefault();
      this.showActiveView();
      this.render();
      this.dialog.showModal();
    });
    if (this.closeBtn && this.dialog) {
      this.closeBtn.addEventListener('click', () => {
        this.dialog.close();
      });
    }
    if (this.confContinueBtn && this.dialog) {
      this.confContinueBtn.addEventListener('click', () => {
        this.showActiveView();
        this.render();
        this.dialog.close();
      });
    }
    if (this.dialog) {
      this.dialog.addEventListener('click', (e) => {
        if (e.target !== this.dialog) return;
        const r = this.dialog.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        ) {
          this.dialog.close();
        }
      });
    }
    if (this.checkoutForm) {
      this.checkoutForm.addEventListener('submit', (e) => this.submitOrder(e));
      this.checkoutForm.addEventListener('input', (e) => {
        if (e.target instanceof Element) e.target.classList.remove('is-invalid');
        if (this.checkoutErrorEl) this.checkoutErrorEl.hidden = true;
        this.updateWhatsAppLink();
      });
      this.checkoutForm.addEventListener('change', (e) => {
        if (e.target instanceof Element) e.target.classList.remove('is-invalid');
        if (this.checkoutErrorEl) this.checkoutErrorEl.hidden = true;
        this.updateWhatsAppLink();
      });
    }
    if (this.whatsappBtn) {
      this.whatsappBtn.addEventListener('click', (e) => {
        if (!this.entries.length) {
          e.preventDefault();
          return;
        }
        const customer = this.getValidatedCustomer();
        if (!customer) {
          e.preventDefault();
          return;
        }
        this.whatsappBtn.href = this.buildWhatsAppUrl(customer);
      });
    }
  }
}

const bag = new StylingBag();

const customizeModal = new CustomizeModal({
  onAddToBag: (items) => bag.add(items),
  onOpenBag: () => {
    if (bag.dialog) {
      bag.showActiveView();
      bag.render();
      bag.dialog.showModal();
    }
  },
  onToast: (msg) => bag.toast(msg),
  onStateChange: (isOpen) => {
    document.documentElement.classList.toggle('cz-modal-open', isOpen);
  }
});

class ProductModal {
  constructor() {
    this.dialog = document.getElementById('product-dialog');
    this.closeBtn = document.getElementById('pd-close');
    this.imgEl = document.getElementById('pd-img');
    this.thumbsEl = document.getElementById('pd-thumbs');
    this.metaEl = document.getElementById('pd-meta');
    this.titleEl = document.getElementById('pd-title');
    this.priceEl = document.getElementById('pd-price');
    this.descEl = document.getElementById('pd-desc');
    this.colorsEl = document.getElementById('pd-colors');
    this.colorNameEl = document.getElementById('pd-color-name');
    this.sizesEl = document.getElementById('pd-sizes');
    this.sizeNameEl = document.getElementById('pd-size-name');
    this.qtyMinusBtn = document.getElementById('pd-qty-minus');
    this.qtyPlusBtn = document.getElementById('pd-qty-plus');
    this.qtyValEl = document.getElementById('pd-qty-val');
    this.addBtn = document.getElementById('pd-add');

    this.currentItem = null;
    this.selectedColor = '';
    this.selectedSize = '';
    this.activeImageUrl = '';
    this.quantity = 1;

    this.bindEvents();
  }

  bindEvents() {
    if (!this.dialog) return;
    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', () => this.dialog.close());
    }
    this.dialog.addEventListener('click', (e) => {
      if (e.target !== this.dialog) return;
      const r = this.dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      ) {
        this.dialog.close();
      }
    });
    if (this.qtyMinusBtn) {
      this.qtyMinusBtn.addEventListener('click', () => {
        this.quantity = clamp(this.quantity - 1, 1, 20);
        if (this.qtyValEl) this.qtyValEl.textContent = String(this.quantity);
      });
    }
    if (this.qtyPlusBtn) {
      this.qtyPlusBtn.addEventListener('click', () => {
        this.quantity = clamp(this.quantity + 1, 1, 20);
        if (this.qtyValEl) this.qtyValEl.textContent = String(this.quantity);
      });
    }
    if (this.addBtn) {
      this.addBtn.addEventListener('click', () => {
        if (!this.currentItem) return;
        const match = this.currentItem.variants.find(
          (v) => isVariantStocked(v) && v.o[0] === this.selectedSize && v.o[1] === this.selectedColor
        );
        if (!match) return;
        try {
          bag.add([{ id: match.id, quantity: this.quantity }]);
          this.dialog.close();
        } catch (err) {
          bag.toast(err && err.message ? err.message : t('pd.unavailableVariant'));
        }
      });
    }
  }

  refreshIfOpen() {
    if (!this.dialog || !this.dialog.open || !this.currentItem) return;
    const latest = getLiveItemMap().get(this.currentItem.id) || this.currentItem;
    this.currentItem = latest;
    const loc = getLocalizedProduct(latest);
    if (this.imgEl) {
      this.imgEl.alt = loc.name;
    }
    if (this.metaEl) {
      this.metaEl.textContent = `${latest.sku} · ${loc.subCategory || t('pd.categoryFallback')}`;
    }
    if (this.titleEl) this.titleEl.textContent = loc.name;
    if (this.priceEl) this.priceEl.textContent = money(latest.price);
    if (this.descEl) this.descEl.textContent = loc.description;
    this.renderOptions();
  }

  open(productId, preset = {}) {
    const item = getLiveItemMap().get(productId);
    if (!item || !this.dialog) return;

    this.currentItem = item;
    const firstAvail = item.variants.find((v) => isVariantStocked(v));
    this.selectedColor =
      preset.color && item.colors.some((c) => c.name === preset.color)
        ? preset.color
        : firstAvail?.o[1] || item.colors[0]?.name || '';
    this.selectedSize =
      preset.size && item.sizes.includes(preset.size)
        ? preset.size
        : firstAvail?.o[0] || item.sizes[0] || '';
    this.quantity = 1;

    const loc = getLocalizedProduct(item);
    const gallery = Array.isArray(item.images) && item.images.length
      ? item.images
      : [{ url: item.image, colorName: '', variantId: null, alt: loc.name, isPrimary: true }];
    this.activeImageUrl = gallery[0]?.url || item.image;
    if (this.imgEl) {
      this.imgEl.src = this.activeImageUrl;
      this.imgEl.alt = loc.name;
    }
    this.renderThumbs();
    if (this.metaEl) {
      this.metaEl.textContent = `${item.sku} · ${loc.subCategory || t('pd.categoryFallback')}`;
    }
    if (this.titleEl) this.titleEl.textContent = loc.name;
    if (this.priceEl) this.priceEl.textContent = money(item.price);
    if (this.descEl) this.descEl.textContent = loc.description;
    if (this.qtyValEl) this.qtyValEl.textContent = '1';

    this.renderOptions();
    this.dialog.showModal();
  }

  renderThumbs() {
    if (!this.thumbsEl || !this.currentItem) return;
    const item = this.currentItem;
    const loc = getLocalizedProduct(item);
    const gallery = Array.isArray(item.images) && item.images.length
      ? item.images
      : [{ url: item.image, colorName: '', variantId: null, alt: loc.name, isPrimary: true }];
    if (gallery.length <= 1) {
      this.thumbsEl.hidden = true;
      this.thumbsEl.innerHTML = '';
      return;
    }
    this.thumbsEl.hidden = false;
    this.thumbsEl.innerHTML = '';
    gallery.forEach((im, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pd-thumb${im.url === this.activeImageUrl ? ' is-on' : ''}`;
      btn.setAttribute('aria-label', `${loc.name} ${idx + 1}`);
      const img = document.createElement('img');
      img.src = im.url;
      img.alt = im.alt || loc.name;
      img.loading = 'lazy';
      btn.appendChild(img);
      btn.addEventListener('click', () => {
        this.activeImageUrl = im.url;
        if (this.imgEl) this.imgEl.src = im.url;
        this.renderThumbs();
      });
      this.thumbsEl.appendChild(btn);
    });
  }

  renderOptions() {
    const item = this.currentItem;
    if (!item) return;

    if (this.colorNameEl) this.colorNameEl.textContent = getLocalizedColorName(this.selectedColor);
    if (this.sizeNameEl) this.sizeNameEl.textContent = getLocalizedSizeLabel(this.selectedSize);

    if (this.colorsEl) {
      this.colorsEl.innerHTML = '';
      for (const color of item.colors) {
        const locColor = getLocalizedColorName(color.name);
        const label = document.createElement('label');
        label.className = 'rw__swatch';

        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'pd-color';
        input.value = color.name;
        input.checked = color.name === this.selectedColor;
        input.addEventListener('change', () => {
          this.selectedColor = color.name;
          this.syncAvailability(true);
        });

        const chip = document.createElement('span');
        chip.className = 'rw__swatch-chip';
        chip.style.setProperty('--sw', color.hex);
        chip.setAttribute('title', locColor);

        const sr = document.createElement('span');
        sr.className = 'rw__swatch-label';
        sr.textContent = locColor;

        label.append(input, chip, sr);
        this.colorsEl.appendChild(label);
      }
    }

    if (this.sizesEl) {
      this.sizesEl.innerHTML = '';
      for (const size of item.sizes) {
        const locSize = getLocalizedSizeLabel(size);
        const label = document.createElement('label');
        label.className = 'rw__pill';

        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'pd-size';
        input.value = size;
        input.checked = size === this.selectedSize;
        input.addEventListener('change', () => {
          this.selectedSize = size;
          this.syncAvailability(true);
        });

        const span = document.createElement('span');
        span.className = 'rw__pill-label';
        span.textContent = locSize;

        label.append(input, span);
        this.sizesEl.appendChild(label);
      }
    }

    this.syncAvailability(false);
  }

  syncAvailability(switchVariantPhoto = false) {
    const item = this.currentItem;
    if (!item) return;
    if (this.colorNameEl) this.colorNameEl.textContent = getLocalizedColorName(this.selectedColor);
    if (this.sizeNameEl) this.sizeNameEl.textContent = getLocalizedSizeLabel(this.selectedSize);

    if (this.sizesEl) {
      this.sizesEl.querySelectorAll('.rw__pill').forEach((pill) => {
        const inp = pill.querySelector('input');
        if (!inp) return;
        const avail = item.variants.some(
          (v) => isVariantStocked(v) && v.o[0] === inp.value && v.o[1] === this.selectedColor
        );
        pill.classList.toggle('is-unavailable', !avail);
      });
    }

    if (this.colorsEl) {
      this.colorsEl.querySelectorAll('.rw__swatch').forEach((sw) => {
        const inp = sw.querySelector('input');
        if (!inp) return;
        const avail = item.variants.some(
          (v) => isVariantStocked(v) && v.o[1] === inp.value && v.o[0] === this.selectedSize
        );
        sw.classList.toggle('is-unavailable', !avail);
      });
    }

    const match = item.variants.find(
      (v) => isVariantStocked(v) && v.o[0] === this.selectedSize && v.o[1] === this.selectedColor
    );
    if (switchVariantPhoto && Array.isArray(item.images) && item.images.length) {
      const exactVar = item.variants.find(
        (v) => v.o[0] === this.selectedSize && v.o[1] === this.selectedColor
      );
      const varImg =
        (exactVar && item.images.find((im) => im.variantId === exactVar.id)) ||
        item.images.find(
          (im) => im.colorName && im.colorName.toLowerCase() === this.selectedColor.toLowerCase()
        );
      if (varImg?.url && varImg.url !== this.activeImageUrl) {
        this.activeImageUrl = varImg.url;
        if (this.imgEl) this.imgEl.src = varImg.url;
        this.renderThumbs();
      }
    }
    if (match && typeof match.stockQty === 'number' && this.quantity > match.stockQty) {
      this.quantity = Math.max(1, match.stockQty);
      if (this.qtyValEl) this.qtyValEl.textContent = String(this.quantity);
    }
    if (this.addBtn) {
      this.addBtn.disabled = !match;
      if (!match) {
        this.addBtn.textContent = t('common.soldOut');
      } else if (typeof match.stockQty === 'number' && match.stockQty <= 3) {
        this.addBtn.textContent = `${t('common.add')} (${t('common.left', { qty: match.stockQty })}) — ${money(item.price)}`;
      } else {
        this.addBtn.textContent = t('pd.addToBag', { price: money(item.price) });
      }
    }
  }
}

const productModal = new ProductModal();
bag.onProductOpen = (id, preset) => productModal.open(id, preset);

const SHEET_TOKENS = [
  '--rw-panel',
  '--rw-text',
  '--rw-muted',
  '--rw-line',
  '--rw-accent',
  '--rw-on-accent',
  '--rw-btn-bg',
  '--rw-btn-fg',
  '--rw-btn-radius',
  '--rw-pill-radius',
  '--rw-bar-r',
  '--rw-thumb-radius',
  '--rw-pt-size',
  '--rw-price',
  '--rw-opt',
  '--rw-ease',
  '--rw-ease-sheet',
  '--rw-ease-spring'
];

class RunwaySection extends HTMLElement {
  connectedCallback() {
    this.hydrateFromCatalog();

    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.stage = this.querySelector('[data-rw-stage]');
    this.actorsEl = this.querySelector('[data-rw-actors]');
    this.heroesEl = this.querySelector('[data-rw-heroes]');
    this.panelEl = this.querySelector('.rw__panel');
    this.liveEl = this.querySelector('[data-rw-live]');
    this.piecesEl = this.querySelector('[data-rw-pieces]');
    this.autoBtn = this.querySelector('[data-rw-auto]');
    this.cursorEl = this.querySelector('[data-rw-cursor]');
    this.lb = this.querySelector('[data-rw-lb]');
    this.lbStage = this.querySelector('[data-rw-lb-stage]');
    this.lbKicker = this.querySelector('[data-rw-lb-kicker]');
    this.lbName = this.querySelector('[data-rw-lb-name]');
    this.lbCard = this.querySelector('[data-rw-lb-card]');
    this.ticks = Array.from(this.querySelectorAll('[data-rw-tick]'));
    this.heroes = Array.from(this.querySelectorAll('[data-rw-hero]'));
    this.panels = Array.from(this.querySelectorAll('[data-rw-panel]'));

    this.n = this.heroes.length;
    this.K = 95;
    this.C = 2 * Math.sqrt(this.K);
    this.speed = Number(this.dataset.speed) || 5000;
    this.index = 0;
    this.target = 0;
    this.startOffset = this.reduced ? 0 : 1.15;
    this.cur = -this.startOffset;
    this.vel = 0;
    this.playing = false;
    this.engaged = false;
    this.panelHover = false;
    this.zoomed = false;
    this.visible = true;
    this.dragging = false;
    this.suppressClickUntil = 0;
    this.wheelAcc = 0;
    this.wheelLockUntil = 0;
    this.autoTimer = 0;
    this.rafId = 0;
    this.cursorRaf = 0;
    this.lastTime = 0;
    this.lbClearTimer = 0;
    this.resizeTimer = 0;
    this.openSheet = null;
    this.sheetHost = null;

    this.latchedWidth = window.innerWidth;
    this.latchedVh = window.innerHeight;
    this.W = 0;
    this.H = 0;
    this.isMobile = window.innerWidth <= 749;
    this.mode = this.isMobile ? (this.dataset.mstyle || 'ring') : (this.dataset.style || 'ring');
    this.fs = 1.08;
    this.unit = 300;
    this.hx = 0;
    this.hy = 34;

    this.introDeferred =
      !this.reduced &&
      (document.documentElement.classList.contains('intro-pending') ||
        document.documentElement.classList.contains('intro-active'));
    this.introFailsafeTimer = 0;

    this.setupClones();
    this.setupBodies();
    this.decodeImages();
    this.probeModelBounds();
    this.initPickers();
    this.initCursor();
    this.bindEvents();
    this.measure();
    this.setIndex(0, { silent: true });
    this.setStill(false);
    this.renderAll();
    this.initReveal();

    if (!this.introDeferred) {
      this.kick();
      if (this.dataset.autoplay === 'true' && !this.reduced) {
        this.play(true);
      }
    }

    this.lastLooksSig = `${getLang()}::` + getLiveLooks()
      .map((l) => `${l.index}:${l.model640}:${l.name}`)
      .join('|');
    this.unsubStore = subscribeTenantStore(() => this.syncFromLiveStore(false));
    this.unsubLang = subscribeLang(() => this.syncFromLiveStore(true));
  }

  syncFromLiveStore(preserveActive = false) {
    const liveLooks = getLiveLooks();
    const nextSig = `${getLang()}::` + liveLooks
      .map((l) => `${l.index}:${l.model640}:${l.name}`)
      .join('|');
    const keepIdx = preserveActive ? this.index : 0;

    if (nextSig !== this.lastLooksSig && this.actorsEl && this.heroesEl) {
      this.lastLooksSig = nextSig;
      if (liveLooks.length === 0) {
        this.actorsEl.innerHTML = '';
        this.heroesEl.innerHTML = '';
        const ticksWrap = this.querySelector('.rw__ticks');
        if (ticksWrap) ticksWrap.innerHTML = '';
        const mount = this.querySelector('[data-rw-panels-mount]');
        if (mount) {
          mount.innerHTML = `<div class="rw__look-panel is-in"><p class="bag-note">${escapeHtml(t('runway.noPublishedDesc'))}</p></div>`;
        }
        return;
      }

      const activeIdx = Math.min(keepIdx, Math.max(0, liveLooks.length - 1));

      this.actorsEl.innerHTML = liveLooks
        .map((lk, idx) => {
          const locLk = getLocalizedLook(lk);
          const lbl = `${t('runway.counter', { n: idx + 1, total: liveLooks.length })}: ${locLk.name}`;
          return `
          <div class="rw__model" data-rw-model data-index="${idx}" aria-hidden="true">
            <span class="rw__shadow" aria-hidden="true"></span>
            <div class="rw__figure" style="--rw-ar:0.5625">
              <div class="rw__art">
                <img src="${escapeHtml(lk.model640)}" srcset="${escapeHtml(lk.model640)} 640w, ${escapeHtml(lk.model1080 || lk.model640)} 1080w" sizes="(min-width: 1800px) 540px, (min-width: 750px) 420px, 280px" loading="eager" decoding="async" width="1100" height="1956" draggable="false" data-model-image alt="${escapeHtml(locLk.name)}">
                <button type="button" class="rw__hit" data-rw-go="${idx}" aria-label="${escapeHtml(lbl)}" tabindex="-1"></button>
              </div>
            </div>
          </div>
        `;
        })
        .join('');

      this.heroesEl.innerHTML = liveLooks
        .map((lk, idx) => {
          const locLk = getLocalizedLook(lk);
          const lbl = `${t('runway.counter', { n: idx + 1, total: liveLooks.length })}: ${locLk.name}`;
          const viewLbl = t('runway.viewLabel', { name: locLk.name });
          return `
          <div class="rw__hero${idx === activeIdx ? ' is-on' : ''}" data-rw-hero data-index="${idx}" data-name="${escapeHtml(locLk.name)}" data-label="${escapeHtml(lbl)}" data-probe="${escapeHtml(lk.model640)}"${idx === activeIdx ? '' : ' aria-hidden="true"'}>
            <div class="rw__morph">
              <span class="rw__shadow" aria-hidden="true"></span>
              <div class="rw__figure" style="--rw-ar:0.5625">
                <div class="rw__art">
                  <img src="${escapeHtml(lk.model640)}" srcset="${escapeHtml(lk.model640)} 640w, ${escapeHtml(lk.model1080 || lk.model640)} 1080w" sizes="(min-width: 1800px) 540px, (min-width: 750px) 420px, 280px" loading="eager" decoding="async" width="1100" height="1956" draggable="false" data-model-image alt="${escapeHtml(locLk.name)}">
                  <button type="button" class="rw__zoom" data-rw-zoom aria-label="${escapeHtml(viewLbl)}" tabindex="${idx === activeIdx ? 0 : -1}"></button>
                  <div class="rw__pins" data-rw-pins="${idx}"></div>
                </div>
              </div>
            </div>
          </div>
        `;
        })
        .join('');

      const ticksWrap = this.querySelector('.rw__ticks');
      if (ticksWrap) {
        ticksWrap.innerHTML = liveLooks
          .map((lk, idx) => {
            const locLk = getLocalizedLook(lk);
            const lbl = `${t('runway.counter', { n: idx + 1, total: liveLooks.length })}: ${locLk.name}`;
            return `
            <button type="button" class="rw__tick" data-rw-tick="${idx}" aria-current="${idx === activeIdx ? 'true' : 'false'}" aria-label="${escapeHtml(lbl)}">
              <span class="rw__tick-bar"></span>
              <span class="rw__tick-label">${String(idx + 1).padStart(2, '0')}<span class="rw__tick-name">&nbsp;&nbsp;${escapeHtml(locLk.name)}</span></span>
            </button>
          `;
          })
          .join('');
      }

      this.ticks = Array.from(this.querySelectorAll('[data-rw-tick]'));
      this.heroes = Array.from(this.querySelectorAll('[data-rw-hero]'));
      this.n = this.heroes.length;
      if (!preserveActive) {
        this.target = 0;
        this.cur = 0;
        this.vel = 0;
      }
      this.setupClones();
      this.setupBodies();
      this.decodeImages();
      this.probeModelBounds();
    }

    this.hydrateFromCatalog();
    this.panels = Array.from(this.querySelectorAll('[data-rw-panel]'));
    const safeIdx = Math.min(keepIdx, Math.max(0, this.n - 1));
    this.panels.forEach((p, idx) => {
      const active = idx === safeIdx;
      p.hidden = !active;
      p.classList.toggle('is-in', active);
    });
    const activePanel = this.panels[safeIdx];
    const tpl = activePanel ? activePanel.querySelector('[data-rw-pieces-text]') : null;
    if (this.piecesEl && tpl) {
      this.piecesEl.textContent = tpl.textContent.trim();
    }
    this.initPickers();
    this.measure();
    this.setIndex(safeIdx, { silent: true });
    if (this.zoomed) {
      const activeHero = this.heroes[safeIdx];
      const num = String(safeIdx + 1).padStart(2, '0');
      const word = this.lb?.dataset.word || t('runway.viewPrefix');
      if (this.lbKicker) this.lbKicker.textContent = `${word} ${num}`;
      if (this.lbName && activeHero) this.lbName.textContent = activeHero.dataset.name || '';
      if (this.lbCard && !this.lbCard.hidden) {
        const hotCard = activePanel?.querySelector('.rw__item.is-hot');
        const hotNum = hotCard?.dataset.rwCard;
        if (hotCard && hotNum) this.showLightboxCard(hotCard, hotNum);
      }
    }
    this.renderAll();
    this.kick();
  }

  hydrateFromCatalog() {
    const liveLooks = getLiveLooks();
    const liveMap = getLiveItemMap();

    // 1. Hydrate numbered pins directly on every hero image from LOOKS
    for (const look of liveLooks) {
      const pinsHost = this.querySelector(`[data-rw-pins="${look.index}"]`);
      if (!pinsHost) continue;
      pinsHost.innerHTML = look.pins
        .map((pin) => {
          const item = liveMap.get(pin.productId);
          if (!item) return '';
          const locItem = getLocalizedProduct(item);
          const tip = `${locItem.name} · ${money(item.price)}`;
          return `<button type="button" class="rw__pin" data-rw-pin="${pin.num}" data-product-id="${escapeHtml(item.id)}" data-tip="${escapeHtml(tip)}" style="left:${pin.x}%;top:${pin.y}%;--pi:${pin.num}" aria-label="${pin.num}: ${escapeHtml(locItem.name)}" tabindex="${look.index === this.index ? 0 : -1}"><span class="rw__pin-dot">${pin.num}</span></button>`;
        })
        .join('');
    }

    // 2. Hydrate right-hand panels cleanly from live LOOKS & ITEM_MAP
    const mount = this.querySelector('[data-rw-panels-mount]');
    if (!mount) return;
    if (liveLooks.length === 0) {
      mount.innerHTML = '';
      return;
    }

    const selectColorLbl = t('pd.selectColor');
    const selectSizeLbl = t('pd.selectSize');
    const closeLbl = t('common.close');

    mount.innerHTML = liveLooks.map((look) => {
      const locLook = getLocalizedLook(look);
      const pieceCount = look.pins.length;
      const piecesText = t('common.piecesCount', { count: pieceCount });
      const itemsHtml = look.pins
        .map((pin) => {
          const item = liveMap.get(pin.productId);
          if (!item) return '';
          const locItem = getLocalizedProduct(item);
          const pickerId = `Picker-look-${look.index}-pin-${pin.num}`;
          const firstStocked = item.variants.find((v) => isVariantStocked(v));
          const defaultSize = firstStocked?.o[0] || item.sizes[0] || 'One Size';
          const defaultColor = firstStocked?.o[1] || item.colors[0]?.name || 'Standard';
          const sizeOptName = `Opt-size-${look.index}-${pin.num}`;
          const colorOptName = `Opt-color-${look.index}-${pin.num}`;

          const sizePills = item.sizes
            .map(
              (sz) =>
                `<label class="rw__pill"><input type="radio" name="${sizeOptName}" value="${escapeHtml(sz)}" data-rw-option="0"${sz === defaultSize ? ' checked' : ''}><span class="rw__pill-label">${escapeHtml(getLocalizedSizeLabel(sz))}</span></label>`
            )
            .join('');

          const colorSwatches = item.colors
            .map((col) => {
              const locCol = getLocalizedColorName(col.name);
              return `<label class="rw__swatch"><input type="radio" name="${colorOptName}" value="${escapeHtml(col.name)}" data-rw-option="1"${col.name === defaultColor ? ' checked' : ''}><span class="rw__swatch-chip" style="--sw:${escapeHtml(col.hex)}" title="${escapeHtml(locCol)}"></span><span class="rw__swatch-label">${escapeHtml(locCol)}</span></label>`;
            })
            .join('');

          const addBtnTxt = t('pd.addToBag', { price: money(item.price) });

          return `
            <li class="rw__item" data-rw-card="${pin.num}" data-product-id="${escapeHtml(item.id)}" style="--i:${pin.num}" data-title="${escapeHtml(locItem.name)}">
              <button type="button" class="rw__media" data-pd-open="${escapeHtml(item.id)}" aria-label="${escapeHtml(locItem.name)}">
                <img src="${escapeHtml(item.image)}" width="400" height="500" loading="lazy" decoding="async" alt="${escapeHtml(locItem.name)}">
                <span class="rw__num">${pin.num}</span>
              </button>
              <div class="rw__info">
                <span class="rw__type">${escapeHtml(locItem.subCategory)} · ${escapeHtml(item.sku)}</span>
                <button type="button" class="rw__name" data-pd-open="${escapeHtml(item.id)}">${escapeHtml(locItem.name)}</button>
                <div class="rw__price-row">
                  <span class="rw__price ltr-num"><span>${money(item.price)}</span></span>
                  <span class="rw__chosen" data-rw-chosen>${escapeHtml(getLocalizedSizeLabel(defaultSize))} · ${escapeHtml(getLocalizedColorName(defaultColor))}</span>
                </div>
              </div>
              <button type="button" class="rw__add" data-rw-add aria-expanded="false" aria-controls="${pickerId}" aria-label="${escapeHtml(locItem.name)}" data-added-label="${escapeHtml(t('runway.itemAdded'))}: ${escapeHtml(locItem.name)}">
                <svg class="rw__add-plus" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>
                <svg class="rw__add-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7"/></svg>
                <svg class="rw__add-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 3a9 9 0 1 1-9 9"/></svg>
              </button>
              <div class="rw__picker" id="${pickerId}" data-rw-picker hidden>
                <div class="rw__picker-head">
                  <img class="rw__picker-img" src="${escapeHtml(item.image)}" width="160" height="200" loading="lazy" decoding="async" alt="${escapeHtml(locItem.name)}">
                  <div class="rw__picker-meta">
                    <span class="rw__picker-title">${escapeHtml(locItem.name)}</span>
                    <span class="rw__picker-price ltr-num">${money(item.price)}</span>
                  </div>
                  <button type="button" class="rw__pick-close" data-rw-pick-close aria-label="${escapeHtml(closeLbl)}">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>
                  </button>
                </div>
                <fieldset class="rw__opt">
                  <legend class="rw__opt-name">${escapeHtml(selectSizeLbl)} <span data-rw-opt-size>${escapeHtml(getLocalizedSizeLabel(defaultSize))}</span></legend>
                  <div class="rw__pills">${sizePills}</div>
                </fieldset>
                <fieldset class="rw__opt">
                  <legend class="rw__opt-name">${escapeHtml(selectColorLbl)} <span data-rw-opt-color>${escapeHtml(getLocalizedColorName(defaultColor))}</span></legend>
                  <div class="rw__swatches">${colorSwatches}</div>
                </fieldset>
                <button type="button" class="rw__confirm" data-rw-confirm>
                  <span data-rw-confirm-label data-add="${escapeHtml(addBtnTxt)}">${escapeHtml(addBtnTxt)}</span>
                </button>
                <script type="application/json" data-rw-variants>${JSON.stringify(item.variants)}</script>
              </div>
            </li>
          `;
        })
        .join('');

      const sum = look.pins.reduce((acc, p) => {
        const it = liveMap.get(p.productId);
        return acc + (it ? it.price : 0);
      }, 0);
      const discounted = Math.round(sum * 0.9);
      const addAllText = t('runway.addAll', { count: pieceCount, total: money(discounted) });
      const addedAllText = t('runway.addedAll', { count: pieceCount });

      return `
        <div class="rw__look-panel${look.index === 0 ? ' is-in' : ''}" data-rw-panel="${look.index}"${look.index === 0 ? '' : ' hidden'}>
          <div class="rw__mhead">
            <span class="rw__mhead-title">${escapeHtml(locLook.name)}</span>
            <span class="rw__label">${escapeHtml(piecesText)}</span>
          </div>
          <ul class="rw__items" role="list">${itemsHtml}</ul>
          <div class="rw__bundle has-rule">
            <p class="rw__msg" data-rw-msg role="status" aria-live="polite"></p>
            <div class="rw__bundle-row">
              <div class="rw__bundle-copy">
                <span class="rw__bundle-title">${escapeHtml(t('runway.shopThisLook'))}</span>
                <span class="rw__bundle-note">${escapeHtml(pieceCount > 0 ? t('runway.selectedLookPieces', { count: pieceCount }) : t('runway.noPublishedDesc'))}</span>
              </div>
              <div class="rw__bundle-price ltr-num">
                <s>${money(sum)}</s>
                <strong>${money(discounted)}</strong>
              </div>
            </div>
            ${
              pieceCount > 0
                ? `<button type="button" class="rw__cta" data-rw-all>
                    <span class="rw__cta-add">${escapeHtml(addAllText)}</span>
                    <span class="rw__cta-m">${escapeHtml(addAllText)}</span>
                    <span class="rw__cta-done">${escapeHtml(addedAllText)}</span>
                    <svg class="rw__cta-arrow" width="22" height="12" viewBox="0 0 26 14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 7h24M19 1l6 6-6 6"/></svg>
                    <svg class="rw__cta-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3a9 9 0 1 1-9 9"/></svg>
                  </button>`
                : ''
            }
          </div>
          <template data-rw-pieces-text>${escapeHtml(piecesText)}</template>
        </div>
      `;
    }).join('');
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.rafId);
    cancelAnimationFrame(this.cursorRaf);
    clearTimeout(this.autoTimer);
    clearTimeout(this.lbClearTimer);
    clearTimeout(this.resizeTimer);
    if (this.unsubStore) this.unsubStore();
    if (this.unsubLang) this.unsubLang();
    if (this.visObserver) this.visObserver.disconnect();
    if (this.revealObserver) this.revealObserver.disconnect();
    if (this.stageObserver) this.stageObserver.disconnect();
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisChange);
    this.dockAllSheets();
    if (this.sheetHost) {
      this.sheetHost.remove();
      this.sheetHost = null;
    }
  }

  wrapN(v) {
    const N = this.N;
    return ((v % N) + N) % N;
  }

  wrapLook(v) {
    const n = this.n;
    return ((v % n) + n) % n;
  }

  setupClones() {
    const originals = Array.from(this.actorsEl.querySelectorAll('[data-rw-model]'));
    const reps = Math.ceil(8 / this.n);
    for (let r = 1; r < reps; r++) {
      for (const orig of originals) {
        const clone = orig.cloneNode(true);
        clone.setAttribute('data-rw-clone', '');
        const img = clone.querySelector('img[data-model-image]');
        if (img) img.loading = 'lazy';
        this.actorsEl.appendChild(clone);
      }
    }
  }

  setupBodies() {
    const els = Array.from(this.actorsEl.querySelectorAll('[data-rw-model]'));
    this.N = els.length;
    this.bodies = els.map((el, a) => {
      const goal = this.wrapN(a - this.target);
      const x = goal + this.startOffset;
      return {
        el,
        hit: el.querySelector('[data-rw-go]'),
        a,
        look: Number(el.dataset.index) || (a % this.n),
        w: el.offsetWidth || 315,
        lastBlur: '',
        x,
        g: x,
        v: 0,
        trip: false,
        from: x
      };
    });
  }

  decodeImages() {
    const imgs = this.querySelectorAll('img[data-model-image]');
    imgs.forEach((img) => {
      const mark = () => {
        img.classList.add('is-decoded');
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          const ar = clamp(img.naturalWidth / img.naturalHeight, 0.28, 1.05).toFixed(4);
          const fig = img.closest('.rw__figure');
          if (fig) fig.style.setProperty('--rw-ar', ar);
          const modelEl = img.closest('[data-rw-model]');
          if (modelEl && this.bodies?.length) {
            const idx = modelEl.dataset.index;
            let updated = false;
            for (const b of this.bodies) {
              if (String(b.look) === String(idx)) {
                b.w = b.el.offsetWidth || b.w;
                updated = true;
              }
            }
            if (updated) this.renderAll();
          }
        }
      };
      if (typeof img.decode === 'function') {
        img.decode().then(mark).catch(() => {
          if (img.naturalWidth > 0) mark();
          else img.addEventListener('load', mark, { once: true });
        });
      } else if (img.complete && img.naturalWidth > 0) {
        mark();
      } else {
        img.addEventListener('load', mark, { once: true });
      }
    });
  }

  probeModelBounds() {
    for (const hero of this.heroes) {
      const src = hero.dataset.probe;
      const idx = hero.dataset.index;
      if (!src) continue;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const natW = img.naturalWidth;
          const natH = img.naturalHeight;
          const arVal = natW > 0 && natH > 0 ? clamp(natW / natH, 0.28, 1.05).toFixed(4) : '0.5625';
          const heroFig = hero.querySelector('.rw__figure');
          if (heroFig) heroFig.style.setProperty('--rw-ar', arVal);

          const w = 64;
          const h = Math.max(1, Math.round((w * natH) / Math.max(1, natW)));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;

          // Only apply alpha-based normalization on genuine transparent cutouts; keep opaque photos unscaled
          const cornerAlphas = [
            data[3],
            data[(w - 1) * 4 + 3],
            data[((h - 1) * w) * 4 + 3],
            data[((h - 1) * w + (w - 1)) * 4 + 3]
          ];
          const hasTransparentBackdrop = cornerAlphas.some((a) => a <= 200);

          let firstRow = 0;
          let lastRow = h - 1;
          let found = false;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              if (data[(y * w + x) * 4 + 3] > 32) {
                firstRow = y;
                found = true;
                break;
              }
            }
            if (found) break;
          }
          if (!found) return;

          let foundBottom = false;
          for (let y = h - 1; y >= firstRow; y--) {
            for (let x = 0; x < w; x++) {
              if (data[(y * w + x) * 4 + 3] > 32) {
                lastRow = y;
                foundBottom = true;
                break;
              }
            }
            if (foundBottom) break;
          }

          let footVal = '0';
          let scaleVal = '1';
          if (hasTransparentBackdrop) {
            const foot = clamp((h - 1 - lastRow) / h, 0, 0.45);
            const visFrac = Math.max(0.2, (lastRow - firstRow + 1) / h);
            // Match reference HAISEN runway fills (~96.2%); leave existing ~94%..98% cutouts untouched
            const hscale = visFrac >= 0.94 && visFrac <= 0.985 ? 1 : clamp(0.962 / visFrac, 0.95, 1.65);
            footVal = foot.toFixed(4);
            scaleVal = hscale.toFixed(4);
          }

          hero.style.setProperty('--rw-foot', footVal);
          hero.style.setProperty('--rw-hscale', scaleVal);
          for (const b of this.bodies) {
            if (String(b.look) === String(idx)) {
              const bFig = b.el.querySelector('.rw__figure');
              if (bFig) bFig.style.setProperty('--rw-ar', arVal);
              b.el.style.setProperty('--rw-foot', footVal);
              b.el.style.setProperty('--rw-hscale', scaleVal);
              b.w = b.el.offsetWidth || b.w;
            }
          }
          this.renderAll();
        } catch {
          // silently keep defaults on tainted canvas
        }
      };
      img.src = src;
    }
  }

  measure() {
    const iw = window.innerWidth;
    const ih = window.innerHeight;
    if (iw !== this.latchedWidth || Math.abs(ih - this.latchedVh) >= 160) {
      this.latchedWidth = iw;
      this.latchedVh = ih;
    }

    const wasMobile = this.isMobile;
    this.isMobile = iw <= 749;
    if (wasMobile && !this.isMobile) {
      this.dockAllSheets();
    }

    const prevMode = this.mode;
    this.mode = this.isMobile ? (this.dataset.mstyle || 'ring') : (this.dataset.style || 'ring');

    let headerH = 0;
    const headers = document.querySelectorAll(
      '.shopify-section-group-header-group, #shopify-section-header, #shopify-section-announcement-bar'
    );
    headers.forEach((el) => {
      if (!el.contains(this) && el.offsetParent !== null) {
        headerH += el.getBoundingClientRect().height;
      }
    });

    let frameH;
    if (this.isMobile) {
      frameH = clamp(Math.round(ih - headerH), 460, 680);
    } else {
      frameH = clamp(Math.round(ih - headerH), 540, 820);
    }
    this.style.setProperty('--rw-frame-h', `${frameH}px`);

    const rect = this.stage.getBoundingClientRect();
    this.W = rect.width || iw;
    this.H = rect.height || (this.isMobile ? 310 : frameH);

    this.fs = this.mode === 'ring' ? (this.isMobile ? 1.04 : 1.08) : 1;
    this.stage.style.setProperty('--rw-fs', String(this.fs));

    let modelH;
    if (this.mode === 'ring') {
      const floorGap = this.isMobile ? 14 : 30;
      const topClear = this.isMobile ? 8 : 16;
      modelH = Math.max(185, Math.round((this.H - floorGap - topClear) / this.fs));
      this.hx = 0.5 * this.W;
      this.hy = floorGap;
      this.unit = Math.max(this.isMobile ? 84 : 120, 0.3 * this.W);
    } else {
      const ay = this.isMobile ? 14 : 32;
      const topGap = this.isMobile ? 14 : 32;
      modelH = Math.max(185, Math.round(this.H - topGap - 16));
      this.hx = (this.isMobile ? 0.3 : 0.4) * this.W;
      this.hy = ay;
      this.unit = Math.max(90, this.W * 0.32 * 1.6);
    }

    this.stage.style.setProperty('--rw-model-h', `${modelH}px`);
    this.stage.style.setProperty('--rw-hx', `${this.hx}px`);
    this.stage.style.setProperty('--rw-hy', `${this.hy}px`);
    this.style.setProperty('--rw-ax', `${((this.hx / Math.max(1, this.W)) * 100).toFixed(2)}%`);

    for (const b of this.bodies) {
      b.w = b.el.offsetWidth || modelH * 0.5625;
    }

    if (prevMode !== this.mode) {
      this.snapToTargets();
    }

    this.renderAll();
    if (this.zoomed) {
      this.layoutLightboxModel();
    }
  }

  snapToTargets() {
    this.cur = this.target;
    this.vel = 0;
    for (const b of this.bodies) {
      const goal = this.wrapN(b.a - this.target);
      b.x = goal;
      b.g = goal;
      b.v = 0;
      b.trip = false;
      b.from = goal;
    }
    this.setStill(true);
  }

  setStill(still) {
    this.classList.toggle('rw--still', still);
  }

  put(s, x, bottom, scale, opacity, blur, z) {
    const halfW = (s.w * scale) / 2;
    let op = opacity;
    if (x + halfW < -4 || x - halfW > this.W + 4) {
      op = 0;
    }

    s.el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
    s.el.style.opacity = op.toFixed(3);
    s.el.style.zIndex = String(z);
    s.el.style.visibility = op < 0.01 ? 'hidden' : 'visible';
    s.el.style.pointerEvents = op < 0.5 ? 'none' : 'auto';

    const b = Math.round(blur * 10) / 10;
    const filterVal = b > 0.05 ? `blur(${b.toFixed(1)}px)` : '';
    if (filterVal !== s.lastBlur) {
      s.lastBlur = filterVal;
      s.el.style.filter = filterVal;
    }
  }

  renderAll() {
    const W = this.W;
    const H = this.H;
    if (!W || !H) return;
    const still = this.classList.contains('rw--still');
    const useBlur = this.isMobile ? this.dataset.mblur !== 'false' : this.dataset.blur !== 'false';

    if (this.mode === 'ring') {
      const cx = 0.5 * W;
      const R = (this.isMobile ? 0.54 : 0.62) * W;
      const P = (this.isMobile ? 1.55 : 1.65) * W;
      const floor = H - (this.isMobile ? 20 : 34);
      const horizon = 0.36 * H;
      const step = (2 * Math.PI) / this.N;

      for (const s of this.bodies) {
        let phi = ((s.a - this.cur) * step) % (2 * Math.PI);
        if (phi <= -Math.PI) phi += 2 * Math.PI;
        if (phi > Math.PI) phi -= 2 * Math.PI;

        const zDepth = R * (1 - Math.cos(phi));
        const persp = P / (P + zDepth);
        const sl = Math.abs(phi) / step;
        const scale = persp * (1 + (this.fs - 1) * clamp(1 - sl, 0, 1));
        const x = cx + R * Math.sin(phi) * persp;
        const feet = horizon + (floor - horizon) * persp;
        const bottom = H - feet;
        const blur = useBlur ? (sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.2)) : 0;
        let op = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
        if (still && sl < 0.02) op = 0;
        const z = Math.round(scale * 1000);

        this.put(s, x, bottom, scale, op, blur, z);
      }
      return;
    }

    const ax = this.isMobile ? 0.3 : 0.4;
    const ay = this.isMobile ? 18 : 36;
    const sx = this.isMobile ? 0.32 : 0.125;
    const sy = this.isMobile ? 22 : 58;
    const sr = 0.76;
    const ex = this.isMobile ? 0.55 : 0.38;
    const d = this.isMobile ? 4 : 5;

    for (const s of this.bodies) {
      const goal = this.wrapN(s.a - this.target);
      let k = s.x;
      let e = -1;

      if (s.trip) {
        const span = Math.abs(goal - s.from);
        const u = span > 0.0001 ? clamp(Math.abs(s.x - s.from) / span, 0, 1) : 1;
        if (goal > s.from) {
          if (u < 0.5) e = 2 * u * 1.4;
          else k = goal + 2 * (1 - u);
        } else {
          if (u < 0.5) k = s.from + 2 * u;
          else e = 2 * (1 - u) * 1.4;
        }
      } else if (k < 0) {
        e = Math.min(-k, 1.4);
      }

      if (e >= 0) {
        const x = W * (ax - ex * e);
        const bottom = ay - 22 * e;
        const scale = 1 + 0.14 * e;
        const op = Math.max(0, 1 - 1.05 * e);
        const blur = useBlur ? 4 * Math.min(e, 1) : 0;
        this.put(s, x, bottom, scale, op, blur, 1100);
      } else {
        const x = W * (ax + sx * k);
        const bottom = ay + sy * k;
        const scale = Math.pow(sr, k);
        let op = k <= d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (d - k));
        if (still && Math.abs(k) < 0.02) op = 0;
        const blur = useBlur ? Math.min(0.9 * k, 3.2) : 0;
        const z = 1000 - Math.round(10 * k);
        this.put(s, x, bottom, scale, op, blur, z);
      }
    }
  }

  step(now) {
    this.rafId = 0;
    if (!this.visible || document.hidden) return;

    const rawDt = this.lastTime ? (now - this.lastTime) / 1000 : 1 / 60;
    this.lastTime = now;
    const dt = Math.min(0.034, Math.max(0.001, rawDt));

    if (this.reduced) {
      this.snapToTargets();
      this.renderAll();
      return;
    }

    let settled = true;
    const subSteps = 3;
    const h = dt / subSteps;

    if (this.mode === 'ring') {
      if (!this.dragging) {
        for (let i = 0; i < subSteps; i++) {
          const acc = -this.K * (this.cur - this.target) - this.C * this.vel;
          this.vel += acc * h;
          this.cur += this.vel * h;
        }
        if (
          Math.abs(this.cur - this.target) <= 0.0005 &&
          Math.abs(this.vel) <= 0.0005
        ) {
          this.cur = this.target;
          this.vel = 0;
        } else {
          settled = false;
        }
      } else {
        settled = false;
      }
    } else {
      for (const s of this.bodies) {
        const goal = this.wrapN(s.a - this.target);
        if (Math.abs(goal - s.g) > this.N / 2 && !s.trip) {
          s.trip = true;
          s.from = s.x;
        }
        const tau = this.dragging
          ? 0.016
          : s.trip
          ? 0.1
          : 0.03 + 0.04 * Math.min(goal, 4);
        s.g += (goal - s.g) * (1 - Math.exp(-dt / tau));

        for (let i = 0; i < subSteps; i++) {
          const acc = -this.K * (s.x - s.g) - this.C * s.v;
          s.v += acc * h;
          s.x += s.v * h;
        }

        if (s.trip && Math.abs(s.x - goal) < 0.02) {
          s.trip = false;
        }

        if (
          Math.abs(s.x - goal) <= 0.0006 &&
          Math.abs(s.v) <= 0.0006 &&
          Math.abs(s.g - goal) <= 0.0006
        ) {
          s.x = goal;
          s.g = goal;
          s.v = 0;
          s.trip = false;
        } else {
          settled = false;
        }
      }
      this.cur = this.target;
    }

    if (settled && !this.dragging) {
      this.setStill(true);
      this.renderAll();
      this.lastTime = 0;
      return;
    }

    this.setStill(false);
    this.renderAll();
    this.rafId = requestAnimationFrame((t) => this.step(t));
  }

  kick() {
    if (!this.visible || document.hidden) return;
    if (!this.rafId) {
      this.lastTime = 0;
      this.rafId = requestAnimationFrame((t) => this.step(t));
    }
  }

  initReveal() {
    this.classList.add('rw--js');
    if (this.reduced) {
      this.classList.add('is-revealed');
      return;
    }
    if (this.introDeferred) {
      clearTimeout(this.introFailsafeTimer);
      this.introFailsafeTimer = window.setTimeout(() => {
        this.enterShowroom();
      }, 5200);
      return;
    }
    this.revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                this.classList.add('is-revealed');
              });
            });
            this.revealObserver.disconnect();
            break;
          }
        }
      },
      { threshold: 0, rootMargin: '0px 0px -10% 0px' }
    );
    this.revealObserver.observe(this);
  }

  prepareForIntro() {
    clearTimeout(this.introFailsafeTimer);
    if (this.revealObserver) {
      this.revealObserver.disconnect();
    }
    this.play(false);
    this.introDeferred = true;
    this.classList.remove('is-revealed');
    if (!this.reduced) {
      this.cur = this.target - this.startOffset;
      this.vel = 0;
      this.renderAll();
    }
    this.introFailsafeTimer = window.setTimeout(() => {
      this.enterShowroom();
    }, 5200);
  }

  enterShowroom() {
    clearTimeout(this.introFailsafeTimer);
    if (!this.introDeferred) return;
    this.introDeferred = false;

    if (!this.reduced) {
      this.cur = this.target - this.startOffset;
      this.vel = 0;
      this.renderAll();
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.classList.add('is-revealed');
        this.kick();
        if (this.dataset.autoplay === 'true' && !this.reduced) {
          this.play(true);
        }
      });
    });
  }

  getRingRank(a) {
    let k = (a - Math.round(this.target)) % this.N;
    if (k <= -this.N / 2) k += this.N;
    if (k > this.N / 2) k -= this.N;
    return k;
  }

  setIndex(i, opts = {}) {
    const silent = Boolean(opts.silent);
    const nextIdx = this.wrapLook(i);
    const prevIdx = this.index;
    this.index = nextIdx;

    for (const s of this.bodies) {
      const k = this.mode === 'ring' ? this.getRingRank(s.a) : this.wrapN(s.a - Math.round(this.target));
      const focusable = this.mode === 'ring' ? k !== 0 && Math.abs(k) <= 2 : k !== 0 && k <= 3;
      if (focusable) {
        s.el.removeAttribute('aria-hidden');
        if (s.hit) s.hit.tabIndex = 0;
      } else {
        s.el.setAttribute('aria-hidden', 'true');
        if (s.hit) s.hit.tabIndex = -1;
      }
    }

    if (!silent) {
      if (this.zoomed) this.closeLightbox();
      if (this.isMobile && this.openSheet) this.closePicker(this.openSheet);

      this.style.setProperty('--rw-progress', ((nextIdx + 1) / this.n).toFixed(3));

      this.heroes.forEach((h, idx) => {
        h.classList.remove('was');
        if (idx === prevIdx && idx !== nextIdx) h.classList.add('was');
        const active = idx === nextIdx;
        h.classList.toggle('is-on', active);
        if (active) h.removeAttribute('aria-hidden');
        else h.setAttribute('aria-hidden', 'true');
        const z = h.querySelector('[data-rw-zoom]');
        if (z) z.tabIndex = active ? 0 : -1;
        h.querySelectorAll('[data-rw-pin]').forEach((pin) => {
          pin.tabIndex = active ? 0 : -1;
        });
      });

      if (!this.reduced) {
        this.stage.classList.remove('is-sweep');
        void this.stage.offsetWidth;
        this.stage.classList.add('is-sweep');
      }

      const activeHero = this.heroes[nextIdx];
      if (this.liveEl && activeHero) {
        this.liveEl.textContent = activeHero.dataset.label || '';
      }

      this.ticks.forEach((t, idx) => {
        t.setAttribute('aria-current', idx === nextIdx ? 'true' : 'false');
        t.classList.toggle('is-past', idx < nextIdx);
      });

      this.panels.forEach((p, idx) => {
        const active = idx === nextIdx;
        p.hidden = !active;
        p.classList.remove('is-in');
      });
      const activePanel = this.panels[nextIdx];
      if (activePanel) {
        void activePanel.offsetWidth;
        activePanel.classList.add('is-in');
        const tpl = activePanel.querySelector('[data-rw-pieces-text]');
        if (this.piecesEl && tpl) {
          this.piecesEl.textContent = tpl.textContent.trim();
          this.piecesEl.classList.remove('is-swap');
          void this.piecesEl.offsetWidth;
          this.piecesEl.classList.add('is-swap');
        }
      }

      this.clearHot();
      this.restartAutoplayBar();
    } else {
      this.style.setProperty('--rw-progress', ((nextIdx + 1) / this.n).toFixed(3));
      this.heroes.forEach((h, idx) => {
        const active = idx === nextIdx;
        h.classList.toggle('is-on', active);
        if (active) h.removeAttribute('aria-hidden');
        else h.setAttribute('aria-hidden', 'true');
        const z = h.querySelector('[data-rw-zoom]');
        if (z) z.tabIndex = active ? 0 : -1;
        h.querySelectorAll('[data-rw-pin]').forEach((pin) => {
          pin.tabIndex = active ? 0 : -1;
        });
      });
    }

    this.kick();
  }

  moveTo(T) {
    this.target = T;
    if (this.reduced) {
      this.snapToTargets();
    } else {
      this.setStill(false);
    }
    this.setIndex(this.wrapLook(T));
    this.kick();
  }

  next() {
    this.moveTo(Math.round(this.target) + 1);
  }

  prev() {
    this.moveTo(Math.round(this.target) - 1);
  }

  go(i) {
    let d = (i - this.index) % this.n;
    if (d < 0) d += this.n;
    if (d > this.n / 2) d -= this.n;
    this.moveTo(Math.round(this.target) + d);
  }

  play(on) {
    this.playing = Boolean(on);
    this.classList.toggle('is-playing', this.playing);
    if (this.autoBtn) {
      this.autoBtn.setAttribute('aria-pressed', this.playing ? 'true' : 'false');
    }
    if (this.playing) {
      this.restartAutoplayBar();
    } else {
      clearTimeout(this.autoTimer);
      this.ticks.forEach((t) => t.classList.remove('is-run'));
    }
  }

  restartAutoplayBar() {
    clearTimeout(this.autoTimer);
    this.ticks.forEach((t) => t.classList.remove('is-run'));
    if (!this.playing) return;
    const activeTick = this.ticks[this.index];
    if (activeTick) {
      void activeTick.offsetWidth;
      activeTick.classList.add('is-run');
    }
    this.autoTimer = window.setTimeout(() => {
      if (
        this.playing &&
        this.visible &&
        !this.dragging &&
        !document.hidden &&
        !this.panelHover &&
        !this.zoomed &&
        !this.engaged
      ) {
        this.next();
      } else if (this.playing) {
        this.restartAutoplayBar();
      }
    }, this.speed);
  }

  engage() {
    if (this.engaged) return;
    this.engaged = true;
    this.play(false);
  }

  clearHot() {
    this.querySelectorAll('.is-hot').forEach((el) => el.classList.remove('is-hot'));
    if (this.lbCard && !this.zoomed) {
      this.lbCard.hidden = true;
      this.lbCard.innerHTML = '';
    }
  }

  showLightboxCard(cardEl, pinNum) {
    if (!this.lbCard || !cardEl) return;
    const productId = cardEl.dataset.productId;
    const item = getLiveItemMap().get(productId);
    if (!item) return;

    const locItem = getLocalizedProduct(item);
    const variantId = Number(cardEl.dataset.selected);
    const chosenText = cardEl.querySelector('[data-rw-chosen]')?.textContent || '';

    this.lbCard.innerHTML = `
      <img src="${escapeHtml(item.image)}" width="56" height="70" alt="${escapeHtml(locItem.name)}">
      <div class="rw__lb-card-info">
        <span class="rw__lb-card-kicker">0${pinNum} · ${escapeHtml(locItem.subCategory)}</span>
        <strong class="rw__lb-card-title">${escapeHtml(locItem.name)}</strong>
        <span class="rw__lb-card-meta">${money(item.price)} · ${escapeHtml(chosenText)}</span>
      </div>
      <div class="rw__lb-card-actions">
        <button type="button" class="rw__lb-btn-sec" data-pd-open="${escapeHtml(item.id)}">${escapeHtml(t('common.select'))}</button>
        <button type="button" class="rw__lb-btn-pri" data-lb-quick-add="${variantId}"${variantId ? '' : ' disabled'}>${escapeHtml(variantId ? t('common.add') : t('common.soldOut'))}</button>
      </div>
    `;
    this.lbCard.hidden = false;
  }

  hot(n, scroll = false) {
    this.clearHot();
    const scope = this.zoomed ? this.lbStage : this.heroes[this.index];
    if (scope) {
      const pin = scope.querySelector(`[data-rw-pin="${n}"]`);
      if (pin) pin.classList.add('is-hot');
    }
    const panel = this.panels[this.index];
    if (!panel) return;
    const card = panel.querySelector(`[data-rw-card="${n}"]`);
    if (!card) return;
    card.classList.add('is-hot');

    if (this.zoomed) {
      this.showLightboxCard(card, n);
    }

    if (scroll) {
      const list = panel.querySelector('.rw__items');
      const behavior = this.reduced ? 'auto' : 'smooth';
      if (list) {
        if (list.scrollWidth > list.clientWidth + 4) {
          card.scrollIntoView({ behavior, inline: 'center', block: 'nearest' });
        } else if (list.scrollHeight > list.clientHeight + 4) {
          const top = card.offsetTop - list.offsetTop - 12;
          list.scrollTo({ top: Math.max(0, top), behavior });
        } else {
          const r = card.getBoundingClientRect();
          if (r.top < 0 || r.bottom > window.innerHeight - 140) {
            window.scrollBy({ top: r.top - 0.3 * window.innerHeight, behavior });
          }
        }
      }
    }
  }

  initCursor() {
    if (!this.cursorEl) return;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!fine) {
      this.cursorEl.remove();
      this.cursorEl = null;
      return;
    }
    this.classList.add('rw--cursor');
    this.cx = 0;
    this.cy = 0;
    this.tx = 0;
    this.ty = 0;
    this.cursorOn = false;

    const tickCursor = () => {
      this.cursorRaf = 0;
      const f = this.reduced ? 1 : 0.18;
      this.cx += (this.tx - this.cx) * f;
      this.cy += (this.ty - this.cy) * f;
      this.cursorEl.style.transform = `translate3d(${this.cx.toFixed(1)}px, ${this.cy.toFixed(1)}px, 0)`;
      if (Math.hypot(this.tx - this.cx, this.ty - this.cy) >= 0.2) {
        this.cursorRaf = requestAnimationFrame(tickCursor);
      }
    };

    this.stage.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = this.stage.getBoundingClientRect();
      this.tx = e.clientX - r.left;
      this.ty = e.clientY - r.top;

      if (!this.cursorOn) {
        this.cursorOn = true;
        this.cx = this.tx;
        this.cy = this.ty;
        this.cursorEl.style.transform = `translate3d(${this.cx.toFixed(1)}px, ${this.cy.toFixed(1)}px, 0)`;
        this.cursorEl.classList.add('is-on');
      } else if (!this.cursorRaf) {
        this.cursorRaf = requestAnimationFrame(tickCursor);
      }

      const tgt = e.target;
      const isZoom = !this.dragging && tgt instanceof Element && Boolean(tgt.closest('.rw__zoom'));
      const isLink = !this.dragging && tgt instanceof Element && Boolean(tgt.closest('.rw__pin, .rw__hit'));
      this.cursorEl.classList.toggle('is-view', isZoom);
      this.cursorEl.classList.toggle('is-link', isLink);
    });

    this.stage.addEventListener('pointerleave', () => {
      this.cursorOn = false;
      this.cursorEl.classList.remove('is-on', 'is-link', 'is-view');
    });
  }

  initPickers() {
    this.querySelectorAll('.rw__item').forEach((card) => {
      this.syncCardOptions(card, false);
    });
  }

  syncCardOptions(card, touched) {
    const picker = this.getCardPicker(card);
    if (!picker) return;
    const script = picker.querySelector('[data-rw-variants]');
    if (!script) return;
    let variants = [];
    try {
      variants = JSON.parse(script.textContent || '[]');
    } catch {
      return;
    }

    const checkedSize = picker.querySelector('input[data-rw-option="0"]:checked');
    const selectedSize = checkedSize ? checkedSize.value : '';
    const checkedColor = picker.querySelector('input[data-rw-option="1"]:checked');
    const selectedColor = checkedColor ? checkedColor.value : '';

    picker.querySelectorAll('.rw__pill').forEach((pill) => {
      const input = pill.querySelector('input[data-rw-option="0"]');
      if (!input) return;
      const avail = variants.some(
        (v) => isVariantStocked(v) && v.o[0] === input.value && (!selectedColor || v.o[1] === selectedColor)
      );
      pill.classList.toggle('is-unavailable', !avail);
    });

    picker.querySelectorAll('.rw__swatch').forEach((sw) => {
      const input = sw.querySelector('input[data-rw-option="1"]');
      if (!input) return;
      const avail = variants.some(
        (v) => isVariantStocked(v) && v.o[1] === input.value && (!selectedSize || v.o[0] === selectedSize)
      );
      sw.classList.toggle('is-unavailable', !avail);
    });

    const optSizeEl = picker.querySelector('[data-rw-opt-size]');
    if (optSizeEl) optSizeEl.textContent = getLocalizedSizeLabel(selectedSize);
    const optColorEl = picker.querySelector('[data-rw-opt-color]');
    if (optColorEl) optColorEl.textContent = getLocalizedColorName(selectedColor);

    const match = variants.find(
      (v) =>
        isVariantStocked(v) &&
        v.o[0] === selectedSize &&
        (!selectedColor || v.o[1] === selectedColor)
    );
    const confirmBtn = picker.querySelector('[data-rw-confirm]');
    const confirmLabel = picker.querySelector('[data-rw-confirm-label]');
    const chosenEl = card.querySelector('[data-rw-chosen]');
    if (chosenEl) {
      const locSize = getLocalizedSizeLabel(selectedSize);
      const locColor = selectedColor ? getLocalizedColorName(selectedColor) : '';
      chosenEl.textContent = locColor ? `${locSize} · ${locColor}` : locSize;
    }

    if (match) {
      card.dataset.selected = String(match.id);
      if (confirmBtn) confirmBtn.disabled = false;
      if (confirmLabel) confirmLabel.textContent = confirmLabel.dataset.add || t('common.add');
    } else {
      delete card.dataset.selected;
      if (confirmBtn) confirmBtn.disabled = true;
      if (confirmLabel) confirmLabel.textContent = this.dataset.msgSoldout || t('common.soldOut');
    }

    if (touched) {
      card.dataset.touched = '1';
    }
  }

  getCardPicker(card) {
    const addBtn = card.querySelector('[data-rw-add]');
    const id = addBtn ? addBtn.getAttribute('aria-controls') : null;
    if (id) {
      const byId = document.getElementById(id);
      if (byId) return byId;
    }
    return card.querySelector('[data-rw-picker]');
  }

  openPicker(card) {
    const picker = this.getCardPicker(card);
    if (!picker) return;
    const addBtn = card.querySelector('[data-rw-add]');

    if (this.isMobile) {
      if (this.openSheet && this.openSheet !== card) {
        this.closePicker(this.openSheet);
      }
      this.ensureSheetHost();
      this.copyTokensToHost();
      picker.hidden = false;
      this.sheetHost.appendChild(picker);
      this.sheetHost.classList.add('is-open');
      this.classList.add('rw--picking');
      this.openSheet = card;
      picker._ownerCard = card;
    } else {
      picker.hidden = false;
      const list = card.closest('.rw__items');
      if (list && list.scrollHeight > list.clientHeight + 4) {
        const top = card.offsetTop - list.offsetTop - 12;
        list.scrollTo({ top: Math.max(0, top), behavior: this.reduced ? 'auto' : 'smooth' });
      }
    }

    card.classList.add('is-picking');
    if (addBtn) addBtn.setAttribute('aria-expanded', 'true');

    const focusTarget =
      picker.querySelector('input[data-rw-option]:checked') ||
      picker.querySelector('input[data-rw-option]');
    if (focusTarget) {
      focusTarget.focus({ preventScroll: true });
    }
  }

  closePicker(card, returnFocus = false) {
    const picker = this.getCardPicker(card);
    const addBtn = card.querySelector('[data-rw-add]');
    if (picker) {
      picker.hidden = true;
      if (picker.parentElement !== card) {
        card.appendChild(picker);
      }
    }
    card.classList.remove('is-picking');
    if (addBtn && !card.classList.contains('is-added')) {
      addBtn.setAttribute('aria-expanded', 'false');
    }
    if (this.openSheet === card) {
      this.openSheet = null;
      this.classList.remove('rw--picking');
      if (this.sheetHost) this.sheetHost.classList.remove('is-open');
    }
    if (returnFocus && addBtn) {
      addBtn.focus({ preventScroll: true });
    }
  }

  dockAllSheets() {
    if (this.openSheet) {
      this.closePicker(this.openSheet, false);
    }
    if (this.sheetHost) {
      this.sheetHost.classList.remove('is-open');
    }
    this.classList.remove('rw--picking');
  }

  ensureSheetHost() {
    if (this.sheetHost) return;
    const host = document.createElement('div');
    host.className = 'rw-sheet-host';
    const scrim = document.createElement('button');
    scrim.type = 'button';
    scrim.className = 'rw__pick-scrim';
    scrim.setAttribute('data-rw-pick-close', '');
    scrim.tabIndex = -1;
    scrim.setAttribute('aria-hidden', 'true');
    host.appendChild(scrim);

    host.addEventListener('click', (e) => this.handleDelegatedClick(e));
    host.addEventListener('change', (e) => {
      const tgt = e.target;
      const input = tgt instanceof Element ? tgt.closest('input[data-rw-option]') : null;
      if (!input) return;
      const picker = input.closest('[data-rw-picker]');
      const card = picker && (picker._ownerCard || picker.closest('.rw__item'));
      if (card) {
        this.engage();
        this.syncCardOptions(card, true);
      }
    });
    host.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.openSheet) {
        e.preventDefault();
        this.closePicker(this.openSheet, true);
      }
    });

    document.body.appendChild(host);
    this.sheetHost = host;
  }

  copyTokensToHost() {
    if (!this.sheetHost) return;
    const cs = getComputedStyle(this);
    for (const token of SHEET_TOKENS) {
      const val = cs.getPropertyValue(token);
      if (val) this.sheetHost.style.setProperty(token, val);
    }
    this.sheetHost.style.fontFamily = cs.fontFamily;
    this.sheetHost.style.color = cs.color;
  }

  async addCards(cards, ctaBtn = null) {
    const panel = cards[0] ? cards[0].closest('[data-rw-panel]') : null;
    const msgEl = panel ? panel.querySelector('[data-rw-msg]') : null;
    if (msgEl) msgEl.textContent = '';

    const payload = [];
    for (const card of cards) {
      const id = Number(card.dataset.selected);
      if (!id) continue;
      card.classList.add('is-loading');
      payload.push({ id, quantity: 1, card });
    }
    if (!payload.length) return;

    if (ctaBtn) ctaBtn.classList.add('is-loading');

    try {
      bag.add(payload.map(({ id, quantity }) => ({ id, quantity })));
      for (const { card } of payload) {
        card.classList.remove('is-loading');
        card.classList.add('is-added');
        const addBtn = card.querySelector('[data-rw-add]');
        if (addBtn) {
          addBtn.removeAttribute('aria-expanded');
          if (addBtn.dataset.addedLabel) {
            addBtn.setAttribute('aria-label', addBtn.dataset.addedLabel);
          }
        }
        this.closePicker(card, false);
      }
      if (this.isMobile && !this.reduced && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(12);
        } catch {
          // ignore
        }
      }
      if (panel) this.checkComplete(panel);
    } catch (err) {
      for (const { card } of payload) {
        card.classList.remove('is-loading');
      }
      if (msgEl) {
        msgEl.textContent =
          err && err.message ? err.message : this.dataset.msgError || 'Couldn’t add to bag. Please try again.';
      }
    } finally {
      if (ctaBtn) ctaBtn.classList.remove('is-loading');
    }
  }

  checkComplete(panel) {
    const cards = Array.from(panel.querySelectorAll('.rw__item'));
    if (cards.length >= 2 && cards.every((c) => c.classList.contains('is-added'))) {
      panel.classList.add('is-complete');
      const msgEl = panel.querySelector('[data-rw-msg]');
      if (msgEl) msgEl.textContent = '';
    }
  }

  handleAddAll(panel, ctaBtn) {
    if (panel.classList.contains('is-complete') || ctaBtn.classList.contains('is-loading')) return;
    const msgEl = panel.querySelector('[data-rw-msg]');
    if (msgEl) msgEl.textContent = '';

    const remaining = Array.from(panel.querySelectorAll('.rw__item')).filter(
      (c) => !c.classList.contains('is-added')
    );

    const ready = [];
    for (const card of remaining) {
      const confirmBtn = card.querySelector('[data-rw-confirm]');
      if (confirmBtn && confirmBtn.disabled) continue;
      if (card.dataset.selected) {
        ready.push(card);
      }
    }

    if (ready.length) {
      this.addCards(ready, ctaBtn);
    } else if (msgEl) {
      msgEl.textContent = this.dataset.msgError || 'Couldn’t add look pieces to bag.';
    }
  }

  layoutLightboxModel() {
    if (!this.lbStage) return;
    const modelWrap = this.lbStage.querySelector('.rw__lb-model');
    if (!modelWrap) return;
    const sr = this.lbStage.getBoundingClientRect();
    const fig = modelWrap.querySelector('.rw__figure');
    const arRaw = fig ? parseFloat(fig.style.getPropertyValue('--rw-ar') || '0.5625') : 0.5625;
    const ar = Number.isFinite(arRaw) && arRaw > 0.2 ? arRaw : 0.5625;
    const h = Math.max(160, Math.round(Math.min(sr.height, sr.width / ar)));
    modelWrap.style.setProperty('--rw-model-h', `${h}px`);
    const img = modelWrap.querySelector('img[data-model-image]');
    if (img) {
      img.sizes = `${Math.round(h * ar)}px`;
    }
  }

  openLightbox() {
    if (this.zoomed || !this.lb || !this.lbStage) return;
    this.engage();
    this.clearHot();
    clearTimeout(this.lbClearTimer);

    const hero = this.heroes[this.index];
    if (!hero) return;
    const heroFig = hero.querySelector('.rw__figure');
    const a = heroFig ? heroFig.getBoundingClientRect() : null;

    this.lbStage.innerHTML = '';
    if (this.lbCard) {
      this.lbCard.hidden = true;
      this.lbCard.innerHTML = '';
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'rw__lb-model';

    const shadow = hero.querySelector('.rw__shadow');
    if (shadow) wrapper.appendChild(shadow.cloneNode(true));
    if (heroFig) {
      const figClone = heroFig.cloneNode(true);
      const zoomBtn = figClone.querySelector('[data-rw-zoom]');
      if (zoomBtn) zoomBtn.remove();
      figClone.querySelectorAll('[data-rw-pin]').forEach((pin) => {
        pin.tabIndex = 0;
      });
      const img = figClone.querySelector('img[data-model-image]');
      if (img) {
        img.loading = 'eager';
        img.classList.add('is-decoded');
      }
      wrapper.appendChild(figClone);
    }

    const foot = hero.style.getPropertyValue('--rw-foot');
    if (foot) wrapper.style.setProperty('--rw-foot', foot);
    const hscale = hero.style.getPropertyValue('--rw-hscale');
    if (hscale) wrapper.style.setProperty('--rw-hscale', hscale);

    this.lbStage.appendChild(wrapper);
    this.layoutLightboxModel();

    const num = String(this.index + 1).padStart(2, '0');
    const word = this.lb.dataset.word || 'Look';
    if (this.lbKicker) this.lbKicker.textContent = `${word} ${num}`;
    if (this.lbName) this.lbName.textContent = hero.dataset.name || '';

    const bFig = wrapper.querySelector('.rw__figure');
    const b = bFig ? bFig.getBoundingClientRect() : null;

    if (!this.reduced && a && b && b.height > 0) {
      const prevTrans = wrapper.style.transition;
      wrapper.style.transition = 'none';
      wrapper.style.transform = `translate3d(${(a.left - b.left).toFixed(2)}px, ${(a.bottom - b.bottom).toFixed(2)}px, 0) scale(${(a.height / b.height).toFixed(4)})`;
      void wrapper.offsetWidth;
      wrapper.style.transition = prevTrans;
      wrapper.style.transform = '';
    }

    this.zoomed = true;
    this.classList.add('rw--zoom');
    this.lb.setAttribute('aria-hidden', 'false');
    const closeBtn = this.lb.querySelector('[data-rw-zoom-close]');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  closeLightbox() {
    if (!this.zoomed || !this.lb || !this.lbStage) return;
    this.zoomed = false;
    const hadFocus = this.lb.contains(document.activeElement);

    const wrapper = this.lbStage.querySelector('.rw__lb-model');
    const bFig = wrapper ? wrapper.querySelector('.rw__figure') : null;
    const hero = this.heroes[this.index];
    const heroFig = hero ? hero.querySelector('.rw__figure') : null;

    if (!this.reduced && wrapper && bFig && heroFig) {
      const a = heroFig.getBoundingClientRect();
      const b = bFig.getBoundingClientRect();
      if (b.height > 0) {
        wrapper.style.transform = `translate3d(${(a.left - b.left).toFixed(2)}px, ${(a.bottom - b.bottom).toFixed(2)}px, 0) scale(${(a.height / b.height).toFixed(4)})`;
      }
    }

    if (this.lbCard) {
      this.lbCard.hidden = true;
      this.lbCard.innerHTML = '';
    }

    this.classList.remove('rw--zoom');
    this.lb.setAttribute('aria-hidden', 'true');
    clearTimeout(this.lbClearTimer);
    this.lbClearTimer = window.setTimeout(() => {
      if (!this.zoomed && this.lbStage) this.lbStage.innerHTML = '';
    }, this.reduced ? 0 : 950);

    if (hadFocus && this.stage) {
      this.stage.focus({ preventScroll: true });
    }
  }

  handleDelegatedClick(e) {
    if (Date.now() < this.suppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    const tgt = e.target;
    if (!(tgt instanceof Element)) return;

    // 0. Open product quick-view modal
    const pdTrigger = tgt.closest('[data-pd-open]');
    if (pdTrigger) {
      const pid = pdTrigger.dataset.pdOpen;
      if (pid) {
        const card = pdTrigger.closest('.rw__item');
        const sizeInput = card ? card.querySelector('input[data-rw-option="0"]:checked') : null;
        const colorInput = card ? card.querySelector('input[data-rw-option="1"]:checked') : null;
        productModal.open(pid, {
          size: sizeInput ? sizeInput.value : undefined,
          color: colorInput ? colorInput.value : undefined
        });
      }
      return;
    }

    // 0b. Lightbox card direct add
    const lbAddBtn = tgt.closest('[data-lb-quick-add]');
    if (lbAddBtn) {
      const vid = Number(lbAddBtn.dataset.lbQuickAdd);
      if (vid) {
        bag.add([{ id: vid, quantity: 1 }]);
        lbAddBtn.textContent = t('runway.itemAdded');
      }
      return;
    }

    // 0c. Open Outfit Customizer for the active runway model/look
    if (tgt.closest('[data-rw-customize]')) {
      this.engage();
      customizeModal.open(this.index);
      return;
    }

    // 1. pick-close
    const pickClose = tgt.closest('[data-rw-pick-close]');
    if (pickClose) {
      const picker = pickClose.closest('[data-rw-picker]');
      const card =
        (picker && (picker._ownerCard || picker.closest('.rw__item'))) || this.openSheet;
      if (card) this.closePicker(card, true);
      return;
    }

    // 2. popup close button
    if (tgt.closest('[data-rw-zoom-close]')) {
      this.closeLightbox();
      return;
    }

    // 3. click on popup backdrop or popup stage beside model
    if (tgt === this.lb || tgt === this.lbStage) {
      this.closeLightbox();
      return;
    }

    // 4. zoom trigger
    if (tgt.closest('[data-rw-zoom]')) {
      this.openLightbox();
      return;
    }

    // 5. next
    if (tgt.closest('[data-rw-next]')) {
      this.next();
      return;
    }

    // 6. prev
    if (tgt.closest('[data-rw-prev]')) {
      this.prev();
      return;
    }

    // 7. tick
    const tick = tgt.closest('[data-rw-tick]');
    if (tick) {
      this.go(Number(tick.dataset.rwTick));
      return;
    }

    // 8. autoplay toggle
    if (tgt.closest('[data-rw-auto]')) {
      if (!this.playing) this.engaged = false;
      this.play(!this.playing);
      return;
    }

    // 9. pin
    const pin = tgt.closest('[data-rw-pin]');
    if (pin) {
      this.engage();
      this.hot(pin.dataset.rwPin, true);
      return;
    }

    // 10. queue body hit
    const goEl = tgt.closest('[data-rw-go]');
    if (goEl) {
      const modelEl = goEl.closest('[data-rw-model]');
      const body = this.bodies.find((b) => b.el === modelEl);
      if (body) {
        const k =
          this.mode === 'ring'
            ? this.getRingRank(body.a)
            : this.wrapN(body.a - Math.round(this.target));
        if (k === 0) {
          this.openLightbox();
        } else if (Math.abs(k) < 6) {
          this.moveTo(Math.round(this.target) + k);
        }
      }
      return;
    }

    // 11. size/color confirm
    const confirmBtn = tgt.closest('[data-rw-confirm]');
    if (confirmBtn) {
      const picker = confirmBtn.closest('[data-rw-picker]');
      const card = picker && (picker._ownerCard || picker.closest('.rw__item'));
      if (card && !confirmBtn.disabled) {
        card.dataset.touched = '1';
        this.addCards([card]);
      }
      return;
    }

    // 12. plus button
    const addBtn = tgt.closest('[data-rw-add]');
    if (addBtn) {
      const card = addBtn.closest('.rw__item');
      if (!card || card.classList.contains('is-added')) return;
      if (card.classList.contains('is-picking')) {
        this.closePicker(card, false);
      } else {
        this.openPicker(card);
      }
      return;
    }

    // 13. add full look
    const allBtn = tgt.closest('[data-rw-all]');
    if (allBtn) {
      const panel = allBtn.closest('[data-rw-panel]');
      if (panel) this.handleAddAll(panel, allBtn);
    }
  }

  bindEvents() {
    this.visObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          this.visible = entry.isIntersecting;
          if (this.visible) {
            this.kick();
            if (this.playing) this.restartAutoplayBar();
          }
        }
      },
      { threshold: 0 }
    );
    this.visObserver.observe(this);

    if (typeof ResizeObserver !== 'undefined') {
      this.stageObserver = new ResizeObserver(() => {
        clearTimeout(this.resizeTimer);
        this.resizeTimer = window.setTimeout(() => this.measure(), 60);
      });
      this.stageObserver.observe(this.stage);
    }

    this.onResize = () => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => this.measure(), 120);
    };
    window.addEventListener('resize', this.onResize);

    this.onVisChange = () => {
      if (!document.hidden) {
        this.kick();
        if (this.playing) this.restartAutoplayBar();
      }
    };
    document.addEventListener('visibilitychange', this.onVisChange);

    this.addEventListener(
      'click',
      (e) => {
        if (Date.now() < this.suppressClickUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );

    this.addEventListener('click', (e) => this.handleDelegatedClick(e));

    if (this.panelEl) {
      this.panelEl.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') this.panelHover = true;
      });
      this.panelEl.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') {
          this.panelHover = false;
          if (this.playing) this.restartAutoplayBar();
        }
      });
      this.panelEl.addEventListener('click', (e) => {
        if (e.target instanceof Element && e.target.closest('button, a, input, select, label')) {
          this.engage();
        }
      });
      this.panelEl.addEventListener('change', (e) => {
        this.engage();
        const input = e.target instanceof Element ? e.target.closest('input[data-rw-option]') : null;
        if (input) {
          const card = input.closest('.rw__item');
          if (card) this.syncCardOptions(card, true);
        }
      });
      this.panelEl.addEventListener('pointerover', (e) => {
        if (e.pointerType !== 'mouse') return;
        const card = e.target instanceof Element ? e.target.closest('.rw__item') : null;
        if (card) this.hot(card.dataset.rwCard, false);
      });
      this.panelEl.addEventListener('pointerout', (e) => {
        if (e.pointerType !== 'mouse') return;
        const card = e.target instanceof Element ? e.target.closest('.rw__item') : null;
        if (card && e.relatedTarget instanceof Node && !card.contains(e.relatedTarget)) {
          this.clearHot();
        }
      });
    }

    this.stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.prev();
      }
    });

    this.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.isMobile && this.openSheet) {
          e.preventDefault();
          this.closePicker(this.openSheet, true);
        } else if (this.zoomed) {
          e.preventDefault();
          this.closeLightbox();
        }
      }
    });

    this.stage.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        const now = Date.now();
        if (now < this.wheelLockUntil) return;
        this.wheelAcc += e.deltaX;
        if (Math.abs(this.wheelAcc) > 45) {
          if (this.wheelAcc > 0) this.next();
          else this.prev();
          this.wheelAcc = 0;
          this.wheelLockUntil = now + 520;
        }
      },
      { passive: false }
    );

    let down = null;

    const endDrag = (e) => {
      if (!down || e.pointerId !== down.id) return;
      const d = down;
      down = null;

      if (d.active) {
        this.dragging = false;
        this.classList.remove('is-dragging');
        this.suppressClickUntil = Date.now() + 60;

        const first = d.samples[0] || { x: e.clientX, time: d.time };
        const last = d.samples[d.samples.length - 1] || { x: e.clientX, time: performance.now() };
        const dtMs = Math.max(1, last.time - first.time);
        const vx = (last.x - first.x) / dtMs;
        const dx = e.clientX - d.x;
        const from = Math.round(d.t);
        const sign = -1;

        if (this.isMobile) {
          if (Math.abs(dx) > 30 || Math.abs(vx) > 0.3) {
            this.moveTo(from + sign * (dx > 0 ? 1 : -1));
          } else {
            this.moveTo(from);
          }
        } else {
          let i = Math.round(this.target + (sign * vx * 160) / this.unit);
          if (i === from && Math.abs(vx) > 0.3) {
            i = from + sign * (vx > 0 ? 1 : -1);
          }
          i = clamp(i, from - 2, from + 2);
          this.moveTo(i);
        }
      }
    };

    this.stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.zoomed) return;
      if (e.target instanceof Element && e.target.closest('[data-rw-pin]')) return;
      down = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        t: this.target,
        time: performance.now(),
        active: false,
        abandoned: false,
        samples: [{ x: e.clientX, time: performance.now() }]
      };
    });

    this.stage.addEventListener('pointermove', (e) => {
      if (!down || e.pointerId !== down.id || down.abandoned) return;
      if (e.pointerType === 'mouse' && e.buttons === 0) {
        endDrag(e);
        return;
      }

      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;

      if (!down.active) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
          down.abandoned = true;
          down = null;
          return;
        }
        if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
          down.active = true;
          this.dragging = true;
          this.classList.add('is-dragging');
          this.setStill(false);
          try {
            this.stage.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        } else {
          return;
        }
      }

      const now = performance.now();
      down.samples.push({ x: e.clientX, time: now });
      if (down.samples.length > 6) down.samples.shift();

      this.target = down.t - dx / this.unit;
      this.kick();
    });

    this.stage.addEventListener('pointerup', endDrag);
    this.stage.addEventListener('pointercancel', endDrag);
  }
}

if (!customElements.get('runway-section')) {
  customElements.define('runway-section', RunwaySection);
}

class CatalogExplorer {
  constructor() {
    this.tabsEl = document.getElementById('catalog-tabs');
    this.searchEl = document.getElementById('catalog-search');
    this.sortEl = document.getElementById('catalog-sort');
    this.metaEl = document.getElementById('catalog-meta');
    this.gridEl = document.getElementById('catalog-grid');
    this.emptyEl = document.getElementById('catalog-empty');
    this.resetBtn = document.getElementById('catalog-reset');

    this.subEl = document.getElementById('catalog-sub');

    this.activeCategory = 'all';
    this.searchQuery = '';
    this.sortBy = 'featured';
    this.selectedColors = new Map();

    if (!this.gridEl || !this.tabsEl) return;
    this.refresh();
    this.bindEvents();
    subscribeTenantStore(() => this.refresh());
    subscribeLang(() => this.refresh());
  }

  refresh() {
    const liveItems = getLiveItems();
    const liveCats = getLiveCategories();
    if (!liveCats.some((c) => c.id === this.activeCategory)) {
      this.activeCategory = 'all';
    }
    if (this.subEl) {
      this.subEl.textContent = t('catalog.showing', {
        count: liveItems.length,
        total: liveItems.length
      });
    }
    if (this.searchEl) {
      this.searchEl.placeholder = t('catalog.searchPlaceholder');
      this.searchEl.setAttribute('aria-label', t('catalog.searchAria'));
    }
    if (this.resetBtn) {
      this.resetBtn.textContent = t('catalog.resetFilters');
    }
    this.renderTabs();
    this.renderGrid();
  }

  renderTabs() {
    this.tabsEl.innerHTML = '';
    for (const cat of getLiveCategories()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-tab';
      btn.setAttribute('role', 'tab');
      btn.dataset.cat = cat.id;
      btn.setAttribute('aria-selected', cat.id === this.activeCategory ? 'true' : 'false');
      btn.textContent = `${getLocalizedCategoryLabel(cat.id, cat.label)} (${cat.countLabel})`;
      btn.addEventListener('click', () => {
        this.activeCategory = cat.id;
        this.updateTabsState();
        this.renderGrid();
      });
      this.tabsEl.appendChild(btn);
    }
  }

  updateTabsState() {
    this.tabsEl.querySelectorAll('.cat-tab').forEach((btn) => {
      if (btn instanceof HTMLElement) {
        btn.setAttribute('aria-selected', btn.dataset.cat === this.activeCategory ? 'true' : 'false');
      }
    });
  }

  getFilteredItems() {
    const q = this.searchQuery.trim().toLowerCase();
    const lang = getLang();
    let list = getLiveItems().filter((item) => {
      if (this.activeCategory !== 'all' && item.category !== this.activeCategory) {
        return false;
      }
      if (!q) return true;
      const loc = getLocalizedProduct(item);
      const inText =
        item.name.toLowerCase().includes(q) ||
        (item.nameAr || '').toLowerCase().includes(q) ||
        (item.nameKu || '').toLowerCase().includes(q) ||
        loc.name.toLowerCase().includes(q) ||
        item.subCategory.toLowerCase().includes(q) ||
        loc.subCategory.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.descriptionAr || '').toLowerCase().includes(q) ||
        (item.descriptionKu || '').toLowerCase().includes(q) ||
        loc.description.toLowerCase().includes(q) ||
        item.colors.some(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            getLocalizedColorName(c.name, 'ar').toLowerCase().includes(q) ||
            getLocalizedColorName(c.name, 'ku').toLowerCase().includes(q)
        );
      return inText;
    });

    if (this.sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (this.sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (this.sortBy === 'name-asc') {
      list = [...list].sort((a, b) =>
        getLocalizedProduct(a, lang).name.localeCompare(getLocalizedProduct(b, lang).name, lang)
      );
    }
    return list;
  }

  renderGrid() {
    const liveItems = getLiveItems();
    const filtered = this.getFilteredItems();
    const activeCatObj = getLiveCategories().find((c) => c.id === this.activeCategory);
    const activeCatName = activeCatObj
      ? getLocalizedCategoryLabel(activeCatObj.id, activeCatObj.label)
      : t('nav.catalog');

    if (this.metaEl) {
      this.metaEl.textContent = `${t('catalog.showing', { count: filtered.length, total: liveItems.length })} · ${activeCatName}`;
    }

    if (!filtered.length) {
      this.gridEl.innerHTML = '';
      if (this.emptyEl) {
        const emptyP = this.emptyEl.querySelector('p');
        if (emptyP) {
          const q = this.searchQuery.trim();
          emptyP.textContent = q
            ? t('catalog.emptyTitle', { query: q })
            : t('catalog.emptyNoQuery');
        }
        this.emptyEl.hidden = false;
      }
      return;
    }

    if (this.emptyEl) this.emptyEl.hidden = true;

    const frag = document.createDocumentFragment();
    for (const item of filtered) {
      const loc = getLocalizedProduct(item);
      const anyStocked = item.variants.find((v) => isVariantStocked(v));
      const activeColor = this.selectedColors.get(item.id) || item.colors[0]?.name || '';
      const defaultSize = item.sizes[0] || 'One Size';
      const matchedVariant =
        item.variants.find(
          (v) => isVariantStocked(v) && v.o[0] === defaultSize && v.o[1] === activeColor
        ) ||
        item.variants.find((v) => isVariantStocked(v) && v.o[1] === activeColor) ||
        anyStocked;

      const card = document.createElement('article');
      card.className = 'cat-card' + (!anyStocked ? ' is-soldout' : '');

      const mediaBtn = document.createElement('button');
      mediaBtn.type = 'button';
      mediaBtn.className = 'cat-media';
      mediaBtn.setAttribute('aria-label', loc.name);
      mediaBtn.addEventListener('click', () => {
        productModal.open(item.id, { color: activeColor, size: matchedVariant?.o[0] || defaultSize });
      });

      const img = document.createElement('img');
      img.src = item.image;
      img.alt = loc.name;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 400;
      img.height = 500;
      mediaBtn.appendChild(img);

      if (!anyStocked) {
        const soldBadge = document.createElement('span');
        soldBadge.className = 'cat-badge is-soldout';
        soldBadge.textContent = t('common.soldOut');
        mediaBtn.appendChild(soldBadge);
      } else if (loc.badge) {
        const badge = document.createElement('span');
        badge.className = 'cat-badge';
        badge.textContent = loc.badge;
        mediaBtn.appendChild(badge);
      }

      card.appendChild(mediaBtn);

      const body = document.createElement('div');
      body.className = 'cat-body';

      const subRow = document.createElement('div');
      subRow.className = 'cat-sub-row';
      const subSpan = document.createElement('span');
      subSpan.textContent = `${loc.subCategory} · ${item.sku}`;
      subRow.appendChild(subSpan);
      body.appendChild(subRow);

      const titleBtn = document.createElement('button');
      titleBtn.type = 'button';
      titleBtn.className = 'cat-name';
      titleBtn.textContent = loc.name;
      titleBtn.addEventListener('click', () => {
        productModal.open(item.id, { color: activeColor, size: matchedVariant?.o[0] || defaultSize });
      });
      body.appendChild(titleBtn);

      const priceRow = document.createElement('div');
      priceRow.className = 'cat-price-row';
      const priceEl = document.createElement('span');
      priceEl.className = 'cat-price ltr-num';
      priceEl.textContent = money(item.price);
      const sizesEl = document.createElement('span');
      sizesEl.className = 'cat-sizes ltr-num';
      sizesEl.textContent =
        item.sizes.length > 1
          ? `${getLocalizedSizeLabel(item.sizes[0])}–${getLocalizedSizeLabel(item.sizes[item.sizes.length - 1])}`
          : getLocalizedSizeLabel(item.sizes[0] || '');
      priceRow.append(priceEl, sizesEl);
      body.appendChild(priceRow);

      const swatchesWrap = document.createElement('div');
      swatchesWrap.className = 'cat-swatches';
      for (const col of item.colors) {
        const locCol = getLocalizedColorName(col.name);
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'cat-dot' + (col.name === activeColor ? ' is-on' : '');
        dot.style.backgroundColor = col.hex;
        dot.title = locCol;
        dot.setAttribute('aria-label', `${loc.name} · ${locCol}`);
        dot.addEventListener('click', () => {
          this.selectedColors.set(item.id, col.name);
          this.renderGrid();
        });
        swatchesWrap.appendChild(dot);
      }
      const colLabel = document.createElement('span');
      colLabel.className = 'cat-color-text';
      colLabel.textContent = getLocalizedColorName(activeColor);
      swatchesWrap.appendChild(colLabel);
      body.appendChild(swatchesWrap);

      const actions = document.createElement('div');
      actions.className = 'cat-actions';

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'cat-btn-sec';
      selectBtn.textContent = t('common.select');
      selectBtn.addEventListener('click', () => {
        productModal.open(item.id, { color: activeColor, size: matchedVariant?.o[0] || defaultSize });
      });

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'cat-btn-pri';
      const quickSize = matchedVariant?.o[0] || defaultSize;
      const quickSizeLoc = getLocalizedSizeLabel(quickSize);
      const defaultAddLabel = matchedVariant ? `${t('common.add')} (${quickSizeLoc})` : t('common.soldOut');
      addBtn.disabled = !matchedVariant;
      addBtn.textContent = defaultAddLabel;
      addBtn.addEventListener('click', () => {
        if (!matchedVariant) return;
        try {
          bag.add([{ id: matchedVariant.id, quantity: 1 }]);
          addBtn.textContent = t('runway.itemAdded');
          window.setTimeout(() => {
            addBtn.textContent = `${t('common.add')} (${quickSizeLoc})`;
          }, 1200);
        } catch (err) {
          bag.toast(err && err.message ? err.message : t('common.soldOut'));
        }
      });

      actions.append(selectBtn, addBtn);
      body.appendChild(actions);

      card.appendChild(body);
      frag.appendChild(card);
    }

    this.gridEl.innerHTML = '';
    this.gridEl.appendChild(frag);
  }

  bindEvents() {
    if (this.searchEl) {
      this.searchEl.addEventListener('input', () => {
        this.searchQuery = this.searchEl.value;
        this.renderGrid();
      });
    }
    if (this.sortEl) {
      this.sortEl.addEventListener('change', () => {
        this.sortBy = this.sortEl.value;
        this.renderGrid();
      });
    }
    if (this.resetBtn) {
      this.resetBtn.addEventListener('click', () => {
        this.activeCategory = 'all';
        this.searchQuery = '';
        this.sortBy = 'featured';
        if (this.searchEl) this.searchEl.value = '';
        if (this.sortEl) this.sortEl.value = 'featured';
        this.updateTabsState();
        this.renderGrid();
      });
    }
    document.addEventListener('click', (e) => {
      const jump = e.target instanceof Element ? e.target.closest('[data-cat-jump]') : null;
      if (!jump) return;
      const cat = jump.getAttribute('data-cat-jump') || 'all';
      if (getLiveCategories().some((c) => c.id === cat)) {
        this.activeCategory = cat;
        this.updateTabsState();
        this.renderGrid();
      }
    });
  }
}

new CatalogExplorer();

const runwayEl = document.querySelector('runway-section');
const cinemaIntro = new CinematicIntro({
  onBeforeShowroom: () => {
    if (productModal.dialog?.open) productModal.dialog.close();
    if (bag.dialog?.open) bag.dialog.close();
    customizeModal.close();
    runwayEl?.prepareForIntro?.();
  },
  onShowroomReveal: () => {
    runwayEl?.enterShowroom?.();
  }
});

function populateGovernoratesSelect() {
  const sel = document.getElementById('co-gov');
  if (!(sel instanceof HTMLSelectElement)) return;
  const lang = getLang();
  const prev = sel.value;
  sel.innerHTML = '';
  const placeholderOpt = document.createElement('option');
  placeholderOpt.value = '';
  placeholderOpt.textContent = t('bag.govSelect', undefined, lang);
  sel.appendChild(placeholderOpt);
  for (const gov of IRAQ_GOVERNORATES) {
    const opt = document.createElement('option');
    opt.value = gov.value;
    opt.textContent = lang === 'en' ? gov.en : `${gov[lang]} (${gov.en})`;
    sel.appendChild(opt);
  }
  if (prev) sel.value = prev;
}

function applyStaticTranslations() {
  const lang = getLang();
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key, undefined, lang);
  });

  const openBagBtn = document.getElementById('open-bag');
  if (openBagBtn) openBagBtn.setAttribute('aria-label', t('nav.openBag', undefined, lang));

  document.querySelectorAll('[data-replay-intro]').forEach((el) => {
    el.setAttribute('title', t('nav.replayIntroTitle', undefined, lang));
  });

  if (runwayEl) {
    runwayEl.setAttribute('data-msg-soldout', t('common.soldOut', undefined, lang));
    runwayEl.setAttribute('data-msg-error', t('portal.requestFailed', { status: '400' }, lang));
    const custSpan = runwayEl.querySelector('.rw__customize-btn span');
    if (custSpan) custSpan.textContent = t('runway.customizeLook', undefined, lang);
    const panelTitle = runwayEl.querySelector('.rw__panel-title');
    if (panelTitle) panelTitle.textContent = t('runway.shopThisLook', undefined, lang);
    const lbHint = runwayEl.querySelector('.rw__lb-hint');
    if (lbHint) lbHint.textContent = t('runway.tapHotspots', undefined, lang);
    const lbEl = runwayEl.querySelector('[data-rw-lb]');
    if (lbEl) lbEl.setAttribute('data-word', t('runway.viewPrefix', undefined, lang));
    const prevBtn = runwayEl.querySelector('[data-rw-prev]');
    if (prevBtn) prevBtn.setAttribute('aria-label', t('runway.prev', undefined, lang));
    const nextBtn = runwayEl.querySelector('[data-rw-next]');
    if (nextBtn) nextBtn.setAttribute('aria-label', t('runway.next', undefined, lang));
    const zoomClose = runwayEl.querySelector('[data-rw-zoom-close]');
    if (zoomClose) zoomClose.setAttribute('aria-label', t('common.close', undefined, lang));
  }

  const catKicker = document.querySelector('#catalog .cat-kicker');
  if (catKicker) catKicker.textContent = t('catalog.eyebrow', undefined, lang);
  const backRunway = document.querySelector('#catalog .cat-back-runway');
  if (backRunway) backRunway.textContent = t('nav.runway', undefined, lang);

  const sortSel = document.getElementById('catalog-sort');
  if (sortSel instanceof HTMLSelectElement) {
    sortSel.setAttribute('aria-label', t('catalog.sortAria', undefined, lang));
    const optMap = {
      featured: 'catalog.sortFeatured',
      'price-asc': 'catalog.sortPriceAsc',
      'price-desc': 'catalog.sortPriceDesc',
      'name-asc': 'catalog.sortNameAsc'
    };
    Array.from(sortSel.options).forEach((opt) => {
      const k = optMap[opt.value];
      if (k) opt.textContent = t(k, undefined, lang);
    });
  }

  const unavailTitle = document.getElementById('store-unavail-title');
  if (unavailTitle) unavailTitle.textContent = t('store.unavailableBanner', { slug: getActiveShopSlug() }, lang);
  const unavailHome = document.querySelector('#store-unavailable-banner a.cat-btn-pri');
  if (unavailHome) unavailHome.textContent = t('common.backToStorefront', undefined, lang);
  const unavailBrowse = document.getElementById('store-unavail-browse');
  if (unavailBrowse) unavailBrowse.textContent = t('store.viewActiveShops', undefined, lang);

  // Footer labels & links
  const footerCells = document.querySelectorAll('#store-footer .store-footer-cell dt');
  if (footerCells[0]) footerCells[0].textContent = t('owner.locationEn', undefined, lang).replace(/\s*\(English\)/i, '');
  if (footerCells[1]) footerCells[1].textContent = t('conf.phone', undefined, lang);
  if (footerCells[2]) footerCells[2].textContent = t('bag.shippingTitle', undefined, lang);
  if (footerCells[3]) footerCells[3].textContent = t('owner.tabOrders', undefined, lang);
  const footerCellsDd = document.querySelectorAll('#store-footer .store-footer-cell dd');
  if (footerCellsDd[3]) footerCellsDd[3].textContent = t('bag.deliverySummary', undefined, lang);
  const footerReplay = document.querySelector('#store-footer [data-replay-intro]');
  if (footerReplay) footerReplay.textContent = t('nav.replayIntro', undefined, lang);
  const footerStoresBtn = document.getElementById('footer-stores-btn');
  if (footerStoresBtn) footerStoresBtn.textContent = t('store.viewActiveShops', undefined, lang);

  // Header & Settings panel
  const settingsBtn = document.getElementById('open-settings-btn');
  if (settingsBtn) {
    const label = t('nav.settings', undefined, lang);
    settingsBtn.setAttribute('aria-label', label);
    settingsBtn.setAttribute('title', label);
  }
  const setTextById = (id, key) => {
    const el = document.getElementById(id);
    if (el) el.textContent = t(key, undefined, lang);
  };
  setTextById('settings-dialog-title', 'settings.title');
  setTextById('settings-lang-title', 'settings.languageTitle');
  setTextById('settings-lang-desc', 'settings.languageDesc');
  setTextById('settings-access-title', 'settings.accessTitle');
  setTextById('settings-owner-title', 'settings.ownerLogin');
  setTextById('settings-owner-desc', 'settings.ownerLoginDesc');
  setTextById('settings-platform-title', 'settings.platformLogin');
  setTextById('settings-platform-desc', 'settings.platformLoginDesc');
  setTextById('settings-security-note', 'settings.securityNote');
  const closeSettingsEl = document.getElementById('close-settings-dialog');
  if (closeSettingsEl) closeSettingsEl.setAttribute('aria-label', t('common.close', undefined, lang));

  // Product modal labels
  const pdClose = document.getElementById('pd-close');
  if (pdClose) pdClose.setAttribute('aria-label', t('common.close', undefined, lang));
  const pdColorLegend = document.querySelector('#pd-colors-wrap legend');
  if (pdColorLegend) {
    const val = document.getElementById('pd-color-name')?.textContent || '';
    pdColorLegend.innerHTML = `${escapeHtml(t('pd.selectColor', undefined, lang))} <span id="pd-color-name">${escapeHtml(val)}</span>`;
    productModal.colorNameEl = document.getElementById('pd-color-name');
  }
  const pdSizeLegend = document.getElementById('pd-size-legend');
  if (pdSizeLegend) {
    const val = document.getElementById('pd-size-name')?.textContent || '';
    pdSizeLegend.innerHTML = `${escapeHtml(t('pd.selectSize', undefined, lang))} <span id="pd-size-name">${escapeHtml(val)}</span>`;
    productModal.sizeNameEl = document.getElementById('pd-size-name');
  }

  // Bag & Checkout labels
  const closeBag = document.getElementById('close-bag');
  if (closeBag) closeBag.setAttribute('aria-label', t('common.close', undefined, lang));
  const clearBag = document.getElementById('clear-bag');
  if (clearBag) clearBag.textContent = t('common.delete', undefined, lang);
  const delivNote = document.querySelector('.bag-delivery-note');
  if (delivNote) delivNote.textContent = t('bag.deliverySummary', undefined, lang);
  const coHead = document.getElementById('checkout-heading');
  if (coHead) coHead.textContent = t('bag.shippingTitle', undefined, lang);

  const labelFor = (id, key) => {
    const lbl = document.querySelector(`label[for="${id}"]`);
    if (lbl) lbl.textContent = t(key, undefined, lang);
  };
  labelFor('co-name', 'bag.fullName');
  labelFor('co-phone', 'bag.phone');
  labelFor('co-gov', 'bag.gov');
  labelFor('co-city', 'bag.city');
  labelFor('co-address', 'bag.address');
  labelFor('co-notes', 'bag.notes');

  const setPlaceholder = (id, key) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('placeholder', t(key, undefined, lang));
  };
  setPlaceholder('co-name', 'bag.fullNamePlaceholder');
  setPlaceholder('co-phone', 'bag.phonePlaceholder');
  setPlaceholder('co-city', 'bag.cityPlaceholder');
  setPlaceholder('co-address', 'bag.addressPlaceholder');
  setPlaceholder('co-notes', 'bag.notesPlaceholder');
  populateGovernoratesSelect();

  const placeBtn = document.getElementById('place-order-btn');
  if (placeBtn && !bag.isSubmitting) placeBtn.textContent = t('bag.submitOrder', undefined, lang);
  const waBtn = document.getElementById('whatsapp-order-btn');
  if (waBtn) waBtn.textContent = t('bag.whatsappOrder', undefined, lang);
  const waHint = document.querySelector('.bag-wa-hint');
  if (waHint) waHint.textContent = t('bag.deliverySummary', undefined, lang);

  const confKicker = document.querySelector('.bag-conf-kicker');
  if (confKicker) confKicker.textContent = t('conf.title', undefined, lang);
  const confCont = document.getElementById('conf-continue-btn');
  if (confCont) confCont.textContent = t('conf.continue', undefined, lang);
  const confWa = document.getElementById('conf-whatsapp-link');
  if (confWa) confWa.textContent = t('bag.whatsappOrder', undefined, lang);

  // Stores directory modal
  const stTitle = document.getElementById('stores-dialog-title');
  if (stTitle) stTitle.textContent = t('store.directoryTitle', undefined, lang);
  const stSub = document.querySelector('#stores-dialog .stores-sub');
  if (stSub) stSub.textContent = t('store.directoryDesc', undefined, lang);
  const stClose = document.getElementById('close-stores-dialog');
  if (stClose) stClose.setAttribute('aria-label', t('common.close', undefined, lang));
}

function applyStoreChrome() {
  const info = getLiveStoreInfo();
  const locStore = getLocalizedStoreInfo(info);
  const lang = getLang();
  const err = getStorefrontError();

  const rtlBrand =
    lang === 'ku' && locStore.kurdishName
      ? locStore.kurdishName
      : locStore.arabicName || '';

  document.title = `${locStore.displayTitle} — ${t('nav.runway', undefined, lang)}`;

  const brandWordmark = document.getElementById('hdr-brand-wordmark');
  if (brandWordmark) {
    brandWordmark.innerHTML = rtlBrand
      ? `${escapeHtml(locStore.name)} <span class="brand-sep" aria-hidden="true">|</span> <span dir="rtl" lang="${lang === 'ku' ? 'ku' : 'ar'}">${escapeHtml(rtlBrand)}</span>`
      : escapeHtml(locStore.name);
  }

  const rwTitle = document.querySelector('.rw__title');
  if (rwTitle) rwTitle.textContent = locStore.heroTitle || '';

  const rwSub = document.querySelector('.rw__sub');
  if (rwSub) rwSub.textContent = locStore.heroSubtitle || locStore.tagline || '';

  const catTitle = document.getElementById('catalog-title');
  if (catTitle) {
    catTitle.textContent =
      lang === 'en' ? `${locStore.name} Collection` : `${t('catalog.title')} · ${locStore.name}`;
  }

  const footerTitle = document.getElementById('store-footer-title');
  if (footerTitle) {
    footerTitle.innerHTML = rtlBrand
      ? `${escapeHtml(locStore.name)} <span class="brand-sep" aria-hidden="true">|</span> <span dir="rtl" lang="${lang === 'ku' ? 'ku' : 'ar'}">${escapeHtml(rtlBrand)}</span>`
      : escapeHtml(locStore.name);
  }

  const footerDesc = document.getElementById('store-footer-desc');
  if (footerDesc) footerDesc.textContent = locStore.tagline || locStore.heroSubtitle || '';

  const footerLoc = document.getElementById('store-footer-location');
  if (footerLoc) footerLoc.textContent = locStore.location || '';

  const footerPhones = document.getElementById('store-footer-phones');
  if (footerPhones) {
    footerPhones.innerHTML = (info.phones || [])
      .map((ph) => `<a href="tel:${escapeHtml(ph.replace(/\s+/g, ''))}">${escapeHtml(ph)}</a>`)
      .join(' · ') || '—';
  }

  const footerDelivery = document.getElementById('store-footer-delivery');
  if (footerDelivery) footerDelivery.textContent = locStore.deliveryNote || '';

  const bagTitle = document.getElementById('bag-dialog-title');
  if (bagTitle) {
    bagTitle.innerHTML = rtlBrand
      ? `${escapeHtml(locStore.name)} | <span dir="rtl" lang="${lang === 'ku' ? 'ku' : 'ar'}">${escapeHtml(rtlBrand)}</span> — ${escapeHtml(t('bag.title'))}`
      : `${escapeHtml(locStore.name)} — ${escapeHtml(t('bag.title'))}`;
  }

  const bagStoreInfo = document.getElementById('store-info');
  if (bagStoreInfo) {
    const phonesHtml = (info.phones || [])
      .map((ph) => `<a href="tel:${escapeHtml(ph.replace(/\s+/g, ''))}">${escapeHtml(ph)}</a>`)
      .join(' · ');
    bagStoreInfo.innerHTML = `
      <p><strong>${escapeHtml(locStore.name)}:</strong> ${escapeHtml(locStore.location)}</p>
      <p>${escapeHtml(locStore.deliveryNote)}${phonesHtml ? ` · <span class="ltr-num">${phonesHtml}</span>` : ''}</p>
    `;
  }

  const pdNote = document.querySelector('.pd-store-note');
  if (pdNote) {
    const firstPhone = (info.phones && info.phones[0]) || '07732517586';
    pdNote.innerHTML = `${escapeHtml(locStore.location)} · <a href="tel:${escapeHtml(firstPhone.replace(/\s+/g, ''))}">${escapeHtml(firstPhone)}</a>`;
  }

  const unavailBanner = document.getElementById('store-unavailable-banner');
  const unavailMsg = document.getElementById('store-unavail-msg');
  const runwaySection = document.getElementById('runway');
  const catalogSection = document.getElementById('catalog');
  if (unavailBanner && unavailMsg && runwaySection && catalogSection) {
    if (err) {
      unavailBanner.hidden = false;
      unavailMsg.textContent = translateApiError(err);
      runwaySection.hidden = true;
      catalogSection.hidden = true;
    } else {
      unavailBanner.hidden = true;
      runwaySection.hidden = false;
      catalogSection.hidden = false;
    }
  }
}

subscribeTenantStore(applyStoreChrome);

// Stores Directory Modal
const storesDialog = document.getElementById('stores-dialog');
const storesListEl = document.getElementById('stores-directory-list');
const closeStoresBtn = document.getElementById('close-stores-dialog');

async function openStoresDirectory() {
  if (!storesDialog || !storesListEl) return;
  storesListEl.innerHTML = `<p class="bag-note">${escapeHtml(t('common.loading'))}</p>`;
  if (!storesDialog.open) storesDialog.showModal();
  const stores = await fetchActiveStoreDirectory();
  if (!stores.length) {
    storesListEl.innerHTML = `<p class="bag-note">${escapeHtml(t('store.noneActive'))}</p>`;
    return;
  }
  const activeSlug = getActiveShopSlug();
  storesListEl.innerHTML = stores
    .map((s) => {
      const path = s.isFlagship ? '/' : `/s/${s.slug}`;
      const isCurrent = s.slug === activeSlug;
      const locStore = getLocalizedStoreInfo(s);
      return `
        <div class="stores-row${isCurrent ? ' is-current' : ''}">
          <div>
            <strong>${escapeHtml(locStore.displayTitle)}</strong>
            <p>${escapeHtml(locStore.location || '')}</p>
          </div>
          <button type="button" class="cat-btn-pri" data-switch-store="${escapeHtml(path)}">${escapeHtml(isCurrent ? t('common.selected') : t('store.visitStorefront'))}</button>
        </div>
      `;
    })
    .join('');
}

subscribeLang(() => {
  applyStaticTranslations();
  applyStoreChrome();
  bag.render();
  if (bag.dialog?.open && bag.confEl && !bag.confEl.hidden && bag.lastConfirmedOrder) {
    bag.renderConfirmation(bag.lastConfirmedOrder);
  }
  productModal.refreshIfOpen();
  if (storesDialog?.open) {
    void openStoresDirectory();
  }
});

applyStaticTranslations();

document.getElementById('open-stores-btn')?.addEventListener('click', openStoresDirectory);
document.getElementById('footer-stores-btn')?.addEventListener('click', openStoresDirectory);
document.getElementById('store-unavail-browse')?.addEventListener('click', openStoresDirectory);
closeStoresBtn?.addEventListener('click', () => storesDialog?.close());
storesDialog?.addEventListener('click', (e) => {
  if (e.target === storesDialog) storesDialog.close();
  const btn = e.target instanceof Element ? e.target.closest('[data-switch-store]') : null;
  if (btn) {
    const path = btn.getAttribute('data-switch-store') || '/';
    storesDialog.close();
    navigateTo(path);
  }
});

// Settings Panel Modal (Language Preferences + Protected Admin Logins)
const settingsDialog = document.getElementById('settings-dialog');
const openSettingsBtn = document.getElementById('open-settings-btn');
const closeSettingsBtn = document.getElementById('close-settings-dialog');

openSettingsBtn?.addEventListener('click', () => {
  if (settingsDialog && !settingsDialog.open) {
    settingsDialog.showModal();
  }
});
closeSettingsBtn?.addEventListener('click', () => settingsDialog?.close());
settingsDialog?.addEventListener('click', (e) => {
  if (e.target === settingsDialog) {
    settingsDialog.close();
    return;
  }
  const navBtn = e.target instanceof Element ? e.target.closest('[data-settings-nav]') : null;
  if (navBtn) {
    const targetPath = navBtn.getAttribute('data-settings-nav') || '/';
    settingsDialog.close();
    navigateTo(targetPath);
  }
});

// Client SPA Router (/, /s/:shopSlug, /owner, /platform)
const siteHeaderEl = document.getElementById('site-header');
const storefrontMainEl = document.getElementById('storefront-main');
const portalRootEl = document.getElementById('portal-root');

let activePortal = null;
const ownerPortal = portalRootEl
  ? new OwnerPortal(portalRootEl, {
      onNavigate: (path) => navigateTo(path),
      onToast: (msg) => bag.toast(msg)
    })
  : null;
const platformPortal = portalRootEl
  ? new PlatformPortal(portalRootEl, {
      onNavigate: (path) => navigateTo(path),
      onToast: (msg) => bag.toast(msg)
    })
  : null;

function isPortalRoute(pathname) {
  return (
    pathname === '/owner' ||
    pathname.startsWith('/owner/') ||
    pathname === '/platform' ||
    pathname.startsWith('/platform/')
  );
}

async function applyRoute(pathname) {
  if (productModal.dialog?.open) productModal.dialog.close();
  if (bag.dialog?.open) bag.dialog.close();
  if (storesDialog?.open) storesDialog.close();
  if (settingsDialog?.open) settingsDialog.close();
  customizeModal.close();

  if (pathname === '/owner' || pathname.startsWith('/owner/')) {
    document.documentElement.classList.remove('intro-pending', 'intro-active');
    const introOverlay = document.getElementById('cinema-intro');
    if (introOverlay) introOverlay.hidden = true;
    if (siteHeaderEl) siteHeaderEl.hidden = true;
    if (storefrontMainEl) storefrontMainEl.hidden = true;
    if (portalRootEl) portalRootEl.hidden = false;
    if (activePortal && activePortal !== ownerPortal) activePortal.unmount();
    activePortal = ownerPortal;
    await ownerPortal?.mount();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  if (pathname === '/platform' || pathname.startsWith('/platform/')) {
    document.documentElement.classList.remove('intro-pending', 'intro-active');
    const introOverlay = document.getElementById('cinema-intro');
    if (introOverlay) introOverlay.hidden = true;
    if (siteHeaderEl) siteHeaderEl.hidden = true;
    if (storefrontMainEl) storefrontMainEl.hidden = true;
    if (portalRootEl) portalRootEl.hidden = false;
    if (activePortal && activePortal !== platformPortal) activePortal.unmount();
    activePortal = platformPortal;
    await platformPortal?.mount();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  if (activePortal) {
    activePortal.unmount();
    activePortal = null;
  }
  if (portalRootEl) portalRootEl.hidden = true;
  if (siteHeaderEl) siteHeaderEl.hidden = false;
  if (storefrontMainEl) storefrontMainEl.hidden = false;

  const targetSlug = resolveStoreSlugFromPath(pathname);
  await loadStorefront(targetSlug);
  applyStoreChrome();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function navigateTo(path) {
  const nextUrl = new URL(path, window.location.origin);
  if (nextUrl.pathname !== window.location.pathname) {
    window.history.pushState({}, '', nextUrl.pathname + nextUrl.search);
  }
  void applyRoute(nextUrl.pathname);
}

document.addEventListener('click', (e) => {
  const link = e.target instanceof Element ? e.target.closest('[data-spa-link]') : null;
  if (!link) return;
  e.preventDefault();
  const path = link.getAttribute('data-spa-link') || '/';
  navigateTo(path);
});

window.addEventListener('popstate', () => {
  void applyRoute(window.location.pathname);
});

if (!isPortalRoute(window.location.pathname) && cinemaIntro.shouldAutoPlay()) {
  cinemaIntro.start(false);
} else {
  document.documentElement.classList.remove('intro-pending', 'intro-active');
  const introOverlay = document.getElementById('cinema-intro');
  if (introOverlay) introOverlay.hidden = true;
}

void applyRoute(window.location.pathname);
