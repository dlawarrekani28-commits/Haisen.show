import { GoogleGenAI } from '@google/genai';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectImageMagicBytes, saveShopMediaBuffer, UPLOADS_ROOT } from './mediaUpload.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
const SRC_DIR = path.resolve(ROOT_DIR, 'src');

export class VirtualTryOnError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function isDisallowedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) {
    return true;
  }
  return false;
}

function readLocalFileSafe(baseDir: string, relPath: string): Buffer | null {
  const normalized = path.normalize(relPath).replace(/^([/\\])+/, '');
  const target = path.resolve(baseDir, normalized);
  if (!target.startsWith(baseDir + path.sep)) {
    return null;
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    return null;
  }
  return fs.readFileSync(target);
}

async function resolveImagePart(
  imageUrl: string,
  label: string
): Promise<{ data: string; mimeType: string }> {
  const cleanUrl = imageUrl.trim();
  if (!cleanUrl) {
    throw new VirtualTryOnError(400, 'MISSING_IMAGE', `${label} image URL is required.`);
  }

  let buf: Buffer | null = null;

  if (cleanUrl.startsWith('/uploads/')) {
    const rel = cleanUrl.slice('/uploads/'.length);
    buf = readLocalFileSafe(UPLOADS_ROOT, rel);
  } else if (cleanUrl.startsWith('/')) {
    const rel = cleanUrl.slice(1);
    buf =
      readLocalFileSafe(PUBLIC_DIR, rel) ||
      readLocalFileSafe(SRC_DIR, rel) ||
      readLocalFileSafe(ROOT_DIR, rel);
  } else {
    let parsed: URL;
    try {
      parsed = new URL(cleanUrl);
    } catch {
      throw new VirtualTryOnError(400, 'INVALID_IMAGE_URL', `${label} image URL is invalid.`);
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new VirtualTryOnError(400, 'INVALID_IMAGE_URL', `${label} image must use http(s) or a local store upload.`);
    }
    if (isDisallowedHost(parsed.hostname)) {
      throw new VirtualTryOnError(400, 'INVALID_IMAGE_URL', `${label} image host is not permitted.`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const resp = await fetch(parsed.toString(), { signal: controller.signal });
      if (!resp.ok) {
        throw new VirtualTryOnError(
          400,
          'IMAGE_FETCH_FAILED',
          `Could not load ${label} image (HTTP ${resp.status}).`
        );
      }
      const arrBuf = await resp.arrayBuffer();
      buf = Buffer.from(arrBuf);
    } catch (err) {
      if (err instanceof VirtualTryOnError) throw err;
      throw new VirtualTryOnError(400, 'IMAGE_FETCH_FAILED', `Could not download ${label} image.`);
    } finally {
      clearTimeout(timer);
    }
  }

  if (!buf || buf.length === 0) {
    throw new VirtualTryOnError(400, 'IMAGE_NOT_FOUND', `${label} image file could not be read.`);
  }
  if (buf.length > 10 * 1024 * 1024) {
    throw new VirtualTryOnError(400, 'IMAGE_TOO_LARGE', `${label} image exceeds 10 MB limit.`);
  }

  const detected = detectImageMagicBytes(buf);
  if (!detected) {
    throw new VirtualTryOnError(
      400,
      'UNSUPPORTED_IMAGE_FORMAT',
      `${label} image must be JPEG, PNG, or WEBP.`
    );
  }

  return {
    data: buf.toString('base64'),
    mimeType: detected.mime
  };
}

export interface VirtualTryOnParams {
  shopId: number;
  modelImageUrl: string;
  garmentImageUrl: string;
  productName: string;
  categorySlug?: string;
  colorName?: string;
  modelName?: string;
}

export async function generateVirtualTryOnPreview(
  params: VirtualTryOnParams
): Promise<{ url: string; mime: string; modelUsed: string }> {
  const apiKey = (process.env['GEMINI_API_KEY'] || '').trim();
  if (!apiKey) {
    throw new VirtualTryOnError(
      503,
      'AI_NOT_CONFIGURED',
      'Virtual try-on AI service is not configured. Configure GEMINI_API_KEY in AI Studio to enable AI Virtual Try-On.'
    );
  }

  const [modelPart, garmentPart] = await Promise.all([
    resolveImagePart(params.modelImageUrl, 'Runway model'),
    resolveImagePart(params.garmentImageUrl, 'Garment product')
  ]);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
  });

  const colorText = params.colorName ? ` in color "${params.colorName}"` : '';
  const categoryText = params.categorySlug ? ` (${params.categorySlug})` : '';
  const modelLabel = params.modelName || 'male fashion runway model';

  const prompt = [
    'Perform a photorealistic menswear virtual try-on.',
    `Image 1 is the target ${modelLabel}.`,
    `Image 2 is the clothing product "${params.productName}"${categoryText}${colorText}.`,
    'Generate a single realistic full-length editorial studio photograph of the exact male model from Image 1 wearing the exact garment from Image 2.',
    'STRICT REQUIREMENTS:',
    '1. Preserve the exact face, facial features, expression, hairstyle, skin tone, build, posture, and body proportions of the model in Image 1.',
    '2. Preserve the clean neutral studio background and editorial lighting of Image 1.',
    '3. Replace only the corresponding outfit layer on the model with the garment from Image 2, accurately matching its cut, collar, buttons/zippers, texture, fabric pattern, logos/stitching, and true color.',
    '4. Ensure natural garment draping, realistic folds, shadows, and anatomical fit over the shoulders, torso, or legs. Do not produce a flat cutout paste or collage.',
    '5. Output only the clean studio photograph with no text overlays or watermarks.'
  ].join('\n');

  const modelName = 'gemini-3.1-flash-lite-image';

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          { inlineData: modelPart },
          { inlineData: garmentPart },
          { text: prompt }
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: '3:4'
        }
      }
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      if ((part as { thought?: boolean }).thought) continue;
      const inline = part.inlineData;
      if (inline?.data) {
        const outBuf = Buffer.from(inline.data, 'base64');
        const saved = saveShopMediaBuffer(params.shopId, outBuf, 'tryon');
        return {
          url: saved.url,
          mime: saved.mime,
          modelUsed: modelName
        };
      }
    }

    throw new VirtualTryOnError(
      502,
      'AI_EMPTY_OUTPUT',
      'AI Virtual Try-On completed without returning a generated garment image. Try a clearer garment image.'
    );
  } catch (err) {
    if (err instanceof VirtualTryOnError) throw err;
    const rawMsg = err instanceof Error ? err.message : String(err);
    const status = Number((err as { status?: number })?.status) || 500;
    if (status === 403 || /PERMISSION_DENIED|paid|billing|API_KEY_INVALID/i.test(rawMsg)) {
      throw new VirtualTryOnError(
        402,
        'AI_KEY_REQUIRED',
        'AI Virtual Try-On requires a paid Gemini API key in AI Studio before generating previews.'
      );
    }
    if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMsg)) {
      throw new VirtualTryOnError(
        429,
        'AI_QUOTA_EXCEEDED',
        'AI Virtual Try-On rate or quota limit reached. Please wait a moment and try again.'
      );
    }
    throw new VirtualTryOnError(
      502,
      'AI_GENERATION_FAILED',
      `AI Virtual Try-On failed: ${rawMsg.slice(0, 220)}`
    );
  }
}
