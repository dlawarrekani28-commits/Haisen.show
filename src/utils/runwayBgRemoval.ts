import {
  computeModnetTargetSize,
  executeSegmentationTask,
  RunwayBgDiagnosticError,
  serializeBgError,
  WebgpuFallbackRequiredError,
  type BgDiagnosticEntry,
  type BgDiagnosticStage,
  type BgExecutionProvider,
  type BgStage,
  type SegmentationResult
} from './runwayBgCore.ts';

export type RunwayBgStage = BgStage;
export { RunwayBgDiagnosticError, type BgDiagnosticEntry, type BgDiagnosticStage };

export interface RunwayBgProgress {
  stage: RunwayBgStage;
  progress: number;
  message: string;
}

export interface RunwayBgRemovalOutput {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  provider: BgExecutionProvider;
  durationMs: number;
  transparentRatio: number;
  foregroundRatio: number;
  diagnostics: BgDiagnosticEntry[];
}

const WEBGPU_FAILURE_KEY = 'haisen:bg-webgpu-failure:modnet-v2';
let webgpuUsableForSession = true;
let nextWorkerJobId = 1;

function isMobileMemoryConstrainedDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isTouchMobile = /\b(iPhone|iPad|iPod|Android|Mobile)\b/i.test(ua);
  const lowRam =
    'deviceMemory' in navigator &&
    typeof (navigator as unknown as { deviceMemory?: number }).deviceMemory === 'number' &&
    ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
  return isTouchMobile || lowRam;
}

function canTryWebgpuFlag(): boolean {
  if (!webgpuUsableForSession) return false;
  try {
    return localStorage.getItem(WEBGPU_FAILURE_KEY) !== navigator.userAgent;
  } catch {
    return true;
  }
}

function rememberWebgpuFailure() {
  webgpuUsableForSession = false;
  try {
    localStorage.setItem(WEBGPU_FAILURE_KEY, navigator.userAgent);
  } catch {
    // Ignore storage errors
  }
}

async function detectRealWebGpu(): Promise<{
  supported: boolean;
  hasShaderF16: boolean;
  detail: string;
}> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) {
    return { supported: false, hasShaderF16: false, detail: 'navigator.gpu unavailable' };
  }
  if (!canTryWebgpuFlag()) {
    return { supported: false, hasShaderF16: false, detail: 'WebGPU skipped after prior device failure' };
  }
  const gpu = (navigator as unknown as {
    gpu?: {
      requestAdapter?: (opts?: { powerPreference?: string }) => Promise<{
        features?: { has?: (feat: string) => boolean };
        requestDevice?: () => Promise<{ destroy?: () => void } | null>;
      } | null>;
    };
  }).gpu;
  if (!gpu?.requestAdapter) {
    return { supported: false, hasShaderF16: false, detail: 'navigator.gpu.requestAdapter missing' };
  }
  try {
    const adapter = await Promise.race([
      gpu.requestAdapter({ powerPreference: 'high-performance' }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500))
    ]);
    if (!adapter || !adapter.requestDevice) {
      return { supported: false, hasShaderF16: false, detail: 'requestAdapter returned null/timeout' };
    }
    const device = await Promise.race([
      adapter.requestDevice(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500))
    ]);
    if (!device) {
      return { supported: false, hasShaderF16: false, detail: 'requestDevice returned null/timeout' };
    }
    const hasShaderF16 = Boolean(adapter.features?.has?.('shader-f16'));
    try {
      device.destroy?.();
    } catch {
      // Ignore cleanup errors
    }
    return {
      supported: true,
      hasShaderF16,
      detail: `adapter+device ready (shader-f16=${hasShaderF16})`
    };
  } catch (err) {
    return {
      supported: false,
      hasShaderF16: false,
      detail: `WebGPU probe threw: ${serializeBgError(err)}`
    };
  }
}

export async function getRunwayBgCapabilities() {
  const probe = await detectRealWebGpu();
  return {
    webgpu: probe.supported,
    wasm: true
  };
}

function throwIfCancelled(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new Error('Background removal cancelled.');
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/png;base64,')) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode transparent PNG image.'));
      }
    };
    reader.onerror = () => reject(new Error(`Failed to read transparent PNG output: ${serializeBgError(reader.error)}`));
    reader.readAsDataURL(blob);
  });
}

