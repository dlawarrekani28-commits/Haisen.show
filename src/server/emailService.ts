import nodemailer from 'nodemailer';

export interface EmailOrderItem {
  name: string;
  sku: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface EmailOrderPayload {
  shopName: string;
  shopArabicName: string;
  shopLocation: string;
  shopDelivery: string;
  recipientEmail: string;
  currency?: string;
  orderNumber: string;
  baghdadTime: string;
  customer: {
    fullName: string;
    phone: string;
    governorate: string;
    city: string;
    address: string;
    notes?: string;
  };
  items: EmailOrderItem[];
  totalQuantity: number;
  totalAmount: number;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function money(amount: number, currency = 'IQD'): string {
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0
  }).format(Math.round(Number.isFinite(amount) ? amount : 0));
  return `${formatted} IQD`;
}

export function isEmailConfigured(): { configured: boolean; provider: 'resend' | 'smtp' | 'none' } {
  if (process.env['RESEND_API_KEY'] && process.env['RESEND_API_KEY'].trim()) {
    return { configured: true, provider: 'resend' };
  }
  if (
    process.env['SMTP_USER'] &&
    process.env['SMTP_USER'].trim() &&
    process.env['SMTP_PASS'] &&
    process.env['SMTP_PASS'].trim()
  ) {
    return { configured: true, provider: 'smtp' };
  }
  return { configured: false, provider: 'none' };
}

function buildOrderEmailContent(order: EmailOrderPayload): {
  subject: string;
  text: string;
  html: string;
} {
  const brandLine = order.shopArabicName
    ? `${order.shopName} | ${order.shopArabicName}`
    : order.shopName;
  const cur = order.currency || 'IQD';
  const subject = `New ${order.shopName} Order ${order.orderNumber} — ${money(order.totalAmount, cur)} (${order.customer.governorate})`;

  const linesText = order.items
    .map(
      (it, idx) =>
        `${idx + 1}. ${it.name} (${it.sku}) | Size: ${it.size} | Color: ${it.color || 'Standard'} | Qty: ${it.quantity} | Unit: ${money(it.unitPrice, cur)} | Total: ${money(it.lineTotal, cur)}`
    )
    .join('\n');

  const text = [
    `NEW ONLINE ORDER — ${brandLine}`,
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
    `TOTAL ORDER AMOUNT: ${money(order.totalAmount, cur)}`,
    order.shopDelivery ? `Delivery: ${order.shopDelivery}` : ''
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
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e4;font-size:13px;text-align:right;">${escapeHtml(money(it.unitPrice, cur))}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e4;font-size:13px;text-align:right;font-weight:600;">${escapeHtml(money(it.lineTotal, cur))}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:Helvetica,Arial,sans-serif;color:#151413;max-width:640px;margin:0 auto;padding:24px;border:1px solid #e4e4e4;background:#ffffff;">
      <p style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#66625c;margin:0 0 6px;">${escapeHtml(brandLine)} — ONLINE ORDER</p>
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

      <p style="text-align:right;font-size:16px;font-weight:600;margin:0 0 16px;">Total Order Amount: ${escapeHtml(money(order.totalAmount, cur))}</p>
      <p style="font-size:12px;color:#66625c;border-top:1px solid #e4e4e4;padding-top:12px;margin:0;">
        ${escapeHtml(brandLine)} · ${escapeHtml(order.shopLocation)} · ${escapeHtml(order.shopDelivery)}
      </p>
    </div>
  `;

  return { subject, text, html };
}

export async function dispatchStoreOrderEmail(
  order: EmailOrderPayload
): Promise<{ delivered: boolean; provider: string }> {
  const emailCfg = isEmailConfigured();
  const recipient = order.recipientEmail.trim();
  if (!emailCfg.configured || !recipient) {
    return { delivered: false, provider: 'none' };
  }

  const { subject, text, html } = buildOrderEmailContent(order);

  if (emailCfg.provider === 'resend') {
    const fromAddr = (
      process.env['SMTP_FROM'] || `${order.shopName} Orders <onboarding@resend.dev>`
    ).trim();
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env['RESEND_API_KEY']!.trim()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [recipient],
        subject,
        text,
        html
      })
    });
    if (!res.ok) {
      const bodyText = await res.text();
      throw new Error(`RESEND_HTTP_${res.status}: ${bodyText.slice(0, 160)}`);
    }
    return { delivered: true, provider: 'resend' };
  }

  const port = Number(process.env['SMTP_PORT']) || 465;
  const host = (process.env['SMTP_HOST'] || 'smtp.gmail.com').trim();
  const user = process.env['SMTP_USER']!.trim();
  const pass = process.env['SMTP_PASS']!.trim();
  const from = (process.env['SMTP_FROM'] || `${order.shopName} Orders <${user}>`).trim();

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });

  await transporter.sendMail({
    from,
    to: recipient,
    subject,
    text,
    html
  });

  return { delivered: true, provider: 'smtp' };
}
