import { CANVAS_H, CANVAS_W } from '../constants';
import type { StorySlide } from '../types';
import { getAudioCtx, mixEpisodeOfflineAudio } from './audio';
import { renderSlideToContext } from './renderer';

export const EXPORT_W = 720;
export const EXPORT_H = 1280;

export interface ExportProgress {
  percent: number;
  status: string;
}

export interface ExportResult {
  format: string;
  cancelled: boolean;
  blobUrl?: string;
  filename?: string;
  sizeBytes?: number;
  note?: string;
}

function triggerBlobDownload(blobUrl: string, filename: string): void {
  try {
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 2000);
  } catch (err) {
    console.warn('Auto-download click blocked; manual Save Video File Now button remains available:', err);
  }
}

function pickSupportedRecorderMime(hasAudio: boolean): { mimeType: string; ext: 'webm' | 'mp4' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', ext: 'webm' };
  }
  const priorityList: Array<{ mimeType: string; ext: 'webm' | 'mp4' }> = hasAudio
    ? [
        { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
        { mimeType: 'video/webm', ext: 'webm' },
        { mimeType: 'video/mp4', ext: 'mp4' },
      ]
    : [
        { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
        { mimeType: 'video/webm', ext: 'webm' },
        { mimeType: 'video/mp4', ext: 'mp4' },
      ];

  for (const opt of priorityList) {
    try {
      if (MediaRecorder.isTypeSupported(opt.mimeType)) return opt;
    } catch {
      // Try next supported type
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function drawScaledSlide(
  ctx: CanvasRenderingContext2D,
  slide: StorySlide,
  tInSlide: number
): void {
  ctx.save();
  ctx.setTransform(EXPORT_W / CANVAS_W, 0, 0, EXPORT_H / CANVAS_H, 0, 0);
  renderSlideToContext(ctx, slide, tInSlide, {
    showSelection: false,
    isSpeaking: true,
  });
  ctx.restore();
}

export async function exportEpisodeToMp4(options: {
  slides: StorySlide[];
  withSound: boolean;
  includeVoice: boolean;
  shouldCancel: () => boolean;
  onProgress: (p: ExportProgress) => void;
}): Promise<ExportResult> {
  const { slides, withSound, includeVoice, shouldCancel, onProgress } = options;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording is not supported in this browser. Use Play Fullscreen for Screen Recording.');
  }
  if (!slides.length) {
    throw new Error('Add at least one slide to the timeline before exporting.');
  }

  // Hidden 720x1280 export canvas rendered strictly client-side
  const offCanvas = document.createElement('canvas');
  offCanvas.width = EXPORT_W;
  offCanvas.height = EXPORT_H;
  if (typeof offCanvas.captureStream !== 'function') {
    throw new Error('Canvas captureStream is unavailable in this browser.');
  }
  const offCtx = offCanvas.getContext('2d');
  if (!offCtx) throw new Error('Could not initialize export canvas.');

  let totalDur = 0;
  const timeline = slides.map((s) => {
    const start = totalDur;
    totalDur += Math.max(1, s.duration || 3);
    return { slide: s, start, end: totalDur };
  });

  onProgress({ percent: 1, status: 'Rendering Video... 1% (720×1280 @ 30fps)' });

  // Paint frame 0 before starting captureStream so the first frame is never blank
  drawScaledSlide(offCtx, timeline[0].slide, 0);

  const stream = offCanvas.captureStream(30);
  let audioSrc: AudioBufferSourceNode | null = null;
  let audioAttached = false;

  if (withSound) {
    try {
      const mixed = await withTimeout(
        (async () => {
          const actx = getAudioCtx();
          if (actx.state === 'suspended') {
            await actx.resume().catch(() => {});
          }
          const buf = await mixEpisodeOfflineAudio(timeline, totalDur, includeVoice);
          return { actx, buf };
        })(),
        3500,
        'Audio mix'
      );
      const dest = mixed.actx.createMediaStreamDestination();
      audioSrc = mixed.actx.createBufferSource();
      audioSrc.buffer = mixed.buf;
      audioSrc.connect(dest);
      const tracks = dest.stream.getAudioTracks();
      if (tracks.length > 0) {
        tracks.forEach((tr) => stream.addTrack(tr));
        audioAttached = true;
      }
    } catch (audioErr) {
      console.warn('Proceeding with video-only export:', audioErr);
    }
  }

  const { mimeType, ext } = pickSupportedRecorderMime(audioAttached);
  let rec: MediaRecorder;
  try {
    rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  } catch {
    rec = new MediaRecorder(stream);
  }

  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  let cancelled = false;

  const stopPromise = new Promise<{
    blob: Blob;
    blobUrl: string;
    filename: string;
    actualExt: string;
  }>((resolve, reject) => {
    rec.onstop = () => {
      try {
        const finalType = rec.mimeType || mimeType || (ext === 'mp4' ? 'video/mp4' : 'video/webm');
        const blob = new Blob(chunks, { type: finalType });
        const actualExt = blob.type.includes('mp4') ? 'mp4' : ext;
        const filename = `lara-episode.${actualExt}`;
        const blobUrl = URL.createObjectURL(blob);

        if (!cancelled && blob.size > 0) {
          triggerBlobDownload(blobUrl, filename);
        }

        resolve({ blob, blobUrl, filename, actualExt });
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to finalize recorded video.'));
      }
    };
    rec.onerror = () => reject(new Error('MediaRecorder encountered a recording error.'));
  });

  rec.start(250);
  if (audioSrc) {
    try {
      audioSrc.start();
    } catch {
      // Ignore audio start errors during recording
    }
  }

  // Actively render frames via requestAnimationFrame (with interval watchdog if rAF is throttled)
  await new Promise<void>((resolveLoop) => {
    const startMs = performance.now();
    let lastPct = 1;
    let finished = false;
    let rafId = 0;

    const finishLoop = () => {
      if (finished) return;
      finished = true;
      window.clearInterval(watchdogId);
      if (rafId) window.cancelAnimationFrame(rafId);
      resolveLoop();
    };

    const drawFrameAt = (nowMs: number) => {
      if (finished) return;
      if (shouldCancel()) {
        cancelled = true;
        finishLoop();
        return;
      }

      const elapsed = (nowMs - startMs) / 1000;
      if (elapsed >= totalDur) {
        const lastItem = timeline[timeline.length - 1];
        drawScaledSlide(offCtx, lastItem.slide, lastItem.slide.duration);
        finishLoop();
        return;
      }

      const item = timeline.find((x) => elapsed < x.end) || timeline[timeline.length - 1];
      drawScaledSlide(offCtx, item.slide, Math.max(0, elapsed - item.start));

      const pct = Math.min(98, Math.max(2, Math.round((elapsed / totalDur) * 98)));
      if (pct !== lastPct) {
        lastPct = pct;
        onProgress({
          percent: pct,
          status: `Rendering Video... ${pct}% (720×1280 @ 30fps)`,
        });
      }
    };

    const tick = (nowMs: number) => {
      drawFrameAt(nowMs);
      if (!finished) rafId = window.requestAnimationFrame(tick);
    };

    const watchdogId = window.setInterval(() => {
      drawFrameAt(performance.now());
    }, 34);

    rafId = window.requestAnimationFrame(tick);
  });

  try {
    audioSrc?.stop();
  } catch {
    // Ignore
  }

  if (cancelled) {
    if (rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
    const res = await withTimeout(stopPromise, 3000, 'Recorder stop').catch(() => null);
    if (res?.blobUrl) URL.revokeObjectURL(res.blobUrl);
    return { format: ext, cancelled: true };
  }

  onProgress({ percent: 99, status: 'Rendering Video... 99% · Preparing download' });

  if (rec.state === 'recording') {
    try {
      rec.requestData();
    } catch {
      // Ignore
    }
    try {
      rec.stop();
    } catch {
      // Ignore
    }
  }

  const { blob, blobUrl, filename, actualExt } = await withTimeout(
    stopPromise,
    5000,
    'Finalizing video file'
  );
  if (blob.size === 0) {
    URL.revokeObjectURL(blobUrl);
    throw new Error('Recorded video was empty. Try Play Fullscreen for Screen Recording.');
  }

  return {
    format: actualExt,
    cancelled: false,
    blobUrl,
    filename,
    sizeBytes: blob.size,
    note: audioAttached
      ? `720×1280 .${actualExt.toUpperCase()} recorded at 30fps with audio.`
      : `720×1280 .${actualExt.toUpperCase()} video recorded at 30fps.`,
  };
}