async function decodeImageSourceToCanvas(
  source: Blob,
  diagnostics: BgDiagnosticEntry[]
): Promise<{
  outputCanvas: HTMLCanvasElement;
  aiRgbaData: Uint8ClampedArray;
  aiWidth: number;
  aiHeight: number;
}> {
  const decodeStart = performance.now();
  let bitmap: ImageBitmap | null = null;
  let fallbackImg: HTMLImageElement | null = null;
  let objectUrl = '';
  let aiCanvas: HTMLCanvasElement | null = null;

  try {
    let rawW = 0;
    let rawH = 0;
    let decodeMethod = 'createImageBitmap';

    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
        rawW = bitmap.width;
        rawH = bitmap.height;
      } catch (err) {
        bitmap = null;
        decodeMethod = `img-fallback (${serializeBgError(err)})`;
      }
    } else {
      decodeMethod = 'img-element';
    }

    if (!bitmap) {
      objectUrl = URL.createObjectURL(source);
      fallbackImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('This photo format could not be decoded on this browser.'));
        img.src = objectUrl;
      });
      rawW = fallbackImg.naturalWidth || fallbackImg.width;
      rawH = fallbackImg.naturalHeight || fallbackImg.height;
    }

    if (!rawW || !rawH) {
      throw new Error('Uploaded model image has invalid dimensions.');
    }

    const maxOutputEdge = isMobileMemoryConstrainedDevice() ? 1600 : 2048;
    const outScale = Math.min(1, maxOutputEdge / Math.max(rawW, rawH));
    const outW = Math.max(1, Math.round(rawW * outScale));
    const outH = Math.max(1, Math.round(rawH * outScale));

    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = outW;
    outputCanvas.height = outH;
    const outCtx = outputCanvas.getContext('2d');
    if (!outCtx) {
      throw new Error('Canvas 2D graphics context is unavailable.');
    }
    outCtx.clearRect(0, 0, outW, outH);
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    if (bitmap) {
      outCtx.drawImage(bitmap, 0, 0, outW, outH);
    } else if (fallbackImg) {
      outCtx.drawImage(fallbackImg, 0, 0, outW, outH);
    }

    // Match Xenova/modnet's exact input geometry (shortest_edge=512, divisible by 32)
    // on the main-thread canvas so the Worker never needs OffscreenCanvas.
    const modnetTarget = computeModnetTargetSize(outW, outH);
    const aiWidth = modnetTarget.width;
    const aiHeight = modnetTarget.height;

    aiCanvas = document.createElement('canvas');
    aiCanvas.width = aiWidth;
    aiCanvas.height = aiHeight;
    const aiCtx = aiCanvas.getContext('2d');
    if (!aiCtx) {
      throw new Error('Canvas 2D graphics context is unavailable for AI input.');
    }
    aiCtx.imageSmoothingEnabled = true;
    aiCtx.imageSmoothingQuality = 'high';
    aiCtx.drawImage(outputCanvas, 0, 0, aiWidth, aiHeight);
    const aiImageData = aiCtx.getImageData(0, 0, aiWidth, aiHeight);

    diagnostics.push({
      stage: 'image_decode',
      status: 'ok',
      detail: `method=${decodeMethod}, blob=${source.type || 'unknown'}/${(source.size / 1024).toFixed(0)}KB, orig=${rawW}x${rawH}, out=${outW}x${outH}, ai=${aiWidth}x${aiHeight}`,
      durationMs: Math.round(performance.now() - decodeStart)
    });

    return {
      outputCanvas,
      aiRgbaData: aiImageData.data,
      aiWidth,
      aiHeight
    };
  } catch (err) {
    const msg = serializeBgError(err);
    diagnostics.push({
      stage: 'image_decode',
      status: 'fail',
      detail: msg,
      durationMs: Math.round(performance.now() - decodeStart)
    });
    throw new RunwayBgDiagnosticError('image_decode', msg, diagnostics);
  } finally {
    if (bitmap) bitmap.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (aiCanvas) {
      aiCanvas.width = 0;
      aiCanvas.height = 0;
    }
  }
}

class WorkerCrashError extends Error {
  stage: BgDiagnosticStage;
  diagnostics: BgDiagnosticEntry[];
  recoverableInMainThread: boolean;

