import {
  formatPrice,
  getLang,
  getLocalizedCategoryLabel,
  getLocalizedColorName,
  getLocalizedGovernorate,
  getLocalizedOrderStatus,
  getLocalizedProduct,
  getLocalizedSizeLabel,
  getLocalizedStoreInfo,
  renderLanguageSwitcherHtml,
  subscribeLang,
  t,
  translateApiError
} from '../i18n/index.ts';

type OwnerTab = 'overview' | 'products' | 'inventory' | 'orders' | 'customers' | 'runway' | 'settings';

interface OwnerProfile {
  accountId: number;
  username: string;
  displayName: string;
  shopId: number;
  shopSlug: string;
  shopName: string;
  shopArabicName: string;
}

interface OwnerShopInfo {
  id: number;
  slug: string;
  name: string;
  arabicName: string;
  kurdishName?: string;
  status: string;
  tagline: string;
  taglineAr?: string;
  taglineKu?: string;
  heroTitle: string;
  heroTitleAr?: string;
  heroTitleKu?: string;
  heroSubtitle: string;
  heroSubtitleAr?: string;
  heroSubtitleKu?: string;
  location: string;
  locationAr?: string;
  locationKu?: string;
  deliveryNote: string;
  deliveryNoteAr?: string;
  deliveryNoteKu?: string;
  phones: string[];
  whatsappNumber: string;
  orderEmail: string;
  currency: string;
}

interface OwnerOverview {
  totalProducts: number;
  publishedProducts: number;
  totalVariants: number;
  lowStockVariants: number;
  outOfStockVariants: number;
  totalOrders: number;
  totalCustomers: number;
  totalRevenue: number;
  totalTrackedCost: number;
  estimatedProfit: number | null;
}

interface OwnerVariant {
  id?: number;
  sizeLabel: string;
  colorName: string;
  colorHex: string;
  variantSku?: string;
  stockQty: number;
  isAvailable: boolean;
}

interface OwnerProductImage {
  id?: number;
  url: string;
  colorName: string;
  altText?: string;
  isPrimary?: boolean;
}

interface OwnerProduct {
  id: number;
  slug: string;
  sku: string;
  name: string;
  nameAr?: string;
  nameKu?: string;
  categorySlug: string;
  subCategory: string;
  badge: string;
  description: string;
  descriptionAr?: string;
  descriptionKu?: string;
  sellingPrice: number;
  wholesaleCost: number | null;
  primaryImageUrl: string;
  images: OwnerProductImage[];
  variants: OwnerVariant[];
  isAvailable: boolean;
  publicationStatus: 'published' | 'draft' | 'archived';
  totalStock: number;
}

interface OwnerOrder {
  id: number;
  orderNumber: string;
  status: 'pending' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';
  customerFullName: string;
  customerPhone: string;
  governorate: string;
  city: string;
  address: string;
  notes: string;
  totalQuantity: number;
  totalAmount: number;
  totalCost: number | null;
  baghdadTime: string;
  emailDelivered: boolean;
  createdAt: string;
  items: Array<{
    id: number;
    sku: string;
    productName: string;
    sizeLabel: string;
    colorName: string;
    quantity: number;
    unitPrice: number;
    unitCost: number | null;
    lineTotal: number;
  }>;
}

interface OwnerCustomer {
  id: number;
  fullName: string;
  phone: string;
  governorate: string;
  city: string;
  lastAddress: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string;
}

interface OwnerRunwayModel {
  id: number;
  modelIndex: number;
  code: string;
  name: string;
  subtitle: string;
  description: string;
  image640Url: string;
  image1080Url: string;
}

interface OwnerRunwayPin {
  id: number;
  runwayModelId: number;
  productId: number;
  pinNumber: number;
  posX: number;
  posY: number;
}

interface OwnerRenderAsset {
  id: number;
  productId: number;
  runwayModelId: number | null;
  colorName: string;
  assetType: string;
  assetUrl: string;
  secondaryUrl: string;
  caption: string;
  status: string;
}

