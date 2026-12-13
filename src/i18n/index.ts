import {
  BADGE_TRANSLATIONS,
  CATEGORY_TRANSLATIONS,
  COLOR_TRANSLATIONS,
  FLAGSHIP_STORE_TEXT,
  LOOK_TRANSLATIONS,
  PRODUCT_TRANSLATIONS,
  SUBCATEGORY_TRANSLATIONS
} from './catalogTranslations.ts';

export type Lang = 'en' | 'ar' | 'ku';

const LANG_STORAGE_KEY = 'haisen-lang-v1';

const UI_STRINGS: Record<Lang, Record<string, string>> = {
  en: {
    // Common
    'lang.label': 'Language',
    'common.close': 'Close',
    'common.cancel': 'Cancel',
    'common.save': 'Save',
    'common.saving': 'Saving...',
    'common.delete': 'Delete',
    'common.edit': 'Edit',
    'common.add': 'Add',
    'common.loading': 'Loading...',
    'common.all': 'All',
    'common.search': 'Search',
    'common.backToStorefront': '← Storefront',
    'common.signOut': 'Sign Out',
    'common.menu': 'Menu',
    'common.refresh': 'Refresh',
    'common.oneSize': 'One Size',
    'common.standard': 'Standard',
    'common.inStock': 'In Stock',
    'common.outOfStock': 'Out of Stock',
    'common.soldOut': 'Sold Out',
    'common.available': 'Available',
    'common.left': '{qty} left',
    'common.piece': 'piece',
    'common.pieces': 'pieces',
    'common.itemsCount': '{count} items',
    'common.piecesCount': '{count} pieces',
    'common.variantCount': '{count} variants',
    'common.selected': 'Selected',
    'common.select': 'Select',
    'common.retry': 'Retry',

    // Header & Storefront Navigation
    'nav.runway': 'Runway',
    'nav.catalog': 'Catalog',
    'nav.stores': 'Stores',
    'nav.ownerPortal': 'Owner Portal',
    'nav.replayIntro': 'Replay Intro',
    'nav.replayIntroTitle': 'Replay Cinematic Intro',
    'nav.bag': 'Bag',
    'nav.openBag': 'Open bag',
    'nav.settings': 'Settings',

    // Showroom Settings Dialog
    'settings.title': 'Showroom Settings',
    'settings.languageTitle': 'Language Preferences',
    'settings.languageDesc': 'Select your preferred display language across the showroom.',
    'settings.accessTitle': 'Store & Platform Access',
    'settings.ownerLogin': 'Shop Owner Login',
    'settings.ownerLoginDesc': 'Sign in privately to manage your store catalog, inventory, and orders.',
    'settings.platformLogin': 'Platform Super Admin Login',
    'settings.platformLoginDesc': 'Protected administrator authentication for registered fashion houses.',
    'settings.securityNote': 'All administration dashboards require verified authentication before any store data is shown.',

    // Cinematic Intro
    'intro.aria': 'HAISEN Luxury Menswear Opening Experience',
    'intro.eyebrow': 'Al-Mansour · Baghdad',
    'intro.tagline': 'Men’s Casual & Winter Showroom',
    'intro.skip': 'Skip Intro',

    // Storefront Directory & Banners
    'store.unavailableBanner': 'This shop ({slug}) is currently unavailable or suspended.',
    'store.viewActiveShops': 'View Active Shops',
    'store.directoryEyebrow': 'HAISEN Storefronts',
    'store.directoryTitle': 'Boutiques & Storefronts',
    'store.directoryDesc': 'Select a boutique to browse its curated collection and seasonal runway looks.',
    'store.flagshipBadge': 'Flagship',
    'store.visitStorefront': 'Visit Storefront →',
    'store.ownerPortalBtn': 'Shop Owner Portal →',
    'store.platformAdminBtn': 'Platform Super Admin →',
    'store.noneActive': 'No active stores available right now.',
    'store.unableToLoadStores': 'Unable to load registered stores.',

    // Runway Hero & Carousel
    'runway.prev': 'Previous look',
    'runway.next': 'Next look',
    'runway.counter': 'Look {n} of {total}',
    'runway.openInspector': 'Open full-screen look inspector',
    'runway.customizeLook': 'Customize Look',
    'runway.shopThisLook': 'Shop this look',
    'runway.shopTotal': 'Shop this look ({price})',
    'runway.noPublishedOutfits': 'Seasonal collection coming soon',
    'runway.noPublishedDesc': 'Seasonal looks and curated outfits for this collection are coming soon.',
    'runway.openOwnerPortal': 'Open Shop Owner Portal',
    'runway.selectedLookPieces': 'This look features {count} pieces from HAISEN | هايسن.',
    'runway.tapHotspots': 'Tap any numbered hotspot on the model to inspect garments or add them to your bag.',
    'runway.modelTag': 'Model 0{num}',
    'runway.viewPrefix': 'View',
    'runway.viewLabel': 'View {name}',
    'runway.selected': 'Selected',
    'runway.select': 'Select',
    'runway.quickPickerHint': 'Select another size or color before adding',
    'runway.addAll': 'Add All {count} Pieces — {total}',
    'runway.addedAll': 'Added {count} Pieces to Bag ✓',
    'runway.itemAdded': 'Added!',

    // Catalog Explorer
    'catalog.eyebrow': 'Complete Collection',
    'catalog.title': 'Complete HAISEN Collection',
    'catalog.searchPlaceholder': 'Search jackets, knitwear, jeans, boots, watches…',
    'catalog.searchAria': 'Search HAISEN catalog',
    'catalog.sortAria': 'Sort products',
    'catalog.sortFeatured': 'Sort: Featured',
    'catalog.sortPriceAsc': 'Price: Low to High',
    'catalog.sortPriceDesc': 'Price: High to Low',
    'catalog.sortNameAsc': 'Name: A–Z',
    'catalog.showing': 'Showing {count} of {total} items — Men’s winter & casual wear · Baghdad, Iraq.',
    'catalog.emptyTitle': 'No pieces match “{query}”.',
    'catalog.emptyNoQuery': 'No pieces found in this category.',
    'catalog.resetFilters': 'Reset Filters',
    'catalog.viewSizes': 'View & Select Size',
    'catalog.skuLabel': 'SKU {sku}',
    'catalog.colorCount': '{count} colors',
    'catalog.sizeCount': '{count} sizes',

    // Product Quick-View Modal
    'pd.sku': 'SKU: {sku}',
    'pd.categoryFallback': 'Menswear',
    'pd.selectColor': 'Select Color:',
    'pd.selectSize': 'Select Size:',
    'pd.addToBag': 'Add to Bag — {price}',
    'pd.unavailableVariant': 'Unavailable Variant',
    'pd.addedToBag': 'Added to Styling Bag ✓',

    // Styling Bag & Checkout
    'bag.title': 'Styling Bag',
    'bag.empty': 'Your HAISEN styling bag is empty.',
    'bag.emptyHint': 'Select any item from the catalog or runway looks to begin.',
    'bag.remove': 'Remove',
    'bag.total': 'Total ({count} {unit})',
    'bag.totalUnitSingle': 'item',
    'bag.totalUnitPlural': 'items',
    'bag.shippingTitle': 'Iraq Delivery Details',
    'bag.fullName': 'Full Name *',
    'bag.fullNamePlaceholder': 'e.g. Mustafa Al-Mansouri',
    'bag.phone': 'Phone / WhatsApp *',
    'bag.phonePlaceholder': '077x xxx xxxx',
    'bag.gov': 'Governorate *',
    'bag.govSelect': 'Select governorate...',
    'bag.city': 'District / City *',
    'bag.cityPlaceholder': 'e.g. Al-Mansour, Erbil Center, Duhok...',
    'bag.address': 'Street / Landmark *',
    'bag.addressPlaceholder': 'Nearest landmark, street or building',
    'bag.notes': 'Order Notes (optional)',
    'bag.notesPlaceholder': 'Preferred delivery window or size guidance',
    'bag.deliverySummary': 'Cash on delivery across all 19 Iraqi governorates (Baghdad, Duhok, Erbil, Basra, Mosul & more).',
    'bag.submitOrder': 'Confirm Order',
    'bag.submittingOrder': 'Submitting Order…',
    'bag.whatsappOrder': 'Order via WhatsApp',
    'bag.errEmpty': 'Your styling bag is empty.',
    'bag.errFullName': 'Please enter your full name.',
    'bag.errPhone': 'Please enter a valid Iraqi phone number (at least 9 digits).',
    'bag.errGov': 'Please select your governorate.',
    'bag.errCity': 'Please enter your district or city.',
    'bag.errAddress': 'Please enter your street or nearest landmark.',
    'bag.waHeader': 'New order from {store}:',
    'bag.waTotal': 'Total: {total}',
    'bag.waCustomer': 'Customer: {name}',
    'bag.waPhone': 'Phone: {phone}',
    'bag.waAddress': 'Address: {city}, {gov} — {address}',
    'bag.waNotes': 'Notes: {notes}',

    // Order Confirmation Modal
    'conf.title': 'Order Confirmed',
    'conf.emailSent': 'An invoice summary was dispatched to the store team.',
    'conf.recorded': 'Your order has been recorded with {store}.',
    'conf.orderNo': 'Order #',
    'conf.baghdadTime': 'Baghdad Time',
    'conf.recipient': 'Recipient',
    'conf.phone': 'Phone',
    'conf.destination': 'Destination',
    'conf.itemsOrdered': 'Items Ordered',
    'conf.totalDue': 'Total Due on Delivery',
    'conf.continue': 'Continue Exploring',

    // Customize Look Modal
    'cz.eyebrow': 'Interactive Outfit Studio',
    'cz.title': 'Customize {name}',
    'cz.modelChip': 'Model {code}',
    'cz.closeAria': 'Close customization studio',
    'cz.previewNotice': 'The selected garment appears accurately on the model where available. Swatch changes update all other outfit pieces independently.',
    'cz.frameFull': 'Full Look',
    'cz.frameUpper': 'Upper Body',
    'cz.frameLower': 'Lower & Footwear',
    'cz.reset': 'Reset Outfit',
    'cz.swapModel': 'Swap Model:',
    'cz.tabsAria': 'Garment category',
    'cz.cat.outerwear': 'Jackets & Coats',
    'cz.cat.tops': 'Shirts & Knitwear',
    'cz.cat.pants': 'Trousers & Jeans',
    'cz.cat.shoes': 'Shoes & Boots',
    'cz.cat.accessories': 'Accessories',
    'cz.slot.outerwear': 'Outerwear',
    'cz.slot.top': 'Top / Knitwear',
    'cz.slot.pants': 'Trousers / Jeans',
    'cz.slot.shoes': 'Shoes / Boots',
    'cz.slot.eyewear': 'Sunglasses',
    'cz.slot.bag': 'Bag',
    'cz.slot.belt': 'Belt / Chain',
    'cz.slot.watch': 'Watch',
    'cz.slotEmpty': 'None selected',
    'cz.clearSlot': 'Clear {slot}',
    'cz.noMatches': 'No garments match in this category.',
    'cz.wearingOnModel': 'Wearing on model',
    'cz.modelRenderReady': 'Model render ready',
    'cz.garmentNotFitted': 'Garment photo only — not yet fitted on this model',
    'cz.currentModelLook': 'Original {code} Piece',
    'cz.onModelReady': 'On Model Ready',
    'cz.studioPhotoOnly': 'Studio Garment Photo',
    'cz.swatchTitle': 'Select {color} — {state}',
    'cz.swatchAvailableOnModel': 'available on model',
    'cz.swatchGarmentViewOnly': 'studio photo only',
    'cz.sizeLabel': 'Size:',
    'cz.colorTagPrefix': 'Color: ',
    'cz.sizeTagPrefix': 'Size: ',
    'cz.soldOutTag': 'Sold Out',
    'cz.onModelBadge': 'On-Model Studio Render Ready',
    'cz.garmentOnlyBadge': 'Studio Garment Photo Only',
    'cz.nonWearableHint': 'Visual preview stays clean until a fitted model photo is published for this item — full shopping customization remains active.',
    'cz.noModelRenderHint': 'Model photo not yet published for this colorway — your outfit selection and shopping bag remain updated.',
    'cz.garmentOnlyReasonLabel': 'Pending On-Model Render:',
    'cz.garmentOnlyReasonBody': 'Showing your authentic studio garment flat photo here without overlaying cartoon cutouts on {model}. Your selected {name} ({color}, size {size}) is fully active for sizing and checkout.',
    'cz.currentStage': 'Current Model Look',
    'cz.summaryLine': '{count} {unit} · Total {total}',
    'cz.addOutfitBtn': 'Add Customized Outfit to Bag — {total}',
    'cz.addOutfitDone': 'Added {count} Customized Pieces to Bag ✓',
    'cz.emptyOutfitErr': 'Select at least one garment to add to your bag.',
    'cz.soldOutOutfitErr': 'Selected color/size is out of stock. Choose an available variant.',
    'cz.soldOutModal': 'Sold Out ({color})',

    // Portals Shared
    'portal.loading': 'Loading…',
    'portal.requestFailed': 'Request failed ({status})',
    'portal.statusActive': 'Active',
    'portal.statusSuspended': 'Suspended',
    'portal.statusPending': 'Pending',
    'portal.orderPending': 'Pending',
    'portal.orderConfirmed': 'Confirmed',
    'portal.orderProcessing': 'Processing',
    'portal.orderShipped': 'Shipped',
    'portal.orderDispatched': 'Dispatched',
    'portal.orderDelivered': 'Delivered',
    'portal.orderCancelled': 'Cancelled',

    // Owner Portal (/owner)
    'owner.authEyebrow': 'HAISEN Multi-Tenant Platform',
    'owner.authTitle': 'Shop Owner Portal',
    'owner.authSubtitle': 'Sign in with your private store credentials to manage products, inventory, orders, and your virtual runway.',
    'owner.username': 'Username',
    'owner.usernamePlaceholder': 'e.g. haisen1',
    'owner.password': 'Password',
    'owner.signIn': 'Sign In to Store',
    'owner.signingIn': 'Signing in…',
    'owner.backToShowroom': '← Back to Showroom',
    'owner.missingCreds': 'Enter your username and password.',
    'owner.invalidCreds': 'Invalid username or password.',
    'owner.topbarLabel': 'Owner Portal',
    'owner.viewStorefront': 'View Live Storefront ↗',
    'owner.tabOverview': 'Overview',
    'owner.tabProducts': 'Products',
    'owner.tabInventory': 'Inventory Matrix',
    'owner.tabOrders': 'Orders',
    'owner.tabCustomers': 'Customers',
    'owner.tabRunway': 'Runway & Studio',
    'owner.tabSettings': 'Storefront Settings',
    'owner.loadingOverview': 'Loading store analytics…',
    'owner.overviewTitle': 'Store Overview',
    'owner.overviewSub': 'Storefront {slug} · Private owner workspace',
    'owner.kpiRevenue': 'Gross Revenue',
    'owner.kpiProfit': 'Estimated Net Profit',
    'owner.kpiOrders': 'Total Orders',
    'owner.kpiCatalog': 'Catalog Items',
    'owner.kpiStock': 'Units in Stock',
    'owner.kpiCustomers': 'Customers',
    'owner.kpiSubOrders': '{count} pending or active',
    'owner.kpiSubProfit': 'Based on products with wholesale cost entered',
    'owner.kpiSubPublished': '{count} published on storefront',
    'owner.kpiSubLowStock': '{count} low stock · {out} sold out',
    'owner.kpiSubSavedProfiles': 'Saved store profiles',
    'owner.recentOrders': 'Recent Orders',
    'owner.viewAll': 'View All →',
    'owner.noOrdersYet': 'No orders received yet.',
    'owner.lowStockAlerts': 'Low Stock Variants',
    'owner.openMatrix': 'Open Matrix →',
    'owner.allHealthy': 'All variant stock levels look healthy.',
    'owner.loadingProducts': 'Loading products…',
    'owner.productsTitle': 'Product Catalog ({count})',
    'owner.productsSub': 'Wholesale costs remain strictly private and never appear on the public storefront.',
    'owner.addProduct': '+ Add Product',
    'owner.searchProductsPlaceholder': 'Search name or SKU…',
    'owner.allCategories': 'All Categories',
    'owner.allStatuses': 'All Statuses',
    'owner.statusPublished': 'Published',
    'owner.statusDraft': 'Draft',
    'owner.statusArchived': 'Archived',
    'owner.noProductsFound': 'No products found.',
    'owner.thProduct': 'Product',
    'owner.thCategory': 'Category',
    'owner.thSelling': 'Selling',
    'owner.thWholesale': 'Wholesale (Private)',
    'owner.thStock': 'Stock',
    'owner.thStatus': 'Status',
    'owner.thActions': 'Actions',
    'owner.wholesaleHidden': 'Private owner cost',
    'owner.units': '{count} units',
    'owner.variantsStocked': '{stocked}/{total} stocked',
    'owner.deleteConfirm': 'Delete “{name}” and all its variants?',
    'owner.deletedProduct': 'Product deleted.',
    'owner.editProductTitle': 'Edit Product',
    'owner.newProductTitle': 'Create New Product',
    'owner.multilingualHint': 'Enter names and descriptions in English, Arabic, and Kurdish. Leave Arabic or Kurdish blank only if you want fallback to English.',
    'owner.fieldNameEn': 'Product Name (English) *',
    'owner.fieldNameAr': 'Product Name (العربية)',
    'owner.fieldNameKu': 'Product Name (کوردی)',
    'owner.fieldSku': 'SKU *',
    'owner.fieldCategory': 'Category *',
    'owner.fieldSubCategory': 'Sub-category',
    'owner.fieldSelling': 'Selling Price (IQD) *',
    'owner.fieldWholesale': 'Private Wholesale Cost (IQD)',
    'owner.fieldBadge': 'Badge (e.g. New, Winter Edit)',
    'owner.fieldPubStatus': 'Publication Status',
    'owner.fieldPrimaryImg': 'Primary Image URL *',
    'owner.fieldGallery': 'Additional Gallery Images (one URL per line)',
    'owner.fieldDescEn': 'Description (English)',
    'owner.fieldDescAr': 'Description (العربية)',
    'owner.fieldDescKu': 'Description (کوردی)',
    'owner.fieldAvailable': 'Product Available for Purchase',
    'owner.variantsTitle': 'Size × Color Variants & Stock',
    'owner.addVariantRow': '+ Add Variant Row',
    'owner.sizePlaceholder': 'Size (M, 42...)',
    'owner.colorPlaceholder': 'Color Name',
    'owner.stockLabel': 'Qty',
    'owner.saveProduct': 'Save Product',
    'owner.savedProduct': 'Product saved successfully.',
    'owner.errProdRequired': 'Product name, SKU, and image URL are required.',
    'owner.errVariantsRequired': 'At least one size/color variant is required.',
    'owner.loadingInventory': 'Loading inventory matrix…',
    'owner.inventoryTitle': 'Inventory Matrix ({count} variants)',
    'owner.inventorySub': 'Adjust quantities by size & color. Confirmed orders deduct stock automatically.',
    'owner.searchVariantPlaceholder': 'Search product, SKU, color, or size…',
    'owner.filterAll': 'All Variants',
    'owner.filterLow': 'Low Stock (1–3)',
    'owner.filterOut': 'Out of Stock (0)',
    'owner.noVariantsMatch': 'No variants match filter.',
    'owner.thVariantSku': 'SKU',
    'owner.thSize': 'Size',
    'owner.thColor': 'Color',
    'owner.thQty': 'Stock Qty',
    'owner.thAvail': 'Available',
    'owner.savedStock': 'Stock updated.',
    'owner.loadingOrders': 'Loading store orders…',
    'owner.ordersTitle': 'Orders ({count})',
    'owner.ordersSub': 'Track fulfillment across Iraq and manage inventory updates.',
    'owner.filterOrdersAll': 'All Statuses',
    'owner.noOrdersMatch': 'No orders match this filter.',
    'owner.orderCostProfit': 'Cost {cost} · Profit {profit}',
    'owner.statusUpdated': 'Order updated to {status}.',
    'owner.loadingCustomers': 'Loading store customers…',
    'owner.customersTitle': 'Customers ({count})',
    'owner.customersSub': 'Private customer directory strictly isolated to your store.',
    'owner.noCustomersYet': 'No customer records yet.',
    'owner.thCustomer': 'Customer',
    'owner.thPhone': 'Phone',
    'owner.thLocation': 'Governorate / City',
    'owner.thOrders': 'Orders',
    'owner.thTotalSpent': 'Total Spent',
    'owner.thLastOrder': 'Last Order',
    'owner.loadingRunway': 'Loading runway studio…',
    'owner.runwayTitle': 'Virtual Runway & Garment Studio',
    'owner.runwaySub': 'Manage your runway models, interactive garment pins, and on-model customization renders.',
    'owner.addModel': '+ Add Runway Model',
    'owner.pinsCount': '{count} interactive pins',
    'owner.noModelsYet': 'No runway models configured yet.',
    'owner.createModelTitle': 'Add Runway Model',
    'owner.modelCode': 'Code (e.g. 07) *',
    'owner.modelName': 'Look Title *',
    'owner.modelSubtitle': 'Subtitle',
    'owner.modelImg': 'Model Image URL (1080px / Portrait) *',
    'owner.modelDesc': 'Description',
    'owner.saveModel': 'Create Model',
    'owner.savedModel': 'Runway model added.',
    'owner.errModelRequired': 'Look title and image URL are required.',
    'owner.managePins': 'Manage Garment Pins',
    'owner.addPinProduct': 'Product',
    'owner.addPinPos': 'Position X% / Y%',
    'owner.addPinBtn': '+ Pin to Model',
    'owner.pinSaved': 'Pin saved.',
    'owner.pinRemoved': 'Pin removed.',
    'owner.renderAssetsTitle': 'On-Model Render Studio ({count} assets)',
    'owner.renderAssetsSub': 'Attach on-model photography, AI previews, or 3D GLB assets so customers can preview garments directly on your models.',
    'owner.addRenderAsset': '+ Attach Render Asset',
    'owner.assetProduct': 'Product *',
    'owner.assetModel': 'Model (optional)',
    'owner.assetType': 'Asset Type',
    'owner.typeOnModel': 'On-Model Photo',
    'owner.typeGarmentFlat': 'Garment Flat',
    'owner.typeAiPreview': 'AI Preview',
    'owner.type3dGlb': '3D GLB Asset',
    'owner.assetColor': 'Color Name',
    'owner.assetUrl': 'Render URL *',
    'owner.assetCaption': 'Caption',
    'owner.saveAsset': 'Save Render Asset',
    'owner.savedAsset': 'Render asset saved.',
    'owner.deletedAsset': 'Render asset removed.',
    'owner.loadingSettings': 'Loading store settings…',
    'owner.settingsTitle': 'Storefront Settings & Security',
    'owner.settingsSub': 'Configure public storefront copy in English, Arabic, and Kurdish plus contact & login security.',
    'owner.brandNamesHeading': 'Store Identity',
    'owner.storeName': 'Store Name (English)',
    'owner.storeNameAr': 'Arabic Name (الاسم بالعربية)',
    'owner.storeNameKu': 'Kurdish Name (ناو بە کوردی)',
    'owner.heroTitleEn': 'Hero Title (English)',
    'owner.heroTitleAr': 'Hero Title (العربية)',
    'owner.heroTitleKu': 'Hero Title (کوردی)',
    'owner.taglineEn': 'Tagline (English)',
    'owner.taglineAr': 'Tagline (العربية)',
    'owner.taglineKu': 'Tagline (کوردی)',
    'owner.heroSubEn': 'Hero Subtitle (English)',
    'owner.heroSubAr': 'Hero Subtitle (العربية)',
    'owner.heroSubKu': 'Hero Subtitle (کوردی)',
    'owner.locationEn': 'Store Address (English)',
    'owner.locationAr': 'Store Address (العربية)',
    'owner.locationKu': 'Store Address (کوردی)',
    'owner.deliveryEn': 'Delivery Note (English)',
    'owner.deliveryAr': 'Delivery Note (العربية)',
    'owner.deliveryKu': 'Delivery Note (کوردی)',
    'owner.phones': 'Phone Numbers (comma separated)',
    'owner.whatsapp': 'WhatsApp Number',
    'owner.orderEmail': 'Order Notification Email',
    'owner.saveSettings': 'Save Storefront Settings',
    'owner.savedSettings': 'Storefront settings updated.',
    'owner.securityTitle': 'Owner Password Security',
    'owner.currentPass': 'Current Password',
    'owner.newPass': 'New Password (min 8 chars)',
    'owner.updatePass': 'Update Password',
    'owner.passUpdated': 'Password updated successfully.',
    'owner.errPassFields': 'Enter current password and new password (8+ chars).',

    // Retail & Bookkeeping Tabs
    'owner.tabRestock': 'Restock & POs',
    'owner.tabSuppliers': 'Suppliers',
    'owner.tabExpenses': 'Expenses',
    'owner.tabAccounting': 'Bookkeeping',
    'owner.tabReturns': 'Returns',
    'owner.tabAlerts': 'Alerts',
    'owner.tabReports': 'Reports',

    // Date Presets
    'owner.dateToday': 'Today',
    'owner.dateYesterday': 'Yesterday',
    'owner.dateLast7': 'Last 7 Days',
    'owner.dateThisMonth': 'This Month',
    'owner.dateLastMonth': 'Last Month',
    'owner.dateCustom': 'Custom Range',
    'owner.dateAll': 'All Time',
    'owner.dateFrom': 'From',
    'owner.dateTo': 'To',
    'owner.applyFilter': 'Apply',

    // 18 Overview KPIs & Feeds
    'owner.kpiSalesToday': 'Sales Today',
    'owner.kpiSalesMonth': 'Sales This Month',
    'owner.kpiTotalPurchases': 'Total Purchases',
    'owner.kpiTotalExpenses': 'Total Expenses',
    'owner.kpiGrossProfit': 'Gross Profit',
    'owner.kpiNetProfit': 'Net Profit',
    'owner.kpiInventoryValue': 'Inventory Value',
    'owner.kpiNumProducts': 'Active Products',
    'owner.kpiUnitsInStock': 'Units on Hand',
    'owner.kpiLowStockProds': 'Low-Stock Items',
    'owner.kpiOutOfStockProds': 'Out-of-Stock Items',
    'owner.kpiIncomingStock': 'Incoming Stock',
    'owner.kpiOutstandingSuppliers': 'Supplier Payables',
    'owner.kpiOutstandingCustomers': 'Customer Receivables',
    'owner.feedRecentOrders': 'Recent Orders',
    'owner.feedRecentPurchases': 'Recent Purchases',
    'owner.feedRecentExpenses': 'Recent Expenses',
    'owner.feedRecentMovements': 'Recent Inventory Movements',

    // Product Extended Fields & CSV
    'owner.fieldBarcode': 'Barcode',
    'owner.fieldBrand': 'Brand',
    'owner.fieldMinStock': 'Min Stock Level',
    'owner.fieldDiscount': 'Discount %',
    'owner.flagFeatured': 'Featured',
    'owner.flagNewArrival': 'New Arrival',
    'owner.genSkuBarcode': 'Auto SKU & Barcode',
    'owner.exportCsv': 'Export CSV',
    'owner.importCsv': 'Import CSV',
    'owner.archiveBtn': 'Archive',
    'owner.archivedProduct': 'Product safely archived.',

    // Inventory 6 Buckets & 11 Movement Types
    'owner.bucketOnHand': 'On Hand',
    'owner.bucketAvailable': 'Available',
    'owner.bucketReserved': 'Reserved',
    'owner.bucketIncoming': 'Incoming',
    'owner.bucketDamaged': 'Damaged',
    'owner.bucketReturned': 'Inspect Queue',
    'owner.invRecordMovement': 'Record Stock Movement',
    'owner.invLedgerTitle': 'Stock Movement Ledger',
    'owner.movReason': 'Reason / Note',
    'owner.movQty': 'Quantity',
    'owner.movLocation': 'Location / Branch',
    'owner.movVariant': 'Product Variant',
    'owner.movType': 'Movement Type',
    'owner.mov_initial_stock': 'Initial Stock',
    'owner.mov_purchase_received': 'Purchase Received',
    'owner.mov_sale': 'Sale',
    'owner.mov_customer_return': 'Customer Return',
    'owner.mov_supplier_return': 'Supplier Return',
    'owner.mov_manual_increase': 'Manual Increase',
    'owner.mov_manual_decrease': 'Manual Decrease',
    'owner.mov_damaged_goods': 'Damaged Goods',
    'owner.mov_lost_stolen': 'Lost / Stolen',
    'owner.mov_stock_correction': 'Stock Correction',
    'owner.mov_location_transfer': 'Location Transfer',
    'owner.movSaved': 'Stock movement recorded in immutable ledger.',

    // Restock & Purchase Orders
    'owner.poTitle': 'Restocking & Purchase Orders',
    'owner.poSub': 'Stock increases only when delivery quantities are received and confirmed.',
    'owner.poNew': '+ New Purchase Order',
    'owner.poSupplier': 'Supplier',
    'owner.poCurrency': 'Currency',
    'owner.poRate': 'Exchange Rate',
    'owner.poShipping': 'Shipping Fee',
    'owner.poOtherFees': 'Handling / Other Fees',
    'owner.poExpected': 'Expected Date',
    'owner.poInvoiceNo': 'Supplier Invoice #',
    'owner.poSaveDraft': 'Save as Draft',
    'owner.poSaveOrdered': 'Submit as Ordered',
    'owner.poMarkOrdered': 'Mark Ordered',
    'owner.poReceiveBtn': 'Receive Delivery',
    'owner.poPayBtn': 'Record Payment',
    'owner.poCancelBtn': 'Cancel PO',
    'owner.poInlineNewProd': '+ Add Brand New Product Inside PO',
    'owner.poStatus_draft': 'Draft',
    'owner.poStatus_ordered': 'Ordered',
    'owner.poStatus_partially_received': 'Partially Received',
    'owner.poStatus_received': 'Received',
    'owner.poStatus_cancelled': 'Cancelled',
    'owner.poGoodQty': 'Received Good',
    'owner.poDamagedQty': 'Damaged',
    'owner.poMissingQty': 'Missing',
    'owner.poConfirmReceive': 'Confirm Received Stock',
    'owner.poCreated': 'Purchase order saved.',
    'owner.poReceivedToast': 'Delivery received and inventory ledger updated.',

    // Suppliers
    'owner.supTitle': 'Suppliers Directory',
    'owner.supSub': 'Manage vendors, purchase history, and outstanding balances.',
    'owner.supNew': '+ Add Supplier',
    'owner.supName': 'Supplier Name',
    'owner.supCompany': 'Company Name',
    'owner.supContact': 'Contact Person',
    'owner.supPhone': 'Phone',
    'owner.supEmail': 'Email',
    'owner.supAddress': 'Address',
    'owner.supTerms': 'Payment Terms',
    'owner.supPurchases': 'Purchases',
    'owner.supPaid': 'Paid',
    'owner.supBalance': 'Outstanding Balance',
    'owner.supSaved': 'Supplier saved.',

    // Orders & POS
    'owner.posNewOrder': '+ New POS / In-Store Sale',
    'owner.ordCollectPay': 'Collect Payment',
    'owner.ordPaid': 'Paid',
    'owner.ordUnpaid': 'Unpaid',
    'owner.ordPartial': 'Partial',

    // Expenses
    'owner.expTitle': 'Operating Expenses',
    'owner.expSub': 'Record shop expenses with multi-currency FX, receipts, and full audit history.',
    'owner.expNew': '+ Record Expense',
    'owner.expCategory': 'Category',
    'owner.expAmount': 'Amount',
    'owner.expPayee': 'Payee / Vendor',
    'owner.expReceipt': 'Receipt Attachment',
    'owner.expVoid': 'Void Expense',
    'owner.expVoided': 'Expense voided with reversing journal entry.',
    'owner.expSaved': 'Expense recorded in ledger.',
    'owner.expCat_rent': 'Rent',
    'owner.expCat_salaries': 'Salaries',
    'owner.expCat_electricity': 'Electricity / Generator',
    'owner.expCat_internet': 'Internet / Telecom',
    'owner.expCat_packaging': 'Packaging',
    'owner.expCat_delivery': 'Delivery',
    'owner.expCat_advertising': 'Advertising',
    'owner.expCat_maintenance': 'Maintenance',
    'owner.expCat_transportation': 'Transportation',
    'owner.expCat_other': 'Other',

    // Accounting & Multi-Currency
    'owner.accTitle': 'Bookkeeping & Financial Ledger',
    'owner.accSub': 'Double-entry chart of accounts, balanced journal entries, and FX rates.',
    'owner.accAccounts': 'Chart of Accounts',
    'owner.accJournal': 'Journal Entries (Debit = Credit)',
    'owner.accNewAccount': '+ New Account',
    'owner.accManualEntry': '+ Manual Journal Entry',
    'owner.accDebit': 'Debit Account',
    'owner.accCredit': 'Credit Account',
    'owner.accRateTitle': 'Currency Exchange Rate (1 USD → IQD)',
    'owner.accSaveRate': 'Save Rate',
    'owner.accPolicyTitle': 'Accounting & Order Policy',
    'owner.accCosting': 'Inventory Costing',
    'owner.accOrderPolicy': 'Storefront Order Policy',

    // Returns & Inspection
    'owner.retTitle': 'Returns, Refunds & Exchanges',
    'owner.retSub': 'Returned items wait in inspection before returning to sellable stock or damaged isolation.',
    'owner.retNew': '+ Record Return / Exchange',
    'owner.retInspectSellable': 'Approve Sellable',
    'owner.retInspectDamaged': 'Mark Damaged',
    'owner.ret_customer_return': 'Customer Return',
    'owner.ret_exchange': 'Exchange',
    'owner.ret_supplier_return': 'Supplier Return',
    'owner.ret_awaiting_inspection': 'Awaiting Inspection',
    'owner.ret_completed': 'Completed',

    // Alerts
    'owner.alertsTitle': 'Stock Alerts & Reordering',
    'owner.alertsSub': 'Monitor low stock, out-of-stock, fast-moving, slow-moving, and incoming items.',
    'owner.alertCreateDraftPo': 'Create Draft PO',

    // Reports
    'owner.repTitle': 'Business & Financial Reports',
    'owner.repSub': 'Filtered reports powered by live ledger transactions with CSV & PDF export.',
    'owner.repExportCsv': 'Download CSV',
    'owner.repExportPdf': 'Download PDF',
    'owner.repType': 'Report Type',
    'owner.rep_profit_loss': 'Profit & Loss Statement',
    'owner.rep_cash_flow': 'Cash Flow Statement',
    'owner.rep_trial_balance': 'Trial Balance (Dr = Cr)',
    'owner.rep_balance_sheet': 'Balance Sheet Summary',
    'owner.rep_inventory_valuation': 'Inventory Valuation (WAC)',
    'owner.rep_daily_sales': 'Daily Sales Report',
    'owner.rep_weekly_sales': 'Weekly Sales Report',
    'owner.rep_monthly_sales': 'Monthly Sales Report',
    'owner.rep_annual_sales': 'Annual Sales Report',
    'owner.rep_purchases': 'Purchases Report',
    'owner.rep_supplier_history': 'Supplier Purchase History',
    'owner.rep_outstanding_suppliers': 'Outstanding Supplier Payables',
    'owner.rep_expenses': 'Expense Report',
    'owner.rep_inventory_movements': 'Inventory Movements Ledger',
    'owner.rep_stock_adjustments': 'Stock Adjustments Audit',
    'owner.rep_damaged_goods': 'Damaged & Inspection Stock',
    'owner.rep_low_stock': 'Low-Stock Report',
    'owner.rep_out_of_stock': 'Out-of-Stock Report',
    'owner.rep_best_selling': 'Best-Selling Products',
    'owner.rep_fast_moving': 'Fast-Moving Products',
    'owner.rep_slow_moving': 'Slow-Moving Stock',
    'owner.rep_profit_by_product': 'Profit by Product',
    'owner.rep_profit_by_category': 'Profit by Category',
    'owner.rep_customer_balances': 'Customer Balances & Receivables',
    'owner.rep_returns_refunds': 'Returns & Refunds Report',

    // Platform Super Admin (/platform)
    'platform.authEyebrow': 'HAISEN Platform Administration',
    'platform.authTitle': 'Super Admin Console',
    'platform.authSubtitle': 'Sign in with your authorized platform administrator account to provision, activate, or suspend independent clothing stores.',
    'platform.loadingFirebase': 'Loading authentication provider…',
    'platform.signInGoogle': 'Sign in with Google Admin Account',
    'platform.accessDeniedTitle': 'Access Denied — {email}',
    'platform.accessDeniedBody': 'This Google account is not registered as a HAISEN Platform Super Admin. Only authorized platform administrators can manage tenants.',
    'platform.tryAnother': 'Try Another Account',
    'platform.topbarSub': 'Platform Super Admin',
    'platform.signedInAs': 'Signed in as {email}',
    'platform.directoryTitle': 'Platform Control & Store Accounts',
    'platform.directorySub': 'Provision independent clothing stores, assign private owner credentials, or manage shop activation.',
    'platform.newShopBtn': '+ Register New Shop',
    'platform.kpiTotalShops': 'Registered Shops',
    'platform.kpiActiveShops': 'Active Shops',
    'platform.kpiSuspendedShops': 'Suspended Shops',
    'platform.kpiProducts': 'Platform Products',
    'platform.kpiOrders': 'Platform Orders',
    'platform.kpiGmv': 'Platform GMV',
    'platform.noShopsYet': 'No shops registered yet.',
    'platform.shopMeta': '/s/{slug} · {products} products · {orders} orders · {accounts} owner login(s)',
    'platform.openStore': 'Open Storefront ↗',
    'platform.ownerLogins': 'Owner Logins',
    'platform.suspend': 'Suspend',
    'platform.activate': 'Activate',
    'platform.auditTitle': 'Platform Audit Trail',
    'platform.noAudit': 'No audit events recorded yet.',
    'platform.createShopTitle': 'Register New Clothing Shop',
    'platform.createShopSub': 'Creates an isolated storefront (/s/slug), default menswear categories, and an initial Shop Owner username & password.',
    'platform.shopName': 'Shop Name *',
    'platform.shopSlug': 'URL Slug *',
    'platform.shopArabicName': 'Arabic / Kurdish Brand Label',
    'platform.shopCity': 'Store Address / City',
    'platform.shopWhatsapp': 'WhatsApp Number',
    'platform.shopOwnerUser': 'Initial Owner Username *',
    'platform.shopOwnerPass': 'Initial Owner Password *',
    'platform.createShopBtn': 'Create & Activate Shop',
    'platform.shopCreated': 'Shop "{name}" created and activated.',
    'platform.errCreateShop': 'Fill in Shop Name, Slug, Owner Username, and Password (8+ chars).',
    'platform.ownersTitle': 'Owner Credentials — {name}',
    'platform.ownersSub': 'Existing accounts for /s/{slug}. Passwords are stored hashed and never readable.',
    'platform.ownersNone': 'No owner accounts yet.',
    'platform.addOwnerHeading': 'Create / Reset Owner Account',
    'platform.newOwnerUser': 'Username *',
    'platform.newOwnerDisplay': 'Display Name',
    'platform.newOwnerPass': 'Password (min 8 chars) *',
    'platform.saveOwnerBtn': 'Save Owner Account',
    'platform.ownerSaved': 'Owner account saved.',
    'platform.errOwnerReq': 'Username and password (8+ chars) required.'
  },

  ar: {
    // Common
    'lang.label': 'اللغة',
    'common.close': 'إغلاق',
    'common.cancel': 'إلغاء',
    'common.save': 'حفظ',
    'common.saving': 'جارٍ الحفظ...',
    'common.delete': 'حذف',
    'common.edit': 'تعديل',
    'common.add': 'إضافة',
    'common.loading': 'جارٍ التحميل...',
    'common.all': 'الكل',
    'common.search': 'بحث',
    'common.backToStorefront': '→ الواجهة الرئيسية',
    'common.signOut': 'تسجيل الخروج',
    'common.menu': 'القائمة',
    'common.refresh': 'تحديث',
    'common.oneSize': 'مقاس موحد',
    'common.standard': 'قياسي',
    'common.inStock': 'متوفر',
    'common.outOfStock': 'نفد من المخزون',
    'common.soldOut': 'نفد',
    'common.available': 'متاح',
    'common.left': 'متبقي {qty}',
    'common.piece': 'قطعة',
    'common.pieces': 'قطع',
    'common.itemsCount': '{count} قطع',
    'common.piecesCount': '{count} قطع',
    'common.variantCount': '{count} خيارات',
    'common.selected': 'مختار',
    'common.select': 'اختر',
    'common.retry': 'إعادة المحاولة',

    // Header & Storefront Navigation
    'nav.runway': 'العرض',
    'nav.catalog': 'الكتالوج',
    'nav.stores': 'المتاجر',
    'nav.ownerPortal': 'بوابة المالك',
    'nav.replayIntro': 'إعادة المقدمة',
    'nav.replayIntroTitle': 'إعادة تشغيل المقدمة السينمائية',
    'nav.bag': 'الحقيبة',
    'nav.openBag': 'فتح الحقيبة',
    'nav.settings': 'الإعدادات',

    // Showroom Settings Dialog
    'settings.title': 'إعدادات صالة العرض',
    'settings.languageTitle': 'تفضيلات اللغة',
    'settings.languageDesc': 'اختر لغة العرض المفضلة لديك في صالة العرض.',
    'settings.accessTitle': 'إدارة المتجر والمنصة',
    'settings.ownerLogin': 'تسجيل دخول مالك المتجر',
    'settings.ownerLoginDesc': 'سجّل الدخول لإدارة كتالوج متجرك والمخزون والطلبات.',
    'settings.platformLogin': 'تسجيل دخول المشرف العام للمنصة',
    'settings.platformLoginDesc': 'مصادقة محمية للمشرف العام لإدارة المتاجر المسجلة.',
    'settings.securityNote': 'تتطلب لوحات الإدارة مصادقة موثقة قبل عرض أي بيانات خاصة بالمتجر.',

    // Cinematic Intro
    'intro.aria': 'تجربة افتتاح هايسن للأزياء الرجالية الفاخرة',
    'intro.eyebrow': 'المنصور · بغداد',
    'intro.tagline': 'صالة عرض الأزياء الرجالية الكاجوال والشتوية',
    'intro.skip': 'تخطي المقدمة',

    // Storefront Directory & Banners
    'store.unavailableBanner': 'هذا المتجر ({slug}) غير متاح حالياً أو موقوف مؤقتاً.',
    'store.viewActiveShops': 'عرض المتاجر النشطة',
    'store.directoryEyebrow': 'متاجر هايسن',
    'store.directoryTitle': 'المتاجر ودور الأزياء',
    'store.directoryDesc': 'اختر متجراً لتصفح تشكيلته المختارة وإطلالات العرض الموسمية.',
    'store.flagshipBadge': 'المتجر الرئيسي',
    'store.visitStorefront': 'زيارة المتجر ←',
    'store.ownerPortalBtn': 'بوابة مالك المتجر ←',
    'store.platformAdminBtn': 'إدارة المنصة العليا ←',
    'store.noneActive': 'لا توجد متاجر نشطة متاحة حالياً.',
    'store.unableToLoadStores': 'تعذّر تحميل قائمة المتاجر المسجلة.',

    // Runway Hero & Carousel
    'runway.prev': 'الإطلالة السابقة',
    'runway.next': 'الإطلالة التالية',
    'runway.counter': 'الإطلالة {n} من {total}',
    'runway.openInspector': 'فتح عارض الإطلالة بملء الشاشة',
    'runway.customizeLook': 'تخصيص الإطلالة',
    'runway.shopThisLook': 'تسوّق هذه الإطلالة',
    'runway.shopTotal': 'تسوّق الإطلالة ({price})',
    'runway.noPublishedOutfits': 'التشكيلة الموسمية قريباً',
    'runway.noPublishedDesc': 'سيتم عرض الإطلالات الموسمية والتنسيقات المختارة لهذه التشكيلة قريباً.',
    'runway.openOwnerPortal': 'فتح بوابة مالك المتجر',
    'runway.selectedLookPieces': 'تضم هذه الإطلالة {count} قطع من HAISEN | هايسن.',
    'runway.tapHotspots': 'اضغط على أي نقطة مرقّمة على العارض لمعاينة القطع أو إضافتها إلى حقيبتك.',
    'runway.modelTag': 'العارض 0{num}',
    'runway.viewPrefix': 'عرض',
    'runway.viewLabel': 'عرض {name}',
    'runway.selected': 'مختار',
    'runway.select': 'اختر',
    'runway.quickPickerHint': 'اختر مقاساً أو لوناً آخر قبل الإضافة',
    'runway.addAll': 'أضف جميع القطع ({count}) — {total}',
    'runway.addedAll': 'تمت إضافة {count} قطع للحقيبة ✓',
    'runway.itemAdded': 'تمت الإضافة!',

    // Catalog Explorer
    'catalog.eyebrow': 'التشكيلة الكاملة',
    'catalog.title': 'مجموعة هايسن الكاملة',
    'catalog.searchPlaceholder': 'ابحث عن الجاكيتات، الكنزات، الجينز، الأحذية، الساعات…',
    'catalog.searchAria': 'البحث في كتالوج هايسن',
    'catalog.sortAria': 'ترتيب المنتجات',
    'catalog.sortFeatured': 'الترتيب: المميزة',
    'catalog.sortPriceAsc': 'السعر: من الأقل إلى الأعلى',
    'catalog.sortPriceDesc': 'السعر: من الأعلى إلى الأقل',
    'catalog.sortNameAsc': 'الاسم: أ–ي',
    'catalog.showing': 'عرض {count} من أصل {total} قطعة — أزياء رجالية شتوية وكاجوال · بغداد، العراق.',
    'catalog.emptyTitle': 'لا توجد قطع مطابقة للبحث “{query}”.',
    'catalog.emptyNoQuery': 'لا توجد قطع في هذا القسم حالياً.',
    'catalog.resetFilters': 'إعادة ضبط البحث',
    'catalog.viewSizes': 'عرض واختيار المقاس',
    'catalog.skuLabel': 'الرمز {sku}',
    'catalog.colorCount': '{count} ألوان',
    'catalog.sizeCount': '{count} مقاسات',

    // Product Quick-View Modal
    'pd.sku': 'رمز المنتج: {sku}',
    'pd.categoryFallback': 'أزياء رجالية',
    'pd.selectColor': 'اختر اللون:',
    'pd.selectSize': 'اختر المقاس:',
    'pd.addToBag': 'أضف إلى الحقيبة — {price}',
    'pd.unavailableVariant': 'هذا الخيار غير متوفر',
    'pd.addedToBag': 'تمت الإضافة إلى الحقيبة ✓',

    // Styling Bag & Checkout
    'bag.title': 'حقيبة التسوق',
    'bag.empty': 'حقيبة التسوق الخاصة بك فارغة.',
    'bag.emptyHint': 'اختر أي قطعة من الكتالوج أو إطلالات العرض للبدء.',
    'bag.remove': 'إزالة',
    'bag.total': 'الإجمالي ({count} {unit})',
    'bag.totalUnitSingle': 'قطعة',
    'bag.totalUnitPlural': 'قطع',
    'bag.shippingTitle': 'تفاصيل التوصيل في العراق',
    'bag.fullName': 'الاسم الكامل *',
    'bag.fullNamePlaceholder': 'مثال: مصطفى المنصوري',
    'bag.phone': 'رقم الهاتف / واتساب *',
    'bag.phonePlaceholder': '077x xxx xxxx',
    'bag.gov': 'المحافظة *',
    'bag.govSelect': 'اختر المحافظة...',
    'bag.city': 'القضاء / المنطقة *',
    'bag.cityPlaceholder': 'مثال: المنصور، مركز أربيل، دهوك...',
    'bag.address': 'الشارع / أقرب نقطة دالة *',
    'bag.addressPlaceholder': 'أقرب معلم معروف أو رقم البناية',
    'bag.notes': 'ملاحظات الطلب (اختياري)',
    'bag.notesPlaceholder': 'الوقت المفضل للتوصيل أو ملاحظة المقاس',
    'bag.deliverySummary': 'الدفع عند الاستلام متاح لجميع محافظات العراق الـ 19 (بغداد، دهوك، أربيل، البصرة، الموصل وغيرها).',
    'bag.submitOrder': 'تأكيد الطلب',
    'bag.submittingOrder': 'جارٍ إرسال الطلب…',
    'bag.whatsappOrder': 'اطلب عبر واتساب',
    'bag.errEmpty': 'حقيبة التسوق فارغة.',
    'bag.errFullName': 'يرجى إدخال الاسم الكامل.',
    'bag.errPhone': 'يرجى إدخال رقم هاتف عراقي صحيح (9 أرقام على الأقل).',
    'bag.errGov': 'يرجى اختيار المحافظة.',
    'bag.errCity': 'يرجى إدخال المنطقة أو المدينة.',
    'bag.errAddress': 'يرجى إدخال العنوان أو أقرب نقطة دالة.',
    'bag.waHeader': 'طلب جديد من {store}:',
    'bag.waTotal': 'الإجمالي: {total}',
    'bag.waCustomer': 'العميل: {name}',
    'bag.waPhone': 'الهاتف: {phone}',
    'bag.waAddress': 'العنوان: {city}، {gov} — {address}',
    'bag.waNotes': 'ملاحظات: {notes}',

    // Order Confirmation Modal
    'conf.title': 'تم تأكيد الطلب',
    'conf.emailSent': 'تم إرسال ملخص الفاتورة إلى فريق المتجر.',
    'conf.recorded': 'تم تسجيل طلبك بنجاح لدى {store}.',
    'conf.orderNo': 'رقم الطلب',
    'conf.baghdadTime': 'توقيت بغداد',
    'conf.recipient': 'المستلم',
    'conf.phone': 'الهاتف',
    'conf.destination': 'الوجهة',
    'conf.itemsOrdered': 'القطع المطلوبة',
    'conf.totalDue': 'المبلغ المطلوب عند الاستلام',
    'conf.continue': 'متابعة التصفح',

    // Customize Look Modal
    'cz.eyebrow': 'استوديو تخصيص الإطلالة',
    'cz.title': 'تخصيص {name}',
    'cz.modelChip': 'العارض {code}',
    'cz.closeAria': 'إغلاق استوديو التخصيص',
    'cz.previewNotice': 'تظهر القطعة المختارة بدقة على العارض عند توفرها. تغيير الألوان يحدّث كل قطعة بشكل مستقل.',
    'cz.frameFull': 'كامل الإطلالة',
    'cz.frameUpper': 'الجزء العلوي',
    'cz.frameLower': 'الجزء السفلي والأحذية',
    'cz.reset': 'إعادة الضبط',
    'cz.swapModel': 'تبديل العارض:',
    'cz.tabsAria': 'فئة القطعة',
    'cz.cat.outerwear': 'الجاكيتات والمعاطف',
    'cz.cat.tops': 'القمصان والتريكو',
    'cz.cat.pants': 'البناطيل والجينز',
    'cz.cat.shoes': 'الأحذية والبوت',
    'cz.cat.accessories': 'الإكسسوارات',
    'cz.slot.outerwear': 'جاكيت / معطف',
    'cz.slot.top': 'كنزة / تيشيرت',
    'cz.slot.pants': 'بنطال / جينز',
    'cz.slot.shoes': 'حذاء / بوت',
    'cz.slot.eyewear': 'نظارات شمسية',
    'cz.slot.bag': 'حقيبة',
    'cz.slot.belt': 'حزام / سلسلة',
    'cz.slot.watch': 'ساعة',
    'cz.slotEmpty': 'غير محدد',
    'cz.clearSlot': 'إزالة {slot}',
    'cz.noMatches': 'لا توجد قطع متاحة في هذا القسم.',
    'cz.wearingOnModel': 'يرتديها العارض الآن',
    'cz.modelRenderReady': 'صورة على العارض جاهزة',
    'cz.garmentNotFitted': 'صورة القطعة فقط — لم تُجهّز على العارض بعد',
    'cz.currentModelLook': 'قطعة {code} الأصلية',
    'cz.onModelReady': 'جاهزة على العارض',
    'cz.studioPhotoOnly': 'صورة استوديو للقطعة',
    'cz.swatchTitle': 'اختر {color} — {state}',
    'cz.swatchAvailableOnModel': 'متوفر على العارض',
    'cz.swatchGarmentViewOnly': 'صورة القطعة فقط',
    'cz.sizeLabel': 'المقاس:',
    'cz.colorTagPrefix': 'اللون: ',
    'cz.sizeTagPrefix': 'المقاس: ',
    'cz.soldOutTag': 'نفد',
    'cz.onModelBadge': 'معاينة واقعية على العارض',
    'cz.garmentOnlyBadge': 'صورة القطعة فقط',
    'cz.nonWearableHint': 'تبقى المعاينة نظيفة حتى تتوفر صورة العارض لهذه القطعة — يمكنك اختيار المقاس وإضافتها للحقيبة.',
    'cz.noModelRenderHint': 'صورة العارض غير منشورة لهذا اللون بعد — تم تحديث اختياراتك وحقيبة التسوق بنجاح.',
    'cz.garmentOnlyReasonLabel': 'بانتظار صورة على العارض:',
    'cz.garmentOnlyReasonBody': 'يتم عرض صورة الاستوديو الحقيقية للقطعة دون تركيب رسومي على {model}. اختيارك لـ {name} ({color}، مقاس {size}) مفعّل بالكامل للشراء.',
    'cz.currentStage': 'إطلالة العارض الحالية',
    'cz.summaryLine': '{count} {unit} · الإجمالي {total}',
    'cz.addOutfitBtn': 'أضف الإطلالة المخصّصة للحقيبة — {total}',
    'cz.addOutfitDone': 'تمت إضافة {count} قطع مخصّصة للحقيبة ✓',
    'cz.emptyOutfitErr': 'اختر قطعة واحدة على الأقل لإضافتها إلى الحقيبة.',
    'cz.soldOutOutfitErr': 'اللون أو المقاس المختار نفد من المخزون. يرجى اختيار خيار متاح.',
    'cz.soldOutModal': 'نفد ({color})',

    // Portals Shared
    'portal.loading': 'جارٍ التحميل…',
    'portal.requestFailed': 'فشل الطلب ({status})',
    'portal.statusActive': 'نشط',
    'portal.statusSuspended': 'موقوف',
    'portal.statusPending': 'قيد المراجعة',
    'portal.orderPending': 'قيد الانتظار',
    'portal.orderConfirmed': 'مؤكد',
    'portal.orderProcessing': 'قيد التجهيز',
    'portal.orderShipped': 'تم الشحن',
    'portal.orderDispatched': 'تم الشحن',
    'portal.orderDelivered': 'تم التوصيل',
    'portal.orderCancelled': 'ملغي',

    // Owner Portal (/owner)
    'owner.authEyebrow': 'منصة هايسن متعددة المتاجر',
    'owner.authTitle': 'بوابة مالك المتجر',
    'owner.authSubtitle': 'سجّل الدخول ببيانات متجرك الخاصة لإدارة المنتجات والمخزون والطلبات ومنصة العرض الافتراضية.',
    'owner.username': 'اسم المستخدم',
    'owner.usernamePlaceholder': 'مثال: haisen1',
    'owner.password': 'كلمة المرور',
    'owner.signIn': 'تسجيل الدخول للمتجر',
    'owner.signingIn': 'جارٍ تسجيل الدخول…',
    'owner.backToShowroom': '→ العودة إلى صالة العرض',
    'owner.missingCreds': 'أدخل اسم المستخدم وكلمة المرور.',
    'owner.invalidCreds': 'اسم المستخدم أو كلمة المرور غير صحيحة.',
    'owner.topbarLabel': 'بوابة المالك',
    'owner.viewStorefront': 'معاينة المتجر المباشر ↗',
    'owner.tabOverview': 'نظرة عامة',
    'owner.tabProducts': 'المنتجات',
    'owner.tabInventory': 'مصفوفة المخزون',
    'owner.tabOrders': 'الطلبات',
    'owner.tabCustomers': 'العملاء',
    'owner.tabRunway': 'العرض والاستوديو',
    'owner.tabSettings': 'إعدادات المتجر',
    'owner.loadingOverview': 'جارٍ تحميل إحصائيات المتجر…',
    'owner.overviewTitle': 'ملخص أداء المتجر',
    'owner.overviewSub': 'المتجر {slug} · مساحة عمل المالك الخاصة',
    'owner.kpiRevenue': 'إجمالي المبيعات',
    'owner.kpiProfit': 'صافي الربح التقديري',
    'owner.kpiOrders': 'إجمالي الطلبات',
    'owner.kpiCatalog': 'عناصر الكتالوج',
    'owner.kpiStock': 'القطع في المخزون',
    'owner.kpiCustomers': 'العملاء',
    'owner.kpiSubOrders': '{count} قيد الانتظار أو التنفيذ',
    'owner.kpiSubProfit': 'استناداً إلى المنتجات المحدد لها سعر جملة',
    'owner.kpiSubPublished': '{count} منشورة في الواجهة',
    'owner.kpiSubLowStock': '{count} مخزون منخفض · {out} نفدت',
    'owner.kpiSubSavedProfiles': 'ملفات عملاء محفوظة',
    'owner.recentOrders': 'أحدث الطلبات',
    'owner.viewAll': 'عرض الكل ←',
    'owner.noOrdersYet': 'لم يتم استلام أي طلبات بعد.',
    'owner.lowStockAlerts': 'تنبيهات انخفاض المخزون',
    'owner.openMatrix': 'فتح المصفوفة ←',
    'owner.allHealthy': 'مستويات المخزون لجميع الخيارات جيدة.',
    'owner.loadingProducts': 'جارٍ تحميل المنتجات…',
    'owner.productsTitle': 'كتالوج المنتجات ({count})',
    'owner.productsSub': 'أسعار الجملة سرية تماماً ولا تظهر أبداً في الواجهة العامة للعملاء.',
    'owner.addProduct': '+ إضافة منتج',
    'owner.searchProductsPlaceholder': 'ابحث بالاسم أو الرمز…',
    'owner.allCategories': 'جميع الأقسام',
    'owner.allStatuses': 'جميع الحالات',
    'owner.statusPublished': 'منشور',
    'owner.statusDraft': 'مسودة',
    'owner.statusArchived': 'مؤرشف',
    'owner.noProductsFound': 'لم يتم العثور على منتجات.',
    'owner.thProduct': 'المنتج',
    'owner.thCategory': 'القسم',
    'owner.thSelling': 'سعر البيع',
    'owner.thWholesale': 'سعر الجملة (خاص)',
    'owner.thStock': 'المخزون',
    'owner.thStatus': 'الحالة',
    'owner.thActions': 'إجراءات',
    'owner.wholesaleHidden': 'تكلفة خاصة بالمالك',
    'owner.units': '{count} قطعة',
    'owner.variantsStocked': '{stocked}/{total} متوفرة',
    'owner.deleteConfirm': 'هل تريد حذف “{name}” وجميع خياراته؟',
    'owner.deletedProduct': 'تم حذف المنتج.',
    'owner.editProductTitle': 'تعديل المنتج',
    'owner.newProductTitle': 'إضافة منتج جديد',
    'owner.multilingualHint': 'أدخل الاسم والوصف بالإنجليزية والعربية والكوردية. سيتم استخدام الإنجليزية تلقائياً في حال تركت لغة أخرى فارغة.',
    'owner.fieldNameEn': 'اسم المنتج (English) *',
    'owner.fieldNameAr': 'اسم المنتج (العربية)',
    'owner.fieldNameKu': 'اسم المنتج (کوردی)',
    'owner.fieldSku': 'رمز المنتج SKU *',
    'owner.fieldCategory': 'القسم *',
    'owner.fieldSubCategory': 'القسم الفرعي',
    'owner.fieldSelling': 'سعر البيع (د.ع) *',
    'owner.fieldWholesale': 'سعر الجملة الخاص (د.ع)',
    'owner.fieldBadge': 'شارة التمييز (مثل: جديد، شتوي)',
    'owner.fieldPubStatus': 'حالة النشر',
    'owner.fieldPrimaryImg': 'رابط الصورة الرئيسية *',
    'owner.fieldGallery': 'روابط صور إضافية (رابط في كل سطر)',
    'owner.fieldDescEn': 'الوصف (English)',
    'owner.fieldDescAr': 'الوصف (العربية)',
    'owner.fieldDescKu': 'الوصف (کوردی)',
    'owner.fieldAvailable': 'المنتج متاح للشراء',
    'owner.variantsTitle': 'خيارات المقاس × اللون والكميات',
    'owner.addVariantRow': '+ إضافة خيار',
    'owner.sizePlaceholder': 'المقاس (M, 42...)',
    'owner.colorPlaceholder': 'اسم اللون',
    'owner.stockLabel': 'الكمية',
    'owner.saveProduct': 'حفظ المنتج',
    'owner.savedProduct': 'تم حفظ المنتج بنجاح.',
    'owner.errProdRequired': 'اسم المنتج والرمز ورابط الصورة مطلوبة.',
    'owner.errVariantsRequired': 'يجب إضافة خيار مقاس/لون واحد على الأقل.',
    'owner.loadingInventory': 'جارٍ تحميل مصفوفة المخزون…',
    'owner.inventoryTitle': 'مصفوفة المخزون ({count} خيار)',
    'owner.inventorySub': 'حدّث الكميات لكل مقاس ولون. يتم خصم المخزون تلقائياً عند تأكيد الطلبات.',
    'owner.searchVariantPlaceholder': 'ابحث بالمنتج أو الرمز أو اللون أو المقاس…',
    'owner.filterAll': 'كل الخيارات',
    'owner.filterLow': 'مخزون منخفض (1–3)',
    'owner.filterOut': 'نفد من المخزون (0)',
    'owner.noVariantsMatch': 'لا توجد خيارات مطابقة.',
    'owner.thVariantSku': 'الرمز',
    'owner.thSize': 'المقاس',
    'owner.thColor': 'اللون',
    'owner.thQty': 'الكمية',
    'owner.thAvail': 'متاح',
    'owner.savedStock': 'تم تحديث المخزون.',
    'owner.loadingOrders': 'جارٍ تحميل الطلبات…',
    'owner.ordersTitle': 'الطلبات ({count})',
    'owner.ordersSub': 'تابع حالة التوصيل في العراق وإدارة تحديثات المخزون.',
    'owner.filterOrdersAll': 'جميع الحالات',
    'owner.noOrdersMatch': 'لا توجد طلبات مطابقة.',
    'owner.orderCostProfit': 'التكلفة {cost} · الربح {profit}',
    'owner.statusUpdated': 'تم تحديث حالة الطلب إلى {status}.',
    'owner.loadingCustomers': 'جارٍ تحميل سجل العملاء…',
    'owner.customersTitle': 'العملاء ({count})',
    'owner.customersSub': 'دليل العملاء الخاص والمعزول تماماً لمتجرك.',
    'owner.noCustomersYet': 'لا توجد بيانات عملاء بعد.',
    'owner.thCustomer': 'العميل',
    'owner.thPhone': 'الهاتف',
    'owner.thLocation': 'المحافظة / المدينة',
    'owner.thOrders': 'الطلبات',
    'owner.thTotalSpent': 'إجمالي الإنفاق',
    'owner.thLastOrder': 'آخر طلب',
    'owner.loadingRunway': 'جارٍ تحميل استوديو العرض…',
    'owner.runwayTitle': 'منصة العرض واستوديو القطع',
    'owner.runwaySub': 'أدر عارضي الأزياء ونقاط التفاعل وصور العرض المخصصة للقطع.',
    'owner.addModel': '+ إضافة عارض عرض',
    'owner.pinsCount': '{count} نقاط تفاعلية',
    'owner.noModelsYet': 'لم يتم إعداد عارضين بعد.',
    'owner.createModelTitle': 'إضافة عارض أزياء جديد',
    'owner.modelCode': 'الرمز (مثال: 07) *',
    'owner.modelName': 'عنوان الإطلالة *',
    'owner.modelSubtitle': 'العنوان الفرعي',
    'owner.modelImg': 'رابط صورة العارض *',
    'owner.modelDesc': 'الوصف',
    'owner.saveModel': 'إنشاء العارض',
    'owner.savedModel': 'تمت إضافة العارض.',
    'owner.errModelRequired': 'عنوان الإطلالة ورابط الصورة مطلوبان.',
    'owner.managePins': 'إدارة نقاط القطع',
    'owner.addPinProduct': 'المنتج',
    'owner.addPinPos': 'الموقع X% / Y%',
    'owner.addPinBtn': '+ تثبيت على العارض',
    'owner.pinSaved': 'تم حفظ النقطة.',
    'owner.pinRemoved': 'تمت إزالة النقطة.',
    'owner.renderAssetsTitle': 'استوديو صور العارض والملابس ({count} ملف)',
    'owner.renderAssetsSub': 'أرفق صور القطع على العارضين أو المعاينات الرقمية ليتمكن العملاء من معاينتها مباشرة.',
    'owner.addRenderAsset': '+ إرفاق ملف معاينة',
    'owner.assetProduct': 'المنتج *',
    'owner.assetModel': 'العارض (اختياري)',
    'owner.assetType': 'نوع الملف',
    'owner.typeOnModel': 'صورة على العارض',
    'owner.typeGarmentFlat': 'صورة القطعة منفردة',
    'owner.typeAiPreview': 'معاينة ذكية',
    'owner.type3dGlb': 'نموذج ثلاثي الأبعاد GLB',
    'owner.assetColor': 'اسم اللون',
    'owner.assetUrl': 'رابط الملف *',
    'owner.assetCaption': 'الوصف المختصر',
    'owner.saveAsset': 'حفظ ملف المعاينة',
    'owner.savedAsset': 'تم حفظ ملف المعاينة.',
    'owner.deletedAsset': 'تمت إزالة ملف المعاينة.',
    'owner.loadingSettings': 'جارٍ تحميل إعدادات المتجر…',
    'owner.settingsTitle': 'إعدادات الواجهة والأمان',
    'owner.settingsSub': 'تخصيص نصوص المتجر بالعربية والإنجليزية والكوردية ومعلومات التواصل وكلمة المرور.',
    'owner.brandNamesHeading': 'هوية المتجر',
    'owner.storeName': 'اسم المتجر (English)',
    'owner.storeNameAr': 'الاسم بالعربية',
    'owner.storeNameKu': 'الاسم بالكوردية (کوردی)',
    'owner.heroTitleEn': 'عنوان العرض الرئيسي (English)',
    'owner.heroTitleAr': 'عنوان العرض الرئيسي (العربية)',
    'owner.heroTitleKu': 'عنوان العرض الرئيسي (کوردی)',
    'owner.taglineEn': 'نبذة المتجر (English)',
    'owner.taglineAr': 'نبذة المتجر (العربية)',
    'owner.taglineKu': 'نبذة المتجر (کوردی)',
    'owner.heroSubEn': 'الوصف التعريفي (English)',
    'owner.heroSubAr': 'الوصف التعريفي (العربية)',
    'owner.heroSubKu': 'الوصف التعريفي (کوردی)',
    'owner.locationEn': 'عنوان المتجر (English)',
    'owner.locationAr': 'عنوان المتجر (العربية)',
    'owner.locationKu': 'عنوان المتجر (کوردی)',
    'owner.deliveryEn': 'ملاحظة التوصيل (English)',
    'owner.deliveryAr': 'ملاحظة التوصيل (العربية)',
    'owner.deliveryKu': 'ملاحظة التوصيل (کوردی)',
    'owner.phones': 'أرقام الهاتف (مفصولة بفاصلة)',
    'owner.whatsapp': 'رقم واتساب',
    'owner.orderEmail': 'بريد إشعارات الطلبات',
    'owner.saveSettings': 'حفظ إعدادات المتجر',
    'owner.savedSettings': 'تم تحديث إعدادات المتجر.',
    'owner.securityTitle': 'أمان كلمة مرور المالك',
    'owner.currentPass': 'كلمة المرور الحالية',
    'owner.newPass': 'كلمة المرور الجديدة (8 أحرف على الأقل)',
    'owner.updatePass': 'تحديث كلمة المرور',
    'owner.passUpdated': 'تم تحديث كلمة المرور بنجاح.',
    'owner.errPassFields': 'أدخل كلمة المرور الحالية والجديدة (8 أحرف فأكثر).',

    // Retail & Bookkeeping Tabs (Arabic)
    'owner.tabRestock': 'التوريد والمشتريات',
    'owner.tabSuppliers': 'الموردون',
    'owner.tabExpenses': 'المصروفات',
    'owner.tabAccounting': 'المحاسبة والدفاتر',
    'owner.tabReturns': 'المرتجعات والفحص',
    'owner.tabAlerts': 'تنبيهات المخزون',
    'owner.tabReports': 'التقارير',

    // Date Presets
    'owner.dateToday': 'اليوم',
    'owner.dateYesterday': 'أمس',
    'owner.dateLast7': 'آخر 7 أيام',
    'owner.dateThisMonth': 'هذا الشهر',
    'owner.dateLastMonth': 'الشهر الماضي',
    'owner.dateCustom': 'نطاق مخصص',
    'owner.dateAll': 'الكل',
    'owner.dateFrom': 'من',
    'owner.dateTo': 'إلى',
    'owner.applyFilter': 'تطبيق',

    // 18 Overview KPIs & Feeds
    'owner.kpiSalesToday': 'مبيعات اليوم',
    'owner.kpiSalesMonth': 'مبيعات هذا الشهر',
    'owner.kpiTotalPurchases': 'إجمالي المشتريات',
    'owner.kpiTotalExpenses': 'إجمالي المصروفات',
    'owner.kpiGrossProfit': 'إجمالي الربح',
    'owner.kpiNetProfit': 'صافي الربح',
    'owner.kpiInventoryValue': 'قيمة المخزون',
    'owner.kpiNumProducts': 'المنتجات النشطة',
    'owner.kpiUnitsInStock': 'الوحدات الفعلية',
    'owner.kpiLowStockProds': 'منخفض المخزون',
    'owner.kpiOutOfStockProds': 'نافد من المخزون',
    'owner.kpiIncomingStock': 'مخزون قادم',
    'owner.kpiOutstandingSuppliers': 'مستحقات الموردين',
    'owner.kpiOutstandingCustomers': 'ذمم العملاء',
    'owner.feedRecentOrders': 'أحدث الطلبات',
    'owner.feedRecentPurchases': 'أحدث المشتريات',
    'owner.feedRecentExpenses': 'أحدث المصروفات',
    'owner.feedRecentMovements': 'أحدث حركات المخزون',

    // Product Extended Fields & CSV
    'owner.fieldBarcode': 'الباركود',
    'owner.fieldBrand': 'العلامة التجارية',
    'owner.fieldMinStock': 'الحد الأدنى للمخزون',
    'owner.fieldDiscount': 'الخصم %',
    'owner.flagFeatured': 'مميز',
    'owner.flagNewArrival': 'وصل حديثاً',
    'owner.genSkuBarcode': 'توليد SKU وباركود',
    'owner.exportCsv': 'تصدير CSV',
    'owner.importCsv': 'استيراد CSV',
    'owner.archiveBtn': 'أرشفة',
    'owner.archivedProduct': 'تمت أرشفة المنتج بأمان مع حفظ السجل المالي.',

    // Inventory 6 Buckets & 11 Movement Types
    'owner.bucketOnHand': 'المخزون الفعلي',
    'owner.bucketAvailable': 'المتاح للبيع',
    'owner.bucketReserved': 'محجوز',
    'owner.bucketIncoming': 'قادم',
    'owner.bucketDamaged': 'تالف',
    'owner.bucketReturned': 'قيد الفحص',
    'owner.invRecordMovement': 'تسجيل حركة مخزون',
    'owner.invLedgerTitle': 'سجل حركات المخزون',
    'owner.movReason': 'السبب / ملاحظة',
    'owner.movQty': 'الكمية',
    'owner.movLocation': 'الموقع / الفرع',
    'owner.movVariant': 'خيار المنتج',
    'owner.movType': 'نوع الحركة',
    'owner.mov_initial_stock': 'رصيد افتتاحي',
    'owner.mov_purchase_received': 'استلام توريد',
    'owner.mov_sale': 'بيع',
    'owner.mov_customer_return': 'مرتجع عميل',
    'owner.mov_supplier_return': 'مرتجع لمورد',
    'owner.mov_manual_increase': 'زيادة يدوية',
    'owner.mov_manual_decrease': 'نقص يدوي',
    'owner.mov_damaged_goods': 'بضاعة تالفة',
    'owner.mov_lost_stolen': 'مفقود / مسروق',
    'owner.mov_stock_correction': 'تصحيح جرد',
    'owner.mov_location_transfer': 'نقل بين المواقع',
    'owner.movSaved': 'تم تسجيل حركة المخزون في السجل غير القابل للتعديل.',

    // Restock & Purchase Orders
    'owner.poTitle': 'إعادة التوريد وأوامر الشراء',
    'owner.poSub': 'لا يزداد المخزون المتاح إلا عند استلام الكميات وتأكيدها فعلياً.',
    'owner.poNew': '+ أمر شراء جديد',
    'owner.poSupplier': 'المورد',
    'owner.poCurrency': 'العملة',
    'owner.poRate': 'سعر الصرف',
    'owner.poShipping': 'أجور الشحن',
    'owner.poOtherFees': 'رسوم إضافية',
    'owner.poExpected': 'تاريخ التسليم المتوقع',
    'owner.poInvoiceNo': 'رقم فاتورة المورد',
    'owner.poSaveDraft': 'حفظ كمسودة',
    'owner.poSaveOrdered': 'إرسال كطلب مؤكد',
    'owner.poMarkOrdered': 'اعتماد كطلبية',
    'owner.poReceiveBtn': 'استلام الشحنة',
    'owner.poPayBtn': 'تسجيل دفعة',
    'owner.poCancelBtn': 'إلغاء الطلب',
    'owner.poInlineNewProd': '+ إضافة منتج جديد بالكامل داخل أمر الشراء',
    'owner.poStatus_draft': 'مسودة',
    'owner.poStatus_ordered': 'مطلوب',
    'owner.poStatus_partially_received': 'مستلم جزئياً',
    'owner.poStatus_received': 'تم الاستلام',
    'owner.poStatus_cancelled': 'ملغي',
    'owner.poGoodQty': 'كمية سليمة',
    'owner.poDamagedQty': 'تالف',
    'owner.poMissingQty': 'مفقود',
    'owner.poConfirmReceive': 'تأكيد الاستلام وإدخال المخزون',
    'owner.poCreated': 'تم حفظ أمر الشراء.',
    'owner.poReceivedToast': 'تم استلام الكميات وتحديث المخزون والتكلفة.',

    // Suppliers
    'owner.supTitle': 'دليل الموردين',
    'owner.supSub': 'إدارة الموردين وسجل المشتريات والأرصدة المستحقة.',
    'owner.supNew': '+ إضافة مورد',
    'owner.supName': 'اسم المورد',
    'owner.supCompany': 'اسم الشركة',
    'owner.supContact': 'الشخص المسؤول',
    'owner.supPhone': 'الهاتف',
    'owner.supEmail': 'البريد الإلكتروني',
    'owner.supAddress': 'العنوان',
    'owner.supTerms': 'شروط الدفع',
    'owner.supPurchases': 'المشتريات',
    'owner.supPaid': 'المدفوع',
    'owner.supBalance': 'الرصيد المتبقي',
    'owner.supSaved': 'تم حفظ بيانات المورد.',

    // Orders & POS
    'owner.posNewOrder': '+ بيع مباشر / نقطة بيع',
    'owner.ordCollectPay': 'تحصيل دفعة',
    'owner.ordPaid': 'مدفوع',
    'owner.ordUnpaid': 'غير مدفوع',
    'owner.ordPartial': 'مدفوع جزئياً',

    // Expenses
    'owner.expTitle': 'المصروفات التشغيلية',
    'owner.expSub': 'تسجيل مصروفات المتجر بعملات متعددة مع الإيصالات وسجل التدقيق.',
    'owner.expNew': '+ تسجيل مصروف',
    'owner.expCategory': 'الفئة',
    'owner.expAmount': 'المبلغ',
    'owner.expPayee': 'المستفيد',
    'owner.expReceipt': 'إرفاق إيصال',
    'owner.expVoid': 'إلغاء (قيد عكسي)',
    'owner.expVoided': 'تم إلغاء المصروف بقيد عكسي دون حذف السجل.',
    'owner.expSaved': 'تم تسجيل المصروف في الدفتر.',
    'owner.expCat_rent': 'إيجار',
    'owner.expCat_salaries': 'رواتب',
    'owner.expCat_electricity': 'كهرباء ومولد',
    'owner.expCat_internet': 'إنترنت واتصالات',
    'owner.expCat_packaging': 'تغليف',
    'owner.expCat_delivery': 'توصيل',
    'owner.expCat_advertising': 'إعلانات وتسويق',
    'owner.expCat_maintenance': 'صيانة',
    'owner.expCat_transportation': 'نقل ومواصلات',
    'owner.expCat_other': 'أخرى',

    // Accounting & Multi-Currency
    'owner.accTitle': 'المحاسبة والقيود المزدوجة',
    'owner.accSub': 'شجرة الحسابات والقيود المتوازنة وأسعار الصرف التاريخية.',
    'owner.accAccounts': 'دليل الحسابات',
    'owner.accJournal': 'قيود اليومية (المدين = الدائن)',
    'owner.accNewAccount': '+ حساب جديد',
    'owner.accManualEntry': '+ قيد يومية يدوي',
    'owner.accDebit': 'الحساب المدين',
    'owner.accCredit': 'الحساب الدائن',
    'owner.accRateTitle': 'سعر الصرف (1 دولار ← دينار)',
    'owner.accSaveRate': 'حفظ السعر',
    'owner.accPolicyTitle': 'سياسة المحاسبة والطلبات',
    'owner.accCosting': 'طريقة تقييم المخزون',
    'owner.accOrderPolicy': 'سياسة حجز الطلبات',

    // Returns & Inspection
    'owner.retTitle': 'المرتجعات والاستبدال والفحص',
    'owner.retSub': 'تخضع المرتجعات للفحص قبل إعادتها للمخزون المتاح أو عزلها كتالف.',
    'owner.retNew': '+ تسجيل مرتجع / استبدال',
    'owner.retInspectSellable': 'اعتماد صالح للبيع',
    'owner.retInspectDamaged': 'تحويل إلى التالف',
    'owner.ret_customer_return': 'مرتجع عميل',
    'owner.ret_exchange': 'استبدال',
    'owner.ret_supplier_return': 'مرتجع لمورد',
    'owner.ret_awaiting_inspection': 'بانتظار الفحص',
    'owner.ret_completed': 'مكتمل',

    // Alerts
    'owner.alertsTitle': 'تنبيهات المخزون وإعادة الطلب',
    'owner.alertsSub': 'متابعة النقص والنفاد والأصناف السريعة والبطيئة والكميات القادمة.',
    'owner.alertCreateDraftPo': 'إنشاء مسودة شراء',

    // Reports
    'owner.repTitle': 'التقارير المالية والإدارية',
    'owner.repSub': 'تقارير مفلترة مبنية على القيود الفعلية مع التصدير إلى CSV و PDF.',
    'owner.repExportCsv': 'تنزيل CSV',
    'owner.repExportPdf': 'تنزيل PDF',
    'owner.repType': 'نوع التقرير',
    'owner.rep_profit_loss': 'قائمة الأرباح والخسائر',
    'owner.rep_cash_flow': 'قائمة التدفقات النقدية',
    'owner.rep_trial_balance': 'ميزان المراجعة (مدين = دائن)',
    'owner.rep_balance_sheet': 'ملخص الميزانية العمومية',
    'owner.rep_inventory_valuation': 'تقييم المخزون (المتوسط المرجح)',
    'owner.rep_daily_sales': 'تقرير المبيعات اليومي',
    'owner.rep_weekly_sales': 'تقرير المبيعات الأسبوعي',
    'owner.rep_monthly_sales': 'تقرير المبيعات الشهري',
    'owner.rep_annual_sales': 'تقرير المبيعات السنوي',
    'owner.rep_purchases': 'تقرير المشتريات',
    'owner.rep_supplier_history': 'سجل مشتريات الموردين',
    'owner.rep_outstanding_suppliers': 'ذمم الموردين المستحقة',
    'owner.rep_expenses': 'تقرير المصروفات',
    'owner.rep_inventory_movements': 'سجل حركات المخزون',
    'owner.rep_stock_adjustments': 'تدقيق تسويات المخزون',
    'owner.rep_damaged_goods': 'البضاعة التالفة وقيد الفحص',
    'owner.rep_low_stock': 'تقرير نقص المخزون',
    'owner.rep_out_of_stock': 'تقرير نفاد المخزون',
    'owner.rep_best_selling': 'المنتجات الأكثر مبيعاً',
    'owner.rep_fast_moving': 'المنتجات سريعة الحركة',
    'owner.rep_slow_moving': 'المخزون بطيء الحركة',
    'owner.rep_profit_by_product': 'الربحية حسب المنتج',
    'owner.rep_profit_by_category': 'الربحية حسب الفئة',
    'owner.rep_customer_balances': 'أرصدة العملاء والمستحقات',
    'owner.rep_returns_refunds': 'تقرير المرتجعات والاستردادات',

    // Platform Super Admin (/platform)
    'platform.authEyebrow': 'إدارة منصة هايسن',
    'platform.authTitle': 'لوحة المدير العام للمنصة',
    'platform.authSubtitle': 'سجّل الدخول بحساب مدير المنصة المخوّل لإنشاء وتفعيل أو إيقاف حسابات المتاجر المستقلة.',
    'platform.loadingFirebase': 'جارٍ تحميل نظام المصادقة…',
    'platform.signInGoogle': 'تسجيل الدخول بحساب جوجل للمدير',
    'platform.accessDeniedTitle': 'تم رفض الوصول — {email}',
    'platform.accessDeniedBody': 'هذا الحساب غير مسجل كمدير عام لمنصة هايسن. المصادقة متاحة لمديري المنصة المخوّلين فقط.',
    'platform.tryAnother': 'تجربة حساب آخر',
    'platform.topbarSub': 'المدير العام للمنصة',
    'platform.signedInAs': 'مسجل الدخول باسم {email}',
    'platform.directoryTitle': 'التحكم بالمنصة وحسابات المتاجر',
    'platform.directorySub': 'أنشئ متاجر مستقلة، عيّن بيانات دخول خاصة بكل مالك، وأدر حالة تفعيل المتاجر.',
    'platform.newShopBtn': '+ تسجيل متجر جديد',
    'platform.kpiTotalShops': 'المتاجر المسجلة',
    'platform.kpiActiveShops': 'المتاجر النشطة',
    'platform.kpiSuspendedShops': 'المتاجر الموقوفة',
    'platform.kpiProducts': 'إجمالي المنتجات',
    'platform.kpiOrders': 'إجمالي الطلبات',
    'platform.kpiGmv': 'إجمالي قيمة المبيعات',
    'platform.noShopsYet': 'لا توجد متاجر مسجلة بعد.',
    'platform.shopMeta': '/s/{slug} · {products} منتج · {orders} طلب · {accounts} حساب مالك',
    'platform.openStore': 'فتح المتجر ↗',
    'platform.ownerLogins': 'حسابات المالك',
    'platform.suspend': 'إيقاف',
    'platform.activate': 'تفعيل',
    'platform.auditTitle': 'سجل تدقيق المنصة',
    'platform.noAudit': 'لا توجد سجلات أحداث بعد.',
    'platform.createShopTitle': 'تسجيل متجر أزياء جديد',
    'platform.createShopSub': 'ينشئ واجهة معزولة (/s/slug) وأقسام افتراضية وحساب دخول خاص بمالك المتجر.',
    'platform.shopName': 'اسم المتجر *',
    'platform.shopSlug': 'الرابط المختصر Slug *',
    'platform.shopArabicName': 'الاسم العربي / الكوردي',
    'platform.shopCity': 'عنوان المتجر / المدينة',
    'platform.shopWhatsapp': 'رقم واتساب',
    'platform.shopOwnerUser': 'اسم مستخدم المالك المبدئي *',
    'platform.shopOwnerPass': 'كلمة مرور المالك المبدئية *',
    'platform.createShopBtn': 'إنشاء وتفعيل المتجر',
    'platform.shopCreated': 'تم إنشاء وتفعيل المتجر "{name}".',
    'platform.errCreateShop': 'أكمل اسم المتجر والرابط واسم المستخدم وكلمة المرور (8 أحرف فأكثر).',
    'platform.ownersTitle': 'بيانات دخول المالك — {name}',
    'platform.ownersSub': 'الحسابات الحالية لمتجر /s/{slug}. تُحفظ كلمات المرور مشفرة بشكل آمن.',
    'platform.ownersNone': 'لا توجد حسابات مالك بعد.',
    'platform.addOwnerHeading': 'إنشاء / إعادة تعيين حساب مالك',
    'platform.newOwnerUser': 'اسم المستخدم *',
    'platform.newOwnerDisplay': 'الاسم الظاهر',
    'platform.newOwnerPass': 'كلمة المرور (8 أحرف على الأقل) *',
    'platform.saveOwnerBtn': 'حفظ حساب المالك',
    'platform.ownerSaved': 'تم حفظ حساب المالك.',
    'platform.errOwnerReq': 'اسم المستخدم وكلمة المرور (8 أحرف فأكثر) مطلوبة.'
  },

  ku: {
    // Common
    'lang.label': 'زمان',
    'common.close': 'داخستن',
    'common.cancel': 'پاشگەزبوونەوە',
    'common.save': 'پاشەکەوتکردن',
    'common.saving': 'پاشەکەوت دەکرێت...',
    'common.delete': 'سڕینەوە',
    'common.edit': 'دەستکاری',
    'common.add': 'زیادکردن',
    'common.loading': 'باردەکرێت...',
    'common.all': 'هەمووی',
    'common.search': 'گەڕان',
    'common.backToStorefront': '→ گەڕانەوە بۆ فرۆشگا',
    'common.signOut': 'چوونەدەرەوە',
    'common.menu': 'مێنوو',
    'common.refresh': 'نوێکردنەوە',
    'common.oneSize': 'یەک قەبارە',
    'common.standard': 'ستاندارد',
    'common.inStock': 'بەردەستە',
    'common.outOfStock': 'لە کۆگا نەماوە',
    'common.soldOut': 'نەماوە',
    'common.available': 'بەردەست',
    'common.left': '{qty} ماوە',
    'common.piece': 'پارچە',
    'common.pieces': 'پارچە',
    'common.itemsCount': '{count} پارچە',
    'common.piecesCount': '{count} پارچە',
    'common.variantCount': '{count} جۆر',
    'common.selected': 'هەڵبژێردراو',
    'common.select': 'هەڵبژاردن',
    'common.retry': 'هەوڵدانەوە',

    // Header & Storefront Navigation
    'nav.runway': 'نمایش',
    'nav.catalog': 'کەتەلۆگ',
    'nav.stores': 'فرۆشگاکان',
    'nav.ownerPortal': 'پۆرتاڵی خاوەن فرۆشگا',
    'nav.replayIntro': 'دووبارەکردنەوەی پێشەکی',
    'nav.replayIntroTitle': 'دووبارە بینینی پێشەکی سینەمایی',
    'nav.bag': 'جانتا',
    'nav.openBag': 'کردنەوەی جانتا',
    'nav.settings': 'ڕێکخستنەکان',

    // Showroom Settings Dialog
    'settings.title': 'ڕێکخستنەکانی پیشانگا',
    'settings.languageTitle': 'هەڵبژاردنی زمان',
    'settings.languageDesc': 'زمانی پەسەندکراوی خۆت بۆ پیشاندانی پیشانگا هەڵبژێرە.',
    'settings.accessTitle': 'چوونەژوورەوەی فرۆشگا و پلاتفۆرم',
    'settings.ownerLogin': 'چوونەژوورەوەی خاوەن فرۆشگا',
    'settings.ownerLoginDesc': 'بە تایبەتی بچۆ ژوورەوە بۆ بەڕێوەبردنی کەتەلۆگ، کۆگا و داواکارییەکانت.',
    'settings.platformLogin': 'چوونەژوورەوەی بەڕێوەبەری گشتی پلاتفۆرم',
    'settings.platformLoginDesc': 'دڵنیاکردنەوەی پارێزراوی بەڕێوەبەری گشتی بۆ فرۆشگا تۆمارکراوەکان.',
    'settings.securityNote': 'هەموو پانێڵەکانی بەڕێوەبردن پێش پیشاندانی هەر زانیارییەک پێویستیان بە چوونەژوورەوەی دڵنیاکراو هەیە.',

    // Cinematic Intro
    'intro.aria': 'ئەزموونی کردنەوەی پۆشاکی پیاوانی هایسن',
    'intro.eyebrow': 'مەنسوور · بەغدا',
    'intro.tagline': 'پیشانگای پۆشاکی کاژواڵ و زستانەی پیاوان',
    'intro.skip': 'پەڕاندنی پێشەکی',

    // Storefront Directory & Banners
    'store.unavailableBanner': 'ئەم فرۆشگایە ({slug}) لە ئێستادا بەردەست نییە یان ڕاگیراوە.',
    'store.viewActiveShops': 'پیشاندانی فرۆشگا چالاکەکان',
    'store.directoryEyebrow': 'فرۆشگاکانی هایسن',
    'store.directoryTitle': 'فرۆشگاکان و ماڵەکانی فاشن',
    'store.directoryDesc': 'فرۆشگایەک هەڵبژێرە بۆ بینینی کۆڵێکشن و نمایشە وەرزییەکانی.',
    'store.flagshipBadge': 'فرۆشگای سەرەکی',
    'store.visitStorefront': 'سەردانی فرۆشگا ←',
    'store.ownerPortalBtn': 'پۆرتاڵی خاوەن فرۆشگا ←',
    'store.platformAdminBtn': 'بەڕێوەبەری گشتی پلاتفۆرم ←',
    'store.noneActive': 'لە ئێستادا هیچ فرۆشگایەکی چالاک بەردەست نییە.',
    'store.unableToLoadStores': 'نەتوانرا لیستی فرۆشگا تۆمارکراوەکان باربکرێت.',

    // Runway Hero & Carousel
    'runway.prev': 'شێوازی پێشوو',
    'runway.next': 'شێوازی دواتر',
    'runway.counter': 'شێوازی {n} لە {total}',
    'runway.openInspector': 'کردنەوەی پیشاندەری پڕشاشە',
    'runway.customizeLook': 'دەستکاریکردنی شێواز',
    'runway.shopThisLook': 'ئەم شێوازە بکڕە',
    'runway.shopTotal': 'ئەم شێوازە بکڕە ({price})',
    'runway.noPublishedOutfits': 'کۆڵێکشنی وەرزی بەمزووانە دێت',
    'runway.noPublishedDesc': 'ستایلە وەرزییەکان و شێوازە هەڵبژێردراوەکان بۆ ئەم کۆڵێکشنە بەمزووانە دادەنرێن.',
    'runway.openOwnerPortal': 'کردنەوەی پۆرتاڵی خاوەن فرۆشگا',
    'runway.selectedLookPieces': 'ئەم شێوازە {count} پارچە لە HAISEN | هايسن لەخۆدەگرێت.',
    'runway.tapHotspots': 'کرتە لە هەر خاڵێکی ژمارەدار بکە لەسەر مۆدێلەکە بۆ بینینی جلەکان یان زیادکردنیان بۆ جانتا.',
    'runway.modelTag': 'مۆدێلی 0{num}',
    'runway.viewPrefix': 'بینین',
    'runway.viewLabel': 'بینینی {name}',
    'runway.selected': 'هەڵبژێردرا',
    'runway.select': 'هەڵبژێرە',
    'runway.quickPickerHint': 'قەبارە یان ڕەنگێکی تر هەڵبژێرە پێش زیادکردن',
    'runway.addAll': 'هەموو {count} پارچەکە زیاد بکە — {total}',
    'runway.addedAll': '{count} پارچە خرایە ناو جانتا ✓',
    'runway.itemAdded': 'زیادکرا!',

    // Catalog Explorer
    'catalog.eyebrow': 'تەواوی کۆڵێکشنەکە',
    'catalog.title': 'کۆڵێکشنی تەواوی هایسن',
    'catalog.searchPlaceholder': 'بگەڕێ بۆ چاکەت، بلوز، جینز، پێڵاو، کاتژمێر…',
    'catalog.searchAria': 'گەڕان لە کەتەلۆگی هایسن',
    'catalog.sortAria': 'ڕیزکردنی بەرهەمەکان',
    'catalog.sortFeatured': 'ڕیزکردن: هەڵبژێردراو',
    'catalog.sortPriceAsc': 'نرخ: کەمترین بۆ زۆرترین',
    'catalog.sortPriceDesc': 'نرخ: زۆرترین بۆ کەمترین',
    'catalog.sortNameAsc': 'ناو: ئەلفبێ',
    'catalog.showing': 'پیشاندانی {count} لە {total} پارچە — پۆشاکی زستانە و کاژواڵی پیاوان · بەغدا، عێراق.',
    'catalog.emptyTitle': 'هیچ پارچەیەک بۆ “{query}” نەدۆزرایەوە.',
    'catalog.emptyNoQuery': 'هیچ پارچەیەک لەم بەشەدا نییە.',
    'catalog.resetFilters': 'سڕینەوەی فلتەرەکان',
    'catalog.viewSizes': 'بینین و هەڵبژاردنی قەبارە',
    'catalog.skuLabel': 'کۆد {sku}',
    'catalog.colorCount': '{count} ڕەنگ',
    'catalog.sizeCount': '{count} قەبارە',

    // Product Quick-View Modal
    'pd.sku': 'کۆدی بەرهەم: {sku}',
    'pd.categoryFallback': 'پۆشاکی پیاوان',
    'pd.selectColor': 'ڕەنگ هەڵبژێرە:',
    'pd.selectSize': 'قەبارە هەڵبژێرە:',
    'pd.addToBag': 'بیخە ناو جانتا — {price}',
    'pd.unavailableVariant': 'ئەم جۆرە بەردەست نییە',
    'pd.addedToBag': 'خرایە ناو جانتا ✓',

    // Styling Bag & Checkout
    'bag.title': 'جانتای کڕین',
    'bag.empty': 'جانتای کڕینەکەت بەتاڵە.',
    'bag.emptyHint': 'بۆ دەستپێکردن هەر پارچەیەک لە کەتەلۆگ یان نمایشەکە هەڵبژێرە.',
    'bag.remove': 'لابردن',
    'bag.total': 'کۆی گشتی ({count} {unit})',
    'bag.totalUnitSingle': 'پارچە',
    'bag.totalUnitPlural': 'پارچە',
    'bag.shippingTitle': 'زانیاری گەیاندن لە عێراق',
    'bag.fullName': 'ناوی تەواو *',
    'bag.fullNamePlaceholder': 'نموونە: مستەفا ئەلمەنسووری',
    'bag.phone': 'ژمارەی مۆبایل / واتساپ *',
    'bag.phonePlaceholder': '077x xxx xxxx',
    'bag.gov': 'پارێزگا *',
    'bag.govSelect': 'پارێزگا هەڵبژێرە...',
    'bag.city': 'قەزا / شار *',
    'bag.cityPlaceholder': 'نموونە: مەنسوور، سەنتەری هەولێر، دهۆک...',
    'bag.address': 'شەقام / نزیکترین نیشانە *',
    'bag.addressPlaceholder': 'نزیکترین شوێنی ناسراو یان شەقام',
    'bag.notes': 'تێبینی داواکاری (ئارەزوومەندانە)',
    'bag.notesPlaceholder': 'کاتی گونجاوی گەیاندن یان تێبینی قەبارە',
    'bag.deliverySummary': 'پارەدان لە کاتی گەیاندندا بۆ هەموو ١٩ پارێزگاکەی عێراق بەردەستە (بەغدا، دهۆک، هەولێر، بەسڕە، مووسڵ و هتد).',
    'bag.submitOrder': 'دڵنیاکردنەوەی داواکاری',
    'bag.submittingOrder': 'داواکاری دەنێردرێت…',
    'bag.whatsappOrder': 'داواکردن لە ڕێگەی واتساپ',
    'bag.errEmpty': 'جانتای کڕینەکەت بەتاڵە.',
    'bag.errFullName': 'تکایە ناوی تەواوت بنووسە.',
    'bag.errPhone': 'تکایە ژمارەیەکی مۆبایلی عێراقی دروست بنووسە (بەلایەنی کەم 9 ژمارە).',
    'bag.errGov': 'تکایە پارێزگا هەڵبژێرە.',
    'bag.errCity': 'تکایە ناوچە یان شار بنووسە.',
    'bag.errAddress': 'تکایە ناونیشان یان نزیکترین نیشانە بنووسە.',
    'bag.waHeader': 'داواکاری نوێ لە {store}:',
    'bag.waTotal': 'کۆی گشتی: {total}',
    'bag.waCustomer': 'کڕیار: {name}',
    'bag.waPhone': 'تەلەفۆن: {phone}',
    'bag.waAddress': 'ناونیشان: {city}، {gov} — {address}',
    'bag.waNotes': 'تێبینی: {notes}',

    // Order Confirmation Modal
    'conf.title': 'داواکاری دڵنیاکرایەوە',
    'conf.emailSent': 'پوختەی پسوولە بۆ تیمی فرۆشگا نێردرا.',
    'conf.recorded': 'داواکارییەکەت بە سەرکەوتوویی لە {store} تۆمارکرا.',
    'conf.orderNo': 'ژمارەی داواکاری',
    'conf.baghdadTime': 'کاتی بەغدا',
    'conf.recipient': 'وەرگر',
    'conf.phone': 'تەلەفۆن',
    'conf.destination': 'ناونیشان',
    'conf.itemsOrdered': 'پارچە داواکراوەکان',
    'conf.totalDue': 'بڕی پارەی پێویست لە کاتی گەیاندن',
    'conf.continue': 'بەردەوامبوون لە گەڕان',

    // Customize Look Modal
    'cz.eyebrow': 'ستۆدیۆی ڕێکخستنی ستایل',
    'cz.title': 'دەستکاریکردنی {name}',
    'cz.modelChip': 'مۆدێل {code}',
    'cz.closeAria': 'داخستنی ستۆدیۆی دەستکاریکردن',
    'cz.previewNotice': 'جلە هەڵبژێردراوەکە بە وردی لەسەر مۆدێلەکە دەردەکەوێت کاتێک بەردەست بێت. گۆڕینی ڕەنگ پارچەکانی تر ناگۆڕێت.',
    'cz.frameFull': 'تەواوی ستایل',
    'cz.frameUpper': 'بەشی سەرەوە',
    'cz.frameLower': 'خوارەوە و پێڵاو',
    'cz.reset': 'سەرلەنوێ دانان',
    'cz.swapModel': 'گۆڕینی مۆدێل:',
    'cz.tabsAria': 'بەشی پۆشاک',
    'cz.cat.outerwear': 'چاکەت و پاڵتۆ',
    'cz.cat.tops': 'کراس و بلوز',
    'cz.cat.pants': 'پانتۆڵ و جینز',
    'cz.cat.shoes': 'پێڵاو و بۆت',
    'cz.cat.accessories': 'ئیکسسوارات',
    'cz.slot.outerwear': 'چاکەت / پاڵتۆ',
    'cz.slot.top': 'بلوز / تیشێرت',
    'cz.slot.pants': 'پانتۆڵ / جینز',
    'cz.slot.shoes': 'پێڵاو / بۆت',
    'cz.slot.eyewear': 'چاویلکە',
    'cz.slot.bag': 'جانتا',
    'cz.slot.belt': 'قایش / زنجیر',
    'cz.slot.watch': 'کاتژمێر',
    'cz.slotEmpty': 'هەڵنەبژێردراوە',
    'cz.clearSlot': 'لابردنی {slot}',
    'cz.noMatches': 'هیچ پارچەیەک لەم بەشەدا نییە.',
    'cz.wearingOnModel': 'ئێستا مۆدێل لەبەریەتی',
    'cz.modelRenderReady': 'وێنەی سەر مۆدێل ئامادەیە',
    'cz.garmentNotFitted': 'تەنها وێنەی جلەکە — هێشتا لەسەر ئەم مۆدێلە نییە',
    'cz.currentModelLook': 'پارچەی بنەڕەتی {code}',
    'cz.onModelReady': 'لەسەر مۆدێل ئامادەیە',
    'cz.studioPhotoOnly': 'وێنەی ستۆدیۆی پارچەکە',
    'cz.swatchTitle': 'هەڵبژاردنی {color} — {state}',
    'cz.swatchAvailableOnModel': 'لەسەر مۆدێل بەردەستە',
    'cz.swatchGarmentViewOnly': 'تەنها وێنەی ستۆدیۆ',
    'cz.sizeLabel': 'قەبارە:',
    'cz.colorTagPrefix': 'ڕەنگ: ',
    'cz.sizeTagPrefix': 'قەبارە: ',
    'cz.soldOutTag': 'نەماوە',
    'cz.onModelBadge': 'وێنەی ڕاستەقینە لەسەر مۆدێل',
    'cz.garmentOnlyBadge': 'تەنها وێنەی ستۆدیۆی جلەکە',
    'cz.nonWearableHint': 'پیشاندانەکە بە پاکی دەمێنێتەوە تا وێنەی سەر مۆدێل دادەنرێت — هەڵبژاردن بۆ کڕین بە تەواوی کارایە.',
    'cz.noModelRenderHint': 'وێنەی مۆدێل بۆ ئەم ڕەنگە هێشتا بڵاونەکراوەتەوە — هەڵبژاردن و جانتای کڕینت نوێکراوەتەوە.',
    'cz.garmentOnlyReasonLabel': 'چاوەڕوانی وێنەی سەر مۆدێل:',
    'cz.garmentOnlyReasonBody': 'وێنەی ڕاستەقینەی ستۆدیۆی پارچەکە نیشان دەدرێت بەبێ دانانی دەستکرد لەسەر {model}. هەڵبژاردنەکەت ({name}، {color}، قەبارە {size}) بۆ کڕین بە تەواوی کارایە.',
    'cz.currentStage': 'ستایلی ئێستای مۆدێل',
    'cz.summaryLine': '{count} {unit} · کۆی گشتی {total}',
    'cz.addOutfitBtn': 'ستایلە دەستکاریکراوەکە بخە ناو جانتا — {total}',
    'cz.addOutfitDone': '{count} پارچەی دەستکاریکراو خرایە ناو جانتا ✓',
    'cz.emptyOutfitErr': 'بەلایەنی کەم پارچەیەک هەڵبژێرە بۆ زیادکردن بۆ جانتا.',
    'cz.soldOutOutfitErr': 'ئەم ڕەنگ یان قەبارەیە لە کۆگا نەماوە. تکایە جۆرێکی تر هەڵبژێرە.',
    'cz.soldOutModal': 'نەماوە ({color})',

    // Portals Shared
    'portal.loading': 'باردەکرێت…',
    'portal.requestFailed': 'داواکاری سەرکەوتوو نەبوو ({status})',
    'portal.statusActive': 'چالاک',
    'portal.statusSuspended': 'ڕاگیراو',
    'portal.statusPending': 'چاوەڕوانی پەسەندکردن',
    'portal.orderPending': 'چاوەڕوان',
    'portal.orderConfirmed': 'دڵنیاکراو',
    'portal.orderProcessing': 'ئامادەکردن',
    'portal.orderShipped': 'نێردرا',
    'portal.orderDispatched': 'نێردرا',
    'portal.orderDelivered': 'گەیشت',
    'portal.orderCancelled': 'هەڵوەشاوەتەوە',

    // Owner Portal (/owner)
    'owner.authEyebrow': 'پلاتفۆرمی فرەفرۆشگای هایسن',
    'owner.authTitle': 'پۆرتاڵی خاوەن فرۆشگا',
    'owner.authSubtitle': 'بە هەژماری تایبەتی فرۆشگاکەت بچۆ ژوورەوە بۆ بەڕێوەبردنی بەرهەم و کۆگا و داواکاری و نمایشەکان.',
    'owner.username': 'ناوی بەکارهێنەر',
    'owner.usernamePlaceholder': 'نموونە: haisen1',
    'owner.password': 'وشەی نهێنی',
    'owner.signIn': 'چوونەژوورەوە بۆ فرۆشگا',
    'owner.signingIn': 'چوونەژوورەوە…',
    'owner.backToShowroom': '→ گەڕانەوە بۆ پیشانگا',
    'owner.missingCreds': 'ناوی بەکارهێنەر و وشەی نهێنی بنووسە.',
    'owner.invalidCreds': 'ناوی بەکارهێنەر یان وشەی نهێنی هەڵەیە.',
    'owner.topbarLabel': 'پۆرتاڵی خاوەن',
    'owner.viewStorefront': 'بینینی فرۆشگای ڕاستەوخۆ ↗',
    'owner.tabOverview': 'پوختە',
    'owner.tabProducts': 'بەرهەمەکان',
    'owner.tabInventory': 'خشتەی کۆگا',
    'owner.tabOrders': 'داواکارییەکان',
    'owner.tabCustomers': 'کڕیاران',
    'owner.tabRunway': 'نمایش و ستۆدیۆ',
    'owner.tabSettings': 'ڕێکخستنەکانی فرۆشگا',
    'owner.loadingOverview': 'ئاماری فرۆشگا باردەکرێت…',
    'owner.overviewTitle': 'پوختەی فرۆشگا',
    'owner.overviewSub': 'فرۆشگای {slug} · ژووری کاری تایبەتی خاوەن',
    'owner.kpiRevenue': 'کۆی داهات',
    'owner.kpiProfit': 'قازانجی خەمڵێنراو',
    'owner.kpiOrders': 'کۆی داواکارییەکان',
    'owner.kpiCatalog': 'بەرهەمەکانی کەتەلۆگ',
    'owner.kpiStock': 'پارچە لە کۆگادا',
    'owner.kpiCustomers': 'کڕیاران',
    'owner.kpiSubOrders': '{count} چاوەڕوان یان چالاک',
    'owner.kpiSubProfit': 'لەسەر بنەمای ئەو بەرهەمانەی تێچووی کۆیان بۆ دانراوە',
    'owner.kpiSubPublished': '{count} بڵاوکراوەتەوە لە فرۆشگا',
    'owner.kpiSubLowStock': '{count} کەمبووە · {out} تەواوبووە',
    'owner.kpiSubSavedProfiles': 'پڕۆفایلی کڕیارە تۆمارکراوەکان',
    'owner.recentOrders': 'دوایین داواکارییەکان',
    'owner.viewAll': 'بینینی هەمووی ←',
    'owner.noOrdersYet': 'هێشتا هیچ داواکارییەک نەگەیشتووە.',
    'owner.lowStockAlerts': 'ئاگادارکردنەوەی کەمیی کۆگا',
    'owner.openMatrix': 'کردنەوەی خشتە ←',
    'owner.allHealthy': 'ڕێژەی کۆگای هەموو جۆرەکان باشە.',
    'owner.loadingProducts': 'بەرهەمەکان باردەکرێن…',
    'owner.productsTitle': 'کەتەلۆگی بەرهەم ({count})',
    'owner.productsSub': 'تێچووی کڕینی کۆ بە تەواوی نهێنییە و هەرگیز لە فرۆشگای گشتی نیشان نادرێت.',
    'owner.addProduct': '+ زیادکردنی بەرهەم',
    'owner.searchProductsPlaceholder': 'گەڕان بە ناو یان کۆد…',
    'owner.allCategories': 'هەموو بەشەکان',
    'owner.allStatuses': 'هەموو دۆخەکان',
    'owner.statusPublished': 'بڵاوکراوە',
    'owner.statusDraft': 'ڕەشنووس',
    'owner.statusArchived': 'ئەرشیفکراو',
    'owner.noProductsFound': 'هیچ بەرهەمێک نەدۆزرایەوە.',
    'owner.thProduct': 'بەرهەم',
    'owner.thCategory': 'بەش',
    'owner.thSelling': 'نرخی فرۆشتن',
    'owner.thWholesale': 'تێچووی کۆ (نهێنی)',
    'owner.thStock': 'کۆگا',
    'owner.thStatus': 'دۆخ',
    'owner.thActions': 'کردارەکان',
    'owner.wholesaleHidden': 'تێچووی تایبەتی خاوەن',
    'owner.units': '{count} پارچە',
    'owner.variantsStocked': '{stocked}/{total} بەردەست',
    'owner.deleteConfirm': 'دڵنیایت لە سڕینەوەی “{name}” و هەموو جۆرەکانی؟',
    'owner.deletedProduct': 'بەرهەمەکە سڕایەوە.',
    'owner.editProductTitle': 'دەستکاریکردنی بەرهەم',
    'owner.newProductTitle': 'دروستکردنی بەرهەمی نوێ',
    'owner.multilingualHint': 'ناو و پێناسە بە ئینگلیزی، عەرەبی و کوردی بنووسە. ئەگەر زمانێک بە بەتاڵی بهێڵدرێتەوە، ئینگلیزی بەکاردێت.',
    'owner.fieldNameEn': 'ناوی بەرهەم (English) *',
    'owner.fieldNameAr': 'ناوی بەرهەم (العربية)',
    'owner.fieldNameKu': 'ناوی بەرهەم (کوردی)',
    'owner.fieldSku': 'کۆدی SKU *',
    'owner.fieldCategory': 'بەش *',
    'owner.fieldSubCategory': 'بەشی لاوەکی',
    'owner.fieldSelling': 'نرخی فرۆشتن (د.ع) *',
    'owner.fieldWholesale': 'تێچووی کۆی تایبەت (د.ع)',
    'owner.fieldBadge': 'نیشانە (نموونە: نوێ، زستانە)',
    'owner.fieldPubStatus': 'دۆخی بڵاوکردنەوە',
    'owner.fieldPrimaryImg': 'بەستەری وێنەی سەرەکی *',
    'owner.fieldGallery': 'وێنەی زیادەی گەلەری (یەک بەستەر لە هەر دێڕێک)',
    'owner.fieldDescEn': 'پێناسە (English)',
    'owner.fieldDescAr': 'پێناسە (العربية)',
    'owner.fieldDescKu': 'پێناسە (کوردی)',
    'owner.fieldAvailable': 'بەرهەمەکە بۆ کڕین بەردەستە',
    'owner.variantsTitle': 'جۆرەکانی قەبارە × ڕەنگ و ژمارە',
    'owner.addVariantRow': '+ زیادکردنی جۆر',
    'owner.sizePlaceholder': 'قەبارە (M, 42...)',
    'owner.colorPlaceholder': 'ناوی ڕەنگ',
    'owner.stockLabel': 'بڕ',
    'owner.saveProduct': 'پاشەکەوتکردنی بەرهەم',
    'owner.savedProduct': 'بەرهەم بە سەرکەوتوویی پاشەکەوت کرا.',
    'owner.errProdRequired': 'ناوی بەرهەم، کۆدی SKU و وێنەی سەرەکی پێویستن.',
    'owner.errVariantsRequired': 'بەلایەنی کەم یەک قەبارە/ڕەنگ پێویستە.',
    'owner.loadingInventory': 'خشتەی کۆگا باردەکرێت…',
    'owner.inventoryTitle': 'خشتەی کۆگا ({count} جۆر)',
    'owner.inventorySub': 'ژمارەکان بەپێی قەبارە و ڕەنگ ڕێکبخە. داواکاری دڵنیاکراوەکان خۆکارانە لە کۆگا کەم دەبنەوە.',
    'owner.searchVariantPlaceholder': 'گەڕان بە بەرهەم، کۆد، ڕەنگ یان قەبارە…',
    'owner.filterAll': 'هەموو جۆرەکان',
    'owner.filterLow': 'کەمبووە (1–3)',
    'owner.filterOut': 'تەواوبووە (0)',
    'owner.noVariantsMatch': 'هیچ جۆرێک نەدۆزرایەوە.',
    'owner.thVariantSku': 'کۆد',
    'owner.thSize': 'قەبارە',
    'owner.thColor': 'ڕەنگ',
    'owner.thQty': 'بڕی کۆگا',
    'owner.thAvail': 'بەردەست',
    'owner.savedStock': 'کۆگا نوێکرایەوە.',
    'owner.loadingOrders': 'داواکارییەکان باردەکرێن…',
    'owner.ordersTitle': 'داواکارییەکان ({count})',
    'owner.ordersSub': 'چاودێری گەیاندن لە عێراق بکە و نوێکاری کۆگا بەڕێوەببە.',
    'owner.filterOrdersAll': 'هەموو دۆخەکان',
    'owner.noOrdersMatch': 'هیچ داواکارییەک بۆ ئەم فلتەرە نییە.',
    'owner.orderCostProfit': 'تێچوو {cost} · قازانج {profit}',
    'owner.statusUpdated': 'دۆخی داواکاری گۆڕا بۆ {status}.',
    'owner.loadingCustomers': 'لیستی کڕیاران باردەکرێت…',
    'owner.customersTitle': 'کڕیاران ({count})',
    'owner.customersSub': 'لیستی کڕیارانی تایبەت و جیاکراوە تەنها بۆ فرۆشگاکەت.',
    'owner.noCustomersYet': 'هێشتا هیچ کڕیارێک تۆمار نەکراوە.',
    'owner.thCustomer': 'کڕیار',
    'owner.thPhone': 'تەلەفۆن',
    'owner.thLocation': 'پارێزگا / شار',
    'owner.thOrders': 'داواکاری',
    'owner.thTotalSpent': 'کۆی خەرجی',
    'owner.thLastOrder': 'دوایین داواکاری',
    'owner.loadingRunway': 'ستۆدیۆی نمایش باردەکرێت…',
    'owner.runwayTitle': 'نمایشی مەجازی و ستۆدیۆی جلوبەرگ',
    'owner.runwaySub': 'مۆدێلەکان، خاڵە کارلێککارەکان و وێنەکانی سەر مۆدێل بەڕێوەببە.',
    'owner.addModel': '+ زیادکردنی مۆدێلی نمایش',
    'owner.pinsCount': '{count} خاڵی کارلێککار',
    'owner.noModelsYet': 'هێشتا هیچ مۆدێلێکی نمایش دانەنراوە.',
    'owner.createModelTitle': 'زیادکردنی مۆدێلی نمایش',
    'owner.modelCode': 'کۆد (نموونە: 07) *',
    'owner.modelName': 'ناونیشانی ستایل *',
    'owner.modelSubtitle': 'ناونیشانی لاوەکی',
    'owner.modelImg': 'بەستەری وێنەی مۆدێل *',
    'owner.modelDesc': 'پێناسە',
    'owner.saveModel': 'دروستکردنی مۆدێل',
    'owner.savedModel': 'مۆدێلی نمایش زیادکرا.',
    'owner.errModelRequired': 'ناونیشانی ستایل و وێنە پێویستن.',
    'owner.managePins': 'بەڕێوەبردنی خاڵەکانی جل',
    'owner.addPinProduct': 'بەرهەم',
    'owner.addPinPos': 'شوێن X% / Y%',
    'owner.addPinBtn': '+ دانانی خاڵ',
    'owner.pinSaved': 'خاڵ پاشەکەوت کرا.',
    'owner.pinRemoved': 'خاڵ لابرا.',
    'owner.renderAssetsTitle': 'ستۆدیۆی وێنەی سەر مۆدێل ({count} فایل)',
    'owner.renderAssetsSub': 'وێنەی سەر مۆدێل، پێشاندانی زیرەک یان مۆدێلی ٣D زیاد بکە تا کڕیاران ڕاستەوخۆ بیبینن.',
    'owner.addRenderAsset': '+ زیادکردنی فایلی پێشاندان',
    'owner.assetProduct': 'بەرهەم *',
    'owner.assetModel': 'مۆدێل (ئارەزوومەندانە)',
    'owner.assetType': 'جۆری فایل',
    'owner.typeOnModel': 'وێنە لەسەر مۆدێل',
    'owner.typeGarmentFlat': 'وێنەی جل بە تەنها',
    'owner.typeAiPreview': 'پێشاندانی زیرەک',
    'owner.type3dGlb': 'مۆدێلی ٣D GLB',
    'owner.assetColor': 'ناوی ڕەنگ',
    'owner.assetUrl': 'بەستەری فایل *',
    'owner.assetCaption': 'تێبینی وێنە',
    'owner.saveAsset': 'پاشەکەوتکردنی فایل',
    'owner.savedAsset': 'فایلی پێشاندان پاشەکەوت کرا.',
    'owner.deletedAsset': 'فایلی پێشاندان سڕایەوە.',
    'owner.loadingSettings': 'ڕێکخستنەکانی فرۆشگا باردەکرێن…',
    'owner.settingsTitle': 'ڕێکخستنەکانی فرۆشگا و ئاسایش',
    'owner.settingsSub': 'دەقەکانی فرۆشگا بە ئینگلیزی، عەرەبی و کوردی ڕێکبخە لەگەڵ پەیوەندی و وشەی نهێنی.',
    'owner.brandNamesHeading': 'ناسنامەی فرۆشگا',
    'owner.storeName': 'ناوی فرۆشگا (English)',
    'owner.storeNameAr': 'ناو بە عەرەبی (العربية)',
    'owner.storeNameKu': 'ناو بە کوردی (کوردی)',
    'owner.heroTitleEn': 'ناونیشانی سەرەکی (English)',
    'owner.heroTitleAr': 'ناونیشانی سەرەکی (العربية)',
    'owner.heroTitleKu': 'ناونیشانی سەرەکی (کوردی)',
    'owner.taglineEn': 'پوختەی فرۆشگا (English)',
    'owner.taglineAr': 'پوختەی فرۆشگا (العربية)',
    'owner.taglineKu': 'پوختەی فرۆشگا (کوردی)',
    'owner.heroSubEn': 'پێناسەی سەرەکی (English)',
    'owner.heroSubAr': 'پێناسەی سەرەکی (العربية)',
    'owner.heroSubKu': 'پێناسەی سەرەکی (کوردی)',
    'owner.locationEn': 'ناونیشانی فرۆشگا (English)',
    'owner.locationAr': 'ناونیشانی فرۆشگا (العربية)',
    'owner.locationKu': 'ناونیشانی فرۆشگا (کوردی)',
    'owner.deliveryEn': 'تێبینی گەیاندن (English)',
    'owner.deliveryAr': 'تێبینی گەیاندن (العربية)',
    'owner.deliveryKu': 'تێبینی گەیاندن (کوردی)',
    'owner.phones': 'ژمارە تەلەفۆنەکان (بە کۆما جیاکراوە)',
    'owner.whatsapp': 'ژمارەی واتساپ',
    'owner.orderEmail': 'ئیمێڵی ئاگادارکردنەوەی داواکاری',
    'owner.saveSettings': 'پاشەکەوتکردنی ڕێکخستنەکان',
    'owner.savedSettings': 'ڕێکخستنەکانی فرۆشگا نوێکرانەوە.',
    'owner.securityTitle': 'ئاسایشی وشەی نهێنی خاوەن',
    'owner.currentPass': 'وشەی نهێنی ئێستا',
    'owner.newPass': 'وشەی نهێنی نوێ (کەمترین 8 پیت)',
    'owner.updatePass': 'نوێکردنەوەی وشەی نهێنی',
    'owner.passUpdated': 'وشەی نهێنی بە سەرکەوتوویی نوێکرایەوە.',
    'owner.errPassFields': 'وشەی نهێنی ئێستا و نوێ (8 پیت یان زیاتر) بنووسە.',

    // Retail & Bookkeeping Tabs (Kurdish Sorani)
    'owner.tabRestock': 'دابینکردن و کڕین',
    'owner.tabSuppliers': 'دابینکەران',
    'owner.tabExpenses': 'خەرجییەکان',
    'owner.tabAccounting': 'ژمێریاری',
    'owner.tabReturns': 'گەڕاوە و پشکنین',
    'owner.tabAlerts': 'ئاگادارکردنەوەی کۆگا',
    'owner.tabReports': 'ڕاپۆرتەکان',

    // Date Presets
    'owner.dateToday': 'ئەمڕۆ',
    'owner.dateYesterday': 'دوێنێ',
    'owner.dateLast7': '7 ڕۆژی ڕابردوو',
    'owner.dateThisMonth': 'ئەم مانگە',
    'owner.dateLastMonth': 'مانگی پێشوو',
    'owner.dateCustom': 'ماوەی دیاریکراو',
    'owner.dateAll': 'هەمووی',
    'owner.dateFrom': 'لە',
    'owner.dateTo': 'بۆ',
    'owner.applyFilter': 'جێبەجێکردن',

    // 18 Overview KPIs & Feeds
    'owner.kpiSalesToday': 'فرۆشتنی ئەمڕۆ',
    'owner.kpiSalesMonth': 'فرۆشتنی ئەم مانگە',
    'owner.kpiTotalPurchases': 'کۆی کڕینەکان',
    'owner.kpiTotalExpenses': 'کۆی خەرجییەکان',
    'owner.kpiGrossProfit': 'قازانجی گشتی',
    'owner.kpiNetProfit': 'قازانجی پاک',
    'owner.kpiInventoryValue': 'بەهای کۆگا',
    'owner.kpiNumProducts': 'بەرهەمە چالاکەکان',
    'owner.kpiUnitsInStock': 'ژمارەی پارچەکان',
    'owner.kpiLowStockProds': 'کەمبووەکان',
    'owner.kpiOutOfStockProds': 'بەتاڵبووەکان',
    'owner.kpiIncomingStock': 'کۆگای هاتوو',
    'owner.kpiOutstandingSuppliers': 'قەرزی دابینکەران',
    'owner.kpiOutstandingCustomers': 'قەرزی کڕیاران',
    'owner.feedRecentOrders': 'نوێترین داواکارییەکان',
    'owner.feedRecentPurchases': 'نوێترین کڕینەکان',
    'owner.feedRecentExpenses': 'نوێترین خەرجییەکان',
    'owner.feedRecentMovements': 'نوێترین جووڵەی کۆگا',

    // Product Extended Fields & CSV
    'owner.fieldBarcode': 'بارکۆد',
    'owner.fieldBrand': 'براند',
    'owner.fieldMinStock': 'کەمترین ئاستی کۆگا',
    'owner.fieldDiscount': 'داشکاندن %',
    'owner.flagFeatured': 'هەڵبژێردراو',
    'owner.flagNewArrival': 'نوێترین گەیشتوو',
    'owner.genSkuBarcode': 'دروستکردنی SKU و بارکۆد',
    'owner.exportCsv': 'هەناردەکردنی CSV',
    'owner.importCsv': 'هاوردەکردنی CSV',
    'owner.archiveBtn': 'ئەرشیفکردن',
    'owner.archivedProduct': 'بەرهەم بە سەرکەوتوویی ئەرشیف کرا.',

    // Inventory 6 Buckets & 11 Movement Types
    'owner.bucketOnHand': 'بەردەستی فیزیکی',
    'owner.bucketAvailable': 'بۆ فرۆشتن',
    'owner.bucketReserved': 'گیراو',
    'owner.bucketIncoming': 'هاتوو',
    'owner.bucketDamaged': 'زیانلێکەوتوو',
    'owner.bucketReturned': 'چاوەڕوانی پشکنین',
    'owner.invRecordMovement': 'تۆمارکردنی جووڵەی کۆگا',
    'owner.invLedgerTitle': 'دەفتەری جووڵەی کۆگا',
    'owner.movReason': 'هۆکار / تێبینی',
    'owner.movQty': 'بڕ',
    'owner.movLocation': 'شوێن / لق',
    'owner.movVariant': 'جۆری بەرهەم',
    'owner.movType': 'جۆری جووڵە',
    'owner.mov_initial_stock': 'کۆگای سەرەتایی',
    'owner.mov_purchase_received': 'وەرگرتنی کڕین',
    'owner.mov_sale': 'فرۆشتن',
    'owner.mov_customer_return': 'گەڕاوەی کڕیار',
    'owner.mov_supplier_return': 'گەڕاوە بۆ دابینکەر',
    'owner.mov_manual_increase': 'زیادکردنی دەستی',
    'owner.mov_manual_decrease': 'کەمکردنەوەی دەستی',
    'owner.mov_damaged_goods': 'کاڵای زیانلێکەوتوو',
    'owner.mov_lost_stolen': 'ونبوو / دزراو',
    'owner.mov_stock_correction': 'ڕاستکردنەوەی کۆگا',
    'owner.mov_location_transfer': 'گواستنەوەی شوێن',
    'owner.movSaved': 'جووڵەی کۆگا لە دەفتەردا تۆمارکرا.',

    // Restock & Purchase Orders
    'owner.poTitle': 'دابینکردن و داواکاری کڕین',
    'owner.poSub': 'کۆگا تەنها کاتێک زیاد دەبێت کە بڕی گەیشتوو وەرگیرابێت و پەسەند کرابێت.',
    'owner.poNew': '+ داواکاری کڕینی نوێ',
    'owner.poSupplier': 'دابینکەر',
    'owner.poCurrency': 'دراو',
    'owner.poRate': 'نرخی گۆڕینەوە',
    'owner.poShipping': 'کرێی گواستنەوە',
    'owner.poOtherFees': 'خەرجی تر',
    'owner.poExpected': 'بەرواری چاوەڕوانکراو',
    'owner.poInvoiceNo': 'ژمارەی پسوولەی دابینکەر',
    'owner.poSaveDraft': 'پاشەکەوت وەک ڕەشنووس',
    'owner.poSaveOrdered': 'ناردن وەک داواکراو',
    'owner.poMarkOrdered': 'دڵنیاکردنەوە وەک داواکراو',
    'owner.poReceiveBtn': 'وەرگرتنی بار',
    'owner.poPayBtn': 'تۆمارکردنی پارەدان',
    'owner.poCancelBtn': 'هەڵوەشاندنەوە',
    'owner.poInlineNewProd': '+ زیادکردنی بەرهەمی نوێ لەناو داواکاری کڕین',
    'owner.poStatus_draft': 'ڕەشنووس',
    'owner.poStatus_ordered': 'داواکراو',
    'owner.poStatus_partially_received': 'بەشێکی وەرگیرا',
    'owner.poStatus_received': 'وەرگیرا',
    'owner.poStatus_cancelled': 'هەڵوەشاوەتەوە',
    'owner.poGoodQty': 'وەرگیراوی سەلامەت',
    'owner.poDamagedQty': 'زیانلێکەوتوو',
    'owner.poMissingQty': 'ونبوو',
    'owner.poConfirmReceive': 'پەسەندکردنی وەرگرتن',
    'owner.poCreated': 'داواکاری کڕین پاشەکەوت کرا.',
    'owner.poReceivedToast': 'بارەکە وەرگیرا و کۆگا و تێچوو نوێکرانەوە.',

    // Suppliers
    'owner.supTitle': 'دابینکەران',
    'owner.supSub': 'بەڕێوەبردنی دابینکەران و مێژووی کڕین و قەرزەکان.',
    'owner.supNew': '+ زیادکردنی دابینکەر',
    'owner.supName': 'ناوی دابینکەر',
    'owner.supCompany': 'ناوی کۆمپانیا',
    'owner.supContact': 'کەسی پەیوەندیدار',
    'owner.supPhone': 'تەلەفۆن',
    'owner.supEmail': 'ئیمێڵ',
    'owner.supAddress': 'ناونیشان',
    'owner.supTerms': 'مەرجی پارەدان',
    'owner.supPurchases': 'کڕینەکان',
    'owner.supPaid': 'پارەدراو',
    'owner.supBalance': 'ماوەی قەرز',
    'owner.supSaved': 'زانیاری دابینکەر پاشەکەوت کرا.',

    // Orders & POS
    'owner.posNewOrder': '+ فرۆشتنی ڕاستەوخۆ (POS)',
    'owner.ordCollectPay': 'وەرگرتنی پارە',
    'owner.ordPaid': 'پارەدراو',
    'owner.ordUnpaid': 'پارەنەدراو',
    'owner.ordPartial': 'بەشێکی دراو',

    // Expenses
    'owner.expTitle': 'خەرجییەکانی کارکردن',
    'owner.expSub': 'تۆمارکردنی خەرجی بە چەندین دراو لەگەڵ پسوولە و مێژووی پشکنین.',
    'owner.expNew': '+ تۆمارکردنی خەرجی',
    'owner.expCategory': 'جۆر',
    'owner.expAmount': 'بڕی پارە',
    'owner.expPayee': 'وەرگر',
    'owner.expReceipt': 'هاوپێچکردنی پسوولە',
    'owner.expVoid': 'هەڵوەشاندنەوە (تۆماری پێچەوانە)',
    'owner.expVoided': 'خەرجی بە تۆماری پێچەوانە هەڵوەشێنرایەوە.',
    'owner.expSaved': 'خەرجی لە دەفتەردا تۆمارکرا.',
    'owner.expCat_rent': 'کرێ',
    'owner.expCat_salaries': 'مووچە',
    'owner.expCat_electricity': 'کارەبا و مۆلیدە',
    'owner.expCat_internet': 'ئینتەرنێت و پەیوەندی',
    'owner.expCat_packaging': 'پێچانەوە',
    'owner.expCat_delivery': 'گەیاندن',
    'owner.expCat_advertising': 'ڕیکلام',
    'owner.expCat_maintenance': 'چاککردنەوە',
    'owner.expCat_transportation': 'گواستنەوە',
    'owner.expCat_other': 'هی تر',

    // Accounting & Multi-Currency
    'owner.accTitle': 'ژمێریاری و دەفتەری دارایی',
    'owner.accSub': 'لیستی هەژمارەکان و تۆمارە هاوسەنگەکان و نرخی گۆڕینەوە.',
    'owner.accAccounts': 'لیستی هەژمارەکان',
    'owner.accJournal': 'تۆمارەکانی ڕۆژانە (قەرزدار = قەرزدەر)',
    'owner.accNewAccount': '+ هەژماری نوێ',
    'owner.accManualEntry': '+ تۆماری دەستی',
    'owner.accDebit': 'هەژماری قەرزدار (Debit)',
    'owner.accCredit': 'هەژماری قەرزدەر (Credit)',
    'owner.accRateTitle': 'نرخی گۆڕینەوە (1 دۆلار ← دینار)',
    'owner.accSaveRate': 'پاشەکەوتی نرخ',
    'owner.accPolicyTitle': 'سیاسەتی ژمێریاری و داواکاری',
    'owner.accCosting': 'شێوازی تێچووی کۆگا',
    'owner.accOrderPolicy': 'سیاسەتی گرتنی داواکاری',

    // Returns & Inspection
    'owner.retTitle': 'گەڕاوە و گۆڕینەوە و پشکنین',
    'owner.retSub': 'کاڵای گەڕاوە دەپشکنرێت پێش گەڕانەوە بۆ فرۆشتن یان جیابوونەوەی زیانلێکەوتوو.',
    'owner.retNew': '+ تۆمارکردنی گەڕاوە / گۆڕینەوە',
    'owner.retInspectSellable': 'پەسەندکردن بۆ فرۆشتن',
    'owner.retInspectDamaged': 'دیاریکردن وەک زیانلێکەوتوو',
    'owner.ret_customer_return': 'گەڕاوەی کڕیار',
    'owner.ret_exchange': 'گۆڕینەوە',
    'owner.ret_supplier_return': 'گەڕاوە بۆ دابینکەر',
    'owner.ret_awaiting_inspection': 'چاوەڕوانی پشکنین',
    'owner.ret_completed': 'تەواوبوو',

    // Alerts
    'owner.alertsTitle': 'ئاگادارکردنەوەی کۆگا و داواکردنەوە',
    'owner.alertsSub': 'چاودێری کەمبوون و نەمان و کاڵای خێرا و خاو و بارە هاتووەکان.',
    'owner.alertCreateDraftPo': 'دروستکردنی ڕەشنووسی کڕین',

    // Reports
    'owner.repTitle': 'ڕاپۆرتە دارایی و کارگێڕییەکان',
    'owner.repSub': 'ڕاپۆرتی فلتەرکراو لە تۆمارە ڕاستەقینەکانەوە لەگەڵ هەناردەی CSV و PDF.',
    'owner.repExportCsv': 'داگرتنی CSV',
    'owner.repExportPdf': 'داگرتنی PDF',
    'owner.repType': 'جۆری ڕاپۆرت',
    'owner.rep_profit_loss': 'ڕاپۆرتی قازانج و زیان',
    'owner.rep_cash_flow': 'ڕاپۆرتی جووڵەی پارە',
    'owner.rep_trial_balance': 'تەرازووی پێداچوونەوە',
    'owner.rep_balance_sheet': 'تەرازووی گشتی',
    'owner.rep_inventory_valuation': 'بەهادانانی کۆگا (WAC)',
    'owner.rep_daily_sales': 'ڕاپۆرتی فرۆشتنی ڕۆژانە',
    'owner.rep_weekly_sales': 'ڕاپۆرتی فرۆشتنی هەفتانە',
    'owner.rep_monthly_sales': 'ڕاپۆرتی فرۆشتنی مانگانە',
    'owner.rep_annual_sales': 'ڕاپۆرتی فرۆشتنی ساڵانە',
    'owner.rep_purchases': 'ڕاپۆرتی کڕینەکان',
    'owner.rep_supplier_history': 'مێژووی دابینکەران',
    'owner.rep_outstanding_suppliers': 'قەرزی دابینکەران',
    'owner.rep_expenses': 'ڕاپۆرتی خەرجییەکان',
    'owner.rep_inventory_movements': 'دەفتەری جووڵەی کۆگا',
    'owner.rep_stock_adjustments': 'پشکنینی گۆڕانکاری کۆگا',
    'owner.rep_damaged_goods': 'کاڵای زیانلێکەوتوو و پشکنین',
    'owner.rep_low_stock': 'ڕاپۆرتی کەمبوونی کۆگا',
    'owner.rep_out_of_stock': 'ڕاپۆرتی تەواوبوونی کۆگا',
    'owner.rep_best_selling': 'پڕفرۆشترین بەرهەمەکان',
    'owner.rep_fast_moving': 'بەرهەمە خێراکان',
    'owner.rep_slow_moving': 'کۆگای خاو',
    'owner.rep_profit_by_product': 'قازانج بەپێی بەرهەم',
    'owner.rep_profit_by_category': 'قازانج بەپێی پۆل',
    'owner.rep_customer_balances': 'باڵانس و قەرزی کڕیاران',
    'owner.rep_returns_refunds': 'ڕاپۆرتی گەڕاوە و پارەگەڕاندنەوە',

    // Platform Super Admin (/platform)
    'platform.authEyebrow': 'بەڕێوەبردنی پلاتفۆرمی هایسن',
    'platform.authTitle': 'کۆنسۆڵی بەڕێوەبەری گشتی',
    'platform.authSubtitle': 'بە هەژماری ڕێپێدراوی بەڕێوەبەری پلاتفۆرم بچۆ ژوورەوە بۆ دروستکردن، چالاککردن یان ڕاگرتنی فرۆشگا سەربەخۆکان.',
    'platform.loadingFirebase': 'بارکردنی سیستەمی چوونەژوورەوە…',
    'platform.signInGoogle': 'چوونەژوورەوە بە هەژماری گوگڵی بەڕێوەبەر',
    'platform.accessDeniedTitle': 'ڕێگەپێنەدراو — {email}',
    'platform.accessDeniedBody': 'ئەم هەژمارەی گوگڵ وەک بەڕێوەبەری گشتی هایسن تۆمار نەکراوە. تەنها بەڕێوەبەرە ڕێپێدراوەکان دەسەڵاتیان هەیە.',
    'platform.tryAnother': 'هەژمارێکی تر تاقی بکەرەوە',
    'platform.topbarSub': 'بەڕێوەبەری گشتی پلاتفۆرم',
    'platform.signedInAs': 'چووەتە ژوورەوە بە {email}',
    'platform.directoryTitle': 'کۆنتڕۆڵی پلاتفۆرم و هەژماری فرۆشگاکان',
    'platform.directorySub': 'فرۆشگای سەربەخۆ دروست بکە، هەژماری تایبەت بدە بە خاوەنەکان و چالاکبوونیان بەڕێوەببە.',
    'platform.newShopBtn': '+ تۆمارکردنی فرۆشگای نوێ',
    'platform.kpiTotalShops': 'فرۆشگا تۆمارکراوەکان',
    'platform.kpiActiveShops': 'فرۆشگا چالاکەکان',
    'platform.kpiSuspendedShops': 'فرۆشگا ڕاگیراوەکان',
    'platform.kpiProducts': 'کۆی بەرهەمەکان',
    'platform.kpiOrders': 'کۆی داواکارییەکان',
    'platform.kpiGmv': 'کۆی بەهای فرۆشتن',
    'platform.noShopsYet': 'هێشتا هیچ فرۆشگایەک تۆمار نەکراوە.',
    'platform.shopMeta': '/s/{slug} · {products} بەرهەم · {orders} داواکاری · {accounts} هەژماری خاوەن',
    'platform.openStore': 'کردنەوەی فرۆشگا ↗',
    'platform.ownerLogins': 'هەژمارەکانی خاوەن',
    'platform.suspend': 'ڕاگرتن',
    'platform.activate': 'چالاککردن',
    'platform.auditTitle': 'تۆماری چاودێری پلاتفۆرم',
    'platform.noAudit': 'هێشتا هیچ ڕووداوێک تۆمار نەکراوە.',
    'platform.createShopTitle': 'تۆمارکردنی فرۆشگای جلوبەرگی نوێ',
    'platform.createShopSub': 'فرۆشگایەکی جیاکراوە (/s/slug) و بەشە سەرەکییەکان و هەژماری تایبەتی خاوەن فرۆشگا دروست دەکات.',
    'platform.shopName': 'ناوی فرۆشگا *',
    'platform.shopSlug': 'بەستەری کورت Slug *',
    'platform.shopArabicName': 'ناوی عەرەبی / کوردی',
    'platform.shopCity': 'ناونیشانی فرۆشگا / شار',
    'platform.shopWhatsapp': 'ژمارەی واتساپ',
    'platform.shopOwnerUser': 'ناوی بەکارهێنەری خاوەنی سەرەتایی *',
    'platform.shopOwnerPass': 'وشەی نهێنی سەرەتایی *',
    'platform.createShopBtn': 'دروستکردن و چالاککردنی فرۆشگا',
    'platform.shopCreated': 'فرۆشگای "{name}" دروستکرا و چالاککرا.',
    'platform.errCreateShop': 'ناوی فرۆشگا، بەستەر، ناوی بەکارهێنەر و وشەی نهێنی (8 پیت+) پڕبکەرەوە.',
    'platform.ownersTitle': 'هەژماری خاوەن — {name}',
    'platform.ownersSub': 'هەژمارە بەردەستەکان بۆ /s/{slug}. وشەی نهێنی بە پارێزراوی هاش دەکرێت.',
    'platform.ownersNone': 'هێشتا هیچ هەژمارێک نییە.',
    'platform.addOwnerHeading': 'دروستکردن / گۆڕینی هەژماری خاوەن',
    'platform.newOwnerUser': 'ناوی بەکارهێنەر *',
    'platform.newOwnerDisplay': 'ناوی پیشاندراو',
    'platform.newOwnerPass': 'وشەی نهێنی (کەمترین 8 پیت) *',
    'platform.saveOwnerBtn': 'پاشەکەوتکردنی هەژمار',
    'platform.ownerSaved': 'هەژماری خاوەن پاشەکەوت کرا.',
    'platform.errOwnerReq': 'ناوی بەکارهێنەر و وشەی نهێنی (8 پیت+) پێویستن.'
  }
};

