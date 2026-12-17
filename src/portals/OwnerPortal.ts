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
import type { RunwayBgProgress } from '../utils/runwayBgRemoval.ts';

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
  variantId?: number | null;
  variantIndex?: number | null;
  altText?: string;
  sortOrder?: number;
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
  hasHistory?: boolean;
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
  createdAt?: string;
  updatedAt?: string;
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
  originalImageUrl?: string;
  cutoutImageUrl?: string;
  activeImageMode?: 'original' | 'cutout' | string;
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
  variantId?: number | null;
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

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif'
]);
const ALLOWED_IMAGE_EXT_RE = /\.(jpe?g|png|webp|heic|heif)$/i;

function isHeicLikeFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  return mime === 'image/heic' || mime === 'image/heif' || /\.(heic|heif)$/i.test(file.name);
}

function isAllowedImageFile(file: File): boolean {
  if (file.type && ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) return true;
  if (!file.type && ALLOWED_IMAGE_EXT_RE.test(file.name)) return true;
  return ALLOWED_IMAGE_EXT_RE.test(file.name) && file.type.startsWith('image/');
}

function readRawFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

async function normalizeUploadBlobToDataUrl(source: Blob | string, targetMime: string): Promise<string> {
  const maxDim = 2200;
  let bitmap: ImageBitmap | null = null;
  let objectUrl = '';
  try {
    if (typeof createImageBitmap === 'function' && source instanceof Blob) {
      try {
        bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
      } catch {
        bitmap = null;
      }
    }
    if (bitmap) {
      let width = bitmap.width;
      let height = bitmap.height;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return typeof source === 'string' ? source : await readRawFileAsDataUrl(source as File);
      }
      ctx.drawImage(bitmap, 0, 0, width, height);
      const outMime = targetMime === 'image/png' ? 'image/png' : targetMime === 'image/webp' ? 'image/webp' : 'image/jpeg';
      return canvas.toDataURL(outMime, 0.9);
    }

    const srcUrl =
      typeof source === 'string'
        ? source
        : (objectUrl = URL.createObjectURL(source));

    return await new Promise<string>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof source === 'string' ? source : srcUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outMime = targetMime === 'image/png' ? 'image/png' : targetMime === 'image/webp' ? 'image/webp' : 'image/jpeg';
        resolve(canvas.toDataURL(outMime, 0.9));
      };
      img.onerror = () => reject(new Error('Selected image could not be decoded.'));
      img.src = srcUrl;
    });
  } finally {
    if (bitmap) bitmap.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

async function readImageFileAsDataUrl(file: File): Promise<string> {
  if (!isAllowedImageFile(file)) {
    throw new Error(t('owner.invalidImageFormat'));
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error(t('owner.imageTooLarge'));
  }
  if (isHeicLikeFile(file) || file.size > 4 * 1024 * 1024) {
    const targetMime = isHeicLikeFile(file) ? 'image/jpeg' : file.type || 'image/jpeg';
    let dataUrl = await normalizeUploadBlobToDataUrl(file, targetMime);
    if (dataUrl.length > 13.5 * 1024 * 1024) {
      dataUrl = await normalizeUploadBlobToDataUrl(dataUrl, 'image/jpeg');
    }
    return dataUrl;
  }
  let dataUrl = await readRawFileAsDataUrl(file);
  if (dataUrl.length > 13.5 * 1024 * 1024) {
    dataUrl = await normalizeUploadBlobToDataUrl(dataUrl, 'image/jpeg');
  }
  return dataUrl;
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

function normalizePortalSearchText(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ك/g, 'ک')
    .replace(/[يىئ]/g, 'ی');
}

function renderTrashIconSvg(): string {
  return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>`;
}

type PendingPublishPreview =
  | {
      kind: 'model';
      name: string;
      subtitle: string;
      description: string;
      imageUrl: string;
      originalImageUrl: string;
      cutoutImageUrl: string;
      activeImageMode: 'original' | 'cutout';
      previewCode: string;
      nextIndex: number;
    }
  | {
      kind: 'asset';
      productId: number;
      runwayModelId: number | null;
      variantId: number | null;
      colorName: string;
      assetType: 'on_model_photo' | 'ai_preview' | 'garment_flat';
      assetUrl: string;
      secondaryUrl: string;
      caption: string;
    }
  | {
      kind: 'pins';
      modelId: number;
      newProductId: number;
      posX: number;
      posY: number;
      pins: Array<{ productId: number; posX: number; posY: number }>;
    };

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
  private serverBrands: string[] = [];
  private serverFilteredProducts: OwnerProduct[] | null = null;
  private productSearchTimer: number | null = null;
  private inventorySearchTimer: number | null = null;

  private productSearch = '';
  private productCategoryFilter = 'all';
  private productBrandFilter = 'all';
  private productStockFilter: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' = 'all';
  private productPubFilter: 'all' | 'published' | 'unpublished' | 'archived' = 'all';
  private productSort: 'newest' | 'oldest' | 'name_asc' | 'price_desc' | 'price_asc' | 'stock_desc' | 'stock_asc' = 'newest';
  private showArchivedProducts = false;

  private inventorySearch = '';
  private inventoryCategoryFilter = 'all';
  private inventoryBrandFilter = 'all';
  private inventoryFilter: 'all' | 'in_stock' | 'low' | 'out' | 'incoming' | 'damaged' | 'inspect' = 'all';
  private inventorySort: 'newest' | 'oldest' | 'name_asc' | 'price_desc' | 'price_asc' | 'stock_desc' | 'stock_asc' = 'newest';

  private deletingProduct: OwnerProduct | null = null;
  private deletingProductBusy = false;
  private deleteConfirmError = '';
  private supplierSearch = '';

  private editingProduct: Partial<OwnerProduct> | null = null;
  private editingVariants: OwnerVariant[] = [];
  private editingImages: OwnerProductImage[] = [];
  private uploadProgress: { current: number; total: number; target: string } | null = null;
  private uploadError = '';
  private replaceImageIdx: number | null = null;
  private pendingCameraReview: {
    file: File;
    previewUrl: string;
    target: 'product' | 'product-replace' | 'model' | 'render-asset' | 'render-garment' | 'expense';
    replaceIdx?: number;
  } | null = null;
  private modelDraft: {
    name: string;
    subtitle: string;
    description: string;
    imageUrl: string;
    originalImageUrl: string;
    cutoutImageUrl: string;
    activeImageMode: 'original' | 'cutout';
  } = {
    name: '',
    subtitle: '',
    description: '',
    imageUrl: '',
    originalImageUrl: '',
    cutoutImageUrl: '',
    activeImageMode: 'original'
  };
  private bgRemovalJob: {
    targetModelId: number | null;
    originalUrl: string;
    sourceFile: File | null;
    status: 'processing' | 'ready' | 'error';
    progress: number;
    message: string;
    provider: 'webgpu' | 'wasm' | '';
    width: number;
    height: number;
    cutoutDataUrl: string;
    cutoutSavedUrl: string;
    errorMessage: string;
    diagnosticDetails: string;
    stageBg: 'checker' | 'white' | 'dark';
    savingDecision: boolean;
    abortController: AbortController | null;
  } | null = null;
  private togglingModelImageId: number | null = null;
  private pinDraftByModel: Record<number, { productId: string; posX: string; posY: string }> = {};
  private pendingPublishPreview: PendingPublishPreview | null = null;
  private publishingPreviewBusy = false;
  private publishPreviewError = '';
  private deletingRunwayModel: OwnerRunwayModel | null = null;
  private deletingModelBusy = false;
  private deleteModelError = '';

  private runwayDraft = {
    productId: '',
    runwayModelId: '',
    variantId: '',
    assetType: 'on_model_photo',
    colorName: '',
    assetUrl: '',
    secondaryUrl: '',
    caption: ''
  };
  private tryOnGenerating = false;
  private tryOnError = '';
  private tryOnLastPreview: { previewUrl: string; garmentImageUrl: string; modelImageUrl: string } | null = null;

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
        brands?: string[];
        products: OwnerProduct[];
      };
      this.categories = d.categories || [];
      this.serverBrands = d.brands || [];
      this.products = d.products || [];
      this.serverFilteredProducts = null;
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
          ? product.images.map((im) => ({ ...im, variantId: im.variantId ?? null }))
          : [{ url: product.primaryImageUrl, colorName: '', variantId: null, isPrimary: true }];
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
    this.uploadError = '';
    this.uploadProgress = null;
    this.render();
  }

  private async uploadDeviceImages(files: FileList | File[], target = 'product'): Promise<string[]> {
    const fileArr = Array.from(files).slice(0, 8);
    if (!fileArr.length) return [];
    const urls: string[] = [];
    this.uploadError = '';
    try {
      for (let i = 0; i < fileArr.length; i++) {
        this.uploadProgress = { current: i + 1, total: fileArr.length, target };
        this.render();
        const dataUrl = await readImageFileAsDataUrl(fileArr[i]);
        const res = await this.ownerFetch('/api/owner/media', {
          method: 'POST',
          body: JSON.stringify({ dataUrl })
        });
        const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!res.ok || !data.url) {
          throw new Error(translateApiError(data.error) || data.error || t('portal.requestFailed', { status: res.status }));
        }
        urls.push(data.url);
      }
      return urls;
    } catch (err) {
      this.uploadError = err instanceof Error ? err.message : t('portal.requestFailed', { status: 'Upload' });
      throw err;
    } finally {
      this.uploadProgress = null;
      this.render();
    }
  }

  private closeCameraReview() {
    if (this.pendingCameraReview?.previewUrl) {
      URL.revokeObjectURL(this.pendingCameraReview.previewUrl);
    }
    this.pendingCameraReview = null;
  }

  private openCameraReview(
    file: File,
    target: 'product' | 'product-replace' | 'model' | 'render-asset' | 'render-garment' | 'expense',
    replaceIdx?: number
  ) {
    if (!isAllowedImageFile(file)) {
      this.uploadError = t('owner.invalidImageFormat');
      this.onToast(this.uploadError);
      this.render();
      return;
    }
    this.closeCameraReview();
    const previewUrl = URL.createObjectURL(file);
    this.pendingCameraReview = { file, previewUrl, target, replaceIdx };
    this.render();
  }

  private async applyUploadedUrlsToTarget(
    urls: string[],
    target: 'product' | 'product-replace' | 'model' | 'render-asset' | 'render-garment' | 'expense',
    replaceIdx?: number
  ) {
    if (!urls.length) return;
    if (target === 'product') {
      const hadImages = this.editingImages.length > 0;
      urls.forEach((url, idx) => {
        this.editingImages.push({
          url,
          colorName: '',
          variantId: null,
          isPrimary: !hadImages && idx === 0
        });
      });
      this.render();
      this.onToast(t('common.itemsCount', { count: urls.length }));
    } else if (target === 'product-replace' && typeof replaceIdx === 'number' && this.editingImages[replaceIdx]) {
      this.editingImages[replaceIdx].url = urls[0];
      this.replaceImageIdx = null;
      this.render();
      this.onToast(t('common.save'));
    } else if (target === 'model') {
      await this.handleRunwayModelImageUploaded(urls[0], null);
    } else if (target === 'render-asset') {
      this.runwayDraft.assetUrl = urls[0];
      this.render();
      this.onToast(t('common.save'));
    } else if (target === 'render-garment') {
      this.runwayDraft.secondaryUrl = urls[0];
      this.render();
      this.onToast(t('common.save'));
    } else if (target === 'expense') {
      this.expenseReceiptUrl = urls[0];
      this.render();
      this.onToast(t('common.save'));
    }
  }

  private async uploadDataUrlToShopMedia(dataUrl: string): Promise<string> {
    const res = await this.ownerFetch('/api/owner/media', {
      method: 'POST',
      body: JSON.stringify({ dataUrl })
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      throw new Error(translateApiError(data.error) || data.error || t('portal.requestFailed', { status: res.status }));
    }
    return data.url;
  }

  private syncRunwayModelFormDraft() {
    const form = document.getElementById('op-runway-model-form') as HTMLFormElement | null;
    if (!form) return;
    const nameEl = form.elements.namedItem('name') as HTMLInputElement | null;
    const subEl = form.elements.namedItem('subtitle') as HTMLInputElement | null;
    const descEl = form.elements.namedItem('description') as HTMLTextAreaElement | null;
    if (nameEl) this.modelDraft.name = nameEl.value;
    if (subEl) this.modelDraft.subtitle = subEl.value;
    if (descEl) this.modelDraft.description = descEl.value;
  }

  private async handleRunwayModelImageUploaded(originalUrl: string, sourceFile: File | null) {
    this.syncRunwayModelFormDraft();
    this.modelDraft.originalImageUrl = originalUrl;
    this.modelDraft.cutoutImageUrl = '';
    this.modelDraft.activeImageMode = 'original';
    this.modelDraft.imageUrl = originalUrl;
    const urlInput = document.getElementById('op-model-image-url') as HTMLInputElement | null;
    if (urlInput) urlInput.value = originalUrl;
    await this.startRunwayBgRemoval(null, originalUrl, null);
  }

  private async startRunwayBgRemoval(
    targetModelId: number | null,
    originalUrl: string,
    sourceFile: File | null
  ) {
    this.syncRunwayModelFormDraft();
    if (this.bgRemovalJob?.abortController) {
      this.bgRemovalJob.abortController.abort();
    }
    const abortController = new AbortController();
    const job = {
      targetModelId,
      originalUrl,
      sourceFile,
      status: 'processing' as const,
      progress: 0.02,
      message: t('owner.bgProcessingMsg'),
      provider: '' as '' | 'webgpu' | 'wasm',
      width: 0,
      height: 0,
      cutoutDataUrl: '',
      cutoutSavedUrl: '',
      errorMessage: '',
      diagnosticDetails: '',
      stageBg: 'checker' as const,
      savingDecision: false,
      abortController
    };
    this.bgRemovalJob = job;
    this.render();

    try {
      const { removeRunwayModelBackground } = await import('../utils/runwayBgRemoval.ts');
      const result = await removeRunwayModelBackground(sourceFile || originalUrl, {
        signal: abortController.signal,
        onProgress: (p: RunwayBgProgress) => {
          if (this.bgRemovalJob !== job) return;
          job.progress = p.progress;
          job.message = p.message || t('owner.bgProcessingMsg');
          this.updateBgRemovalProgressDom(job);
        }
      });
      if (this.bgRemovalJob !== job) return;
      if (!result.dataUrl || !result.dataUrl.startsWith('data:image/png;base64,')) {
        throw new Error('Generated transparent PNG was empty. Please retry or keep the original image.');
      }
      this.bgRemovalJob = {
        ...job,
        status: 'ready',
        progress: 1,
        message: '',
        provider: result.provider,
        width: result.width,
        height: result.height,
        cutoutDataUrl: result.dataUrl,
        errorMessage: '',
        diagnosticDetails: '',
        abortController: null
      };
      this.render();
    } catch (err) {
      if (this.bgRemovalJob !== job || abortController.signal.aborted) return;
      const errObj = err as {
        message?: string;
        stage?: string;
        diagnostics?: Array<{ stage: string; status: string; detail: string; durationMs: number }>;
      };
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : typeof err === 'string' && err.trim()
          ? err
          : t('owner.bgFailedKeepSafe');
      const diagEntries = Array.isArray(errObj?.diagnostics) ? errObj.diagnostics : [];
      const diagnosticDetails = diagEntries
        .map((d) => `${d.stage} [${d.status}, ${d.durationMs}ms]: ${d.detail}`)
        .join('\n');
      void this.ownerFetch('/api/owner/bg-diagnostics', {
        method: 'POST',
        body: JSON.stringify({
          stage: errObj?.stage || 'unknown',
          errorMessage: errMsg,
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
          diagnostics: diagEntries
        })
      }).catch(() => undefined);
      this.bgRemovalJob = {
        ...job,
        status: 'error',
        progress: 0,
        message: '',
        errorMessage: errMsg,
        diagnosticDetails,
        abortController: null
      };
      this.render();
      this.onToast(errMsg);
    }
  }

  private updateBgRemovalProgressDom(job: { progress: number; message: string }) {
    const pct = Math.max(2, Math.min(100, Math.round(job.progress * 100)));
    const bar = document.getElementById('op-bg-progress-fill') as HTMLElement | null;
    const msgEl = document.getElementById('op-bg-progress-msg') as HTMLElement | null;
    const pctEl = document.getElementById('op-bg-progress-pct') as HTMLElement | null;
    if (bar) bar.style.width = `${pct}%`;
    if (msgEl) msgEl.textContent = job.message;
    if (pctEl) pctEl.textContent = `${pct}%`;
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
        const name = String(fd.get('name') || '').trim();
        const subtitle = String(fd.get('subtitle') || '').trim();
        const description = String(fd.get('description') || '').trim();
        const imageUrl = String(fd.get('imageUrl') || '').trim();
        const isSameKnown =
          imageUrl === this.modelDraft.cutoutImageUrl || imageUrl === this.modelDraft.originalImageUrl;
        const originalImageUrl = isSameKnown ? this.modelDraft.originalImageUrl || imageUrl : imageUrl;
        const cutoutImageUrl = isSameKnown ? this.modelDraft.cutoutImageUrl || '' : '';
        const activeImageMode: 'original' | 'cutout' =
          cutoutImageUrl && imageUrl === cutoutImageUrl ? 'cutout' : 'original';

        this.modelDraft = {
          name,
          subtitle,
          description,
          imageUrl,
          originalImageUrl,
          cutoutImageUrl,
          activeImageMode
        };
        if (!name || !imageUrl) {
          this.onToast(t('owner.errModelRequired'));
          return;
        }
        const nextIndex = this.runwayModels.reduce((max, m) => Math.max(max, m.modelIndex), -1) + 1;
        const previewCode = String(nextIndex + 1).padStart(2, '0');
        this.publishPreviewError = '';
        this.publishingPreviewBusy = false;
        this.pendingPublishPreview = {
          kind: 'model',
          name,
          subtitle: subtitle || `Model ${previewCode}`,
          description,
          imageUrl,
          originalImageUrl,
          cutoutImageUrl,
          activeImageMode,
          previewCode,
          nextIndex
        };
        this.render();
        return;
      }

      if (form.id === 'op-render-asset-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const productId = Number(fd.get('productId'));
        const runwayModelId = Number(fd.get('runwayModelId')) || null;
        const variantId = Number(fd.get('variantId')) || null;
        const colorName = String(fd.get('colorName') || '').trim();
        const rawAssetType = String(fd.get('assetType') || 'on_model_photo').trim();
        const assetType: 'on_model_photo' | 'ai_preview' | 'garment_flat' =
          rawAssetType === 'ai_preview' || rawAssetType === 'garment_flat' ? rawAssetType : 'on_model_photo';
        let assetUrl = String(fd.get('assetUrl') || '').trim();
        const secondaryUrl = String(fd.get('secondaryUrl') || '').trim();
        const caption = String(fd.get('caption') || '').trim();

        const prod = this.products.find((p) => p.id === productId);
        if (!productId || !prod) {
          this.onToast(t('owner.errProductRequired'));
          return;
        }

        const resolvedSource = secondaryUrl || prod.primaryImageUrl || '';
        if (assetType === 'garment_flat' && !assetUrl && resolvedSource) {
          assetUrl = resolvedSource;
        } else if (assetType === 'ai_preview' && !assetUrl) {
          const selModel = runwayModelId ? this.runwayModels.find((m) => m.id === runwayModelId) : null;
          assetUrl = selModel?.image1080Url || selModel?.image640Url || resolvedSource;
        }

        this.runwayDraft = {
          productId: String(productId),
          runwayModelId: runwayModelId ? String(runwayModelId) : '',
          variantId: variantId ? String(variantId) : '',
          assetType,
          colorName,
          assetUrl,
          secondaryUrl: resolvedSource,
          caption
        };

        this.publishPreviewError = '';
        this.publishingPreviewBusy = false;
        this.pendingPublishPreview = {
          kind: 'asset',
          productId,
          runwayModelId,
          variantId,
          colorName,
          assetType,
          assetUrl,
          secondaryUrl: resolvedSource,
          caption
        };
        this.render();
      }
    });

    this.root.addEventListener('change', async (e) => {
      const tgt = e.target;
      if (!(tgt instanceof HTMLElement)) return;

      if (tgt.id === 'op-prod-cat') {
        this.productCategoryFilter = (tgt as HTMLSelectElement).value;
        this.serverFilteredProducts = null;
        this.render();
        void this.syncProductsFromServer('products');
        return;
      }

      if (tgt.id === 'op-prod-brand') {
        this.productBrandFilter = (tgt as HTMLSelectElement).value;
        this.serverFilteredProducts = null;
        this.render();
        void this.syncProductsFromServer('products');
        return;
      }

      if (tgt.id === 'op-prod-stock') {
        this.productStockFilter = ((tgt as HTMLSelectElement).value as typeof this.productStockFilter) || 'all';
        this.serverFilteredProducts = null;
        this.render();
        void this.syncProductsFromServer('products');
        return;
      }

      if (tgt.id === 'op-prod-pub') {
        this.productPubFilter = ((tgt as HTMLSelectElement).value as typeof this.productPubFilter) || 'all';
        this.showArchivedProducts = this.productPubFilter === 'archived';
        this.serverFilteredProducts = null;
        this.render();
        void this.syncProductsFromServer('products');
        return;
      }

      if (tgt.id === 'op-prod-sort') {
        this.productSort = ((tgt as HTMLSelectElement).value as typeof this.productSort) || 'newest';
        this.serverFilteredProducts = null;
        this.render();
        void this.syncProductsFromServer('products');
        return;
      }

      if (tgt.id === 'op-inv-cat') {
        this.inventoryCategoryFilter = (tgt as HTMLSelectElement).value;
        this.render();
        return;
      }

      if (tgt.id === 'op-inv-brand') {
        this.inventoryBrandFilter = (tgt as HTMLSelectElement).value;
        this.render();
        return;
      }

      if (tgt.id === 'op-inv-stock') {
        this.inventoryFilter = ((tgt as HTMLSelectElement).value as typeof this.inventoryFilter) || 'all';
        this.render();
        return;
      }

      if (tgt.id === 'op-inv-sort') {
        this.inventorySort = ((tgt as HTMLSelectElement).value as typeof this.inventorySort) || 'newest';
        this.render();
        return;
      }

      if (tgt.id === 'op-show-archived' && tgt instanceof HTMLInputElement) {
        this.showArchivedProducts = tgt.checked;
        this.productPubFilter = tgt.checked ? 'archived' : 'all';
        this.serverFilteredProducts = null;
        this.render();
        void this.syncProductsFromServer('products');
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
          const [url] = await this.uploadDeviceImages(tgt.files, 'expense');
          if (url) await this.applyUploadedUrlsToTarget([url], 'expense');
        } catch (err) {
          this.onToast(err instanceof Error ? translateApiError(err.message) : t('portal.requestFailed', { status: 'Upload' }));
        }
        tgt.value = '';
        return;
      }

      if (tgt instanceof HTMLInputElement && tgt.files?.length) {
        if (tgt.id === 'op-prod-upload-library' || tgt.id === 'op-prod-upload-files') {
          try {
            const urls = await this.uploadDeviceImages(tgt.files, 'product');
            await this.applyUploadedUrlsToTarget(urls, 'product');
          } catch (err) {
            this.onToast(err instanceof Error ? err.message : t('portal.requestFailed', { status: 'Upload' }));
          }
          tgt.value = '';
          return;
        }
        if (tgt.id === 'op-prod-upload-camera') {
          this.openCameraReview(tgt.files[0], 'product');
          tgt.value = '';
          return;
        }
        if (tgt.id === 'op-replace-img-input') {
          const idx = this.replaceImageIdx;
          if (idx !== null) {
            try {
              const urls = await this.uploadDeviceImages([tgt.files[0]], 'product-replace');
              await this.applyUploadedUrlsToTarget(urls, 'product-replace', idx);
            } catch (err) {
              this.onToast(err instanceof Error ? err.message : t('portal.requestFailed', { status: 'Upload' }));
            }
          }
          tgt.value = '';
          return;
        }
        if (tgt.id === 'op-model-upload-library' || tgt.id === 'op-model-upload-files') {
          const pickedFile = tgt.files[0];
          tgt.value = '';
          try {
            const urls = await this.uploadDeviceImages([pickedFile], 'model');
            if (urls[0]) {
              await this.handleRunwayModelImageUploaded(urls[0], pickedFile);
            }
          } catch (err) {
            this.onToast(err instanceof Error ? err.message : t('portal.requestFailed', { status: 'Upload' }));
          }
          return;
        }
        if (tgt.id === 'op-model-upload-camera') {
          this.openCameraReview(tgt.files[0], 'model');
          tgt.value = '';
          return;
        }
        if (tgt.id === 'op-asset-upload-library' || tgt.id === 'op-asset-upload-files') {
          try {
            const urls = await this.uploadDeviceImages([tgt.files[0]], 'render-asset');
            await this.applyUploadedUrlsToTarget(urls, 'render-asset');
          } catch (err) {
            this.onToast(err instanceof Error ? err.message : t('portal.requestFailed', { status: 'Upload' }));
          }
          tgt.value = '';
          return;
        }
        if (tgt.id === 'op-asset-upload-camera') {
          this.openCameraReview(tgt.files[0], 'render-asset');
          tgt.value = '';
          return;
        }
        if (tgt.id === 'op-garment-upload-library' || tgt.id === 'op-garment-upload-files') {
          try {
            const urls = await this.uploadDeviceImages([tgt.files[0]], 'render-garment');
            await this.applyUploadedUrlsToTarget(urls, 'render-garment');
          } catch (err) {
            this.onToast(err instanceof Error ? err.message : t('portal.requestFailed', { status: 'Upload' }));
          }
          tgt.value = '';
          return;
        }
        if (tgt.id === 'op-garment-upload-camera') {
          this.openCameraReview(tgt.files[0], 'render-garment');
          tgt.value = '';
          return;
        }
      }

      if (tgt.id === 'op-ra-product' && tgt instanceof HTMLSelectElement) {
        this.runwayDraft.productId = tgt.value;
        this.runwayDraft.variantId = '';
        const prod = this.products.find((p) => String(p.id) === tgt.value);
        this.runwayDraft.secondaryUrl = prod?.primaryImageUrl || '';
        this.runwayDraft.colorName = prod?.variants[0]?.colorName || '';
        this.tryOnError = '';
        this.tryOnLastPreview = null;
        this.render();
        return;
      }
      if (tgt.id === 'op-ra-model' && tgt instanceof HTMLSelectElement) {
        this.runwayDraft.runwayModelId = tgt.value;
        this.tryOnError = '';
        this.tryOnLastPreview = null;
        return;
      }
      if (tgt.id === 'op-ra-variant' && tgt instanceof HTMLSelectElement) {
        this.runwayDraft.variantId = tgt.value;
        const prod = this.products.find((p) => String(p.id) === this.runwayDraft.productId);
        const v = prod?.variants.find((item) => String(item.id) === tgt.value);
        if (v) {
          this.runwayDraft.colorName = v.colorName;
          const vImg =
            prod?.images.find((im) => im.variantId === v.id) ||
            prod?.images.find((im) => im.colorName.toLowerCase() === v.colorName.toLowerCase());
          if (vImg?.url) this.runwayDraft.secondaryUrl = vImg.url;
        }
        this.render();
        return;
      }
      if (tgt.id === 'op-ra-type' && tgt instanceof HTMLSelectElement) {
        this.runwayDraft.assetType = tgt.value;
        this.tryOnError = '';
        this.render();
        return;
      }
      if (tgt.id === 'op-ra-source-pick' && tgt instanceof HTMLSelectElement) {
        if (tgt.value) {
          this.runwayDraft.secondaryUrl = tgt.value;
          const urlInp = document.getElementById('op-ra-secondary-url') as HTMLInputElement | null;
          if (urlInp) urlInp.value = tgt.value;
          if (this.runwayDraft.assetType === 'garment_flat') {
            this.runwayDraft.assetUrl = tgt.value;
            const assetInp = document.getElementById('op-ra-asset-url') as HTMLInputElement | null;
            if (assetInp) assetInp.value = tgt.value;
          }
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

      const imgVarIdx = tgt.getAttribute('data-op-img-variant');
      if (imgVarIdx !== null && tgt instanceof HTMLSelectElement) {
        const idx = Number(imgVarIdx);
        const im = this.editingImages[idx];
        if (im) {
          const val = tgt.value;
          if (!val) {
            im.variantId = null;
            im.variantIndex = null;
          } else if (val.startsWith('id:')) {
            const vid = Number(val.slice(3));
            im.variantId = vid;
            im.variantIndex = null;
            const foundV = this.editingVariants.find((v) => v.id === vid);
            if (foundV && !im.colorName) im.colorName = foundV.colorName;
          } else if (val.startsWith('idx:')) {
            const vIdx = Number(val.slice(4));
            im.variantId = null;
            im.variantIndex = vIdx;
            const foundV = this.editingVariants[vIdx];
            if (foundV && !im.colorName) im.colorName = foundV.colorName;
          }
        }
        return;
      }

      const pinProdModelId = tgt.getAttribute('data-op-pin-product');
      if (pinProdModelId && tgt instanceof HTMLSelectElement) {
        const mid = Number(pinProdModelId);
        const cur = this.pinDraftByModel[mid] || { productId: '', posX: '50', posY: '45' };
        this.pinDraftByModel[mid] = { ...cur, productId: tgt.value };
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
      if (!(tgt instanceof HTMLInputElement || tgt instanceof HTMLTextAreaElement)) return;
      if (tgt.id === 'op-prod-search') {
        this.productSearch = tgt.value;
        this.serverFilteredProducts = null;
        this.updateProductsResultsInPlace();
        if (this.productSearchTimer !== null) window.clearTimeout(this.productSearchTimer);
        this.productSearchTimer = window.setTimeout(() => {
          void this.syncProductsFromServer('products');
        }, 180);
      } else if (tgt.id === 'op-inv-search') {
        this.inventorySearch = tgt.value;
        this.updateInventoryResultsInPlace();
        if (this.inventorySearchTimer !== null) window.clearTimeout(this.inventorySearchTimer);
        this.inventorySearchTimer = window.setTimeout(() => {
          void this.syncProductsFromServer('inventory');
        }, 180);
      } else if (tgt.id === 'op-sup-search') {
        this.supplierSearch = tgt.value;
        const caret = tgt.selectionStart || 0;
        this.render();
        const nextInput = document.getElementById('op-sup-search') as HTMLInputElement | null;
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(caret, caret);
        }
      } else if (tgt.form?.id === 'op-runway-model-form') {
        if (tgt.name === 'name') this.modelDraft.name = tgt.value;
        else if (tgt.name === 'subtitle') this.modelDraft.subtitle = tgt.value;
        else if (tgt.name === 'description') this.modelDraft.description = tgt.value;
        else if (tgt.name === 'imageUrl') this.modelDraft.imageUrl = tgt.value;
      } else if (tgt.form?.id === 'op-render-asset-form') {
        if (tgt.name === 'assetUrl') this.runwayDraft.assetUrl = tgt.value;
        else if (tgt.name === 'secondaryUrl') this.runwayDraft.secondaryUrl = tgt.value;
        else if (tgt.name === 'colorName') this.runwayDraft.colorName = tgt.value;
        else if (tgt.name === 'caption') this.runwayDraft.caption = tgt.value;
      } else if (tgt.hasAttribute('data-op-pin-x')) {
        const mid = Number(tgt.getAttribute('data-op-pin-x'));
        const cur = this.pinDraftByModel[mid] || { productId: '', posX: '50', posY: '45' };
        this.pinDraftByModel[mid] = { ...cur, posX: tgt.value };
      } else if (tgt.hasAttribute('data-op-pin-y')) {
        const mid = Number(tgt.getAttribute('data-op-pin-y'));
        const cur = this.pinDraftByModel[mid] || { productId: '', posX: '50', posY: '45' };
        this.pinDraftByModel[mid] = { ...cur, posY: tgt.value };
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

      if (tgt.closest('#op-prod-search-clear')) {
        this.productSearch = '';
        this.serverFilteredProducts = null;
        this.render();
        const inp = document.getElementById('op-prod-search') as HTMLInputElement | null;
        inp?.focus();
        void this.syncProductsFromServer('products');
        return;
      }

      if (tgt.closest('#op-prod-reset-filters')) {
        this.productSearch = '';
        this.productCategoryFilter = 'all';
        this.productBrandFilter = 'all';
        this.productStockFilter = 'all';
        this.productPubFilter = 'all';
        this.showArchivedProducts = false;
        this.productSort = 'newest';
        this.serverFilteredProducts = null;
        this.render();
        return;
      }

      if (tgt.closest('#op-inv-search-clear')) {
        this.inventorySearch = '';
        this.render();
        const inp = document.getElementById('op-inv-search') as HTMLInputElement | null;
        inp?.focus();
        return;
      }

      if (tgt.closest('#op-inv-reset-filters')) {
        this.inventorySearch = '';
        this.inventoryCategoryFilter = 'all';
        this.inventoryBrandFilter = 'all';
        this.inventoryFilter = 'all';
        this.inventorySort = 'newest';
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

      const pickUpload = tgt.closest('[data-op-pick-upload]');
      if (pickUpload) {
        const inputId = pickUpload.getAttribute('data-op-pick-upload') || '';
        const inputEl = document.getElementById(inputId) as HTMLInputElement | null;
        inputEl?.click();
        return;
      }

      if (tgt.closest('#op-cam-cancel') && this.pendingCameraReview) {
        this.closeCameraReview();
        this.render();
        return;
      }

      if (tgt.closest('#op-cam-retake') && this.pendingCameraReview) {
        const target = this.pendingCameraReview.target;
        this.closeCameraReview();
        this.render();
        const camId =
          target === 'model'
            ? 'op-model-upload-camera'
            : target === 'render-asset'
            ? 'op-asset-upload-camera'
            : target === 'render-garment'
            ? 'op-garment-upload-camera'
            : 'op-prod-upload-camera';
        const camInput = document.getElementById(camId) as HTMLInputElement | null;
        camInput?.click();
        return;
      }

      if (tgt.closest('#op-cam-accept') && this.pendingCameraReview) {
        const { file, target, replaceIdx } = this.pendingCameraReview;
        this.closeCameraReview();
        this.render();
        try {
          const urls = await this.uploadDeviceImages([file], target);
          if (target === 'model' && urls[0]) {
            await this.handleRunwayModelImageUploaded(urls[0], file);
          } else {
            await this.applyUploadedUrlsToTarget(urls, target, replaceIdx);
          }
        } catch (err) {
          this.onToast(err instanceof Error ? err.message : t('portal.requestFailed', { status: 'Upload' }));
        }
        return;
      }

      if (tgt.closest('#op-add-img-url')) {
        const urlInput = document.getElementById('op-img-url-input') as HTMLInputElement | null;
        const url = urlInput?.value.trim() || '';
        if (url) {
          const hadImages = this.editingImages.length > 0;
          this.editingImages.push({ url, colorName: '', variantId: null, isPrimary: !hadImages });
          this.render();
        }
        return;
      }

      const primaryImgBtn = tgt.closest('[data-op-primary-img]');
      if (primaryImgBtn) {
        const idx = Number(primaryImgBtn.getAttribute('data-op-primary-img'));
        if (idx >= 0 && idx < this.editingImages.length) {
          const [picked] = this.editingImages.splice(idx, 1);
          this.editingImages.unshift(picked);
          this.editingImages.forEach((im, i) => {
            im.isPrimary = i === 0;
          });
          this.render();
        }
        return;
      }

      const moveImgBtn = tgt.closest('[data-op-move-img]');
      if (moveImgBtn) {
        const [idxStr, dirStr] = (moveImgBtn.getAttribute('data-op-move-img') || '').split(':');
        const idx = Number(idxStr);
        const dir = Number(dirStr);
        const nextIdx = idx + dir;
        if (idx >= 0 && nextIdx >= 0 && nextIdx < this.editingImages.length) {
          const temp = this.editingImages[idx];
          this.editingImages[idx] = this.editingImages[nextIdx];
          this.editingImages[nextIdx] = temp;
          this.editingImages.forEach((im, i) => {
            im.isPrimary = i === 0;
          });
          this.render();
        }
        return;
      }

      const replaceImgBtn = tgt.closest('[data-op-replace-img]');
      if (replaceImgBtn) {
        this.replaceImageIdx = Number(replaceImgBtn.getAttribute('data-op-replace-img'));
        const repInput = document.getElementById('op-replace-img-input') as HTMLInputElement | null;
        repInput?.click();
        return;
      }

      const remImg = tgt.closest('[data-op-rem-img]');
      if (remImg) {
        const idx = Number(remImg.getAttribute('data-op-rem-img'));
        this.editingImages.splice(idx, 1);
        this.editingImages.forEach((im, i) => {
          im.isPrimary = i === 0;
        });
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
        const found = this.products.find((p) => p.id === pid);
        if (found) {
          this.deletingProduct = found;
          this.deletingProductBusy = false;
          this.deleteConfirmError = '';
          this.render();
        }
        return;
      }

      if (tgt.closest('#op-del-cancel')) {
        if (!this.deletingProductBusy) {
          this.deletingProduct = null;
          this.deleteConfirmError = '';
          this.render();
        }
        return;
      }

      if (tgt.closest('#op-del-confirm') && this.deletingProduct && !this.deletingProductBusy) {
        const targetProd = this.deletingProduct;
        this.deletingProductBusy = true;
        this.deleteConfirmError = '';
        this.render();
        try {
          const res = await this.ownerFetch(`/api/owner/products/${targetProd.id}`, { method: 'DELETE' });
          const d = (await res.json().catch(() => ({}))) as { archived?: boolean; error?: string };
          if (!res.ok) {
            this.deletingProductBusy = false;
            this.deleteConfirmError = translateApiError(d.error) || d.error || t('portal.requestFailed', { status: res.status });
            this.onToast(this.deleteConfirmError);
            this.render();
            return;
          }
          if (d.archived) {
            this.products = this.products.map((p) =>
              p.id === targetProd.id
                ? { ...p, isArchived: true, publicationStatus: 'archived', isAvailable: false }
                : p
            );
          } else {
            this.products = this.products.filter((p) => p.id !== targetProd.id);
          }
          if (this.editingProduct?.id === targetProd.id) {
            this.editingProduct = null;
          }
          this.serverFilteredProducts = null;
          this.deletingProduct = null;
          this.deletingProductBusy = false;
          this.deleteConfirmError = '';
          this.render();
          this.onToast(d.archived ? t('owner.archivedProduct') : t('owner.deletedProduct'));
          await this.loadAllOwnerData();
          this.render();
        } catch {
          this.deletingProductBusy = false;
          this.deleteConfirmError = t('portal.requestFailed', { status: 'Network' });
          this.onToast(this.deleteConfirmError);
          this.render();
        }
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

      const delAssetBtn = tgt.closest('[data-op-del-asset]');
      if (delAssetBtn) {
        const assetId = Number(delAssetBtn.getAttribute('data-op-del-asset'));
        const res = await this.ownerFetch(`/api/owner/runway/assets/${assetId}`, { method: 'DELETE' });
        if (!res.ok) {
          this.onToast(t('portal.requestFailed', { status: res.status }));
          return;
        }
        await this.loadAllOwnerData();
        this.render();
        this.onToast(t('owner.deletedAsset'));
        return;
      }

      if (tgt.closest('#op-generate-tryon')) {
        const form = document.getElementById('op-render-asset-form') as HTMLFormElement | null;
        if (!form) return;
        const fd = new FormData(form);
        const productId = Number(fd.get('productId'));
        const runwayModelId = Number(fd.get('runwayModelId'));
        const variantId = Number(fd.get('variantId')) || null;
        const colorName = String(fd.get('colorName') || '');
        const garmentImageUrl = String(fd.get('secondaryUrl') || this.runwayDraft.secondaryUrl || '');
        const caption = String(fd.get('caption') || '');

        this.tryOnGenerating = true;
        this.tryOnError = '';
        this.render();
        try {
          const res = await this.ownerFetch('/api/owner/runway/try-on', {
            method: 'POST',
            body: JSON.stringify({
              productId,
              runwayModelId,
              variantId,
              colorName,
              garmentImageUrl,
              caption,
              saveAsset: false
            })
          });
          const data = (await res.json().catch(() => ({}))) as {
            previewUrl?: string;
            garmentImageUrl?: string;
            error?: string;
          };
          if (!res.ok || !data.previewUrl) {
            this.tryOnError = data.error || t('portal.requestFailed', { status: res.status });
            this.onToast(this.tryOnError);
            return;
          }
          const selModel = this.runwayModels.find((m) => m.id === runwayModelId);
          this.tryOnLastPreview = {
            previewUrl: data.previewUrl,
            garmentImageUrl: data.garmentImageUrl || garmentImageUrl,
            modelImageUrl: selModel?.image640Url || ''
          };
          this.runwayDraft.assetUrl = data.previewUrl;
          this.onToast(t('owner.tryOnPreviewReady'));
        } catch (err) {
          this.tryOnError = err instanceof Error ? err.message : t('portal.requestFailed', { status: 'Network' });
          this.onToast(this.tryOnError);
        } finally {
          this.tryOnGenerating = false;
          this.render();
        }
        return;
      }

      const pinFormSave = tgt.closest('[data-op-save-pins]');
      if (pinFormSave) {
        const modelId = Number(pinFormSave.getAttribute('data-op-save-pins'));
        const select = this.root.querySelector(`[data-op-pin-product="${modelId}"]`) as HTMLSelectElement | null;
        const posXInput = this.root.querySelector(`[data-op-pin-x="${modelId}"]`) as HTMLInputElement | null;
        const posYInput = this.root.querySelector(`[data-op-pin-y="${modelId}"]`) as HTMLInputElement | null;

        const posXRaw = posXInput?.value || '50';
        const posYRaw = posYInput?.value || '45';
        const newProdId = Number(select?.value || 0);
        this.pinDraftByModel[modelId] = {
          productId: select?.value || '',
          posX: posXRaw,
          posY: posYRaw
        };

        if (!(newProdId > 0)) {
          this.onToast(t('owner.selectPinProductFirst'));
          return;
        }

        const existingPins = this.runwayPins
          .filter((p) => p.runwayModelId === modelId)
          .map((p) => ({ productId: p.productId, posX: p.posX, posY: p.posY }));

        const clampedX = Math.max(5, Math.min(95, Math.round(Number(posXRaw) || 50)));
        const clampedY = Math.max(5, Math.min(95, Math.round(Number(posYRaw) || 45)));
        const nextPins = [...existingPins, { productId: newProdId, posX: clampedX, posY: clampedY }];

        this.publishPreviewError = '';
        this.publishingPreviewBusy = false;
        this.pendingPublishPreview = {
          kind: 'pins',
          modelId,
          newProductId: newProdId,
          posX: clampedX,
          posY: clampedY,
          pins: nextPins
        };
        this.render();
        return;
      }

      if (tgt.closest('#op-preview-cancel')) {
        if (!this.publishingPreviewBusy) {
          this.pendingPublishPreview = null;
          this.publishPreviewError = '';
          this.render();
        }
        return;
      }

      if (tgt.closest('#op-preview-confirm') && this.pendingPublishPreview && !this.publishingPreviewBusy) {
        const job = this.pendingPublishPreview;
        this.publishingPreviewBusy = true;
        this.publishPreviewError = '';
        this.render();
        try {
          let res: Response;
          let successMsg = '';
          if (job.kind === 'model') {
            res = await this.ownerFetch('/api/owner/runway/models', {
              method: 'POST',
              body: JSON.stringify({
                name: job.name,
                subtitle: job.subtitle,
                description: job.description,
                imageUrl: job.imageUrl,
                originalImageUrl: job.originalImageUrl,
                cutoutImageUrl: job.cutoutImageUrl,
                activeImageMode: job.activeImageMode
              })
            });
            successMsg = t('owner.savedModel');
          } else if (job.kind === 'asset') {
            res = await this.ownerFetch('/api/owner/runway/assets', {
              method: 'POST',
              body: JSON.stringify({
                productId: job.productId,
                runwayModelId: job.runwayModelId,
                variantId: job.variantId,
                colorName: job.colorName,
                assetType: job.assetType,
                assetUrl: job.assetUrl,
                secondaryUrl: job.secondaryUrl,
                caption: job.caption
              })
            });
            successMsg = t('owner.savedAsset');
          } else {
            res = await this.ownerFetch(`/api/owner/runway/models/${job.modelId}/pins`, {
              method: 'PUT',
              body: JSON.stringify({ pins: job.pins })
            });
            successMsg = t('owner.pinSaved');
          }

          const d = (await res.json().catch(() => ({}))) as { error?: string };
          if (!res.ok) {
            this.publishingPreviewBusy = false;
            this.publishPreviewError =
              translateApiError(d.error) || d.error || t('portal.requestFailed', { status: res.status });
            this.onToast(this.publishPreviewError);
            this.render();
            return;
          }

          if (job.kind === 'model') {
            this.modelDraft = {
              name: '',
              subtitle: '',
              description: '',
              imageUrl: '',
              originalImageUrl: '',
              cutoutImageUrl: '',
              activeImageMode: 'original'
            };
          } else if (job.kind === 'asset') {
            this.runwayDraft.assetUrl = '';
            this.runwayDraft.caption = '';
            this.tryOnLastPreview = null;
          } else {
            delete this.pinDraftByModel[job.modelId];
          }

          this.pendingPublishPreview = null;
          this.publishingPreviewBusy = false;
          this.publishPreviewError = '';
          await this.loadAllOwnerData();
          this.render();
          this.onToast(successMsg);
        } catch {
          this.publishingPreviewBusy = false;
          this.publishPreviewError = t('portal.requestFailed', { status: 'Network' });
          this.onToast(this.publishPreviewError);
          this.render();
        }
        return;
      }

      if (tgt.closest('#op-bg-stage-checker') && this.bgRemovalJob) {
        this.bgRemovalJob.stageBg = 'checker';
        this.render();
        return;
      }
      if (tgt.closest('#op-bg-stage-white') && this.bgRemovalJob) {
        this.bgRemovalJob.stageBg = 'white';
        this.render();
        return;
      }
      if (tgt.closest('#op-bg-stage-dark') && this.bgRemovalJob) {
        this.bgRemovalJob.stageBg = 'dark';
        this.render();
        return;
      }
      if (tgt.closest('#op-bg-retry') && this.bgRemovalJob && !this.bgRemovalJob.savingDecision) {
        const job = this.bgRemovalJob;
        void this.startRunwayBgRemoval(job.targetModelId, job.originalUrl, job.sourceFile);
        return;
      }
      if (tgt.closest('#op-bg-use-cutout') && this.bgRemovalJob && this.bgRemovalJob.status === 'ready' && !this.bgRemovalJob.savingDecision) {
        const job = this.bgRemovalJob;
        job.savingDecision = true;
        this.render();
        try {
          const cutoutUrl = job.cutoutSavedUrl || (await this.uploadDataUrlToShopMedia(job.cutoutDataUrl));
          if (job.targetModelId !== null) {
            const res = await this.ownerFetch(`/api/owner/runway/models/${job.targetModelId}`, {
              method: 'PATCH',
              body: JSON.stringify({
                cutoutImageUrl: cutoutUrl,
                activeImageMode: 'cutout'
              })
            });
            const d = (await res.json().catch(() => ({}))) as { model?: OwnerRunwayModel; error?: string };
            if (!res.ok || !d.model) {
              throw new Error(translateApiError(d.error) || d.error || t('portal.requestFailed', { status: res.status }));
            }
            this.runwayModels = this.runwayModels.map((m) => (m.id === d.model!.id ? d.model! : m));
            this.bgRemovalJob = null;
            this.render();
            this.onToast(t('owner.bgSwitchedCutout'));
          } else {
            this.modelDraft.originalImageUrl = job.originalUrl;
            this.modelDraft.cutoutImageUrl = cutoutUrl;
            this.modelDraft.activeImageMode = 'cutout';
            this.modelDraft.imageUrl = cutoutUrl;
            this.bgRemovalJob = null;
            this.render();
            this.onToast(t('owner.bgApprovedCutout'));
          }
        } catch (err) {
          if (this.bgRemovalJob === job) {
            job.savingDecision = false;
            job.errorMessage = err instanceof Error ? err.message : t('portal.requestFailed', { status: 'Upload' });
            this.render();
            this.onToast(job.errorMessage);
          }
        }
        return;
      }
      if ((tgt.closest('#op-bg-keep-original') || tgt.closest('#op-bg-close')) && this.bgRemovalJob && !this.bgRemovalJob.savingDecision) {
        const job = this.bgRemovalJob;
        if (job.abortController) {
          job.abortController.abort();
        }
        if (job.targetModelId !== null) {
          this.bgRemovalJob = null;
          this.render();
          return;
        }
        if (job.status === 'ready' && job.cutoutDataUrl && !job.cutoutSavedUrl) {
          job.savingDecision = true;
          this.render();
          try {
            const savedCutoutUrl = await this.uploadDataUrlToShopMedia(job.cutoutDataUrl);
            this.modelDraft.cutoutImageUrl = savedCutoutUrl;
          } catch {
            // Even if secondary cutout upload fails, keep original image safely
          }
        }
        this.modelDraft.originalImageUrl = job.originalUrl;
        this.modelDraft.imageUrl = job.originalUrl;
        this.modelDraft.activeImageMode = 'original';
        this.bgRemovalJob = null;
        this.render();
        this.onToast(t('owner.bgApprovedOriginal'));
        return;
      }

      if (tgt.closest('#op-model-reprocess-bg')) {
        const urlEl = document.getElementById('op-model-image-url') as HTMLInputElement | null;
        const srcUrl = this.modelDraft.originalImageUrl || urlEl?.value.trim() || this.modelDraft.imageUrl;
        if (srcUrl) {
          if (!this.modelDraft.originalImageUrl) this.modelDraft.originalImageUrl = srcUrl;
          void this.startRunwayBgRemoval(null, srcUrl, null);
        }
        return;
      }
      if (tgt.closest('#op-model-draft-use-cutout') && this.modelDraft.cutoutImageUrl) {
        this.modelDraft.activeImageMode = 'cutout';
        this.modelDraft.imageUrl = this.modelDraft.cutoutImageUrl;
        this.render();
        return;
      }
      if (tgt.closest('#op-model-draft-use-orig') && this.modelDraft.originalImageUrl) {
        this.modelDraft.activeImageMode = 'original';
        this.modelDraft.imageUrl = this.modelDraft.originalImageUrl;
        this.render();
        return;
      }

      const toggleModelImgBtn = tgt.closest('[data-op-toggle-model-img]');
      if (toggleModelImgBtn && this.togglingModelImageId === null) {
        const mid = Number(toggleModelImgBtn.getAttribute('data-op-toggle-model-img'));
        const mode = toggleModelImgBtn.getAttribute('data-mode') === 'cutout' ? 'cutout' : 'original';
        if (mid) {
          this.togglingModelImageId = mid;
          this.render();
          try {
            const res = await this.ownerFetch(`/api/owner/runway/models/${mid}`, {
              method: 'PATCH',
              body: JSON.stringify({ activeImageMode: mode })
            });
            const d = (await res.json().catch(() => ({}))) as { model?: OwnerRunwayModel; error?: string };
            if (!res.ok || !d.model) {
              throw new Error(translateApiError(d.error) || d.error || t('portal.requestFailed', { status: res.status }));
            }
            this.runwayModels = this.runwayModels.map((m) => (m.id === d.model!.id ? d.model! : m));
            this.onToast(mode === 'cutout' ? t('owner.bgSwitchedCutout') : t('owner.bgSwitchedOriginal'));
          } catch (err) {
            this.onToast(err instanceof Error ? err.message : t('portal.requestFailed', { status: 'Update' }));
          } finally {
            this.togglingModelImageId = null;
            this.render();
          }
        }
        return;
      }

      const runExistingBgBtn = tgt.closest('[data-op-run-model-bg]');
      if (runExistingBgBtn) {
        const mid = Number(runExistingBgBtn.getAttribute('data-op-run-model-bg'));
        const found = this.runwayModels.find((m) => m.id === mid);
        if (found) {
          const origUrl = found.originalImageUrl || found.image1080Url || found.image640Url;
          if (origUrl) {
            void this.startRunwayBgRemoval(found.id, origUrl, null);
          }
        }
        return;
      }

      const delModelBtn = tgt.closest('[data-op-del-model]');
      if (delModelBtn) {
        const mid = Number(delModelBtn.getAttribute('data-op-del-model'));
        const found = this.runwayModels.find((m) => m.id === mid);
        if (found) {
          this.deletingRunwayModel = found;
          this.deletingModelBusy = false;
          this.deleteModelError = '';
          this.render();
        }
        return;
      }

      if (tgt.closest('#op-del-model-cancel')) {
        if (!this.deletingModelBusy) {
          this.deletingRunwayModel = null;
          this.deleteModelError = '';
          this.render();
        }
        return;
      }

      if (tgt.closest('#op-del-model-confirm') && this.deletingRunwayModel && !this.deletingModelBusy) {
        const targetModel = this.deletingRunwayModel;
        this.deletingModelBusy = true;
        this.deleteModelError = '';
        this.render();
        try {
          const res = await this.ownerFetch(`/api/owner/runway/models/${targetModel.id}`, {
            method: 'DELETE'
          });
          const d = (await res.json().catch(() => ({}))) as { error?: string };
          if (!res.ok) {
            this.deletingModelBusy = false;
            this.deleteModelError =
              translateApiError(d.error) || d.error || t('portal.requestFailed', { status: res.status });
            this.onToast(this.deleteModelError);
            this.render();
            return;
          }
          this.runwayModels = this.runwayModels.filter((m) => m.id !== targetModel.id);
          this.runwayPins = this.runwayPins.filter((p) => p.runwayModelId !== targetModel.id);
          this.renderAssets = this.renderAssets.filter((a) => a.runwayModelId !== targetModel.id);
          if (this.runwayDraft.runwayModelId === String(targetModel.id)) {
            this.runwayDraft.runwayModelId = this.runwayModels[0] ? String(this.runwayModels[0].id) : '';
          }
          delete this.pinDraftByModel[targetModel.id];
          this.deletingRunwayModel = null;
          this.deletingModelBusy = false;
          this.deleteModelError = '';
          this.render();
          this.onToast(t('owner.deletedModel'));
          await this.loadAllOwnerData();
          this.render();
        } catch {
          this.deletingModelBusy = false;
          this.deleteModelError = t('portal.requestFailed', { status: 'Network' });
          this.onToast(this.deleteModelError);
          this.render();
        }
        return;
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

  private getProductBrands(): string[] {
    const set = new Set<string>(this.serverBrands);
    for (const p of this.products) {
      if (p.brandLabel?.trim()) set.add(p.brandLabel.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  private matchesProductQuery(p: OwnerProduct, rawQuery: string): boolean {
    const q = normalizePortalSearchText(rawQuery);
    if (!q) return true;
    const catEn = getLocalizedCategoryLabel(p.categorySlug, p.categorySlug, 'en');
    const catAr = getLocalizedCategoryLabel(p.categorySlug, p.categorySlug, 'ar');
    const catKu = getLocalizedCategoryLabel(p.categorySlug, p.categorySlug, 'ku');
    const haystack = [
      p.name,
      p.nameAr || '',
      p.nameKu || '',
      p.sku,
      p.barcode || '',
      p.brandLabel || '',
      p.categorySlug,
      p.subCategory,
      catEn,
      catAr,
      catKu,
      p.slug,
      String(p.id),
      `#${p.id}`,
      ...p.variants.flatMap((v) => [v.variantSku || '', v.barcode || ''])
    ]
      .map(normalizePortalSearchText)
      .join(' ');
    return haystack.includes(q);
  }

  private getFilteredSortedProducts(sourceList?: OwnerProduct[]): OwnerProduct[] {
    const lang = getLang();
    const list = sourceList || this.serverFilteredProducts || this.products;
    const filtered = list.filter((p) => {
      if (this.productPubFilter === 'published' && (p.isArchived || p.publicationStatus !== 'published')) return false;
      if (this.productPubFilter === 'unpublished' && (p.isArchived || p.publicationStatus === 'published')) return false;
      if (this.productPubFilter === 'archived' && !p.isArchived && p.publicationStatus !== 'archived') return false;
      if (this.productPubFilter === 'all' && p.isArchived) return false;

      if (this.productCategoryFilter !== 'all' && p.categorySlug !== this.productCategoryFilter) return false;
      if (
        this.productBrandFilter !== 'all' &&
        (p.brandLabel || '').trim().toLowerCase() !== this.productBrandFilter.toLowerCase()
      ) {
        return false;
      }

      const hasLowVariant = p.variants.some((v) => {
        const minLvl = Math.max(1, v.minStockLevel || p.minStockLevel || 3);
        return v.isAvailable && v.stockQty > 0 && v.stockQty <= minLvl;
      });
      if (this.productStockFilter === 'in_stock' && (p.isArchived || !p.isAvailable || p.totalStock <= 0)) return false;
      if (this.productStockFilter === 'low_stock' && (p.isArchived || !hasLowVariant)) return false;
      if (this.productStockFilter === 'out_of_stock' && (p.isArchived || (p.totalStock > 0 && p.isAvailable))) {
        return false;
      }

      return this.matchesProductQuery(p, this.productSearch);
    });

    const getName = (p: OwnerProduct) => getLocalizedProduct({ ...p, id: p.slug }, lang).name;
    const getCreatedTs = (p: OwnerProduct) => (p.createdAt ? new Date(p.createdAt).getTime() : p.id);

    return [...filtered].sort((a, b) => {
      if (this.productSort === 'oldest') return getCreatedTs(a) - getCreatedTs(b) || a.id - b.id;
      if (this.productSort === 'name_asc') return getName(a).localeCompare(getName(b));
      if (this.productSort === 'price_desc') return b.sellingPrice - a.sellingPrice || b.id - a.id;
      if (this.productSort === 'price_asc') return a.sellingPrice - b.sellingPrice || a.id - b.id;
      if (this.productSort === 'stock_desc') return b.totalStock - a.totalStock || b.id - a.id;
      if (this.productSort === 'stock_asc') return a.totalStock - b.totalStock || a.id - b.id;
      return getCreatedTs(b) - getCreatedTs(a) || b.id - a.id;
    });
  }

  private renderProductCardsMarkup(filtered: OwnerProduct[]): string {
    const lang = getLang();
    const cur = this.shop?.currency || 'IQD';
    const getPubLabel = (p: OwnerProduct) => {
      if (p.isArchived || p.publicationStatus === 'archived') return t('owner.statusArchived');
      if (!p.isAvailable) return t('common.outOfStock');
      if (p.publicationStatus === 'draft') return t('owner.statusUnpublished');
      return t('owner.statusPublished');
    };

    if (filtered.length === 0) {
      return `
        <div class="pr-empty-box">
          <p>${escapeHtml(t('owner.noProductsFound'))}</p>
          <button type="button" class="pr-btn pr-btn--sec" id="op-prod-reset-filters">${escapeHtml(t('owner.resetFilters'))}</button>
        </div>
      `;
    }

    return filtered
      .map((p) => {
        const loc = getLocalizedProduct({ ...p, id: p.slug }, lang);
        const catName = getLocalizedCategoryLabel(p.categorySlug, p.categorySlug, lang);
        return `
          <article class="pr-prod-card">
            <img src="${escapeHtml(p.primaryImageUrl)}" alt="${escapeHtml(loc.name)}" loading="lazy">
            <div class="pr-prod-body">
              <div class="pr-prod-top">
                <span class="pr-meta"><span class="ltr-num">${escapeHtml(p.sku)}</span> · ${escapeHtml(catName)}</span>
                <span class="pr-status pr-status--${p.publicationStatus === 'published' && p.isAvailable && !p.isArchived ? 'active' : 'muted'}">${escapeHtml(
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
                <button type="button" class="pr-btn pr-btn--danger-outline pr-btn--icon-txt" data-op-del-prod="${p.id}" aria-label="${escapeHtml(t('owner.deleteBtn'))}: ${escapeHtml(loc.name)}">${renderTrashIconSvg()}<span>${escapeHtml(t('owner.deleteBtn'))}</span></button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  private updateProductsResultsInPlace() {
    const listEl = document.getElementById('op-prod-list');
    const titleEl = document.getElementById('op-prod-title');
    const clearEl = document.getElementById('op-prod-search-clear');
    if (clearEl) {
      clearEl.toggleAttribute('hidden', this.productSearch.length === 0);
    }
    const filtered = this.getFilteredSortedProducts(this.products);
    if (titleEl) {
      titleEl.textContent = t('owner.productsTitle', { count: filtered.length });
    }
    if (listEl) {
      listEl.innerHTML = this.renderProductCardsMarkup(filtered);
    }
  }

  private async syncProductsFromServer(targetView: 'products' | 'inventory') {
    try {
      const qs = new URLSearchParams();
      if (targetView === 'products') {
        if (this.productSearch.trim()) qs.set('q', this.productSearch.trim());
        qs.set('category', this.productCategoryFilter);
        qs.set('brand', this.productBrandFilter);
        qs.set('stockStatus', this.productStockFilter);
        qs.set('pubStatus', this.productPubFilter);
        qs.set('sort', this.productSort);
      } else {
        if (this.inventorySearch.trim()) qs.set('q', this.inventorySearch.trim());
        qs.set('category', this.inventoryCategoryFilter);
        qs.set('brand', this.inventoryBrandFilter);
        qs.set('pubStatus', 'all');
        qs.set('sort', this.inventorySort);
      }
      qs.set('lang', getLang());
      const res = await this.ownerFetch(`/api/owner/products?${qs.toString()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const d = (await res.json()) as { brands?: string[]; products: OwnerProduct[] };
      if (d.brands) this.serverBrands = d.brands;
      if (targetView === 'products' && this.activeTab === 'products') {
        this.serverFilteredProducts = d.products || [];
        const listEl = document.getElementById('op-prod-list');
        const titleEl = document.getElementById('op-prod-title');
        if (titleEl) titleEl.textContent = t('owner.productsTitle', { count: this.serverFilteredProducts.length });
        if (listEl) listEl.innerHTML = this.renderProductCardsMarkup(this.serverFilteredProducts);
      } else if (targetView === 'inventory' && this.activeTab === 'inventory') {
        this.updateInventoryResultsInPlace(d.products);
      }
    } catch {
      // Keep client-side filtered view intact if network hiccups
    }
  }

  private renderProducts(): string {
    const filtered = this.getFilteredSortedProducts();
    const lang = getLang();
    const brands = this.getProductBrands();

    return `
      <section class="pr-sec">
        <div class="pr-sec-head">
          <div>
            <h2 id="op-prod-title">${escapeHtml(t('owner.productsTitle', { count: filtered.length }))}</h2>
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

        <div class="pr-search-panel">
          <div class="pr-search-wrap">
            <input id="op-prod-search" class="pr-input" type="search" value="${escapeHtml(this.productSearch)}" placeholder="${escapeHtml(t('owner.searchProductsPlaceholder'))}" autocomplete="off">
            <button type="button" class="pr-search-clear" id="op-prod-search-clear" aria-label="${escapeHtml(t('owner.clearSearch'))}"${this.productSearch ? '' : ' hidden'}>×</button>
          </div>

          <div class="pr-filter-controls">
            <select id="op-prod-cat" class="pr-select" aria-label="${escapeHtml(t('owner.thCategory'))}">
              <option value="all"${this.productCategoryFilter === 'all' ? ' selected' : ''}>${escapeHtml(t('owner.allCategories'))}</option>
              ${this.categories
                .map(
                  (c) =>
                    `<option value="${escapeHtml(c.slug)}"${this.productCategoryFilter === c.slug ? ' selected' : ''}>${escapeHtml(getLocalizedCategoryLabel(c.slug, c.label, lang))}</option>`
                )
                .join('')}
            </select>

            <select id="op-prod-brand" class="pr-select" aria-label="${escapeHtml(t('owner.fieldBrand'))}">
              <option value="all"${this.productBrandFilter === 'all' ? ' selected' : ''}>${escapeHtml(t('owner.allBrands'))}</option>
              ${brands
                .map(
                  (b) =>
                    `<option value="${escapeHtml(b)}"${this.productBrandFilter.toLowerCase() === b.toLowerCase() ? ' selected' : ''}>${escapeHtml(b)}</option>`
                )
                .join('')}
            </select>

            <select id="op-prod-stock" class="pr-select" aria-label="${escapeHtml(t('owner.thStock'))}">
              <option value="all"${this.productStockFilter === 'all' ? ' selected' : ''}>${escapeHtml(t('owner.allStockLevels'))}</option>
              <option value="in_stock"${this.productStockFilter === 'in_stock' ? ' selected' : ''}>${escapeHtml(t('owner.stockInStock'))}</option>
              <option value="low_stock"${this.productStockFilter === 'low_stock' ? ' selected' : ''}>${escapeHtml(t('owner.stockLow'))}</option>
              <option value="out_of_stock"${this.productStockFilter === 'out_of_stock' ? ' selected' : ''}>${escapeHtml(t('owner.stockOut'))}</option>
            </select>

            <select id="op-prod-pub" class="pr-select" aria-label="${escapeHtml(t('owner.thStatus'))}">
              <option value="all"${this.productPubFilter === 'all' ? ' selected' : ''}>${escapeHtml(t('owner.pubAllActive'))}</option>
              <option value="published"${this.productPubFilter === 'published' ? ' selected' : ''}>${escapeHtml(t('owner.statusPublished'))}</option>
              <option value="unpublished"${this.productPubFilter === 'unpublished' ? ' selected' : ''}>${escapeHtml(t('owner.statusUnpublished'))}</option>
              <option value="archived"${this.productPubFilter === 'archived' ? ' selected' : ''}>${escapeHtml(t('owner.statusArchived'))}</option>
            </select>

            <select id="op-prod-sort" class="pr-select" aria-label="${escapeHtml(t('owner.sortLabel'))}">
              <option value="newest"${this.productSort === 'newest' ? ' selected' : ''}>${escapeHtml(t('owner.sortNewest'))}</option>
              <option value="oldest"${this.productSort === 'oldest' ? ' selected' : ''}>${escapeHtml(t('owner.sortOldest'))}</option>
              <option value="name_asc"${this.productSort === 'name_asc' ? ' selected' : ''}>${escapeHtml(t('owner.sortName'))}</option>
              <option value="price_desc"${this.productSort === 'price_desc' ? ' selected' : ''}>${escapeHtml(t('owner.sortPriceHigh'))}</option>
              <option value="price_asc"${this.productSort === 'price_asc' ? ' selected' : ''}>${escapeHtml(t('owner.sortPriceLow'))}</option>
              <option value="stock_desc"${this.productSort === 'stock_desc' ? ' selected' : ''}>${escapeHtml(t('owner.sortStockHigh'))}</option>
              <option value="stock_asc"${this.productSort === 'stock_asc' ? ' selected' : ''}>${escapeHtml(t('owner.sortStockLow'))}</option>
            </select>
          </div>
        </div>

        <div class="pr-prod-list" id="op-prod-list">
          ${this.renderProductCardsMarkup(filtered)}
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
                <span class="pr-upload-hint">${escapeHtml(t('owner.uploadSupportedHint'))}</span>
              </div>
              ${this.renderMobileUploadBar('op-prod-upload', true)}
              <input id="op-replace-img-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>
              ${
                this.uploadProgress && this.uploadProgress.target === 'product'
                  ? `<div class="pr-upload-progress">
                      <span>${escapeHtml(t('owner.uploadingProgress', { current: this.uploadProgress.current, total: this.uploadProgress.total }))}</span>
                      <div class="pr-upload-progress-bar"><div class="pr-upload-progress-fill" style="width:${Math.round((this.uploadProgress.current / this.uploadProgress.total) * 100)}%"></div></div>
                    </div>`
                  : ''
              }
              ${this.uploadError ? `<p class="pr-error" role="alert">${escapeHtml(this.uploadError)}</p>` : ''}
              <div class="pr-inline-add">
                <input id="op-img-url-input" class="pr-input" type="url" placeholder="https://..." dir="ltr">
                <button type="button" class="pr-btn pr-btn--sec" id="op-add-img-url">${escapeHtml(t('common.add'))}</button>
              </div>
              <div class="pr-img-strip pr-img-strip--enhanced">
                ${this.editingImages
                  .map((im, idx) => {
                    const isMain = idx === 0 || Boolean(im.isPrimary);
                    const varOptions = this.editingVariants
                      .map((v, vIdx) => {
                        const val = v.id ? `id:${v.id}` : `idx:${vIdx}`;
                        const selected =
                          (im.variantId && v.id === im.variantId) ||
                          (im.variantIndex !== null && im.variantIndex === vIdx)
                            ? ' selected'
                            : '';
                        return `<option value="${val}"${selected}>${escapeHtml(v.sizeLabel)} · ${escapeHtml(v.colorName)}</option>`;
                      })
                      .join('');
                    return `
                  <div class="pr-img-chip pr-img-chip--card${isMain ? ' is-primary' : ''}">
                    <div class="pr-img-thumb-wrap">
                      <img src="${escapeHtml(im.url)}" alt="">
                      ${isMain ? `<span class="pr-img-badge">${escapeHtml(t('owner.primaryImage'))}</span>` : ''}
                      <button type="button" class="pr-img-del" data-op-rem-img="${idx}" aria-label="${escapeHtml(t('common.delete'))}">×</button>
                    </div>
                    <div class="pr-img-meta">
                      <input type="text" data-op-img-color="${idx}" value="${escapeHtml(im.colorName)}" placeholder="${escapeHtml(t('owner.colorPlaceholder'))}">
                      <select data-op-img-variant="${idx}" aria-label="${escapeHtml(t('owner.linkVariant'))}">
                        <option value="">${escapeHtml(t('owner.noVariantLink'))}</option>
                        ${varOptions}
                      </select>
                      <div class="pr-img-tools">
                        <button type="button" class="pr-mini-btn${isMain ? ' is-active' : ''}" data-op-primary-img="${idx}">${escapeHtml(t('owner.setPrimaryImage'))}</button>
                        <button type="button" class="pr-mini-btn" data-op-move-img="${idx}:-1" title="${escapeHtml(t('owner.moveEarlier'))}"${idx === 0 ? ' disabled' : ''}>←</button>
                        <button type="button" class="pr-mini-btn" data-op-move-img="${idx}:1" title="${escapeHtml(t('owner.moveLater'))}"${idx === this.editingImages.length - 1 ? ' disabled' : ''}>→</button>
                        <button type="button" class="pr-mini-btn" data-op-replace-img="${idx}">${escapeHtml(t('owner.replaceImage'))}</button>
                      </div>
                    </div>
                  </div>
                `;
                  })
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

            <div class="pr-modal-foot${isEdit && p.id ? ' pr-modal-foot--split' : ''}">
              ${
                isEdit && p.id
                  ? `<button type="button" class="pr-btn pr-btn--danger-outline pr-btn--icon-txt" data-op-del-prod="${p.id}">${renderTrashIconSvg()}<span>${escapeHtml(t('owner.deleteBtn'))}</span></button>`
                  : ''
              }
              <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.saveProduct'))}</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  private getFilteredSortedInventoryRows(sourceProducts?: OwnerProduct[]): Array<{ product: OwnerProduct; variant: OwnerVariant }> {
    const lang = getLang();
    const list = sourceProducts || this.products;
    const q = normalizePortalSearchText(this.inventorySearch);
    const rows: Array<{ product: OwnerProduct; variant: OwnerVariant }> = [];

    for (const p of list) {
      if (p.isArchived) continue;
      if (this.inventoryCategoryFilter !== 'all' && p.categorySlug !== this.inventoryCategoryFilter) continue;
      if (
        this.inventoryBrandFilter !== 'all' &&
        (p.brandLabel || '').trim().toLowerCase() !== this.inventoryBrandFilter.toLowerCase()
      ) {
        continue;
      }

      const prodMatch = q ? this.matchesProductQuery(p, q) : true;
      for (const v of p.variants) {
        const minLvl = Math.max(1, v.minStockLevel || p.minStockLevel || 3);
        if (this.inventoryFilter === 'in_stock' && (v.stockQty <= 0 || !v.isAvailable)) continue;
        if (this.inventoryFilter === 'out' && v.stockQty > 0 && v.isAvailable) continue;
        if (this.inventoryFilter === 'low' && (v.stockQty === 0 || v.stockQty > minLvl)) continue;
        if (this.inventoryFilter === 'incoming' && !(v.incomingQty && v.incomingQty > 0)) continue;
        if (this.inventoryFilter === 'damaged' && !(v.damagedQty && v.damagedQty > 0)) continue;
        if (this.inventoryFilter === 'inspect' && !(v.returnedInspectQty && v.returnedInspectQty > 0)) continue;

        if (q && !prodMatch) {
          const varHay = [
            v.variantSku || '',
            v.barcode || '',
            v.sizeLabel,
            v.colorName,
            getLocalizedColorName(v.colorName, lang)
          ]
            .map(normalizePortalSearchText)
            .join(' ');
          if (!varHay.includes(q)) continue;
        }
        rows.push({ product: p, variant: v });
      }
    }

    const getName = (p: OwnerProduct) => getLocalizedProduct({ ...p, id: p.slug }, lang).name;
    const getCreatedTs = (p: OwnerProduct) => (p.createdAt ? new Date(p.createdAt).getTime() : p.id);
    const getPrice = (r: { product: OwnerProduct; variant: OwnerVariant }) => r.variant.sellingPrice ?? r.product.sellingPrice;

    return rows.sort((a, b) => {
      if (this.inventorySort === 'oldest') return getCreatedTs(a.product) - getCreatedTs(b.product) || a.product.id - b.product.id;
      if (this.inventorySort === 'name_asc') return getName(a.product).localeCompare(getName(b.product));
      if (this.inventorySort === 'price_desc') return getPrice(b) - getPrice(a) || b.product.id - a.product.id;
      if (this.inventorySort === 'price_asc') return getPrice(a) - getPrice(b) || a.product.id - b.product.id;
      if (this.inventorySort === 'stock_desc') return b.variant.stockQty - a.variant.stockQty;
      if (this.inventorySort === 'stock_asc') return a.variant.stockQty - b.variant.stockQty;
      return getCreatedTs(b.product) - getCreatedTs(a.product) || b.product.id - a.product.id;
    });
  }

  private renderInventoryRowsMarkup(rows: Array<{ product: OwnerProduct; variant: OwnerVariant }>): string {
    const lang = getLang();
    const cur = this.shop?.currency || 'IQD';
    if (rows.length === 0) {
      return `
        <div class="pr-empty-box">
          <p>${escapeHtml(t('owner.noVariantsMatch'))}</p>
          <button type="button" class="pr-btn pr-btn--sec" id="op-inv-reset-filters">${escapeHtml(t('owner.resetFilters'))}</button>
        </div>
      `;
    }
    return rows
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
      .join('');
  }

  private updateInventoryResultsInPlace(sourceProducts?: OwnerProduct[]) {
    const listEl = document.getElementById('op-inv-list');
    const titleEl = document.getElementById('op-inv-title');
    const clearEl = document.getElementById('op-inv-search-clear');
    if (clearEl) {
      clearEl.toggleAttribute('hidden', this.inventorySearch.length === 0);
    }
    const rows = this.getFilteredSortedInventoryRows(sourceProducts);
    if (titleEl) {
      titleEl.textContent = t('owner.inventoryTitle', { count: rows.length });
    }
    if (listEl) {
      listEl.innerHTML = this.renderInventoryRowsMarkup(rows);
    }
  }

  private renderInventory(): string {
    const lang = getLang();
    const rows = this.getFilteredSortedInventoryRows();
    const brands = this.getProductBrands();

    const filterBtns: Array<{ id: OwnerPortal['inventoryFilter']; label: string }> = [
      { id: 'all', label: t('owner.filterAll') },
      { id: 'in_stock', label: t('owner.stockInStock') },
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
            <h2 id="op-inv-title">${escapeHtml(t('owner.inventoryTitle', { count: rows.length }))}</h2>
            <p>${escapeHtml(t('owner.inventorySub'))}</p>
          </div>
          <button type="button" class="pr-btn pr-btn--pri" id="op-open-move-modal">${escapeHtml(t('owner.invRecordMovement'))}</button>
        </div>

        <div class="pr-search-panel">
          <div class="pr-search-wrap">
            <input id="op-inv-search" class="pr-input" type="search" value="${escapeHtml(this.inventorySearch)}" placeholder="${escapeHtml(t('owner.searchProductsPlaceholder'))}" autocomplete="off">
            <button type="button" class="pr-search-clear" id="op-inv-search-clear" aria-label="${escapeHtml(t('owner.clearSearch'))}"${this.inventorySearch ? '' : ' hidden'}>×</button>
          </div>

          <div class="pr-filter-controls">
            <select id="op-inv-cat" class="pr-select" aria-label="${escapeHtml(t('owner.thCategory'))}">
              <option value="all"${this.inventoryCategoryFilter === 'all' ? ' selected' : ''}>${escapeHtml(t('owner.allCategories'))}</option>
              ${this.categories
                .map(
                  (c) =>
                    `<option value="${escapeHtml(c.slug)}"${this.inventoryCategoryFilter === c.slug ? ' selected' : ''}>${escapeHtml(getLocalizedCategoryLabel(c.slug, c.label, lang))}</option>`
                )
                .join('')}
            </select>

            <select id="op-inv-brand" class="pr-select" aria-label="${escapeHtml(t('owner.fieldBrand'))}">
              <option value="all"${this.inventoryBrandFilter === 'all' ? ' selected' : ''}>${escapeHtml(t('owner.allBrands'))}</option>
              ${brands
                .map(
                  (b) =>
                    `<option value="${escapeHtml(b)}"${this.inventoryBrandFilter.toLowerCase() === b.toLowerCase() ? ' selected' : ''}>${escapeHtml(b)}</option>`
                )
                .join('')}
            </select>

            <select id="op-inv-sort" class="pr-select" aria-label="${escapeHtml(t('owner.sortLabel'))}">
              <option value="newest"${this.inventorySort === 'newest' ? ' selected' : ''}>${escapeHtml(t('owner.sortNewest'))}</option>
              <option value="oldest"${this.inventorySort === 'oldest' ? ' selected' : ''}>${escapeHtml(t('owner.sortOldest'))}</option>
              <option value="name_asc"${this.inventorySort === 'name_asc' ? ' selected' : ''}>${escapeHtml(t('owner.sortName'))}</option>
              <option value="price_desc"${this.inventorySort === 'price_desc' ? ' selected' : ''}>${escapeHtml(t('owner.sortPriceHigh'))}</option>
              <option value="price_asc"${this.inventorySort === 'price_asc' ? ' selected' : ''}>${escapeHtml(t('owner.sortPriceLow'))}</option>
              <option value="stock_desc"${this.inventorySort === 'stock_desc' ? ' selected' : ''}>${escapeHtml(t('owner.sortStockHigh'))}</option>
              <option value="stock_asc"${this.inventorySort === 'stock_asc' ? ' selected' : ''}>${escapeHtml(t('owner.sortStockLow'))}</option>
            </select>
          </div>
        </div>

        <div class="pr-filter-row">
          ${filterBtns
            .map(
              (f) =>
                `<button type="button" class="pr-tab-sm${this.inventoryFilter === f.id ? ' is-on' : ''}" data-op-inv-filter="${f.id}">${escapeHtml(f.label)}</button>`
            )
            .join('')}
        </div>

        <div class="pr-inv-list" id="op-inv-list">
          ${this.renderInventoryRowsMarkup(rows)}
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

  private renderMobileUploadBar(prefix: string, multiple = true): string {
    return `
      <div class="pr-upload-actions">
        <button type="button" class="pr-btn pr-btn--sec" data-op-pick-upload="${prefix}-library">${escapeHtml(t('owner.uploadPhotoLibrary'))}</button>
        <button type="button" class="pr-btn pr-btn--sec" data-op-pick-upload="${prefix}-files">${escapeHtml(t('owner.uploadBrowseFiles'))}</button>
        <button type="button" class="pr-btn pr-btn--sec" data-op-pick-upload="${prefix}-camera">${escapeHtml(t('owner.uploadTakePhoto'))}</button>
        <input id="${prefix}-library" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*"${multiple ? ' multiple' : ''} hidden>
        <input id="${prefix}-files" type="file" accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif"${multiple ? ' multiple' : ''} hidden>
        <input id="${prefix}-camera" type="file" accept="image/*" capture="environment" hidden>
      </div>
    `;
  }

  private renderCameraReviewModal(): string {
    if (!this.pendingCameraReview) return '';
    return `
      <div class="pr-modal-backdrop" id="op-camera-review-modal">
        <div class="pr-modal pr-modal--sm">
          <div class="pr-modal-head">
            <h3>${escapeHtml(t('owner.cameraReviewTitle'))}</h3>
            <button type="button" class="pr-btn pr-btn--ghost" id="op-cam-cancel">×</button>
          </div>
          <div class="pr-form">
            <div class="pr-camera-preview-box">
              <img src="${escapeHtml(this.pendingCameraReview.previewUrl)}" alt="">
            </div>
            <div class="pr-modal-foot">
              <button type="button" class="pr-btn pr-btn--sec" id="op-cam-retake">${escapeHtml(t('owner.cameraRetake'))}</button>
              <button type="button" class="pr-btn pr-btn--pri" id="op-cam-accept">${escapeHtml(t('owner.cameraUsePhoto'))}</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private renderRunway(): string {
    const lang = getLang();
    const activeProds = this.products.filter((p) => !p.isArchived);
    if (!this.runwayDraft.productId && activeProds[0]) {
      this.runwayDraft.productId = String(activeProds[0].id);
      this.runwayDraft.secondaryUrl = activeProds[0].primaryImageUrl;
      this.runwayDraft.colorName = activeProds[0].variants[0]?.colorName || '';
    }
    if (!this.runwayDraft.runwayModelId && this.runwayModels[0]) {
      this.runwayDraft.runwayModelId = String(this.runwayModels[0].id);
    }

    const selectedProd = activeProds.find((p) => String(p.id) === this.runwayDraft.productId) || activeProds[0];
    const localizedProductOptions = activeProds
      .map((p) => {
        const loc = getLocalizedProduct({ ...p, id: p.slug }, lang);
        return `<option value="${p.id}"${String(p.id) === String(selectedProd?.id || '') ? ' selected' : ''}>${escapeHtml(loc.name)}</option>`;
      })
      .join('');

    const prodMap = new Map(this.products.map((p) => [p.id, p]));
    const modelMap = new Map(this.runwayModels.map((m) => [m.id, m]));
    const isTryOnMode = this.runwayDraft.assetType === 'on_model_photo';
    const selectedSourceImg = this.runwayDraft.secondaryUrl || selectedProd?.primaryImageUrl || '';
    const sourceGallery = selectedProd?.images?.length
      ? selectedProd.images
      : selectedProd
      ? [{ url: selectedProd.primaryImageUrl, colorName: '' }]
      : [];

    const modeLabel = (mode: string) => {
      if (mode === 'ai_preview') return t('owner.typeAiPreview');
      if (mode === 'garment_flat') return t('owner.typeGarmentFlat');
      return t('owner.typeOnModel');
    };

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
              <input name="name" required value="${escapeHtml(this.modelDraft.name)}" placeholder="e.g. Evening Knitwear Edit">
            </label>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.modelSubtitle'))}</span>
              <input name="subtitle" value="${escapeHtml(this.modelDraft.subtitle)}" placeholder="e.g. Model 07 · Studio">
            </label>
            <label class="pr-field">
              <span>${escapeHtml(t('owner.modelDesc'))}</span>
              <textarea name="description" rows="2" placeholder="${escapeHtml(t('owner.modelDescPlaceholder'))}">${escapeHtml(this.modelDraft.description)}</textarea>
            </label>
            <div class="pr-field">
              <span>${escapeHtml(t('owner.modelImg'))}</span>
              <input id="op-model-image-url" name="imageUrl" required value="${escapeHtml(this.modelDraft.imageUrl)}" placeholder="/uploads/... or https://..." dir="ltr">
              ${this.renderMobileUploadBar('op-model-upload', false)}
              ${
                this.modelDraft.imageUrl
                  ? `<div class="op-model-draft-strip">
                      <img class="op-model-draft-thumb" src="${escapeHtml(this.modelDraft.imageUrl)}" alt="${escapeHtml(this.modelDraft.name || 'Model')}">
                      <div class="op-model-draft-actions">
                        <span class="op-model-mode-tag${this.modelDraft.activeImageMode === 'cutout' ? ' is-cutout' : ''}">${escapeHtml(
                          this.modelDraft.activeImageMode === 'cutout' ? t('owner.bgBadgeCutout') : t('owner.bgBadgeOriginal')
                        )}</span>
                        ${
                          this.modelDraft.cutoutImageUrl && this.modelDraft.activeImageMode !== 'cutout'
                            ? `<button type="button" class="pr-btn pr-btn--sec pr-btn--sm" id="op-model-draft-use-cutout">${escapeHtml(t('owner.bgSwitchToCutout'))}</button>`
                            : ''
                        }
                        ${
                          this.modelDraft.originalImageUrl && this.modelDraft.cutoutImageUrl && this.modelDraft.activeImageMode === 'cutout'
                            ? `<button type="button" class="pr-btn pr-btn--sec pr-btn--sm" id="op-model-draft-use-orig">${escapeHtml(t('owner.bgSwitchToOriginal'))}</button>`
                            : ''
                        }
                        <button type="button" class="pr-btn pr-btn--sec pr-btn--sm" id="op-model-reprocess-bg">${escapeHtml(t('owner.bgRunNowBtn'))}</button>
                      </div>
                    </div>`
                  : ''
              }
            </div>
            <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('owner.saveModel'))}</button>
          </form>

          <form id="op-render-asset-form" class="pr-panel-box pr-form">
            <h3>${escapeHtml(t('owner.renderAssetsTitle', { count: this.renderAssets.filter((a) => a.assetType !== '3d_glb').length }))}</h3>
            <p class="pr-sub">${escapeHtml(t('owner.renderAssetsSub'))}</p>
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.assetProduct'))}</span>
                <select id="op-ra-product" name="productId" required>
                  ${localizedProductOptions}
                </select>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.assetVariant'))}</span>
                <select id="op-ra-variant" name="variantId">
                  <option value="">${escapeHtml(t('owner.noVariantLink'))}</option>
                  ${(selectedProd?.variants || [])
                    .map(
                      (v) =>
                        `<option value="${v.id ?? ''}"${String(v.id ?? '') === this.runwayDraft.variantId ? ' selected' : ''}>${escapeHtml(v.sizeLabel)} · ${escapeHtml(v.colorName)}</option>`
                    )
                    .join('')}
                </select>
              </label>
            </div>
            <div class="pr-grid-2">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.assetModel'))}</span>
                <select id="op-ra-model" name="runwayModelId">
                  ${this.runwayModels
                    .map(
                      (m) =>
                        `<option value="${m.id}"${String(m.id) === this.runwayDraft.runwayModelId ? ' selected' : ''}>${escapeHtml(m.code)} · ${escapeHtml(m.name)}</option>`
                    )
                    .join('')}
                </select>
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.assetType'))}</span>
                <select id="op-ra-type" name="assetType">
                  <option value="on_model_photo"${this.runwayDraft.assetType === 'on_model_photo' ? ' selected' : ''}>${escapeHtml(t('owner.typeOnModel'))}</option>
                  <option value="ai_preview"${this.runwayDraft.assetType === 'ai_preview' ? ' selected' : ''}>${escapeHtml(t('owner.typeAiPreview'))}</option>
                  <option value="garment_flat"${this.runwayDraft.assetType === 'garment_flat' ? ' selected' : ''}>${escapeHtml(t('owner.typeGarmentFlat'))}</option>
                </select>
              </label>
            </div>

            <div class="pr-subbox">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.assetGarmentSource'))}</span>
                <select id="op-ra-source-pick">
                  ${sourceGallery
                    .map(
                      (im, idx) =>
                        `<option value="${escapeHtml(im.url)}"${im.url === selectedSourceImg ? ' selected' : ''}>#${idx + 1}${im.colorName ? ` · ${escapeHtml(im.colorName)}` : ''}</option>`
                    )
                    .join('')}
                </select>
              </label>
              <input id="op-ra-secondary-url" name="secondaryUrl" value="${escapeHtml(selectedSourceImg)}" placeholder="/uploads/... or https://..." dir="ltr">
              ${this.renderMobileUploadBar('op-garment-upload', false)}
            </div>

            ${
              isTryOnMode
                ? `<div class="pr-tryon-preview-box">
                    <button type="button" class="pr-btn pr-btn--pri" id="op-generate-tryon"${this.tryOnGenerating || !selectedProd || !this.runwayModels.length ? ' disabled' : ''}>
                      ${escapeHtml(this.tryOnGenerating ? t('owner.generatingTryOn') : t('owner.generateTryOn'))}
                    </button>
                    ${this.tryOnError ? `<p class="pr-error" role="alert">${escapeHtml(this.tryOnError)}</p>` : ''}
                    ${
                      this.tryOnLastPreview
                        ? `<div class="pr-tryon-compare">
                            <div class="pr-tryon-thumb">
                              <img src="${escapeHtml(this.tryOnLastPreview.garmentImageUrl)}" alt="">
                              <span>${escapeHtml(t('owner.typeGarmentFlat'))}</span>
                            </div>
                            <div class="pr-tryon-thumb">
                              <img src="${escapeHtml(this.tryOnLastPreview.modelImageUrl)}" alt="">
                              <span>${escapeHtml(t('owner.assetModel'))}</span>
                            </div>
                            <div class="pr-tryon-thumb">
                              <img src="${escapeHtml(this.tryOnLastPreview.previewUrl)}" alt="">
                              <span>${escapeHtml(t('owner.typeOnModel'))}</span>
                            </div>
                          </div>`
                        : ''
                    }
                  </div>`
                : ''
            }

            <div class="pr-grid-2">
              <label class="pr-field">
                <span>${escapeHtml(t('owner.assetColor'))}</span>
                <input id="op-ra-color" name="colorName" value="${escapeHtml(this.runwayDraft.colorName)}" placeholder="e.g. Warm Taupe">
              </label>
              <label class="pr-field">
                <span>${escapeHtml(t('owner.assetCaption'))}</span>
                <input name="caption" value="${escapeHtml(this.runwayDraft.caption)}" placeholder="...">
              </label>
            </div>
            <div class="pr-field">
              <span>${escapeHtml(t('owner.assetUrl'))}</span>
              <input id="op-ra-asset-url" name="assetUrl" value="${escapeHtml(this.runwayDraft.assetUrl || (this.runwayDraft.assetType === 'garment_flat' ? selectedSourceImg : ''))}" placeholder="/uploads/... or https://..." dir="ltr">
              ${this.renderMobileUploadBar('op-asset-upload', false)}
            </div>
            ${
              this.uploadProgress && this.uploadProgress.target !== 'product'
                ? `<div class="pr-upload-progress">
                    <span>${escapeHtml(t('owner.uploadingProgress', { current: this.uploadProgress.current, total: this.uploadProgress.total }))}</span>
                    <div class="pr-upload-progress-bar"><div class="pr-upload-progress-fill" style="width:65%"></div></div>
                  </div>`
                : ''
            }
            <button type="submit" class="pr-btn pr-btn--sec">${escapeHtml(t('owner.saveAsset'))}</button>
          </form>
        </div>

        <div class="pr-panel-box">
          <h3>${escapeHtml(t('owner.savedAssetsList'))} (<span class="ltr-num">${this.renderAssets.filter((a) => a.assetType !== '3d_glb').length}</span>)</h3>
          ${
            this.renderAssets.filter((a) => a.assetType !== '3d_glb').length === 0
              ? `<p class="pr-muted">${escapeHtml(t('owner.noAssetsYet'))}</p>`
              : `<div class="pr-assets-grid">
                  ${this.renderAssets
                    .filter((a) => a.assetType !== '3d_glb')
                    .map((a) => {
                      const prod = prodMap.get(a.productId);
                      const model = a.runwayModelId ? modelMap.get(a.runwayModelId) : null;
                      const prodTitle = prod ? getLocalizedProduct({ ...prod, id: prod.slug }, lang).name : `#${a.productId}`;
                      return `
                        <div class="pr-asset-card">
                          <div class="pr-asset-card-img">
                            <img src="${escapeHtml(a.assetUrl)}" alt="${escapeHtml(prodTitle)}">
                          </div>
                          <span class="pr-asset-mode">${escapeHtml(modeLabel(a.assetType))}</span>
                          <strong>${escapeHtml(prodTitle)}</strong>
                          <p class="pr-sub">
                            ${model ? `${escapeHtml(model.code)} · ${escapeHtml(model.name)}` : '—'}
                            ${a.colorName ? ` · ${escapeHtml(getLocalizedColorName(a.colorName, lang))}` : ''}
                          </p>
                          <button type="button" class="pr-btn pr-btn--ghost" data-op-del-asset="${a.id}">${escapeHtml(t('common.delete'))}</button>
                        </div>
                      `;
                    })
                    .join('')}
                </div>`
          }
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
                      const pinDraft = this.pinDraftByModel[m.id] || { productId: '', posX: '50', posY: '45' };
                      const modelProdOptions = activeProds
                        .map((pr) => {
                          const locPr = getLocalizedProduct({ ...pr, id: pr.slug }, lang);
                          return `<option value="${pr.id}"${String(pr.id) === pinDraft.productId ? ' selected' : ''}>${escapeHtml(locPr.name)}</option>`;
                        })
                        .join('');
                      return `
                <div class="pr-model-card">
                  <img src="${escapeHtml(m.image640Url)}" alt="${escapeHtml(m.name)}">
                  <div class="pr-model-info">
                    <div class="pr-model-head">
                      <div>
                        <strong><span class="ltr-num">${escapeHtml(m.code)}</span> · ${escapeHtml(m.name)}</strong>
                        <p class="pr-sub">${escapeHtml(t('owner.pinsCount', { count: pins.length }))}</p>
                      </div>
                      <button type="button" class="pr-btn pr-btn--danger-outline pr-btn--icon-txt pr-btn--sm" data-op-del-model="${m.id}" aria-label="${escapeHtml(t('owner.deleteBtn'))}: ${escapeHtml(m.name)}">${renderTrashIconSvg()}<span>${escapeHtml(t('owner.deleteBtn'))}</span></button>
                    </div>
                    <div class="op-model-mode-bar">
                      <span class="op-model-mode-tag${m.activeImageMode === 'cutout' ? ' is-cutout' : ''}">${escapeHtml(
                        m.activeImageMode === 'cutout' ? t('owner.bgBadgeCutout') : t('owner.bgBadgeOriginal')
                      )}</span>
                      ${
                        m.activeImageMode === 'cutout' && m.originalImageUrl
                          ? `<button type="button" class="pr-btn pr-btn--sec pr-btn--sm" data-op-toggle-model-img="${m.id}" data-mode="original"${this.togglingModelImageId === m.id ? ' disabled' : ''}>${escapeHtml(t('owner.bgSwitchToOriginal'))}</button>`
                          : m.cutoutImageUrl
                          ? `<button type="button" class="pr-btn pr-btn--sec pr-btn--sm" data-op-toggle-model-img="${m.id}" data-mode="cutout"${this.togglingModelImageId === m.id ? ' disabled' : ''}>${escapeHtml(t('owner.bgSwitchToCutout'))}</button>`
                          : `<button type="button" class="pr-btn pr-btn--sec pr-btn--sm" data-op-run-model-bg="${m.id}">${escapeHtml(t('owner.bgRunNowBtn'))}</button>`
                      }
                    </div>
                    ${
                      pins.length > 0
                        ? `<div class="pr-pin-summary-list">${pins
                            .map((pin) => {
                              const pr = prodMap.get(pin.productId);
                              const prTitle = pr ? getLocalizedProduct({ ...pr, id: pr.slug }, lang).name : `#${pin.productId}`;
                              return `<span class="pr-pin-tag"><b class="ltr-num">#${pin.pinNumber}</b> ${escapeHtml(prTitle)} <small class="ltr-num">(${pin.posX}%, ${pin.posY}%)</small></span>`;
                            })
                            .join('')}</div>`
                        : ''
                    }
                    <div class="pr-pin-adder">
                      <select data-op-pin-product="${m.id}" class="pr-select">
                        <option value="">${escapeHtml(t('owner.addPinProduct'))}...</option>
                        ${modelProdOptions}
                      </select>
                      <input type="number" min="5" max="95" value="${escapeHtml(pinDraft.posX)}" data-op-pin-x="${m.id}" title="X %" dir="ltr">
                      <input type="number" min="5" max="95" value="${escapeHtml(pinDraft.posY)}" data-op-pin-y="${m.id}" title="Y %" dir="ltr">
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
        ${this.renderDeleteProductModal()}
        ${this.renderDeleteModelModal()}
        ${this.renderPublishPreviewModal()}
        ${this.renderBgRemovalModal()}
        ${this.renderStockMoveModal()}
        ${this.renderSupplierModal()}
        ${this.renderPoModals()}
        ${this.renderOrderModals()}
        ${this.renderExpenseModal()}
        ${this.renderAccountingModals()}
        ${this.renderReturnModal()}
        ${this.renderCameraReviewModal()}
      </div>
    `;

    if (this.pendingPublishPreview && (this.pendingPublishPreview.kind === 'model' || this.pendingPublishPreview.kind === 'pins')) {
      this.syncPublishPreviewFigure();
    }
  }

  private syncPublishPreviewFigure() {
    const modal = document.getElementById('op-publish-preview-modal');
    if (!modal) return;
    const fig = modal.querySelector('.op-rw-preview .rw__figure') as HTMLElement | null;
    const imgEl = fig?.querySelector('img') as HTMLImageElement | null;
    const src = imgEl?.getAttribute('src') || '';
    if (!fig || !src) return;

    const probe = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      probe.crossOrigin = 'anonymous';
    }
    probe.onload = () => {
      if (!fig.isConnected) return;
      try {
        const natW = probe.naturalWidth;
        const natH = probe.naturalHeight;
        if (natW > 0 && natH > 0) {
          const arVal = Math.max(0.28, Math.min(1.05, natW / natH)).toFixed(4);
          fig.style.setProperty('--rw-ar', arVal);
        }

        const w = 64;
        const h = Math.max(1, Math.round((w * natH) / Math.max(1, natW)));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(probe, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;

        const cornerAlphas = [
          data[3],
          data[(w - 1) * 4 + 3],
          data[((h - 1) * w) * 4 + 3],
          data[((h - 1) * w + (w - 1)) * 4 + 3]
        ];
        const hasTransparentBackdrop = cornerAlphas.some((a) => a <= 200);
        if (!hasTransparentBackdrop) {
          fig.style.setProperty('--rw-foot', '0');
          fig.style.setProperty('--rw-hscale', '1');
          return;
        }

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

        const foot = Math.max(0, Math.min(0.45, (h - 1 - lastRow) / h));
        const visFrac = Math.max(0.2, (lastRow - firstRow + 1) / h);
        const hscale = visFrac >= 0.94 && visFrac <= 0.985 ? 1 : Math.max(0.95, Math.min(1.65, 0.962 / visFrac));
        fig.style.setProperty('--rw-foot', foot.toFixed(4));
        fig.style.setProperty('--rw-hscale', hscale.toFixed(4));
      } catch {
        // leave default CSS vars on tainted canvas
      }
    };
    probe.src = src;
  }

  private renderDeleteProductModal(): string {
    if (!this.deletingProduct) return '';
    const p = this.deletingProduct;
    const lang = getLang();
    const loc = getLocalizedProduct({ ...p, id: p.slug }, lang);
    const catName = getLocalizedCategoryLabel(p.categorySlug, p.categorySlug, lang);
    const hasHistory = Boolean(p.hasHistory);

    return `
      <div class="pr-modal-backdrop" id="op-delete-product-modal">
        <div class="pr-modal pr-modal--sm" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('owner.deleteDialogTitle'))}">
          <div class="pr-modal-head">
            <h3>${escapeHtml(t('owner.deleteDialogTitle'))}</h3>
            <button type="button" class="pr-icon-close" id="op-del-cancel" aria-label="${escapeHtml(t('common.close'))}"${this.deletingProductBusy ? ' disabled' : ''}>×</button>
          </div>
          <div class="pr-form">
            <div class="pr-del-preview">
              <img src="${escapeHtml(p.primaryImageUrl)}" alt="${escapeHtml(loc.name)}">
              <div class="pr-del-preview-info">
                <strong>${escapeHtml(loc.name)}</strong>
                <span><span class="ltr-num">${escapeHtml(p.sku)}</span> · ${escapeHtml(catName)}${p.brandLabel ? ` · ${escapeHtml(p.brandLabel)}` : ''}</span>
              </div>
            </div>
            <p class="pr-del-note${hasHistory ? ' pr-del-note--safe' : ''}">
              ${escapeHtml(hasHistory ? t('owner.deleteArchiveWarning') : t('owner.deleteConfirmWarning'))}
            </p>
            ${this.deleteConfirmError ? `<p class="pr-error" role="alert">${escapeHtml(this.deleteConfirmError)}</p>` : ''}
            <div class="pr-modal-foot pr-modal-foot--end">
              <button type="button" class="pr-btn pr-btn--sec" id="op-del-cancel"${this.deletingProductBusy ? ' disabled' : ''}>${escapeHtml(t('common.cancel'))}</button>
              <button type="button" class="pr-btn pr-btn--danger" id="op-del-confirm"${this.deletingProductBusy ? ' disabled' : ''}>
                ${escapeHtml(
                  this.deletingProductBusy
                    ? t('owner.deletingProduct')
                    : hasHistory
                    ? t('owner.confirmArchiveBtn')
                    : t('owner.deleteProductConfirmBtn')
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private renderDeleteModelModal(): string {
    if (!this.deletingRunwayModel) return '';
    const m = this.deletingRunwayModel;
    const pinCount = this.runwayPins.filter((p) => p.runwayModelId === m.id).length;
    const assetCount = this.renderAssets.filter((a) => a.runwayModelId === m.id && a.assetType !== '3d_glb').length;

    return `
      <div class="pr-modal-backdrop" id="op-delete-model-modal">
        <div class="pr-modal pr-modal--sm" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('owner.deleteModelTitle'))}">
          <div class="pr-modal-head">
            <h3>${escapeHtml(t('owner.deleteModelTitle'))}</h3>
            <button type="button" class="pr-icon-close" id="op-del-model-cancel" aria-label="${escapeHtml(t('common.close'))}"${this.deletingModelBusy ? ' disabled' : ''}>×</button>
          </div>
          <div class="pr-form">
            <div class="pr-del-preview">
              <img src="${escapeHtml(m.image640Url)}" alt="${escapeHtml(m.name)}">
              <div class="pr-del-preview-info">
                <strong><span class="ltr-num">${escapeHtml(m.code)}</span> · ${escapeHtml(m.name)}</strong>
                <span>${escapeHtml(m.subtitle || '')}</span>
                <span class="pr-muted">${escapeHtml(t('owner.pinsCount', { count: pinCount }))}${assetCount > 0 ? ` · ${assetCount} assets` : ''}</span>
              </div>
            </div>
            <p class="pr-del-note">${escapeHtml(t('owner.deleteModelWarning'))}</p>
            ${this.deleteModelError ? `<p class="pr-error" role="alert">${escapeHtml(this.deleteModelError)}</p>` : ''}
            <div class="pr-modal-foot pr-modal-foot--end">
              <button type="button" class="pr-btn pr-btn--sec" id="op-del-model-cancel"${this.deletingModelBusy ? ' disabled' : ''}>${escapeHtml(t('common.cancel'))}</button>
              <button type="button" class="pr-btn pr-btn--danger" id="op-del-model-confirm"${this.deletingModelBusy ? ' disabled' : ''}>
                ${escapeHtml(this.deletingModelBusy ? t('owner.deletingProduct') : t('owner.deleteModelConfirmBtn'))}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private renderPublishPreviewModal(): string {
    const job = this.pendingPublishPreview;
    if (!job) return '';

    const lang = getLang();
    const cur = this.shop?.currency || 'IQD';
    const locStore = getLocalizedStoreInfo(
      this.shop || { slug: this.owner?.shopSlug || 'haisen', name: this.owner?.shopName || 'HAISEN' }
    );

    let noticeMsg = '';
    let canConfirm = true;
    let bodyMarkup = '';

    if (job.kind === 'model') {
      noticeMsg = t('owner.previewModelNotice');
      const totalLooks = this.runwayModels.length + 1;
      const counterLabel = t('runway.counter', { n: totalLooks, total: totalLooks });
      bodyMarkup = `
        <div class="rw rw--still rw--list has-dividers op-rw-preview" style="--rw-c-stage:#ffffff;--rw-c-panel:#ffffff;--rw-c-text:#151413;--rw-c-muted:#66625c;--rw-c-accent:#0e0e0e;--rw-c-on-accent:#ffffff;--rw-c-line:#dcd8d0;--rw-hf:var(--font-heading--family, inherit);">
          <div class="op-rw-preview-grid">
            <div class="op-rw-preview-left">
              <div class="rw__head op-rw-preview-head">
                <div class="rw__intro">
                  <h4 class="rw__title">${escapeHtml(locStore.heroTitle || t('runway.defaultTitle'))}</h4>
                  ${job.description ? `<p class="rw__sub">${escapeHtml(job.description)}</p>` : locStore.heroSubtitle ? `<p class="rw__sub">${escapeHtml(locStore.heroSubtitle)}</p>` : ''}
                </div>
              </div>
              <div class="op-rw-figure-frame">
                <div class="rw__figure" style="--rw-ar:0.5625">
                  <span class="rw__shadow" aria-hidden="true"></span>
                  <div class="rw__art">
                    <img src="${escapeHtml(job.imageUrl)}" alt="${escapeHtml(job.name)}">
                  </div>
                </div>
              </div>
              <div class="op-rw-tick-preview">
                <span class="rw__tick-bar"></span>
                <span class="rw__tick-label"><span class="ltr-num">${escapeHtml(job.previewCode)}</span>&nbsp;&nbsp;${escapeHtml(job.name)}</span>
              </div>
            </div>
            <div class="rw__right op-rw-preview-right">
              <div class="rw__panel-head">
                <h4 class="rw__panel-title"><span class="ltr-num">${escapeHtml(job.previewCode)}</span> · ${escapeHtml(job.name)}</h4>
                <span class="rw__label">${escapeHtml(counterLabel)}</span>
              </div>
              <div class="op-rw-model-meta">
                <div class="op-rw-meta-row">
                  <span class="op-rw-meta-lbl">${escapeHtml(t('owner.modelSubtitle'))}</span>
                  <strong>${escapeHtml(job.subtitle)}</strong>
                </div>
                ${
                  job.description
                    ? `<div class="op-rw-meta-row"><span class="op-rw-meta-lbl">${escapeHtml(t('owner.modelDesc'))}</span><p>${escapeHtml(job.description)}</p></div>`
                    : ''
                }
                <div class="op-rw-meta-row">
                  <span class="op-rw-meta-lbl">${escapeHtml(t('owner.previewStatusLive'))}</span>
                  <span class="pr-muted">${escapeHtml(t('owner.pinsCount', { count: 0 }))}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (job.kind === 'asset') {
      noticeMsg = t('owner.previewAssetNotice');
      const prod = this.products.find((p) => p.id === job.productId);
      const locProd = prod ? getLocalizedProduct({ ...prod, id: prod.slug }, lang) : null;
      const selModel = job.runwayModelId ? this.runwayModels.find((m) => m.id === job.runwayModelId) : null;
      const selVariant = job.variantId && prod ? prod.variants.find((v) => v.id === job.variantId) : null;
      const modeText =
        job.assetType === 'ai_preview'
          ? t('owner.typeAiPreview')
          : job.assetType === 'garment_flat'
          ? t('owner.typeGarmentFlat')
          : t('owner.typeOnModel');

      const displayPrice = selVariant?.sellingPrice ?? prod?.sellingPrice ?? 0;
      const colorText = job.colorName || selVariant?.colorName || prod?.variants[0]?.colorName || '';
      const colorHex = selVariant?.colorHex || prod?.variants[0]?.colorHex || '#151413';
      const sizeText = selVariant?.sizeLabel || prod?.variants[0]?.sizeLabel || 'M';
      const isFlat = job.assetType === 'garment_flat';
      const isTryOn = job.assetType === 'on_model_photo';
      const hasValidAssetUrl = Boolean(job.assetUrl);
      canConfirm = hasValidAssetUrl;

      let stageVisualHtml = '';
      if (isTryOn && !hasValidAssetUrl) {
        stageVisualHtml = `
          <div class="op-tryon-unavailable">
            <strong>${escapeHtml(t('owner.tryOnUnavailableTitle'))}</strong>
            <p>${escapeHtml(t('owner.tryOnUnavailablePreview'))}</p>
            ${this.tryOnError ? `<p class="pr-error" role="alert">${escapeHtml(this.tryOnError)}</p>` : ''}
            ${
              job.secondaryUrl
                ? `<div class="op-tryon-ref-strip">
                    ${selModel ? `<div class="op-tryon-ref-item"><img src="${escapeHtml(selModel.image640Url)}" alt="${escapeHtml(selModel.name)}"><span>${escapeHtml(selModel.name)}</span></div>` : ''}
                    <div class="op-tryon-ref-item"><img src="${escapeHtml(job.secondaryUrl)}" alt="${escapeHtml(locProd?.name || '')}"><span>${escapeHtml(t('owner.typeGarmentFlat'))}</span></div>
                  </div>`
                : ''
            }
          </div>
        `;
      } else {
        const mainStageImg = job.assetUrl || job.secondaryUrl || prod?.primaryImageUrl || '';
        stageVisualHtml = `
          <div class="cz-photo-viewport">
            <img class="cz-model-photo${isFlat ? ' is-clothing-only' : ''}" src="${escapeHtml(mainStageImg)}" alt="${escapeHtml(locProd?.name || '')}">
          </div>
          ${
            job.assetType === 'ai_preview' && job.secondaryUrl
              ? `<div class="cz-pending-tray">
                  <div class="cz-pending-card">
                    <img src="${escapeHtml(job.secondaryUrl)}" alt="${escapeHtml(locProd?.name || '')}">
                    <div class="cz-pending-copy">
                      <div class="cz-pending-top">
                        <span>${escapeHtml(t('owner.typeAiPreview'))}</span>
                        ${selModel ? `<span>${escapeHtml(selModel.code)} · ${escapeHtml(selModel.name)}</span>` : ''}
                      </div>
                      <strong>${escapeHtml(locProd?.name || '')}</strong>
                      <span class="cz-pending-variant">
                        <span class="cz-inline-dot" style="background-color:${escapeHtml(colorHex)}"></span>
                        ${escapeHtml(getLocalizedColorName(colorText || 'Standard', lang))} · ${escapeHtml(getLocalizedSizeLabel(sizeText, lang))}
                      </span>
                      ${job.caption ? `<p>${escapeHtml(job.caption)}</p>` : ''}
                    </div>
                  </div>
                </div>`
              : `<div class="cz-stage-bottom">
                  <span class="cz-stage-caption">${escapeHtml(job.caption || modeText)}${selModel ? ` · ${escapeHtml(selModel.code)} · ${escapeHtml(selModel.name)}` : ''}</span>
                </div>`
          }
        `;
      }

      bodyMarkup = `
        <div class="op-asset-preview-grid">
          <div class="cz-stage-wrap${isFlat ? ' is-clothing-only' : ''}">
            <div class="op-stage-mode-bar">
              <span>${escapeHtml(modeText)}</span>
              ${selModel ? `<span class="ltr-num">${escapeHtml(selModel.code)} · ${escapeHtml(selModel.name)}</span>` : ''}
            </div>
            ${stageVisualHtml}
          </div>
          <div class="op-pd-preview">
            <span class="pd-sku ltr-num">${escapeHtml(selVariant?.variantSku || prod?.sku || '')}</span>
            <h4 class="pd-title">${escapeHtml(locProd?.name || `#${job.productId}`)}</h4>
            <div class="pd-price ltr-num">${fmtMoney(displayPrice, cur)}</div>
            <div class="op-pd-meta-block">
              <div class="op-pd-meta-line">
                <span>${escapeHtml(t('owner.assetType'))}</span>
                <strong>${escapeHtml(modeText)}</strong>
              </div>
              ${
                selModel
                  ? `<div class="op-pd-meta-line">
                      <span>${escapeHtml(t('owner.assetModel'))}</span>
                      <strong><span class="ltr-num">${escapeHtml(selModel.code)}</span> · ${escapeHtml(selModel.name)}</strong>
                    </div>`
                  : ''
              }
              ${
                colorText
                  ? `<div class="op-pd-meta-line">
                      <span>${escapeHtml(t('owner.assetColor'))}</span>
                      <strong class="op-pd-color-val"><span class="cz-inline-dot" style="background-color:${escapeHtml(colorHex)}"></span>${escapeHtml(getLocalizedColorName(colorText, lang))}</strong>
                    </div>`
                  : ''
              }
              ${
                selVariant
                  ? `<div class="op-pd-meta-line">
                      <span>${escapeHtml(t('owner.assetVariant'))}</span>
                      <strong>${escapeHtml(getLocalizedSizeLabel(selVariant.sizeLabel, lang))} · ${escapeHtml(getLocalizedColorName(selVariant.colorName, lang))}</strong>
                    </div>`
                  : ''
              }
              ${
                job.caption
                  ? `<div class="op-pd-meta-line">
                      <span>${escapeHtml(t('owner.assetCaption'))}</span>
                      <p>${escapeHtml(job.caption)}</p>
                    </div>`
                  : ''
              }
            </div>
            ${
              job.secondaryUrl
                ? `<div class="op-garment-ref-thumb">
                    <img src="${escapeHtml(job.secondaryUrl)}" alt="${escapeHtml(locProd?.name || '')}">
                    <span>${escapeHtml(t('owner.assetGarmentSource'))}</span>
                  </div>`
                : ''
            }
            <div class="op-pd-cta-preview">${escapeHtml(t('pd.addToBag', { price: fmtMoney(displayPrice, cur) }))}</div>
          </div>
        </div>
      `;
    } else {
      noticeMsg = t('owner.previewPinNotice');
      const model = this.runwayModels.find((m) => m.id === job.modelId);
      const prodMap = new Map(this.products.map((pr) => [pr.id, pr]));
      if (!model) {
        canConfirm = false;
      }

      const pinsHtml = job.pins
        .map((pin, idx) => {
          const pinNum = idx + 1;
          const isNew = idx === job.pins.length - 1;
          const item = prodMap.get(pin.productId);
          const locItem = item ? getLocalizedProduct({ ...item, id: item.slug }, lang) : null;
          const tip = locItem && item ? `${locItem.name} · ${fmtMoney(item.sellingPrice, cur)}` : `#${pin.productId}`;
          return `<div class="rw__pin${isNew ? ' is-hot' : ''}" style="left:${pin.posX}%;top:${pin.posY}%" data-tip="${escapeHtml(tip)}" aria-label="${pinNum}: ${escapeHtml(tip)}"><span class="rw__pin-dot">${pinNum}</span></div>`;
        })
        .join('');

      const itemsHtml = job.pins
        .map((pin, idx) => {
          const pinNum = idx + 1;
          const isNew = idx === job.pins.length - 1;
          const item = prodMap.get(pin.productId);
          if (!item) return '';
          const locItem = getLocalizedProduct({ ...item, id: item.slug }, lang);
          const firstVar = item.variants.find((v) => v.stockQty > 0 && v.isAvailable) || item.variants[0];
          const chosenMeta = firstVar
            ? `${getLocalizedSizeLabel(firstVar.sizeLabel, lang)} · ${getLocalizedColorName(firstVar.colorName, lang)}`
            : '';
          return `
            <li class="rw__item${isNew ? ' is-hot' : ''}">
              <div class="rw__media">
                <img src="${escapeHtml(item.primaryImageUrl)}" alt="${escapeHtml(locItem.name)}">
                <span class="rw__num">${pinNum}</span>
              </div>
              <div class="rw__info">
                <span class="rw__type">${escapeHtml(getLocalizedCategoryLabel(item.categorySlug, item.subCategory || item.categorySlug, lang))} · <span class="ltr-num">${escapeHtml(item.sku)}</span></span>
                <span class="rw__name">${escapeHtml(locItem.name)}</span>
                <div class="rw__price-row">
                  <span class="rw__price ltr-num"><span>${fmtMoney(item.sellingPrice, cur)}</span></span>
                  ${chosenMeta ? `<span class="rw__chosen">${escapeHtml(chosenMeta)}</span>` : ''}
                </div>
                <span class="op-pin-coord-chip ltr-num">${escapeHtml(t('owner.addPinPos'))}: ${pin.posX}% / ${pin.posY}%</span>
              </div>
              <span class="rw__add-dot" aria-hidden="true">+</span>
            </li>
          `;
        })
        .join('');

      bodyMarkup = `
        <div class="rw rw--still rw--list has-dividers op-rw-preview" style="--rw-c-stage:#ffffff;--rw-c-panel:#ffffff;--rw-c-text:#151413;--rw-c-muted:#66625c;--rw-c-accent:#0e0e0e;--rw-c-on-accent:#ffffff;--rw-c-line:#dcd8d0;--rw-thumb:74px;--rw-panel-pad:18px;--rw-hf:var(--font-heading--family, inherit);">
          <div class="op-rw-preview-grid">
            <div class="op-rw-preview-left">
              <div class="op-rw-figure-frame">
                <div class="rw__figure" style="--rw-ar:0.5625">
                  <div class="rw__art">
                    <img src="${escapeHtml(model?.image1080Url || model?.image640Url || '')}" alt="${escapeHtml(model?.name || '')}">
                    <div class="rw__pins op-rw-pins-preview">${pinsHtml}</div>
                  </div>
                </div>
              </div>
            </div>
            <div class="rw__right op-rw-preview-right">
              <div class="rw__panel-head">
                <h4 class="rw__panel-title"><span class="ltr-num">${escapeHtml(model?.code || '')}</span> · ${escapeHtml(model?.name || '')}</h4>
                <span class="rw__label">${escapeHtml(t('common.piecesCount', { count: job.pins.length }))}</span>
              </div>
              <ol class="rw__items op-rw-preview-items">${itemsHtml}</ol>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="pr-modal-backdrop" id="op-publish-preview-modal">
        <div class="pr-modal pr-modal--preview" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('owner.previewPublishTitle'))}">
          <div class="pr-modal-head">
            <h3>${escapeHtml(t('owner.previewPublishTitle'))}</h3>
            <button type="button" class="pr-icon-close" id="op-preview-cancel" aria-label="${escapeHtml(t('common.close'))}"${this.publishingPreviewBusy ? ' disabled' : ''}>×</button>
          </div>
          <p class="pr-preview-notice" role="status">${escapeHtml(noticeMsg)}</p>
          <div class="pr-preview-stage-scroll">
            ${bodyMarkup}
          </div>
          ${this.publishPreviewError ? `<p class="pr-error" role="alert">${escapeHtml(this.publishPreviewError)}</p>` : ''}
          <div class="pr-modal-foot pr-modal-foot--end">
            <button type="button" class="pr-btn pr-btn--sec" id="op-preview-cancel"${this.publishingPreviewBusy ? ' disabled' : ''}>${escapeHtml(t('common.cancel'))}</button>
            <button type="button" class="pr-btn pr-btn--pri" id="op-preview-confirm"${this.publishingPreviewBusy || !canConfirm ? ' disabled' : ''}>
              ${escapeHtml(this.publishingPreviewBusy ? t('owner.publishingBtn') : t('owner.confirmPublishBtn'))}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private renderBgRemovalModal(): string {
    const job = this.bgRemovalJob;
    if (!job) return '';
    const pct = Math.max(2, Math.min(100, Math.round(job.progress * 100)));
    const stageClass =
      job.stageBg === 'white'
        ? 'op-bg-stage--white'
        : job.stageBg === 'dark'
        ? 'op-bg-stage--dark'
        : 'op-bg-stage--checker';

    return `
      <div class="pr-modal-backdrop" id="op-bg-removal-modal">
        <div class="pr-modal pr-modal--preview" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('owner.bgRemovalTitle'))}">
          <div class="pr-modal-head">
            <h3>${escapeHtml(t('owner.bgRemovalTitle'))}</h3>
            <button type="button" class="pr-icon-close" id="op-bg-close" aria-label="${escapeHtml(t('common.close'))}"${job.savingDecision ? ' disabled' : ''}>×</button>
          </div>
          <p class="pr-preview-notice">${escapeHtml(t('owner.bgRemovalSub'))}</p>
          <div class="op-bg-meta-bar">
            <span>${escapeHtml(t('owner.bgDownloadNote'))}</span>
            ${
              job.provider
                ? `<strong class="op-model-mode-tag is-cutout">${escapeHtml(
                    job.provider === 'webgpu' ? t('owner.bgProviderWebgpu') : t('owner.bgProviderWasm')
                  )}${job.width && job.height ? ` · ${job.width}×${job.height}` : ''}</strong>`
                : ''
            }
          </div>

          <div class="op-bg-compare-grid">
            <div class="op-bg-pane">
              <div class="op-bg-pane-head">
                <strong>${escapeHtml(t('owner.bgOriginalLabel'))}</strong>
              </div>
              <div class="op-bg-stage op-bg-stage--orig">
                <img src="${escapeHtml(job.originalUrl)}" alt="${escapeHtml(t('owner.bgOriginalLabel'))}">
              </div>
            </div>

            <div class="op-bg-pane">
              <div class="op-bg-pane-head">
                <strong>${escapeHtml(t('owner.bgCutoutLabel'))}</strong>
                <div class="op-bg-bg-switcher" role="group" aria-label="Background inspection">
                  <button type="button" id="op-bg-stage-checker" class="op-bg-bg-btn${job.stageBg === 'checker' ? ' is-active' : ''}">${escapeHtml(t('owner.bgPreviewBgChecker'))}</button>
                  <button type="button" id="op-bg-stage-white" class="op-bg-bg-btn${job.stageBg === 'white' ? ' is-active' : ''}">${escapeHtml(t('owner.bgPreviewBgWhite'))}</button>
                  <button type="button" id="op-bg-stage-dark" class="op-bg-bg-btn${job.stageBg === 'dark' ? ' is-active' : ''}">${escapeHtml(t('owner.bgPreviewBgDark'))}</button>
                </div>
              </div>
              <div class="op-bg-stage ${stageClass}">
                ${
                  job.status === 'processing'
                    ? `<div class="op-bg-progress-box">
                        <strong id="op-bg-progress-msg">${escapeHtml(job.message || t('owner.bgProcessingMsg'))}</strong>
                        <div class="op-bg-progress-track"><div id="op-bg-progress-fill" class="op-bg-progress-fill" style="width:${pct}%"></div></div>
                        <span class="ltr-num" id="op-bg-progress-pct">${pct}%</span>
                      </div>`
                    : job.status === 'error' || !job.cutoutDataUrl
                    ? `<div class="op-bg-progress-box">
                        <p class="pr-error" role="alert">${escapeHtml(job.errorMessage || t('owner.bgFailedKeepSafe'))}</p>
                        <p class="pr-sub">${escapeHtml(t('owner.bgFailedKeepSafe'))}</p>
                        ${
                          job.diagnosticDetails
                            ? `<details class="op-bg-error-details">
                                <summary>Error details</summary>
                                <pre class="ltr-num">${escapeHtml(job.diagnosticDetails)}</pre>
                              </details>`
                            : ''
                        }
                      </div>`
                    : `<img id="op-bg-cutout-img" src="${escapeHtml(job.cutoutDataUrl)}" alt="${escapeHtml(t('owner.bgCutoutLabel'))}">`
                }
              </div>
            </div>
          </div>

          ${job.errorMessage && job.status === 'ready' ? `<p class="pr-error" role="alert">${escapeHtml(job.errorMessage)}</p>` : ''}

          <div class="pr-modal-foot pr-modal-foot--split">
            <button type="button" class="pr-btn pr-btn--sec" id="op-bg-retry"${job.status === 'processing' || job.savingDecision ? ' disabled' : ''}>${escapeHtml(t('owner.bgRetryBtn'))}</button>
            <div class="op-model-draft-actions">
              <button type="button" class="pr-btn pr-btn--sec" id="op-bg-keep-original"${job.savingDecision ? ' disabled' : ''}>${escapeHtml(t('owner.bgKeepOriginalBtn'))}</button>
              <button type="button" class="pr-btn pr-btn--pri" id="op-bg-use-cutout"${job.status !== 'ready' || !job.cutoutDataUrl || job.savingDecision ? ' disabled' : ''}>${escapeHtml(job.savingDecision ? t('common.saving') : t('owner.bgUseCutoutBtn'))}</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}
