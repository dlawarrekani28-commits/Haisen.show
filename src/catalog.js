export const STORE_INFO = {
  brand: 'HAISEN | هايسن',
  arabicName: 'Haisen للملابس الرجالية',
  location: 'Al-Mansour, Al-Mutahhid Center (مجمع المتحد سنتر), next to Maxi Mall, Baghdad, Iraq.',
  phones: ['07732517586', '07727380894'],
  delivery: 'Available across all governorates of Iraq, including Duhok.',
  booking: 'Inquiries and orders are handled via direct message on our social media accounts or by calling/visiting the store.',
  offerings: 'Men’s casual and winter wear, including half-zip pullovers and balloon-fit trousers (selected items in sizes M to 3XL).'
};

export const CATEGORIES = [
  { id: 'all', label: 'All Pieces', countLabel: '79' },
  { id: 'jackets', label: 'Jackets & Coats', countLabel: '12' },
  { id: 'tops', label: 'Tops', countLabel: '15' },
  { id: 'shoes', label: 'Shoes & Sneakers', countLabel: '15' },
  { id: 'pants', label: 'Pants', countLabel: '13' },
  { id: 'accessories', label: 'Accessories', countLabel: '15' },
  { id: 'more', label: 'Additional Items', countLabel: '9' }
];

const APPAREL_SIZES = ['M', 'L', 'XL', '2XL', '3XL'];
const SHOE_SIZES = ['40', '41', '42', '43', '44', '45', '46'];
const BELT_SIZES = ['85 cm', '95 cm', '105 cm', '115 cm'];
const ONE_SIZE = ['One Size'];

let nextVariantSeq = 880100001;
function makeProduct({
  id,
  sku,
  name,
  category,
  subCategory,
  type = 'HAISEN | هايسن',
  price,
  badge = '',
  description,
  image,
  sizes = APPAREL_SIZES,
  colors
}) {
  const variants = [];
  for (const color of colors) {
    for (const size of sizes) {
      variants.push({
        id: nextVariantSeq++,
        a: true,
        o: [size, color.name],
        hex: color.hex
      });
    }
  }
  return {
    id,
    sku,
    name,
    category,
    subCategory,
    type,
    price,
    badge,
    description,
    image,
    sizes,
    colors,
    variants
  };
}