export interface GovernorateEntry {
  value: string;
  en: string;
  ar: string;
  ku: string;
}

export const IRAQ_GOVERNORATES: GovernorateEntry[] = [
  { value: 'Baghdad', en: 'Baghdad', ar: 'بغداد', ku: 'بەغدا' },
  { value: 'Duhok', en: 'Duhok', ar: 'دهوك', ku: 'دهۆک' },
  { value: 'Erbil', en: 'Erbil', ar: 'أربيل', ku: 'هەولێر' },
  { value: 'Sulaymaniyah', en: 'Sulaymaniyah', ar: 'السليمانية', ku: 'سلێمانی' },
  { value: 'Halabja', en: 'Halabja', ar: 'حلبجة', ku: 'هەڵەبجە' },
  { value: 'Basra', en: 'Basra', ar: 'البصرة', ku: 'بەسڕە' },
  { value: 'Nineveh (Mosul)', en: 'Nineveh (Mosul)', ar: 'نينوى (الموصل)', ku: 'نەینەوا (مووسڵ)' },
  { value: 'Kirkuk', en: 'Kirkuk', ar: 'كركوك', ku: 'کەرکووک' },
  { value: 'Najaf', en: 'Najaf', ar: 'النجف', ku: 'نەجەف' },
  { value: 'Karbala', en: 'Karbala', ar: 'كربلاء', ku: 'کەربەلا' },
  { value: 'Babil (Hillah)', en: 'Babil (Hillah)', ar: 'بابل (الحلة)', ku: 'بابل (حیلە)' },
  { value: 'Anbar', en: 'Anbar', ar: 'الأنبار', ku: 'ئەنبار' },
  { value: 'Diyala', en: 'Diyala', ar: 'ديالى', ku: 'دیالە' },
  { value: 'Saladin', en: 'Saladin', ar: 'صلاح الدين', ku: 'سەڵاحەدین' },
  { value: 'Wasit', en: 'Wasit', ar: 'واسط', ku: 'واست' },
  { value: 'Dhi Qar (Nasiriyah)', en: 'Dhi Qar (Nasiriyah)', ar: 'ذي قار (الناصرية)', ku: 'زیقار (ناسریە)' },
  { value: 'Maysan', en: 'Maysan', ar: 'ميسان', ku: 'مەیسان' },
  { value: 'Muthanna', en: 'Muthanna', ar: 'المثنى', ku: 'موسەنا' },
  { value: 'Al-Qadisiyyah (Diwaniyah)', en: 'Al-Qadisiyyah (Diwaniyah)', ar: 'القادسية (الديوانية)', ku: 'قادسیە (دیوانیە)' }
];

