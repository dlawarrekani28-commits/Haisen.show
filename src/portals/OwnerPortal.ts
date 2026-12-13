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
import {
  downloadCsvReport,
  downloadPdfReport,
  parseCsvProductsText
} from '../lib/reportExport.ts';

type OwnerTab =
  | 'overview'
  | 'products'
  | 'inventory'
  | 'restock'
  | 'suppliers'
  | 'orders'
  | 'expenses'
  | 'accounting'
  | 'returns'
  | 'alerts'
  | 'reports'
  | 'customers'
  | 'runway'
  | 'settings';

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
  costingMethod?: string;
  orderConfirmPolicy?: string;
  usdRateIqd?: number;
}

interface OwnerOverview {
  preset: string;
  totalSalesToday: number;
  totalSalesThisMonth: number;
  periodSales: number;
  totalPurchases: number;
  totalExpenses: number;
  totalCogs: number;
  grossProfit: number;
  netProfit: number;
  totalInventoryValue: number;
  numberOfProducts: number;
  totalProducts: number;
  publishedProducts: number;
  totalVariants: number;
  totalUnitsInStock: number;
  totalAvailableUnits: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  lowStockVariants: number;
  outOfStockVariants: number;
  incomingStockUnits: number;
  outstandingSupplierPayments: number;
  outstandingCustomerPayments: number;
  totalOrders: number;
  totalCustomers: number;
  totalRevenue: number;
  totalTrackedCost: number;
  estimatedProfit: number | null;
  recentOrders: Array<{
    id: number;
    orderNumber: string;
    customerFullName: string;
    governorate: string;
    status: string;
    paymentStatus: string;
    totalQuantity: number;
    totalAmount: number;
    createdAt: string;
  }>;
  recentPurchases: Array<{
    id: number;
    poNumber: string;
    supplierName: string;
    status: string;
    paymentStatus: string;
    totalAmount: number;
    createdAt: string;
  }>;
  recentExpenses: Array<{
    id: number;
    expenseNumber: string;
    category: string;
    description: string;
    status: string;
    baseAmount: number;
    expenseDate: string;
  }>;
  recentMovements: Array<{
    id: number;
    productName: string;
    movementType: string;
    bucket: string;
    qtyDelta: number;
    qtyAfter: number;
    reason: string;
    actorUsername: string;
    createdAt: string;
  }>;
}

interface OwnerVariant {
  id?: number;
  sizeLabel: string;
  colorName: string;
  colorHex: string;
  variantSku?: string;
  barcode?: string;
  stockQty: number;
  onHandQty?: number;
  reservedQty?: number;
  incomingQty?: number;
  damagedQty?: number;
  returnedInspectQty?: number;
  minStockLevel?: number;
  cost?: number | null;
  sellingPrice?: number | null;
  avgCost?: number;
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
  barcode?: string;
  name: string;
  nameAr?: string;
  nameKu?: string;
  categorySlug: string;
  subCategory: string;
  brandLabel?: string;
  badge: string;
  description: string;
  descriptionAr?: string;
  descriptionKu?: string;
  sellingPrice: number;
  wholesaleCost: number | null;
  minStockLevel?: number;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  discountPercent?: number;
  isArchived?: boolean;
  primaryImageUrl: string;
  images: OwnerProductImage[];
  variants: OwnerVariant[];
  isAvailable: boolean;
  publicationStatus: 'published' | 'draft' | 'archived';
  totalStock: number;
  physicalStock?: number;
  reservedStock?: number;
  incomingStock?: number;
  damagedStock?: number;
  returnedInspectStock?: number;
}

