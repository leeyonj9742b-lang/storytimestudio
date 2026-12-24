import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { CANVAS_H, CANVAS_W } from '../constants';
import type { StorySlide } from '../types';
import { getAudioCtx, mixEpisodeOfflineAudio } from './audio';
import { renderSlideToContext } from './renderer';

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
    }, 500);
  } catch (err) {
    console.warn('Auto-download click blocked, user can click manual download button:', err);
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    promise.then(
      (v) => {
        window.clearTimeout(timer);
        resolve(v);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function pickSupportedVideoConfig(): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  const candidates = ['avc1.640028', 'avc1.4d0028', 'avc1.42001f'];
  for (const codec of candidates) {
    const cfg: VideoEncoderConfig = {
      codec,
      width: CANVAS_W,
      height: CANVAS_H,
      bitrate: 5_000_000,
      framerate: 30,
    };
    try {
      const res = await VideoEncoder.isConfigSupported(cfg);
      if (res.supported) return cfg;
    } catch {
      // Try next profile
    }
  }
  return null;
}

export async function exportEpisodeToMp4(options: {
  slides: StorySlide[];
  withSound: boolean;
  includeVoice: boolean;
  shouldCancel: () => boolean;
  onProgress: (p: ExportProgress) => void;
}): Promise<ExportResult> {
  const { slides, withSound, includeVoice, shouldCancel, onProgress } = options;
  const fps = 30;
  const offCanvas = document.createElement('canvas');
  offCanvas.width = CANVAS_W;
  offCanvas.height = CANVAS_H;
  const offCtx = offCanvas.getContext('2d');
  if (!offCtx) throw new Error('Could not initialize export canvas.');

  let totalDur = 0;
  const timeline = slides.map((s) => {
    const start = totalDur;
    totalDur += Math.max(1, s.duration || 3);
    return { slide: s, start, end: totalDur };
  });
  const totalFrames = Math.max(1, Math.ceil(totalDur * fps));

  // Paint initial frame immediately so canvas stream/encoder never starts blank
  renderSlideToContext(offCtx, timeline[0].slide, 0, {
    showSelection: false,
    isSpeaking: true,
  });
  onProgress({ percent: 1, status: 'Rendering Video... 1%' });

  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;

  try {
    const vConfig = await pickSupportedVideoConfig();
    if (!vConfig) throw new Error('WebCodecs H.264 unavailable in this browser.');

    let renderedAudio: AudioBuffer | null = null;
    let useAudioTrack = false;
    if (withSound && typeof AudioEncoder !== 'undefined') {
      try {
        const aSupport = await AudioEncoder.isConfigSupported({
          codec: 'mp4a.40.2',
          sampleRate: 48000,
          numberOfChannels: 2,
          bitrate: 128000,
        });
        if (aSupport.supported) {
          onProgress({ percent: 3, status: 'Rendering Video... 3% · Mixing audio' });
          renderedAudio = await withTimeout(
            mixEpisodeOfflineAudio(timeline, totalDur, includeVoice),
            12000,
            'Audio mix'
          );
          useAudioTrack = true;
        }
      } catch {
        useAudioTrack = false;
      }
    }

    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: 'avc', width: CANVAS_W, height: CANVAS_H },
      ...(useAudioTrack
        ? { audio: { codec: 'aac', sampleRate: 48000, numberOfChannels: 2 } }
        : {}),
      fastStart: 'in-memory',
    });

    let videoErr: Error | null = null;
    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (e) => {
        videoErr = e instanceof Error ? e : new Error(String(e));
      },
    });
    videoEncoder.configure(vConfig);

    if (useAudioTrack && renderedAudio) {
      let audioErr: Error | null = null;
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (e) => {
          audioErr = e instanceof Error ? e : new Error(String(e));
        },
      });
      audioEncoder.configure({
        codec: 'mp4a.40.2',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128000,
      });

      const ch0 = renderedAudio.getChannelData(0);
      const ch1 = renderedAudio.getChannelData(1);
      const chunkFrames = 4096;
      for (let off = 0; off < renderedAudio.length; off += chunkFrames) {
        if (shouldCancel()) return { format: 'mp4', cancelled: true };
        if (audioErr) throw audioErr;
        const len = Math.min(chunkFrames, renderedAudio.length - off);
        const planar = new Float32Array(len * 2);
        planar.set(ch0.subarray(off, off + len), 0);
        planar.set(ch1.subarray(off, off + len), len);
        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate: 48000,
          numberOfFrames: len,
          numberOfChannels: 2,
          timestamp: Math.round((off / 48000) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(audioData);
        audioData.close();
      }
      await withTimeout(audioEncoder.flush(), 10000, 'Audio encoder flush');
      if (audioErr) throw audioErr;
      onProgress({ percent: 8, status: 'Rendering Video... 8%' });
    }

    for (let f = 0; f < totalFrames; f++) {
      if (shouldCancel()) return { format: 'mp4', cancelled: true };
      if (videoErr) throw videoErr;

      const t = f / fps;
      const item = timeline.find((x) => t < x.end) || timeline[timeline.length - 1];
      const tInSlide = Math.max(0, t - item.start);

      renderSlideToContext(offCtx, item.slide, tInSlide, {
        showSelection: false,
        isSpeaking: true,
      });

      const frame = new VideoFrame(offCanvas, {
        timestamp: Math.round((f * 1_000_000) / fps),
        duration: Math.round(1_000_000 / fps),
      });

      let waitLoops = 0;
      while (videoEncoder.encodeQueueSize > 5 && waitLoops < 120) {
        await new Promise((r) => setTimeout(r, 10));
        waitLoops++;
        if (videoErr) {
          frame.close();
          throw videoErr;
        }
      }
      videoEncoder.encode(frame, { keyFrame: f % 60 === 0 });
      frame.close();

      if (f % 3 === 0 || f === totalFrames - 1) {
        const pct = Math.min(98, 8 + Math.round(((f + 1) / totalFrames) * 90));
        onProgress({
          percent: pct,
          status: `Rendering Video... ${pct}% (frame ${f + 1}/${totalFrames})`,
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress({ percent: 99, status: 'Rendering Video... 99% · Finalizing MP4' });
    await withTimeout(videoEncoder.flush(), 15000, 'Video encoder flush');
    if (videoErr) throw videoErr;
    muxer.finalize();

    const buffer = muxer.target.buffer;
    if (!buffer || buffer.byteLength === 0) {
      throw new Error('Generated MP4 file was empty.');
    }

    const blob = new Blob([buffer], { type: 'video/mp4' });
    const blobUrl = URL.createObjectURL(blob);
    const filename = withSound
      ? 'storytime-short-with-sound.mp4'
      : 'storytime-short-video-only.mp4';
    triggerBlobDownload(blobUrl, filename);

    return {
      format: 'mp4',
      cancelled: false,
      blobUrl,
      filename,
      sizeBytes: blob.size,
      note: useAudioTrack
        ? '1080×1920 H.264 MP4 with audio ready.'
        : '1080×1920 H.264 MP4 video ready.',
    };
  } catch (err) {
    console.warn('WebCodecs export unavailable, switching to MediaRecorder:', err);
    return await fallbackMediaRecorderExport(
      withSound,
      includeVoice,
      timeline,
      totalDur,
      offCanvas,
      offCtx,
      shouldCancel,
      onProgress
    );
  } finally {
    try {
      if (videoEncoder && videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // Ignore close errors
    }
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // Ignore close errors
    }
  }
}

function pickSupportedRecorderMime(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', ext: 'webm' };
  }
  const options = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const opt of options) {
    try {
      if (MediaRecorder.isTypeSupported(opt.mimeType)) return opt;
    } catch {
      // Try next
    }
  }
  return { mimeType: '', ext: 'webm' };
}

