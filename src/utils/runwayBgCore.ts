export type BgExecutionProvider = 'webgpu' | 'wasm';
export type BgStage =
  | 'preparing'
  | 'downloading'
  | 'processing'
  | 'finishing'
  | 'verifying';

export type BgDiagnosticStage =
  | 'image_decode'
  | 'webgpu_probe'
  | 'worker_start'
  | 'wasm_init'
  | 'model_load'
  | 'model_inference'
  | 'alpha_mask'
  | 'png_encode';

export interface BgDiagnosticEntry {
  stage: BgDiagnosticStage;
  status: 'ok' | 'warn' | 'fail';
  detail: string;
  durationMs: number;
}

export class RunwayBgDiagnosticError extends Error {
  stage: BgDiagnosticStage;
  diagnostics: BgDiagnosticEntry[];
  rawDetail: string;

  constructor(stage: BgDiagnosticStage, rawDetail: string, diagnostics: BgDiagnosticEntry[] = []) {
    const clean = rawDetail.trim() || 'Unknown runtime error';
    super(`[${stage}] ${clean}`);
    this.name = 'RunwayBgDiagnosticError';
    this.stage = stage;
    this.rawDetail = clean;
    this.diagnostics = diagnostics;
  }
}

export class WebgpuFallbackRequiredError extends Error {
  stage: BgDiagnosticStage;
  reason: string;
  diagnostics: BgDiagnosticEntry[];

  constructor(stage: BgDiagnosticStage, reason: string, diagnostics: BgDiagnosticEntry[]) {
    super(reason);
    this.name = 'WebgpuFallbackRequiredError';
    this.stage = stage;
    this.reason = reason;
    this.diagnostics = diagnostics;
  }
}

export interface SegmentationInput {
  rgbaData: Uint8ClampedArray;
  width: number;
  height: number;
  preferredProvider: BgExecutionProvider;
  hasShaderF16: boolean;
  ortWasmBaseUrl: string;
  crossOriginIsolated: boolean;
  executionContext: 'worker' | 'main';
  onProgress: (stage: BgStage, progress: number, message: string) => void;
  isCancelled: () => boolean;
}

export interface SegmentationResult {
  alpha: Float32Array;
  maskWidth: number;
  maskHeight: number;
  provider: BgExecutionProvider;
  webgpuFailed: boolean;
  diagnostics: BgDiagnosticEntry[];
}

// Apache-2.0 licensed human & portrait matting model (free, commercial use permitted).
export const MODEL_ID = 'Xenova/modnet';
export const MODEL_REVISION = 'fa2fa546052fba4c08921230a26cc69a333fca12';
const MODEL_BASE_URL = `https://huggingface.co/${MODEL_ID}/resolve/${MODEL_REVISION}`;
const MODEL_BYTES_FP32 = 25_888_640;
const MODEL_BYTES_FP16 = 12_984_781;

const IDB_NAME = 'haisen-bg-model-cache';
const IDB_STORE = 'files';
const IDB_VERSION = 1;
const IDB_CHUNK_BYTES = 16 * 1024 * 1024;

interface LoadedEngine {
  model: any;
  processor: any;
  provider: BgExecutionProvider;
  dtype: 'fp16' | 'fp32';
}

const engineCache: Record<string, Promise<LoadedEngine> | undefined> = {};