type LangListener = (lang: Lang) => void;
const listeners = new Set<LangListener>();

function normalizeLang(val: unknown): Lang {
  if (val === 'ar' || val === 'ku' || val === 'en') return val;
  return 'en';
}

let currentLang: Lang = 'en';
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    currentLang = normalizeLang(window.localStorage.getItem(LANG_STORAGE_KEY));
  }
} catch {
  currentLang = 'en';
}

export function getLang(): Lang {
  return currentLang;
}

export function isRtl(lang: Lang = currentLang): boolean {
  return lang === 'ar' || lang === 'ku';
}

export function applyDocumentLanguage(lang: Lang = currentLang): void {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.lang = lang;
  html.dir = isRtl(lang) ? 'rtl' : 'ltr';
  html.dataset.lang = lang;

  document.querySelectorAll<HTMLElement>('[data-lang-switcher]').forEach((wrap) => {
    wrap.querySelectorAll<HTMLButtonElement>('[data-set-lang]').forEach((btn) => {
      const btnLang = btn.dataset.setLang;
      const active = btnLang === lang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  });
}

export function setLang(next: Lang): void {
  const normalized = normalizeLang(next);
  currentLang = normalized;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, normalized);
  } catch {
    // ignore storage errors
  }
  applyDocumentLanguage(normalized);
  for (const fn of Array.from(listeners)) {
    try {
      fn(normalized);
    } catch (err) {
      console.error('[i18n] listener error:', err);
    }
  }
}

