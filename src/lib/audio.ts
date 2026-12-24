import type { EffectId, StorySlide, VoiceChoice } from '../types';

let sharedAudioCtx: AudioContext | null = null;
let currentSourceNode: AudioBufferSourceNode | null = null;

export interface CachedAudioEntry {
  cacheKey: string;
  buffer: AudioBuffer;
  base64: string;
  mimeType: string;
}

// Per-slide audio cache keyed by slide ID (stores decoded AudioBuffer + raw WAV for MP4 export)
export const audioBufferCache = new Map<string, AudioBuffer>();
const clipMetaCache = new Map<string, CachedAudioEntry>();

export function getAudioCtx(): AudioContext {
  if (!sharedAudioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedAudioCtx = new AudioContextCtor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function stopAllAudio(): void {
  if (currentSourceNode) {
    try {
      currentSourceNode.stop();
    } catch {
      // Already stopped
    }
    currentSourceNode = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speechSynthesis cancel errors
    }
  }
}

export function getToneForSlide(slide: StorySlide): string {
  if (slide.emotion && slide.emotion !== 'auto') return slide.emotion;
  const expr = slide.characters[0]?.expression || 'happy';
  const map: Record<string, string> = {
    happy: 'cheerful and upbeat',
    shocked: 'shocked and dramatic',
    suspicious: 'suspicious and curious',
    annoyed: 'sarcastic and annoyed',
    thinking: 'thoughtful and intriguing',
    sad: 'soft, tired, and emotional',
    smirk: 'confident, playful, and bold',
  };
  return map[expr] || 'cheerful and relatable';
}

export function buildActingDirection(slide: StorySlide): string {
  const tone = getToneForSlide(slide);
  const text = slide.dialogue || '';
  const cues: string[] = [
    `Speak in a lively, bright, relatable young woman's voice with natural storytime pacing and a ${tone} delivery.`,
  ];

  if (text.includes('?!') || text.includes('!?')) {
    cues.push('Sound genuinely stunned and disbelieving on the "?!".');
  } else if (text.includes('!')) {
    cues.push('Lift your energy and sound naturally excited or emphatic on exclamation marks (!).');
  }

  if (text.includes('...')) {
    cues.push('Add a brief, expressive pause on ellipses (...) for storytelling suspense.');
  }

  const expr = slide.characters[0]?.expression;
  if (expr === 'sad' || slide.emotion === 'sad') {
    cues.push('Keep the voice slightly softer, tired, and vulnerable.');
  } else if (expr === 'shocked' || slide.emotion === 'shocked') {
    cues.push('Deliver plot twists and reveals with dramatic gasp-like energy.');
  } else if (expr === 'smirk' || slide.emotion === 'confident') {
    cues.push('Sound proud, warm, and effortlessly confident.');
  } else if (expr === 'annoyed' || slide.emotion === 'sarcastic') {
    cues.push('Add a subtle eye-roll, wry inflection on the sharpest phrase.');
  }

  return cues.join(' ');
}

export function computeVoiceCacheKey(slide: StorySlide, voice: VoiceChoice): string {
  const tone = getToneForSlide(slide);
  const text = slide.dialogue.trim();
  return `${voice}::${tone}::${text}`;
}

export function hasValidCachedVoice(slide: StorySlide, voice: VoiceChoice): boolean {
  const expectedKey = computeVoiceCacheKey(slide, voice);
  const meta = clipMetaCache.get(slide.id);
  return Boolean(meta && meta.cacheKey === expectedKey && audioBufferCache.has(slide.id));
}

export function storeCachedVoiceClip(
  slideId: string,
  cacheKey: string,
  base64: string,
  mimeType: string,
  buffer: AudioBuffer
): void {
  audioBufferCache.set(slideId, buffer);
  clipMetaCache.set(slideId, { cacheKey, buffer, base64, mimeType });
}

export function copyCachedVoiceClip(sourceSlideId: string, targetSlideId: string): void {
  const meta = clipMetaCache.get(sourceSlideId);
  const buf = audioBufferCache.get(sourceSlideId);
  if (meta && buf) {
    audioBufferCache.set(targetSlideId, buf);
    clipMetaCache.set(targetSlideId, { ...meta });
  }
}

export function clearVoiceCacheForSlide(slideId: string): void {
  audioBufferCache.delete(slideId);
  clipMetaCache.delete(slideId);
}

export function clearAllVoiceCache(): void {
  audioBufferCache.clear();
  clipMetaCache.clear();
}

function wrapPcm16InWav(pcmBytes: Uint8Array, sampleRate = 24000, channels = 1): Uint8Array {
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  v.setUint32(4, 36 + pcmBytes.length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * channels * 2, true);
  v.setUint16(32, channels * 2, true);
  v.setUint16(34, 16, true);
  writeStr(36, 'data');
  v.setUint32(40, pcmBytes.length, true);
  const out = new Uint8Array(44 + pcmBytes.length);
  out.set(new Uint8Array(header), 0);
  out.set(pcmBytes, 44);
  return out;
}

export async function decodeBase64Audio(
  base64Data: string,
  mimeType = 'audio/wav'
): Promise<AudioBuffer> {
  const binStr = atob(base64Data);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);

  const isRiff =
    bytes.length >= 4 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46;

  let playableBytes: Uint8Array = bytes;
  if (!isRiff && /l16|pcm/i.test(mimeType)) {
    const rateMatch = mimeType.match(/rate=(\d+)/i);
    const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
    playableBytes = wrapPcm16InWav(bytes, sampleRate, 1);
  }

  const actx = getAudioCtx();
  const bufferCopy = playableBytes.buffer.slice(
    playableBytes.byteOffset,
    playableBytes.byteOffset + playableBytes.byteLength
  ) as ArrayBuffer;
  return await actx.decodeAudioData(bufferCopy);
}