  constructor(
    stage: BgDiagnosticStage,
    message: string,
    diagnostics: BgDiagnosticEntry[],
    recoverableInMainThread: boolean
  ) {
    super(message);
    this.name = 'WorkerCrashError';
    this.stage = stage;
    this.diagnostics = diagnostics;
    this.recoverableInMainThread = recoverableInMainThread;
  }
}

async function runSingleWorkerAttempt(params: {
  aiRgbaData: Uint8ClampedArray;
  aiWidth: number;
  aiHeight: number;
  provider: BgExecutionProvider;
  hasShaderF16: boolean;
  ortWasmBaseUrl: string;
  crossOriginIsolated: boolean;
  onProgress: (stage: BgStage, progress: number, message: string) => void;
  signal?: AbortSignal;
}): Promise<SegmentationResult> {
  const {
    aiRgbaData,
    aiWidth,
    aiHeight,
    provider,
    hasShaderF16,
    ortWasmBaseUrl,
    crossOriginIsolated,
    onProgress,
    signal
  } = params;

  return new Promise<SegmentationResult>((resolve, reject) => {
    const jobId = nextWorkerJobId++;
    let worker: Worker;
    try {
      worker = new Worker(new URL('./runwayBgWorker.ts', import.meta.url), {
        type: 'module'
      });
    } catch (err) {
      reject(
        new WorkerCrashError(
          'worker_start',
          `Worker constructor failed: ${serializeBgError(err)}`,
          [],
          true
        )
      );
      return;
    }

    let settled = false;
    let receivedAnyMessage = false;

    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
      worker.terminate();
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      try {
        worker.postMessage({ type: 'cancel', jobId });
      } catch {
        // Ignore postMessage failure during abort
      }
      cleanup();
      reject(new Error('Background removal cancelled.'));
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (event: MessageEvent<any>) => {
      const msg = event.data;
      if (!msg || msg.jobId !== jobId || settled) return;
      receivedAnyMessage = true;

      if (msg.type === 'progress') {
        onProgress(msg.stage, msg.progress, msg.message);
      } else if (msg.type === 'result') {
        settled = true;
        cleanup();
        resolve({
          alpha: new Float32Array(msg.alphaBuffer),
          maskWidth: msg.maskWidth,
          maskHeight: msg.maskHeight,
          provider: msg.provider,
          webgpuFailed: Boolean(msg.webgpuFailed),
          diagnostics: Array.isArray(msg.diagnostics) ? msg.diagnostics : []
        });
      } else if (msg.type === 'webgpu_fallback') {
        settled = true;
        cleanup();
        reject(
          new WebgpuFallbackRequiredError(
            msg.stage || 'model_load',
            msg.reason || 'WebGPU failed; switching to WebAssembly.',
            Array.isArray(msg.diagnostics) ? msg.diagnostics : []
          )
        );
      } else if (msg.type === 'error') {
        settled = true;
        cleanup();
        const errStage: BgDiagnosticStage = msg.stage || 'model_inference';
        const errMsg = typeof msg.message === 'string' && msg.message.trim()
          ? msg.message
          : 'Worker reported an unknown error.';
        const workerDiags: BgDiagnosticEntry[] = Array.isArray(msg.diagnostics) ? msg.diagnostics : [];
        const isRuntimeEnvIssue = errStage === 'wasm_init' || errStage === 'worker_start';
        reject(new WorkerCrashError(errStage, errMsg, workerDiags, isRuntimeEnvIssue));
      }
    };

    worker.onmessageerror = (ev) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(
        new WorkerCrashError(
          'worker_start',
          `Worker message serialization error: ${serializeBgError(ev)}`,
          [],
          true
        )
      );
    };

    worker.onerror = (ev) => {
      if (settled) return;
      settled = true;
      cleanup();
      const errDetail = serializeBgError(ev);
      if (provider === 'webgpu') {
        reject(
          new WebgpuFallbackRequiredError(
            'worker_start',
            `WebGPU worker error: ${errDetail}`,
            []
          )
        );
        return;
      }
      reject(
        new WorkerCrashError(
          receivedAnyMessage ? 'wasm_init' : 'worker_start',
          `Worker error (${receivedAnyMessage ? 'mid-run' : 'startup'}): ${errDetail}`,
          [],
          true
        )
      );
    };

    try {
      const transferCopy = new Uint8ClampedArray(aiRgbaData);
      worker.postMessage(
        {
          type: 'start',
          jobId,
          rgbaBuffer: transferCopy.buffer,
          width: aiWidth,
          height: aiHeight,
          preferredProvider: provider,
          hasShaderF16,
          ortWasmBaseUrl,
          crossOriginIsolated
        },
        [transferCopy.buffer]
      );
    } catch (err) {
      if (!settled) {
        settled = true;
        cleanup();
        reject(
          new WorkerCrashError(
            'worker_start',
            `Worker postMessage failed: ${serializeBgError(err)}`,
            [],
            true
          )
        );
      }
    }
  });
}

