import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { ITEMS, STORE_INFO } from './src/catalog.js';

interface CatalogVariant {
  id: number;
  a: boolean;
  o: string[];
  hex?: string;
}

interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  subCategory: string;
  price: number;
  image: string;
  variants: CatalogVariant[];
}

interface OrderCustomerInput {
  fullName: string;
  phone: string;
  governorate: string;
  city: string;
  address: string;
  notes?: string;
}

interface OrderedLineItem {
  productId: string;
  sku: string;
  name: string;
  variantId: number;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  image: string;
}

interface PersistedOrder {
  orderNumber: string;
  idempotencyKey: string;
  createdAt: string;
  baghdadTime: string;
  customer: OrderCustomerInput;
  items: OrderedLineItem[];
  totalQuantity: number;
  totalAmount: number;
  storeEmail: string;
  emailDelivered: boolean;
  deliveryProvider: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname);
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const ORDERS_FILE = path.resolve(DATA_DIR, 'orders.json');
const PORT = Number(process.env.PORT) || 3000;
const STORE_EMAIL = (process.env.STORE_ORDER_EMAIL || 'dilwerrekani3@gmail.com').trim();

const ALLOWED_GOVERNORATES = new Set([
  'Baghdad',
  'Erbil',
  'Sulaymaniyah',
  'Duhok',
  'Basra',
  'Nineveh (Mosul)',
  'Najaf',
  'Karbala',
  'Kirkuk',
  'Anbar',
  'Babil',
  'Wasit',
  'Maysan',
  'Dhi Qar',
  'Al-Muthanna',
  'Al-Qadisiyyah',
  'Diyala',
  'Saladin',
  'Halabja'
]);