export const ITEMS = [
  // =========================================================
  // 1. JACKETS & COATS (12)
  // =========================================================
  makeProduct({
    id: 'harrington-blouson-jacket',
    sku: 'HSN-JKT-001',
    name: 'Structured Cotton Harrington Jacket',
    category: 'jackets',
    subCategory: 'Blousons',
    price: 247500,
    badge: 'New',
    description: 'Tightly woven technical cotton Harrington blouson with stand collar, concealed front storm placket, and angled flap pockets.',
    image: '/src/assets/products/01_j-1.webp',
    colors: [
      { name: 'Warm Taupe', hex: '#7b6861' },
      { name: 'Obsidian Black', hex: '#1c1c1e' },
      { name: 'Olive Moss', hex: '#525944' }
    ]
  }),
  makeProduct({
    id: 'oatmeal-wool-overshirt-jacket',
    sku: 'HSN-JKT-002',
    name: 'Brushed Wool Patch-Pocket Jacket',
    category: 'jackets',
    subCategory: 'Wool Jackets',
    price: 277500,
    badge: 'Winter Edit',
    description: 'Architectural boxy wool-blend jacket featuring twin bellows utility pockets, structured shirt collar, and full winter lining.',
    image: '/src/assets/products/02_j-2.webp',
    colors: [
      { name: 'Oatmeal Melange', hex: '#b6a89b' },
      { name: 'Charcoal', hex: '#39393c' }
    ]
  }),
  makeProduct({
    id: 'lambskin-flight-jacket',
    sku: 'HSN-JKT-003',
    name: 'Full-Grain Lambskin Flight Jacket',
    category: 'jackets',
    subCategory: 'Leather Outerwear',
    price: 442500,
    badge: 'Signature',
    description: 'Supple full-grain black leather flight jacket with heavy ribbed hem, dual zip closure, and satin-lined interior.',
    image: '/src/assets/products/03_j-3.webp',
    colors: [
      { name: 'Jet Black', hex: '#181819' },
      { name: 'Dark Espresso', hex: '#3a2b24' }
    ]
  }),
  makeProduct({
    id: 'tobacco-suede-field-jacket',
    sku: 'HSN-JKT-004',
    name: 'Tobacco Suede Utility Jacket',
    category: 'jackets',
    subCategory: 'Suede Jackets',
    price: 367500,
    description: 'Velvety split suede zip jacket cut for easy layering over winter knitwear with chest seam pockets.',
    image: '/src/assets/products/04_j-4.webp',
    colors: [
      { name: 'Tobacco Brown', hex: '#755339' },
      { name: 'Sandstone', hex: '#b59d82' }
    ]
  }),
  makeProduct({
    id: 'espresso-corduroy-blouson',
    sku: 'HSN-JKT-005',
    name: 'Heavyweight Corduroy Collar Blouson',
    category: 'jackets',
    subCategory: 'Corduroy',
    price: 232500,
    description: '8-wale cotton corduroy winter blouson in deep espresso with two-way silver zipper and elastic cuffs.',
    image: '/src/assets/products/05_j-5.webp',
    colors: [
      { name: 'Espresso', hex: '#2e211e' },
      { name: 'Charcoal', hex: '#323234' }
    ]
  }),
  makeProduct({
    id: 'matte-technical-bomber',
    sku: 'HSN-JKT-006',
    name: 'Water-Repellent Matte Bomber',
    category: 'jackets',
    subCategory: 'Bombers',
    price: 240000,
    description: 'Windproof matte nylon shell bomber insulated for Baghdad winter evenings with clean minimal paneling.',
    image: '/src/assets/products/06_j-6.webp',
    colors: [
      { name: 'Obsidian Black', hex: '#191b1f' },
      { name: 'Slate Navy', hex: '#283242' }
    ]
  }),
  makeProduct({
    id: 'midnight-wool-mac-coat',
    sku: 'HSN-JKT-007',
    name: 'Tailored Wool-Blend Mac Overcoat',
    category: 'jackets',
    subCategory: 'Coats',
    price: 345000,
    badge: 'Winter Edit',
    description: 'Mid-thigh single-breasted tailored overcoat crafted in dense brushed wool-blend cloth with horn buttons.',
    image: '/src/assets/products/07_j-7.webp',
    colors: [
      { name: 'Midnight Navy', hex: '#1e2538' },
      { name: 'Charcoal', hex: '#2e2f33' }
    ]
  }),
  makeProduct({
    id: 'navy-moleskin-chore-jacket',
    sku: 'HSN-JKT-008',
    name: 'Moleskin Four-Pocket Chore Coat',
    category: 'jackets',
    subCategory: 'Workwear',
    price: 217500,
    description: 'Soft-brushed cotton moleskin work jacket featuring four architectural patch pockets and relaxed shoulders.',
    image: '/src/assets/products/08_j-8.webp',
    colors: [
      { name: 'Deep Navy', hex: '#20293d' },
      { name: 'Forest Olive', hex: '#434c3a' }
    ]
  }),
  makeProduct({
    id: 'charcoal-washed-trucker-jacket',
    sku: 'HSN-JKT-009',
    name: 'Washed Black Denim Trucker Jacket',
    category: 'jackets',
    subCategory: 'Denim Jackets',
    price: 210000,
    description: 'Cropped 14oz rinsed black denim jacket with quilted interior lining and antique nickel snap hardware.',
    image: '/src/assets/products/09_j-9.webp',
    colors: [
      { name: 'Washed Charcoal', hex: '#2b2d30' },
      { name: 'Vintage Indigo', hex: '#4a6482' }
    ]
  }),
  makeProduct({
    id: 'olive-ripstop-hooded-parka',
    sku: 'HSN-JKT-010',
    name: 'Insulated Ripstop Hooded Parka',
    category: 'jackets',
    subCategory: 'Parkas',
    price: 262500,
    description: 'Cropped winter parka with cozy fleece-lined hood, storm zipper, and ribbed cuffs built for cold fronts.',
    image: '/src/assets/products/10_j-10.webp',
    colors: [
      { name: 'Sage Olive', hex: '#888b6d' },
      { name: 'Black', hex: '#1c1c1e' }
    ]
  }),
  makeProduct({
    id: 'stone-check-hooded-windbreaker',
    sku: 'HSN-JKT-011',
    name: 'Windowpane Check Hooded Windbreaker',
    category: 'jackets',
    subCategory: 'Shell Jackets',
    price: 207000,
    description: 'Subtle tonal windowpane weave hooded jacket with relaxed drop-shoulder cut and drawcord hem.',
    image: '/src/assets/products/11_j-11.webp',
    colors: [
      { name: 'Stone Cream', hex: '#cfc4bc' },
      { name: 'Ash Grey', hex: '#8b8d91' }
    ]
  }),
  makeProduct({
    id: 'chestnut-cropped-leather-bomber',
    sku: 'HSN-JKT-012',
    name: 'Chestnut Vintage Leather Bomber',
    category: 'jackets',
    subCategory: 'Leather Outerwear',
    price: 412500,
    description: 'Dropped-shoulder vintage brown leather bomber with tonal rib-knit waistband and full storm zip.',
    image: '/src/assets/products/12_j-12.webp',
    colors: [
      { name: 'Chestnut Brown', hex: '#6c422c' },
      { name: 'Obsidian Black', hex: '#181819' }
    ]
  }),

  // =========================================================
  // 2. TOPS (15: T-shirts, polos, hoodies, sweaters, shirts)
  // =========================================================
  makeProduct({
    id: 'half-zip-pullover',
    sku: 'HSN-TOP-013',
    name: 'Merino Half-Zip Winter Pullover',
    category: 'tops',
    subCategory: 'Half-Zip Knitwear',
    price: 142500,
    badge: 'Bestseller',
    description: 'Signature HAISEN heavyweight ribbed merino half-zip pullover with high funnel collar and brushed metal pull.',
    image: '/src/assets/images/haisen_half_zip_pullover_1796739948277.jpg',
    colors: [
      { name: 'Charcoal Grey', hex: '#434549' },
      { name: 'Espresso', hex: '#3d2f2b' },
      { name: 'Olive', hex: '#4f5940' }
    ]
  }),
  makeProduct({
    id: 'charcoal-crewneck-knit',
    sku: 'HSN-TOP-014',
    name: 'Charcoal Merino Crewneck Knit',
    category: 'tops',
    subCategory: 'Sweaters',
    price: 142500,
    badge: 'Runway Look 1',
    description: 'Dense raglan-sleeve crewneck winter sweater spun from soft charcoal merino wool blend for an elevated boxy drape.',
    image: '/src/assets/images/haisen_charcoal_crewneck_knit_1796741526643.jpg',
    colors: [
      { name: 'Charcoal Heather', hex: '#4b4d52' },
      { name: 'Deep Slate', hex: '#1e3038' }
    ]
  }),
  makeProduct({
    id: 'heavyweight-casual-tee',
    sku: 'HSN-TOP-015',
    name: 'Heavyweight Boxy White Tee',
    category: 'tops',
    subCategory: 'T-Shirts',
    price: 82500,
    badge: 'Runway Look 2',
    description: '290 GSM interlock combed cotton boxy short-sleeve t-shirt with thick ribbed crew neck and clean dropped shoulders.',
    image: '/src/assets/images/haisen_white_boxy_tee_1796741526637.jpg',
    colors: [
      { name: 'Optic White', hex: '#f2f2ef' },
      { name: 'Off-White Ecru', hex: '#e7e2d8' }
    ]
  }),
  makeProduct({
    id: 'olive-fisherman-knit',
    sku: 'HSN-TOP-016',
    name: 'Olive Fisherman Ribbed Knit',
    category: 'tops',
    subCategory: 'Sweaters',
    price: 147000,
    badge: 'Runway Look 3',
    description: 'Chunky 5-gauge fisherman rib-knit crewneck sweater in deep olive moss with sculpted raglan shoulders.',
    image: '/src/assets/images/haisen_olive_knit_1796739942393.jpg',
    colors: [
      { name: 'Olive Moss', hex: '#55613e' },
      { name: 'Forest Pine', hex: '#2e3f30' }
    ]
  }),
  makeProduct({
    id: 'jet-black-oversized-tee',
    sku: 'HSN-TOP-017',
    name: 'Jet Black Heavyweight Boxy Tee',
    category: 'tops',
    subCategory: 'T-Shirts',
    price: 87000,
    badge: 'Runway Look 4',
    description: 'Relaxed drop-shoulder heavyweight jersey short-sleeve tee in deep jet black with thick ribbed neckline.',
    image: '/src/assets/images/haisen_black_oversized_tee_1796741527385.jpg',
    colors: [
      { name: 'Jet Black', hex: '#141416' },
      { name: 'Espresso Black', hex: '#2e2524' }
    ]
  }),
  makeProduct({
    id: 'rust-ribbed-sweater',
    sku: 'HSN-TOP-018',
    name: 'Rust Ribbed Crewneck Sweater',
    category: 'tops',
    subCategory: 'Sweaters',
    price: 142500,
    badge: 'Runway Look 5',
    description: 'Full-cardigan stitch ribbed sweater in warm rust terracotta wool-cotton yarn with structured cuff ribs.',
    image: '/src/assets/images/haisen_rust_sweater_1796739942258.jpg',
    colors: [
      { name: 'Rust Terracotta', hex: '#763b28' },
      { name: 'Charcoal', hex: '#383a3e' }
    ]
  }),
  makeProduct({
    id: 'heather-grey-sweatshirt',
    sku: 'HSN-TOP-019',
    name: 'Heather Grey Heavyweight Sweatshirt',
    category: 'tops',
    subCategory: 'Sweatshirts & Hoodies',
    price: 127500,
    badge: 'Runway Look 6',
    description: '460 GSM brushed loopback cotton fleece sweatshirt in heather marl grey for effortless everyday winter layering.',
    image: '/src/assets/products/14_heather-grey-sweatshirt.webp',
    colors: [
      { name: 'Heather Grey', hex: '#c5c7ca' },
      { name: 'Oatmeal', hex: '#d8d2c7' }
    ]
  }),
  makeProduct({
    id: 'brushed-winter-hoodie',
    sku: 'HSN-TOP-020',
    name: 'Umber Brushed Winter Pullover',
    category: 'tops',
    subCategory: 'Sweatshirts & Hoodies',
    price: 132000,
    description: 'Ultra-soft organic French terry winter fleece crewneck in rich dark umber with drop shoulders.',
    image: '/src/assets/products/15_brushed-winter-hoodie.webp',
    colors: [
      { name: 'Dark Umber', hex: '#3e3530' },
      { name: 'Charcoal', hex: '#2c2c2f' }
    ]
  }),
  makeProduct({
    id: 'heavyweight-black-hoodie',
    sku: 'HSN-TOP-021',
    name: 'Sage Garment-Dyed Fleece Crewneck',
    category: 'tops',
    subCategory: 'Sweatshirts & Hoodies',
    price: 132000,
    description: 'Boxy winter fleece pullover in muted sage-stone pigment wash with pre-shrunk ribbed trims.',
    image: '/src/assets/products/16_heavyweight-black-hoodie.webp',
    colors: [
      { name: 'Sage Stone', hex: '#63685f' },
      { name: 'Jet Black', hex: '#1c1d1f' }
    ]
  }),
  makeProduct({
    id: 'cocoa-brushed-oxford-shirt',
    sku: 'HSN-TOP-022',
    name: 'Cocoa Brushed Cotton Oxford Shirt',
    category: 'tops',
    subCategory: 'Shirts',
    price: 117000,
    description: 'Peach-finished brushed cotton button-down shirt tailored for clean smart-casual styling.',
    image: '/src/assets/products/19_t-19.webp',
    colors: [
      { name: 'Cocoa Brown', hex: '#5d4a44' },
      { name: 'Off-White', hex: '#ece9e1' }
    ]
  }),
  makeProduct({
    id: 'sand-twill-overshirt',
    sku: 'HSN-TOP-023',
    name: 'Sand Wool-Twill Flap Overshirt',
    category: 'tops',
    subCategory: 'Shirts',
    price: 138000,
    description: 'Structured brushed wool-twill overshirt with dual chest flap pockets for effortless mid-layer warmth.',
    image: '/src/assets/products/20_t-20.webp',
    colors: [
      { name: 'Warm Sand', hex: '#a59385' },
      { name: 'Charcoal', hex: '#3f4042' }
    ]
  }),
  makeProduct({
    id: 'burgundy-check-flannel-shirt',
    sku: 'HSN-TOP-024',
    name: 'Brushed Tartan Check Flannel Shirt',
    category: 'tops',
    subCategory: 'Shirts',
    price: 123000,
    description: 'Double-brushed yarn-dyed plaid cotton flannel shirt in burgundy, cream, and brown.',
    image: '/src/assets/products/21_t-21.webp',
    colors: [
      { name: 'Burgundy Plaid', hex: '#5f3a40' },
      { name: 'Forest Plaid', hex: '#324438' }
    ]
  }),
  makeProduct({
    id: 'espresso-mock-half-zip',
    sku: 'HSN-TOP-025',
    name: 'Espresso Cashmere-Wool Half-Zip',
    category: 'tops',
    subCategory: 'Half-Zip Knitwear',
    price: 157500,
    badge: 'Winter Edit',
    description: 'Fine-gauge cashmere-merino half-zip knit in deep espresso with tonal zip closure.',
    image: '/src/assets/products/22_t-22.webp',
    colors: [
      { name: 'Deep Espresso', hex: '#312b2a' },
      { name: 'Charcoal', hex: '#3c3e42' }
    ]
  }),
  makeProduct({
    id: 'indigo-knit-polo-cardigan',
    sku: 'HSN-TOP-026',
    name: 'Indigo Collared Knit Polo Jacket',
    category: 'tops',
    subCategory: 'Polos & Knitwear',
    price: 168000,
    description: 'Heavyweight boiled-wool collar polo cardigan featuring horn buttons and lower patch pockets.',
    image: '/src/assets/products/23_t-23.webp',
    colors: [
      { name: 'Indigo Navy', hex: '#2e415e' },
      { name: 'Espresso', hex: '#3c312d' }
    ]
  }),
  makeProduct({
    id: 'olive-merino-half-zip-knit',
    sku: 'HSN-TOP-027',
    name: 'Moss Merino-Cotton Half-Zip Knit',
    category: 'tops',
    subCategory: 'Half-Zip Knitwear',
    price: 153000,
    description: 'Textured olive moss half-zip pullover blending breathable merino wool with structured combed cotton.',
    image: '/src/assets/products/24_t-24.webp',
    colors: [
      { name: 'Moss Olive', hex: '#434a34' },
      { name: 'Midnight Navy', hex: '#242c3c' }
    ]
  }),

  // =========================================================
  // 3. SHOES & SNEAKERS (15)
  // =========================================================
  makeProduct({
    id: 'grey-suede-mesh-runners',
    sku: 'HSN-SHOE-028',
    name: 'Slate Grey Suede Low Sneakers',
    category: 'shoes',
    subCategory: 'Sneakers',
    type: 'Haisen للملابس الرجالية',
    price: 172500,
    badge: 'Runway Look 1',
    description: 'Italian suede upper sneakers in slate grey with tonal heel tab and stitched cushioned cupsole.',
    image: '/src/assets/products/25_grey-suede-mesh-runners.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Slate Grey', hex: '#7c7e80' },
      { name: 'Charcoal', hex: '#383a3d' }
    ]
  }),
  makeProduct({
    id: 'cream-retro-court-sneakers',
    sku: 'HSN-SHOE-029',
    name: 'Chalk & Black Stripe Retro Court Sneakers',
    category: 'shoes',
    subCategory: 'Sneakers',
    type: 'Haisen للملابس الرجالية',
    price: 177000,
    badge: 'Runway Look 6',
    description: 'White and chalk leather retro low-top court sneakers featuring a light suede toe cap, contrast black stripes, and black sole.',
    image: '/src/assets/images/haisen_cream_retro_court_1796741549491.jpg',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Chalk / Black', hex: '#e6e3dc' },
      { name: 'Pure White', hex: '#f4f4f1' }
    ]
  }),
  makeProduct({
    id: 'canvas-toecap-sneakers',
    sku: 'HSN-SHOE-030',
    name: 'Black & Cream Cupsole Sneakers',
    category: 'shoes',
    subCategory: 'Sneakers',
    type: 'Haisen للملابس الرجالية',
    price: 165000,
    badge: 'Runway Look 2',
    description: 'Sleek low-top leather-and-nubuck contrast sneaker pairing matte black uppers with a crisp cream vulcanized sole.',
    image: '/src/assets/products/27_canvas-toecap-sneakers.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Black / Cream', hex: '#232325' },
      { name: 'All Black', hex: '#141415' }
    ]
  }),
  makeProduct({
    id: 'triple-white-court-sneakers',
    sku: 'HSN-SHOE-031',
    name: 'Triple-White Leather Court Sneakers',
    category: 'shoes',
    subCategory: 'Sneakers',
    type: 'Haisen للملابس الرجالية',
    price: 187500,
    badge: 'Runway Look 4',
    description: 'Architectural full-grain white calfskin court sneakers with breathable leather footbed and stitched Margom-style sole.',
    image: '/src/assets/products/28_triple-white-court-sneakers.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Triple White', hex: '#f2f2f0' },
      { name: 'Off-White', hex: '#e7e4dc' }
    ]
  }),
  makeProduct({
    id: 'tan-suede-trail-derbies',
    sku: 'HSN-SHOE-032',
    name: 'Camel Suede Alpine Trail Boots',
    category: 'shoes',
    subCategory: 'Boots',
    type: 'Haisen للملابس الرجالية',
    price: 217500,
    badge: 'Runway Look 3',
    description: 'Golden camel suede alpine trail lace-up boots with D-ring eyelets, olive laces, and heavy winter lug sole.',
    image: '/src/assets/images/haisen_tan_trail_boots_1796741527478.jpg',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Camel Suede', hex: '#b2834c' },
      { name: 'Dark Espresso', hex: '#392a24' }
    ]
  }),
  makeProduct({
    id: 'black-lug-sole-derbies',
    sku: 'HSN-SHOE-033',
    name: 'Grained Calfskin Lug-Sole Derbies',
    category: 'shoes',
    subCategory: 'Derbies',
    type: 'Haisen للملابس الرجالية',
    price: 210000,
    badge: 'Runway Look 5',
    description: 'Matte black grained calfskin lace-up derbies built with a rounded toe box and thick lugged rubber winter sole.',
    image: '/src/assets/images/haisen_black_lug_derbies_1796741528956.jpg',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Matte Black', hex: '#171718' },
      { name: 'Deep Charcoal', hex: '#282524' }
    ]
  }),
  makeProduct({
    id: 'espresso-laceup-dress-boots',
    sku: 'HSN-SHOE-034',
    name: 'Espresso Suede Lace-Up Service Boots',
    category: 'shoes',
    subCategory: 'Boots',
    type: 'Haisen للملابس الرجالية',
    price: 225000,
    description: 'Hand-lasted water-resistant suede service boots built for wide trousers and winter denim.',
    image: '/src/assets/products/29_tan-suede-trail-derbies.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Espresso', hex: '#3b2d28' },
      { name: 'Black', hex: '#1a1a1c' }
    ]
  }),
  makeProduct({
    id: 'dark-oak-desert-chukkas',
    sku: 'HSN-SHOE-035',
    name: 'Dark Oak Suede Chukka Boots',
    category: 'shoes',
    subCategory: 'Boots',
    type: 'Haisen للملابس الرجالية',
    price: 192000,
    description: 'Clean three-eyelet desert chukka boots crafted in soft dark oak suede with dark tonal crepe-profile sole.',
    image: '/src/assets/products/32_s-32.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Dark Oak', hex: '#3c2e28' },
      { name: 'Sandstone', hex: '#a68c74' }
    ]
  }),
  makeProduct({
    id: 'triple-jet-suede-sneakers',
    sku: 'HSN-SHOE-036',
    name: 'Triple-Jet Suede Low Sneakers',
    category: 'shoes',
    subCategory: 'Sneakers',
    type: 'Haisen للملابس الرجالية',
    price: 180000,
    description: 'All-black Italian suede low-profile sneakers with tonal waxed cotton laces and cushioned insole.',
    image: '/src/assets/products/33_s-33.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Triple Jet', hex: '#1c1c1e' },
      { name: 'Charcoal', hex: '#3e4044' }
    ]
  }),
  makeProduct({
    id: 'black-calfskin-white-sole',
    sku: 'HSN-SHOE-037',
    name: 'Black Calfskin Cupsole Sneakers',
    category: 'shoes',
    subCategory: 'Sneakers',
    type: 'Haisen للملابس الرجالية',
    price: 183000,
    description: 'Smooth black full-grain calfskin sneaker balanced on a crisp off-white stitched rubber sole.',
    image: '/src/assets/products/34_s-34.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Black / White', hex: '#1f2023' },
      { name: 'Navy / White', hex: '#242f44' }
    ]
  }),
  makeProduct({
    id: 'sandstone-suede-lows',
    sku: 'HSN-SHOE-038',
    name: 'Sandstone Monochromatic Sneakers',
    category: 'shoes',
    subCategory: 'Sneakers',
    type: 'Haisen للملابس الرجالية',
    price: 172500,
    description: 'Warm tonal sandstone suede sneaker crafted with matte tonal outsole for neutral winter styling.',
    image: '/src/assets/products/35_s-35.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Sandstone', hex: '#a99581' },
      { name: 'Taupe', hex: '#887b70' }
    ]
  }),
  makeProduct({
    id: 'oatmeal-suede-mid-top',
    sku: 'HSN-SHOE-039',
    name: 'Oatmeal Suede Mid-Top Sneakers',
    category: 'shoes',
    subCategory: 'High-Tops',
    type: 'Haisen للملابس الرجالية',
    price: 195000,
    description: 'Supportive ankle-cut winter sneaker in soft oatmeal suede with padded leather collar.',
    image: '/src/assets/products/36_s-36.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Oatmeal', hex: '#bfb2a0' },
      { name: 'Charcoal', hex: '#383a3e' }
    ]
  }),
  makeProduct({
    id: 'stone-layered-runner',
    sku: 'HSN-SHOE-040',
    name: 'Stone Paneled Studio Runners',
    category: 'shoes',
    subCategory: 'Runners',
    type: 'Haisen للملابس الرجالية',
    price: 192000,
    description: 'Multi-panel suede and tumbled leather trainer built on a sculpted white outsole for long city walks.',
    image: '/src/assets/products/37_s-37.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Stone Grey', hex: '#c8c3ba' },
      { name: 'Ash Slate', hex: '#7a7c80' }
    ]
  }),
  makeProduct({
    id: 'pebble-nubuck-cupsole',
    sku: 'HSN-SHOE-041',
    name: 'Pebble Nubuck Clean Court Shoes',
    category: 'shoes',
    subCategory: 'Sneakers',
    type: 'Haisen للملابس الرجالية',
    price: 177000,
    description: 'Minimalist seamless-toe nubuck sneaker in pebble beige with tonal vulcanized rubber profile.',
    image: '/src/assets/products/38_s-38.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Pebble Beige', hex: '#c9bfb3' },
      { name: 'Chalk', hex: '#e8e3da' }
    ]
  }),
  makeProduct({
    id: 'black-suede-loafers',
    sku: 'HSN-SHOE-042',
    name: 'Black Suede Slip-On Dress Loafers',
    category: 'shoes',
    subCategory: 'Loafers',
    type: 'Haisen للملابس الرجالية',
    price: 198000,
    badge: 'Tailored',
    description: 'Unlined Italian black suede apron loafer with flexible leather-trimmed sole for tailored trousers.',
    image: '/src/assets/products/39_s-39.webp',
    sizes: SHOE_SIZES,
    colors: [
      { name: 'Matte Black', hex: '#1d1d1f' },
      { name: 'Dark Espresso', hex: '#3c2e28' }
    ]
  }),

  // =========================================================
  // 4. PANTS (12: jeans, cargo pants, trousers, joggers)
  // =========================================================
  makeProduct({
    id: 'balloon-fit-trousers',
    sku: 'HSN-PNT-043',
    name: 'Corduroy Balloon-Fit Trousers',
    category: 'pants',
    subCategory: 'Trousers',
    price: 127500,
    badge: 'Bestseller',
    description: 'HAISEN signature wide balloon-fit corduroy trousers with double front pleats and tapered ankle drape. Sizes M to 3XL.',
    image: '/src/assets/images/haisen_balloon_trousers_1796739941873.jpg',
    colors: [
      { name: 'Espresso Brown', hex: '#382a23' },
      { name: 'Charcoal', hex: '#313236' },
      { name: 'Sandstone', hex: '#9e8b76' }
    ]
  }),
  makeProduct({
    id: 'relaxed-wide-denim',
    sku: 'HSN-PNT-044',
    name: 'Relaxed Wide-Leg Denim Jeans',
    category: 'pants',
    subCategory: 'Jeans',
    price: 132000,
    badge: 'Runway Look 1',
    description: '13.5oz washed indigo cotton denim cut in a relaxed straight-wide leg with subtle whisker fading.',
    image: '/src/assets/products/40_relaxed-wide-denim.webp',
    colors: [
      { name: 'Mid Indigo', hex: '#4a6887' },
      { name: 'Charcoal Black', hex: '#2e3034' }
    ]
  }),
  makeProduct({
    id: 'sand-wash-baggy-jeans',
    sku: 'HSN-PNT-045',
    name: 'Vintage Sand-Wash Baggy Jeans',
    category: 'pants',
    subCategory: 'Jeans',
    price: 138000,
    badge: 'Runway Look 2',
    description: 'Rigid heavyweight denim treated with an authentic warm sand-wash patina and extra-wide leg opening.',
    image: '/src/assets/products/41_sand-wash-baggy-jeans.webp',
    colors: [
      { name: 'Vintage Sand Indigo', hex: '#637582' },
      { name: 'Ice Blue', hex: '#9ab4ca' }
    ]
  }),
  makeProduct({
    id: 'raw-selvage-straight-jeans',
    sku: 'HSN-PNT-046',
    name: 'Deep Indigo Heavyweight Denim',
    category: 'pants',
    subCategory: 'Jeans',
    price: 135000,
    description: 'Dense rinsed indigo denim cut with room through the thigh for clean stacking over winter boots.',
    image: '/src/assets/products/42_ice-blue-baggy-jeans.webp',
    colors: [
      { name: 'Deep Indigo', hex: '#2f4562' },
      { name: 'Jet Black', hex: '#1d1e21' }
    ]
  }),
  makeProduct({
    id: 'sky-wash-wide-denim',
    sku: 'HSN-PNT-047',
    name: 'Sky-Wash Relaxed Wide Denim',
    category: 'pants',
    subCategory: 'Jeans',
    price: 135000,
    badge: 'Runway Look 6',
    description: 'Washed sky-blue cotton comfort-stretch wide jeans styled effortlessly with crewneck knits and court shoes.',
    image: '/src/assets/products/43_charcoal-wash-wide-jeans.webp',
    colors: [
      { name: 'Sky Wash', hex: '#6586ad' },
      { name: 'Mid Indigo', hex: '#445d7b' }
    ]
  }),
  makeProduct({
    id: 'ice-blue-baggy-jeans',
    sku: 'HSN-PNT-048',
    name: 'Ice-Blue Wide Baggy Jeans',
    category: 'pants',
    subCategory: 'Jeans',
    price: 138000,
    badge: 'Runway Look 4',
    description: 'Sun-faded pale ice-blue baggy streetwear jeans crafted in 100% cotton denim with wide straight hems.',
    image: '/src/assets/products/44_sky-wash-wide-denim.webp',
    colors: [
      { name: 'Ice Blue', hex: '#a6bed4' },
      { name: 'Washed Grey', hex: '#67696e' }
    ]
  }),
  makeProduct({
    id: 'woodland-utility-cargo-pants',
    sku: 'HSN-PNT-049',
    name: 'Woodland Utility Multi-Cargo Pants',
    category: 'pants',
    subCategory: 'Cargo Pants',
    price: 144000,
    description: 'Heavy ripstop oversized cargo pants featuring gusseted bellows pockets and elongated drawcord waist.',
    image: '/src/assets/products/45_p-45.webp',
    colors: [
      { name: 'Woodland Camo', hex: '#555b48' },
      { name: 'Olive Solid', hex: '#4b523f' }
    ]
  }),
  makeProduct({
    id: 'charcoal-wash-wide-jeans',
    sku: 'HSN-PNT-079',
    name: 'Charcoal Mineral-Wash Wide Jeans',
    category: 'pants',
    subCategory: 'Jeans',
    price: 141000,
    badge: 'Runway Look 5',
    description: '14oz charcoal mineral-washed straight-wide cotton denim with subtle vintage whiskering and relaxed drape over boots.',
    image: '/src/assets/images/haisen_charcoal_wide_jeans_1796741527842.jpg',
    colors: [
      { name: 'Charcoal Wash', hex: '#434549' },
      { name: 'Jet Black', hex: '#1a1b1d' }
    ]
  }),
  makeProduct({
    id: 'charcoal-wash-wide-cargo',
    sku: 'HSN-PNT-050',
    name: 'Faded Indigo Distressed Cargo Denim',
    category: 'pants',
    subCategory: 'Cargo Pants',
    price: 157500,
    description: 'Layered cargo denim trousers combining washed charcoal-indigo tones with utility flap pockets.',
    image: '/src/assets/products/46_p-46.webp',
    colors: [
      { name: 'Washed Charcoal Indigo', hex: '#46525e' },
      { name: 'Black Rinse', hex: '#232426' }
    ]
  }),
  makeProduct({
    id: 'khaki-twill-cargo-trousers',
    sku: 'HSN-PNT-051',
    name: 'Field Khaki Relaxed Cargo Pants',
    category: 'pants',
    subCategory: 'Cargo Pants',
    price: 135000,
    description: 'Heavy brushed cotton twill cargo trousers in stone khaki with relaxed drape and concealed ankle toggles.',
    image: '/src/assets/products/47_p-47.webp',
    colors: [
      { name: 'Field Khaki', hex: '#9e8f77' },
      { name: 'Black', hex: '#1d1e20' }
    ]
  }),
  makeProduct({
    id: 'espresso-wool-drawstring-trousers',
    sku: 'HSN-PNT-052',
    name: 'Espresso Wool-Blend Drawstring Trousers',
    category: 'pants',
    subCategory: 'Trousers',
    price: 147000,
    description: 'Tailored elastic-waist winter trousers in dark espresso brushed twill wool for sharp comfort.',
    image: '/src/assets/products/48_p-48.webp',
    colors: [
      { name: 'Dark Espresso', hex: '#382f2d' },
      { name: 'Charcoal Grey', hex: '#45464a' }
    ]
  }),
  makeProduct({
    id: 'navy-chalkstripe-pleated-trousers',
    sku: 'HSN-PNT-053',
    name: 'Navy Chalkstripe Tailored Trousers',
    category: 'pants',
    subCategory: 'Trousers',
    price: 153000,
    description: 'Classic midnight navy subtle stripe cotton-flannel stretch trousers with relaxed tapered silhouette.',
    image: '/src/assets/products/49_p-49.webp',
    colors: [
      { name: 'Midnight Navy', hex: '#262f42' },
      { name: 'Charcoal', hex: '#323438' }
    ]
  }),
  makeProduct({
    id: 'heavyweight-black-fleece-joggers',
    sku: 'HSN-PNT-054',
    name: 'Heavyweight Tapered Fleece Joggers',
    category: 'pants',
    subCategory: 'Joggers',
    price: 117000,
    description: 'Structured 450 GSM organic cotton tapered winter joggers with deep zipped side pockets.',
    image: '/src/assets/products/50_p-50.webp',
    colors: [
      { name: 'Jet Black', hex: '#18181a' },
      { name: 'Heather Grey', hex: '#9ea0a4' }
    ]
  }),

  // =========================================================
  // 5. ACCESSORIES (15: 3 watches, 3 sunglasses, 3 belts, 3 bags, 3 wallets)
  // =========================================================
  makeProduct({
    id: 'chrono-date-dress-watch',
    sku: 'HSN-ACC-055',
    name: 'Chrono-Date Rose & Black Watch',
    category: 'accessories',
    subCategory: 'Watches',
    price: 247500,
    description: '40mm polished rose-gold case timepiece with matte black sunray dial, sub-second register, and stitched leather strap.',
    image: '/src/assets/products/51_a-watch-51.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Rose Gold / Black', hex: '#b68964' },
      { name: 'Silver / Black', hex: '#a4a7ac' }
    ]
  }),
  makeProduct({
    id: 'brushed-steel-chronograph-watch',
    sku: 'HSN-ACC-056',
    name: 'Brushed Steel Automatic Field Watch',
    category: 'accessories',
    subCategory: 'Watches',
    price: 277500,
    badge: 'Precision',
    description: '316L brushed stainless steel link watch with multi-dial complication and scratch-resistant sapphire crystal.',
    image: '/src/assets/products/52_a-watch-52.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Brushed Silver', hex: '#b4b7bc' },
      { name: 'Gunmetal', hex: '#4b4e54' }
    ]
  }),
  makeProduct({
    id: 'heritage-moonphase-watch',
    sku: 'HSN-ACC-057',
    name: 'Heritage Moonphase Leather Watch',
    category: 'accessories',
    subCategory: 'Watches',
    price: 262500,
    description: 'Architectural silver-and-espresso leather dress watch featuring Arabic numerals and moonphase indicator.',
    image: '/src/assets/products/53_a-watch-53.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Espresso / White', hex: '#543c2e' },
      { name: 'Black / White', hex: '#1e1f21' }
    ]
  }),
  makeProduct({
    id: 'matte-black-sunglasses',
    sku: 'HSN-ACC-058',
    name: 'Matte Black Acetate Sunglasses',
    category: 'accessories',
    subCategory: 'Sunglasses',
    price: 112500,
    badge: 'Runway Look 4',
    description: 'Handcrafted Italian cellulose acetate rectangular frames with UV400 smoked lenses and 5-barrel steel hinges.',
    image: '/src/assets/products/54_matte-black-sunglasses.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Matte Black', hex: '#18181a' },
      { name: 'Dark Tortoise', hex: '#4a3525' }
    ]
  }),
  makeProduct({
    id: 'cobalt-tint-acetate-sunglasses',
    sku: 'HSN-ACC-059',
    name: 'Cobalt Lens Square Sunglasses',
    category: 'accessories',
    subCategory: 'Sunglasses',
    price: 117000,
    description: 'Modern wide-bridge square acetate sunglasses finished with glare-cutting cobalt polarized optics.',
    image: '/src/assets/products/55_a-sun-55.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Black / Cobalt', hex: '#283c6b' },
      { name: 'Smoke Grey', hex: '#525459' }
    ]
  }),
  makeProduct({
    id: 'olive-tortoise-sunglasses',
    sku: 'HSN-ACC-060',
    name: 'Olive Architectural Frame Sunglasses',
    category: 'accessories',
    subCategory: 'Sunglasses',
    price: 117000,
    description: 'Warm translucent olive green bio-acetate sunglasses paired with soft amber gradient sun lenses.',
    image: '/src/assets/products/56_a-sun-56.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Olive Acetate', hex: '#5c603f' },
      { name: 'Espresso', hex: '#3d2f28' }
    ]
  }),
  makeProduct({
    id: 'black-leather-buckle-belt',
    sku: 'HSN-ACC-061',
    name: 'Full-Grain Black Leather Belt',
    category: 'accessories',
    subCategory: 'Belts',
    price: 82500,
    badge: 'Runway Look 1',
    description: '35mm vegetable-tanned full-grain black cowhide leather belt finished with a solid brushed nickel pin buckle.',
    image: '/src/assets/products/57_black-leather-buckle-belt.webp',
    sizes: BELT_SIZES,
    colors: [
      { name: 'Jet Black', hex: '#1a1a1c' },
      { name: 'Espresso', hex: '#3b2b24' }
    ]
  }),
  makeProduct({
    id: 'espresso-suede-dress-belt',
    sku: 'HSN-ACC-062',
    name: 'Espresso Italian Suede Dress Belt',
    category: 'accessories',
    subCategory: 'Belts',
    price: 87000,
    description: 'Soft dark brown calf suede belt lined with smooth tonal leather, engineered to pair with wool trousers.',
    image: '/src/assets/products/58_a-belt-58.webp',
    sizes: BELT_SIZES,
    colors: [
      { name: 'Dark Espresso', hex: '#3d2c26' },
      { name: 'Tobacco Tan', hex: '#7c583c' }
    ]
  }),
  makeProduct({
    id: 'midnight-smooth-waist-belt',
    sku: 'HSN-ACC-063',
    name: 'Minimalist Calfskin Denim Belt',
    category: 'accessories',
    subCategory: 'Belts',
    price: 78000,
    description: 'Clean-edge matte black dress and denim waist belt with low-profile silver roller buckle.',
    image: '/src/assets/products/59_a-belt-59.webp',
    sizes: BELT_SIZES,
    colors: [
      { name: 'Matte Black', hex: '#161618' },
      { name: 'Slate', hex: '#43464b' }
    ]
  }),
  makeProduct({
    id: 'black-canvas-tote',
    sku: 'HSN-ACC-064',
    name: 'Structured Black Canvas Shoulder Tote',
    category: 'accessories',
    subCategory: 'Bags',
    price: 127500,
    badge: 'Runway Look 4',
    description: '20oz heavy matte black duck-canvas carryall with brushed gunmetal D-rings, detachable crossbody strap, and laptop sleeve.',
    image: '/src/assets/images/haisen_black_tote_1796739942885.jpg',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Matte Black', hex: '#19191b' },
      { name: 'Charcoal', hex: '#3b3d40' }
    ]
  }),
  makeProduct({
    id: 'full-grain-leather-backpack',
    sku: 'HSN-ACC-065',
    name: 'Full-Grain Brown Leather City Pack',
    category: 'accessories',
    subCategory: 'Bags',
    price: 292500,
    badge: 'Leather Goods',
    description: 'Handcrafted full-grain pebbled chestnut leather commuter backpack with padded 16" laptop compartment.',
    image: '/src/assets/products/60_a-bag-60.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Chestnut Brown', hex: '#5b392b' },
      { name: 'Obsidian Black', hex: '#1c1c1e' }
    ]
  }),
  makeProduct({
    id: 'rolltop-commuter-backpack',
    sku: 'HSN-ACC-066',
    name: 'Weatherproof Roll-Top Utility Pack',
    category: 'accessories',
    subCategory: 'Bags',
    price: 217500,
    description: 'Technical waxed-canvas and full-grain leather trim roll-top backpack designed for city travel.',
    image: '/src/assets/products/61_a-bag-61.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Jet Black', hex: '#171719' },
      { name: 'Olive', hex: '#4b513e' }
    ]
  }),
  makeProduct({
    id: 'rfid-espresso-bifold-wallet',
    sku: 'HSN-ACC-067',
    name: 'RFID Espresso Leather Bifold Wallet',
    category: 'accessories',
    subCategory: 'Wallets',
    price: 102000,
    description: 'Slim full-grain calfskin bifold wallet with RFID protection, 8 card slots, and full billfold divider.',
    image: '/src/assets/products/62_a-wal-62.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Dark Espresso', hex: '#4c3027' },
      { name: 'Black', hex: '#19191b' }
    ]
  }),
  makeProduct({
    id: 'cognac-bridle-passport-wallet',
    sku: 'HSN-ACC-068',
    name: 'Cognac Bridle Leather Coat Wallet',
    category: 'accessories',
    subCategory: 'Wallets',
    price: 112500,
    description: 'Refined long pocket and passport wallet crafted in supple vegetable-tanned cognac leather.',
    image: '/src/assets/products/63_a-wal-63.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Cognac Tan', hex: '#9f5b2d' },
      { name: 'Espresso', hex: '#4b3126' }
    ]
  }),
  makeProduct({
    id: 'saddle-tan-zip-card-wallet',
    sku: 'HSN-ACC-069',
    name: 'Saddle Tan Zip Card & Cash Case',
    category: 'accessories',
    subCategory: 'Wallets',
    price: 93000,
    description: 'Compact front-pocket leather cardholder featuring smooth brass zipper and wool-felt lining.',
    image: '/src/assets/products/64_a-wal-64.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Saddle Tan', hex: '#aa6634' },
      { name: 'Obsidian Black', hex: '#1b1b1d' }
    ]
  }),

  // =========================================================
  // 6. ADDITIONAL FASHION ITEMS (9 -> Total 78!)
  // =========================================================
  makeProduct({
    id: 'sterling-box-chain',
    sku: 'HSN-ADD-070',
    name: 'Sterling Silver Box-Chain Necklace',
    category: 'more',
    subCategory: 'Jewelry',
    price: 97500,
    badge: 'Runway Look 6',
    description: 'Brushed 925 sterling silver 3mm Venetian box-chain necklace (52cm) with custom lobster clasp.',
    image: '/src/assets/images/haisen_silver_chain_1796739943001.jpg',
    sizes: ['50 cm', '55 cm'],
    colors: [
      { name: 'Brushed Silver', hex: '#c8cace' },
      { name: 'Oxidized Silver', hex: '#7f8287' }
    ]
  }),
  makeProduct({
    id: 'pine-merino-ribbed-beanie',
    sku: 'HSN-ADD-071',
    name: 'Forest Ribbed Merino-Blend Beanie',
    category: 'more',
    subCategory: 'Headwear',
    price: 63000,
    description: 'Soft two-ply merino wool winter watch beanie in deep forest green with turn-up ribbed cuff.',
    image: '/src/assets/products/65_m-65.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Forest Green', hex: '#243a2e' },
      { name: 'Midnight Navy', hex: '#232c40' }
    ]
  }),
  makeProduct({
    id: 'heather-grey-cashmere-beanie',
    sku: 'HSN-ADD-072',
    name: 'Heather Grey Cashmere-Merino Beanie',
    category: 'more',
    subCategory: 'Headwear',
    price: 72000,
    description: 'Seamless knit cashmere and extra-fine merino beanie engineered for itch-free warmth.',
    image: '/src/assets/products/66_m-66.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Heather Grey', hex: '#b6b8bc' },
      { name: 'Charcoal', hex: '#434549' }
    ]
  }),
  makeProduct({
    id: 'espresso-cashmere-scarf',
    sku: 'HSN-ADD-073',
    name: 'Espresso Ribbed Cashmere Winter Scarf',
    category: 'more',
    subCategory: 'Scarves',
    price: 108000,
    badge: 'Winter Edit',
    description: 'Generous 200cm ribbed cashmere-merino scarf in warm dark espresso for draped winter overcoat layering.',
    image: '/src/assets/products/67_m-67.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Dark Espresso', hex: '#4c3e38' },
      { name: 'Heather Grey', hex: '#b2b4b8' }
    ]
  }),
  makeProduct({
    id: 'midnight-navy-wool-scarf',
    sku: 'HSN-ADD-074',
    name: 'Midnight Navy Heavyweight Wool Scarf',
    category: 'more',
    subCategory: 'Scarves',
    price: 102000,
    description: 'Plush double-knit winter scarf in midnight navy merino yarn with clean selvedge edges.',
    image: '/src/assets/products/68_m-68.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Midnight Navy', hex: '#1e2536' },
      { name: 'Black', hex: '#171719' }
    ]
  }),
  makeProduct({
    id: 'tan-leather-utility-folio',
    sku: 'HSN-ADD-075',
    name: 'Full-Grain Leather Document & Tech Folio',
    category: 'more',
    subCategory: 'Travel Goods',
    price: 172500,
    description: 'Vegetable-tanned tan leather zippered carry-all folio with soft wool-felt interior for tablets and travel documents.',
    image: '/src/assets/products/69_m-69.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Warm Tan', hex: '#a45c2a' },
      { name: 'Dark Brown', hex: '#493125' }
    ]
  }),
  makeProduct({
    id: 'black-ribbed-cotton-socks',
    sku: 'HSN-ADD-076',
    name: 'Heavyweight Ribbed Crew Socks (Black)',
    category: 'more',
    subCategory: 'Essentials',
    price: 27000,
    description: 'Cushioned heavyweight combed-cotton winter crew socks engineered to stay upright with boots and sneakers.',
    image: '/src/assets/products/70_m-70.webp',
    sizes: ['39-42', '43-46'],
    colors: [
      { name: 'Jet Black', hex: '#18181a' }
    ]
  }),
  makeProduct({
    id: 'ecru-ribbed-cotton-socks',
    sku: 'HSN-ADD-077',
    name: 'Heavyweight Ribbed Crew Socks (Ecru)',
    category: 'more',
    subCategory: 'Essentials',
    price: 27000,
    description: 'Natural unbleached ecru cotton-blend ribbed crew socks with reinforced heel and toe box.',
    image: '/src/assets/products/71_m-71.webp',
    sizes: ['39-42', '43-46'],
    colors: [
      { name: 'Natural Ecru', hex: '#efede7' }
    ]
  }),
  makeProduct({
    id: 'washed-black-twill-cap',
    sku: 'HSN-ADD-078',
    name: 'Washed Black Structured Canvas Cap',
    category: 'more',
    subCategory: 'Headwear',
    price: 57000,
    description: 'Six-panel brushed cotton canvas cap with curved brim and adjustable rear strap.',
    image: '/src/assets/products/72_m-72.webp',
    sizes: ONE_SIZE,
    colors: [
      { name: 'Washed Black', hex: '#232427' },
      { name: 'Olive', hex: '#4b523f' }
    ]
  })
];