export function subscribeLang(fn: LangListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key: string, vars?: Record<string, string | number>, lang: Lang = currentLang): string {
  const dict = UI_STRINGS[lang] || UI_STRINGS.en;
  let template = dict[key] ?? UI_STRINGS.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      template = template.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return template;
}

const iqdNumFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const usdNumFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function formatPrice(amount: number, lang: Lang = currentLang, currency = 'IQD'): string {
  const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  if (currency === 'USD') {
    return usdNumFmt.format(safe);
  }
  const formatted = iqdNumFmt.format(Math.round(safe));
  return lang === 'en' ? `${formatted} IQD` : `${formatted} د.ع`;
}

export function renderLanguageSwitcherHtml(extraClass = ''): string {
  const lang = getLang();
  const label = escapeHtml(t('lang.label', undefined, lang));
  const items: Array<{ id: Lang; text: string; dir: string }> = [
    { id: 'en', text: 'English', dir: 'ltr' },
    { id: 'ar', text: 'العربية', dir: 'rtl' },
    { id: 'ku', text: 'کوردی', dir: 'rtl' }
  ];
  return `
    <div class="lang-switch ${extraClass}" data-lang-switcher role="group" aria-label="${label}" dir="ltr">
      ${items
        .map(
          (item) => `
          <button
            type="button"
            class="lang-switch__btn${item.id === lang ? ' is-active' : ''}"
            data-set-lang="${item.id}"
            lang="${item.id}"
            dir="${item.dir}"
            aria-pressed="${item.id === lang ? 'true' : 'false'}"
          >${item.text}</button>
        `
        )
        .join('')}
    </div>
  `;
}