interface OwnerOrder {
  id: number;
  orderNumber: string;
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'dispatched' | 'delivered' | 'cancelled';
  customerFullName: string;
  customerPhone: string;
  governorate: string;
  city: string;
  address: string;
  notes: string;
  totalQuantity: number;
  discount?: number;
  deliveryFee?: number;
  totalAmount: number;
  totalCost: number | null;
  paymentMethod?: string;
  paymentStatus?: string;
  paidAmount?: number;
  sourceChannel?: string;
  currency?: string;
  baghdadTime: string;
  emailDelivered: boolean;
  createdAt: string;
  items: Array<{
    id: number;
    productId?: number | null;
    variantId?: number | null;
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

interface InventoryMovementRow {
  id: number;
  productId: number;
  variantId: number;
  productName: string;
  sku: string;
  sizeLabel: string;
  colorName: string;
  movementType: string;
  bucket: string;
  qtyBefore: number;
  qtyDelta: number;
  qtyAfter: number;
  unitCost: number;
  totalValue: number;
  reason: string;
  locationName: string;
  actorUsername: string;
  referenceType: string;
  referenceId: string;
  createdAt: string;
}

interface SupplierRow {
  id: number;
  name: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  paymentTerms: string;
  notes: string;
  status: string;
  poCount: number;
  totalPurchases: number;
  totalPayments: number;
  outstandingBalance: number;
  productsSupplied: string[];
}

interface PurchaseOrderRow {
  id: number;
  poNumber: string;
  supplierId: number;
  supplierName: string;
  status: string;
  currency: string;
  exchangeRateMicros: number;
  subtotalAmount: number;
  shippingFee: number;
  otherFees: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: string;
  supplierInvoiceNo: string;
  expectedDate: string | null;
  notes: string;
  createdAt: string;
  items: Array<{
    id: number;
    productId: number;
    variantId: number;
    productName: string;
    sizeLabel: string;
    colorName: string;
    sku: string;
    orderedQty: number;
    receivedQty: number;
    damagedQty: number;
    missingQty: number;
    unitCost: number;
    lineTotal: number;
  }>;
}

interface ExpenseRow {
  id: number;
  expenseNumber: string;
  category: string;
  description: string;
  currency: string;
  originalAmount: number;
  baseAmount: number;
  expenseDate: string;
  paymentMethod: string;
  accountId: number;
  accountLabel: string;
  supplierId: number | null;
  supplierName: string;
  payeeName: string;
  attachmentUrl: string;
  notes: string;
  status: string;
  voidReason: string;
}

interface ReturnRow {
  id: number;
  returnNumber: string;
  returnType: string;
  orderId: number | null;
  orderNumber: string;
  status: string;
  refundAmount: number;
  refundMethod: string;
  reason: string;
  createdAt: string;
  items: Array<{
    id: number;
    variantId: number;
    productName: string;
    sizeLabel: string;
    colorName: string;
    quantity: number;
    unitPrice: number;
    disposition: string;
  }>;
}

interface FinancialAccountRow {
  id: number;
  code: string;
  name: string;
  accountType: string;
  subType: string;
  currency: string;
  debitTotal: number;
  creditTotal: number;
  balance: number;
}

interface JournalEntryRow {
  id: number;
  entryNumber: string;
  entryDate: string;
  description: string;
  category: string;
  currency: string;
  baseAmount: number;
  createdBy: string;
  lines: Array<{
    accountId: number;
    accountCode: string;
    accountName: string;
    debitAmount: number;
    creditAmount: number;
    memo: string;
  }>;
}

interface StockAlertItem {
  variantId: number;
  productId: number;
  productName: string;
  sku: string;
  sizeLabel: string;
  colorName: string;
  availableQty: number;
  onHandQty: number;
  reservedQty: number;
  incomingQty: number;
  minStockLevel: number;
  sold30d: number;
  unitCost: number;
  suggestedReorderQty: number;
  alertType: string;
}

interface ReportResult {
  reportType: string;
  preset: string;
  from: string;
  to: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  summary: Array<{ label: string; value: string | number; isMoney?: boolean }>;
}

const fmtMoney = (n: number, currency = 'IQD') =>
  formatPrice(Number.isFinite(n) ? n : 0, getLang(), currency);

function escapeHtml(str: string): string {
  return String(str ?? '')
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

const REPORT_TYPES = [
  'profit_loss',
  'cash_flow',
  'trial_balance',
  'balance_sheet',
  'inventory_valuation',
  'daily_sales',
  'weekly_sales',
  'monthly_sales',
  'annual_sales',
  'purchases',
  'supplier_history',
  'outstanding_suppliers',
  'expenses',
  'inventory_movements',
  'stock_adjustments',
  'damaged_goods',
  'low_stock',
  'out_of_stock',
  'best_selling',
  'fast_moving',
  'slow_moving',
  'profit_by_product',
  'profit_by_category',
  'customer_balances',
  'returns_refunds'
];

const EXPENSE_CATEGORIES = [
  'rent',
  'salaries',
  'electricity',
  'internet',
  'packaging',
  'delivery',
  'advertising',
  'maintenance',
  'transportation',
  'other'
];

const MOVEMENT_TYPES = [
  'manual_increase',
  'manual_decrease',
  'damaged_goods',
  'lost_stolen',
  'stock_correction',
  'location_transfer'
];

export class OwnerPortal {
  private root: HTMLElement;
  private onNavigate: (path: string) => void;
  private onToast: (msg: string) => void;

  private sessionToken = '';
  private owner: OwnerProfile | null = null;
  private shop: OwnerShopInfo | null = null;
  private activeTab: OwnerTab = 'overview';
  private loading = true;
  private mounted = false;
  private bannerError = '';

  // Date range filter for Overview & Reports
  private datePreset = 'this_month';
  private dateFrom = '';
  private dateTo = '';

  // Data stores
  private overview: OwnerOverview | null = null;
  private categories: Array<{ slug: string; label: string }> = [];
  private products: OwnerProduct[] = [];
  private orders: OwnerOrder[] = [];
  private customers: OwnerCustomer[] = [];
  private runwayModels: OwnerRunwayModel[] = [];
  private runwayPins: OwnerRunwayPin[] = [];
  private renderAssets: OwnerRenderAsset[] = [];

  private movements: InventoryMovementRow[] = [];
  private suppliers: SupplierRow[] = [];
  private purchaseOrders: PurchaseOrderRow[] = [];
  private expenses: ExpenseRow[] = [];
  private returnsList: ReturnRow[] = [];
  private accounts: FinancialAccountRow[] = [];
  private journalEntries: JournalEntryRow[] = [];
  private alertsData: {
    lowStock: StockAlertItem[];
    outOfStock: StockAlertItem[];
    fastMoving: StockAlertItem[];
    slowMoving: StockAlertItem[];
    incoming: StockAlertItem[];
  } = { lowStock: [], outOfStock: [], fastMoving: [], slowMoving: [], incoming: [] };

  // Report Console state
  private reportType = 'profit_loss';
  private reportCatFilter = 'all';
  private reportSupplierFilter = '';
  private reportPayFilter = 'all';
  private reportData: ReportResult | null = null;

  // UI filters & modals
  private productSearch = '';
  private productCategoryFilter = 'all';
  private showArchivedProducts = false;
  private inventoryFilter: 'all' | 'low' | 'out' | 'incoming' | 'damaged' | 'inspect' = 'all';
  private supplierSearch = '';

  private editingProduct: Partial<OwnerProduct> | null = null;
  private editingVariants: OwnerVariant[] = [];
  private editingImages: OwnerProductImage[] = [];

  private showStockMoveModal = false;
  private editingSupplier: Partial<SupplierRow> | null = null;

  // PO Creation & Receiving modals
  private showNewPoModal = false;
  private poDraftSupplierId = '';
  private poDraftCurrency = 'IQD';
  private poDraftRate = '';
  private poDraftLines: Array<{ variantId: number; label: string; orderedQty: number; unitCost: number }> = [];
  private poIncludeNewProduct = false;
  private receivingPo: PurchaseOrderRow | null = null;
  private payingPo: PurchaseOrderRow | null = null;

  // POS / Order payment modals
  private showPosModal = false;
  private posLines: Array<{ variantId: number; label: string; quantity: number; unitPrice: number }> = [];
  private collectingOrder: OwnerOrder | null = null;

  // Expense, Accounting, Return modals
  private showExpenseModal = false;
  private expenseReceiptUrl = '';
  private showAccountModal = false;
  private showJournalModal = false;
  private showReturnModal = false;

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

  private buildDateQuery(): string {
    const q = new URLSearchParams();
    q.set('preset', this.datePreset);
    if (this.datePreset === 'custom') {
      if (this.dateFrom) q.set('from', this.dateFrom);
      if (this.dateTo) q.set('to', this.dateTo);
    }
    return q.toString();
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
    const dateQs = this.buildDateQuery();
    const [
      ovRes,
      prodRes,
      ordRes,
      custRes,
      rwRes,
      movRes,
      supRes,
      poRes,
      expRes,
      retRes,
      accRes,
      alertRes
    ] = await Promise.all([
      this.ownerFetch(`/api/owner/overview?${dateQs}`, { cache: 'no-store' }),
      this.ownerFetch('/api/owner/products', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/orders', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/customers', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/runway', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/inventory/movements', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/suppliers', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/purchase-orders', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/expenses', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/returns', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/accounting', { cache: 'no-store' }),
      this.ownerFetch('/api/owner/inventory/alerts', { cache: 'no-store' })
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
    if (movRes.ok) {
      const d = (await movRes.json()) as { movements: InventoryMovementRow[] };
      this.movements = d.movements || [];
    }
    if (supRes.ok) {
      const d = (await supRes.json()) as { suppliers: SupplierRow[] };
      this.suppliers = d.suppliers || [];
    }
    if (poRes.ok) {
      const d = (await poRes.json()) as { purchaseOrders: PurchaseOrderRow[] };
      this.purchaseOrders = d.purchaseOrders || [];
    }
    if (expRes.ok) {
      const d = (await expRes.json()) as { expenses: ExpenseRow[] };
      this.expenses = d.expenses || [];
    }
    if (retRes.ok) {
      const d = (await retRes.json()) as { returns: ReturnRow[] };
      this.returnsList = d.returns || [];
    }
    if (accRes.ok) {
      const d = (await accRes.json()) as {
        accounts: FinancialAccountRow[];
        entries: JournalEntryRow[];
      };
      this.accounts = d.accounts || [];
      this.journalEntries = d.entries || [];
    }
    if (alertRes.ok) {
      this.alertsData = await alertRes.json();
    }
    if (this.activeTab === 'reports') {
      await this.loadReport();
    }
  }

  private async loadReport() {
    const q = new URLSearchParams();
    q.set('type', this.reportType);
    q.set('preset', this.datePreset);
    if (this.datePreset === 'custom') {
      if (this.dateFrom) q.set('from', this.dateFrom);
      if (this.dateTo) q.set('to', this.dateTo);
    }
    if (this.reportCatFilter !== 'all') q.set('category', this.reportCatFilter);
    if (this.reportSupplierFilter) q.set('supplierId', this.reportSupplierFilter);
    if (this.reportPayFilter !== 'all') q.set('paymentStatus', this.reportPayFilter);

    const res = await this.ownerFetch(`/api/owner/reports?${q.toString()}`, { cache: 'no-store' });
    if (res.ok) {
      this.reportData = (await res.json()) as ReportResult;
    }
  }

  private getAllVariantsList(): Array<{
    variantId: number;
    productId: number;
    productName: string;
    sku: string;
    label: string;
    stockQty: number;
    onHandQty: number;
    avgCost: number;
    sellingPrice: number;
  }> {
    const out: Array<{
      variantId: number;
      productId: number;
      productName: string;
      sku: string;
      label: string;
      stockQty: number;
      onHandQty: number;
      avgCost: number;
      sellingPrice: number;
    }> = [];
    for (const p of this.products) {
      if (p.isArchived) continue;
      for (const v of p.variants) {
        if (!v.id) continue;
        out.push({
          variantId: v.id,
          productId: p.id,
          productName: p.name,
          sku: v.variantSku || p.sku,
          label: `${p.name} · ${v.sizeLabel} / ${v.colorName} (${v.variantSku || p.sku})`,
          stockQty: v.stockQty,
          onHandQty: v.onHandQty ?? v.stockQty,
          avgCost: v.avgCost ?? v.cost ?? p.wholesaleCost ?? 0,
          sellingPrice: v.sellingPrice ?? p.sellingPrice
        });
      }
    }
    return out;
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
        barcode: '',
        categorySlug: this.categories[0]?.slug || 'jackets',
        subCategory: 'Menswear',
        brandLabel: this.shop?.name || 'HAISEN',
        badge: '',
        description: '',
        descriptionAr: '',
        descriptionKu: '',
        sellingPrice: 0,
        wholesaleCost: null,
        minStockLevel: 3,
        isFeatured: false,
        isNewArrival: false,
        discountPercent: 0,
        publicationStatus: 'published',
        isAvailable: true
      };
      this.editingVariants = [
        { sizeLabel: 'M', colorName: 'Black', colorHex: '#18181b', stockQty: 10, minStockLevel: 3, isAvailable: true },
        { sizeLabel: 'L', colorName: 'Black', colorHex: '#18181b', stockQty: 10, minStockLevel: 3, isAvailable: true }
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
    const payload = {
      name: String(fd.get('name') || '').trim(),
      nameAr: String(fd.get('nameAr') || '').trim(),
      nameKu: String(fd.get('nameKu') || '').trim(),
      sku: String(fd.get('sku') || '').trim(),
      barcode: String(fd.get('barcode') || '').trim(),
      categorySlug: String(fd.get('categorySlug') || 'jackets').trim(),
      subCategory: String(fd.get('subCategory') || '').trim(),
      brandLabel: String(fd.get('brandLabel') || '').trim(),
      badge: String(fd.get('badge') || '').trim(),
      description: String(fd.get('description') || '').trim(),
      descriptionAr: String(fd.get('descriptionAr') || '').trim(),
      descriptionKu: String(fd.get('descriptionKu') || '').trim(),
      sellingPrice: Number(fd.get('sellingPrice')),
      wholesaleCost: String(fd.get('wholesaleCost') || '').trim() === '' ? null : Number(fd.get('wholesaleCost')),
      minStockLevel: Math.max(0, Number(fd.get('minStockLevel') || 3)),
      discountPercent: Math.max(0, Math.min(95, Number(fd.get('discountPercent') || 0))),
      isFeatured: fd.get('isFeatured') === 'on',
      isNewArrival: fd.get('isNewArrival') === 'on',
      publicationStatus: String(fd.get('publicationStatus') || 'published'),
      isAvailable: fd.get('isAvailable') === 'on',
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

  private openDraftPoWithAlert(alertItem: StockAlertItem) {
    this.activeTab = 'restock';
    this.showNewPoModal = true;
    this.poIncludeNewProduct = false;
    this.poDraftSupplierId = this.suppliers[0] ? String(this.suppliers[0].id) : '';
    this.poDraftLines = [
      {
        variantId: alertItem.variantId,
        label: `${alertItem.productName} · ${alertItem.sizeLabel} / ${alertItem.colorName}`,
        orderedQty: Math.max(5, alertItem.suggestedReorderQty || 10),
        unitCost: alertItem.unitCost || 10000
      }
    ];
    this.render();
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

      if (form.id === 'op-stock-move-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/inventory/adjust', {
          method: 'POST',
          body: JSON.stringify({
            variantId: Number(fd.get('variantId')),
            movementType: String(fd.get('movementType') || 'stock_correction'),
            quantity: Number(fd.get('quantity') || 0),
            locationName: String(fd.get('locationName') || 'Main Store'),
            reason: String(fd.get('reason') || '')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.showStockMoveModal = false;
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.movSaved'));
        return;
      }

      if (form.id === 'op-supplier-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const id = this.editingSupplier?.id;
        const res = await this.ownerFetch(id ? `/api/owner/suppliers/${id}` : '/api/owner/suppliers', {
          method: id ? 'PATCH' : 'POST',
          body: JSON.stringify({
            name: String(fd.get('name') || ''),
            companyName: String(fd.get('companyName') || ''),
            contactPerson: String(fd.get('contactPerson') || ''),
            phone: String(fd.get('phone') || ''),
            email: String(fd.get('email') || ''),
            address: String(fd.get('address') || ''),
            paymentTerms: String(fd.get('paymentTerms') || 'Net 30'),
            notes: String(fd.get('notes') || ''),
            status: String(fd.get('status') || 'active')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.editingSupplier = null;
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.supSaved'));
        return;
      }

      if (form.id === 'op-po-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const submitter = (e as SubmitEvent).submitter as HTMLButtonElement | null;
        const poStatus = submitter?.getAttribute('data-po-submit-status') || 'draft';

        let newProduct: Record<string, unknown> | null = null;
        if (this.poIncludeNewProduct && String(fd.get('np_name') || '').trim()) {
          newProduct = {
            name: String(fd.get('np_name') || '').trim(),
            nameAr: String(fd.get('np_nameAr') || '').trim(),
            nameKu: String(fd.get('np_nameKu') || '').trim(),
            sku: String(fd.get('np_sku') || '').trim(),
            categorySlug: String(fd.get('np_categorySlug') || 'more').trim(),
            sellingPrice: Number(fd.get('np_sellingPrice') || 15000),
            sizeLabel: String(fd.get('np_sizeLabel') || 'M').trim(),
            colorName: String(fd.get('np_colorName') || 'Black').trim(),
            orderedQty: Number(fd.get('np_orderedQty') || 1),
            unitCost: Number(fd.get('np_unitCost') || 0)
          };
        }

        const res = await this.ownerFetch('/api/owner/purchase-orders', {
          method: 'POST',
          body: JSON.stringify({
            supplierId: Number(fd.get('supplierId')),
            status: poStatus,
            currency: String(fd.get('currency') || 'IQD'),
            exchangeRate: fd.get('exchangeRate') ? Number(fd.get('exchangeRate')) : null,
            shippingFee: Number(fd.get('shippingFee') || 0),
            otherFees: Number(fd.get('otherFees') || 0),
            expectedDate: String(fd.get('expectedDate') || ''),
            supplierInvoiceNo: String(fd.get('supplierInvoiceNo') || ''),
            notes: String(fd.get('notes') || ''),
            items: this.poDraftLines,
            newProduct
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.showNewPoModal = false;
        this.poDraftLines = [];
        this.poIncludeNewProduct = false;
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.poCreated'));
        return;
      }

      if (form.id === 'op-po-receive-form' && this.receivingPo) {
        e.preventDefault();
        const fd = new FormData(form);
        const lines = this.receivingPo.items.map((it) => ({
          poItemId: it.id,
          receivedQty: Math.max(0, Number(fd.get(`rcv_${it.id}`) || 0)),
          damagedQty: Math.max(0, Number(fd.get(`dmg_${it.id}`) || 0)),
          missingQty: Math.max(0, Number(fd.get(`mis_${it.id}`) || 0))
        }));
        const res = await this.ownerFetch(`/api/owner/purchase-orders/${this.receivingPo.id}/receive`, {
          method: 'POST',
          body: JSON.stringify({
            supplierInvoiceNo: String(fd.get('supplierInvoiceNo') || ''),
            notes: String(fd.get('notes') || ''),
            lines
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.receivingPo = null;
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.poReceivedToast'));
        return;
      }

      if (form.id === 'op-po-pay-form' && this.payingPo) {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch(`/api/owner/purchase-orders/${this.payingPo.id}/pay`, {
          method: 'POST',
          body: JSON.stringify({
            amount: Number(fd.get('amount') || 0),
            currency: String(fd.get('currency') || 'IQD'),
            paymentMethod: String(fd.get('paymentMethod') || 'cash'),
            accountId: Number(fd.get('accountId')) || undefined,
            reference: String(fd.get('reference') || '')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.payingPo = null;
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('common.save'));
        return;
      }

      if (form.id === 'op-pos-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/orders/manual', {
          method: 'POST',
          body: JSON.stringify({
            customerFullName: String(fd.get('customerFullName') || 'Walk-in Customer'),
            customerPhone: String(fd.get('customerPhone') || '07700000000'),
            governorate: String(fd.get('governorate') || 'Baghdad'),
            city: String(fd.get('city') || 'Baghdad'),
            address: String(fd.get('address') || 'In-store POS'),
            discount: Number(fd.get('discount') || 0),
            deliveryFee: Number(fd.get('deliveryFee') || 0),
            paymentMethod: String(fd.get('paymentMethod') || 'cash'),
            markPaid: fd.get('markPaid') === 'on',
            fulfillNow: fd.get('fulfillNow') === 'on',
            items: this.posLines
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.showPosModal = false;
        this.posLines = [];
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('common.save'));
        return;
      }

      if (form.id === 'op-order-pay-form' && this.collectingOrder) {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch(`/api/owner/orders/${this.collectingOrder.id}/payment`, {
          method: 'POST',
          body: JSON.stringify({
            amount: Number(fd.get('amount') || 0),
            paymentMethod: String(fd.get('paymentMethod') || 'cash'),
            accountId: Number(fd.get('accountId')) || undefined
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.collectingOrder = null;
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('common.save'));
        return;
      }

      if (form.id === 'op-expense-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/expenses', {
          method: 'POST',
          body: JSON.stringify({
            category: String(fd.get('category') || 'other'),
            description: String(fd.get('description') || ''),
            amount: Number(fd.get('amount') || 0),
            currency: String(fd.get('currency') || 'IQD'),
            exchangeRate: fd.get('exchangeRate') ? Number(fd.get('exchangeRate')) : null,
            expenseDate: String(fd.get('expenseDate') || ''),
            paymentMethod: String(fd.get('paymentMethod') || 'cash'),
            accountId: Number(fd.get('accountId')) || undefined,
            supplierId: Number(fd.get('supplierId')) || null,
            payeeName: String(fd.get('payeeName') || ''),
            attachmentUrl: this.expenseReceiptUrl || String(fd.get('attachmentUrl') || ''),
            notes: String(fd.get('notes') || '')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.showExpenseModal = false;
        this.expenseReceiptUrl = '';
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.expSaved'));
        return;
      }

      if (form.id === 'op-account-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/accounting/accounts', {
          method: 'POST',
          body: JSON.stringify({
            code: String(fd.get('code') || ''),
            name: String(fd.get('name') || ''),
            accountType: String(fd.get('accountType') || 'asset'),
            subType: String(fd.get('subType') || 'bank'),
            currency: String(fd.get('currency') || 'IQD')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.showAccountModal = false;
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('common.save'));
        return;
      }

      if (form.id === 'op-journal-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/accounting/manual-journal', {
          method: 'POST',
          body: JSON.stringify({
            description: String(fd.get('description') || ''),
            debitAccountId: Number(fd.get('debitAccountId')),
            creditAccountId: Number(fd.get('creditAccountId')),
            amount: Number(fd.get('amount') || 0),
            currency: String(fd.get('currency') || 'IQD')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.showJournalModal = false;
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('common.save'));
        return;
      }

      if (form.id === 'op-rate-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/accounting/rates', {
          method: 'POST',
          body: JSON.stringify({
            fromCurrency: 'USD',
            rate: Number(fd.get('usdRate') || 1500)
          })
        });
        if (!res.ok) {
          this.onToast(t('portal.requestFailed', { status: res.status }));
          return;
        }
        await this.mount();
        this.onToast(t('common.save'));
        return;
      }

      if (form.id === 'op-policy-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/shop', {
          method: 'PATCH',
          body: JSON.stringify({
            costingMethod: String(fd.get('costingMethod') || 'weighted_average'),
            orderConfirmPolicy: String(fd.get('orderConfirmPolicy') || 'confirm_reserve')
          })
        });
        if (!res.ok) {
          this.onToast(t('portal.requestFailed', { status: res.status }));
          return;
        }
        await this.mount();
        this.onToast(t('owner.savedSettings'));
        return;
      }

      if (form.id === 'op-return-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await this.ownerFetch('/api/owner/returns', {
          method: 'POST',
          body: JSON.stringify({
            returnType: String(fd.get('returnType') || 'customer_return'),
            orderId: Number(fd.get('orderId')) || null,
            supplierId: Number(fd.get('supplierId')) || null,
            disposition: String(fd.get('disposition') || 'awaiting_inspection'),
            refundMethod: String(fd.get('refundMethod') || 'cash'),
            reason: String(fd.get('reason') || ''),
            items: [
              {
                variantId: Number(fd.get('variantId')),
                quantity: Math.max(1, Number(fd.get('quantity') || 1)),
                exchangeVariantId: Number(fd.get('exchangeVariantId')) || null
              }
            ]
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.showReturnModal = false;
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('common.save'));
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

      if (tgt.id === 'op-show-archived' && tgt instanceof HTMLInputElement) {
        this.showArchivedProducts = tgt.checked;
        this.render();
        return;
      }

      if (tgt.id === 'op-csv-import-input' && tgt instanceof HTMLInputElement && tgt.files?.[0]) {
        try {
          const text = await tgt.files[0].text();
          const rows = parseCsvProductsText(text);
          if (rows.length === 0) {
            this.onToast('No valid rows found in CSV file.');
            return;
          }
          const res = await this.ownerFetch('/api/owner/products/import-csv', {
            method: 'POST',
            body: JSON.stringify({ rows })
          });
          const d = (await res.json().catch(() => ({}))) as { importedCount?: number; error?: string };
          if (!res.ok) {
            this.onToast(translateApiError(d.error));
            return;
          }
          await this.loadAllOwnerData();
          this.render();
          this.onToast(`${d.importedCount || 0} products imported`);
        } catch {
          this.onToast('CSV import failed.');
        }
        return;
      }

      if (tgt.id === 'op-exp-file-input' && tgt instanceof HTMLInputElement && tgt.files?.length) {
        try {
          const [url] = await this.uploadDeviceImages(tgt.files);
          this.expenseReceiptUrl = url || '';
          this.onToast(t('common.save'));
        } catch (err) {
          this.onToast(err instanceof Error ? translateApiError(err.message) : t('portal.requestFailed', { status: 'Upload' }));
        }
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

      if (tgt.id === 'op-rep-type' || tgt.id === 'op-rep-cat' || tgt.id === 'op-rep-sup' || tgt.id === 'op-rep-pay') {
        if (tgt.id === 'op-rep-type') this.reportType = (tgt as HTMLSelectElement).value;
        if (tgt.id === 'op-rep-cat') this.reportCatFilter = (tgt as HTMLSelectElement).value;
        if (tgt.id === 'op-rep-sup') this.reportSupplierFilter = (tgt as HTMLSelectElement).value;
        if (tgt.id === 'op-rep-pay') this.reportPayFilter = (tgt as HTMLSelectElement).value;
        await this.loadReport();
        this.render();
        return;
      }

      const varField = tgt.getAttribute('data-op-var-field');
      if (varField) {
        const idx = Number(tgt.getAttribute('data-op-var-idx'));
        const row = this.editingVariants[idx];
        if (!row) return;
        const val = (tgt as HTMLInputElement).value;
        if (varField === 'sizeLabel') row.sizeLabel = val;
        else if (varField === 'colorName') row.colorName = val;
        else if (varField === 'colorHex') row.colorHex = val;
        else if (varField === 'variantSku') row.variantSku = val;
        else if (varField === 'barcode') row.barcode = val;
        else if (varField === 'cost') row.cost = val === '' ? null : Math.max(0, Number(val) || 0);
        else if (varField === 'sellingPrice') row.sellingPrice = val === '' ? null : Math.max(0, Number(val) || 0);
        else if (varField === 'minStockLevel') row.minStockLevel = Math.max(0, Number(val) || 0);
        else if (varField === 'stockQty') row.stockQty = Math.max(0, Number(val) || 0);
        else if (varField === 'isAvailable') row.isAvailable = (tgt as HTMLInputElement).checked;
        return;
      }

      const poLineField = tgt.getAttribute('data-po-line-field');
      if (poLineField) {
        const idx = Number(tgt.getAttribute('data-po-line-idx'));
        const row = this.poDraftLines[idx];
        if (row) {
          if (poLineField === 'orderedQty') row.orderedQty = Math.max(1, Number((tgt as HTMLInputElement).value) || 1);
          if (poLineField === 'unitCost') row.unitCost = Math.max(0, Number((tgt as HTMLInputElement).value) || 0);
        }
        return;
      }

      const posLineField = tgt.getAttribute('data-pos-line-field');
      if (posLineField) {
        const idx = Number(tgt.getAttribute('data-pos-line-idx'));
        const row = this.posLines[idx];
        if (row && posLineField === 'quantity') {
          row.quantity = Math.max(1, Number((tgt as HTMLInputElement).value) || 1);
        }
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
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(d.error) || t('portal.requestFailed', { status: res.status }));
          await this.loadAllOwnerData();
          this.render();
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
      } else if (tgt.id === 'op-sup-search') {
        this.supplierSearch = tgt.value;
        const caret = tgt.selectionStart || 0;
        this.render();
        const nextInput = document.getElementById('op-sup-search') as HTMLInputElement | null;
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
          if (tab === 'reports' && !this.reportData) {
            await this.loadReport();
          }
          this.render();
        }
        return;
      }

      const datePresetBtn = tgt.closest('[data-op-date-preset]');
      if (datePresetBtn) {
        this.datePreset = datePresetBtn.getAttribute('data-op-date-preset') || 'this_month';
        if (this.datePreset !== 'custom') {
          await this.loadAllOwnerData();
        }
        this.render();
        return;
      }

      if (tgt.closest('#op-apply-custom-date')) {
        const fromEl = document.getElementById('op-date-from') as HTMLInputElement | null;
        const toEl = document.getElementById('op-date-to') as HTMLInputElement | null;
        this.datePreset = 'custom';
        this.dateFrom = fromEl?.value || '';
        this.dateTo = toEl?.value || '';
        await this.loadAllOwnerData();
        this.render();
        return;
      }

      const invFilter = tgt.closest('[data-op-inv-filter]');
      if (invFilter) {
        this.inventoryFilter =
          (invFilter.getAttribute('data-op-inv-filter') as typeof this.inventoryFilter) || 'all';
        this.render();
        return;
      }

      // Product actions
      if (tgt.closest('#op-new-product')) {
        this.openProductEditor(null);
        return;
      }

      if (tgt.closest('#op-editor-close')) {
        this.editingProduct = null;
        this.render();
        return;
      }

      if (tgt.closest('#op-gen-sku-btn')) {
        const skuEl = this.root.querySelector('#op-product-form input[name="sku"]') as HTMLInputElement | null;
        const barEl = this.root.querySelector('#op-product-form input[name="barcode"]') as HTMLInputElement | null;
        const rnd = Math.floor(100000 + Math.random() * 899999);
        if (skuEl && !skuEl.value) skuEl.value = `HSN-${rnd}`;
        if (barEl && !barEl.value) barEl.value = `629${rnd}01`;
        return;
      }

      if (tgt.closest('#op-export-products-csv')) {
        const cols = ['SKU', 'Barcode', 'Name', 'NameAr', 'NameKu', 'Category', 'SubCategory', 'Brand', 'SellingPrice', 'WholesaleCost', 'MinStock', 'OnHand', 'Available', 'Status'];
        const rows = this.products.map((p) => [
          p.sku,
          p.barcode || '',
          p.name,
          p.nameAr || '',
          p.nameKu || '',
          p.categorySlug,
          p.subCategory,
          p.brandLabel || '',
          p.sellingPrice,
          p.wholesaleCost ?? '',
          p.minStockLevel ?? 3,
          p.physicalStock ?? p.totalStock,
          p.totalStock,
          p.isArchived ? 'archived' : p.publicationStatus
        ]);
        downloadCsvReport('haisen-products.csv', cols, rows);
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
          minStockLevel: 3,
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
        const d = (await res.json().catch(() => ({}))) as { archived?: boolean; error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(d.error));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(d.archived ? t('owner.archivedProduct') : t('owner.deletedProduct'));
        return;
      }

      // Inventory actions
      if (tgt.closest('#op-open-move-modal')) {
        this.showStockMoveModal = true;
        this.render();
        return;
      }
      if (tgt.closest('#op-close-move-modal')) {
        this.showStockMoveModal = false;
        this.render();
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
        const qtyInput = this.root.querySelector(`[data-op-var-qty-input="${vid}"]`) as HTMLInputElement | null;
        const availInput = this.root.querySelector(`[data-op-var-avail-input="${vid}"]`) as HTMLInputElement | null;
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

      // Suppliers actions
      if (tgt.closest('#op-new-supplier')) {
        this.editingSupplier = { paymentTerms: 'Net 30', status: 'active' };
        this.render();
        return;
      }
      const editSupBtn = tgt.closest('[data-op-edit-sup]');
      if (editSupBtn) {
        const id = Number(editSupBtn.getAttribute('data-op-edit-sup'));
        const found = this.suppliers.find((s) => s.id === id);
        if (found) {
          this.editingSupplier = { ...found };
          this.render();
        }
        return;
      }
      if (tgt.closest('#op-close-sup-modal')) {
        this.editingSupplier = null;
        this.render();
        return;
      }

      // PO actions
      if (tgt.closest('#op-new-po')) {
        this.showNewPoModal = true;
        this.poIncludeNewProduct = false;
        this.poDraftSupplierId = this.suppliers[0] ? String(this.suppliers[0].id) : '';
        if (this.poDraftLines.length === 0) {
          const firstV = this.getAllVariantsList()[0];
          if (firstV) {
            this.poDraftLines = [
              { variantId: firstV.variantId, label: firstV.label, orderedQty: 10, unitCost: firstV.avgCost || 10000 }
            ];
          }
        }
        this.render();
        return;
      }
      if (tgt.closest('#op-close-po-modal')) {
        this.showNewPoModal = false;
        this.render();
        return;
      }
      if (tgt.closest('#op-po-add-line')) {
        const sel = document.getElementById('op-po-variant-pick') as HTMLSelectElement | null;
        const vid = Number(sel?.value || 0);
        const found = this.getAllVariantsList().find((v) => v.variantId === vid);
        if (found) {
          this.poDraftLines.push({
            variantId: found.variantId,
            label: found.label,
            orderedQty: 5,
            unitCost: found.avgCost || 10000
          });
          this.render();
        }
        return;
      }
      const remPoLine = tgt.closest('[data-po-rem-line]');
      if (remPoLine) {
        this.poDraftLines.splice(Number(remPoLine.getAttribute('data-po-rem-line')), 1);
        this.render();
        return;
      }
      if (tgt.closest('#op-po-toggle-new-prod')) {
        this.poIncludeNewProduct = !this.poIncludeNewProduct;
        this.render();
        return;
      }

      const poStatusBtn = tgt.closest('[data-po-set-status]');
      if (poStatusBtn) {
        const poId = Number(poStatusBtn.getAttribute('data-po-id'));
        const status = poStatusBtn.getAttribute('data-po-set-status');
        const res = await this.ownerFetch(`/api/owner/purchase-orders/${poId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status })
        });
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(d.error));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('common.save'));
        return;
      }

      const poRcvBtn = tgt.closest('[data-po-receive]');
      if (poRcvBtn) {
        const poId = Number(poRcvBtn.getAttribute('data-po-receive'));
        this.receivingPo = this.purchaseOrders.find((p) => p.id === poId) || null;
        this.render();
        return;
      }
      if (tgt.closest('#op-close-rcv-modal')) {
        this.receivingPo = null;
        this.render();
        return;
      }

      const poPayBtn = tgt.closest('[data-po-pay]');
      if (poPayBtn) {
        const poId = Number(poPayBtn.getAttribute('data-po-pay'));
        this.payingPo = this.purchaseOrders.find((p) => p.id === poId) || null;
        this.render();
        return;
      }
      if (tgt.closest('#op-close-paypo-modal')) {
        this.payingPo = null;
        this.render();
        return;
      }

      // POS & Order payment
      if (tgt.closest('#op-open-pos')) {
        this.showPosModal = true;
        if (this.posLines.length === 0) {
          const first = this.getAllVariantsList().find((v) => v.stockQty > 0);
          if (first) {
            this.posLines = [
              { variantId: first.variantId, label: first.label, quantity: 1, unitPrice: first.sellingPrice }
            ];
          }
        }
        this.render();
        return;
      }
      if (tgt.closest('#op-close-pos')) {
        this.showPosModal = false;
        this.render();
        return;
      }
      if (tgt.closest('#op-pos-add-line')) {
        const sel = document.getElementById('op-pos-variant-pick') as HTMLSelectElement | null;
        const vid = Number(sel?.value || 0);
        const found = this.getAllVariantsList().find((v) => v.variantId === vid);
        if (found) {
          this.posLines.push({
            variantId: found.variantId,
            label: found.label,
            quantity: 1,
            unitPrice: found.sellingPrice
          });
          this.render();
        }
        return;
      }
      const remPosLine = tgt.closest('[data-pos-rem-line]');
      if (remPosLine) {
        this.posLines.splice(Number(remPosLine.getAttribute('data-pos-rem-line')), 1);
        this.render();
        return;
      }

      const ordCollectBtn = tgt.closest('[data-ord-collect]');
      if (ordCollectBtn) {
        const oid = Number(ordCollectBtn.getAttribute('data-ord-collect'));
        this.collectingOrder = this.orders.find((o) => o.id === oid) || null;
        this.render();
        return;
      }
      if (tgt.closest('#op-close-ordpay')) {
        this.collectingOrder = null;
        this.render();
        return;
      }

      // Expenses
      if (tgt.closest('#op-new-expense')) {
        this.showExpenseModal = true;
        this.expenseReceiptUrl = '';
        this.render();
        return;
      }
      if (tgt.closest('#op-close-expense')) {
        this.showExpenseModal = false;
        this.render();
        return;
      }
      const voidExpBtn = tgt.closest('[data-exp-void]');
      if (voidExpBtn) {
        const eid = Number(voidExpBtn.getAttribute('data-exp-void'));
        const res = await this.ownerFetch(`/api/owner/expenses/${eid}/void`, {
          method: 'POST',
          body: JSON.stringify({ reason: 'Voided from dashboard' })
        });
        if (!res.ok) {
          this.onToast(t('portal.requestFailed', { status: res.status }));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.expVoided'));
        return;
      }

      // Accounting modals
      if (tgt.closest('#op-new-account')) {
        this.showAccountModal = true;
        this.render();
        return;
      }
      if (tgt.closest('#op-close-account')) {
        this.showAccountModal = false;
        this.render();
        return;
      }
      if (tgt.closest('#op-new-journal')) {
        this.showJournalModal = true;
        this.render();
        return;
      }
      if (tgt.closest('#op-close-journal')) {
        this.showJournalModal = false;
        this.render();
        return;
      }

      // Returns & inspection
      if (tgt.closest('#op-new-return')) {
        this.showReturnModal = true;
        this.render();
        return;
      }
      if (tgt.closest('#op-close-return')) {
        this.showReturnModal = false;
        this.render();
        return;
      }
      const inspectBtn = tgt.closest('[data-ret-inspect]');
      if (inspectBtn) {
        const rid = Number(inspectBtn.getAttribute('data-ret-id'));
        const disposition = inspectBtn.getAttribute('data-ret-inspect');
        const res = await this.ownerFetch(`/api/owner/returns/${rid}/inspect`, {
          method: 'POST',
          body: JSON.stringify({ disposition })
        });
        if (!res.ok) {
          this.onToast(t('portal.requestFailed', { status: res.status }));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('common.save'));
        return;
      }

      // Alerts -> Create Draft PO
      const draftFromAlertBtn = tgt.closest('[data-alert-draft-po]');
      if (draftFromAlertBtn) {
        const vid = Number(draftFromAlertBtn.getAttribute('data-alert-draft-po'));
        const allAlerts = [
          ...this.alertsData.outOfStock,
          ...this.alertsData.lowStock,
          ...this.alertsData.fastMoving,
          ...this.alertsData.slowMoving
        ];
        const found = allAlerts.find((a) => a.variantId === vid);
        if (found) this.openDraftPoWithAlert(found);
        return;
      }

      // Reports exports
      if (tgt.closest('#op-rep-csv') && this.reportData) {
        downloadCsvReport(
          `haisen-${this.reportData.reportType}-${this.reportData.preset}.csv`,
          this.reportData.columns,
          this.reportData.rows
        );
        return;
      }
      if (tgt.closest('#op-rep-pdf') && this.reportData) {
        const cur = this.shop?.currency || 'IQD';
        const locStore = getLocalizedStoreInfo(
          this.shop || { slug: this.owner?.shopSlug || 'haisen', name: this.owner?.shopName || 'HAISEN' }
        );
        await downloadPdfReport({
          filename: `haisen-${this.reportData.reportType}-${this.reportData.preset}.pdf`,
          shopTitle: locStore.displayTitle,
          reportTitle: t(`owner.rep_${this.reportData.reportType}`),
          dateRangeLabel: `${this.reportData.from.slice(0, 10)} → ${this.reportData.to.slice(0, 10)}`,
          lang: getLang(),
          summary: this.reportData.summary.map((s) => ({
            label: s.label,
            value: s.isMoney ? fmtMoney(Number(s.value), cur) : String(s.value)
          })),
          columns: this.reportData.columns,
          rows: this.reportData.rows
        });
        return;
      }

      const pinFormSave = tgt.closest('[data-op-save-pins]');
      if (pinFormSave) {
        const modelId = Number(pinFormSave.getAttribute('data-op-save-pins'));
        const select = this.root.querySelector(`[data-op-pin-product="${modelId}"]`) as HTMLSelectElement | null;
        const posXInput = this.root.querySelector(`[data-op-pin-x="${modelId}"]`) as HTMLInputElement | null;
        const posYInput = this.root.querySelector(`[data-op-pin-y="${modelId}"]`) as HTMLInputElement | null;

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

  private renderDateFilterBar(): string {
    const presets: Array<{ id: string; label: string }> = [
      { id: 'today', label: t('owner.dateToday') },
      { id: 'yesterday', label: t('owner.dateYesterday') },
      { id: 'last7', label: t('owner.dateLast7') },
      { id: 'this_month', label: t('owner.dateThisMonth') },
      { id: 'last_month', label: t('owner.dateLastMonth') },
      { id: 'custom', label: t('owner.dateCustom') },
      { id: 'all', label: t('owner.dateAll') }
    ];
    return `
      <div class="pr-date-bar">
        <div class="pr-filter-row">
          ${presets
            .map(
              (p) =>
                `<button type="button" class="pr-tab-sm${this.datePreset === p.id ? ' is-on' : ''}" data-op-date-preset="${p.id}">${escapeHtml(p.label)}</button>`
            )
            .join('')}
        </div>
        ${
          this.datePreset === 'custom'
            ? `
          <div class="pr-date-custom">
            <label><span>${escapeHtml(t('owner.dateFrom'))}</span><input id="op-date-from" type="date" value="${escapeHtml(this.dateFrom)}"></label>
            <label><span>${escapeHtml(t('owner.dateTo'))}</span><input id="op-date-to" type="date" value="${escapeHtml(this.dateTo)}"></label>
            <button type="button" class="pr-btn pr-btn--pri" id="op-apply-custom-date">${escapeHtml(t('owner.applyFilter'))}</button>
          </div>
        `
            : ''
        }
      </div>
    `;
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
    const cur = this.shop?.currency || 'IQD';

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.overviewTitle'))}</h2>
            <p>${escapeHtml(t('owner.overviewSub', { slug: this.owner?.shopSlug || 'haisen' }))}</p>
          </div>
          <div class="pr-top-actions">
            <button type="button" class="pr-btn pr-btn--sec" id="op-open-pos">${escapeHtml(t('owner.posNewOrder'))}</button>
            <button type="button" class="pr-btn pr-btn--pri" id="op-new-product">${escapeHtml(t('owner.addProduct'))}</button>
          </div>
        </div>

        ${this.renderDateFilterBar()}

        <div class="pr-kpi-grid pr-kpi-grid--4">
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiSalesToday'))}</span>
            <strong class="pr-num">${fmtMoney(ov.totalSalesToday, cur)}</strong>
            <small>${escapeHtml(t('owner.kpiOrders'))}: <span class="ltr-num">${ov.totalOrders}</span></small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiSalesMonth'))}</span>
            <strong class="pr-num">${fmtMoney(ov.totalSalesThisMonth, cur)}</strong>
            <small>${escapeHtml(t('owner.kpiRevenue'))}: <span class="pr-num">${fmtMoney(ov.periodSales, cur)}</span></small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiTotalPurchases'))}</span>
            <strong class="pr-num">${fmtMoney(ov.totalPurchases, cur)}</strong>
            <small>${escapeHtml(t('owner.kpiIncomingStock'))}: <span class="ltr-num">${ov.incomingStockUnits}</span></small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiTotalExpenses'))}</span>
            <strong class="pr-num">${fmtMoney(ov.totalExpenses, cur)}</strong>
            <small>${escapeHtml(t('owner.tabExpenses'))}</small>
          </article>

          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiGrossProfit'))}</span>
            <strong class="pr-num">${fmtMoney(ov.grossProfit, cur)}</strong>
            <small>COGS: <span class="pr-num">${fmtMoney(ov.totalCogs, cur)}</span></small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiNetProfit'))}</span>
            <strong class="pr-num">${fmtMoney(ov.netProfit, cur)}</strong>
            <small>${escapeHtml(t('owner.kpiSubProfit'))}</small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiInventoryValue'))}</span>
            <strong class="pr-num">${fmtMoney(ov.totalInventoryValue, cur)}</strong>
            <small>${escapeHtml(t('owner.kpiUnitsInStock'))}: <span class="ltr-num">${ov.totalUnitsInStock}</span></small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiNumProducts'))}</span>
            <strong class="pr-num">${ov.publishedProducts} / ${ov.numberOfProducts}</strong>
            <small>${escapeHtml(t('owner.kpiCustomers'))}: <span class="ltr-num">${ov.totalCustomers}</span></small>
          </article>

          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiLowStockProds'))}</span>
            <strong class="pr-num">${ov.lowStockProducts}</strong>
            <small>${escapeHtml(t('owner.lowStockAlerts'))}: <span class="ltr-num">${ov.lowStockVariants}</span></small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiOutOfStockProds'))}</span>
            <strong class="pr-num">${ov.outOfStockProducts}</strong>
            <small>${escapeHtml(t('owner.filterOut'))}: <span class="ltr-num">${ov.outOfStockVariants}</span></small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiOutstandingSuppliers'))}</span>
            <strong class="pr-num">${fmtMoney(ov.outstandingSupplierPayments, cur)}</strong>
            <small>${escapeHtml(t('owner.tabSuppliers'))}</small>
          </article>
          <article class="pr-kpi">
            <span>${escapeHtml(t('owner.kpiOutstandingCustomers'))}</span>
            <strong class="pr-num">${fmtMoney(ov.outstandingCustomerPayments, cur)}</strong>
            <small>${escapeHtml(t('owner.tabOrders'))}</small>
          </article>
        </div>

        <div class="pr-grid-2">
          <div class="pr-panel-box">
            <h3>${escapeHtml(t('owner.feedRecentOrders'))}</h3>
            ${
              ov.recentOrders.length === 0
                ? `<p class="pr-muted">${escapeHtml(t('owner.noOrdersYet'))}</p>`
                : `<div class="pr-list">${ov.recentOrders
                    .map(
                      (o) => `
                    <div class="pr-row">
                      <div>
                        <strong class="ltr-num">#${escapeHtml(o.orderNumber)}</strong>
                        <p class="pr-sub">${escapeHtml(o.customerFullName)} · ${escapeHtml(getLocalizedGovernorate(o.governorate))}</p>
                      </div>
                      <div class="pr-row-right">
                        <span class="pr-status pr-status--${o.status}">${escapeHtml(getLocalizedOrderStatus(o.status))}</span>
                        <strong class="pr-num">${fmtMoney(o.totalAmount, cur)}</strong>
                      </div>
                    </div>`
                    )
                    .join('')}</div>`
            }
          </div>

          <div class="pr-panel-box">
            <h3>${escapeHtml(t('owner.feedRecentPurchases'))}</h3>
            ${
              ov.recentPurchases.length === 0
                ? `<p class="pr-muted">—</p>`
                : `<div class="pr-list">${ov.recentPurchases
                    .map(
                      (po) => `
                    <div class="pr-row">
                      <div>
                        <strong class="ltr-num">#${escapeHtml(po.poNumber)}</strong>
                        <p class="pr-sub">${escapeHtml(po.supplierName)}</p>
                      </div>
                      <div class="pr-row-right">
                        <span class="pr-status">${escapeHtml(t(`owner.poStatus_${po.status}`))}</span>
                        <strong class="pr-num">${fmtMoney(po.totalAmount, cur)}</strong>
                      </div>
                    </div>`
                    )
                    .join('')}</div>`
            }
          </div>

          <div class="pr-panel-box">
            <h3>${escapeHtml(t('owner.feedRecentExpenses'))}</h3>
            ${
              ov.recentExpenses.length === 0
                ? `<p class="pr-muted">—</p>`
                : `<div class="pr-list">${ov.recentExpenses
                    .map(
                      (e) => `
                    <div class="pr-row">
                      <div>
                        <strong>${escapeHtml(e.description)}</strong>
                        <p class="pr-sub">${escapeHtml(t(`owner.expCat_${e.category}`))} · <span class="ltr-num">${escapeHtml(e.expenseDate.slice(0, 10))}</span></p>
                      </div>
                      <div class="pr-row-right">
                        <span class="pr-status pr-status--${e.status === 'voided' ? 'cancelled' : 'active'}">${escapeHtml(e.status)}</span>
                        <strong class="pr-num">${fmtMoney(e.baseAmount, cur)}</strong>
                      </div>
                    </div>`
                    )
                    .join('')}</div>`
            }
          </div>

          <div class="pr-panel-box">
            <h3>${escapeHtml(t('owner.feedRecentMovements'))}</h3>
            ${
              ov.recentMovements.length === 0
                ? `<p class="pr-muted">—</p>`
                : `<div class="pr-list">${ov.recentMovements
                    .map(
                      (m) => `
                    <div class="pr-row">
                      <div>
                        <strong>${escapeHtml(m.productName)}</strong>
                        <p class="pr-sub">${escapeHtml(t(`owner.mov_${m.movementType}`))} · ${escapeHtml(m.reason || m.actorUsername)}</p>
                      </div>
                      <div class="pr-row-right">
                        <strong class="pr-num ltr-num">${m.qtyDelta >= 0 ? `+${m.qtyDelta}` : m.qtyDelta} → ${m.qtyAfter}</strong>
                      </div>
                    </div>`
                    )
                    .join('')}</div>`
            }
          </div>
        </div>
      </section>
    `;
  }

  private renderProducts(): string {
    const q = this.productSearch.trim().toLowerCase();
    const lang = getLang();
    const cur = this.shop?.currency || 'IQD';
    const filtered = this.products.filter((p) => {
      if (!this.showArchivedProducts && p.isArchived) return false;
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
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.brandLabel || '').toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q)
      );
    });

    const getPubLabel = (p: OwnerProduct) => {
      if (p.isArchived || p.publicationStatus === 'archived') return t('owner.statusArchived');
      if (!p.isAvailable) return t('common.outOfStock');
      if (p.publicationStatus === 'draft') return t('owner.statusDraft');
      return t('owner.statusPublished');
    };

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.productsTitle', { count: filtered.length }))}</h2>
            <p>${escapeHtml(t('owner.productsSub'))}</p>
          </div>
          <div class="pr-top-actions">
            <button type="button" class="pr-btn pr-btn--sec" id="op-export-products-csv">${escapeHtml(t('owner.exportCsv'))}</button>
            <label class="pr-btn pr-btn--sec pr-upload-lbl">
              ${escapeHtml(t('owner.importCsv'))}
              <input id="op-csv-import-input" type="file" accept=".csv,text/csv" hidden>
            </label>
            <button type="button" class="pr-btn pr-btn--pri" id="op-new-product">${escapeHtml(t('owner.addProduct'))}</button>
          </div>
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
          <label class="pr-check-sm">
            <input id="op-show-archived" type="checkbox"${this.showArchivedProducts ? ' checked' : ''}>
            <span>${escapeHtml(t('owner.statusArchived'))}</span>
          </label>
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
                <p class="pr-sub">
                  ${p.brandLabel ? `${escapeHtml(p.brandLabel)} · ` : ''}
                  ${p.barcode ? `<span class="ltr-num">${escapeHtml(p.barcode)}</span>` : ''}
                  ${p.discountPercent ? ` · -${p.discountPercent}%` : ''}
                </p>
                <div class="pr-price-stats">
                  <span>${escapeHtml(t('owner.thSelling'))}: <strong class="pr-num">${fmtMoney(p.sellingPrice, cur)}</strong></span>
                  <span>${escapeHtml(t('owner.thWholesale'))}: <strong class="pr-num">${p.wholesaleCost !== null ? fmtMoney(p.wholesaleCost, cur) : '—'}</strong></span>
                  <span>${escapeHtml(t('owner.bucketAvailable'))}: <strong class="pr-num">${p.totalStock}</strong></span>
                  <span>${escapeHtml(t('owner.bucketOnHand'))}: <strong class="pr-num">${p.physicalStock ?? p.totalStock}</strong></span>
                </div>
                <div class="pr-card-actions">
                  <button type="button" class="pr-btn pr-btn--sec" data-op-edit-prod="${p.id}">${escapeHtml(t('common.edit'))}</button>
                  <button type="button" class="pr-btn pr-btn--ghost" data-op-del-prod="${p.id}">${escapeHtml(t('owner.archiveBtn'))}</button>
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
                <span>${escapeHtml(t('owner.fieldBarcode'))}</span>
                <div class="pr-inline-add">
                  <input name="barcode" value="${escapeHtml(p.barcode || '')}" placeholder="629..." dir="ltr">
                  <button type="button" class="pr-btn pr-btn--sec" id="op-gen-sku-btn">${escapeHtml(t('owner.genSkuBarcode'))}</button>
                </div>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldBrand'))}</span>
                <input name="brandLabel" value="${escapeHtml(p.brandLabel || this.shop?.name || 'HAISEN')}">
              </label>
            </div>

            <div class="pr-grid-3">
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
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldBadge'))}</span>
                <input name="badge" value="${escapeHtml(p.badge || '')}" placeholder="New Arrival">
              </label>
            </div>

            <div class="pr-grid-4">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldSelling'))}</span>
                <input name="sellingPrice" type="number" step="1" min="1" required value="${p.sellingPrice || ''}" placeholder="25000" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldWholesale'))}</span>
                <input name="wholesaleCost" type="number" step="1" min="0" value="${p.wholesaleCost ?? ''}" placeholder="0" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldMinStock'))}</span>
                <input name="minStockLevel" type="number" min="0" value="${p.minStockLevel ?? 3}" dir="ltr">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldDiscount'))}</span>
                <input name="discountPercent" type="number" min="0" max="95" value="${p.discountPercent ?? 0}" dir="ltr">
              </label>
            </div>

            <div class="pr-grid-2">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.fieldPubStatus'))}</span>
                <select name="publicationStatus">
                  <option value="published"${p.publicationStatus === 'published' ? ' selected' : ''}>${escapeHtml(t('owner.statusPublished'))}</option>
                  <option value="draft"${p.publicationStatus === 'draft' ? ' selected' : ''}>${escapeHtml(t('owner.statusDraft'))}</option>
                  <option value="archived"${p.publicationStatus === 'archived' ? ' selected' : ''}>${escapeHtml(t('owner.statusArchived'))}</option>
                </select>
              </label>
              <div class="pr-filter-row" style="align-items:flex-end;">
                <label class="pr-check-sm">
                  <input type="checkbox" name="isAvailable"${p.isAvailable !== false ? ' checked' : ''}>
                  <span>${escapeHtml(t('owner.fieldAvailable'))}</span>
                </label>
                <label class="pr-check-sm">
                  <input type="checkbox" name="isFeatured"${p.isFeatured ? ' checked' : ''}>
                  <span>${escapeHtml(t('owner.flagFeatured'))}</span>
                </label>
                <label class="pr-check-sm">
                  <input type="checkbox" name="isNewArrival"${p.isNewArrival ? ' checked' : ''}>
                  <span>${escapeHtml(t('owner.flagNewArrival'))}</span>
                </label>
              </div>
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
                  <div class="pr-var-row pr-var-row--ext">
                    <input data-op-var-field="sizeLabel" data-op-var-idx="${idx}" value="${escapeHtml(v.sizeLabel)}" placeholder="${escapeHtml(t('owner.sizePlaceholder'))}">
                    <input data-op-var-field="colorName" data-op-var-idx="${idx}" value="${escapeHtml(v.colorName)}" placeholder="${escapeHtml(t('owner.colorPlaceholder'))}">
                    <input data-op-var-field="colorHex" data-op-var-idx="${idx}" type="color" value="${escapeHtml(v.colorHex)}">
                    <input data-op-var-field="variantSku" data-op-var-idx="${idx}" value="${escapeHtml(v.variantSku || '')}" placeholder="Var SKU" dir="ltr">
                    <input data-op-var-field="cost" data-op-var-idx="${idx}" type="number" min="0" value="${v.cost ?? ''}" placeholder="Cost" dir="ltr">
                    <input data-op-var-field="sellingPrice" data-op-var-idx="${idx}" type="number" min="0" value="${v.sellingPrice ?? ''}" placeholder="Price" dir="ltr">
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
    const cur = this.shop?.currency || 'IQD';
    const rows: Array<{ product: OwnerProduct; variant: OwnerVariant }> = [];
    for (const p of this.products) {
      if (p.isArchived) continue;
      for (const v of p.variants) {
        const minLvl = Math.max(1, v.minStockLevel || p.minStockLevel || 3);
        if (this.inventoryFilter === 'out' && v.stockQty > 0 && v.isAvailable) continue;
        if (this.inventoryFilter === 'low' && (v.stockQty === 0 || v.stockQty > minLvl)) continue;
        if (this.inventoryFilter === 'incoming' && !(v.incomingQty && v.incomingQty > 0)) continue;
        if (this.inventoryFilter === 'damaged' && !(v.damagedQty && v.damagedQty > 0)) continue;
        if (this.inventoryFilter === 'inspect' && !(v.returnedInspectQty && v.returnedInspectQty > 0)) continue;
        rows.push({ product: p, variant: v });
      }
    }

    const filterBtns: Array<{ id: OwnerPortal['inventoryFilter']; label: string }> = [
      { id: 'all', label: t('owner.filterAll') },
      { id: 'low', label: t('owner.filterLow') },
      { id: 'out', label: t('owner.filterOut') },
      { id: 'incoming', label: t('owner.bucketIncoming') },
      { id: 'damaged', label: t('owner.bucketDamaged') },
      { id: 'inspect', label: t('owner.bucketReturned') }
    ];

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.inventoryTitle', { count: rows.length }))}</h2>
            <p>${escapeHtml(t('owner.inventorySub'))}</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-open-move-modal">${escapeHtml(t('owner.invRecordMovement'))}</button>
        </div>

        <div class="pr-filter-row">
          ${filterBtns
            .map(
              (f) =>
                `<button type="button" class="pr-tab-sm${this.inventoryFilter === f.id ? ' is-on' : ''}" data-op-inv-filter="${f.id}">${escapeHtml(f.label)}</button>`
            )
            .join('')}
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
                <span><span class="ltr-num">${escapeHtml(variant.variantSku || product.sku)}</span> · ${escapeHtml(t('owner.thSize'))}: ${escapeHtml(sz)} · ${escapeHtml(col)}</span>
                <div class="pr-bucket-row">
                  <span>${escapeHtml(t('owner.bucketOnHand'))}: <b class="ltr-num">${variant.onHandQty ?? variant.stockQty}</b></span>
                  <span>${escapeHtml(t('owner.bucketAvailable'))}: <b class="ltr-num">${variant.stockQty}</b></span>
                  <span>${escapeHtml(t('owner.bucketReserved'))}: <b class="ltr-num">${variant.reservedQty ?? 0}</b></span>
                  <span>${escapeHtml(t('owner.bucketIncoming'))}: <b class="ltr-num">${variant.incomingQty ?? 0}</b></span>
                  <span>${escapeHtml(t('owner.bucketDamaged'))}: <b class="ltr-num">${variant.damagedQty ?? 0}</b></span>
                  <span>${escapeHtml(t('owner.bucketReturned'))}: <b class="ltr-num">${variant.returnedInspectQty ?? 0}</b></span>
                  <span>WAC: <b class="pr-num">${fmtMoney(variant.avgCost ?? 0, cur)}</b></span>
                </div>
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

        <div class="pr-panel-box">
          <h3>${escapeHtml(t('owner.invLedgerTitle'))} (<span class="ltr-num">${this.movements.length}</span>)</h3>
          <div class="pr-table-wrap">
            <table class="pr-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Type</th>
                  <th>Bucket</th>
                  <th>Before → Δ → After</th>
                  <th>Reason</th>
                  <th>User</th>
                </tr>
              </thead>
              <tbody>
                ${this.movements
                  .slice(0, 80)
                  .map(
                    (m) => `
                  <tr>
                    <td class="ltr-num">${escapeHtml(m.createdAt.slice(0, 16).replace('T', ' '))}</td>
                    <td><strong>${escapeHtml(m.productName)}</strong><br><small class="ltr-num">${escapeHtml(m.sku)} (${escapeHtml(m.sizeLabel)}/${escapeHtml(m.colorName)})</small></td>
                    <td>${escapeHtml(t(`owner.mov_${m.movementType}`))}</td>
                    <td>${escapeHtml(m.bucket)}</td>
                    <td class="ltr-num"><strong>${m.qtyBefore} → ${m.qtyDelta >= 0 ? `+${m.qtyDelta}` : m.qtyDelta} → ${m.qtyAfter}</strong></td>
                    <td>${escapeHtml(m.reason)}</td>
                    <td>${escapeHtml(m.actorUsername)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    `;
  }

  private renderStockMoveModal(): string {
    if (!this.showStockMoveModal) return '';
    const vars = this.getAllVariantsList();
    return `
      <div class="pr-modal-backdrop">
        <div class="pr-modal">
          <div class="pr-modal-head">
            <h3>${escapeHtml(t('owner.invRecordMovement'))}</h3>
            <button type="button" class="pr-icon-close" id="op-close-move-modal">×</button>
          </div>
          <form id="op-stock-move-form" class="pr-form">
            <label class="pr-field">
              <span>${escapeHtml(t('owner.movVariant'))}</span>
              <select name="variantId" required>
                ${vars.map((v) => `<option value="${v.variantId}">${escapeHtml(v.label)} · On Hand: ${v.onHandQty}</option>`).join('')}
              </select>
            </label>
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.movType'))}</span>
                <select name="movementType">
                  ${MOVEMENT_TYPES.map((mt) => `<option value="${mt}">${escapeHtml(t(`owner.mov_${mt}`))}</option>`).join('')}
                </select>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.movQty'))}</span>
                <input name="quantity" type="number" min="0" required value="1" dir="ltr">
              </label>
            </div>
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.movLocation'))}</span>
                <input name="locationName" value="Main Store">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.movReason'))}</span>
                <input name="reason" required placeholder="...">
              </label>
            </div>
            <div class="pr-modal-foot">
              <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('common.save'))}</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  private renderRestock(): string {
    const cur = this.shop?.currency || 'IQD';
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.poTitle'))}</h2>
            <p>${escapeHtml(t('owner.poSub'))}</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-new-po">${escapeHtml(t('owner.poNew'))}</button>
        </div>

        ${
          this.purchaseOrders.length === 0
            ? `<p class="pr-muted">—</p>`
            : `<div class="pr-order-list">${this.purchaseOrders
                .map((po) => {
                  const balance = Math.max(0, po.totalAmount - po.paidAmount);
                  const canReceive = po.status !== 'received' && po.status !== 'cancelled';
                  return `
                  <article class="pr-order-card">
                    <div class="pr-order-top">
                      <div>
                        <strong class="ltr-num">#${escapeHtml(po.poNumber)}</strong> · <strong>${escapeHtml(po.supplierName)}</strong>
                        <p class="pr-sub">
                          <span class="ltr-num">${escapeHtml(po.createdAt.slice(0, 10))}</span>
                          ${po.supplierInvoiceNo ? ` · Inv #${escapeHtml(po.supplierInvoiceNo)}` : ''}
                          · ${escapeHtml(po.currency)}
                        </p>
                      </div>
                      <div class="pr-order-status-wrap">
                        <span class="pr-status pr-status--${po.status === 'received' ? 'delivered' : po.status === 'cancelled' ? 'cancelled' : 'confirmed'}">${escapeHtml(t(`owner.poStatus_${po.status}`))}</span>
                        <strong class="pr-num">${fmtMoney(po.totalAmount, cur)}</strong>
                        <small class="pr-sub">${escapeHtml(t('owner.supPaid'))}: <span class="pr-num">${fmtMoney(po.paidAmount, cur)}</span> · ${escapeHtml(t('owner.supBalance'))}: <span class="pr-num">${fmtMoney(balance, cur)}</span></small>
                      </div>
                    </div>

                    <ul class="pr-order-items">
                      ${po.items
                        .map(
                          (it) => `
                        <li>
                          <strong>${escapeHtml(it.productName)}</strong> (${escapeHtml(it.sizeLabel)} / ${escapeHtml(it.colorName)})
                          — Ordered: <b class="ltr-num">${it.orderedQty}</b>, Received: <b class="ltr-num">${it.receivedQty}</b>, Damaged: <b class="ltr-num">${it.damagedQty}</b>, Missing: <b class="ltr-num">${it.missingQty}</b>
                          @ <span class="pr-num">${fmtMoney(it.unitCost, cur)}</span>
                        </li>`
                        )
                        .join('')}
                    </ul>

                    <div class="pr-shop-actions">
                      ${po.status === 'draft' ? `<button type="button" class="pr-btn pr-btn--sec" data-po-id="${po.id}" data-po-set-status="ordered">${escapeHtml(t('owner.poMarkOrdered'))}</button>` : ''}
                      ${canReceive ? `<button type="button" class="pr-btn pr-btn--pri" data-po-receive="${po.id}">${escapeHtml(t('owner.poReceiveBtn'))}</button>` : ''}
                      ${balance > 0 && po.status !== 'cancelled' ? `<button type="button" class="pr-btn pr-btn--sec" data-po-pay="${po.id}">${escapeHtml(t('owner.poPayBtn'))}</button>` : ''}
                      ${po.status === 'draft' || po.status === 'ordered' ? `<button type="button" class="pr-btn pr-btn--ghost" data-po-id="${po.id}" data-po-set-status="cancelled">${escapeHtml(t('owner.poCancelBtn'))}</button>` : ''}
                    </div>
                  </article>
                `;
                })
                .join('')}</div>`
        }
      </section>
    `;
  }

  private renderPoModals(): string {
    const vars = this.getAllVariantsList();
    let html = '';

    if (this.showNewPoModal) {
      html += `
        <div class="pr-modal-backdrop">
          <div class="pr-modal">
            <div class="pr-modal-head">
              <h3>${escapeHtml(t('owner.poNew'))}</h3>
              <button type="button" class="pr-icon-close" id="op-close-po-modal">×</button>
            </div>
            <form id="op-po-form" class="pr-form">
              <div class="pr-grid-3">
                <label class="pr-field">
                  <span>${escapeHtml(t('owner.poSupplier'))}</span>
                  <select name="supplierId" required>
                    ${this.suppliers.filter((s) => s.status !== 'archived').map((s) => `<option value="${s.id}"${String(s.id) === this.poDraftSupplierId ? ' selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
                  </select>
                </label>
                <label class="pr-field">
                  <span>${escapeHtml(t('owner.poCurrency'))}</span>
                  <select name="currency">
                    <option value="IQD"${this.poDraftCurrency === 'IQD' ? ' selected' : ''}>IQD</option>
                    <option value="USD"${this.poDraftCurrency === 'USD' ? ' selected' : ''}>USD</option>
                  </select>
                </label>
                <label class="pr-field">
                  <span>${escapeHtml(t('owner.poRate'))}</span>
                  <input name="exchangeRate" type="number" step="0.01" placeholder="${this.shop?.usdRateIqd || 1500}" value="${escapeHtml(this.poDraftRate)}" dir="ltr">
                </label>
              </div>
              <div class="pr-grid-4">
                <label class="pr-field">
                  <span>${escapeHtml(t('owner.poShipping'))}</span>
                  <input name="shippingFee" type="number" min="0" value="0" dir="ltr">
                </label>
                <label class="pr-field">
                  <span>${escapeHtml(t('owner.poOtherFees'))}</span>
                  <input name="otherFees" type="number" min="0" value="0" dir="ltr">
                </label>
                <label class="pr-field">
                  <span>${escapeHtml(t('owner.poExpected'))}</span>
                  <input name="expectedDate" type="date">
                </label>
                <label class="pr-field">
                  <span>${escapeHtml(t('owner.poInvoiceNo'))}</span>
                  <input name="supplierInvoiceNo" placeholder="INV-..." dir="ltr">
                </label>
              </div>

              <div class="pr-subbox">
                <div class="pr-subbox-head">
                  <strong>Order Items (${this.poDraftLines.length})</strong>
                  <button type="button" class="pr-btn pr-btn--sec" id="op-po-toggle-new-prod">${escapeHtml(t('owner.poInlineNewProd'))}</button>
                </div>
                <div class="pr-inline-add">
                  <select id="op-po-variant-pick" class="pr-select">
                    ${vars.map((v) => `<option value="${v.variantId}">${escapeHtml(v.label)}</option>`).join('')}
                  </select>
                  <button type="button" class="pr-btn pr-btn--sec" id="op-po-add-line">${escapeHtml(t('common.add'))}</button>
                </div>
                <div class="pr-var-list">
                  ${this.poDraftLines
                    .map(
                      (ln, idx) => `
                    <div class="pr-var-row">
                      <span style="grid-column: span 2; font-size: 12px;">${escapeHtml(ln.label)}</span>
                      <input type="number" min="1" value="${ln.orderedQty}" data-po-line-field="orderedQty" data-po-line-idx="${idx}" title="Qty">
                      <input type="number" min="0" value="${ln.unitCost}" data-po-line-field="unitCost" data-po-line-idx="${idx}" title="Unit Cost">
                      <button type="button" class="pr-btn pr-btn--ghost" data-po-rem-line="${idx}">×</button>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>

              ${
                this.poIncludeNewProduct
                  ? `
                <div class="pr-subbox">
                  <strong>${escapeHtml(t('owner.poInlineNewProd'))}</strong>
                  <div class="pr-grid-3">
                    <label class="pr-field"><span>${escapeHtml(t('owner.fieldNameEn'))}</span><input name="np_name" placeholder="New product name"></label>
                    <label class="pr-field"><span>${escapeHtml(t('owner.fieldNameAr'))}</span><input name="np_nameAr" dir="rtl"></label>
                    <label class="pr-field"><span>${escapeHtml(t('owner.fieldNameKu'))}</span><input name="np_nameKu" dir="rtl"></label>
                  </div>
                  <div class="pr-grid-4">
                    <label class="pr-field"><span>SKU</span><input name="np_sku" dir="ltr"></label>
                    <label class="pr-field"><span>${escapeHtml(t('owner.fieldCategory'))}</span><input name="np_categorySlug" value="jackets"></label>
                    <label class="pr-field"><span>${escapeHtml(t('owner.thSelling'))}</span><input name="np_sellingPrice" type="number" value="35000"></label>
                    <label class="pr-field"><span>Unit Cost</span><input name="np_unitCost" type="number" value="20000"></label>
                  </div>
                  <div class="pr-grid-3">
                    <label class="pr-field"><span>Size</span><input name="np_sizeLabel" value="M"></label>
                    <label class="pr-field"><span>Color</span><input name="np_colorName" value="Black"></label>
                    <label class="pr-field"><span>Ordered Qty</span><input name="np_orderedQty" type="number" min="1" value="10"></label>
                  </div>
                </div>
              `
                  : ''
              }

              <label class="pr-field">
                <span>Notes</span>
                <input name="notes">
              </label>

              <div class="pr-modal-foot" style="gap: 10px;">
                <button type="submit" data-po-submit-status="draft" class="pr-btn pr-btn--sec">${escapeHtml(t('owner.poSaveDraft'))}</button>
                <button type="submit" data-po-submit-status="ordered" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.poSaveOrdered'))}</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    if (this.receivingPo) {
      const po = this.receivingPo;
      html += `
        <div class="pr-modal-backdrop">
          <div class="pr-modal">
            <div class="pr-modal-head">
              <h3>${escapeHtml(t('owner.poReceiveBtn'))} — #${escapeHtml(po.poNumber)}</h3>
              <button type="button" class="pr-icon-close" id="op-close-rcv-modal">×</button>
            </div>
            <form id="op-po-receive-form" class="pr-form">
              <div class="pr-grid-2">
                <label class="pr-field"><span>${escapeHtml(t('owner.poInvoiceNo'))}</span><input name="supplierInvoiceNo" value="${escapeHtml(po.supplierInvoiceNo)}"></label>
                <label class="pr-field"><span>Notes</span><input name="notes"></label>
              </div>
              <div class="pr-var-list">
                ${po.items
                  .map((it) => {
                    const remaining = Math.max(0, it.orderedQty - it.receivedQty - it.damagedQty - it.missingQty);
                    return `
                  <div class="pr-subbox">
                    <strong>${escapeHtml(it.productName)} (${escapeHtml(it.sizeLabel)} / ${escapeHtml(it.colorName)}) — Remaining: ${remaining}</strong>
                    <div class="pr-grid-3">
                      <label class="pr-field"><span>${escapeHtml(t('owner.poGoodQty'))}</span><input name="rcv_${it.id}" type="number" min="0" max="${remaining}" value="${remaining}"></label>
                      <label class="pr-field"><span>${escapeHtml(t('owner.poDamagedQty'))}</span><input name="dmg_${it.id}" type="number" min="0" max="${remaining}" value="0"></label>
                      <label class="pr-field"><span>${escapeHtml(t('owner.poMissingQty'))}</span><input name="mis_${it.id}" type="number" min="0" max="${remaining}" value="0"></label>
                    </div>
                  </div>`;
                  })
                  .join('')}
              </div>
              <div class="pr-modal-foot">
                <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.poConfirmReceive'))}</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    if (this.payingPo) {
      const po = this.payingPo;
      const remaining = Math.max(0, po.totalAmount - po.paidAmount);
      const payAccounts = this.accounts.filter((a) => a.subType === 'cash' || a.subType === 'bank');
      html += `
        <div class="pr-modal-backdrop">
          <div class="pr-modal">
            <div class="pr-modal-head">
              <h3>${escapeHtml(t('owner.poPayBtn'))} — #${escapeHtml(po.poNumber)}</h3>
              <button type="button" class="pr-icon-close" id="op-close-paypo-modal">×</button>
            </div>
            <form id="op-po-pay-form" class="pr-form">
              <div class="pr-grid-2">
                <label class="pr-field"><span>${escapeHtml(t('owner.expAmount'))}</span><input name="amount" type="number" min="1" required value="${remaining}" dir="ltr"></label>
                <label class="pr-field"><span>${escapeHtml(t('owner.poCurrency'))}</span><select name="currency"><option value="IQD">IQD</option><option value="USD">USD</option></select></label>
              </div>
              <div class="pr-grid-2">
                <label class="pr-field"><span>Account</span><select name="accountId">${payAccounts.map((a) => `<option value="${a.id}">${escapeHtml(a.code)} · ${escapeHtml(a.name)}</option>`).join('')}</select></label>
                <label class="pr-field"><span>Reference</span><input name="reference" value="${escapeHtml(po.poNumber)}"></label>
              </div>
              <div class="pr-modal-foot">
                <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('common.save'))}</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    return html;
  }

  private renderSuppliers(): string {
    const cur = this.shop?.currency || 'IQD';
    const q = this.supplierSearch.trim().toLowerCase();
    const list = this.suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.companyName.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
    );
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.supTitle'))} (${list.length})</h2>
            <p>${escapeHtml(t('owner.supSub'))}</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-new-supplier">${escapeHtml(t('owner.supNew'))}</button>
        </div>

        <div class="pr-toolbar">
          <input id="op-sup-search" class="pr-input" type="search" value="${escapeHtml(this.supplierSearch)}" placeholder="${escapeHtml(t('common.search'))}...">
        </div>

        <div class="pr-order-list">
          ${list
            .map(
              (s) => `
            <article class="pr-order-card">
              <div class="pr-order-top">
                <div>
                  <strong>${escapeHtml(s.name)}</strong> ${s.companyName ? `· ${escapeHtml(s.companyName)}` : ''}
                  <p class="pr-sub">${escapeHtml(s.contactPerson)} · <span class="ltr-num">${escapeHtml(s.phone)}</span> · ${escapeHtml(s.paymentTerms)}</p>
                  ${s.productsSupplied.length > 0 ? `<p class="pr-sub">${escapeHtml(s.productsSupplied.slice(0, 5).join(', '))}</p>` : ''}
                </div>
                <div class="pr-order-status-wrap">
                  <span class="pr-status pr-status--${s.status === 'active' ? 'active' : 'cancelled'}">${escapeHtml(s.status)}</span>
                  <span class="pr-sub">${escapeHtml(t('owner.supPurchases'))}: <strong class="pr-num">${fmtMoney(s.totalPurchases, cur)}</strong></span>
                  <span class="pr-sub">${escapeHtml(t('owner.supPaid'))}: <strong class="pr-num">${fmtMoney(s.totalPayments, cur)}</strong></span>
                  <span>${escapeHtml(t('owner.supBalance'))}: <strong class="pr-num">${fmtMoney(s.outstandingBalance, cur)}</strong></span>
                  <button type="button" class="pr-btn pr-btn--sec" data-op-edit-sup="${s.id}">${escapeHtml(t('common.edit'))}</button>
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

  private renderSupplierModal(): string {
    if (!this.editingSupplier) return '';
    const s = this.editingSupplier;
    return `
      <div class="pr-modal-backdrop">
        <div class="pr-modal">
          <div class="pr-modal-head">
            <h3>${s.id ? escapeHtml(t('common.edit')) : escapeHtml(t('owner.supNew'))}</h3>
            <button type="button" class="pr-icon-close" id="op-close-sup-modal">×</button>
          </div>
          <form id="op-supplier-form" class="pr-form">
            <div class="pr-grid-2">
              <label class="pr-field"><span>${escapeHtml(t('owner.supName'))}</span><input name="name" required value="${escapeHtml(s.name || '')}"></label>
              <label class="pr-field"><span>${escapeHtml(t('owner.supCompany'))}</span><input name="companyName" value="${escapeHtml(s.companyName || '')}"></label>
            </div>
            <div class="pr-grid-3">
              <label class="pr-field"><span>${escapeHtml(t('owner.supContact'))}</span><input name="contactPerson" value="${escapeHtml(s.contactPerson || '')}"></label>
              <label class="pr-field"><span>${escapeHtml(t('owner.supPhone'))}</span><input name="phone" value="${escapeHtml(s.phone || '')}" dir="ltr"></label>
              <label class="pr-field"><span>${escapeHtml(t('owner.supEmail'))}</span><input name="email" type="email" value="${escapeHtml(s.email || '')}" dir="ltr"></label>
            </div>
            <div class="pr-grid-3">
              <label class="pr-field"><span>${escapeHtml(t('owner.supAddress'))}</span><input name="address" value="${escapeHtml(s.address || '')}"></label>
              <label class="pr-field"><span>${escapeHtml(t('owner.supTerms'))}</span><input name="paymentTerms" value="${escapeHtml(s.paymentTerms || 'Net 30')}"></label>
              <label class="pr-field"><span>Status</span><select name="status"><option value="active"${s.status !== 'archived' ? ' selected' : ''}>active</option><option value="archived"${s.status === 'archived' ? ' selected' : ''}>archived</option></select></label>
            </div>
            <label class="pr-field"><span>Notes</span><textarea name="notes" rows="2">${escapeHtml(s.notes || '')}</textarea></label>
            <div class="pr-modal-foot">
              <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('common.save'))}</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  private renderOrders(): string {
    const lang = getLang();
    const cur = this.shop?.currency || 'IQD';
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.ordersTitle', { count: this.orders.length }))}</h2>
            <p>${escapeHtml(t('owner.ordersSub'))}</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-open-pos">${escapeHtml(t('owner.posNewOrder'))}</button>
        </div>

        ${
          this.orders.length === 0
            ? `<p class="pr-muted">${escapeHtml(t('owner.noOrdersYet'))}</p>`
            : `<div class="pr-order-list">${this.orders
                .map((o) => {
                  const profit = o.totalCost !== null ? o.totalAmount - o.totalCost : null;
                  const unpaid = Math.max(0, o.totalAmount - (o.paidAmount || 0));
                  return `
                  <article class="pr-order-card">
                    <div class="pr-order-top">
                      <div>
                        <strong class="ltr-num">#${escapeHtml(o.orderNumber)}</strong> · <span class="pr-meta">${escapeHtml(o.sourceChannel || 'storefront')}</span>
                        <p class="pr-sub"><span class="ltr-num">${escapeHtml(o.baghdadTime)}</span> · ${escapeHtml(o.customerFullName)} (<span class="ltr-num">${escapeHtml(o.customerPhone)}</span>)</p>
                        <p class="pr-sub">${escapeHtml(getLocalizedGovernorate(o.governorate, lang))}, ${escapeHtml(o.city)} — ${escapeHtml(o.address)}</p>
                        ${o.notes ? `<p class="pr-sub">${escapeHtml(o.notes)}</p>` : ''}
                      </div>
                      <div class="pr-order-status-wrap">
                        <select data-op-order-status="${o.id}" class="pr-select">
                          ${['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']
                            .map(
                              (st) =>
                                `<option value="${st}"${o.status === st ? ' selected' : ''}>${escapeHtml(getLocalizedOrderStatus(st, lang))}</option>`
                            )
                            .join('')}
                        </select>
                        <strong class="pr-num">${fmtMoney(o.totalAmount, cur)}</strong>
                        <small class="pr-sub">
                          ${escapeHtml(o.paymentMethod || 'cod').toUpperCase()} ·
                          ${escapeHtml(o.paymentStatus === 'paid' ? t('owner.ordPaid') : o.paymentStatus === 'partial' ? t('owner.ordPartial') : t('owner.ordUnpaid'))}
                        </small>
                        ${
                          profit !== null && o.totalCost !== null
                            ? `<small class="pr-sub ltr-num">${escapeHtml(t('owner.orderCostProfit', { cost: fmtMoney(o.totalCost, cur), profit: fmtMoney(profit, cur) }, lang))}</small>`
                            : ''
                        }
                        ${unpaid > 0 && o.status !== 'cancelled' ? `<button type="button" class="pr-btn pr-btn--sec" data-ord-collect="${o.id}">${escapeHtml(t('owner.ordCollectPay'))}</button>` : ''}
                      </div>
                    </div>
                    <ul class="pr-order-items">
                      ${o.items
                        .map((it) => {
                          const sz = getLocalizedSizeLabel(it.sizeLabel, lang);
                          const col = getLocalizedColorName(it.colorName, lang);
                          return `<li><span class="ltr-num">${it.quantity}×</span> ${escapeHtml(it.productName)} (${escapeHtml(sz)} / ${escapeHtml(col)}) — <span class="pr-num">${fmtMoney(it.lineTotal, cur)}</span></li>`;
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

  private renderOrderModals(): string {
    const vars = this.getAllVariantsList();
    const payAccounts = this.accounts.filter((a) => a.subType === 'cash' || a.subType === 'bank');
    let html = '';

    if (this.showPosModal) {
      html += `
        <div class="pr-modal-backdrop">
          <div class="pr-modal">
            <div class="pr-modal-head">
              <h3>${escapeHtml(t('owner.posNewOrder'))}</h3>
              <button type="button" class="pr-icon-close" id="op-close-pos">×</button>
            </div>
            <form id="op-pos-form" class="pr-form">
              <div class="pr-grid-2">
                <label class="pr-field"><span>Customer Name</span><input name="customerFullName" value="Walk-in Customer"></label>
                <label class="pr-field"><span>Phone</span><input name="customerPhone" value="07700000000" dir="ltr"></label>
              </div>
              <div class="pr-grid-3">
                <label class="pr-field"><span>Governorate</span><input name="governorate" value="Baghdad"></label>
                <label class="pr-field"><span>City</span><input name="city" value="Baghdad"></label>
                <label class="pr-field"><span>Address</span><input name="address" value="In-store POS"></label>
              </div>
              <div class="pr-subbox">
                <div class="pr-inline-add">
                  <select id="op-pos-variant-pick" class="pr-select">
                    ${vars.map((v) => `<option value="${v.variantId}">${escapeHtml(v.label)} · Avail: ${v.stockQty} · ${fmtMoney(v.sellingPrice, this.shop?.currency || 'IQD')}</option>`).join('')}
                  </select>
                  <button type="button" class="pr-btn pr-btn--sec" id="op-pos-add-line">${escapeHtml(t('common.add'))}</button>
                </div>
                <div class="pr-var-list">
                  ${this.posLines
                    .map(
                      (ln, idx) => `
                    <div class="pr-var-row">
                      <span style="grid-column: span 3; font-size: 12px;">${escapeHtml(ln.label)}</span>
                      <input type="number" min="1" value="${ln.quantity}" data-pos-line-field="quantity" data-pos-line-idx="${idx}">
                      <button type="button" class="pr-btn pr-btn--ghost" data-pos-rem-line="${idx}">×</button>
                    </div>`
                    )
                    .join('')}
                </div>
              </div>
              <div class="pr-grid-3">
                <label class="pr-field"><span>Discount</span><input name="discount" type="number" min="0" value="0" dir="ltr"></label>
                <label class="pr-field"><span>Delivery Fee</span><input name="deliveryFee" type="number" min="0" value="0" dir="ltr"></label>
                <label class="pr-field"><span>Method</span><select name="paymentMethod"><option value="cash">Cash</option><option value="bank">Bank / Card</option><option value="cod">COD</option></select></label>
              </div>
              <div class="pr-filter-row">
                <label class="pr-check-sm"><input type="checkbox" name="markPaid" checked><span>Mark Paid</span></label>
                <label class="pr-check-sm"><input type="checkbox" name="fulfillNow" checked><span>Deliver & Recognize Immediately</span></label>
              </div>
              <div class="pr-modal-foot">
                <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('common.save'))}</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    if (this.collectingOrder) {
      const o = this.collectingOrder;
      const rem = Math.max(0, o.totalAmount - (o.paidAmount || 0));
      html += `
        <div class="pr-modal-backdrop">
          <div class="pr-modal">
            <div class="pr-modal-head">
              <h3>${escapeHtml(t('owner.ordCollectPay'))} — #${escapeHtml(o.orderNumber)}</h3>
              <button type="button" class="pr-icon-close" id="op-close-ordpay">×</button>
            </div>
            <form id="op-order-pay-form" class="pr-form">
              <div class="pr-grid-2">
                <label class="pr-field"><span>${escapeHtml(t('owner.expAmount'))}</span><input name="amount" type="number" min="1" required value="${rem}" dir="ltr"></label>
                <label class="pr-field"><span>Account</span><select name="accountId">${payAccounts.map((a) => `<option value="${a.id}">${escapeHtml(a.code)} · ${escapeHtml(a.name)}</option>`).join('')}</select></label>
              </div>
              <div class="pr-modal-foot">
                <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('common.save'))}</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }
    return html;
  }

  private renderExpenses(): string {
    const cur = this.shop?.currency || 'IQD';
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.expTitle'))}</h2>
            <p>${escapeHtml(t('owner.expSub'))}</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-new-expense">${escapeHtml(t('owner.expNew'))}</button>
        </div>

        <div class="pr-order-list">
          ${this.expenses.length === 0
            ? `<p class="pr-muted">—</p>`
            : this.expenses
                .map(
                  (e) => `
              <article class="pr-order-card">
                <div class="pr-order-top">
                  <div>
                    <strong class="ltr-num">#${escapeHtml(e.expenseNumber)}</strong> · <strong>${escapeHtml(e.description)}</strong>
                    <p class="pr-sub">
                      ${escapeHtml(t(`owner.expCat_${e.category}`))} ·
                      <span class="ltr-num">${escapeHtml(e.expenseDate.slice(0, 10))}</span> ·
                      ${escapeHtml(e.accountLabel)}
                      ${e.payeeName || e.supplierName ? ` · ${escapeHtml(e.payeeName || e.supplierName)}` : ''}
                    </p>
                    ${e.attachmentUrl ? `<p class="pr-sub"><a href="${escapeHtml(e.attachmentUrl)}" download>${escapeHtml(t('owner.expReceipt'))}</a></p>` : ''}
                  </div>
                  <div class="pr-order-status-wrap">
                    <span class="pr-status pr-status--${e.status === 'voided' ? 'cancelled' : 'active'}">${escapeHtml(e.status)}</span>
                    <strong class="pr-num">${fmtMoney(e.baseAmount, cur)}</strong>
                    ${e.currency !== cur ? `<small class="pr-sub ltr-num">${e.originalAmount} ${e.currency}</small>` : ''}
                    ${e.status === 'active' ? `<button type="button" class="pr-btn pr-btn--ghost" data-exp-void="${e.id}">${escapeHtml(t('owner.expVoid'))}</button>` : ''}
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

  private renderExpenseModal(): string {
    if (!this.showExpenseModal) return '';
    const payAccounts = this.accounts.filter((a) => a.subType === 'cash' || a.subType === 'bank');
    return `
      <div class="pr-modal-backdrop">
        <div class="pr-modal">
          <div class="pr-modal-head">
            <h3>${escapeHtml(t('owner.expNew'))}</h3>
            <button type="button" class="pr-icon-close" id="op-close-expense">×</button>
          </div>
          <form id="op-expense-form" class="pr-form">
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.expCategory'))}</span>
                <select name="category">
                  ${EXPENSE_CATEGORIES.map((c) => `<option value="${c}">${escapeHtml(t(`owner.expCat_${c}`))}</option>`).join('')}
                </select>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.expAmount'))}</span>
                <input name="amount" type="number" step="0.01" min="0.01" required dir="ltr">
              </label>
            </div>
            <div class="pr-grid-3">
              <label class="pr-field"><span>${escapeHtml(t('owner.poCurrency'))}</span><select name="currency"><option value="IQD">IQD</option><option value="USD">USD</option></select></label>
              <label class="pr-field"><span>${escapeHtml(t('owner.poRate'))}</span><input name="exchangeRate" type="number" step="0.01" placeholder="${this.shop?.usdRateIqd || 1500}" dir="ltr"></label>
              <label class="pr-field"><span>Date</span><input name="expenseDate" type="date" value="${new Date().toISOString().slice(0, 10)}"></label>
            </div>
            <label class="pr-field"><span>Description</span><input name="description" required></label>
            <div class="pr-grid-3">
              <label class="pr-field"><span>Account</span><select name="accountId">${payAccounts.map((a) => `<option value="${a.id}">${escapeHtml(a.code)} · ${escapeHtml(a.name)}</option>`).join('')}</select></label>
              <label class="pr-field"><span>${escapeHtml(t('owner.expPayee'))}</span><input name="payeeName"></label>
              <label class="pr-field"><span>${escapeHtml(t('owner.poSupplier'))}</span><select name="supplierId"><option value="">—</option>${this.suppliers.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}</select></label>
            </div>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.expReceipt'))}</span>
              <div class="pr-inline-add">
                <input name="attachmentUrl" value="${escapeHtml(this.expenseReceiptUrl)}" placeholder="/uploads/... or https://..." dir="ltr">
                <label class="pr-btn pr-btn--sec pr-upload-lbl">
                  ${escapeHtml(t('common.add'))}
                  <input id="op-exp-file-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>
                </label>
              </div>
            </label>
            <div class="pr-modal-foot">
              <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('common.save'))}</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  private renderAccounting(): string {
    const cur = this.shop?.currency || 'IQD';
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.accTitle'))}</h2>
            <p>${escapeHtml(t('owner.accSub'))}</p>
          </div>
          <div class="pr-top-actions">
            <button type="button" class="pr-btn pr-btn--sec" id="op-new-account">${escapeHtml(t('owner.accNewAccount'))}</button>
            <button type="button" class="pr-btn pr-btn--pri" id="op-new-journal">${escapeHtml(t('owner.accManualEntry'))}</button>
          </div>
        </div>

        <div class="pr-grid-2">
          <form id="op-rate-form" class="pr-panel-box pr-form">
            <h3>${escapeHtml(t('owner.accRateTitle'))}</h3>
            <div class="pr-inline-add">
              <input name="usdRate" type="number" min="1" value="${this.shop?.usdRateIqd || 1500}" dir="ltr">
              <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.accSaveRate'))}</button>
            </div>
          </form>

          <form id="op-policy-form" class="pr-panel-box pr-form">
            <h3>${escapeHtml(t('owner.accPolicyTitle'))}</h3>
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.accCosting'))}</span>
                <select name="costingMethod">
                  <option value="weighted_average"${this.shop?.costingMethod !== 'fifo' ? ' selected' : ''}>Weighted Average (WAC)</option>
                  <option value="fifo"${this.shop?.costingMethod === 'fifo' ? ' selected' : ''}>FIFO</option>
                </select>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.accOrderPolicy'))}</span>
                <select name="orderConfirmPolicy">
                  <option value="confirm_reserve"${this.shop?.orderConfirmPolicy !== 'manual_review' ? ' selected' : ''}>Confirm & Reserve Immediately</option>
                  <option value="manual_review"${this.shop?.orderConfirmPolicy === 'manual_review' ? ' selected' : ''}>Pending Manual Review</option>
                </select>
              </label>
            </div>
            <button type="submit" class="pr-btn pr-btn--sec">${escapeHtml(t('common.save'))}</button>
          </form>
        </div>

        <div class="pr-panel-box">
          <h3>${escapeHtml(t('owner.accAccounts'))}</h3>
          <div class="pr-table-wrap">
            <table class="pr-table">
              <thead><tr><th>Code</th><th>Account</th><th>Type</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead>
              <tbody>
                ${this.accounts
                  .map(
                    (a) => `
                  <tr>
                    <td class="ltr-num">${escapeHtml(a.code)}</td>
                    <td><strong>${escapeHtml(a.name)}</strong></td>
                    <td>${escapeHtml(a.accountType)}</td>
                    <td class="pr-num">${fmtMoney(a.debitTotal, cur)}</td>
                    <td class="pr-num">${fmtMoney(a.creditTotal, cur)}</td>
                    <td class="pr-num"><strong>${fmtMoney(a.balance, cur)}</strong></td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="pr-panel-box">
          <h3>${escapeHtml(t('owner.accJournal'))} (${this.journalEntries.length})</h3>
          <div class="pr-order-list">
            ${this.journalEntries
              .slice(0, 60)
              .map(
                (je) => `
              <div class="pr-subbox">
                <div class="pr-order-top">
                  <div>
                    <strong class="ltr-num">#${escapeHtml(je.entryNumber)}</strong> · ${escapeHtml(je.description)}
                    <p class="pr-sub"><span class="ltr-num">${escapeHtml(je.entryDate.slice(0, 10))}</span> · ${escapeHtml(je.category)} · ${escapeHtml(je.createdBy)}</p>
                  </div>
                  <strong class="pr-num">${fmtMoney(je.baseAmount, cur)}</strong>
                </div>
                <ul class="pr-order-items">
                  ${je.lines
                    .map(
                      (l) => `<li><span class="ltr-num">${escapeHtml(l.accountCode)}</span> ${escapeHtml(l.accountName)} — ${l.debitAmount > 0 ? `Dr ${fmtMoney(l.debitAmount, cur)}` : `Cr ${fmtMoney(l.creditAmount, cur)}`}</li>`
                    )
                    .join('')}
                </ul>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
  }

  private renderAccountingModals(): string {
    let html = '';
    if (this.showAccountModal) {
      html += `
        <div class="pr-modal-backdrop">
          <div class="pr-modal">
            <div class="pr-modal-head"><h3>${escapeHtml(t('owner.accNewAccount'))}</h3><button type="button" class="pr-icon-close" id="op-close-account">×</button></div>
            <form id="op-account-form" class="pr-form">
              <div class="pr-grid-2">
                <label class="pr-field"><span>Code</span><input name="code" required placeholder="1050" dir="ltr"></label>
                <label class="pr-field"><span>Name</span><input name="name" required placeholder="Petty Cash Box"></label>
              </div>
              <div class="pr-grid-3">
                <label class="pr-field"><span>Type</span><select name="accountType"><option value="asset">Asset</option><option value="liability">Liability</option><option value="equity">Equity</option><option value="income">Income</option><option value="expense">Expense</option></select></label>
                <label class="pr-field"><span>Sub-type</span><select name="subType"><option value="cash">Cash</option><option value="bank">Bank</option><option value="other">Other</option></select></label>
                <label class="pr-field"><span>Currency</span><select name="currency"><option value="IQD">IQD</option><option value="USD">USD</option></select></label>
              </div>
              <div class="pr-modal-foot"><button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('common.save'))}</button></div>
            </form>
          </div>
        </div>
      `;
    }
    if (this.showJournalModal) {
      html += `
        <div class="pr-modal-backdrop">
          <div class="pr-modal">
            <div class="pr-modal-head"><h3>${escapeHtml(t('owner.accManualEntry'))}</h3><button type="button" class="pr-icon-close" id="op-close-journal">×</button></div>
            <form id="op-journal-form" class="pr-form">
              <label class="pr-field"><span>Description</span><input name="description" required></label>
              <div class="pr-grid-2">
                <label class="pr-field"><span>${escapeHtml(t('owner.accDebit'))}</span><select name="debitAccountId">${this.accounts.map((a) => `<option value="${a.id}">${escapeHtml(a.code)} · ${escapeHtml(a.name)}</option>`).join('')}</select></label>
                <label class="pr-field"><span>${escapeHtml(t('owner.accCredit'))}</span><select name="creditAccountId">${this.accounts.map((a) => `<option value="${a.id}">${escapeHtml(a.code)} · ${escapeHtml(a.name)}</option>`).join('')}</select></label>
              </div>
              <div class="pr-grid-2">
                <label class="pr-field"><span>${escapeHtml(t('owner.expAmount'))}</span><input name="amount" type="number" min="1" required dir="ltr"></label>
                <label class="pr-field"><span>Currency</span><select name="currency"><option value="IQD">IQD</option><option value="USD">USD</option></select></label>
              </div>
              <div class="pr-modal-foot"><button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('common.save'))}</button></div>
            </form>
          </div>
        </div>
      `;
    }
    return html;
  }

  private renderReturns(): string {
    const cur = this.shop?.currency || 'IQD';
    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.retTitle'))}</h2>
            <p>${escapeHtml(t('owner.retSub'))}</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-new-return">${escapeHtml(t('owner.retNew'))}</button>
        </div>

        <div class="pr-order-list">
          ${this.returnsList.length === 0
            ? `<p class="pr-muted">—</p>`
            : this.returnsList
                .map(
                  (r) => `
              <article class="pr-order-card">
                <div class="pr-order-top">
                  <div>
                    <strong class="ltr-num">#${escapeHtml(r.returnNumber)}</strong> · ${escapeHtml(t(`owner.ret_${r.returnType}`))}
                    ${r.orderNumber ? ` · Order #${escapeHtml(r.orderNumber)}` : ''}
                    <p class="pr-sub">${escapeHtml(r.reason)} · <span class="ltr-num">${escapeHtml(r.createdAt.slice(0, 10))}</span></p>
                  </div>
                  <div class="pr-order-status-wrap">
                    <span class="pr-status pr-status--${r.status === 'completed' ? 'delivered' : 'dispatched'}">${escapeHtml(t(`owner.ret_${r.status}`))}</span>
                    <strong class="pr-num">${fmtMoney(r.refundAmount, cur)}</strong>
                    ${
                      r.status === 'awaiting_inspection'
                        ? `<div class="pr-top-actions">
                            <button type="button" class="pr-btn pr-btn--pri" data-ret-id="${r.id}" data-ret-inspect="sellable">${escapeHtml(t('owner.retInspectSellable'))}</button>
                            <button type="button" class="pr-btn pr-btn--ghost" data-ret-id="${r.id}" data-ret-inspect="damaged">${escapeHtml(t('owner.retInspectDamaged'))}</button>
                           </div>`
                        : ''
                    }
                  </div>
                </div>
                <ul class="pr-order-items">
                  ${r.items
                    .map(
                      (it) => `<li><span class="ltr-num">${it.quantity}×</span> ${escapeHtml(it.productName)} (${escapeHtml(it.sizeLabel)} / ${escapeHtml(it.colorName)}) — ${escapeHtml(it.disposition)}</li>`
                    )
                    .join('')}
                </ul>
              </article>
            `
                )
                .join('')}
        </div>
      </section>
    `;
  }

  private renderReturnModal(): string {
    if (!this.showReturnModal) return '';
    const vars = this.getAllVariantsList();
    return `
      <div class="pr-modal-backdrop">
        <div class="pr-modal">
          <div class="pr-modal-head"><h3>${escapeHtml(t('owner.retNew'))}</h3><button type="button" class="pr-icon-close" id="op-close-return">×</button></div>
          <form id="op-return-form" class="pr-form">
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>Type</span>
                <select name="returnType">
                  <option value="customer_return">${escapeHtml(t('owner.ret_customer_return'))}</option>
                  <option value="exchange">${escapeHtml(t('owner.ret_exchange'))}</option>
                  <option value="supplier_return">${escapeHtml(t('owner.ret_supplier_return'))}</option>
                </select>
              </label>
              <label class="pr-field">
                <span>Related Order (optional)</span>
                <select name="orderId">
                  <option value="">—</option>
                  ${this.orders.map((o) => `<option value="${o.id}">#${escapeHtml(o.orderNumber)} · ${escapeHtml(o.customerFullName)}</option>`).join('')}
                </select>
              </label>
            </div>
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>Returned Variant</span>
                <select name="variantId">${vars.map((v) => `<option value="${v.variantId}">${escapeHtml(v.label)}</option>`).join('')}</select>
              </label>
              <label class="pr-field">
                <span>Quantity</span>
                <input name="quantity" type="number" min="1" value="1" dir="ltr">
              </label>
            </div>
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>Inspection Disposition</span>
                <select name="disposition">
                  <option value="awaiting_inspection">${escapeHtml(t('owner.ret_awaiting_inspection'))}</option>
                  <option value="sellable">${escapeHtml(t('owner.retInspectSellable'))}</option>
                  <option value="damaged">${escapeHtml(t('owner.retInspectDamaged'))}</option>
                </select>
              </label>
              <label class="pr-field">
                <span>Replacement Variant (Exchange only)</span>
                <select name="exchangeVariantId">
                  <option value="">—</option>
                  ${vars.map((v) => `<option value="${v.variantId}">${escapeHtml(v.label)}</option>`).join('')}
                </select>
              </label>
            </div>
            <label class="pr-field"><span>Reason</span><input name="reason" required></label>
            <div class="pr-modal-foot"><button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('common.save'))}</button></div>
          </form>
        </div>
      </div>
    `;
  }

  private renderAlerts(): string {
    const renderBucket = (title: string, items: StockAlertItem[], showReorder: boolean) => `
      <div class="pr-panel-box">
        <h3>${escapeHtml(title)} (<span class="ltr-num">${items.length}</span>)</h3>
        ${
          items.length === 0
            ? `<p class="pr-muted">—</p>`
            : `<div class="pr-list">${items
                .slice(0, 25)
                .map(
                  (a) => `
                <div class="pr-row">
                  <div>
                    <strong>${escapeHtml(a.productName)}</strong>
                    <p class="pr-sub"><span class="ltr-num">${escapeHtml(a.sku)}</span> · ${escapeHtml(a.sizeLabel)} / ${escapeHtml(a.colorName)} · Avail: <b class="ltr-num">${a.availableQty}</b> / Min: <b class="ltr-num">${a.minStockLevel}</b> · Incoming: <b class="ltr-num">${a.incomingQty}</b> · 30d Sold: <b class="ltr-num">${a.sold30d}</b></p>
                  </div>
                  <div class="pr-row-right">
                    ${showReorder ? `<button type="button" class="pr-btn pr-btn--sec" data-alert-draft-po="${a.variantId}">${escapeHtml(t('owner.alertCreateDraftPo'))} (+${a.suggestedReorderQty})</button>` : ''}
                  </div>
                </div>
              `
                )
                .join('')}</div>`
        }
      </div>
    `;

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.alertsTitle'))}</h2>
            <p>${escapeHtml(t('owner.alertsSub'))}</p>
          </div>
        </div>
        ${renderBucket(t('owner.filterOut'), this.alertsData.outOfStock, true)}
        ${renderBucket(t('owner.filterLow'), this.alertsData.lowStock, true)}
        ${renderBucket(t('owner.rep_fast_moving'), this.alertsData.fastMoving, false)}
        ${renderBucket(t('owner.rep_slow_moving'), this.alertsData.slowMoving, false)}
        ${renderBucket(t('owner.bucketIncoming'), this.alertsData.incoming, false)}
      </section>
    `;
  }

  private renderReports(): string {
    const cur = this.shop?.currency || 'IQD';
    const lang = getLang();
    const rep = this.reportData;

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2>${escapeHtml(t('owner.repTitle'))}</h2>
            <p>${escapeHtml(t('owner.repSub'))}</p>
          </div>
          <div class="pr-top-actions">
            <button type="button" class="pr-btn pr-btn--sec" id="op-rep-csv">${escapeHtml(t('owner.repExportCsv'))}</button>
            <button type="button" class="pr-btn pr-btn--pri" id="op-rep-pdf">${escapeHtml(t('owner.repExportPdf'))}</button>
          </div>
        </div>

        ${this.renderDateFilterBar()}

        <div class="pr-grid-4">
          <label class="pr-field">
            <span>${escapeHtml(t('owner.repType'))}</span>
            <select id="op-rep-type">
              ${REPORT_TYPES.map((rt) => `<option value="${rt}"${this.reportType === rt ? ' selected' : ''}>${escapeHtml(t(`owner.rep_${rt}`))}</option>`).join('')}
            </select>
          </label>
          <label class="pr-field">
            <span>${escapeHtml(t('owner.fieldCategory'))}</span>
            <select id="op-rep-cat">
              <option value="all">${escapeHtml(t('owner.allCategories'))}</option>
              ${this.categories.map((c) => `<option value="${escapeHtml(c.slug)}"${this.reportCatFilter === c.slug ? ' selected' : ''}>${escapeHtml(getLocalizedCategoryLabel(c.slug, c.label, lang))}</option>`).join('')}
            </select>
          </label>
          <label class="pr-field">
            <span>${escapeHtml(t('owner.poSupplier'))}</span>
            <select id="op-rep-sup">
              <option value="">${escapeHtml(t('common.all'))}</option>
              ${this.suppliers.map((s) => `<option value="${s.id}"${this.reportSupplierFilter === String(s.id) ? ' selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </label>
          <label class="pr-field">
            <span>Payment Status</span>
            <select id="op-rep-pay">
              <option value="all"${this.reportPayFilter === 'all' ? ' selected' : ''}>${escapeHtml(t('common.all'))}</option>
              <option value="paid"${this.reportPayFilter === 'paid' ? ' selected' : ''}>${escapeHtml(t('owner.ordPaid'))}</option>
              <option value="partial"${this.reportPayFilter === 'partial' ? ' selected' : ''}>${escapeHtml(t('owner.ordPartial'))}</option>
              <option value="unpaid"${this.reportPayFilter === 'unpaid' ? ' selected' : ''}>${escapeHtml(t('owner.ordUnpaid'))}</option>
            </select>
          </label>
        </div>

        ${
          rep
            ? `
          ${
            rep.summary.length > 0
              ? `<div class="pr-kpi-grid pr-kpi-grid--4">
                  ${rep.summary
                    .map(
                      (s) => `
                    <article class="pr-kpi">
                      <span>${escapeHtml(s.label)}</span>
                      <strong class="pr-num">${s.isMoney ? fmtMoney(Number(s.value), cur) : escapeHtml(String(s.value))}</strong>
                    </article>`
                    )
                    .join('')}
                </div>`
              : ''
          }
          <div class="pr-panel-box">
            <div class="pr-table-wrap">
              <table class="pr-table">
                <thead><tr>${rep.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
                <tbody>
                  ${
                    rep.rows.length === 0
                      ? `<tr><td colspan="${Math.max(1, rep.columns.length)}" class="pr-muted">—</td></tr>`
                      : rep.rows
                          .map(
                            (r) =>
                              `<tr>${r.map((cell) => `<td>${escapeHtml(String(cell))}</td>`).join('')}</tr>`
                          )
                          .join('')
                  }
                </tbody>
              </table>
            </div>
          </div>
        `
            : `<p class="pr-muted">${escapeHtml(t('common.loading'))}</p>`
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
      .filter((p) => !p.isArchived)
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

    const alertCount = this.alertsData.outOfStock.length + this.alertsData.lowStock.length;
    const tabs: Array<{ id: OwnerTab; label: string }> = [
      { id: 'overview', label: t('owner.tabOverview') },
      { id: 'products', label: t('owner.tabProducts') },
      { id: 'inventory', label: t('owner.tabInventory') },
      { id: 'restock', label: t('owner.tabRestock') },
      { id: 'suppliers', label: t('owner.tabSuppliers') },
      { id: 'orders', label: t('owner.tabOrders') },
      { id: 'expenses', label: t('owner.tabExpenses') },
      { id: 'accounting', label: t('owner.tabAccounting') },
      { id: 'returns', label: t('owner.tabReturns') },
      { id: 'alerts', label: `${t('owner.tabAlerts')}${alertCount > 0 ? ` (${alertCount})` : ''}` },
      { id: 'reports', label: t('owner.tabReports') },
      { id: 'customers', label: t('owner.tabCustomers') },
      { id: 'runway', label: t('owner.tabRunway') },
      { id: 'settings', label: t('owner.tabSettings') }
    ];

    let bodyHtml = '';
    if (this.activeTab === 'overview') bodyHtml = this.renderOverview();
    else if (this.activeTab === 'products') bodyHtml = this.renderProducts();
    else if (this.activeTab === 'inventory') bodyHtml = this.renderInventory();
    else if (this.activeTab === 'restock') bodyHtml = this.renderRestock();
    else if (this.activeTab === 'suppliers') bodyHtml = this.renderSuppliers();
    else if (this.activeTab === 'orders') bodyHtml = this.renderOrders();
    else if (this.activeTab === 'expenses') bodyHtml = this.renderExpenses();
    else if (this.activeTab === 'accounting') bodyHtml = this.renderAccounting();
    else if (this.activeTab === 'returns') bodyHtml = this.renderReturns();
    else if (this.activeTab === 'alerts') bodyHtml = this.renderAlerts();
    else if (this.activeTab === 'reports') bodyHtml = this.renderReports();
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
        ${this.renderStockMoveModal()}
        ${this.renderSupplierModal()}
        ${this.renderPoModals()}
        ${this.renderOrderModals()}
        ${this.renderExpenseModal()}
        ${this.renderAccountingModals()}
        ${this.renderReturnModal()}
      </div>
    `;
  }
}