export const ITEM_MAP = new Map(ITEMS.map((item) => [item.id, item]));

export const LOOKS = [
  {
    index: 0,
    name: 'The City Edit',
    description: 'Charcoal merino knit, full-grain belt, wide-leg denim, and slate suede sneakers.',
    model640: 'https://reel-ref-try-the-look.vercel.app/assets/model-1-640.webp',
    model1080: 'https://reel-ref-try-the-look.vercel.app/assets/original-look-1.webp',
    pins: [
      { num: 1, productId: 'charcoal-crewneck-knit', x: 48, y: 29 },
      { num: 2, productId: 'black-leather-buckle-belt', x: 48, y: 47 },
      { num: 3, productId: 'relaxed-wide-denim', x: 52, y: 65 },
      { num: 4, productId: 'grey-suede-mesh-runners', x: 64, y: 95 }
    ]
  },
  {
    index: 1,
    name: 'Al-Mansour Winter',
    description: 'Heavyweight boxy white tee, vintage sand-wash baggy denim, and monochrome court sneakers.',
    model640: 'https://reel-ref-try-the-look.vercel.app/assets/model-5-640.webp',
    model1080: 'https://reel-ref-try-the-look.vercel.app/assets/original-look-5.webp',
    pins: [
      { num: 1, productId: 'heavyweight-casual-tee', x: 48, y: 30 },
      { num: 2, productId: 'sand-wash-baggy-jeans', x: 50, y: 64 },
      { num: 3, productId: 'canvas-toecap-sneakers', x: 59, y: 96 }
    ]
  },
  {
    index: 2,
    name: 'Gallery Opening',
    description: 'Olive fisherman ribbed knit paired with corduroy balloon-fit trousers and trail boots.',
    model640: 'https://reel-ref-try-the-look.vercel.app/assets/model-4-640.webp',
    model1080: 'https://reel-ref-try-the-look.vercel.app/assets/original-look-4.webp',
    pins: [
      { num: 1, productId: 'olive-fisherman-knit', x: 49, y: 30 },
      { num: 2, productId: 'balloon-fit-trousers', x: 50, y: 64 },
      { num: 3, productId: 'tan-suede-trail-derbies', x: 60, y: 96 }
    ]
  },
  {
    index: 3,
    name: 'Baghdad Studio',
    description: 'Matte black sunglasses, boxy tee, structured canvas tote, ice-blue denim, and triple-white sneakers.',
    model640: 'https://reel-ref-try-the-look.vercel.app/assets/model-6-640.webp',
    model1080: 'https://reel-ref-try-the-look.vercel.app/assets/original-look-6.webp',
    pins: [
      { num: 1, productId: 'matte-black-sunglasses', x: 51, y: 9 },
      { num: 2, productId: 'jet-black-oversized-tee', x: 53, y: 31 },
      { num: 3, productId: 'black-canvas-tote', x: 31, y: 34 },
      { num: 4, productId: 'ice-blue-baggy-jeans', x: 51, y: 64 },
      { num: 5, productId: 'triple-white-court-sneakers', x: 59, y: 96 }
    ]
  },
  {
    index: 4,
    name: 'Layered Knit Edit',
    description: 'Rust terracotta ribbed knit, faded indigo wide denim, and espresso suede Chelsea boots.',
    model640: 'https://reel-ref-try-the-look.vercel.app/assets/model-3-640.webp',
    model1080: 'https://reel-ref-try-the-look.vercel.app/assets/original-look-3.webp',
    pins: [
      { num: 1, productId: 'rust-ribbed-sweater', x: 50, y: 30 },
      { num: 2, productId: 'charcoal-wash-wide-jeans', x: 51, y: 65 },
      { num: 3, productId: 'black-lug-sole-derbies', x: 61, y: 96 }
    ]
  },
  {
    index: 5,
    name: 'Everyday Winter',
    description: 'Sterling box chain, heather grey heavyweight sweatshirt, sky-wash wide denim, and chalk low sneakers.',
    model640: 'https://reel-ref-try-the-look.vercel.app/assets/model-2-640.webp',
    model1080: 'https://reel-ref-try-the-look.vercel.app/assets/original-look-2.webp',
    pins: [
      { num: 1, productId: 'sterling-box-chain', x: 52, y: 19 },
      { num: 2, productId: 'heather-grey-sweatshirt', x: 51, y: 32 },
      { num: 3, productId: 'sky-wash-wide-denim', x: 51, y: 65 },
      { num: 4, productId: 'cream-retro-court-sneakers', x: 67, y: 95 }
    ]
  }
];

export const CATALOG = {
  source: 'HAISEN | هايسن — Al-Mansour, Baghdad',
  items: ITEMS,
  looks: LOOKS
};