// Build authoritative server-side variant lookup from catalog.js
const serverVariantMap = new Map<number, { item: CatalogProduct; variant: CatalogVariant }>();
for (const rawItem of ITEMS as CatalogProduct[]) {
  for (const variant of rawItem.variants) {
    serverVariantMap.set(variant.id, { item: rawItem, variant });
  }
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function money(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
}

function readOrders(): PersistedOrder[] {
  try {
    if (!fs.existsSync(ORDERS_FILE)) return [];
    const raw = fs.readFileSync(ORDERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PersistedOrder[]) : [];
  } catch {
    return [];
  }
}

function writeOrders(orders: PersistedOrder[]): void {
  if (!ORDERS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid order storage path.');
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = path.resolve(DATA_DIR, `orders.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary storage path.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(orders, null, 2), 'utf8');
  fs.renameSync(tmpFile, ORDERS_FILE);
}

function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `HSN-${y}${m}${d}-${code}`;
}

function formatBaghdadTime(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Baghdad',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function isEmailConfigured(): { configured: boolean; provider: 'resend' | 'smtp' | 'none' } {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim()) {
    return { configured: true, provider: 'resend' };
  }
  if (
    process.env.SMTP_USER &&
    process.env.SMTP_USER.trim() &&
    process.env.SMTP_PASS &&
    process.env.SMTP_PASS.trim()
  ) {
    return { configured: true, provider: 'smtp' };
  }
  return { configured: false, provider: 'none' };
}

function buildOrderEmailContent(order: PersistedOrder): { subject: string; text: string; html: string } {
  const subject = `New HAISEN Order ${order.orderNumber} — ${money(order.totalAmount)} (${order.customer.governorate})`;

  const linesText = order.items
    .map(
      (it, idx) =>
        `${idx + 1}. ${it.name} (${it.sku}) | Size: ${it.size} | Color: ${it.color || 'Standard'} | Qty: ${it.quantity} | Unit: ${money(it.unitPrice)} | Total: ${money(it.lineTotal)}`
    )
    .join('\n');

  const text = [
    `NEW ONLINE ORDER — ${STORE_INFO.brand}`,
    `Order Number: ${order.orderNumber}`,
    `Order Date & Time (Baghdad): ${order.baghdadTime}`,
    ``,
    `CUSTOMER DETAILS`,
    `Full Name: ${order.customer.fullName}`,
    `Mobile Phone: ${order.customer.phone}`,
    `Governorate: ${order.customer.governorate}`,
    `City: ${order.customer.city}`,
    `Delivery Address: ${order.customer.address}`,
    order.customer.notes ? `Notes: ${order.customer.notes}` : '',
    ``,
    `ORDERED ITEMS (${order.totalQuantity} pieces)`,
    linesText,
    ``,
    `TOTAL ORDER AMOUNT: ${money(order.totalAmount)}`,
    `Delivery: ${STORE_INFO.delivery}`
  ]
    .filter((line) => line !== '')
    .join('\n');

  const rowsHtml = order.items
    .map(
      (it) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e4;font-size:13px;">
          <strong>${escapeHtml(it.name)}</strong><br/>
          <span style="color:#66625c;font-size:11px;">${escapeHtml(it.sku)}</span>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e4;font-size:13px;">${escapeHtml(it.size)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e4;font-size:13px;">${escapeHtml(it.color || 'Standard')}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e4;font-size:13px;text-align:center;">${it.quantity}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e4;font-size:13px;text-align:right;">${escapeHtml(money(it.unitPrice))}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e4;font-size:13px;text-align:right;font-weight:600;">${escapeHtml(money(it.lineTotal))}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:Helvetica,Arial,sans-serif;color:#151413;max-width:640px;margin:0 auto;padding:24px;border:1px solid #e4e4e4;background:#ffffff;">
      <p style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#66625c;margin:0 0 6px;">HAISEN | هايسن — ONLINE ORDER</p>
      <h1 style="font-size:22px;font-weight:500;margin:0 0 14px;">Order ${escapeHtml(order.orderNumber)}</h1>
      <p style="font-size:13px;color:#66625c;margin:0 0 20px;">Placed on ${escapeHtml(order.baghdadTime)} (Baghdad time)</p>

      <div style="background:#fafaf9;border:1px solid #e4e4e4;padding:14px 16px;margin-bottom:20px;">
        <h2 style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;margin:0 0 10px;">Customer & Delivery Information</h2>
        <p style="margin:4px 0;font-size:13px;"><strong>Full Name:</strong> ${escapeHtml(order.customer.fullName)}</p>
        <p style="margin:4px 0;font-size:13px;"><strong>Phone:</strong> ${escapeHtml(order.customer.phone)}</p>
        <p style="margin:4px 0;font-size:13px;"><strong>Governorate:</strong> ${escapeHtml(order.customer.governorate)}</p>
        <p style="margin:4px 0;font-size:13px;"><strong>City:</strong> ${escapeHtml(order.customer.city)}</p>
        <p style="margin:4px 0;font-size:13px;"><strong>Address:</strong> ${escapeHtml(order.customer.address)}</p>
        ${order.customer.notes ? `<p style="margin:4px 0;font-size:13px;"><strong>Notes:</strong> ${escapeHtml(order.customer.notes)}</p>` : ''}
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
        <thead>
          <tr style="background:#151413;color:#ffffff;">
            <th style="padding:8px;text-align:left;font-size:11px;text-transform:uppercase;">Product</th>
            <th style="padding:8px;text-align:left;font-size:11px;text-transform:uppercase;">Size</th>
            <th style="padding:8px;text-align:left;font-size:11px;text-transform:uppercase;">Color</th>
            <th style="padding:8px;text-align:center;font-size:11px;text-transform:uppercase;">Qty</th>
            <th style="padding:8px;text-align:right;font-size:11px;text-transform:uppercase;">Unit</th>
            <th style="padding:8px;text-align:right;font-size:11px;text-transform:uppercase;">Line</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <p style="text-align:right;font-size:16px;font-weight:600;margin:0 0 16px;">Total Order Amount: ${escapeHtml(money(order.totalAmount))}</p>
      <p style="font-size:12px;color:#66625c;border-top:1px solid #e4e4e4;padding-top:12px;margin:0;">
        HAISEN | هايسن · ${escapeHtml(STORE_INFO.location)} · ${escapeHtml(STORE_INFO.delivery)}
      </p>
    </div>
  `;

  return { subject, text, html };
}

async function sendStoreOrderEmail(order: PersistedOrder): Promise<string> {
  const emailCfg = isEmailConfigured();
  if (!emailCfg.configured) {
    throw new Error('EMAIL_NOT_CONFIGURED');
  }

  const { subject, text, html } = buildOrderEmailContent(order);

  if (emailCfg.provider === 'resend') {
    const fromAddr = (process.env.SMTP_FROM || 'HAISEN Orders <onboarding@resend.dev>').trim();
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [STORE_EMAIL],
        subject,
        text,
        html
      })
    });
    if (!res.ok) {
      const bodyText = await res.text();
      throw new Error(`RESEND_HTTP_${res.status}: ${bodyText.slice(0, 160)}`);
    }
    return 'resend';
  }

  const port = Number(process.env.SMTP_PORT) || 465;
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const user = process.env.SMTP_USER!.trim();
  const pass = process.env.SMTP_PASS!.trim();
  const from = (process.env.SMTP_FROM || `HAISEN Orders <${user}>`).trim();

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });

  await transporter.sendMail({
    from,
    to: STORE_EMAIL,
    subject,
    text,
    html
  });
  return 'smtp';
}

function normalizePhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[\s()-]+/g, '');
  if (!/^\+?\d{9,16}$/.test(cleaned)) return '';
  return cleaned;
}

function validateAndBuildOrder(body: unknown): {
  error?: string;
  idempotencyKey?: string;
  customer?: OrderCustomerInput;
  items?: OrderedLineItem[];
  totalQuantity?: number;
  totalAmount?: number;
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid order payload.' };
  }
  const payload = body as Record<string, unknown>;

  const rawKey = typeof payload.idempotencyKey === 'string' ? payload.idempotencyKey.trim() : '';
  if (!rawKey || !/^[a-zA-Z0-9_-]{8,80}$/.test(rawKey)) {
    return { error: 'Missing or invalid order submission key.' };
  }

  const rawCustomer = payload.customer;
  if (!rawCustomer || typeof rawCustomer !== 'object' || Array.isArray(rawCustomer)) {
    return { error: 'Customer delivery details are required.' };
  }
  const c = rawCustomer as Record<string, unknown>;

  const fullName = typeof c.fullName === 'string' ? c.fullName.trim() : '';
  const phone = normalizePhone(c.phone);
  const governorate = typeof c.governorate === 'string' ? c.governorate.trim() : '';
  const city = typeof c.city === 'string' ? c.city.trim() : '';
  const address = typeof c.address === 'string' ? c.address.trim() : '';
  const notes = typeof c.notes === 'string' ? c.notes.trim().slice(0, 300) : '';

  if (fullName.length < 2 || fullName.length > 100) {
    return { error: 'Please enter your full name (2–100 characters).' };
  }
  if (!phone) {
    return { error: 'Please enter a valid Iraqi mobile phone number (9–15 digits).' };
  }
  if (!governorate || (!ALLOWED_GOVERNORATES.has(governorate) && (governorate.length < 2 || governorate.length > 60))) {
    return { error: 'Please select your governorate.' };
  }
  if (city.length < 2 || city.length > 80) {
    return { error: 'Please enter your city or district.' };
  }
  if (address.length < 5 || address.length > 240) {
    return { error: 'Please enter your complete delivery address (street, nearest landmark).' };
  }

  if (!Array.isArray(payload.items) || payload.items.length === 0 || payload.items.length > 60) {
    return { error: 'Your bag is empty or contains too many line items.' };
  }

  const mergedQuantities = new Map<number, number>();
  for (const entry of payload.items) {
    if (!entry || typeof entry !== 'object') {
      return { error: 'Invalid bag item entry.' };
    }
    const e = entry as Record<string, unknown>;
    const variantId = Number(e.id);
    const qty = Number(e.quantity);
    if (!Number.isSafeInteger(variantId) || !Number.isSafeInteger(qty) || qty < 1 || qty > 20) {
      return { error: 'Invalid item variant or quantity.' };
    }
    const found = serverVariantMap.get(variantId);
    if (!found || !found.variant.a) {
      return { error: 'One of the selected items or sizes is currently unavailable.' };
    }
    const nextQty = Math.min(20, (mergedQuantities.get(variantId) || 0) + qty);
    mergedQuantities.set(variantId, nextQty);
  }

  const items: OrderedLineItem[] = [];
  let totalQuantity = 0;
  let totalAmount = 0;

  for (const [variantId, quantity] of mergedQuantities.entries()) {
    const found = serverVariantMap.get(variantId)!;
    const unitPrice = found.item.price;
    const lineTotal = Number((unitPrice * quantity).toFixed(2));
    totalQuantity += quantity;
    totalAmount = Number((totalAmount + lineTotal).toFixed(2));
    items.push({
      productId: found.item.id,
      sku: found.item.sku,
      name: found.item.name,
      variantId,
      size: found.variant.o[0] || '',
      color: found.variant.o[1] || '',
      quantity,
      unitPrice,
      lineTotal,
      image: found.item.image
    });
  }

  return {
    idempotencyKey: rawKey,
    customer: { fullName, phone, governorate, city, address, notes },
    items,
    totalQuantity,
    totalAmount
  };
}