const fmtMoney = (n: number, currency = 'IQD') =>
  formatPrice(Number.isFinite(n) ? n : 0, getLang(), currency);

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export class OwnerPortal {
  private root: HTMLElement;
  private onNavigate: (path: string) => void;
  private onToast: (msg: string) => void;

  // Keep bearer token strictly in memory (cookie handles persistence across refreshes)
  private sessionToken = '';
  private owner: OwnerProfile | null = null;
  private shop: OwnerShopInfo | null = null;
  private activeTab: OwnerTab = 'overview';
  private loading = true;
  private mounted = false;
  private bannerError = '';

  private overview: OwnerOverview | null = null;
  private categories: Array<{ slug: string; label: string }> = [];
  private products: OwnerProduct[] = [];
  private orders: OwnerOrder[] = [];
  private customers: OwnerCustomer[] = [];
  private runwayModels: OwnerRunwayModel[] = [];
  private runwayPins: OwnerRunwayPin[] = [];
  private renderAssets: OwnerRenderAsset[] = [];

  private productSearch = '';
  private productCategoryFilter = 'all';
  private inventoryFilter: 'all' | 'low' | 'out' = 'all';
  private editingProduct: Partial<OwnerProduct> | null = null;
  private editingVariants: OwnerVariant[] = [];
  private editingImages: OwnerProductImage[] = [];

  constructor(
    root: HTMLElement,
    opts: { onNavigate: (path: string) => void; onToast: (msg: string) => void }
  ) {
    this.root = root;
    this.onNavigate = opts.onNavigate;
    this.onToast = opts.onToast;
    this.bindRootEvents();
    subscribeLang(() => {
      if (this.mounted) {
        this.render();
      }
    });
  }

  private async ownerFetch(url: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('X-Requested-With', 'HaisenApp');
    if (this.sessionToken) {
      headers.set('Authorization', `Bearer ${this.sessionToken}`);
    }
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(url, {
      ...init,
      credentials: 'include',
      headers
    });
  }

  public async mount() {
    this.mounted = true;
    this.loading = true;
    this.bannerError = '';
    this.render();

    try {
      const res = await this.ownerFetch('/api/owner/me', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { owner: OwnerProfile; shop: OwnerShopInfo };
        this.owner = data.owner;
        this.shop = data.shop;
        await this.loadAllOwnerData();
      } else {
        this.owner = null;
        this.shop = null;
      }
    } catch {
      this.owner = null;
      this.shop = null;
    } finally {
      this.loading = false;
      if (this.mounted) this.render();
    }
  }

  public unmount() {
    this.mounted = false;
    this.root.innerHTML = '';
  }

  private async loadAllOwnerData() {
    const [ovRes, prodRes, ordRes, custRes, rwRes] = await Promise.all([
      this.ownerFetch('/api/owner/overview', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/products', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/orders', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/customers', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/runway', { cache: 'no-store' })
    ]);

    if (ovRes.ok) {
      const d = (await ovRes.json()) as { overview: OwnerOverview };
      this.overview = d.overview;
    }
    if (prodRes.ok) {
      const d = (await prodRes.json()) as {
        categories: Array<{ slug: string; label: string }>;
        products: OwnerProduct[];
      };
      this.categories = d.categories || [];
      this.products = d.products || [];
    }
    if (ordRes.ok) {
      const d = (await ordRes.json()) as { orders: OwnerOrder[] };
      this.orders = d.orders || [];
    }
    if (custRes.ok) {
      const d = (await custRes.json()) as { customers: OwnerCustomer[] };
      this.customers = d.customers || [];
    }
    if (rwRes.ok) {
      const d = (await rwRes.json()) as {
        models: OwnerRunwayModel[];
        pins: OwnerRunwayPin[];
        renderAssets: OwnerRenderAsset[];
      };
      this.runwayModels = d.models || [];
      this.runwayPins = d.pins || [];
      this.renderAssets = d.renderAssets || [];
    }
  }

  private async handleLoginSubmit(form: HTMLFormElement) {
    const fd = new FormData(form);
    const username = String(fd.get('username') || '').trim();
    const password = String(fd.get('password') || '');
    this.bannerError = '';
    const btn = form.querySelector('button[type="submit"]') as HTMLButtonElement | null;
    if (btn) {
      btn.disabled = true;
      btn.textContent = t('owner.signingIn');
    }

    try {
      const res = await this.ownerFetch('/api/owner/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        owner?: OwnerProfile;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.owner) {
        this.bannerError = translateApiError(data.error || 'Invalid username or password.');
        this.render();
        return;
      }
      this.sessionToken = data.token || '';
      this.owner = data.owner;
      const meRes = await this.ownerFetch('/api/owner/me', { cache: 'no-store' });
      if (meRes.ok) {
        const me = (await meRes.json()) as { shop: OwnerShopInfo };
        this.shop = me.shop;
      }
      await this.loadAllOwnerData();
      this.render();
      const locShop = getLocalizedStoreInfo(
        this.shop || { slug: this.owner.shopSlug, name: this.owner.shopName, arabicName: this.owner.shopArabicName }
      );
      this.onToast(locShop.displayTitle);
    } catch {
      this.bannerError = t('portal.requestFailed', { status: 'Network' });
      this.render();
    }
  }

  private async handleLogout() {
    try {
      await this.ownerFetch('/api/owner/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    this.sessionToken = '';
    this.owner = null;
    this.shop = null;
    this.products = [];
    this.orders = [];
    this.customers = [];
    this.render();
  }

  private openProductEditor(product: OwnerProduct | null) {
    if (product) {
      const loc = getLocalizedProduct({ ...product, id: product.slug }, getLang());
      this.editingProduct = {
        ...product,
        nameAr: product.nameAr || (getLang() === 'ar' ? loc.name : ''),
        nameKu: product.nameKu || (getLang() === 'ku' ? loc.name : ''),
        descriptionAr: product.descriptionAr || '',
        descriptionKu: product.descriptionKu || ''
      };
      this.editingVariants = product.variants.map((v) => ({ ...v }));
      this.editingImages =
        product.images.length > 0
          ? product.images.map((im) => ({ ...im }))
          : [{ url: product.primaryImageUrl, colorName: '' }];
    } else {
      this.editingProduct = {
        name: '',
        nameAr: '',
        nameKu: '',
        sku: '',
        categorySlug: this.categories[0]?.slug || 'jackets',
        subCategory: 'Menswear',
        badge: '',
        description: '',
        descriptionAr: '',
        descriptionKu: '',
        sellingPrice: 0,
        wholesaleCost: null,
        publicationStatus: 'published',
        isAvailable: true
      };
      this.editingVariants = [
        { sizeLabel: 'M', colorName: 'Black', colorHex: '#18181b', stockQty: 10, isAvailable: true },
        { sizeLabel: 'L', colorName: 'Black', colorHex: '#18181b', stockQty: 10, isAvailable: true }
      ];
      this.editingImages = [];
    }
    this.render();
  }

  private async uploadDeviceImages(files: FileList): Promise<string[]> {
    const urls: string[] = [];
    for (const file of Array.from(files).slice(0, 6)) {
      const dataUrl = await readImageFileAsDataUrl(file);
      const res = await this.ownerFetch('/api/owner/media', {
        method: 'POST',
        body: JSON.stringify({ dataUrl })
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(translateApiError(data.error));
      }
      urls.push(data.url);
    }
    return urls;
  }

  private async saveProductForm(form: HTMLFormElement) {
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const nameAr = String(fd.get('nameAr') || '').trim();
    const nameKu = String(fd.get('nameKu') || '').trim();
    const sku = String(fd.get('sku') || '').trim();
    const categorySlug = String(fd.get('categorySlug') || 'jackets').trim();
    const subCategory = String(fd.get('subCategory') || '').trim();
    const badge = String(fd.get('badge') || '').trim();
    const description = String(fd.get('description') || '').trim();
    const descriptionAr = String(fd.get('descriptionAr') || '').trim();
    const descriptionKu = String(fd.get('descriptionKu') || '').trim();
    const sellingPrice = Number(fd.get('sellingPrice'));
    const wholesaleRaw = String(fd.get('wholesaleCost') || '').trim();
    const wholesaleCost = wholesaleRaw === '' ? null : Number(wholesaleRaw);
    const publicationStatus = String(fd.get('publicationStatus') || 'published');
    const isAvailable = fd.get('isAvailable') === 'on';

    const payload = {
      name,
      nameAr,
      nameKu,
      sku,
      categorySlug,
      subCategory,
      badge,
      description,
      descriptionAr,
      descriptionKu,
      sellingPrice,
      wholesaleCost,
      publicationStatus,
      isAvailable,
      primaryImageUrl: this.editingImages[0]?.url || '',
      images: this.editingImages,
      variants: this.editingVariants
    };

    const btn = form.querySelector('button[type="submit"]') as HTMLButtonElement | null;
    if (btn) {
      btn.disabled = true;
      btn.textContent = t('common.saving');
    }

    try {
      const isEdit = Boolean(this.editingProduct?.id);
      const url = isEdit
        ? `/api/owner/products/${this.editingProduct!.id}`
        : '/api/owner/products';
      const res = await this.ownerFetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        body: JSON.stringify(payload)
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        this.onToast(translateApiError(data.error));
        return;
      }
      this.editingProduct = null;
      await this.loadAllOwnerData();
      this.render();
      this.onToast(t('owner.savedProduct'));
    } catch {
      this.onToast(t('portal.requestFailed', { status: 'Network' }));
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = t('owner.saveProduct');
      }
    }
  }

  private bindRootEvents() {
    this.root.addEventListener('submit', async (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;

      if (form.id === 'op-login-form') {
        e.preventDefault();
        await this.handleLoginSubmit(form);
        return;
      }

      if (form.id === 'op-product-form') {
        e.preventDefault();
        await this.saveProductForm(form);
        return;
      }

      if (form.id === 'op-shop-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const phonesRaw = String(fd.get('phones') || '');
        const phones = phonesRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const res = await this.ownerFetch('/api/owner/shop', {
          method: 'PATCH',
          body: JSON.stringify({
            name: String(fd.get('name') || ''),
            arabicName: String(fd.get('arabicName') || ''),
            kurdishName: String(fd.get('kurdishName') || ''),
            tagline: String(fd.get('tagline') || ''),
            taglineAr: String(fd.get('taglineAr') || ''),
            taglineKu: String(fd.get('taglineKu') || ''),
            heroTitle: String(fd.get('heroTitle') || ''),
            heroTitleAr: String(fd.get('heroTitleAr') || ''),
            heroTitleKu: String(fd.get('heroTitleKu') || ''),
            heroSubtitle: String(fd.get('heroSubtitle') || ''),
            heroSubtitleAr: String(fd.get('heroSubtitleAr') || ''),
            heroSubtitleKu: String(fd.get('heroSubtitleKu') || ''),
            location: String(fd.get('location') || ''),
            locationAr: String(fd.get('locationAr') || ''),
            locationKu: String(fd.get('locationKu') || ''),
            deliveryNote: String(fd.get('deliveryNote') || ''),
            deliveryNoteAr: String(fd.get('deliveryNoteAr') || ''),
            deliveryNoteKu: String(fd.get('deliveryNoteKu') || ''),
            whatsappNumber: String(fd.get('whatsappNumber') || ''),
            orderEmail: String(fd.get('orderEmail') || ''),
            phones
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        await this.mount();
        this.onToast(t('owner.savedSettings'));
        return;
      }

      if (form.id === 'op-password-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/password', {
          method: 'POST',
          body: JSON.stringify({
            currentPassword: String(fd.get('currentPassword') || ''),
            newPassword: String(fd.get('newPassword') || '')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        if (data.token) this.sessionToken = data.token;
        form.reset();
        this.onToast(t('owner.passUpdated'));
        return;
      }

      if (form.id === 'op-runway-model-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/runway/models', {
          method: 'POST',
          body: JSON.stringify({
            name: String(fd.get('name') || ''),
            subtitle: String(fd.get('subtitle') || ''),
            description: String(fd.get('description') || ''),
            imageUrl: String(fd.get('imageUrl') || '')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.savedModel'));
        return;
      }

      if (form.id === 'op-render-asset-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/runway/assets', {
          method: 'POST',
          body: JSON.stringify({
            productId: Number(fd.get('productId')),
            runwayModelId: Number(fd.get('runwayModelId')) || null,
            colorName: String(fd.get('colorName') || ''),
            assetType: String(fd.get('assetType') || 'on_model_photo'),
            assetUrl: String(fd.get('assetUrl') || ''),
            secondaryUrl: String(fd.get('secondaryUrl') || ''),
            caption: String(fd.get('caption') || '')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.savedAsset'));
      }
    });

    this.root.addEventListener('change', async (e) => {
      const tgt = e.target;
      if (!(tgt instanceof HTMLElement)) return;

      if (tgt.id === 'op-prod-cat') {
        this.productCategoryFilter = (tgt as HTMLSelectElement).value;
        this.render();
        return;
      }

      if (tgt.id === 'op-image-file-input' && tgt instanceof HTMLInputElement && tgt.files?.length) {
        try {
          const urls = await this.uploadDeviceImages(tgt.files);
          for (const url of urls) {
            this.editingImages.push({ url, colorName: '' });
          }
          this.render();
          this.onToast(t('common.itemsCount', { count: urls.length }));
        } catch (err) {
          this.onToast(err instanceof Error ? translateApiError(err.message) : t('portal.requestFailed', { status: 'Upload' }));
        }
        return;
      }

      if (tgt.id === 'op-model-file-input' && tgt instanceof HTMLInputElement && tgt.files?.length) {
        try {
          const [url] = await this.uploadDeviceImages(tgt.files);
          const urlInput = document.getElementById('op-model-image-url') as HTMLInputElement | null;
          if (urlInput && url) urlInput.value = url;
          this.onToast(t('owner.savedModel'));
        } catch (err) {
          this.onToast(err instanceof Error ? translateApiError(err.message) : t('portal.requestFailed', { status: 'Upload' }));
        }
        return;
      }

      const varField = tgt.getAttribute('data-op-var-field');
      if (varField) {
        const idx = Number(tgt.getAttribute('data-op-var-idx'));
        const row = this.editingVariants[idx];
        if (!row) return;
        if (varField === 'sizeLabel') row.sizeLabel = (tgt as HTMLInputElement).value;
        else if (varField === 'colorName') row.colorName = (tgt as HTMLInputElement).value;
        else if (varField === 'colorHex') row.colorHex = (tgt as HTMLInputElement).value;
        else if (varField === 'stockQty') row.stockQty = Math.max(0, Number((tgt as HTMLInputElement).value) || 0);
        else if (varField === 'isAvailable') row.isAvailable = (tgt as HTMLInputElement).checked;
        return;
      }

      const imgColorIdx = tgt.getAttribute('data-op-img-color');
      if (imgColorIdx !== null) {
        const idx = Number(imgColorIdx);
        if (this.editingImages[idx]) {
          this.editingImages[idx].colorName = (tgt as HTMLInputElement).value;
        }
        return;
      }

      const orderStatusSel = tgt.closest('[data-op-order-status]') as HTMLSelectElement | null;
      if (orderStatusSel) {
        const orderId = Number(orderStatusSel.getAttribute('data-op-order-status'));
        const status = orderStatusSel.value;
        const res = await this.ownerFetch(`/api/owner/orders/${orderId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status })
        });
        if (!res.ok) {
          this.onToast(t('portal.requestFailed', { status: res.status }));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.statusUpdated', { status: getLocalizedOrderStatus(status) }));
      }
    });

    this.root.addEventListener('input', (e) => {
      const tgt = e.target;
      if (!(tgt instanceof HTMLInputElement)) return;
      if (tgt.id === 'op-prod-search') {
        this.productSearch = tgt.value;
        const caret = tgt.selectionStart || 0;
        this.render();
        const nextInput = document.getElementById('op-prod-search') as HTMLInputElement | null;
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(caret, caret);
        }
      }
    });

    this.root.addEventListener('click', async (e) => {
      const tgt = e.target;
      if (!(tgt instanceof Element)) return;

      const navBtn = tgt.closest('[data-portal-nav]');
      if (navBtn) {
        const path = navBtn.getAttribute('data-portal-nav') || '/';
        this.onNavigate(path);
        return;
      }

      if (tgt.closest('#op-logout')) {
        await this.handleLogout();
        return;
      }

      if (tgt.closest('#op-copy-link') && this.shop) {
        const link = `${window.location.origin}/s/${this.shop.slug}`;
        try {
          await navigator.clipboard.writeText(link);
          this.onToast(link);
        } catch {
          this.onToast(link);
        }
        return;
      }

      const tabBtn = tgt.closest('[data-op-tab]');
      if (tabBtn) {
        const tab = tabBtn.getAttribute('data-op-tab') as OwnerTab | null;
        if (tab) {
          this.activeTab = tab;
          this.editingProduct = null;
          this.render();
        }
        return;
      }

      const invFilter = tgt.closest('[data-op-inv-filter]');
      if (invFilter) {
        this.inventoryFilter =
          (invFilter.getAttribute('data-op-inv-filter') as 'all' | 'low' | 'out') || 'all';
        this.render();
        return;
      }

      if (tgt.closest('#op-new-product')) {
        this.openProductEditor(null);
        return;
      }

      if (tgt.closest('#op-editor-close')) {
        this.editingProduct = null;
        this.render();
        return;
      }

      if (tgt.closest('#op-add-img-url')) {
        const urlInput = document.getElementById('op-img-url-input') as HTMLInputElement | null;
        const url = urlInput?.value.trim() || '';
        if (url) {
          this.editingImages.push({ url, colorName: '' });
          this.render();
        }
        return;
      }

      const remImg = tgt.closest('[data-op-rem-img]');
      if (remImg) {
        const idx = Number(remImg.getAttribute('data-op-rem-img'));
        this.editingImages.splice(idx, 1);
        this.render();
        return;
      }

      if (tgt.closest('#op-add-var-row')) {
        this.editingVariants.push({
          sizeLabel: 'XL',
          colorName: 'Black',
          colorHex: '#18181b',
          stockQty: 5,
          isAvailable: true
        });
        this.render();
        return;
      }

      const remVar = tgt.closest('[data-op-rem-var]');
      if (remVar) {
        const idx = Number(remVar.getAttribute('data-op-rem-var'));
        this.editingVariants.splice(idx, 1);
        this.render();
        return;
      }

      const editProdBtn = tgt.closest('[data-op-edit-prod]');
      if (editProdBtn) {
        const pid = Number(editProdBtn.getAttribute('data-op-edit-prod'));
        const found = this.products.find((p) => p.id === pid);
        if (found) this.openProductEditor(found);
        return;
      }

      const delProdBtn = tgt.closest('[data-op-del-prod]');
      if (delProdBtn) {
        const pid = Number(delProdBtn.getAttribute('data-op-del-prod'));
        const res = await this.ownerFetch(`/api/owner/products/${pid}`, { method: 'DELETE' });
        if (!res.ok) {
          this.onToast(t('portal.requestFailed', { status: res.status }));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.deletedProduct'));
        return;
      }

      const stockDeltaBtn = tgt.closest('[data-op-stock-delta]');
      if (stockDeltaBtn) {
        const vid = Number(stockDeltaBtn.getAttribute('data-op-var-id'));
        const delta = Number(stockDeltaBtn.getAttribute('data-op-stock-delta'));
        const currentQty = Number(stockDeltaBtn.getAttribute('data-op-stock-cur'));
        const nextQty = Math.max(0, currentQty + delta);
        const res = await this.ownerFetch(`/api/owner/variants/${vid}`, {
          method: 'PATCH',
          body: JSON.stringify({ stockQty: nextQty })
        });
        if (!res.ok) {
          this.onToast(t('portal.requestFailed', { status: res.status }));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.savedStock'));
        return;
      }

      const stockSaveBtn = tgt.closest('[data-op-save-var]');
      if (stockSaveBtn) {
        const vid = Number(stockSaveBtn.getAttribute('data-op-save-var'));
        const qtyInput = this.root.querySelector(
          `[data-op-var-qty-input="${vid}"]`
        ) as HTMLInputElement | null;
        const availInput = this.root.querySelector(
          `[data-op-var-avail-input="${vid}"]`
        ) as HTMLInputElement | null;
        const res = await this.ownerFetch(`/api/owner/variants/${vid}`, {
          method: 'PATCH',
          body: JSON.stringify({
            stockQty: Math.max(0, Number(qtyInput?.value || 0)),
            isAvailable: Boolean(availInput?.checked)
          })
        });
        if (!res.ok) {
          this.onToast(t('portal.requestFailed', { status: res.status }));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.savedStock'));
        return;
      }

      const pinFormSave = tgt.closest('[data-op-save-pins]');
      if (pinFormSave) {
        const modelId = Number(pinFormSave.getAttribute('data-op-save-pins'));
        const select = this.root.querySelector(
          `[data-op-pin-product="${modelId}"]`
        ) as HTMLSelectElement | null;
        const posXInput = this.root.querySelector(
          `[data-op-pin-x="${modelId}"]`
        ) as HTMLInputElement | null;
        const posYInput = this.root.querySelector(
          `[data-op-pin-y="${modelId}"]`
        ) as HTMLInputElement | null;

        const existingPins = this.runwayPins
          .filter((p) => p.runwayModelId === modelId)
          .map((p) => ({ productId: p.productId, posX: p.posX, posY: p.posY }));

        const newProdId = Number(select?.value);
        if (newProdId > 0) {
          existingPins.push({
            productId: newProdId,
            posX: Number(posXInput?.value || 50),
            posY: Number(posYInput?.value || 50)
          });
        }

        const res = await this.ownerFetch(`/api/owner/runway/models/${modelId}/pins`, {
          method: 'PUT',
          body: JSON.stringify({ pins: existingPins })
        });
        if (!res.ok) {
          this.onToast(t('portal.requestFailed', { status: res.status }));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.pinSaved'));
      }
    });
  }

  private renderLoginScreen(): string {
    return `
      <div class="pr-auth-shell">
        <div class="pr-auth-card">
          <div class="pr-auth-lang-bar">
            ${renderLanguageSwitcherHtml('lang-switch--portal')}
          </div>
          <div class="pr-auth-top">
            <span class="pr-kicker">${escapeHtml(t('owner.authEyebrow'))}</span>
            <h1>${escapeHtml(t('owner.authTitle'))}</h1>
            <p>${escapeHtml(t('owner.authSubtitle'))}</p>
          </div>

          ${
            this.bannerError
              ? `<div class="pr-alert pr-alert--err" role="alert">${escapeHtml(this.bannerError)}</div>`
              : ''
          }

          <form id="op-login-form" class="pr-form">
            <label class="pr-field">
              <span>${escapeHtml(t('owner.username'))}</span>
              <input name="username" type="text" autocomplete="username" required placeholder="${escapeHtml(t('owner.usernamePlaceholder'))}" dir="ltr">
            </label>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.password'))}</span>
              <input name="password" type="password" autocomplete="current-password" required placeholder="••••••••" dir="ltr">
            </label>
            <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.signIn'))}</button>
          </form>

          <div class="pr-auth-links">
            <button type="button" class="pr-link-btn" data-portal-nav="/">${escapeHtml(t('owner.backToShowroom'))}</button>
            <button type="button" class="pr-link-btn" data-portal-nav="/platform">${escapeHtml(t('store.platformAdminBtn'))}</button>
          </div>
        </div>
      </div>
    `;
  }

  private renderOverview(): string {
    const ov = this.overview;
    if (!ov) return `<p class="pr-muted">${escapeHtml(t('owner.loadingOverview'))}</p>`;

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.overviewTitle'))}</h2>
            <p>${escapeHtml(t('owner.overviewSub', { slug: this.owner?.shopSlug || 'haisen' }))}</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-new-product">${escapeHtml(t('owner.addProduct'))}</button>
        </div>

        <div class="pr-kpi-grid">
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiRevenue'))}</span>
            <strong class="pr-num">${fmtMoney(ov.totalRevenue, this.shop?.currency || 'IQD')}</strong>
            <small>${escapeHtml(t('owner.kpiOrders'))}: <span class="ltr-num">${ov.totalOrders}</span></small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.thWholesale'))}</span>
            <strong class="pr-num">${fmtMoney(ov.totalTrackedCost, this.shop?.currency || 'IQD')}</strong>
            <small>${escapeHtml(t('owner.wholesaleHidden'))}</small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiProfit'))}</span>
            <strong class="pr-num">${ov.estimatedProfit !== null ? fmtMoney(ov.estimatedProfit, this.shop?.currency || 'IQD') : '—'}</strong>
            <small>${escapeHtml(t('owner.kpiSubProfit'))}</small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiCatalog'))}</span>
            <strong class="pr-num">${ov.publishedProducts} / ${ov.totalProducts}</strong>
            <small>${escapeHtml(t('owner.kpiSubPublished', { count: ov.publishedProducts }))}</small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.lowStockAlerts'))}</span>
            <strong class="pr-num">${ov.lowStockVariants}</strong>
            <small>${escapeHtml(t('owner.kpiSubLowStock', { count: ov.lowStockVariants, out: ov.outOfStockVariants }))}</small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiCustomers'))}</span>
            <strong class="pr-num">${ov.totalCustomers}</strong>
            <small>${escapeHtml(t('owner.kpiSubSavedProfiles'))}</small>
          </article>
        </div>

        <div class="pr-panel-box">
          <h3>${escapeHtml(t('owner.recentOrders'))}</h3>
          ${
            this.orders.length === 0
              ? `<p class="pr-muted">${escapeHtml(t('owner.noOrdersYet'))}</p>`
              : `<div class="pr-list">${this.orders
                  .slice(0, 5)
                  .map(
                    (o) => `
                  <div class="pr-row">
                    <div>
                      <strong class="ltr-num">#${escapeHtml(o.orderNumber)}</strong>
                      <p class="pr-sub">${escapeHtml(o.customerFullName)} · ${escapeHtml(getLocalizedGovernorate(o.governorate))} · ${escapeHtml(t('common.piecesCount', { count: o.totalQuantity }))}</p>
                    </div>
                    <div class="pr-row-right">
                      <span class="pr-status pr-status--${o.status}">${escapeHtml(getLocalizedOrderStatus(o.status))}</span>
                      <strong class="pr-num">${fmtMoney(o.totalAmount, this.shop?.currency || 'IQD')}</strong>
                    </div>
                  </div>
                `
                  )
                  .join('')}</div>`
          }
        </div>
      </section>
    `;
  }

  private renderProducts(): string {
    const q = this.productSearch.trim().toLowerCase();
    const lang = getLang();
    const filtered = this.products.filter((p) => {
      if (this.productCategoryFilter !== 'all' && p.categorySlug !== this.productCategoryFilter) {
        return false;
      }
      if (!q) return true;
      const loc = getLocalizedProduct({ ...p, id: p.slug }, lang);
      return (
        p.name.toLowerCase().includes(q) ||
        (p.nameAr || '').toLowerCase().includes(q) ||
        (p.nameKu || '').toLowerCase().includes(q) ||
        loc.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q) ||
        loc.subCategory.toLowerCase().includes(q)
      );
    });

    const getPubLabel = (p: OwnerProduct) => {
      if (!p.isAvailable) return t('common.outOfStock');
      if (p.publicationStatus === 'draft') return t('owner.statusDraft');
      if (p.publicationStatus === 'archived') return t('owner.statusArchived');
      return t('owner.statusPublished');
    };

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.productsTitle', { count: this.products.length }))}</h2>
            <p>${escapeHtml(t('owner.productsSub'))}</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-new-product">${escapeHtml(t('owner.addProduct'))}</button>
        </div>

        <div class="pr-toolbar">
          <input id="op-prod-search" class="pr-input" type="search" value="${escapeHtml(this.productSearch)}" placeholder="${escapeHtml(t('owner.searchProductsPlaceholder'))}">
          <select id="op-prod-cat" class="pr-select">
            <option value="all"${this.productCategoryFilter === 'all' ? ' selected' : ''}>${escapeHtml(t('owner.allCategories'))}</option>
            ${this.categories
              .map(
                (c) =>
                  `<option value="${escapeHtml(c.slug)}"${this.productCategoryFilter === c.slug ? ' selected' : ''}>${escapeHtml(getLocalizedCategoryLabel(c.slug, c.label, lang))}</option>`
              )
              .join('')}
          </select>
        </div>

        <div class="pr-prod-list">
          ${filtered.length === 0
            ? `<p class="pr-muted">${escapeHtml(t('owner.noProductsFound'))}</p>`
            : filtered
                .map((p) => {
                  const loc = getLocalizedProduct({ ...p, id: p.slug }, lang);
                  const catName = getLocalizedCategoryLabel(p.categorySlug, p.categorySlug, lang);
                  return `
            <article class="pr-prod-card">
              <img src="${escapeHtml(p.primaryImageUrl)}" alt="${escapeHtml(loc.name)}" loading="lazy">
              <div class="pr-prod-body">
                <div class="pr-prod-top">
                  <span class="pr-meta"><span class="ltr-num">${escapeHtml(p.sku)}</span> · ${escapeHtml(catName)}</span>
                  <span class="pr-status pr-status--${p.publicationStatus === 'published' && p.isAvailable ? 'active' : 'muted'}">${escapeHtml(
                    getPubLabel(p)
                  )}</span>
                </div>
                <h3>${escapeHtml(loc.name)}</h3>
                <div class="pr-price-stats">
                  <span>${escapeHtml(t('owner.thSelling'))}: <strong class="pr-num">${fmtMoney(p.sellingPrice, this.shop?.currency || 'IQD')}</strong></span>
                  <span>${escapeHtml(t('owner.thWholesale'))}: <strong class="pr-num">${p.wholesaleCost !== null ? fmtMoney(p.wholesaleCost, this.shop?.currency || 'IQD') : '—'}</strong></span>
                  <span>${escapeHtml(t('owner.thStock'))}: <strong class="pr-num">${p.totalStock}</strong></span>
                </div>
                <div class="pr-card-actions">
                  <button type="button" class="pr-btn pr-btn--sec" data-op-edit-prod="${p.id}">${escapeHtml(t('common.edit'))}</button>
                  <button type="button" class="pr-btn pr-btn--ghost" data-op-del-prod="${p.id}">${escapeHtml(t('common.delete'))}</button>
                </div>
              </div>
            </article>
          `;
                })
                .join('')}
        </div>
      </section>
    `;
  }

  private renderProductEditor(): string {
    if (!this.editingProduct) return '';
    const p = this.editingProduct;
    const isEdit = Boolean(p.id);
    const lang = getLang();

    return `
      <div class="pr-modal-backdrop">
        <div class="pr-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(isEdit ? t('owner.editProductTitle') : t('owner.newProductTitle'))}">
          <div class="pr-modal-head">
            <h3>${isEdit ? `${escapeHtml(t('owner.editProductTitle'))}: ${escapeHtml(p.name || '')}` : escapeHtml(t('owner.newProductTitle'))}</h3>
            <button type="button" class="pr-icon-close" id="op-editor-close" aria-label="${escapeHtml(t('common.close'))}">×</button>
          </div>

          <form id="op-product-form" class="pr-form">
            <p class="pr-sub">${escapeHtml(t('owner.multilingualHint'))}</p>
            <div class="pr-grid-3">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldNameEn'))}</span>
                <input name="name" required value="${escapeHtml(p.name || '')}" placeholder="e.g. Wool Bomber Jacket" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldNameAr'))}</span>
                <input name="nameAr" value="${escapeHtml(p.nameAr || '')}" placeholder="مثال: جاكيت بومبر صوف" dir="rtl">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldNameKu'))}</span>
                <input name="nameKu" value="${escapeHtml(p.nameKu || '')}" placeholder="نموونە: چاکەتی بۆمبەری خوری" dir="rtl">
              </label>
            </div>

            <div class="pr-grid-3">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldSku'))}</span>
                <input name="sku" value="${escapeHtml(p.sku || '')}" placeholder="HSN-001" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldCategory'))}</span>
                <select name="categorySlug">
                  ${['jackets', 'tops', 'pants', 'shoes', 'accessories', 'more']
                    .map(
                      (slug) =>
                        `<option value="${slug}"${p.categorySlug === slug ? ' selected' : ''}>${escapeHtml(getLocalizedCategoryLabel(slug, slug, lang))}</option>`
                    )
                    .join('')}
                </select>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldSubCategory'))}</span>
                <input name="subCategory" value="${escapeHtml(p.subCategory || '')}" placeholder="Outerwear">
              </label>
            </div>

            <div class="pr-grid-3">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldSelling'))}</span>
                <input name="sellingPrice" type="number" step="1" min="1" required value="${p.sellingPrice || ''}" placeholder="25000" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldWholesale'))}</span>
                <input name="wholesaleCost" type="number" step="1" min="0" value="${p.wholesaleCost ?? ''}" placeholder="0" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldPubStatus'))}</span>
                <select name="publicationStatus">
                  <option value="published"${p.publicationStatus === 'published' ? ' selected' : ''}>${escapeHtml(t('owner.statusPublished'))}</option>
                  <option value="draft"${p.publicationStatus === 'draft' ? ' selected' : ''}>${escapeHtml(t('owner.statusDraft'))}</option>
                  <option value="archived"${p.publicationStatus === 'archived' ? ' selected' : ''}>${escapeHtml(t('owner.statusArchived'))}</option>
                </select>
              </label>
            </div>

            <div class="pr-grid-2">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldBadge'))}</span>
                <input name="badge" value="${escapeHtml(p.badge || '')}" placeholder="New Arrival">
              </label>
              <label class="pr-check">
                <input type="checkbox" name="isAvailable"${p.isAvailable !== false ? ' checked' : ''}>
                <span>${escapeHtml(t('owner.fieldAvailable'))}</span>
              </label>
            </div>

            <div class="pr-grid-3">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldDescEn'))}</span>
                <textarea name="description" rows="2" dir="ltr">${escapeHtml(p.description || '')}</textarea>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldDescAr'))}</span>
                <textarea name="descriptionAr" rows="2" dir="rtl">${escapeHtml(p.descriptionAr || '')}</textarea>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldDescKu'))}</span>
                <textarea name="descriptionKu" rows="2" dir="rtl">${escapeHtml(p.descriptionKu || '')}</textarea>
              </label>
            </div>

            <div class="pr-subbox">
              <div class="pr-subbox-head">
                <strong>${escapeHtml(t('owner.fieldPrimaryImg'))} (<span class="ltr-num">${this.editingImages.length}</span>)</strong>
                <label class="pr-btn pr-btn--sec pr-upload-lbl">
                  ${escapeHtml(t('common.add'))}
                  <input id="op-image-file-input" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden>
                </label>
              </div>
              <div class="pr-inline-add">
                <input id="op-img-url-input" class="pr-input" type="url" placeholder="https://..." dir="ltr">
                <button type="button" class="pr-btn pr-btn--sec" id="op-add-img-url">${escapeHtml(t('common.add'))}</button>
              </div>
              <div class="pr-img-strip">
                ${this.editingImages
                  .map(
                    (im, idx) => `
                  <div class="pr-img-chip">
                    <img src="${escapeHtml(im.url)}" alt="">
                    <input type="text" data-op-img-color="${idx}" value="${escapeHtml(im.colorName)}" placeholder="${escapeHtml(t('owner.colorPlaceholder'))}">
                    <button type="button" data-op-rem-img="${idx}" aria-label="${escapeHtml(t('common.delete'))}">×</button>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div class="pr-subbox">
              <div class="pr-subbox-head">
                <strong>${escapeHtml(t('owner.variantsTitle'))} (<span class="ltr-num">${this.editingVariants.length}</span>)</strong>
                <button type="button" class="pr-btn pr-btn--sec" id="op-add-var-row">${escapeHtml(t('owner.addVariantRow'))}</button>
              </div>
              <div class="pr-var-list">
                ${this.editingVariants
                  .map(
                    (v, idx) => `
                  <div class="pr-var-row">
                    <input data-op-var-field="sizeLabel" data-op-var-idx="${idx}" value="${escapeHtml(v.sizeLabel)}" placeholder="${escapeHtml(t('owner.sizePlaceholder'))}">
                    <input data-op-var-field="colorName" data-op-var-idx="${idx}" value="${escapeHtml(v.colorName)}" placeholder="${escapeHtml(t('owner.colorPlaceholder'))}">
                    <input data-op-var-field="colorHex" data-op-var-idx="${idx}" type="color" value="${escapeHtml(v.colorHex)}">
                    <input data-op-var-field="stockQty" data-op-var-idx="${idx}" type="number" min="0" value="${v.stockQty}" placeholder="${escapeHtml(t('owner.stockLabel'))}">
                    <label class="pr-check-sm">
                      <input data-op-var-field="isAvailable" data-op-var-idx="${idx}" type="checkbox"${v.isAvailable ? ' checked' : ''}>
                      <span>${escapeHtml(t('common.available'))}</span>
                    </label>
                    <button type="button" class="pr-btn pr-btn--ghost" data-op-rem-var="${idx}">×</button>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div class="pr-modal-foot">
              <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.saveProduct'))}</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  private renderInventory(): string {
    const lang = getLang();
    const rows: Array<{ product: OwnerProduct; variant: OwnerVariant }> = [];
    for (const p of this.products) {
      for (const v of p.variants) {
        if (this.inventoryFilter === 'out' && v.stockQty > 0 && v.isAvailable) continue;
        if (this.inventoryFilter === 'low' && (v.stockQty === 0 || v.stockQty > 3)) continue;
        rows.push({ product: p, variant: v });
      }
    }

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.inventoryTitle', { count: rows.length }))}</h2>
            <p>${escapeHtml(t('owner.inventorySub'))}</p>
          </div>
          <div class="pr-filter-row">
            <button type="button" class="pr-tab-sm${this.inventoryFilter === 'all' ? ' is-on' : ''}" data-op-inv-filter="all">${escapeHtml(t('owner.filterAll'))}</button>
            <button type="button" class="pr-tab-sm${this.inventoryFilter === 'low' ? ' is-on' : ''}" data-op-inv-filter="low">${escapeHtml(t('owner.filterLow'))}</button>
            <button type="button" class="pr-tab-sm${this.inventoryFilter === 'out' ? ' is-on' : ''}" data-op-inv-filter="out">${escapeHtml(t('owner.filterOut'))}</button>
          </div>
        </div>

        <div class="pr-inv-list">
          ${
            rows.length === 0
              ? `<p class="pr-muted">${escapeHtml(t('owner.noVariantsMatch'))}</p>`
              : rows
                  .slice(0, 120)
                  .map(({ product, variant }) => {
                    const loc = getLocalizedProduct({ ...product, id: product.slug }, lang);
                    const sz = getLocalizedSizeLabel(variant.sizeLabel, lang);
                    const col = getLocalizedColorName(variant.colorName, lang);
                    return `
            <div class="pr-inv-row">
              <div class="pr-inv-info">
                <strong>${escapeHtml(loc.name)}</strong>
                <span><span class="ltr-num">${escapeHtml(product.sku)}</span> · ${escapeHtml(t('owner.thSize'))}: ${escapeHtml(sz)} · ${escapeHtml(col)}</span>
              </div>
              <div class="pr-inv-controls">
                <button type="button" class="pr-step-btn" data-op-var-id="${variant.id}" data-op-stock-cur="${variant.stockQty}" data-op-stock-delta="-1">−</button>
                <input class="pr-qty-in" type="number" min="0" data-op-var-qty-input="${variant.id}" value="${variant.stockQty}">
                <button type="button" class="pr-step-btn" data-op-var-id="${variant.id}" data-op-stock-cur="${variant.stockQty}" data-op-stock-delta="1">+</button>
                <label class="pr-check-sm">
                  <input type="checkbox" data-op-var-avail-input="${variant.id}"${variant.isAvailable ? ' checked' : ''}>
                  <span>${escapeHtml(t('owner.thAvail'))}</span>
                </label>
                <button type="button" class="pr-btn pr-btn--sec" data-op-save-var="${variant.id}">${escapeHtml(t('common.save'))}</button>
              </div>
            </div>
          `;
                  })
                  .join('')
          }
        </div>
      </section>
    `;
  }

  private renderOrders(): string {
    const lang = getLang();
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.ordersTitle', { count: this.orders.length }))}</h2>
            <p>${escapeHtml(t('owner.ordersSub'))}</p>
          </div>
        </div>

        ${
          this.orders.length === 0
            ? `<p class="pr-muted">${escapeHtml(t('owner.noOrdersYet'))}</p>`
            : `<div class="pr-order-list">${this.orders
                .map((o) => {
                  const profit = o.totalCost !== null ? o.totalAmount - o.totalCost : null;
                  return `
                  <article class="pr-order-card">
                    <div class="pr-order-top">
                      <div>
                        <strong class="ltr-num">#${escapeHtml(o.orderNumber)}</strong>
                        <p class="pr-sub"><span class="ltr-num">${escapeHtml(o.baghdadTime)}</span> · ${escapeHtml(o.customerFullName)} (<span class="ltr-num">${escapeHtml(o.customerPhone)}</span>)</p>
                        <p class="pr-sub">${escapeHtml(getLocalizedGovernorate(o.governorate, lang))}, ${escapeHtml(o.city)} — ${escapeHtml(o.address)}</p>
                        ${o.notes ? `<p class="pr-sub">${escapeHtml(o.notes)}</p>` : ''}
                      </div>
                      <div class="pr-order-status-wrap">
                        <select data-op-order-status="${o.id}" class="pr-select">
                          ${['pending', 'confirmed', 'dispatched', 'delivered', 'cancelled']
                            .map(
                              (st) =>
                                `<option value="${st}"${o.status === st ? ' selected' : ''}>${escapeHtml(getLocalizedOrderStatus(st, lang))}</option>`
                            )
                            .join('')}
                        </select>
                        <strong class="pr-num">${fmtMoney(o.totalAmount, this.shop?.currency || 'IQD')}</strong>
                        ${
                          profit !== null && o.totalCost !== null
                            ? `<small class="pr-sub ltr-num">${escapeHtml(t('owner.orderCostProfit', { cost: fmtMoney(o.totalCost, this.shop?.currency || 'IQD'), profit: fmtMoney(profit, this.shop?.currency || 'IQD') }, lang))}</small>`
                            : ''
                        }
                      </div>
                    </div>
                    <ul class="pr-order-items">
                      ${o.items
                        .map((it) => {
                          const sz = getLocalizedSizeLabel(it.sizeLabel, lang);
                          const col = getLocalizedColorName(it.colorName, lang);
                          return `<li><span class="ltr-num">${it.quantity}×</span> ${escapeHtml(it.productName)} (${escapeHtml(sz)} / ${escapeHtml(col)}) — <span class="pr-num">${fmtMoney(it.lineTotal, this.shop?.currency || 'IQD')}</span></li>`;
                        })
                        .join('')}
                    </ul>
                  </article>
                `;
                })
                .join('')}</div>`
        }
      </section>
    `;
  }

  private renderCustomers(): string {
    const lang = getLang();
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.customersTitle', { count: this.customers.length }))}</h2>
            <p>${escapeHtml(t('owner.customersSub'))}</p>
          </div>
        </div>
        ${
          this.customers.length === 0
            ? `<p class="pr-muted">${escapeHtml(t('owner.noCustomersYet'))}</p>`
            : `<div class="pr-list">${this.customers
                .map(
                  (c) => `
              <div class="pr-row">
                <div>
                  <strong>${escapeHtml(c.fullName)}</strong>
                  <p class="pr-sub"><span class="ltr-num">${escapeHtml(c.phone)}</span> · ${escapeHtml(getLocalizedGovernorate(c.governorate, lang))}, ${escapeHtml(c.city)}</p>
                </div>
                <div class="pr-row-right">
                  <span class="pr-sub">${escapeHtml(t('owner.thOrders'))}: <span class="ltr-num">${c.orderCount}</span></span>
                  <strong class="pr-num">${fmtMoney(c.totalSpent, this.shop?.currency || 'IQD')}</strong>
                </div>
              </div>
            `
                )
                .join('')}</div>`
        }
      </section>
    `;
  }

  private renderRunway(): string {
    const lang = getLang();
    const localizedProductOptions = this.products
      .map((p) => {
        const loc = getLocalizedProduct({ ...p, id: p.slug }, lang);
        return `<option value="${p.id}">${escapeHtml(loc.name)}</option>`;
      })
      .join('');

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.runwayTitle'))}</h2>
            <p>${escapeHtml(t('owner.runwaySub'))}</p>
          </div>
        </div>

        <div class="pr-grid-2">
          <form id="op-runway-model-form" class="pr-panel-box pr-form">
            <h3>${escapeHtml(t('owner.createModelTitle'))} (<span class="ltr-num">${this.runwayModels.length}</span>)</h3>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.modelName'))}</span>
              <input name="name" required placeholder="e.g. Evening Knitwear Edit">
            </label>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.modelSubtitle'))}</span>
              <input name="subtitle" placeholder="e.g. Model 07 · Studio">
            </label>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.modelImg'))}</span>
              <div class="pr-inline-add">
                <input id="op-model-image-url" name="imageUrl" required placeholder="/uploads/... or https://..." dir="ltr">
                <label class="pr-btn pr-btn--sec pr-upload-lbl">
                  ${escapeHtml(t('common.add'))}
                  <input id="op-model-file-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>
                </label>
              </div>
            </label>
            <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.saveModel'))}</button>
          </form>

          <form id="op-render-asset-form" class="pr-panel-box pr-form">
            <h3>${escapeHtml(t('owner.renderAssetsTitle', { count: this.renderAssets.length }))}</h3>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.assetProduct'))}</span>
              <select name="productId" required>
                ${localizedProductOptions}
              </select>
            </label>
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.assetModel'))}</span>
                <select name="runwayModelId">
                  ${this.runwayModels
                    .map(
                      (m) =>
                        `<option value="${m.id}">${escapeHtml(m.code)} · ${escapeHtml(m.name)}</option>`
                    )
                    .join('')}
                </select>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.assetType'))}</span>
                <select name="assetType">
                  <option value="on_model_photo">${escapeHtml(t('owner.typeOnModel'))}</option>
                  <option value="ai_preview">${escapeHtml(t('owner.typeAiPreview'))}</option>
                  <option value="garment_flat">${escapeHtml(t('owner.typeGarmentFlat'))}</option>
                  <option value="3d_glb">${escapeHtml(t('owner.type3dGlb'))}</option>
                </select>
              </label>
            </div>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.assetColor'))}</span>
              <input name="colorName" placeholder="e.g. Warm Taupe">
            </label>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.assetUrl'))}</span>
              <input name="assetUrl" required placeholder="/assets/... or https://..." dir="ltr">
            </label>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.assetCaption'))}</span>
              <input name="caption" placeholder="...">
            </label>
            <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.saveAsset'))}</button>
          </form>
        </div>

        <div class="pr-panel-box">
          <h3>${escapeHtml(t('owner.managePins'))} (<span class="ltr-num">${this.runwayModels.length}</span>)</h3>
          <div class="pr-model-cards">
            ${
              this.runwayModels.length === 0
                ? `<p class="pr-muted">${escapeHtml(t('owner.noModelsYet'))}</p>`
                : this.runwayModels
                    .map((m) => {
                      const pins = this.runwayPins.filter((p) => p.runwayModelId === m.id);
                      return `
                <div class="pr-model-card">
                  <img src="${escapeHtml(m.image640Url)}" alt="${escapeHtml(m.name)}">
                  <div class="pr-model-info">
                    <strong><span class="ltr-num">${escapeHtml(m.code)}</span> · ${escapeHtml(m.name)}</strong>
                    <p class="pr-sub">${escapeHtml(t('owner.pinsCount', { count: pins.length }))}</p>
                    <div class="pr-pin-adder">
                      <select data-op-pin-product="${m.id}" class="pr-select">
                        <option value="">${escapeHtml(t('owner.addPinProduct'))}...</option>
                        ${localizedProductOptions}
                      </select>
                      <input type="number" min="10" max="90" value="50" data-op-pin-x="${m.id}" title="X %" dir="ltr">
                      <input type="number" min="10" max="90" value="45" data-op-pin-y="${m.id}" title="Y %" dir="ltr">
                      <button type="button" class="pr-btn pr-btn--sec" data-op-save-pins="${m.id}">${escapeHtml(t('owner.addPinBtn'))}</button>
                    </div>
                  </div>
                </div>
              `;
                    })
                    .join('')
            }
          </div>
          ${
            this.renderAssets.length
              ? `<p class="pr-sub">${escapeHtml(t('owner.renderAssetsTitle', { count: this.renderAssets.length }))}</p>`
              : ''
          }
        </div>
      </section>
    `;
  }

  private renderSettings(): string {
    const s = this.shop;
    if (!s) return '';
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.settingsTitle'))}</h2>
            <p>${escapeHtml(t('owner.settingsSub'))} · <code class="ltr-num">/s/${escapeHtml(s.slug)}</code></p>
          </div>
        </div>

        <div class="pr-grid-2">
          <form id="op-shop-form" class="pr-panel-box pr-form">
            <h3>${escapeHtml(t('owner.brandNamesHeading'))}</h3>
            <div class="pr-grid-3">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.storeName'))}</span>
                <input name="name" required value="${escapeHtml(s.name)}" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.storeNameAr'))}</span>
                <input name="arabicName" value="${escapeHtml(s.arabicName || '')}" dir="rtl">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.storeNameKu'))}</span>
                <input name="kurdishName" value="${escapeHtml(s.kurdishName || '')}" dir="rtl">
              </label>
            </div>

            <div class="pr-grid-3">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.heroTitleEn'))}</span>
                <input name="heroTitle" value="${escapeHtml(s.heroTitle || '')}" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.heroTitleAr'))}</span>
                <input name="heroTitleAr" value="${escapeHtml(s.heroTitleAr || '')}" dir="rtl">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.heroTitleKu'))}</span>
                <input name="heroTitleKu" value="${escapeHtml(s.heroTitleKu || '')}" dir="rtl">
              </label>
            </div>

            <div class="pr-grid-3">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.taglineEn'))}</span>
                <input name="tagline" value="${escapeHtml(s.tagline || '')}" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.taglineAr'))}</span>
                <input name="taglineAr" value="${escapeHtml(s.taglineAr || '')}" dir="rtl">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.taglineKu'))}</span>
                <input name="taglineKu" value="${escapeHtml(s.taglineKu || '')}" dir="rtl">
              </label>
            </div>

            <div class="pr-grid-3">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.heroSubEn'))}</span>
                <textarea name="heroSubtitle" rows="2" dir="ltr">${escapeHtml(s.heroSubtitle || '')}</textarea>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.heroSubAr'))}</span>
                <textarea name="heroSubtitleAr" rows="2" dir="rtl">${escapeHtml(s.heroSubtitleAr || '')}</textarea>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.heroSubKu'))}</span>
                <textarea name="heroSubtitleKu" rows="2" dir="rtl">${escapeHtml(s.heroSubtitleKu || '')}</textarea>
              </label>
            </div>

            <div class="pr-grid-3">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.locationEn'))}</span>
                <input name="location" value="${escapeHtml(s.location || '')}" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.locationAr'))}</span>
                <input name="locationAr" value="${escapeHtml(s.locationAr || '')}" dir="rtl">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.locationKu'))}</span>
                <input name="locationKu" value="${escapeHtml(s.locationKu || '')}" dir="rtl">
              </label>
            </div>

            <div class="pr-grid-3">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.deliveryEn'))}</span>
                <input name="deliveryNote" value="${escapeHtml(s.deliveryNote || '')}" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.deliveryAr'))}</span>
                <input name="deliveryNoteAr" value="${escapeHtml(s.deliveryNoteAr || '')}" dir="rtl">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.deliveryKu'))}</span>
                <input name="deliveryNoteKu" value="${escapeHtml(s.deliveryNoteKu || '')}" dir="rtl">
              </label>
            </div>

            <label class="pr-field">
              <span>${escapeHtml(t('owner.phones'))}</span>
              <input name="phones" value="${escapeHtml(s.phones.join(', '))}" dir="ltr">
            </label>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.whatsapp'))}</span>
              <input name="whatsappNumber" value="${escapeHtml(s.whatsappNumber || '')}" dir="ltr">
            </label>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.orderEmail'))}</span>
              <input name="orderEmail" type="email" value="${escapeHtml(s.orderEmail || '')}" dir="ltr">
            </label>
            <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.saveSettings'))}</button>
          </form>

          <form id="op-password-form" class="pr-panel-box pr-form">
            <h3>${escapeHtml(t('owner.securityTitle'))}</h3>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.currentPass'))}</span>
              <input name="currentPassword" type="password" required dir="ltr">
            </label>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.newPass'))}</span>
              <input name="newPassword" type="password" minlength="8" required dir="ltr">
            </label>
            <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.updatePass'))}</button>
          </form>
        </div>
      </section>
    `;
  }

  public render() {
    if (this.loading) {
      this.root.innerHTML = `<div class="pr-loading"><p>${escapeHtml(t('portal.loading'))}</p></div>`;
      return;
    }

    if (!this.owner) {
      this.root.innerHTML = this.renderLoginScreen();
      return;
    }

    const tabs: Array<{ id: OwnerTab; label: string }> = [
      { id: 'overview', label: t('owner.tabOverview') },
      { id: 'products', label: t('owner.tabProducts') },
      { id: 'inventory', label: t('owner.tabInventory') },
      { id: 'orders', label: t('owner.tabOrders') },
      { id: 'customers', label: t('owner.tabCustomers') },
      { id: 'runway', label: t('owner.tabRunway') },
      { id: 'settings', label: t('owner.tabSettings') }
    ];

    let bodyHtml = '';
    if (this.activeTab === 'overview') bodyHtml = this.renderOverview();
    else if (this.activeTab === 'products') bodyHtml = this.renderProducts();
    else if (this.activeTab === 'inventory') bodyHtml = this.renderInventory();
    else if (this.activeTab === 'orders') bodyHtml = this.renderOrders();
    else if (this.activeTab === 'customers') bodyHtml = this.renderCustomers();
    else if (this.activeTab === 'runway') bodyHtml = this.renderRunway();
    else bodyHtml = this.renderSettings();

    const storePath = this.shop?.slug === 'haisen' ? '/' : `/s/${this.shop?.slug || 'haisen'}`;
    const locStore = getLocalizedStoreInfo(
      this.shop || { slug: this.owner.shopSlug, name: this.owner.shopName, arabicName: this.owner.shopArabicName }
    );

    this.root.innerHTML = `
      <div class="pr-shell">
        <header class="pr-topbar">
          <div class="pr-brand-wrap">
            <span class="pr-kicker">${escapeHtml(t('owner.topbarLabel'))}</span>
            <strong>${escapeHtml(locStore.displayTitle)}</strong>
            <span class="pr-slug ltr-num">/s/${escapeHtml(this.owner.shopSlug)}</span>
          </div>
          <div class="pr-top-actions">
            ${renderLanguageSwitcherHtml('lang-switch--portal')}
            <button type="button" class="pr-btn pr-btn--sec" id="op-copy-link">${escapeHtml(storePath)}</button>
            <button type="button" class="pr-btn pr-btn--sec" data-portal-nav="${escapeHtml(storePath)}">${escapeHtml(t('owner.viewStorefront'))}</button>
            <button type="button" class="pr-btn pr-btn--ghost" id="op-logout">${escapeHtml(t('common.signOut'))}</button>
          </div>
        </header>

        <div class="pr-layout">
          <nav class="pr-nav" aria-label="${escapeHtml(t('owner.topbarLabel'))}">
            ${tabs
              .map(
                (tab) => `
              <button
                type="button"
                class="pr-nav-btn${tab.id === this.activeTab ? ' is-on' : ''}"
                data-op-tab="${tab.id}"
              >${escapeHtml(tab.label)}</button>
            `
              )
              .join('')}
          </nav>

          <main class="pr-main">
            ${bodyHtml}
          </main>
        </div>

        ${this.renderProductEditor()}
      </div>
    `;
  }
}
