import type { Lang } from '../i18n/index.ts';

function sanitizeCsvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function downloadCsvReport(
  filename: string,
  columns: string[],
  rows: Array<Array<string | number>>
): void {
  const lines = [
    columns.map(sanitizeCsvCell).join(','),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(','))
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function parseCsvProductsText(csvText: string): Array<Record<string, string>> {
  const text = csvText.replace(/^\uFEFF/, '').trim();
  if (!text) return [];
  const rawLines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length < 2) return [];

  const splitRow = (line: string): string[] => {
    const cells: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };

  const headers = splitRow(rawLines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const findIdx = (aliases: string[]) =>
    headers.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));

  const idxName = findIdx(['name', 'productname', 'title']);
  const idxNameAr = findIdx(['namear', 'arabicname']);
  const idxNameKu = findIdx(['nameku', 'kurdishname']);
  const idxSku = findIdx(['sku']);
  const idxBarcode = findIdx(['barcode', 'ean']);
  const idxCat = findIdx(['category', 'categoryslug']);
  const idxSubCat = findIdx(['subcategory']);
  const idxBrand = findIdx(['brand', 'brandlabel']);
  const idxSell = findIdx(['sellingprice', 'price']);
  const idxCost = findIdx(['wholesalecost', 'cost', 'purchasecost']);
  const idxMin = findIdx(['minstock', 'minstocklevel']);
  const idxQty = findIdx(['stockqty', 'qty', 'stock', 'onhand']);
  const idxSize = findIdx(['size', 'sizelabel']);
  const idxColor = findIdx(['color', 'colorname']);
  const idxImg = findIdx(['imageurl', 'image', 'primaryimageurl']);

  const parsed: Array<Record<string, string>> = [];
  for (let r = 1; r < rawLines.length; r++) {
    const cols = splitRow(rawLines[r]);
    const name = idxName >= 0 ? cols[idxName] || '' : cols[0] || '';
    if (!name) continue;
    parsed.push({
      name,
      nameAr: idxNameAr >= 0 ? cols[idxNameAr] || '' : '',
      nameKu: idxNameKu >= 0 ? cols[idxNameKu] || '' : '',
      sku: idxSku >= 0 ? cols[idxSku] || '' : '',
      barcode: idxBarcode >= 0 ? cols[idxBarcode] || '' : '',
      categorySlug: idxCat >= 0 ? cols[idxCat] || 'more' : 'more',
      subCategory: idxSubCat >= 0 ? cols[idxSubCat] || '' : '',
      brandLabel: idxBrand >= 0 ? cols[idxBrand] || '' : '',
      sellingPrice: idxSell >= 0 ? cols[idxSell] || '15000' : '15000',
      wholesaleCost: idxCost >= 0 ? cols[idxCost] || '' : '',
      minStockLevel: idxMin >= 0 ? cols[idxMin] || '3' : '3',
      stockQty: idxQty >= 0 ? cols[idxQty] || '0' : '0',
      sizeLabel: idxSize >= 0 ? cols[idxSize] || 'M' : 'M',
      colorName: idxColor >= 0 ? cols[idxColor] || 'Black' : 'Black',
      imageUrl: idxImg >= 0 ? cols[idxImg] || '' : ''
    });
  }
  return parsed;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1500);
}

// Pure binary PDF generator embedding crisp HTML5 Canvas JPEG pages (supports English, Arabic & Kurdish RTL natively)
function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  let len = 0;
  for (const c of chunks) len += c.length;
  const out = new Uint8Array(len);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