export function serializeBgError(err: unknown): string {
  if (err === null) return 'Null error thrown';
  if (err === undefined) return 'Undefined error thrown';
  if (typeof err === 'number') {
    return `WASM/C++ runtime exception pointer/code (${err})`;
  }
  if (typeof err === 'string') {
    return err.trim() || 'Empty string thrown';
  }
  if (err instanceof RunwayBgDiagnosticError) {
    return err.rawDetail || err.message;
  }
  if (typeof ErrorEvent !== 'undefined' && err instanceof ErrorEvent) {
    const parts = [err.message, err.filename ? `${err.filename}:${err.lineno}:${err.colno}` : ''].filter(Boolean);
    return parts.join(' @ ') || 'Worker ErrorEvent (no message)';
  }
  if (typeof Event !== 'undefined' && err instanceof Event) {
    const anyEv = err as unknown as Record<string, unknown>;
    const nested = anyEv['error'] ? serializeBgError(anyEv['error']) : '';
    return `Event(type=${err.type}${nested ? `, error=${nested}` : ''})`;
  }
  if (err instanceof Error) {
    const msg = (err.message || '').trim();
    const cause = (err as Error & { cause?: unknown }).cause;
    const causeStr = cause !== undefined ? ` (cause: ${serializeBgError(cause)})` : '';
    if (msg) {
      return `${err.name && err.name !== 'Error' ? `${err.name}: ` : ''}${msg}${causeStr}`;
    }
    return `${err.name || 'Error'} (empty message)${causeStr}`;
  }
  if (typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    const name = typeof obj['name'] === 'string' ? obj['name'].trim() : '';
    const msg = typeof obj['message'] === 'string' ? obj['message'].trim() : '';
    const reason = obj['reason'] !== undefined ? serializeBgError(obj['reason']) : '';
    const nested = obj['error'] !== undefined ? serializeBgError(obj['error']) : '';
    const code = obj['code'] !== undefined ? String(obj['code']) : '';
    const combined = [name, msg, code ? `code=${code}` : '', reason, nested].filter(Boolean).join(' | ');
    if (combined) return combined;
    try {
      return JSON.stringify(err) || Object.prototype.toString.call(err);
    } catch {
      return Object.prototype.toString.call(err);
    }
  }
  return String(err);
}

/**
 * Exact target resolution rule from Xenova/modnet preprocessor_config.json:
 * shortest_edge = 512, size_divisibility = 32.
 */
export function computeModnetTargetSize(width: number, height: number): { width: number; height: number } {
  const safeW = Math.max(32, width);
  const safeH = Math.max(32, height);
  const shortest = Math.min(safeW, safeH);
  const scale = 512 / shortest;
  const scaledW = safeW * scale;
  const scaledH = safeH * scale;
  return {
    width: Math.max(1, Math.floor(scaledW / 32)) * 32,
    height: Math.max(1, Math.floor(scaledH / 32)) * 32
  };
}

function checkCancelled(isCancelled: () => boolean) {
  if (isCancelled()) {
    throw new Error('Background removal cancelled.');
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function createIndexedDbModelCache() {
  let dbPromise: Promise<IDBDatabase> | null = null;
  const pendingWrites = new Set<string>();

  const getDb = () => {
    if (!dbPromise) {
      dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(IDB_STORE)) {
            req.result.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB unavailable'));
        req.onblocked = () => reject(new Error('IndexedDB is blocked'));
      });
    }
    return dbPromise;
  };

  const idbRequest = <T>(op: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
      op.onsuccess = () => resolve(op.result);
      op.onerror = () => reject(op.error ?? new Error('IndexedDB request failed'));
    });

  const settleTx = (tx: IDBTransaction) =>
    new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    });

  const keyOf = (input: RequestInfo | URL) => {
    if (typeof input === 'string') return input;
    if (input instanceof URL) return input.href;
    return input.url;
  };

  async function writeEntry(key: string, body: ArrayBuffer, headers: Array<[string, string]>) {
    const chunks = Math.max(1, Math.ceil(body.byteLength / IDB_CHUNK_BYTES));
    const conn = await getDb();
    for (let index = 0; index < chunks; index += 1) {
      const tx = conn.transaction(IDB_STORE, 'readwrite');
      const slice = body.slice(index * IDB_CHUNK_BYTES, (index + 1) * IDB_CHUNK_BYTES);
      tx.objectStore(IDB_STORE).put(slice, `${key}#${index}`);
      await settleTx(tx);
    }
    const tx = conn.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put({ headers, size: body.byteLength, chunks }, `${key}#meta`);
    await settleTx(tx);
  }

  return {
    async match(input: RequestInfo | URL) {
      const key = keyOf(input);
      if (pendingWrites.has(key)) return undefined;
      try {
        const conn = await getDb();
        const meta = await idbRequest<{ headers: Array<[string, string]>; size: number; chunks: number } | undefined>(
          conn.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(`${key}#meta`)
        );
        if (!meta) return undefined;
        const parts: ArrayBuffer[] = [];
        for (let index = 0; index < meta.chunks; index += 1) {
          const chunk = await idbRequest<ArrayBuffer | undefined>(
            conn.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(`${key}#${index}`)
          );
          if (!chunk) return undefined;
          parts.push(chunk);
        }
        const headers = new Headers(meta.headers);
        headers.set('content-length', String(meta.size));
        return new Response(new Blob(parts), { headers });
      } catch {
        return undefined;
      }
    },
    async put(input: RequestInfo | URL, response: Response) {
      const key = keyOf(input);
      const body = await response.arrayBuffer();
      const headers: Array<[string, string]> = [];
      for (const [name, value] of response.headers) {
        if (name.toLowerCase() !== 'content-length') {
          headers.push([name, value]);
        }
      }
      pendingWrites.add(key);
      void writeEntry(key, body, headers)
        .catch(() => undefined)
        .finally(() => pendingWrites.delete(key));
    },
    async clearAll() {
      try {
        const conn = await getDb();
        const tx = conn.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        await settleTx(tx);
      } catch {
        // Ignore clear errors
      }
    }
  };
}

