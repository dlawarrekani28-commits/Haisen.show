import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
export const UPLOADS_ROOT = path.resolve(ROOT_DIR, 'uploads');

const MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB for high-resolution portraits & transparent PNGs

interface DetectedMime {
  ext: 'jpg' | 'png' | 'webp';
  mime: string;
}

export function detectImageMagicBytes(buf: Buffer): DetectedMime | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

export function saveShopMediaBuffer(
  shopId: number,
  buffer: Buffer,
  prefix = ''
): { url: string; mime: string } {
  if (!Number.isSafeInteger(shopId) || shopId <= 0) {
    throw new Error('Invalid shop identifier.');
  }
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Image must be under 20 MB.');
  }

  const detected = detectImageMagicBytes(buffer);
  if (!detected) {
    throw new Error('Only valid JPEG, PNG, or WEBP image files are supported.');
  }

  const shopDir = path.resolve(UPLOADS_ROOT, 'shops', String(shopId));
  if (!shopDir.startsWith(UPLOADS_ROOT + path.sep)) {
    throw new Error('Invalid upload target path.');
  }
  fs.mkdirSync(shopDir, { recursive: true });

  const safePrefix = prefix ? `${prefix.replace(/[^a-z0-9_-]/gi, '')}-` : '';
  const fileName = `${safePrefix}${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${detected.ext}`;
  const targetFile = path.resolve(shopDir, fileName);
  if (!targetFile.startsWith(shopDir + path.sep)) {
    throw new Error('Invalid upload filename.');
  }

  fs.writeFileSync(targetFile, buffer);
  return {
    url: `/uploads/shops/${shopId}/${fileName}`,
    mime: detected.mime
  };
}

import { eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { uploadedMedia } from '../db/schema.ts';

export async function persistShopMediaBuffer(
  shopId: number,
  buffer: Buffer,
  prefix = ''
): Promise<{ url: string; mime: string }> {
  const saved = saveShopMediaBuffer(shopId, buffer, prefix);
  await db
    .insert(uploadedMedia)
    .values({
      shopId,
      urlPath: saved.url,
      mimeType: saved.mime,
      dataBase64: buffer.toString('base64')
    })
    .onConflictDoNothing();
  return saved;
}

export function saveShopMediaDataUrl(shopId: number, dataUrl: string): { url: string; mime: string } {
  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new Error('Only JPEG, PNG, or WEBP image uploads are supported.');
  }
  const base64Body = match[2];
  if (!base64Body) {
    throw new Error('Empty image payload.');
  }
  const buffer = Buffer.from(base64Body, 'base64');
  return saveShopMediaBuffer(shopId, buffer);
}

export async function persistShopMediaDataUrl(
  shopId: number,
  dataUrl: string
): Promise<{ url: string; mime: string }> {
  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new Error('Only JPEG, PNG, or WEBP image uploads are supported.');
  }
  const base64Body = match[2];
  if (!base64Body) {
    throw new Error('Empty image payload.');
  }
  const buffer = Buffer.from(base64Body, 'base64');
  return persistShopMediaBuffer(shopId, buffer);
}

export async function loadPersistedMediaByUrl(
  urlPath: string
): Promise<{ mimeType: string; buffer: Buffer } | null> {
  try {
    const [row] = await db
      .select({ mimeType: uploadedMedia.mimeType, dataBase64: uploadedMedia.dataBase64 })
      .from(uploadedMedia)
      .where(eq(uploadedMedia.urlPath, urlPath))
      .limit(1);
    if (!row) return null;
    return {
      mimeType: row.mimeType,
      buffer: Buffer.from(row.dataBase64, 'base64')
    };
  } catch {
    return null;
  }
}

export async function deletePersistedMediaByUrls(urls: string[]): Promise<void> {
  if (!urls.length) return;
  try {
    await db.delete(uploadedMedia).where(inArray(uploadedMedia.urlPath, urls));
  } catch {
    // Non-fatal cleanup
  }
}

export function sanitizePublicAssetUrl(raw: string): string {
  const val = raw.trim();
  if (!val || val.length > 1024) return '';
  if (val.startsWith('/')) {
    return val.startsWith('//') ? '' : val;
  }
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}