if (typeof document !== 'undefined') {
  applyDocumentLanguage(currentLang);
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest<HTMLElement>('[data-set-lang]');
    if (!btn) return;
    const chosen = btn.dataset.setLang as Lang | undefined;
    if (chosen && chosen !== currentLang) {
      setLang(chosen);
    }
  });
}

// ---------------------------------------------------------------------------
// Localized Data Helpers (Products, Categories, Colors, Looks, Storefront)
// ---------------------------------------------------------------------------
export interface LocalizableProduct {
  id: string;
  name: string;
  nameAr?: string;
  nameKu?: string;
  description?: string;
  descriptionAr?: string;
  descriptionKu?: string;
  subCategory?: string;
  badge?: string;
}

export function getLocalizedProduct(item: LocalizableProduct | null | undefined, lang: Lang = currentLang) {
  if (!item) {
    return { name: '', description: '', subCategory: '', badge: '' };
  }
  const fallback = PRODUCT_TRANSLATIONS[item.id];
  const subKey = item.subCategory || '';
  const badgeKey = item.badge || '';

  let name = item.name || '';
  let description = item.description || '';
  let subCategory = subKey;
  let badge = badgeKey;

  if (lang === 'ar') {
    name = (item.nameAr || '').trim() || fallback?.nameAr || item.name;
    description = (item.descriptionAr || '').trim() || fallback?.descriptionAr || item.description || '';
    subCategory = SUBCATEGORY_TRANSLATIONS[subKey]?.ar || subKey;
    badge = BADGE_TRANSLATIONS[badgeKey]?.ar || badgeKey;
  } else if (lang === 'ku') {
    name = (item.nameKu || '').trim() || fallback?.nameKu || item.name;
    description = (item.descriptionKu || '').trim() || fallback?.descriptionKu || item.description || '';
    subCategory = SUBCATEGORY_TRANSLATIONS[subKey]?.ku || subKey;
    badge = BADGE_TRANSLATIONS[badgeKey]?.ku || badgeKey;
  }

  return { name, description, subCategory, badge };
}