async function purgeModelCache(): Promise<number> {
  let removed = 0;
  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open('transformers-cache');
      const keys = await cache.keys();
      for (const req of keys) {
        if (req.url.includes(MODEL_ID) || req.url.includes('modnet')) {
          if (await cache.delete(req)) removed += 1;
        }
      }
    }
  } catch {
    // Ignore CacheStorage purge failure
  }
  if (isIndexedDbAvailable()) {
    await createIndexedDbModelCache().clearAll();
  }
  return removed;
}

async function validateAndCheckModelCache(
  dtype: 'fp16' | 'fp32'
): Promise<{ cached: boolean; detail: string }> {
  const filename = dtype === 'fp16' ? 'model_fp16.onnx' : 'model.onnx';
  const expectedMinBytes = dtype === 'fp16' ? 10_000_000 : 20_000_000;
  const modelUrl = `${MODEL_BASE_URL}/onnx/${filename}`;
  const configUrl = `${MODEL_BASE_URL}/config.json`;
  const preprocUrl = `${MODEL_BASE_URL}/preprocessor_config.json`;

  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open('transformers-cache');
      const matched = await cache.match(modelUrl);
      if (!matched) {
        return { cached: false, detail: 'CacheStorage miss' };
      }
      const clHeader = Number(matched.headers.get('content-length') || '0');
      if (clHeader > 0 && clHeader < expectedMinBytes) {
        const deleted = await purgeModelCache();
        return {
          cached: false,
          detail: `Purged truncated cached ${filename} (${clHeader} B < ${expectedMinBytes} B, removed=${deleted})`
        };
      }
      // Verify actual cached blob size and JSON configs on Safari/WebKit
      const blob = await matched.clone().blob();
      if (blob.size < expectedMinBytes) {
        const deleted = await purgeModelCache();
        return {
          cached: false,
          detail: `Purged corrupt cached ${filename} blob (${blob.size} B, removed=${deleted})`
        };
      }
      for (const jsonUrl of [configUrl, preprocUrl]) {
        const res = await cache.match(jsonUrl);
        if (res) {
          try {
            JSON.parse(await res.clone().text());
          } catch {
            const deleted = await purgeModelCache();
            return {
              cached: false,
              detail: `Purged malformed cached JSON (${jsonUrl}, removed=${deleted})`
            };
          }
        }
      }
      return { cached: true, detail: `CacheStorage hit (${filename}, ${(blob.size / 1_048_576).toFixed(1)} MB)` };
    }

    if (isIndexedDbAvailable()) {
      const idb = createIndexedDbModelCache();
      const matched = await idb.match(modelUrl);
      if (!matched) {
        return { cached: false, detail: 'IndexedDB miss' };
      }
      const size = Number(matched.headers.get('content-length') || '0');
      if (size < expectedMinBytes) {
        await idb.clearAll();
        return { cached: false, detail: `Purged corrupt IDB cache (${size} B)` };
      }
      return { cached: true, detail: `IndexedDB hit (${filename}, ${(size / 1_048_576).toFixed(1)} MB)` };
    }
  } catch (err) {
    return { cached: false, detail: `Cache check error: ${serializeBgError(err)}` };
  }
  return { cached: false, detail: 'No persistent browser cache available' };
}