async function runSegmentationWithIsolation(params: {
  aiRgbaData: Uint8ClampedArray;
  aiWidth: number;
  aiHeight: number;
  preferredProvider: BgExecutionProvider;
  hasShaderF16: boolean;
  ortWasmBaseUrl: string;
  diagnostics: BgDiagnosticEntry[];
  onProgress: (stage: BgStage, progress: number, message: string) => void;
  signal?: AbortSignal;
}): Promise<SegmentationResult> {
  const {
    aiRgbaData,
    aiWidth,
    aiHeight,
    preferredProvider,
    hasShaderF16,
    ortWasmBaseUrl,
    diagnostics,
    onProgress,
    signal
  } = params;

  const coi = typeof self !== 'undefined' && Boolean(self.crossOriginIsolated);

  const runProviderInWorkerOrMain = async (provider: BgExecutionProvider): Promise<SegmentationResult> => {
    if (typeof Worker !== 'undefined') {
      try {
        return await runSingleWorkerAttempt({
          aiRgbaData,
          aiWidth,
          aiHeight,
          provider,
          hasShaderF16,
          ortWasmBaseUrl,
          crossOriginIsolated: coi,
          onProgress,
          signal
        });
      } catch (err) {
        if (err instanceof WebgpuFallbackRequiredError) {
          throw err;
        }
        if (signal?.aborted) {
          throw err;
        }
        if (err instanceof WorkerCrashError) {
          diagnostics.push(...err.diagnostics);
          if (!err.recoverableInMainThread) {
            throw new RunwayBgDiagnosticError(err.stage, err.message, diagnostics);
          }
          diagnostics.push({
            stage: err.stage,
            status: 'warn',
            detail: `Worker attempt failed (${err.message}); falling back to main-thread WASM`,
            durationMs: 0
          });
        } else {
          throw new RunwayBgDiagnosticError('worker_start', serializeBgError(err), diagnostics);
        }
      }
    } else {
      diagnostics.push({
        stage: 'worker_start',
        status: 'warn',
        detail: 'Web Worker API unavailable; executing on main thread',
        durationMs: 0
      });
    }

    onProgress('preparing', 0.14, 'Running compatibility WebAssembly mode…');
    return executeSegmentationTask({
      rgbaData: aiRgbaData,
      width: aiWidth,
      height: aiHeight,
      preferredProvider: 'wasm',
      hasShaderF16: false,
      ortWasmBaseUrl,
      crossOriginIsolated: coi,
      executionContext: 'main',
      isCancelled: () => Boolean(signal?.aborted),
      onProgress
    });
  };

  try {
    return await runProviderInWorkerOrMain(preferredProvider);
  } catch (err) {
    if (err instanceof WebgpuFallbackRequiredError) {
      rememberWebgpuFailure();
      diagnostics.push(...err.diagnostics);
      diagnostics.push({
        stage: err.stage,
        status: 'warn',
        detail: `${err.reason} — terminated WebGPU worker & launching clean WebAssembly worker`,
        durationMs: 0
      });
      throwIfCancelled(signal);
      onProgress('downloading', 0.2, 'Switching to WebAssembly fallback…');
      const wasmRes = await runProviderInWorkerOrMain('wasm');
      return {
        ...wasmRes,
        webgpuFailed: true,
        diagnostics: [...diagnostics, ...wasmRes.diagnostics]
      };
    }
    throw err;
  }
}

