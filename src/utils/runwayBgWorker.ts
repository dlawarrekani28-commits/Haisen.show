import {
  executeSegmentationTask,
  RunwayBgDiagnosticError,
  serializeBgError,
  WebgpuFallbackRequiredError,
  type BgDiagnosticEntry,
  type BgDiagnosticStage,
  type BgExecutionProvider,
  type BgStage
} from './runwayBgCore.ts';

interface WorkerStartMessage {
  type: 'start';
  jobId: number;
  rgbaBuffer: ArrayBuffer;
  width: number;
  height: number;
  preferredProvider: BgExecutionProvider;
  hasShaderF16: boolean;
  ortWasmBaseUrl: string;
  crossOriginIsolated: boolean;
}

interface WorkerCancelMessage {
  type: 'cancel';
  jobId: number;
}

type WorkerInboundMessage = WorkerStartMessage | WorkerCancelMessage;

type WorkerOutboundMessage =
  | {
      type: 'progress';
      jobId: number;
      stage: BgStage;
      progress: number;
      message: string;
    }
  | {
      type: 'result';
      jobId: number;
      alphaBuffer: ArrayBuffer;
      maskWidth: number;
      maskHeight: number;
      provider: BgExecutionProvider;
      webgpuFailed: boolean;
      diagnostics: BgDiagnosticEntry[];
    }
  | {
      type: 'webgpu_fallback';
      jobId: number;
      stage: BgDiagnosticStage;
      reason: string;
      diagnostics: BgDiagnosticEntry[];
    }
  | {
      type: 'error';
      jobId: number;
      stage: BgDiagnosticStage;
      message: string;
      diagnostics: BgDiagnosticEntry[];
    };

const cancelledJobs = new Set<number>();

const workerSelf = globalThis as unknown as {
  onmessage: ((event: MessageEvent<WorkerInboundMessage>) => void) | null;
  postMessage: (msg: WorkerOutboundMessage, transfer?: Transferable[]) => void;
};

workerSelf.onmessage = async (event: MessageEvent<WorkerInboundMessage>) => {
  const payload = event.data;
  if (!payload) return;

  if (payload.type === 'cancel') {
    cancelledJobs.add(payload.jobId);
    return;
  }

  if (payload.type !== 'start') return;

  const { jobId } = payload;
  try {
    const result = await executeSegmentationTask({
      rgbaData: new Uint8ClampedArray(payload.rgbaBuffer),
      width: payload.width,
      height: payload.height,
      preferredProvider: payload.preferredProvider,
      hasShaderF16: payload.hasShaderF16,
      ortWasmBaseUrl: payload.ortWasmBaseUrl,
      crossOriginIsolated: payload.crossOriginIsolated,
      executionContext: 'worker',
      isCancelled: () => cancelledJobs.has(jobId),
      onProgress: (stage, progress, message) => {
        if (cancelledJobs.has(jobId)) return;
        workerSelf.postMessage({
          type: 'progress',
          jobId,
          stage,
          progress,
          message
        });
      }
    });

    if (cancelledJobs.has(jobId)) return;

    const alphaCopy = new Float32Array(result.alpha);
    workerSelf.postMessage(
      {
        type: 'result',
        jobId,
        alphaBuffer: alphaCopy.buffer,
        maskWidth: result.maskWidth,
        maskHeight: result.maskHeight,
        provider: result.provider,
        webgpuFailed: result.webgpuFailed,
        diagnostics: result.diagnostics
      },
      [alphaCopy.buffer]
    );
  } catch (err) {
    if (cancelledJobs.has(jobId)) return;
    if (err instanceof WebgpuFallbackRequiredError) {
      workerSelf.postMessage({
        type: 'webgpu_fallback',
        jobId,
        stage: err.stage,
        reason: err.reason,
        diagnostics: err.diagnostics
      });
      return;
    }
    if (err instanceof RunwayBgDiagnosticError) {
      workerSelf.postMessage({
        type: 'error',
        jobId,
        stage: err.stage,
        message: err.rawDetail,
        diagnostics: err.diagnostics
      });
      return;
    }
    workerSelf.postMessage({
      type: 'error',
      jobId,
      stage: 'model_inference',
      message: serializeBgError(err),
      diagnostics: []
    });
  } finally {
    cancelledJobs.delete(jobId);
  }
};