function createDownloadTracker(
  expectedModelBytes: number,
  onDownload: (fraction: number) => void
) {
  const files = new Map<string, { loaded: number; total: number }>();
  let reported = 0;

  const expectedTotal = (file: string, total?: number) => {
    if (total && total > 0) return total;
    return file.endsWith('.onnx') ? expectedModelBytes : 4096;
  };

  const report = () => {
    let loaded = 0;
    let total = 0;
    let sawModel = false;
    for (const [file, entry] of files) {
      loaded += Math.min(entry.loaded, entry.total);
      total += entry.total;
      if (file.endsWith('.onnx')) sawModel = true;
    }
    if (!sawModel) total += expectedModelBytes;
    const value = total > 0 ? loaded / total : 0;
    if (value > reported) {
      reported = value;
      onDownload(Math.min(1, value));
    }
  };

  return (event: any) => {
    if (!event || typeof event !== 'object' || !event.file) return;
    const current = files.get(event.file);
    if (event.status === 'initiate') {
      if (!current) {
        files.set(event.file, { loaded: 0, total: expectedTotal(event.file, 0) });
      }
    } else if (event.status === 'progress') {
      const total = expectedTotal(event.file, event.total);
      files.set(event.file, {
        loaded: Math.max(current?.loaded ?? 0, event.loaded ?? 0),
        total
      });
    } else if (event.status === 'done') {
      const total = current?.total ?? expectedTotal(event.file, 0);
      files.set(event.file, { loaded: total, total });
    } else {
      return;
    }
    report();
  };
}

function probeWasmEnvironment(): { simd: boolean; sharedMem: boolean; offscreenCanvas2d: boolean } {
  let simd = false;
  try {
    simd = WebAssembly.validate(
      new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 10, 30, 1, 28, 0, 65, 0, 253, 15, 253, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 253, 186, 1, 26, 11])
    );
  } catch {
    simd = false;
  }

  let sharedMem = false;
  try {
    const testMem = new WebAssembly.Memory({ initial: 1, maximum: 2, shared: true });
    sharedMem = Boolean(testMem.buffer);
  } catch {
    sharedMem = false;
  }

  let offscreenCanvas2d = false;
  try {
    if (typeof OffscreenCanvas !== 'undefined') {
      const oc = new OffscreenCanvas(4, 4);
      offscreenCanvas2d = Boolean(oc.getContext('2d'));
    }
  } catch {
    offscreenCanvas2d = false;
  }

  return { simd, sharedMem, offscreenCanvas2d };
}

async function loadEngine(
  provider: BgExecutionProvider,
  dtype: 'fp16' | 'fp32',
  ortWasmBaseUrl: string,
  crossOriginIsolated: boolean,
  diagnostics: BgDiagnosticEntry[],
  onDownload: (fraction: number) => void
): Promise<LoadedEngine> {
  const key = `${provider}:${dtype}`;
  if (!engineCache[key]) {
    engineCache[key] = (async () => {
      const wasmProbeStart = performance.now();
      const envCaps = probeWasmEnvironment();
      let transformersMod: typeof import('@huggingface/transformers');
      try {
        transformersMod = await import('@huggingface/transformers');
      } catch (err) {
        const msg = serializeBgError(err);
        diagnostics.push({
          stage: 'wasm_init',
          status: 'fail',
          detail: `Failed to import transformers module: ${msg}`,
          durationMs: Math.round(performance.now() - wasmProbeStart)
        });
        throw new RunwayBgDiagnosticError('wasm_init', `Runtime import failed: ${msg}`, diagnostics);
      }

      const { AutoModel, AutoProcessor, env } = transformersMod;

      if (env.backends?.onnx) {
        env.backends.onnx.logLevel = 'error';
        if (env.backends.onnx.wasm) {
          env.backends.onnx.wasm.wasmPaths = ortWasmBaseUrl;
          env.backends.onnx.wasm.simd = envCaps.simd;
          env.backends.onnx.wasm.proxy = false;
          env.backends.onnx.wasm.numThreads = crossOriginIsolated ? 2 : 1;
        }
      }

      diagnostics.push({
        stage: 'wasm_init',
        status: 'ok',
        detail: `simd=${envCaps.simd}, sharedWasmMem=${envCaps.sharedMem}, offscreen2d=${envCaps.offscreenCanvas2d}, coi=${crossOriginIsolated}, wasmPaths=${ortWasmBaseUrl}`,
        durationMs: Math.round(performance.now() - wasmProbeStart)
      });

      if (typeof caches !== 'undefined') {
        env.useBrowserCache = true;
      } else if (isIndexedDbAvailable()) {
        env.useBrowserCache = false;
        env.useCustomCache = true;
        env.customCache = createIndexedDbModelCache();
      } else {
        env.useBrowserCache = false;
      }

      const expectedBytes = dtype === 'fp16' ? MODEL_BYTES_FP16 : MODEL_BYTES_FP32;
      const progressCallback = createDownloadTracker(expectedBytes, onDownload);

      const procStart = performance.now();
      let processor: any;
      try {
        processor = await AutoProcessor.from_pretrained(MODEL_ID, {
          revision: MODEL_REVISION,
          progress_callback: progressCallback
        });
      } catch (err) {
        const msg = serializeBgError(err);
        diagnostics.push({
          stage: 'model_load',
          status: 'fail',
          detail: `AutoProcessor.from_pretrained(${MODEL_ID}) failed: ${msg}`,
          durationMs: Math.round(performance.now() - procStart)
        });
        throw new RunwayBgDiagnosticError('model_load', `Processor load failed: ${msg}`, diagnostics);
      }

      const modelStart = performance.now();
      let model: any;
      try {
        model = await AutoModel.from_pretrained(MODEL_ID, {
          revision: MODEL_REVISION,
          device: provider,
          dtype,
          progress_callback: progressCallback,
          session_options: {
            logSeverityLevel: 3,
            logVerbosityLevel: 0
          }
        });
      } catch (err) {
        const msg = serializeBgError(err);
        diagnostics.push({
          stage: 'model_load',
          status: 'fail',
          detail: `AutoModel.from_pretrained(${MODEL_ID}, device=${provider}, dtype=${dtype}) failed: ${msg}`,
          durationMs: Math.round(performance.now() - modelStart)
        });
        throw new RunwayBgDiagnosticError('model_load', `ONNX model load failed (${provider}/${dtype}): ${msg}`, diagnostics);
      }

      const session = model?.sessions?.model;
      const inputNames = Array.isArray(session?.inputNames) ? session.inputNames : [];
      const outputNames = Array.isArray(session?.outputNames) ? session.outputNames : [];
      diagnostics.push({
        stage: 'model_load',
        status: 'ok',
        detail: `${MODEL_ID} loaded (device=${provider}, dtype=${dtype}, inputs=[${inputNames.join(',')}], outputs=[${outputNames.join(',')}])`,
        durationMs: Math.round(performance.now() - modelStart)
      });

      return { model, processor, provider, dtype };
    })();
  }

  try {
    return await engineCache[key]!;
  } catch (err) {
    engineCache[key] = undefined;
    throw err;
  }
}