let writeQueue: Promise<void> = Promise.resolve();

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const cfg = isEmailConfigured();
    res.json({
      ok: true,
      emailConfigured: cfg.configured
    });
  });

  app.post('/api/orders', async (req: Request, res: Response) => {
    const check = validateAndBuildOrder(req.body);
    if (check.error || !check.customer || !check.items || !check.idempotencyKey) {
      res.status(400).json({ error: check.error || 'Invalid order details.' });
      return;
    }

    // Check duplicate submission key before sending any email
    const existingOrders = readOrders();
    const existing = existingOrders.find((o) => o.idempotencyKey === check.idempotencyKey);
    if (existing && existing.emailDelivered) {
      res.status(200).json({
        ok: true,
        duplicate: true,
        order: {
          orderNumber: existing.orderNumber,
          createdAt: existing.createdAt,
          baghdadTime: existing.baghdadTime,
          customer: existing.customer,
          items: existing.items,
          totalQuantity: existing.totalQuantity,
          totalAmount: existing.totalAmount,
          emailDelivered: true
        }
      });
      return;
    }

    const now = new Date();
    const orderRecord: PersistedOrder = {
      orderNumber: generateOrderNumber(),
      idempotencyKey: check.idempotencyKey,
      createdAt: now.toISOString(),
      baghdadTime: formatBaghdadTime(now),
      customer: check.customer,
      items: check.items,
      totalQuantity: check.totalQuantity || 0,
      totalAmount: check.totalAmount || 0,
      storeEmail: STORE_EMAIL,
      emailDelivered: false,
      deliveryProvider: 'none'
    };

    try {
      const provider = await sendStoreOrderEmail(orderRecord);
      orderRecord.emailDelivered = true;
      orderRecord.deliveryProvider = provider;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown email failure';
      if (message === 'EMAIL_NOT_CONFIGURED') {
        res.status(503).json({
          code: 'EMAIL_NOT_CONFIGURED',
          error:
            'Automatic store email is not yet configured on this server (SMTP_USER/SMTP_PASS or RESEND_API_KEY needed). Please place your order using the WhatsApp button below.'
        });
        return;
      }
      console.error('Order email delivery error:', message);
      res.status(502).json({
        code: 'EMAIL_DELIVERY_FAILED',
        error:
          'We could not deliver your order notification to the store right now. Please try again in a moment or send via WhatsApp.'
      });
      return;
    }

    // Persist confirmed order safely via serialized queue
    try {
      await (writeQueue = writeQueue.then(() => {
        const latest = readOrders();
        latest.push(orderRecord);
        writeOrders(latest);
      }));
    } catch (err) {
      console.error('Failed to persist order file:', err);
      res.status(500).json({
        code: 'ORDER_STORAGE_FAILED',
        error: 'Order email was sent, but local storage failed. Please contact the store with your phone number.'
      });
      return;
    }

    res.status(201).json({
      ok: true,
      order: {
        orderNumber: orderRecord.orderNumber,
        createdAt: orderRecord.createdAt,
        baghdadTime: orderRecord.baghdadTime,
        customer: orderRecord.customer,
        items: orderRecord.items,
        totalQuantity: orderRecord.totalQuantity,
        totalAmount: orderRecord.totalAmount,
        emailDelivered: true
      }
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await import('vite');
    const viteServer = await vite.createServer({
      server: { middlewareMode: true },
      appType: 'custom'
    });
    app.use(viteServer.middlewares);
    app.use('*', async (req: Request, res: Response, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(ROOT_DIR, 'index.html');
        let html = fs.readFileSync(indexPath, 'utf8');
        html = await viteServer.transformIndexHtml(req.originalUrl, html);
        res.status(200).setHeader('Content-Type', 'text/html').end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HAISEN showroom server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
