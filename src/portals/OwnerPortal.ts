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
  status: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  location: string;
  deliveryNote: string;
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
  categorySlug: string;
  subCategory: string;
  badge: string;
  description: string;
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

const moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const fmtMoney = (n: number) => moneyFmt.format(Number.isFinite(n) ? n : 0);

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
      this.render();
    }
  }

  public unmount() {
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
      btn.textContent = 'Signing in...';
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
        this.bannerError = data.error || 'Sign-in failed.';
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
      this.onToast(`Signed in to ${this.owner.shopName}`);
    } catch {
      this.bannerError = 'Network error while signing in.';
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
      this.editingProduct = { ...product };
      this.editingVariants = product.variants.map((v) => ({ ...v }));
      this.editingImages =
        product.images.length > 0
          ? product.images.map((im) => ({ ...im }))
          : [{ url: product.primaryImageUrl, colorName: '' }];
    } else {
      this.editingProduct = {
        name: '',
        sku: '',
        categorySlug: this.categories[0]?.slug || 'jackets',
        subCategory: 'Menswear',
        badge: '',
        description: '',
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
        throw new Error(data.error || 'Image upload failed.');
      }
      urls.push(data.url);
    }
    return urls;
  }

  private async saveProductForm(form: HTMLFormElement) {
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const sku = String(fd.get('sku') || '').trim();
    const categorySlug = String(fd.get('categorySlug') || 'jackets').trim();
    const subCategory = String(fd.get('subCategory') || '').trim();
    const badge = String(fd.get('badge') || '').trim();
    const description = String(fd.get('description') || '').trim();
    const sellingPrice = Number(fd.get('sellingPrice'));
    const wholesaleRaw = String(fd.get('wholesaleCost') || '').trim();
    const wholesaleCost = wholesaleRaw === '' ? null : Number(wholesaleRaw);
    const publicationStatus = String(fd.get('publicationStatus') || 'published');
    const isAvailable = fd.get('isAvailable') === 'on';

    const payload = {
      name,
      sku,
      categorySlug,
      subCategory,
      badge,
      description,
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
      btn.textContent = 'Saving...';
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
        this.onToast(data.error || 'Could not save product.');
        return;
      }
      this.editingProduct = null;
      await this.loadAllOwnerData();
      this.render();
      this.onToast(isEdit ? 'Product updated' : 'Product published to your store');
    } catch {
      this.onToast('Network error saving product.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Save Product';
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
            tagline: String(fd.get('tagline') || ''),
            heroTitle: String(fd.get('heroTitle') || ''),
            heroSubtitle: String(fd.get('heroSubtitle') || ''),
            location: String(fd.get('location') || ''),
            deliveryNote: String(fd.get('deliveryNote') || ''),
            whatsappNumber: String(fd.get('whatsappNumber') || ''),
            orderEmail: String(fd.get('orderEmail') || ''),
            phones
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(data.error || 'Failed to save store settings.');
          return;
        }
        await this.mount();
        this.onToast('Store settings saved');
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
          this.onToast(data.error || 'Could not update password.');
          return;
        }
        if (data.token) this.sessionToken = data.token;
        form.reset();
        this.onToast('Password updated securely');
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
          this.onToast(data.error || 'Failed to add model.');
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast('Runway model added');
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
          this.onToast(data.error || 'Failed to save render asset.');
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast('Garment render asset saved');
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
          this.onToast(`Uploaded ${urls.length} image(s)`);
        } catch (err) {
          this.onToast(err instanceof Error ? err.message : 'Upload failed.');
        }
        return;
      }

      if (tgt.id === 'op-model-file-input' && tgt instanceof HTMLInputElement && tgt.files?.length) {
        try {
          const [url] = await this.uploadDeviceImages(tgt.files);
          const urlInput = document.getElementById('op-model-image-url') as HTMLInputElement | null;
          if (urlInput && url) urlInput.value = url;
          this.onToast('Model photo uploaded');
        } catch (err) {
          this.onToast(err instanceof Error ? err.message : 'Upload failed.');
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
          this.onToast('Failed to update order status.');
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(
          status === 'cancelled'
            ? 'Order cancelled and item stock restored'
            : `Order updated to ${status}`
        );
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
          this.onToast('Store link copied');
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
          this.onToast('Failed to delete product.');
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast('Product deleted');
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
          this.onToast('Could not update stock.');
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast('Stock updated');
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
          this.onToast('Could not update variant stock.');
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast('Variant inventory saved');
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
          this.onToast('Failed to update runway pins.');
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast('Runway pin mapped');
      }
    });
  }

  private renderLoginScreen(): string {
    return `
      <div class="pr-auth-shell">
        <div class="pr-auth-card">
          <div class="pr-auth-top">
            <span class="pr-kicker">HAISEN Multi-Store Platform</span>
            <h1>Shop Owner Portal</h1>
            <p>Sign in with your private store username and password to manage your products, wholesale costs, inventory, orders, and runway studio.</p>
          </div>

          ${
            this.bannerError
              ? `<div class="pr-alert pr-alert--err" role="alert">${escapeHtml(this.bannerError)}</div>`
              : ''
          }

          <form id="op-login-form" class="pr-form">
            <label class="pr-field">
              <span>Username</span>
              <input name="username" type="text" autocomplete="username" required placeholder="Enter shop username">
            </label>
            <label class="pr-field">
              <span>Password</span>
              <input name="password" type="password" autocomplete="current-password" required placeholder="Enter private password">
            </label>
            <button type="submit" class="pr-btn pr-btn--pri">Sign In to My Store</button>
          </form>

          <div class="pr-auth-links">
            <button type="button" class="pr-link-btn" data-portal-nav="/">Back to Flagship Storefront</button>
            <button type="button" class="pr-link-btn" data-portal-nav="/platform">Platform Super Admin</button>
          </div>
        </div>
      </div>
    `;
  }

  private renderOverview(): string {
    const ov = this.overview;
    if (!ov) return '<p class="pr-muted">Loading overview...</p>';

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>Store Overview</h2>
            <p>Live metrics scoped exclusively to ${escapeHtml(this.owner?.shopName || '')}.</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-new-product">+ Add Product</button>
        </div>

        <div class="pr-kpi-grid">
          <article class="pr-kpi">
            <span>Revenue</span>
            <strong class="pr-num">${fmtMoney(ov.totalRevenue)}</strong>
            <small>${ov.totalOrders} total orders</small>
          </article>
          <article class="pr-kpi">
            <span>Wholesale Cost (Private)</span>
            <strong class="pr-num">${fmtMoney(ov.totalTrackedCost)}</strong>
            <small>Never exposed publicly</small>
          </article>
          <article class="pr-kpi">
            <span>Estimated Profit</span>
            <strong class="pr-num">${ov.estimatedProfit !== null ? fmtMoney(ov.estimatedProfit) : '—'}</strong>
            <small>Based on tracked items</small>
          </article>
          <article class="pr-kpi">
            <span>Catalog</span>
            <strong class="pr-num">${ov.publishedProducts} / ${ov.totalProducts}</strong>
            <small>Published products</small>
          </article>
          <article class="pr-kpi">
            <span>Low Stock Variants</span>
            <strong class="pr-num">${ov.lowStockVariants}</strong>
            <small>1–3 units remaining</small>
          </article>
          <article class="pr-kpi">
            <span>Sold Out Variants</span>
            <strong class="pr-num">${ov.outOfStockVariants}</strong>
            <small>${ov.totalCustomers} unique customers</small>
          </article>
        </div>

        <div class="pr-panel-box">
          <h3>Recent Orders</h3>
          ${
            this.orders.length === 0
              ? '<p class="pr-muted">No orders received yet.</p>'
              : `<div class="pr-list">${this.orders
                  .slice(0, 5)
                  .map(
                    (o) => `
                  <div class="pr-row">
                    <div>
                      <strong>#${escapeHtml(o.orderNumber)}</strong>
                      <p class="pr-sub">${escapeHtml(o.customerFullName)} · ${escapeHtml(o.governorate)} · ${o.totalQuantity} pcs</p>
                    </div>
                    <div class="pr-row-right">
                      <span class="pr-status pr-status--${o.status}">${escapeHtml(o.status)}</span>
                      <strong class="pr-num">${fmtMoney(o.totalAmount)}</strong>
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
    const filtered = this.products.filter((p) => {
      if (this.productCategoryFilter !== 'all' && p.categorySlug !== this.productCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q)
      );
    });

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>Products &amp; Private Costs</h2>
            <p>${this.products.length} products in your shop catalog.</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-new-product">+ Add Product</button>
        </div>

        <div class="pr-toolbar">
          <input id="op-prod-search" class="pr-input" type="search" value="${escapeHtml(this.productSearch)}" placeholder="Search product name or SKU...">
          <select id="op-prod-cat" class="pr-select">
            <option value="all"${this.productCategoryFilter === 'all' ? ' selected' : ''}>All categories</option>
            ${this.categories
              .map(
                (c) =>
                  `<option value="${escapeHtml(c.slug)}"${this.productCategoryFilter === c.slug ? ' selected' : ''}>${escapeHtml(c.label)}</option>`
              )
              .join('')}
          </select>
        </div>

        <div class="pr-prod-list">
          ${filtered
            .map(
              (p) => `
            <article class="pr-prod-card">
              <img src="${escapeHtml(p.primaryImageUrl)}" alt="${escapeHtml(p.name)}" loading="lazy">
              <div class="pr-prod-body">
                <div class="pr-prod-top">
                  <span class="pr-meta">${escapeHtml(p.sku)} · ${escapeHtml(p.categorySlug)}</span>
                  <span class="pr-status pr-status--${p.publicationStatus === 'published' && p.isAvailable ? 'active' : 'muted'}">${escapeHtml(
                    p.isAvailable ? p.publicationStatus : 'unavailable'
                  )}</span>
                </div>
                <h3>${escapeHtml(p.name)}</h3>
                <div class="pr-price-stats">
                  <span>Sell: <strong class="pr-num">${fmtMoney(p.sellingPrice)}</strong></span>
                  <span>Cost: <strong class="pr-num">${p.wholesaleCost !== null ? fmtMoney(p.wholesaleCost) : '—'}</strong></span>
                  <span>Stock: <strong class="pr-num">${p.totalStock}</strong></span>
                </div>
                <div class="pr-card-actions">
                  <button type="button" class="pr-btn pr-btn--sec" data-op-edit-prod="${p.id}">Edit</button>
                  <button type="button" class="pr-btn pr-btn--ghost" data-op-del-prod="${p.id}">Delete</button>
                </div>
              </div>
            </article>
          `
            )
            .join('')}
        </div>
      </section>
    `;
  }

  private renderProductEditor(): string {
    if (!this.editingProduct) return '';
    const p = this.editingProduct;
    const isEdit = Boolean(p.id);

    return `
      <div class="pr-modal-backdrop">
        <div class="pr-modal" role="dialog" aria-modal="true" aria-label="${isEdit ? 'Edit Product' : 'New Product'}">
          <div class="pr-modal-head">
            <h3>${isEdit ? `Edit: ${escapeHtml(p.name || '')}` : 'Add New Product'}</h3>
            <button type="button" class="pr-icon-close" id="op-editor-close" aria-label="Close">×</button>
          </div>

          <form id="op-product-form" class="pr-form">
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>Product Name *</span>
                <input name="name" required value="${escapeHtml(p.name || '')}" placeholder="e.g. Wool Bomber Jacket">
              </label>
              <label class="pr-field">
                <span>SKU</span>
                <input name="sku" value="${escapeHtml(p.sku || '')}" placeholder="Auto-generated if blank">
              </label>
            </div>

            <div class="pr-grid-3">
              <label class="pr-field">
                <span>Category</span>
                <select name="categorySlug">
                  ${['jackets', 'tops', 'pants', 'shoes', 'accessories', 'more']
                    .map(
                      (slug) =>
                        `<option value="${slug}"${p.categorySlug === slug ? ' selected' : ''}>${slug}</option>`
                    )
                    .join('')}
                </select>
              </label>
              <label class="pr-field">
                <span>Sub-Category</span>
                <input name="subCategory" value="${escapeHtml(p.subCategory || '')}" placeholder="e.g. Outerwear">
              </label>
              <label class="pr-field">
                <span>Badge (Optional)</span>
                <input name="badge" value="${escapeHtml(p.badge || '')}" placeholder="e.g. New Arrival">
              </label>
            </div>

            <div class="pr-grid-3">
              <label class="pr-field">
                <span>Selling Price (USD) *</span>
                <input name="sellingPrice" type="number" step="0.01" min="0.01" required value="${p.sellingPrice || ''}">
              </label>
              <label class="pr-field">
                <span>Private Wholesale Cost (Owner Only)</span>
                <input name="wholesaleCost" type="number" step="0.01" min="0" value="${p.wholesaleCost ?? ''}" placeholder="Private">
              </label>
              <label class="pr-field">
                <span>Publication Status</span>
                <select name="publicationStatus">
                  <option value="published"${p.publicationStatus === 'published' ? ' selected' : ''}>Published</option>
                  <option value="draft"${p.publicationStatus === 'draft' ? ' selected' : ''}>Draft</option>
                  <option value="archived"${p.publicationStatus === 'archived' ? ' selected' : ''}>Archived</option>
                </select>
              </label>
            </div>

            <label class="pr-check">
              <input type="checkbox" name="isAvailable"${p.isAvailable !== false ? ' checked' : ''}>
              <span>Available for customer purchase</span>
            </label>

            <label class="pr-field">
              <span>Description</span>
              <textarea name="description" rows="2">${escapeHtml(p.description || '')}</textarea>
            </label>

            <div class="pr-subbox">
              <div class="pr-subbox-head">
                <strong>Product Photos (${this.editingImages.length})</strong>
                <label class="pr-btn pr-btn--sec pr-upload-lbl">
                  Upload Photo(s)
                  <input id="op-image-file-input" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden>
                </label>
              </div>
              <div class="pr-inline-add">
                <input id="op-img-url-input" class="pr-input" type="url" placeholder="Or paste image URL (https://...)">
                <button type="button" class="pr-btn pr-btn--sec" id="op-add-img-url">Add URL</button>
              </div>
              <div class="pr-img-strip">
                ${this.editingImages
                  .map(
                    (im, idx) => `
                  <div class="pr-img-chip">
                    <img src="${escapeHtml(im.url)}" alt="">
                    <input type="text" data-op-img-color="${idx}" value="${escapeHtml(im.colorName)}" placeholder="Color tag">
                    <button type="button" data-op-rem-img="${idx}" aria-label="Remove image">×</button>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div class="pr-subbox">
              <div class="pr-subbox-head">
                <strong>Size &amp; Color Variants (${this.editingVariants.length})</strong>
                <button type="button" class="pr-btn pr-btn--sec" id="op-add-var-row">+ Add Variant</button>
              </div>
              <div class="pr-var-list">
                ${this.editingVariants
                  .map(
                    (v, idx) => `
                  <div class="pr-var-row">
                    <input data-op-var-field="sizeLabel" data-op-var-idx="${idx}" value="${escapeHtml(v.sizeLabel)}" placeholder="Size">
                    <input data-op-var-field="colorName" data-op-var-idx="${idx}" value="${escapeHtml(v.colorName)}" placeholder="Color">
                    <input data-op-var-field="colorHex" data-op-var-idx="${idx}" type="color" value="${escapeHtml(v.colorHex)}">
                    <input data-op-var-field="stockQty" data-op-var-idx="${idx}" type="number" min="0" value="${v.stockQty}" placeholder="Qty">
                    <label class="pr-check-sm">
                      <input data-op-var-field="isAvailable" data-op-var-idx="${idx}" type="checkbox"${v.isAvailable ? ' checked' : ''}>
                      <span>On</span>
                    </label>
                    <button type="button" class="pr-btn pr-btn--ghost" data-op-rem-var="${idx}">×</button>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div class="pr-modal-foot">
              <button type="submit" class="pr-btn pr-btn--pri">Save Product</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  private renderInventory(): string {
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
            <h2>Inventory &amp; Stock Control</h2>
            <p>Adjust live quantities per size and color. Orders automatically deduct confirmed quantities.</p>
          </div>
          <div class="pr-filter-row">
            <button type="button" class="pr-tab-sm${this.inventoryFilter === 'all' ? ' is-on' : ''}" data-op-inv-filter="all">All</button>
            <button type="button" class="pr-tab-sm${this.inventoryFilter === 'low' ? ' is-on' : ''}" data-op-inv-filter="low">Low Stock</button>
            <button type="button" class="pr-tab-sm${this.inventoryFilter === 'out' ? ' is-on' : ''}" data-op-inv-filter="out">Sold Out</button>
          </div>
        </div>

        <div class="pr-inv-list">
          ${rows
            .slice(0, 120)
            .map(
              ({ product, variant }) => `
            <div class="pr-inv-row">
              <div class="pr-inv-info">
                <strong>${escapeHtml(product.name)}</strong>
                <span>${escapeHtml(product.sku)} · Size ${escapeHtml(variant.sizeLabel)} · ${escapeHtml(variant.colorName)}</span>
              </div>
              <div class="pr-inv-controls">
                <button type="button" class="pr-step-btn" data-op-var-id="${variant.id}" data-op-stock-cur="${variant.stockQty}" data-op-stock-delta="-1">−</button>
                <input class="pr-qty-in" type="number" min="0" data-op-var-qty-input="${variant.id}" value="${variant.stockQty}">
                <button type="button" class="pr-step-btn" data-op-var-id="${variant.id}" data-op-stock-cur="${variant.stockQty}" data-op-stock-delta="1">+</button>
                <label class="pr-check-sm">
                  <input type="checkbox" data-op-var-avail-input="${variant.id}"${variant.isAvailable ? ' checked' : ''}>
                  <span>Active</span>
                </label>
                <button type="button" class="pr-btn pr-btn--sec" data-op-save-var="${variant.id}">Save</button>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    `;
  }

  private renderOrders(): string {
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>Store Orders</h2>
            <p>${this.orders.length} customer orders recorded for your shop.</p>
          </div>
        </div>

        ${
          this.orders.length === 0
            ? '<p class="pr-muted">No orders yet.</p>'
            : `<div class="pr-order-list">${this.orders
                .map((o) => {
                  const profit =
                    o.totalCost !== null ? o.totalAmount - o.totalCost : null;
                  return `
                  <article class="pr-order-card">
                    <div class="pr-order-top">
                      <div>
                        <strong>#${escapeHtml(o.orderNumber)}</strong>
                        <p class="pr-sub">${escapeHtml(o.baghdadTime)} · ${escapeHtml(o.customerFullName)} (${escapeHtml(o.customerPhone)})</p>
                        <p class="pr-sub">${escapeHtml(o.governorate)}, ${escapeHtml(o.city)} — ${escapeHtml(o.address)}</p>
                        ${o.notes ? `<p class="pr-sub">Note: ${escapeHtml(o.notes)}</p>` : ''}
                      </div>
                      <div class="pr-order-status-wrap">
                        <select data-op-order-status="${o.id}" class="pr-select">
                          ${['pending', 'confirmed', 'dispatched', 'delivered', 'cancelled']
                            .map(
                              (st) =>
                                `<option value="${st}"${o.status === st ? ' selected' : ''}>${st}</option>`
                            )
                            .join('')}
                        </select>
                        <strong class="pr-num">${fmtMoney(o.totalAmount)}</strong>
                        ${
                          profit !== null
                            ? `<small class="pr-sub">Est. profit: ${fmtMoney(profit)}</small>`
                            : ''
                        }
                      </div>
                    </div>
                    <ul class="pr-order-items">
                      ${o.items
                        .map(
                          (it) =>
                            `<li>${it.quantity}× ${escapeHtml(it.productName)} (${escapeHtml(it.sizeLabel)} / ${escapeHtml(it.colorName)}) — <span class="pr-num">${fmtMoney(it.lineTotal)}</span></li>`
                        )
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
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>Customers</h2>
            <p>${this.customers.length} customers who ordered from your storefront.</p>
          </div>
        </div>
        ${
          this.customers.length === 0
            ? '<p class="pr-muted">No customer records yet.</p>'
            : `<div class="pr-list">${this.customers
                .map(
                  (c) => `
              <div class="pr-row">
                <div>
                  <strong>${escapeHtml(c.fullName)}</strong>
                  <p class="pr-sub">${escapeHtml(c.phone)} · ${escapeHtml(c.governorate)}, ${escapeHtml(c.city)}</p>
                </div>
                <div class="pr-row-right">
                  <span class="pr-sub">${c.orderCount} orders</span>
                  <strong class="pr-num">${fmtMoney(c.totalSpent)}</strong>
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
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>Runway Models &amp; Virtual Garments</h2>
            <p>Manage 6+ runway models, pin products onto looks, and register on-model, AI preview, or 3D GLB assets.</p>
          </div>
        </div>

        <div class="pr-grid-2">
          <form id="op-runway-model-form" class="pr-panel-box pr-form">
            <h3>Add Runway Model (${this.runwayModels.length} active)</h3>
            <label class="pr-field">
              <span>Look Name *</span>
              <input name="name" required placeholder="e.g. Evening Knitwear Edit">
            </label>
            <label class="pr-field">
              <span>Subtitle</span>
              <input name="subtitle" placeholder="e.g. Model 07 · Studio">
            </label>
            <label class="pr-field">
              <span>Model Image URL *</span>
              <div class="pr-inline-add">
                <input id="op-model-image-url" name="imageUrl" required placeholder="/uploads/... or https://...">
                <label class="pr-btn pr-btn--sec pr-upload-lbl">
                  Upload
                  <input id="op-model-file-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>
                </label>
              </div>
            </label>
            <button type="submit" class="pr-btn pr-btn--pri">Add Model to Runway</button>
          </form>

          <form id="op-render-asset-form" class="pr-panel-box pr-form">
            <h3>Register Garment Preview / 3D Asset</h3>
            <label class="pr-field">
              <span>Product</span>
              <select name="productId" required>
                ${this.products
                  .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
                  .join('')}
              </select>
            </label>
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>Model</span>
                <select name="runwayModelId">
                  ${this.runwayModels
                    .map(
                      (m) =>
                        `<option value="${m.id}">Model ${escapeHtml(m.code)} · ${escapeHtml(m.name)}</option>`
                    )
                    .join('')}
                </select>
              </label>
              <label class="pr-field">
                <span>Asset Type</span>
                <select name="assetType">
                  <option value="on_model_photo">On-Model Photo</option>
                  <option value="ai_preview">AI Garment Preview</option>
                  <option value="garment_flat">Flat Garment Photo</option>
                  <option value="3d_glb">3D Garment (.glb)</option>
                </select>
              </label>
            </div>
            <label class="pr-field">
              <span>Color Name</span>
              <input name="colorName" placeholder="e.g. Warm Taupe">
            </label>
            <label class="pr-field">
              <span>Render Asset URL *</span>
              <input name="assetUrl" required placeholder="/assets/... or https://...">
            </label>
            <label class="pr-field">
              <span>Caption</span>
              <input name="caption" placeholder="Model wearing garment...">
            </label>
            <button type="submit" class="pr-btn pr-btn--pri">Save Render Asset</button>
          </form>
        </div>

        <div class="pr-panel-box">
          <h3>Active Runway Models (${this.runwayModels.length})</h3>
          <div class="pr-model-cards">
            ${this.runwayModels
              .map((m) => {
                const pins = this.runwayPins.filter((p) => p.runwayModelId === m.id);
                return `
                <div class="pr-model-card">
                  <img src="${escapeHtml(m.image640Url)}" alt="${escapeHtml(m.name)}">
                  <div class="pr-model-info">
                    <strong>Model ${escapeHtml(m.code)} · ${escapeHtml(m.name)}</strong>
                    <p class="pr-sub">${pins.length} garment pins mapped</p>
                    <div class="pr-pin-adder">
                      <select data-op-pin-product="${m.id}" class="pr-select">
                        <option value="">Add product pin...</option>
                        ${this.products
                          .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
                          .join('')}
                      </select>
                      <input type="number" min="10" max="90" value="50" data-op-pin-x="${m.id}" title="X %">
                      <input type="number" min="10" max="90" value="45" data-op-pin-y="${m.id}" title="Y %">
                      <button type="button" class="pr-btn pr-btn--sec" data-op-save-pins="${m.id}">Pin</button>
                    </div>
                  </div>
                </div>
              `;
              })
              .join('')}
          </div>
          ${
            this.renderAssets.length
              ? `<p class="pr-sub">${this.renderAssets.length} custom virtual fashion render asset(s) registered for this shop.</p>`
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
            <h2>Storefront Branding &amp; Security</h2>
            <p>Public storefront link: <code>/s/${escapeHtml(s.slug)}</code></p>
          </div>
        </div>

        <div class="pr-grid-2">
          <form id="op-shop-form" class="pr-panel-box pr-form">
            <h3>Branding &amp; Contact</h3>
            <label class="pr-field">
              <span>Store Name</span>
              <input name="name" required value="${escapeHtml(s.name)}">
            </label>
            <label class="pr-field">
              <span>Arabic Name</span>
              <input name="arabicName" value="${escapeHtml(s.arabicName)}">
            </label>
            <label class="pr-field">
              <span>Tagline</span>
              <input name="tagline" value="${escapeHtml(s.tagline)}">
            </label>
            <label class="pr-field">
              <span>Hero Headline</span>
              <input name="heroTitle" value="${escapeHtml(s.heroTitle)}">
            </label>
            <label class="pr-field">
              <span>Hero Description</span>
              <textarea name="heroSubtitle" rows="2">${escapeHtml(s.heroSubtitle)}</textarea>
            </label>
            <label class="pr-field">
              <span>Showroom Address</span>
              <input name="location" value="${escapeHtml(s.location)}">
            </label>
            <label class="pr-field">
              <span>Delivery Note</span>
              <input name="deliveryNote" value="${escapeHtml(s.deliveryNote)}">
            </label>
            <label class="pr-field">
              <span>Phone Numbers (comma-separated)</span>
              <input name="phones" value="${escapeHtml(s.phones.join(', '))}">
            </label>
            <label class="pr-field">
              <span>WhatsApp Number (digits only)</span>
              <input name="whatsappNumber" value="${escapeHtml(s.whatsappNumber)}">
            </label>
            <label class="pr-field">
              <span>Private Order Notification Email</span>
              <input name="orderEmail" type="email" value="${escapeHtml(s.orderEmail)}">
            </label>
            <button type="submit" class="pr-btn pr-btn--pri">Save Storefront Settings</button>
          </form>

          <form id="op-password-form" class="pr-panel-box pr-form">
            <h3>Change Owner Password</h3>
            <p class="pr-sub">Updating your password immediately revokes any older active login tokens.</p>
            <label class="pr-field">
              <span>Current Password</span>
              <input name="currentPassword" type="password" required>
            </label>
            <label class="pr-field">
              <span>New Password (min 8 characters)</span>
              <input name="newPassword" type="password" minlength="8" required>
            </label>
            <button type="submit" class="pr-btn pr-btn--pri">Update Password</button>
          </form>
        </div>
      </section>
    `;
  }

  public render() {
    if (this.loading) {
      this.root.innerHTML = `<div class="pr-loading"><p>Loading Shop Owner Workspace...</p></div>`;
      return;
    }

    if (!this.owner) {
      this.root.innerHTML = this.renderLoginScreen();
      return;
    }

    const tabs: Array<{ id: OwnerTab; label: string }> = [
      { id: 'overview', label: 'Overview' },
      { id: 'products', label: 'Products' },
      { id: 'inventory', label: 'Inventory' },
      { id: 'orders', label: 'Orders' },
      { id: 'customers', label: 'Customers' },
      { id: 'runway', label: 'Look Studio' },
      { id: 'settings', label: 'Storefront' }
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

    this.root.innerHTML = `
      <div class="pr-shell">
        <header class="pr-topbar">
          <div class="pr-brand-wrap">
            <span class="pr-kicker">Shop Owner Workspace</span>
            <strong>${escapeHtml(this.owner.shopName)}</strong>
            <span class="pr-slug">/s/${escapeHtml(this.owner.shopSlug)}</span>
          </div>
          <div class="pr-top-actions">
            <button type="button" class="pr-btn pr-btn--sec" id="op-copy-link">Copy Link</button>
            <button type="button" class="pr-btn pr-btn--sec" data-portal-nav="${escapeHtml(storePath)}">View Storefront</button>
            <button type="button" class="pr-btn pr-btn--ghost" id="op-logout">Sign Out</button>
          </div>
        </header>

        <div class="pr-layout">
          <nav class="pr-nav" aria-label="Shop owner sections">
            ${tabs
              .map(
                (t) => `
              <button
                type="button"
                class="pr-nav-btn${t.id === this.activeTab ? ' is-on' : ''}"
                data-op-tab="${t.id}"
              >${escapeHtml(t.label)}</button>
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