/**
 * Pure-JS fallback for Xenova/modnet preprocessing if Worker OffscreenCanvas
 * is unavailable or throws on older iOS WebKit builds.
 */
function buildModnetTensorManually(
  rgba: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  TensorCtor: any
) {
  const { width: dstW, height: dstH } = computeModnetTargetSize(srcW, srcH);
  const plane = dstW * dstH;
  const chw = new Float32Array(3 * plane);

  if (srcW === dstW && srcH === dstH) {
    for (let i = 0; i < plane; i += 1) {
      const p = i * 4;
      chw[i] = rgba[p] / 127.5 - 1;
      chw[plane + i] = rgba[p + 1] / 127.5 - 1;
      chw[plane * 2 + i] = rgba[p + 2] / 127.5 - 1;
    }
  } else {
    const xRatio = srcW / dstW;
    const yRatio = srcH / dstH;
    for (let dy = 0; dy < dstH; dy += 1) {
      const sy = Math.min(srcH - 1, (dy + 0.5) * yRatio - 0.5);
      const y0 = Math.max(0, Math.floor(sy));
      const y1 = Math.min(srcH - 1, y0 + 1);
      const fy = Math.max(0, sy - y0);
      for (let dx = 0; dx < dstW; dx += 1) {
        const sx = Math.min(srcW - 1, (dx + 0.5) * xRatio - 0.5);
        const x0 = Math.max(0, Math.floor(sx));
        const x1 = Math.min(srcW - 1, x0 + 1);
        const fx = Math.max(0, sx - x0);

        const i00 = (y0 * srcW + x0) * 4;
        const i10 = (y0 * srcW + x1) * 4;
        const i01 = (y1 * srcW + x0) * 4;
        const i11 = (y1 * srcW + x1) * 4;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const idx = dy * dstW + dx;
        const r = rgba[i00] * w00 + rgba[i10] * w10 + rgba[i01] * w01 + rgba[i11] * w11;
        const g = rgba[i00 + 1] * w00 + rgba[i10 + 1] * w10 + rgba[i01 + 1] * w01 + rgba[i11 + 1] * w11;
        const b = rgba[i00 + 2] * w00 + rgba[i10 + 2] * w10 + rgba[i01 + 2] * w01 + rgba[i11 + 2] * w11;

        chw[idx] = r / 127.5 - 1;
        chw[plane + idx] = g / 127.5 - 1;
        chw[plane * 2 + idx] = b / 127.5 - 1;
      }
    }
  }

  return new TensorCtor('float32', chw, [1, 3, dstH, dstW]);
}