async function compositeTransparentPng(
  outputCanvas: HTMLCanvasElement,
  alpha: Float32Array,
  maskWidth: number,
  maskHeight: number
): Promise<Blob> {
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = maskWidth;
  maskCanvas.height = maskHeight;
  let croppedCanvas: HTMLCanvasElement | null = null;
  try {
    const maskCtx = maskCanvas.getContext('2d');
    if (!maskCtx) {
      throw new Error('Canvas 2D context is unavailable for alpha mask.');
    }

    const maskImageData = maskCtx.createImageData(maskWidth, maskHeight);
    const pixels = maskImageData.data;
    for (let i = 0; i < alpha.length; i += 1) {
      const offset = i * 4;
      pixels[offset] = 255;
      pixels[offset + 1] = 255;
      pixels[offset + 2] = 255;
      pixels[offset + 3] = Math.round(Math.max(0, Math.min(1, alpha[i])) * 255);
    }
    maskCtx.putImageData(maskImageData, 0, 0);

    const outCtx = outputCanvas.getContext('2d');
    if (!outCtx) {
      throw new Error('Canvas 2D context is unavailable for transparent output.');
    }
    outCtx.save();
    outCtx.globalCompositeOperation = 'destination-in';
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(maskCanvas, 0, 0, outputCanvas.width, outputCanvas.height);
    outCtx.restore();

    // Detect tight bounding box around the visible person so transparent margins are removed
    // without clipping hair, fingers, clothing hems, or shoes, preserving 1:1 aspect ratio.
    const outW = outputCanvas.width;
    const outH = outputCanvas.height;
    const rgba = outCtx.getImageData(0, 0, outW, outH).data;

    const findAlphaBounds = (alphaThreshold: number, minRowPixels: number, minColPixels: number) => {
      const rowCounts = new Uint32Array(outH);
      const colCounts = new Uint32Array(outW);
      for (let y = 0; y < outH; y += 1) {
        const rowBase = y * outW * 4;
        let rowHits = 0;
        for (let x = 0; x < outW; x += 1) {
          if (rgba[rowBase + x * 4 + 3] >= alphaThreshold) {
            rowHits += 1;
            colCounts[x] += 1;
          }
        }
        rowCounts[y] = rowHits;
      }

      let minY = -1;
      let maxY = -1;
      for (let y = 0; y < outH; y += 1) {
        if (rowCounts[y] >= minRowPixels) {
          if (minY === -1) minY = y;
          maxY = y;
        }
      }
      let minX = -1;
      let maxX = -1;
      for (let x = 0; x < outW; x += 1) {
        if (colCounts[x] >= minColPixels) {
          if (minX === -1) minX = x;
          maxX = x;
        }
      }
      return { minX, minY, maxX, maxY };
    };

    let bounds = findAlphaBounds(20, 2, 2);
    if (bounds.minX === -1 || bounds.minY === -1) {
      bounds = findAlphaBounds(12, 1, 1);
    }

    let sourceCanvas: HTMLCanvasElement = outputCanvas;
    if (bounds.minX !== -1 && bounds.minY !== -1 && bounds.maxX >= bounds.minX && bounds.maxY >= bounds.minY) {
      const visW = bounds.maxX - bounds.minX + 1;
      const visH = bounds.maxY - bounds.minY + 1;
      // Preserve slim safety framing matching HAISEN runway proportions (~1.5% head, ~1.2% feet, ~2% sides)
      const padX = Math.max(4, Math.round(visW * 0.02));
      const padTop = Math.max(4, Math.round(visH * 0.015));
      const padBottom = Math.max(4, Math.round(visH * 0.012));

      const cropX = Math.max(0, bounds.minX - padX);
      const cropY = Math.max(0, bounds.minY - padTop);
      const cropRight = Math.min(outW - 1, bounds.maxX + padX);
      const cropBottom = Math.min(outH - 1, bounds.maxY + padBottom);
      const cropW = Math.max(1, cropRight - cropX + 1);
      const cropH = Math.max(1, cropBottom - cropY + 1);

      if (cropW < outW || cropH < outH) {
        croppedCanvas = document.createElement('canvas');
        croppedCanvas.width = cropW;
        croppedCanvas.height = cropH;
        const cropCtx = croppedCanvas.getContext('2d');
        if (!cropCtx) {
          throw new Error('Canvas 2D context is unavailable for cropped PNG.');
        }
        cropCtx.clearRect(0, 0, cropW, cropH);
        cropCtx.drawImage(outputCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
        sourceCanvas = croppedCanvas;
      }
    }

    return await new Promise<Blob>((resolve, reject) => {
      sourceCanvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Transparent PNG encoding failed.'))),
        'image/png'
      );
    });
  } finally {
    maskCanvas.width = 0;
    maskCanvas.height = 0;
    if (croppedCanvas) {
      croppedCanvas.width = 0;
      croppedCanvas.height = 0;
    }
  }
}