async function fallbackMediaRecorderExport(
  withSound: boolean,
  includeVoice: boolean,
  timeline: Array<{ slide: StorySlide; start: number; end: number }>,
  totalDur: number,
  offCanvas: HTMLCanvasElement,
  offCtx: CanvasRenderingContext2D,
  shouldCancel: () => boolean,
  onProgress: (p: ExportProgress) => void
): Promise<ExportResult> {
  if (typeof MediaRecorder === 'undefined' || typeof offCanvas.captureStream !== 'function') {
    throw new Error('Video recording is not supported in this browser.');
  }

  onProgress({ percent: 2, status: 'Rendering Video... 2% (30fps capture)' });

  // Draw slide 1 before capturing stream
  renderSlideToContext(offCtx, timeline[0].slide, 0, {
    showSelection: false,
    isSpeaking: true,
  });

  const stream = offCanvas.captureStream(30);
  let audioSrc: AudioBufferSourceNode | null = null;
  let audioAttached = false;

  if (withSound) {
    try {
      const actx = getAudioCtx();
      if (actx.state === 'suspended') {
        await actx.resume().catch(() => {});
      }
      const mixed = await mixEpisodeOfflineAudio(timeline, totalDur, includeVoice);
      const dest = actx.createMediaStreamDestination();
      audioSrc = actx.createBufferSource();
      audioSrc.buffer = mixed;
      audioSrc.connect(dest);
      dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
      audioAttached = true;
    } catch (audioErr) {
      console.warn('Continuing fallback export without audio track:', audioErr);
    }
  }

  const { mimeType, ext } = pickSupportedRecorderMime();
  const recorderOptions: MediaRecorderOptions = mimeType
    ? { mimeType, videoBitsPerSecond: 5_000_000 }
    : { videoBitsPerSecond: 5_000_000 };

  let rec: MediaRecorder;
  try {
    rec = new MediaRecorder(stream, recorderOptions);
  } catch {
    rec = new MediaRecorder(stream);
  }

  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve, reject) => {
    rec.onstop = () => {
      const finalType = rec.mimeType || mimeType || (ext === 'mp4' ? 'video/mp4' : 'video/webm');
      resolve(new Blob(chunks, { type: finalType }));
    };
    rec.onerror = () => reject(new Error('MediaRecorder encountered a recording error.'));
  });

  rec.start(250);
  if (audioSrc) {
    try {
      audioSrc.start();
    } catch {
      // Ignore audio start errors
    }
  }

  const startMs = performance.now();
  while (true) {
    if (shouldCancel()) {
      try {
        audioSrc?.stop();
      } catch {
        // Ignore
      }
      if (rec.state !== 'inactive') rec.stop();
      return { format: ext, cancelled: true };
    }

    const elapsed = (performance.now() - startMs) / 1000;
    if (elapsed >= totalDur) break;

    const item = timeline.find((x) => elapsed < x.end) || timeline[timeline.length - 1];
    renderSlideToContext(offCtx, item.slide, Math.max(0, elapsed - item.start), {
      showSelection: false,
      isSpeaking: true,
    });
    const pct = Math.min(98, Math.max(2, Math.round((elapsed / totalDur) * 98)));
    onProgress({ percent: pct, status: `Rendering Video... ${pct}%` });
    await new Promise((r) => setTimeout(r, 33));
  }

  // Paint final frame and flush final chunk
  const lastItem = timeline[timeline.length - 1];
  renderSlideToContext(offCtx, lastItem.slide, lastItem.slide.duration, {
    showSelection: false,
    isSpeaking: true,
  });
  onProgress({ percent: 99, status: 'Rendering Video... 99% · Saving file' });

  try {
    audioSrc?.stop();
  } catch {
    // Ignore
  }
  if (rec.state === 'recording') {
    try {
      rec.requestData();
    } catch {
      // Ignore
    }
    rec.stop();
  }

  const blob = await donePromise;
  if (blob.size === 0) {
    throw new Error('Recorded video was empty. Try Play Fullscreen for Screen Recording.');
  }

  const actualExt = blob.type.includes('mp4') ? 'mp4' : ext;
  const blobUrl = URL.createObjectURL(blob);
  const filename = withSound
    ? `storytime-short-with-sound.${actualExt}`
    : `storytime-short-video-only.${actualExt}`;
  triggerBlobDownload(blobUrl, filename);

  return {
    format: actualExt,
    cancelled: false,
    blobUrl,
    filename,
    sizeBytes: blob.size,
    note: audioAttached
      ? `1080×1920 .${actualExt.toUpperCase()} recorded with audio.`
      : `1080×1920 .${actualExt.toUpperCase()} video recorded.`,
  };
}