function toFloat32MaskData(raw: unknown): Float32Array | null {
  if (raw instanceof Float32Array) return raw;
  if (raw instanceof Float64Array) return Float32Array.from(raw);
  if (ArrayBuffer.isView(raw) && !(raw instanceof DataView)) {
    const view = raw as unknown as ArrayLike<number>;
    const out = new Float32Array(view.length);
    for (let i = 0; i < view.length; i += 1) {
      out[i] = Number(view[i]);
    }
    return out;
  }
  return null;
}

function inspectAndNormalizeAlpha(
  rawData: Float32Array,
  applySigmoidAlways: boolean,
  expectedPixels: number
): {
  alpha: Float32Array;
  valid: boolean;
  hasForegroundSignal: boolean;
  rawMin: number;
  rawMax: number;
  probMin: number;
  probMax: number;
  probMean: number;
} {
  if (rawData.length !== expectedPixels || rawData.length === 0) {
    return {
      alpha: rawData,
      valid: false,
      hasForegroundSignal: false,
      rawMin: 0,
      rawMax: 0,
      probMin: 0,
      probMax: 0,
      probMean: 0
    };
  }
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < rawData.length; i += 1) {
    const v = rawData[i];
    if (!Number.isFinite(v)) {
      return {
        alpha: rawData,
        valid: false,
        hasForegroundSignal: false,
        rawMin: min,
        rawMax: max,
        probMin: 0,
        probMax: 0,
        probMean: 0
      };
    }
    if (v < min) min = v;
    if (v > max) max = v;
  }

  const needsSigmoid = applySigmoidAlways || min < -0.001 || max > 1.001;
  const alpha = needsSigmoid ? new Float32Array(rawData.length) : new Float32Array(rawData);
  let probMin = Number.POSITIVE_INFINITY;
  let probMax = Number.NEGATIVE_INFINITY;
  let sum = 0;

  if (needsSigmoid) {
    for (let i = 0; i < rawData.length; i += 1) {
      const v = rawData[i];
      const p = v >= 0 ? 1 / (1 + Math.exp(-v)) : Math.exp(v) / (1 + Math.exp(v));
      alpha[i] = p;
      sum += p;
      if (p < probMin) probMin = p;
      if (p > probMax) probMax = p;
    }
  } else {
    for (let i = 0; i < alpha.length; i += 1) {
      if (alpha[i] < 0) alpha[i] = 0;
      else if (alpha[i] > 1) alpha[i] = 1;
      sum += alpha[i];
    }
    probMin = Math.max(0, min);
    probMax = Math.min(1, max);
  }

  const probMean = alpha.length > 0 ? sum / alpha.length : 0;
  return {
    alpha,
    valid: true,
    hasForegroundSignal: probMax >= 0.05 && probMax - probMin >= 0.005,
    rawMin: min,
    rawMax: max,
    probMin,
    probMax,
    probMean
  };
}