export function getLocalizedColorName(colorName: string, lang: Lang = currentLang): string {
  if (!colorName) return '';
  if (lang === 'en') return colorName;
  const tr = COLOR_TRANSLATIONS[colorName];
  if (!tr) return colorName;
  return lang === 'ar' ? tr.ar : tr.ku;
}

export function getLocalizedSizeLabel(sizeLabel: string, lang: Lang = currentLang): string {
  if (!sizeLabel) return '';
  if (lang === 'en') return sizeLabel;
  if (sizeLabel === 'One Size') return t('common.oneSize', undefined, lang);
  if (sizeLabel === 'Standard') return t('common.standard', undefined, lang);
  return sizeLabel;
}

export function getLocalizedCategoryLabel(
  catId: string,
  fallbackLabel?: string,
  lang: Lang = currentLang
): string {
  const tr = CATEGORY_TRANSLATIONS[catId];
  if (tr) return tr[lang];
  return fallbackLabel || catId;
}

export function getLocalizedLook(
  look: { index: number; name: string; subtitle?: string; description: string },
  lang: Lang = currentLang
) {
  const tr = LOOK_TRANSLATIONS[look.index];
  if (lang === 'en' || !tr) {
    return {
      name: look.name,
      subtitle: look.subtitle || '',
      description: look.description
    };
  }
  if (lang === 'ar') {
    return {
      name: tr.nameAr || look.name,
      subtitle: tr.subtitleAr || look.subtitle || '',
      description: tr.descriptionAr || look.description
    };
  }
  return {
    name: tr.nameKu || look.name,
    subtitle: tr.subtitleKu || look.subtitle || '',
    description: tr.descriptionKu || look.description
  };
}