async function verifyAlphaCutout(blob: Blob): Promise<{
  width: number;
  height: number;
  transparentRatio: number;
  foregroundRatio: number;
}> {
  if (blob.type !== 'image/png') {
    throw new Error(`Background removal output is not a transparent PNG (${blob.type || 'unknown'}).`);
  }
  let bitmap: ImageBitmap | null = null;
  let objUrl = '';
  let sampleCanvas: HTMLCanvasElement | null = null;
  try {
    let w = 0;
    let h = 0;
    let fallbackImg: HTMLImageElement | null = null;
    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(blob);
        w = bitmap.width;
        h = bitmap.height;
      } catch {
        bitmap = null;
      }
    }
    if (!bitmap) {
      objUrl = URL.createObjectURL(blob);
      fallbackImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Generated transparent PNG could not be verified.'));
        img.src = objUrl;
      });
      w = fallbackImg.naturalWidth || fallbackImg.width;
      h = fallbackImg.naturalHeight || fallbackImg.height;
    }

    if (!w || !h) {
      throw new Error('Generated cutout image is empty.');
    }

    const sampleMax = 256;
    const scale = Math.min(1, sampleMax / Math.max(w, h));
    const sw = Math.max(1, Math.round(w * scale));
    const sh = Math.max(1, Math.round(h * scale));
    sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = sw;
    sampleCanvas.height = sh;
    const ctx = sampleCanvas.getContext('2d');
    if (!ctx) {
      return { width: w, height: h, transparentRatio: 0.25, foregroundRatio: 0.25 };
    }
    ctx.clearRect(0, 0, sw, sh);
    if (bitmap) {
      ctx.drawImage(bitmap, 0, 0, sw, sh);
    } else if (fallbackImg) {
      ctx.drawImage(fallbackImg, 0, 0, sw, sh);
    }
    const data = ctx.getImageData(0, 0, sw, sh).data;
    const total = sw * sh;
    let transparentCount = 0;
    let foregroundCount = 0;
    for (let i = 3; i < data.length; i += 4) {
      const a = data[i];
      if (a < 32) transparentCount += 1;
      if (a > 200) foregroundCount += 1;
    }
    const transparentRatio = transparentCount / total;
    const foregroundRatio = foregroundCount / total;
    if (transparentRatio < 0.01) {
      throw new Error(`Background could not be separated cleanly (transparent=${(transparentRatio * 100).toFixed(1)}%).`);
    }
    if (foregroundRatio < 0.015) {
      throw new Error(`Model silhouette could not be detected clearly (foreground=${(foregroundRatio * 100).toFixed(1)}%).`);
    }
    return { width: w, height: h, transparentRatio, foregroundRatio };
  } finally {
    if (bitmap) bitmap.close();
    if (objUrl) URL.revokeObjectURL(objUrl);
    if (sampleCanvas) {
      sampleCanvas.width = 0;
      sampleCanvas.height = 0;
    }
  }
}