async function runModelPass(
  engine: LoadedEngine,
  rgbaData: Uint8ClampedArray,
  width: number,
  height: number,
  diagnostics: BgDiagnosticEntry[]
) {
  const prepStart = performance.now();
  const { RawImage, Tensor } = await import('@huggingface/transformers');
  let pixelValues: any = null;
  let prepMethod = 'AutoProcessor';

  try {
    const rawImage = new RawImage(rgbaData, width, height, 4);
    const processed = await engine.processor(rawImage);
    pixelValues = processed?.pixel_values;
  } catch (procErr) {
    prepMethod = `ManualTensorFallback (${serializeBgError(procErr)})`;
    pixelValues = buildModnetTensorManually(rgbaData, width, height, Tensor);
  }

  if (!pixelValues || !pixelValues.dims || pixelValues.dims.length !== 4) {
    pixelValues = buildModnetTensorManually(rgbaData, width, height, Tensor);
    prepMethod = 'ManualTensorCoerced';
  }

  const session = engine.model?.sessions?.model;
  const inputName = (Array.isArray(session?.inputNames) && session.inputNames[0]) || 'input';
  const expectedOutputName = (Array.isArray(session?.outputNames) && session.outputNames[0]) || 'output';

  const infStart = performance.now();
  let output: Record<string, any>;
  try {
    output = await engine.model({ [inputName]: pixelValues });
  } catch (err) {
    const msg = serializeBgError(err);
    diagnostics.push({
      stage: 'model_inference',
      status: 'fail',
      detail: `Inference failed (provider=${engine.provider}, input=${inputName}, shape=[${pixelValues.dims.join('x')}], prep=${prepMethod}): ${msg}`,
      durationMs: Math.round(performance.now() - infStart)
    });
    throw new RunwayBgDiagnosticError('model_inference', `Model inference failed (${engine.provider}): ${msg}`, diagnostics);
  }

  const outputKeys = output ? Object.keys(output) : [];
  const tensor =
    output?.[expectedOutputName] ??
    output?.output ??
    output?.logits ??
    output?.output_image ??
    (outputKeys.length > 0 ? output[outputKeys[0]] : null);

  const floatData = tensor ? toFloat32MaskData(tensor.data) : null;
  if (!tensor || !floatData) {
    const detail = `Invalid output tensor (keys=[${outputKeys.join(',')}], type=${tensor?.type || typeof tensor})`;
    diagnostics.push({
      stage: 'model_inference',
      status: 'fail',
      detail,
      durationMs: Math.round(performance.now() - infStart)
    });
    throw new RunwayBgDiagnosticError('model_inference', detail, diagnostics);
  }

  const maskHeight = Number(tensor.dims?.at(-2) ?? 0);
  const maskWidth = Number(tensor.dims?.at(-1) ?? 0);
  if (!maskWidth || !maskHeight || floatData.length !== maskWidth * maskHeight) {
    const detail = `Unexpected mask shape [${(tensor.dims || []).join('x')}] (len=${floatData.length})`;
    diagnostics.push({
      stage: 'alpha_mask',
      status: 'fail',
      detail,
      durationMs: Math.round(performance.now() - infStart)
    });
    throw new RunwayBgDiagnosticError('alpha_mask', detail, diagnostics);
  }

  diagnostics.push({
    stage: 'model_inference',
    status: 'ok',
    detail: `provider=${engine.provider}, prep=${prepMethod}, in=[${pixelValues.dims.join('x')}], out=${expectedOutputName}[${tensor.dims.join('x')}], prepMs=${Math.round(infStart - prepStart)}`,
    durationMs: Math.round(performance.now() - infStart)
  });

  const maskStart = performance.now();
  const normalized = inspectAndNormalizeAlpha(
    floatData,
    Boolean(output?.logits && !output?.output),
    maskWidth * maskHeight
  );

  diagnostics.push({
    stage: 'alpha_mask',
    status: normalized.valid && normalized.hasForegroundSignal ? 'ok' : 'fail',
    detail: `mask=${maskWidth}x${maskHeight}, raw=[${normalized.rawMin.toFixed(3)}..${normalized.rawMax.toFixed(3)}], alpha=[${normalized.probMin.toFixed(3)}..${normalized.probMax.toFixed(3)}], mean=${normalized.probMean.toFixed(3)}`,
    durationMs: Math.round(performance.now() - maskStart)
  });

  return {
    alpha: normalized.alpha,
    maskWidth,
    maskHeight,
    valid: normalized.valid,
    hasForegroundSignal: normalized.hasForegroundSignal
  };
}