export function getLocalizedGovernorate(govValue: string, lang: Lang = currentLang): string {
  const found = IRAQ_GOVERNORATES.find((g) => g.value === govValue || g.en === govValue);
  if (!found) return govValue;
  return found[lang];
}

export function getLocalizedShopStatus(status: string, lang: Lang = currentLang): string {
  if (status === 'active') return t('portal.statusActive', undefined, lang);
  if (status === 'suspended') return t('portal.statusSuspended', undefined, lang);
  if (status === 'pending') return t('portal.statusPending', undefined, lang);
  return status;
}

export function getLocalizedOrderStatus(status: string, lang: Lang = currentLang): string {
  const map: Record<string, string> = {
    pending: 'portal.orderPending',
    confirmed: 'portal.orderConfirmed',
    processing: 'portal.orderProcessing',
    shipped: 'portal.orderShipped',
    dispatched: 'portal.orderDispatched',
    delivered: 'portal.orderDelivered',
    cancelled: 'portal.orderCancelled'
  };
  const key = map[status];
  return key ? t(key, undefined, lang) : status;
}

export interface LocalizableStoreInfo {
  slug?: string;
  name?: string;
  arabicName?: string;
  kurdishName?: string;
  tagline?: string;
  taglineAr?: string;
  taglineKu?: string;
  heroTitle?: string;
  heroTitleAr?: string;
  heroTitleKu?: string;
  heroSubtitle?: string;
  heroSubtitleAr?: string;
  heroSubtitleKu?: string;
  location?: string;
  locationAr?: string;
  locationKu?: string;
  deliveryNote?: string;
  deliveryNoteAr?: string;
  deliveryNoteKu?: string;
}

