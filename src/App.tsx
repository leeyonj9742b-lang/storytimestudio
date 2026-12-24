import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  Mic,
  MonitorPlay,
  Play,
  Settings,
  Square,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { LeftPanel } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import { ExportModal, ScriptModal, SettingsModal } from './components/StudioModals';
import { Timeline } from './components/Timeline';
import {
  CANVAS_H,
  CANVAS_W,
  DEFAULT_PREFS,
  POSE_PRESETS,
  STORAGE_PREFS_KEY,
  STORAGE_PROJECT_KEY,
  createInitialSlides,
  makeChar,
  makeId,
  makeSlide,
} from './constants';
import {
  buildActingDirection,
  clearAllVoiceCache,
  computeVoiceCacheKey,
  copyCachedVoiceClip,
  decodeBase64Audio,
  hasValidCachedVoice,
  playCachedSlideAudio,
  playSfx,
  stopAllAudio,
  storeCachedVoiceClip,
} from './lib/audio';
import { exportEpisodeToMp4 } from './lib/exporter';
import {
  generateVoiceWithGeminiDirect,
  getStoredGeminiApiKey,
  parseScriptWithGeminiDirect,
  setStoredGeminiApiKey,
} from './lib/geminiClient';
import {
  normalizeParsedSlide,
  parseScriptLocally,
  type ParsedSlideInput,
} from './lib/localScriptParser';
import { customImageCache, renderSlideToContext } from './lib/renderer';
import type {
  ArmJoints,
  EffectId,
  PosePresetId,
  SkinConditionId,
  SlideOverlay,
  StageCharacter,
  StorySlide,
  StudioPreferences,
} from './types';

function loadInitialSlides(): StorySlide[] {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((s: StorySlide) => ({
          ...s,
          audioSource: s.audioSource === 'gemini' && s.audioBase64 ? 'gemini' : 'none',
        }));
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return createInitialSlides();
}

function loadInitialPrefs(): StudioPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (raw) {
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    }
  } catch {
    // Ignore
  }
  return DEFAULT_PREFS;
}