function buildMultiPagePdfFromJpegs(
  pages: Array<{ bytes: Uint8Array; width: number; height: number }>
): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [enc.encode('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')];
  const offsets: number[] = [0];
  let bytePos = parts[0].length;

  const pushObj = (objNum: number, bodyChunks: Array<string | Uint8Array>) => {
    offsets[objNum] = bytePos;
    const head = enc.encode(`${objNum} 0 obj\n`);
    const tail = enc.encode('\nendobj\n');
    const inner = bodyChunks.map((c) => (typeof c === 'string' ? enc.encode(c) : c));
    const full = concatBytes([head, ...inner, tail]);
    parts.push(full);
    bytePos += full.length;
  };

  // Object 1: Catalog, Object 2: Pages
  // Each page uses 3 objects: Page (3 + i*3), Contents (4 + i*3), Image XObject (5 + i*3)
  const pageRefs: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageRefs.push(`${3 + i * 3} 0 R`);
  }

  pushObj(1, [`<< /Type /Catalog /Pages 2 0 R >>`]);
  pushObj(2, [`<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pages.length} >>`]);

  // Standard A4 Landscape points: 842 x 595
  const pageW = 842;
  const pageH = 595;

  for (let i = 0; i < pages.length; i++) {
    const pageNum = 3 + i * 3;
    const contentNum = 4 + i * 3;
    const imgNum = 5 + i * 3;
    const p = pages[i];

    const streamStr = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
    pushObj(pageNum, [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imgNum} 0 R >> >> /Contents ${contentNum} 0 R >>`
    ]);
    pushObj(contentNum, [`<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream`]);
    pushObj(imgNum, [
      `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`,
      p.bytes,
      `\nendstream`
    ]);
  }

  const xrefOffset = bytePos;
  const totalObjs = 2 + pages.length * 3;
  let xref = `xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= totalObjs; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  parts.push(enc.encode(xref));
  return concatBytes(parts);
}

export async function downloadPdfReport(opts: {
  filename: string;
  shopTitle: string;
  reportTitle: string;
  dateRangeLabel: string;
  lang: Lang;
  summary: Array<{ label: string; value: string }>;
  columns: string[];
  rows: Array<Array<string | number>>;
}): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  const W = 1684;
  const H = 1190;
  const pad = 64;
  const isRtl = opts.lang === 'ar' || opts.lang === 'ku';
  const fontStack = isRtl
    ? `'IBM Plex Sans Arabic', 'Noto Sans Arabic', sans-serif`
    : `'Plus Jakarta Sans', Inter, Helvetica, Arial, sans-serif`;

  const rowH = 38;
  const firstPageTableTop = 270;
  const nextPageTableTop = 140;
  const bottomLimit = H - 72;

  const pages: Array<{ bytes: Uint8Array; width: number; height: number }> = [];
  let rowIdx = 0;
  let pageNo = 1;

  while (rowIdx < opts.rows.length || pageNo === 1) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    ctx.direction = isRtl ? 'rtl' : 'ltr';
    const xStart = isRtl ? W - pad : pad;

    // Header bar
    ctx.fillStyle = '#151413';
    ctx.font = `600 30px ${fontStack}`;
    ctx.textAlign = isRtl ? 'right' : 'left';
    ctx.fillText(opts.shopTitle, xStart, 72);

    ctx.fillStyle = '#66625c';
    ctx.font = `500 20px ${fontStack}`;
    ctx.fillText(`${opts.reportTitle}  ·  ${opts.dateRangeLabel}`, xStart, 106);

    ctx.textAlign = isRtl ? 'left' : 'right';
    ctx.font = `500 18px ${fontStack}`;
    ctx.fillText(`Page ${pageNo}`, isRtl ? pad : W - pad, 72);

    ctx.strokeStyle = '#e4e1db';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, 126);
    ctx.lineTo(W - pad, 126);
    ctx.stroke();

    let y = pageNo === 1 ? firstPageTableTop : nextPageTableTop;

    // Summary boxes on Page 1
    if (pageNo === 1 && opts.summary.length > 0) {
      const boxCount = Math.min(4, opts.summary.length);
      const gap = 16;
      const availW = W - pad * 2 - gap * (boxCount - 1);
      const boxW = availW / boxCount;
      for (let b = 0; b < boxCount; b++) {
        const s = opts.summary[b];
        const bx = isRtl ? W - pad - (b + 1) * boxW - b * gap : pad + b * (boxW + gap);
        ctx.fillStyle = '#fafaf9';
        ctx.fillRect(bx, 148, boxW, 92);
        ctx.strokeStyle = '#e4e1db';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, 148, boxW, 92);

        ctx.fillStyle = '#66625c';
        ctx.font = `600 16px ${fontStack}`;
        ctx.textAlign = isRtl ? 'right' : 'left';
        ctx.fillText(s.label, isRtl ? bx + boxW - 18 : bx + 18, 180, boxW - 36);

        ctx.fillStyle = '#151413';
        ctx.font = `700 24px ${fontStack}`;
        ctx.fillText(s.value, isRtl ? bx + boxW - 18 : bx + 18, 218, boxW - 36);
      }
    }

    // Table header
    const cols = opts.columns.length > 0 ? opts.columns : ['Item'];
    const colW = (W - pad * 2) / cols.length;
    ctx.fillStyle = '#151413';
    ctx.fillRect(pad, y, W - pad * 2, rowH);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 17px ${fontStack}`;
    for (let c = 0; c < cols.length; c++) {
      const cx = isRtl ? W - pad - c * colW - 14 : pad + c * colW + 14;
      ctx.textAlign = isRtl ? 'right' : 'left';
      ctx.fillText(String(cols[c]), cx, y + 25, colW - 24);
    }
    y += rowH;

    // Rows
    ctx.font = `400 16px ${fontStack}`;
    if (opts.rows.length === 0 && pageNo === 1) {
      ctx.fillStyle = '#66625c';
      ctx.textAlign = isRtl ? 'right' : 'left';
      ctx.fillText('— No rows in selected filter range —', xStart, y + 32);
    } else {
      while (rowIdx < opts.rows.length && y + rowH <= bottomLimit) {
        const row = opts.rows[rowIdx];
        if (rowIdx % 2 === 1) {
          ctx.fillStyle = '#fafaf9';
          ctx.fillRect(pad, y, W - pad * 2, rowH);
        }
        ctx.strokeStyle = '#efede8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad, y + rowH);
        ctx.lineTo(W - pad, y + rowH);
        ctx.stroke();

        ctx.fillStyle = '#151413';
        for (let c = 0; c < cols.length; c++) {
          const val = row[c] !== undefined && row[c] !== null ? String(row[c]) : '';
          const cx = isRtl ? W - pad - c * colW - 14 : pad + c * colW + 14;
          ctx.textAlign = isRtl ? 'right' : 'left';
          ctx.fillText(val, cx, y + 24, colW - 24);
        }
        y += rowH;
        rowIdx += 1;
      }
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const b64 = dataUrl.split(',')[1] || '';
    pages.push({ bytes: base64ToUint8(b64), width: W, height: H });
    pageNo += 1;
    if (rowIdx >= opts.rows.length) break;
  }

  const pdfBytes = buildMultiPagePdfFromJpegs(pages);
  const pdfCopy = new Uint8Array(pdfBytes.byteLength);
  pdfCopy.set(pdfBytes);
  const blob = new Blob([pdfCopy.buffer], { type: 'application/pdf' });
  triggerBlobDownload(blob, opts.filename.endsWith('.pdf') ? opts.filename : `${opts.filename}.pdf`);
}