export async function ensureSlideAudioBuffer(slide: StorySlide): Promise<AudioBuffer | null> {
  const cached = audioBufferCache.get(slide.id);
  if (cached) return cached;
  if (slide.audioBase64) {
    try {
      const decoded = await decodeBase64Audio(slide.audioBase64, slide.audioMimeType || 'audio/wav');
      audioBufferCache.set(slide.id, decoded);
      if (slide.audioCacheKey) {
        clipMetaCache.set(slide.id, {
          cacheKey: slide.audioCacheKey,
          buffer: decoded,
          base64: slide.audioBase64,
          mimeType: slide.audioMimeType || 'audio/wav',
        });
      }
      return decoded;
    } catch {
      return null;
    }
  }
  return null;
}

function pickFemaleVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferred = [
    /samantha/i,
    /aria/i,
    /jenny/i,
    /ava/i,
    /google us english/i,
    /zira/i,
    /karen/i,
    /victoria/i,
    /moira/i,
    /tessa/i,
    /female/i,
  ];
  const enVoices = voices.filter((v) => /^en/i.test(v.lang));
  const pool = enVoices.length ? enVoices : voices;

  for (const pat of preferred) {
    const match = pool.find((v) => pat.test(v.name));
    if (match) return match;
  }
  return pool[0] || null;
}

export function speakWithBrowserFallback(slide: StorySlide, isMuted: boolean): boolean {
  if (isMuted || !slide.dialogue.trim()) return false;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(slide.dialogue.trim());
    const voice = pickFemaleVoice();
    if (voice) utter.voice = voice;
    utter.lang = 'en-US';

    const expr = slide.characters[0]?.expression;
    if (expr === 'shocked' || slide.emotion === 'excited' || slide.emotion === 'shocked') {
      utter.pitch = 1.16;
      utter.rate = 1.08;
    } else if (expr === 'sad' || slide.emotion === 'sad') {
      utter.pitch = 0.96;
      utter.rate = 0.92;
    } else if (expr === 'smirk' || slide.emotion === 'confident') {
      utter.pitch = 1.04;
      utter.rate = 1.0;
    } else {
      utter.pitch = 1.1;
      utter.rate = 1.04;
    }

    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export async function playCachedSlideAudio(
  slide: StorySlide,
  isMuted: boolean,
  allowBrowserFallback = true
): Promise<boolean> {
  if (isMuted) return false;
  stopAllAudio();

  const buf = await ensureSlideAudioBuffer(slide);
  if (!buf) {
    return allowBrowserFallback ? speakWithBrowserFallback(slide, false) : false;
  }

  const actx = getAudioCtx();
  const src = actx.createBufferSource();
  src.buffer = buf;
  src.connect(actx.destination);
  src.onended = () => {
    if (currentSourceNode === src) currentSourceNode = null;
  };
  src.start();
  currentSourceNode = src;
  return true;
}

export function playSfx(
  type: EffectId,
  targetCtx?: BaseAudioContext,
  startTime = 0,
  isMuted = false
): void {
  if (isMuted && !targetCtx) return;
  if (type === 'none') return;

  const actx = targetCtx || getAudioCtx();
  const t0 = targetCtx ? startTime : actx.currentTime;
  const dest = actx.destination;

  if (type === 'sparkle') {
    [880, 1174.66, 1396.91, 1760].forEach((freq, i) => {
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0 + i * 0.055);
      gain.gain.setValueAtTime(0.001, t0 + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.13, t0 + i * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.055 + 0.34);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0 + i * 0.055);
      osc.stop(t0 + i * 0.055 + 0.38);
    });
  } else if (type === 'shake' || type === 'zoom' || type === 'crack') {
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(type === 'crack' ? 220 : 145, t0);
    osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.34);
    gain.gain.setValueAtTime(0.3, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.44);
  } else if (type === 'confetti') {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0 + i * 0.04);
      gain.gain.setValueAtTime(0.12, t0 + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.04 + 0.44);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0 + i * 0.04);
      osc.stop(t0 + i * 0.04 + 0.46);
    });
  }
}

export async function mixEpisodeOfflineAudio(
  timeline: Array<{ slide: StorySlide; start: number; end: number }>,
  totalDur: number,
  includeVoice: boolean
): Promise<AudioBuffer> {
  const sampleRate = 48000;
  const offActx = new OfflineAudioContext(
    2,
    Math.max(1, Math.ceil(totalDur * sampleRate)),
    sampleRate
  );

  for (const item of timeline) {
    const s = item.slide;
    if (includeVoice) {
      const buf = await ensureSlideAudioBuffer(s);
      if (buf) {
        const src = offActx.createBufferSource();
        src.buffer = buf;
        src.connect(offActx.destination);
        src.start(item.start + 0.05);
      }
    }
    if (s.effect && s.effect !== 'none') {
      playSfx(s.effect, offActx, item.start + 0.02, false);
    }
  }

  return await offActx.startRendering();
}