export default function App() {
  const [slides, setSlides] = useState<StorySlide[]>(loadInitialSlides);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [activeCharIdx, setActiveCharIdx] = useState(0);
  const [prefs, setPrefs] = useState<StudioPreferences>(loadInitialPrefs);
  const [geminiApiKey, setGeminiApiKey] = useState<string>(getStoredGeminiApiKey);
  const aiConfigured = geminiApiKey.trim().length > 0;

  const [cleanMode, setCleanMode] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [scriptOpen, setScriptOpen] = useState(false);
  const [rawScript, setRawScript] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseStatus, setParseStatus] = useState('');

  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);

  const [isPlayingSingle, setIsPlayingSingle] = useState(false);
  const [isPlayingEpisode, setIsPlayingEpisode] = useState(false);
  const [timeReadout, setTimeReadout] = useState('0.0s / 5.2s');

  const [exportState, setExportState] = useState<{
    open: boolean;
    withSound: boolean;
    percent: number;
    status: string;
    phase: 'rendering' | 'done' | 'error';
    blobUrl?: string;
    filename?: string;
    sizeBytes?: number;
    errorMessage?: string;
  }>({
    open: false,
    withSound: true,
    percent: 0,
    status: '',
    phase: 'rendering',
  });

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const slidesRef = useRef(slides);
  const currentIdxRef = useRef(currentIdx);
  const activeCharIdxRef = useRef(activeCharIdx);
  const cleanModeRef = useRef(cleanMode);
  const prefsRef = useRef(prefs);
  const aiConfiguredRef = useRef(aiConfigured);
  const playingSingleRef = useRef(isPlayingSingle);
  const playingEpisodeRef = useRef(isPlayingEpisode);
  const playSlideStartRef = useRef(0);
  const fxPreviewStartRef = useRef(-999);
  const exportCancelledRef = useRef(false);
  const voiceRateLimitedUntilRef = useRef(0);
  const dragRef = useRef<{ idx: number; offsetX: number }>({ idx: -1, offsetX: 0 });

  slidesRef.current = slides;
  currentIdxRef.current = currentIdx;
  activeCharIdxRef.current = activeCharIdx;
  cleanModeRef.current = cleanMode;
  prefsRef.current = prefs;
  aiConfiguredRef.current = aiConfigured;
  playingSingleRef.current = isPlayingSingle;
  playingEpisodeRef.current = isPlayingEpisode;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const handleChangeApiKey = useCallback((nextKey: string) => {
    setGeminiApiKey(nextKey);
    setStoredGeminiApiKey(nextKey);
    voiceRateLimitedUntilRef.current = 0;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore quota
    }
  }, [prefs]);

  useEffect(() => {
    try {
      const serializable = slides.map(({ audioBase64, audioMimeType, ...rest }) => ({
        ...rest,
        audioSource: audioBase64 ? rest.audioSource : 'none',
      }));
      localStorage.setItem(STORAGE_PROJECT_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore quota
    }
  }, [slides]);

  useEffect(() => {
    const s = slides[currentIdx];
    if (s && activeCharIdx >= s.characters.length) {
      setActiveCharIdx(Math.max(0, s.characters.length - 1));
    }
  }, [currentIdx, slides, activeCharIdx]);

  const stopPlayback = useCallback(() => {
    setIsPlayingEpisode(false);
    setIsPlayingSingle(false);
    playingEpisodeRef.current = false;
    playingSingleRef.current = false;
    stopAllAudio();
  }, []);

  /* --- Expressive Gemini Voice Generation + Per-Slide Cache --- */
  const ensureVoiceForSlide = useCallback(
    async (
      idx: number,
      opts: { force?: boolean; silent?: boolean } = {}
    ): Promise<StorySlide | null> => {
      const s = slidesRef.current[idx];
      if (!s || !s.dialogue.trim()) return s || null;

      const voice = prefsRef.current.voice;
      const cacheKey = computeVoiceCacheKey(s, voice);

      // Return cached audio clip instantly if nothing changed
      if (!opts.force && hasValidCachedVoice(s, voice)) {
        return s;
      }

      const key = geminiApiKey.trim();
      if (!key) {
        if (!opts.silent) {
          showToast('Paste your Gemini API key in Settings (gear icon) for AI voice.');
          setSettingsOpen(true);
        }
        return null;
      }

      if (Date.now() < voiceRateLimitedUntilRef.current) {
        if (!opts.silent) {
          showToast('Voice rate limit reached — using browser female voice fallback.');
        }
        return null;
      }

      try {
        const actingDirection = buildActingDirection(s);
        const result = await generateVoiceWithGeminiDirect({
          text: s.dialogue,
          actingDirection,
          voice,
          apiKey: key,
        });

        const decoded = await decodeBase64Audio(result.data, result.mimeType);
        storeCachedVoiceClip(s.id, cacheKey, result.data, result.mimeType, decoded);
        const syncedDur = Number(Math.max(1.8, decoded.duration + 0.35).toFixed(2));

        const updated: StorySlide = {
          ...s,
          audioSource: 'gemini',
          audioBase64: result.data,
          audioMimeType: result.mimeType,
          audioCacheKey: cacheKey,
          duration: syncedDur,
        };

        setSlides((prev) => prev.map((sl, i) => (i === idx ? updated : sl)));
        if (!opts.silent) showToast(`Expressive AI voice cached (${syncedDur}s)`);
        return updated;
      } catch (err) {
        const status = (err as { status?: number })?.status;
        const msg = err instanceof Error ? err.message : 'AI voice generation failed.';
        if (status === 429 || /429|rate limit|quota/i.test(msg)) {
          voiceRateLimitedUntilRef.current = Date.now() + 30_000;
          if (!opts.silent) {
            showToast('Gemini voice rate limit reached — using browser female voice fallback.');
          }
          return null;
        }
        console.warn('Direct Gemini voice fallback:', msg);
        if (!opts.silent) {
          showToast('Gemini audio unavailable — using female browser voice fallback.');
        }
        return null;
      }
    },
    [geminiApiKey, showToast]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCleanMode(false);
        setExportMenuOpen(false);
        setSettingsOpen(false);
        setScriptOpen(false);
      } else if (
        e.key === ' ' &&
        !settingsOpen &&
        !scriptOpen &&
        !exportState.open &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        if (playingSingleRef.current || playingEpisodeRef.current) {
          stopPlayback();
        } else {
          const s = slidesRef.current[currentIdxRef.current];
          if (s) {
            playSlideStartRef.current = performance.now() / 1000;
            setIsPlayingSingle(true);
            playingSingleRef.current = true;
            playSfx(s.effect, undefined, 0, prefsRef.current.soundMuted);
            playCachedSlideAudio(s, prefsRef.current.soundMuted);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, scriptOpen, exportState.open, stopPlayback]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const close = () => setExportMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [exportMenuOpen]);

  // 60fps Canvas Animation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTimeText = '';

    const tick = (nowMs: number) => {
      const now = nowMs / 1000;
      const slideList = slidesRef.current;
      const idx = currentIdxRef.current;
      const slide = slideList[idx] || slideList[0];

      if (slide && canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          let tInSlide = 0;
          if (playingEpisodeRef.current) {
            tInSlide = now - playSlideStartRef.current;
            if (tInSlide >= slide.duration) {
              if (idx + 1 < slideList.length) {
                const nextIdx = idx + 1;
                currentIdxRef.current = nextIdx;
                setCurrentIdx(nextIdx);
                playSlideStartRef.current = now;
                tInSlide = 0;
                const nextSlide = slideList[nextIdx];
                playSfx(nextSlide.effect, undefined, 0, prefsRef.current.soundMuted);
                playCachedSlideAudio(nextSlide, prefsRef.current.soundMuted);
              } else {
                playingEpisodeRef.current = false;
                setIsPlayingEpisode(false);
                stopAllAudio();
                tInSlide = slide.duration;
              }
            }
          } else if (playingSingleRef.current) {
            tInSlide = now - playSlideStartRef.current;
            if (tInSlide >= slide.duration) {
              playingSingleRef.current = false;
              setIsPlayingSingle(false);
              stopAllAudio();
              tInSlide = slide.duration;
            }
          } else if (now - fxPreviewStartRef.current < 1.8) {
            tInSlide = now - fxPreviewStartRef.current;
          }

          const nextText = `${tInSlide.toFixed(1)}s / ${slide.duration.toFixed(1)}s`;
          if (nextText !== lastTimeText) {
            lastTimeText = nextText;
            setTimeReadout(nextText);
          }

          renderSlideToContext(ctx, slide, tInSlide, {
            showSelection:
              !cleanModeRef.current &&
              !playingEpisodeRef.current &&
              !playingSingleRef.current,
            activeCharIdx: activeCharIdxRef.current,
            isSpeaking: playingEpisodeRef.current || playingSingleRef.current,
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const currentSlide = slides[currentIdx] || slides[0];
  const isCurrentVoiceCached = hasValidCachedVoice(currentSlide, prefs.voice);

  /* --- Slide & Character Updaters --- */
  const updateSlide = useCallback(
    <K extends keyof StorySlide>(field: K, value: StorySlide[K]) => {
      setSlides((prev) =>
        prev.map((s, i) => (i === currentIdx ? { ...s, [field]: value } : s))
      );
    },
    [currentIdx]
  );

  const updateOverlay = useCallback(
    <K extends keyof SlideOverlay>(field: K, value: SlideOverlay[K]) => {
      setSlides((prev) =>
        prev.map((s, i) =>
          i === currentIdx ? { ...s, overlay: { ...s.overlay, [field]: value } } : s
        )
      );
    },
    [currentIdx]
  );

  const updateActiveChar = useCallback(
    <K extends keyof StageCharacter>(field: K, value: StageCharacter[K]) => {
      setSlides((prev) =>
        prev.map((s, i) => {
          if (i !== currentIdx) return s;
          return {
            ...s,
            characters: s.characters.map((ch, ci) =>
              ci === activeCharIdx ? { ...ch, [field]: value } : ch
            ),
          };
        })
      );
    },
    [currentIdx, activeCharIdx]
  );

  const toggleSkinCondition = useCallback(
    (cond: SkinConditionId) => {
      setSlides((prev) =>
        prev.map((s, i) => {
          if (i !== currentIdx) return s;
          return {
            ...s,
            characters: s.characters.map((ch, ci) => {
              if (ci !== activeCharIdx) return ch;
              const exists = ch.skinConditions.includes(cond);
              return {
                ...ch,
                skinConditions: exists
                  ? ch.skinConditions.filter((c) => c !== cond)
                  : [...ch.skinConditions, cond],
              };
            }),
          };
        })
      );
    },
    [currentIdx, activeCharIdx]
  );

  const applyPosePreset = useCallback(
    (presetId: Exclude<PosePresetId, 'custom'>) => {
      const p = POSE_PRESETS[presetId];
      setSlides((prev) =>
        prev.map((s, i) => {
          if (i !== currentIdx) return s;
          return {
            ...s,
            characters: s.characters.map((ch, ci) =>
              ci === activeCharIdx
                ? {
                    ...ch,
                    posePreset: presetId,
                    arms: { ls: p.ls, le: p.le, rs: p.rs, re: p.re },
                  }
                : ch
            ),
          };
        })
      );
    },
    [currentIdx, activeCharIdx]
  );

  const updateArmJoint = useCallback(
    (joint: keyof ArmJoints, deg: number) => {
      setSlides((prev) =>
        prev.map((s, i) => {
          if (i !== currentIdx) return s;
          return {
            ...s,
            characters: s.characters.map((ch, ci) =>
              ci === activeCharIdx
                ? {
                    ...ch,
                    posePreset: 'custom' as PosePresetId,
                    arms: { ...ch.arms, [joint]: deg },
                  }
                : ch
            ),
          };
        })
      );
    },
    [currentIdx, activeCharIdx]
  );

  const addCharToSlide = () => {
    const s = slides[currentIdx];
    if (!s || s.characters.length >= 3) {
      showToast('Up to 3 characters can share the stage.');
      return;
    }
    const pool: Array<StageCharacter['charId']> = ['maya', 'liam', 'chloe', 'zoe', 'miller'];
    const nextId = pool.find((id) => !s.characters.some((c) => c.charId === id)) || 'maya';
    const nextIdx = s.characters.length;
    setSlides((prev) =>
      prev.map((sl, i) =>
        i === currentIdx
          ? {
              ...sl,
              characters: [
                ...sl.characters,
                makeChar({
                  charId: nextId,
                  outfit: 'default',
                  xNorm: nextIdx === 1 ? 0.72 : 0.5,
                  flip: true,
                }),
              ],
            }
          : sl
      )
    );
    setActiveCharIdx(nextIdx);
  };

  const removeActiveChar = () => {
    const s = slides[currentIdx];
    if (!s || s.characters.length <= 1) return;
    setSlides((prev) =>
      prev.map((sl, i) =>
        i === currentIdx
          ? {
              ...sl,
              characters: sl.characters.filter((_, ci) => ci !== activeCharIdx),
            }
          : sl
      )
    );
    setActiveCharIdx(Math.max(0, activeCharIdx - 1));
  };

  const handleUploadCustomPng = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result;
      if (typeof src !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const key = `custom_${Date.now()}`;
        customImageCache[key] = img;
        updateActiveChar('charId', 'custom');
        updateActiveChar('customImgKey', key);
        showToast('Custom PNG character loaded.');
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  /* --- Timeline Actions --- */
  const addSlide = () => {
    const prevDays = currentSlide?.days ?? 30;
    const nextSlide = makeSlide({
      days: Math.max(1, prevDays - 1),
      tag: `DAY ${Math.max(1, prevDays - 1)}`,
      captionStyle: prefs.defaultCaptionStyle,
      characters: [makeChar({ charId: 'lara', outfit: 'sweater', expression: 'happy' })],
    });
    const insertAt = currentIdx + 1;
    setSlides((prev) => {
      const copy = [...prev];
      copy.splice(insertAt, 0, nextSlide);
      return copy;
    });
    setCurrentIdx(insertAt);
    setActiveCharIdx(0);
  };

  const duplicateSlide = () => {
    const copy: StorySlide = JSON.parse(JSON.stringify(currentSlide));
    copy.id = makeId();
    copyCachedVoiceClip(currentSlide.id, copy.id);
    const insertAt = currentIdx + 1;
    setSlides((prev) => {
      const arr = [...prev];
      arr.splice(insertAt, 0, copy);
      return arr;
    });
    setCurrentIdx(insertAt);
  };

  const moveSlide = (dir: -1 | 1) => {
    const target = currentIdx + dir;
    if (target < 0 || target >= slides.length) return;
    setSlides((prev) => {
      const arr = [...prev];
      [arr[currentIdx], arr[target]] = [arr[target], arr[currentIdx]];
      return arr;
    });
    setCurrentIdx(target);
  };

  const deleteSlide = () => {
    if (slides.length <= 1) return;
    setSlides((prev) => prev.filter((_, i) => i !== currentIdx));
    setCurrentIdx(Math.max(0, currentIdx - 1));
    setActiveCharIdx(0);
  };

  /* --- Canvas Pointer Drag & Select --- */
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (CANVAS_W / rect.width),
      y: (e.clientY - rect.top) * (CANVAS_H / rect.height),
    };
  };

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPlayingEpisode || isPlayingSingle) return;
    const pt = getCanvasPoint(e);
    const chars = currentSlide.characters;
    let hit = -1;
    for (let i = chars.length - 1; i >= 0; i--) {
      const cx = chars[i].xNorm * CANVAS_W;
      const halfW = 165 * chars[i].scale;
      if (Math.abs(pt.x - cx) < halfW && pt.y > 440 && pt.y < 1680) {
        hit = i;
        break;
      }
    }
    if (hit >= 0) {
      setActiveCharIdx(hit);
      dragRef.current = { idx: hit, offsetX: pt.x - chars[hit].xNorm * CANVAS_W };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { idx, offsetX } = dragRef.current;
    if (idx < 0) return;
    const pt = getCanvasPoint(e);
    const nextX = Math.max(0.12, Math.min(0.88, (pt.x - offsetX) / CANVAS_W));
    setSlides((prev) =>
      prev.map((sl, si) => {
        if (si !== currentIdx) return sl;
        return {
          ...sl,
          characters: sl.characters.map((ch, ci) =>
            ci === idx ? { ...ch, xNorm: nextX } : ch
          ),
        };
      })
    );
  };

  const onCanvasPointerUp = () => {
    dragRef.current = { idx: -1, offsetX: 0 };
  };

  /* --- Playback (strictly Gemini AI audio — zero speechSynthesis) --- */
  const handlePreviewSlideVoice = async () => {
    if (prefs.soundMuted) {
      showToast('Unmute sound to preview AI voiceover.');
      return;
    }
    let slideToPlay: StorySlide | null = currentSlide;
    if (!hasValidCachedVoice(currentSlide, prefs.voice)) {
      setIsGeneratingVoice(true);
      slideToPlay = await ensureVoiceForSlide(currentIdx);
      setIsGeneratingVoice(false);
    }
    if (slideToPlay) {
      await playCachedSlideAudio(slideToPlay, false);
    }
  };

  const handlePlaySlide = async () => {
    if (isPlayingSingle) {
      stopPlayback();
      return;
    }
    stopPlayback();
    let activeSlide = currentSlide;
    if (!prefs.soundMuted && !hasValidCachedVoice(currentSlide, prefs.voice) && aiConfigured) {
      setIsGeneratingVoice(true);
      const generated = await ensureVoiceForSlide(currentIdx, { silent: true });
      setIsGeneratingVoice(false);
      if (generated) activeSlide = generated;
    }
    playSlideStartRef.current = performance.now() / 1000;
    setIsPlayingSingle(true);
    playingSingleRef.current = true;
    playSfx(activeSlide.effect, undefined, 0, prefs.soundMuted);
    await playCachedSlideAudio(activeSlide, prefs.soundMuted);
  };

  const handleToggleEpisode = async () => {
    if (isPlayingEpisode) {
      stopPlayback();
      return;
    }
    stopPlayback();

    // Pre-cache any missing AI voice clips before playing the full episode smoothly
    if (!prefs.soundMuted && aiConfigured && Date.now() >= voiceRateLimitedUntilRef.current) {
      const missing = slides.some((s) => !hasValidCachedVoice(s, prefs.voice) && s.dialogue.trim());
      if (missing) {
        setIsBatchGenerating(true);
        showToast('Preparing expressive AI voices for episode...');
        for (let i = 0; i < slides.length; i++) {
          if (Date.now() < voiceRateLimitedUntilRef.current) break;
          if (!hasValidCachedVoice(slidesRef.current[i], prefsRef.current.voice)) {
            await ensureVoiceForSlide(i, { silent: true });
          }
        }
        setIsBatchGenerating(false);
      }
    }

    setCurrentIdx(0);
    currentIdxRef.current = 0;
    playSlideStartRef.current = performance.now() / 1000;
    setIsPlayingEpisode(true);
    playingEpisodeRef.current = true;
    const first = slidesRef.current[0];
    if (first) {
      playSfx(first.effect, undefined, 0, prefs.soundMuted);
      await playCachedSlideAudio(first, prefs.soundMuted);
    }
  };

  const handleTestEffect = (fx: EffectId) => {
    fxPreviewStartRef.current = performance.now() / 1000;
    if (fx !== 'none') playSfx(fx, undefined, 0, prefs.soundMuted);
  };

  const handleGenerateCurrentVoice = async (force = false) => {
    setIsGeneratingVoice(true);
    await ensureVoiceForSlide(currentIdx, { force });
    setIsGeneratingVoice(false);
  };

  const handleGenerateAllVoices = async () => {
    if (!geminiApiKey.trim()) {
      showToast('Paste your Gemini API key in Settings to generate AI voices.');
      setSettingsOpen(true);
      return;
    }
    const missingCount = slides.filter(
      (s) => !hasValidCachedVoice(s, prefs.voice) && s.dialogue.trim()
    ).length;
    if (missingCount === 0) {
      showToast('All slide voices are already cached.');
      return;
    }
    setIsBatchGenerating(true);
    let generatedCount = 0;
    let failedCount = 0;
    for (let i = 0; i < slides.length; i++) {
      if (Date.now() < voiceRateLimitedUntilRef.current) break;
      const sl = slidesRef.current[i];
      if (sl && !hasValidCachedVoice(sl, prefsRef.current.voice) && sl.dialogue.trim()) {
        const res = await ensureVoiceForSlide(i, { silent: true });
        if (res) generatedCount++;
        else failedCount++;
      }
    }
    setIsBatchGenerating(false);
    if (Date.now() >= voiceRateLimitedUntilRef.current) {
      showToast(
        generatedCount > 0
          ? `Generated & cached ${generatedCount} new AI voice ${generatedCount === 1 ? 'clip' : 'clips'}.`
          : failedCount > 0
            ? 'Gemini voice unavailable — female browser voice fallback ready.'
            : 'All slide voices are already cached.'
      );
    }
  };

  /* --- AI Auto-Edit from Script --- */
  const handleBuildSlidesFromScript = async () => {
    const trimmed = rawScript.trim();
    if (!trimmed) return;
    setIsParsing(true);
    setParseStatus(
      prefs.parserMode === 'ai' && aiConfigured
        ? 'Parsing script into slides with AI...'
        : 'Parsing script locally...'
    );

    try {
      let nextSlides: StorySlide[] = [];
      const key = geminiApiKey.trim();
      if (prefs.parserMode === 'ai' && key) {
        try {
          const parsed = await parseScriptWithGeminiDirect(trimmed, key);
          nextSlides = parsed.map((item: ParsedSlideInput, i: number) => ({
            ...normalizeParsedSlide(item, i),
            captionStyle: prefs.defaultCaptionStyle,
          }));
        } catch (err) {
          console.warn('Falling back to local parser:', err);
          setParseStatus('Using local parser fallback...');
          nextSlides = parseScriptLocally(trimmed).map((s) => ({
            ...s,
            captionStyle: prefs.defaultCaptionStyle,
          }));
        }
      } else {
        if (prefs.parserMode === 'ai' && !key) {
          showToast('No Gemini API key set — parsed locally. Add one in Settings anytime.');
        }
        nextSlides = parseScriptLocally(trimmed).map((s) => ({
          ...s,
          captionStyle: prefs.defaultCaptionStyle,
        }));
      }

      if (nextSlides.length > 0) {
        stopPlayback();
        clearAllVoiceCache();
        setSlides(nextSlides);
        setCurrentIdx(0);
        setActiveCharIdx(0);
        setScriptOpen(false);
        showToast(`Built ${nextSlides.length} timeline slides.`);
      } else {
        showToast('Could not detect any slides from that script.');
      }
    } finally {
      setIsParsing(false);
      setParseStatus('');
    }
  };

  /* --- Play Fullscreen for Screen Recording --- */
  const handlePlayFullscreenForRecording = useCallback(async () => {
    setExportMenuOpen(false);
    setExportState((prev) => ({ ...prev, open: false }));
    stopPlayback();

    // Request browser fullscreen gently if allowed (never block if sandbox denies it)
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // Fallback CSS fullscreen mode still hides all studio UI
    }

    setCleanMode(true);
    cleanModeRef.current = true;
    setCurrentIdx(0);
    currentIdxRef.current = 0;

    if (!prefsRef.current.soundMuted && aiConfiguredRef.current && Date.now() >= voiceRateLimitedUntilRef.current) {
      const missing = slidesRef.current.some(
        (s) => !hasValidCachedVoice(s, prefsRef.current.voice) && s.dialogue.trim()
      );
      if (missing) {
        setIsBatchGenerating(true);
        for (let i = 0; i < slidesRef.current.length; i++) {
          if (Date.now() < voiceRateLimitedUntilRef.current) break;
          if (!hasValidCachedVoice(slidesRef.current[i], prefsRef.current.voice)) {
            await ensureVoiceForSlide(i, { silent: true });
          }
        }
        setIsBatchGenerating(false);
      }
    }

    playSlideStartRef.current = performance.now() / 1000;
    setIsPlayingEpisode(true);
    playingEpisodeRef.current = true;
    const first = slidesRef.current[0];
    if (first) {
      playSfx(first.effect, undefined, 0, prefsRef.current.soundMuted);
      await playCachedSlideAudio(first, prefsRef.current.soundMuted);
    }
  }, [stopPlayback, ensureVoiceForSlide]);

  const handleExitCleanMode = useCallback(() => {
    stopPlayback();
    setCleanMode(false);
    cleanModeRef.current = false;
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // Ignore
    }
  }, [stopPlayback]);

  /* --- Dual MP4 Export (WebCodecs + MediaRecorder fallback + direct blob download) --- */
  const closeExportModal = useCallback(() => {
    setExportState((prev) => {
      if (prev.blobUrl) {
        window.setTimeout(() => {
          try {
            URL.revokeObjectURL(prev.blobUrl!);
          } catch {
            // Ignore
          }
        }, 1000);
      }
      return {
        open: false,
        withSound: prev.withSound,
        percent: 0,
        status: '',
        phase: 'rendering',
      };
    });
  }, []);

  const startExport = async (withSound: boolean) => {
    setExportMenuOpen(false);
    stopPlayback();
    exportCancelledRef.current = false;

    // Revoke any previous export blob URL
    if (exportState.blobUrl) {
      try {
        URL.revokeObjectURL(exportState.blobUrl);
      } catch {
        // Ignore
      }
    }

    setExportState({
      open: true,
      withSound,
      percent: 1,
      status: 'Rendering Video... 1%',
      phase: 'rendering',
    });

    try {
      const result = await exportEpisodeToMp4({
        slides,
        withSound,
        includeVoice: withSound && !prefs.soundMuted,
        shouldCancel: () => exportCancelledRef.current,
        onProgress: ({ percent, status }) => {
          setExportState((prev) => ({
            ...prev,
            phase: 'rendering',
            percent,
            status,
          }));
        },
      });

      if (result.cancelled) {
        setExportState((prev) => ({ ...prev, open: false }));
        showToast('Export cancelled.');
        return;
      }

      setExportState({
        open: true,
        withSound,
        percent: 100,
        status: result.note || 'Video ready to download.',
        phase: 'done',
        blobUrl: result.blobUrl,
        filename: result.filename,
        sizeBytes: result.sizeBytes,
      });
      showToast(
        result.format === 'mp4'
          ? 'MP4 ready — download started.'
          : `Video (.${result.format}) ready — download started.`
      );
    } catch (err) {
      console.error('Export failed:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Could not encode video in this browser. Try Play Fullscreen for Screen Recording.';
      setExportState({
        open: true,
        withSound,
        percent: 0,
        status: '',
        phase: 'error',
        errorMessage: message,
      });
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !prefs.soundMuted;
    setPrefs((p) => ({ ...p, soundMuted: nextMuted }));
    if (nextMuted) stopAllAudio();
    showToast(nextMuted ? 'Voiceover muted for silent exports.' : 'Sound enabled.');
  };

  const handleResetEpisode = () => {
    stopPlayback();
    clearAllVoiceCache();
    const fresh = createInitialSlides();
    setSlides(fresh);
    setCurrentIdx(0);
    setActiveCharIdx(0);
    showToast('Sample 5-slide episode restored.');
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#FAF7F2] text-[#2D2A26] overflow-hidden select-none">
      {/* Exit Clean Record / Fullscreen Mode */}
      {cleanMode && (
        <button
          onClick={handleExitCleanMode}
          className="fixed top-4 right-4 z-50 inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-white/95 backdrop-blur border border-[#E6DFD5] hover:border-[#D97D6E] text-xs font-semibold text-[#2D2A26] shadow-md transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          Exit Fullscreen (Esc)
        </button>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-32 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-[#2D2A26] text-xs font-medium text-[#FAF7F2] shadow-xl pointer-events-none">
          {toast}
        </div>
      )}

      {/* Warm Cozy Top Bar (compact to give ~75% height to the stage) */}
      {!cleanMode && (
        <header className="h-[52px] shrink-0 bg-white border-b border-[#E6DFD5] px-4 flex items-center justify-between gap-3 z-20">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-7 h-7 rounded-xl bg-[#D97D6E] flex items-center justify-center shrink-0">
              <Film className="w-3.5 h-3.5 text-white" />
            </div>
            <h1 className="text-[15px] font-bold tracking-tight text-[#2D2A26] whitespace-nowrap font-display">
              Storytime Shorts Studio
            </h1>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            <button
              onClick={() => setScriptOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#D97D6E] text-[#2D2A26] transition-colors whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#D97D6E]" />
              Auto-Edit Script
            </button>

            <button
              onClick={handleGenerateAllVoices}
              disabled={isBatchGenerating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#7FA38D] hover:bg-[#70937e] disabled:opacity-55 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Mic className="w-3.5 h-3.5" />
              {isBatchGenerating ? 'Generating Voices...' : 'Generate All Voices'}
            </button>

            <button
              onClick={handleToggleMute}
              title={prefs.soundMuted ? 'Unmute voiceover' : 'Mute voiceover'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                prefs.soundMuted
                  ? 'bg-[#FDF4F2] border-[#D97D6E] text-[#B85748]'
                  : 'bg-[#FAF7F2] border-[#E6DFD5] hover:border-[#7FA38D] text-[#2D2A26]'
              }`}
            >
              {prefs.soundMuted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#7FA38D]" />
              )}
              {prefs.soundMuted ? 'Muted' : 'Sound On'}
            </button>

            <button
              onClick={handlePlayFullscreenForRecording}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#D97D6E] text-[#2D2A26] transition-colors whitespace-nowrap shrink-0"
            >
              <MonitorPlay className="w-3.5 h-3.5 text-[#7FA38D]" />
              Play Fullscreen
            </button>

            <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => setExportMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#D97D6E] hover:bg-[#cb6f60] text-white transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export MP4
              </button>

              {exportMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] w-72 bg-white border border-[#E6DFD5] rounded-2xl p-2 shadow-xl z-40 space-y-1.5">
                  <button
                    onClick={() => startExport(true)}
                    className="w-full text-left px-3 py-2.5 rounded-xl bg-[#D97D6E] hover:bg-[#cb6f60] text-white transition-colors"
                  >
                    <div className="text-xs font-semibold">With Sound · MP4 for Posting</div>
                    <div className="text-[11px] text-white/85 mt-0.5">
                      H.264 + AAC (AI voiceover &amp; SFX)
                    </div>
                  </button>
                  <button
                    onClick={() => startExport(false)}
                    className="w-full text-left px-3 py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F2ECE3] text-[#2D2A26] border border-[#E6DFD5] transition-colors"
                  >
                    <div className="text-xs font-semibold">Video Only · Best for Editors</div>
                    <div className="text-[11px] text-[#6E665C] mt-0.5">
                      Silent 30fps MP4 ready for CapCut
                    </div>
                  </button>
                  <div className="pt-1 border-t border-[#F1EBE2]">
                    <button
                      onClick={handlePlayFullscreenForRecording}
                      className="w-full text-left px-3 py-2 rounded-xl bg-[#F2F7F4] hover:bg-[#E5F0E9] text-[#2D2A26] border border-[#D4E2D9] transition-colors"
                    >
                      <div className="text-xs font-semibold flex items-center gap-1.5">
                        <MonitorPlay className="w-3.5 h-3.5 text-[#7FA38D]" />
                        Play Fullscreen for Screen Recording
                      </div>
                      <div className="text-[11px] text-[#5B6860] mt-0.5">
                        Hides all panels &amp; plays the full episode
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setSettingsOpen(true)}
              title="Studio settings"
              aria-label="Studio settings"
              className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#D97D6E] text-[#2D2A26] transition-colors shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {/* Main 3-Column Studio Workspace (narrowed side panels to maximize center 9:16 stage) */}
      <main
        className={`flex-1 min-h-0 grid ${
          cleanMode ? 'grid-cols-1' : 'grid-cols-[276px_1fr_284px]'
        }`}
      >
        {!cleanMode && (
          <LeftPanel
            slide={currentSlide}
            isVoiceCached={isCurrentVoiceCached}
            isGeneratingVoice={isGeneratingVoice}
            onUpdateSlide={updateSlide}
            onUpdateOverlay={updateOverlay}
            onGenerateVoice={handleGenerateCurrentVoice}
            onPreviewAudio={handlePreviewSlideVoice}
            onTestEffect={handleTestEffect}
          />
        )}

        {/* Enlarged Center 9:16 Stage (~75% of viewport height) */}
        <section
          className={`relative flex flex-col items-center justify-center ${
            cleanMode ? 'p-2 bg-[#2D2A26]' : 'p-2 gap-2 bg-[#F2ECE3]'
          } min-h-0 overflow-hidden`}
        >
          <div
            className={`${
              cleanMode ? 'h-[96vh]' : 'h-[calc(100%-46px)]'
            } max-w-full aspect-[9/16] rounded-2xl overflow-hidden shadow-[0_18px_48px_rgba(45,42,38,0.18)] border-2 border-white bg-[#FAF7F2]`}
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={onCanvasPointerDown}
              onPointerMove={onCanvasPointerMove}
              onPointerUp={onCanvasPointerUp}
              onPointerCancel={onCanvasPointerUp}
              className="w-full h-full block cursor-grab active:cursor-grabbing"
            />
          </div>

          {!cleanMode && (
            <div className="h-[38px] shrink-0 flex items-center gap-1.5 px-2.5 rounded-2xl bg-white border border-[#E6DFD5] shadow-sm">
              <button
                onClick={handlePlaySlide}
                disabled={isGeneratingVoice}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#2D2A26] hover:bg-[#FAF7F2] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {isPlayingSingle ? (
                  <Square className="w-3 h-3 fill-current" />
                ) : (
                  <Play className="w-3 h-3 fill-current text-[#7FA38D]" />
                )}
                {isPlayingSingle ? 'Stop' : 'Play Slide'}
              </button>

              <button
                onClick={handleToggleEpisode}
                disabled={isBatchGenerating}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-55 ${
                  isPlayingEpisode
                    ? 'bg-[#2D2A26] text-white'
                    : 'bg-[#D97D6E] hover:bg-[#cb6f60] text-white'
                }`}
              >
                {isPlayingEpisode ? (
                  <Square className="w-3 h-3 fill-current" />
                ) : (
                  <Play className="w-3 h-3 fill-current" />
                )}
                {isPlayingEpisode ? 'Stop Episode' : 'Play Full Episode'}
              </button>

              <span className="text-[11px] font-mono tabular-nums text-[#6E665C] px-2">
                {timeReadout}
              </span>

              <span className="text-[11px] text-[#8C8378] border-l border-[#E6DFD5] pl-2.5 whitespace-nowrap">
                Drag cast to reposition
              </span>
            </div>
          )}
        </section>

        {!cleanMode && (
          <RightPanel
            characters={currentSlide.characters}
            activeCharIdx={activeCharIdx}
            onSelectChar={setActiveCharIdx}
            onAddChar={addCharToSlide}
            onRemoveChar={removeActiveChar}
            onUpdateChar={updateActiveChar}
            onToggleSkin={toggleSkinCondition}
            onApplyPreset={applyPosePreset}
            onUpdateArm={updateArmJoint}
            onUploadCustomPng={handleUploadCustomPng}
          />
        )}
      </main>

      {/* Bottom Horizontal Timeline */}
      {!cleanMode && (
        <Timeline
          slides={slides}
          currentIdx={currentIdx}
          onSelect={(idx) => {
            stopPlayback();
            setCurrentIdx(idx);
            setActiveCharIdx(0);
          }}
          onAdd={addSlide}
          onDuplicate={duplicateSlide}
          onMove={moveSlide}
          onDelete={deleteSlide}
        />
      )}

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        apiKey={geminiApiKey}
        onChangeApiKey={handleChangeApiKey}
        prefs={prefs}
        onChangePrefs={setPrefs}
        onResetEpisode={handleResetEpisode}
        onClose={() => setSettingsOpen(false)}
      />

      <ScriptModal
        open={scriptOpen}
        rawScript={rawScript}
        isParsing={isParsing}
        parseStatus={parseStatus}
        onChangeScript={setRawScript}
        onBuildSlides={handleBuildSlidesFromScript}
        onClose={() => setScriptOpen(false)}
      />

      <ExportModal
        open={exportState.open}
        withSound={exportState.withSound}
        percent={exportState.percent}
        status={exportState.status}
        phase={exportState.phase}
        blobUrl={exportState.blobUrl}
        filename={exportState.filename}
        sizeBytes={exportState.sizeBytes}
        errorMessage={exportState.errorMessage}
        onCancel={() => {
          exportCancelledRef.current = true;
        }}
        onClose={closeExportModal}
        onPlayFullscreen={handlePlayFullscreenForRecording}
      />
    </div>
  );
}
