import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
export const UPLOADS_ROOT = path.resolve(ROOT_DIR, 'uploads');

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

interface DetectedMime {
  ext: 'jpg' | 'png' | 'webp';
  mime: string;
}

function detectImageMagicBytes(buf: Buffer): DetectedMime | null {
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

export function saveShopMediaDataUrl(shopId: number, dataUrl: string): { url: string; mime: string } {
  if (!Number.isSafeInteger(shopId) || shopId <= 0) {
    throw new Error('Invalid shop identifier.');
  }
  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new Error('Only JPEG, PNG, or WEBP image uploads are supported.');
  }
  const base64Body = match[2];
  if (!base64Body) {
    throw new Error('Empty image payload.');
  }
  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Image must be under 4 MB.');
  }

  const detected = detectImageMagicBytes(buffer);
  if (!detected) {
    throw new Error('Invalid or corrupted image file header.');
  }

  const shopDir = path.resolve(UPLOADS_ROOT, 'shops', String(shopId));
  if (!shopDir.startsWith(UPLOADS_ROOT + path.sep)) {
    throw new Error('Invalid upload target path.');
  }
  fs.mkdirSync(shopDir, { recursive: true });

  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${detected.ext}`;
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