export function getLocalizedStoreInfo(store: LocalizableStoreInfo | null | undefined, lang: Lang = currentLang) {
  const isFlagship = !store || store.slug === 'haisen';
  const name = store?.name || FLAGSHIP_STORE_TEXT.brandEn;
  const arName = store?.arabicName || (isFlagship ? FLAGSHIP_STORE_TEXT.arabicName : '');
  const kuName = store?.kurdishName || (isFlagship ? FLAGSHIP_STORE_TEXT.kurdishName : '');

  const heroTitle =
    lang === 'ar'
      ? store?.heroTitleAr || (isFlagship ? FLAGSHIP_STORE_TEXT.heroTitle.ar : store?.heroTitle || FLAGSHIP_STORE_TEXT.heroTitle.ar)
      : lang === 'ku'
        ? store?.heroTitleKu || (isFlagship ? FLAGSHIP_STORE_TEXT.heroTitle.ku : store?.heroTitle || FLAGSHIP_STORE_TEXT.heroTitle.ku)
        : store?.heroTitle || FLAGSHIP_STORE_TEXT.heroTitle.en;

  const heroSubtitle =
    lang === 'ar'
      ? store?.heroSubtitleAr || (isFlagship ? FLAGSHIP_STORE_TEXT.heroSubtitle.ar : store?.heroSubtitle || '')
      : lang === 'ku'
        ? store?.heroSubtitleKu || (isFlagship ? FLAGSHIP_STORE_TEXT.heroSubtitle.ku : store?.heroSubtitle || '')
        : store?.heroSubtitle || (isFlagship ? FLAGSHIP_STORE_TEXT.heroSubtitle.en : '');

  const location =
    lang === 'ar'
      ? store?.locationAr || (isFlagship ? FLAGSHIP_STORE_TEXT.location.ar : store?.location || '')
      : lang === 'ku'
        ? store?.locationKu || (isFlagship ? FLAGSHIP_STORE_TEXT.location.ku : store?.location || '')
        : store?.location || (isFlagship ? FLAGSHIP_STORE_TEXT.location.en : '');

  const deliveryNote =
    lang === 'ar'
      ? store?.deliveryNoteAr || (isFlagship ? FLAGSHIP_STORE_TEXT.deliveryNote.ar : store?.deliveryNote || '')
      : lang === 'ku'
        ? store?.deliveryNoteKu || (isFlagship ? FLAGSHIP_STORE_TEXT.deliveryNote.ku : store?.deliveryNote || '')
        : store?.deliveryNote || (isFlagship ? FLAGSHIP_STORE_TEXT.deliveryNote.en : '');

  const tagline =
    lang === 'ar'
      ? store?.taglineAr || (isFlagship ? FLAGSHIP_STORE_TEXT.tagline.ar : store?.tagline || '')
      : lang === 'ku'
        ? store?.taglineKu || (isFlagship ? FLAGSHIP_STORE_TEXT.tagline.ku : store?.tagline || '')
        : store?.tagline || (isFlagship ? FLAGSHIP_STORE_TEXT.tagline.en : '');

  const displayTitle =
    lang === 'ar' && arName
      ? `${name} | ${arName}`
      : lang === 'ku' && kuName
        ? `${name} | ${kuName}`
        : arName
          ? `${name} | ${arName}`
          : name;

  return {
    name,
    arabicName: arName,
    kurdishName: kuName,
    displayTitle,
    heroTitle,
    heroSubtitle,
    location,
    deliveryNote,
    tagline
  };
}

export function translateApiError(rawMessage: string | undefined | null, code?: string, lang: Lang = currentLang): string {
  const msg = String(rawMessage || '').trim();
  if (lang === 'en') return msg || 'Request failed.';

  if (code === 'SHOP_SUSPENDED' || /currently suspended/i.test(msg)) {
    return lang === 'ar'
      ? 'هذا المتجر موقوف حالياً ولا يمكن إرسال طلبات جديدة.'
      : 'ئەم فرۆشگایە لە ئێستادا ڕاگیراوە و ناتوانرێت داواکاری نوێ بنێردرێت.';
  }
  if (code === 'VARIANT_NOT_FOUND') {
    return lang === 'ar' ? 'الخيار المطلوب غير متوفر في هذا المتجر.' : 'ئەم جۆرە داواکراوە لەم فرۆشگایەدا بەردەست نییە.';
  }
  if (code === 'VARIANT_UNAVAILABLE') {
    return lang === 'ar' ? 'هذا المنتج أو الخيار غير متاح للشراء حالياً.' : 'ئەم بەرهەمە یان جۆرە لە ئێستادا بۆ کڕین بەردەست نییە.';
  }
  if (code === 'INSUFFICIENT_STOCK' || /insufficient stock|out of stock/i.test(msg)) {
    return lang === 'ar'
      ? 'عذراً، الكمية المطلوبة غير متوفرة حالياً في المخزون.'
      : 'ببورە، بڕی داواکراو لە ئێستادا لە کۆگادا نەماوە.';
  }
  if (/invalid username or password/i.test(msg)) {
    return t('owner.invalidCreds', undefined, lang);
  }
  if (/username and password/i.test(msg)) {
    return t('owner.missingCreds', undefined, lang);
  }
  if (/shop account has been suspended/i.test(msg)) {
    return lang === 'ar'
      ? 'تم إيقاف حساب هذا المتجر. تواصل مع إدارة المنصة.'
      : 'هەژماری ئەم فرۆشگایە ڕاگیراوە. پەیوەندی بە بەڕێوەبەری پلاتفۆرمەوە بکە.';
  }
  if (/current password is incorrect/i.test(msg)) {
    return lang === 'ar' ? 'كلمة المرور الحالية غير صحيحة.' : 'وشەی نهێنی ئێستا هەڵەیە.';
  }
  if (/new password must be at least 8/i.test(msg)) {
    return lang === 'ar'
      ? 'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.'
      : 'وشەی نهێنی نوێ دەبێت بەلایەنی کەم 8 پیت بێت.';
  }
  if (/please enter your full name/i.test(msg)) return t('bag.errFullName', undefined, lang);
  if (/valid iraqi phone/i.test(msg)) return t('bag.errPhone', undefined, lang);
  if (/select your governorate/i.test(msg)) return t('bag.errGov', undefined, lang);
  if (/enter your city|district/i.test(msg)) return t('bag.errCity', undefined, lang);
  if (/delivery address/i.test(msg)) return t('bag.errAddress', undefined, lang);
  if (/already exists/i.test(msg)) {
    return lang === 'ar'
      ? 'هذا الرمز أو الاسم مستخدم بالفعل في متجرك.'
      : 'ئەم کۆدە یان ناوە پێشتر لە فرۆشگاکەتدا هەیە.';
  }
  if (/authentication required|session expired/i.test(msg)) {
    return lang === 'ar' ? 'انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى.' : 'دانیشتنەکە بەسەرچوو، تکایە دووبارە بچۆ ژوورەوە.';
  }

  return msg || t('portal.requestFailed', { status: 'Error' }, lang);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