export async function removeRunwayModelBackground(
  source: Blob | string,
  options?: {
    onProgress?: (progress: RunwayBgProgress) => void;
    signal?: AbortSignal;
  }
): Promise<RunwayBgRemovalOutput> {
  const startedAt = performance.now();
  const notify = options?.onProgress ?? (() => undefined);
  const diagnostics: BgDiagnosticEntry[] = [];

  let outputCanvas: HTMLCanvasElement | null = null;
  try {
    let rawBlob: Blob;
    if (typeof source === 'string') {
      notify({ stage: 'preparing', progress: 0.02, message: 'Loading model image…' });
      const fetchStart = performance.now();
      const res = await fetch(source, { signal: options?.signal });
      if (!res.ok) {
        const msg = `Could not read uploaded runway model image (HTTP ${res.status}).`;
        diagnostics.push({
          stage: 'image_decode',
          status: 'fail',
          detail: msg,
          durationMs: Math.round(performance.now() - fetchStart)
        });
        throw new RunwayBgDiagnosticError('image_decode', msg, diagnostics);
      }
      rawBlob = await res.blob();
    } else {
      rawBlob = source;
    }

    throwIfCancelled(options?.signal);
    notify({ stage: 'preparing', progress: 0.04, message: 'Preparing image for on-device AI…' });
    const decoded = await decodeImageSourceToCanvas(rawBlob, diagnostics);
    outputCanvas = decoded.outputCanvas;

    throwIfCancelled(options?.signal);
    notify({ stage: 'preparing', progress: 0.06, message: 'Checking device acceleration…' });
    const probeStart = performance.now();
    const gpuProbe = await detectRealWebGpu();
    diagnostics.push({
      stage: 'webgpu_probe',
      status: gpuProbe.supported ? 'ok' : 'warn',
      detail: gpuProbe.detail,
      durationMs: Math.round(performance.now() - probeStart)
    });

    const preferredProvider: BgExecutionProvider = gpuProbe.supported ? 'webgpu' : 'wasm';
    const ortWasmBaseUrl = `${window.location.origin}/ort-wasm/`;

    const segResult = await runSegmentationWithIsolation({
      aiRgbaData: decoded.aiRgbaData,
      aiWidth: decoded.aiWidth,
      aiHeight: decoded.aiHeight,
      preferredProvider,
      hasShaderF16: gpuProbe.hasShaderF16,
      ortWasmBaseUrl,
      diagnostics,
      signal: options?.signal,
      onProgress: (stage, progress, message) => {
        notify({ stage, progress, message });
      }
    });

    diagnostics.push(...segResult.diagnostics);
    if (segResult.webgpuFailed) {
      rememberWebgpuFailure();
    }

    throwIfCancelled(options?.signal);
    notify({ stage: 'finishing', progress: 0.92, message: 'Generating transparent PNG…' });
    const encodeStart = performance.now();
    let cutoutBlob: Blob;
    let alphaStats: { width: number; height: number; transparentRatio: number; foregroundRatio: number };
    let dataUrl: string;
    try {
      cutoutBlob = await compositeTransparentPng(
        outputCanvas,
        segResult.alpha,
        segResult.maskWidth,
        segResult.maskHeight
      );
      throwIfCancelled(options?.signal);
      notify({ stage: 'verifying', progress: 0.96, message: 'Verifying transparent alpha channel…' });
      alphaStats = await verifyAlphaCutout(cutoutBlob);
      dataUrl = await blobToDataUrl(cutoutBlob);
    } catch (err) {
      const msg = serializeBgError(err);
      diagnostics.push({
        stage: 'png_encode',
        status: 'fail',
        detail: msg,
        durationMs: Math.round(performance.now() - encodeStart)
      });
      throw new RunwayBgDiagnosticError('png_encode', msg, diagnostics);
    }

    diagnostics.push({
      stage: 'png_encode',
      status: 'ok',
      detail: `png=${(cutoutBlob.size / 1024).toFixed(0)}KB (${alphaStats.width}x${alphaStats.height}), transparent=${(alphaStats.transparentRatio * 100).toFixed(1)}%, foreground=${(alphaStats.foregroundRatio * 100).toFixed(1)}%`,
      durationMs: Math.round(performance.now() - encodeStart)
    });

    console.info(
      '[HAISEN BG] Cutout succeeded via',
      segResult.provider,
      diagnostics.map((d) => `${d.stage}:${d.status}(${d.durationMs}ms)`).join(' -> ')
    );

    notify({ stage: 'finishing', progress: 1, message: 'Transparent cutout ready' });

    return {
      blob: cutoutBlob,
      dataUrl,
      width: alphaStats.width || outputCanvas.width,
      height: alphaStats.height || outputCanvas.height,
      provider: segResult.provider,
      durationMs: Math.round(performance.now() - startedAt),
      transparentRatio: alphaStats.transparentRatio,
      foregroundRatio: alphaStats.foregroundRatio,
      diagnostics
    };
  } catch (err) {
    if (err instanceof RunwayBgDiagnosticError) {
      const combined = err.diagnostics.length ? err.diagnostics : diagnostics;
      console.error('[HAISEN BG] Failed:', err.message, combined);
      throw new RunwayBgDiagnosticError(err.stage, err.rawDetail, combined);
    }
    const msg = serializeBgError(err);
    console.error('[HAISEN BG] Failed:', msg, diagnostics);
    throw new RunwayBgDiagnosticError('model_inference', msg, diagnostics);
  } finally {
    if (outputCanvas) {
      outputCanvas.width = 0;
      outputCanvas.height = 0;
    }
  }
}