export async function executeSegmentationTask(input: SegmentationInput): Promise<SegmentationResult> {
  const {
    rgbaData,
    width,
    height,
    preferredProvider,
    hasShaderF16,
    ortWasmBaseUrl,
    crossOriginIsolated,
    executionContext,
    onProgress,
    isCancelled
  } = input;

  const diagnostics: BgDiagnosticEntry[] = [
    {
      stage: 'worker_start',
      status: 'ok',
      detail: `context=${executionContext}, provider=${preferredProvider}, input=${width}x${height}, coi=${crossOriginIsolated}`,
      durationMs: 0
    }
  ];

  checkCancelled(isCancelled);

  const provider: BgExecutionProvider = preferredProvider;
  const dtype: 'fp16' | 'fp32' = provider === 'webgpu' && hasShaderF16 ? 'fp16' : 'fp32';

  const cacheCheckStart = performance.now();
  const cacheCheck = await validateAndCheckModelCache(dtype);
  let firstCached = cacheCheck.cached;
  diagnostics.push({
    stage: 'model_load',
    status: 'ok',
    detail: cacheCheck.detail,
    durationMs: Math.round(performance.now() - cacheCheckStart)
  });

  onProgress(
    firstCached ? 'preparing' : 'downloading',
    0.08,
    firstCached ? 'Loading cached local AI model…' : 'Downloading local AI model (~25 MB)…'
  );

  let engine: LoadedEngine;
  try {
    engine = await withTimeout(
      loadEngine(provider, dtype, ortWasmBaseUrl, crossOriginIsolated, diagnostics, (fraction) => {
        onProgress(
          firstCached ? 'preparing' : 'downloading',
          0.08 + fraction * 0.54,
          firstCached
            ? 'Loading cached local AI model…'
            : `Downloading local AI model (${Math.round(fraction * 100)}%)…`
        );
      }),
      provider === 'webgpu' ? 30_000 : 90_000,
      `Timed out loading the local AI model (${provider}/${dtype}).`
    );
  } catch (err) {
    if (provider === 'webgpu') {
      throw new WebgpuFallbackRequiredError(
        err instanceof RunwayBgDiagnosticError ? err.stage : 'model_load',
        `WebGPU model init failed: ${serializeBgError(err)}`,
        diagnostics
      );
    }

    // If cached model failed to initialize (e.g. corrupt browser cache on Safari), purge and re-download once cleanly.
    if (firstCached) {
      checkCancelled(isCancelled);
      const purgedCount = await purgeModelCache();
      firstCached = false;
      diagnostics.push({
        stage: 'model_load',
        status: 'warn',
        detail: `Cached model failed (${serializeBgError(err)}); purged ${purgedCount} entries and retrying clean download`,
        durationMs: 0
      });
      onProgress('downloading', 0.12, 'Refreshing cached AI model…');
      engine = await withTimeout(
        loadEngine(provider, dtype, ortWasmBaseUrl, crossOriginIsolated, diagnostics, (fraction) => {
          onProgress(
            'downloading',
            0.12 + fraction * 0.5,
            `Downloading local AI model (${Math.round(fraction * 100)}%)…`
          );
        }),
        90_000,
        'Timed out re-downloading the local AI model.'
      );
    } else if (err instanceof RunwayBgDiagnosticError) {
      throw err;
    } else {
      throw new RunwayBgDiagnosticError('model_load', serializeBgError(err), diagnostics);
    }
  }

  checkCancelled(isCancelled);
  onProgress('processing', 0.65, 'Preparing image tensor…');
  onProgress(
    'processing',
    0.72,
    engine.provider === 'webgpu'
      ? 'Running WebGPU person detection…'
      : 'Running WebAssembly person detection…'
  );

  let pass: Awaited<ReturnType<typeof runModelPass>>;
  try {
    pass = await withTimeout(
      runModelPass(engine, rgbaData, width, height, diagnostics),
      engine.provider === 'webgpu' ? 25_000 : 45_000,
      engine.provider === 'webgpu'
        ? 'WebGPU inference timed out.'
        : 'Background removal inference timed out on this device.'
    );
  } catch (err) {
    if (engine.provider === 'webgpu') {
      throw new WebgpuFallbackRequiredError(
        err instanceof RunwayBgDiagnosticError ? err.stage : 'model_inference',
        `WebGPU inference failed: ${serializeBgError(err)}`,
        diagnostics
      );
    }
    if (err instanceof RunwayBgDiagnosticError) throw err;
    throw new RunwayBgDiagnosticError('model_inference', serializeBgError(err), diagnostics);
  }

  checkCancelled(isCancelled);
  if (!pass.valid || !pass.hasForegroundSignal) {
    const reason = 'Could not detect a clear person silhouette in this photo. Please retry or keep the original image.';
    if (engine.provider === 'webgpu') {
      throw new WebgpuFallbackRequiredError('alpha_mask', `WebGPU produced empty mask (${reason})`, diagnostics);
    }
    throw new RunwayBgDiagnosticError('alpha_mask', reason, diagnostics);
  }

  onProgress('processing', 0.89, 'Refining hair and clothing edges…');
  return {
    alpha: pass.alpha,
    maskWidth: pass.maskWidth,
    maskHeight: pass.maskHeight,
    provider: engine.provider,
    webgpuFailed: false,
    diagnostics
  };
}
