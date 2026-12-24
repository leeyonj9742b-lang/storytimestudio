import React, { useState } from 'react';
import { Download, Eye, EyeOff, FileText, KeyRound, RotateCcw, X } from 'lucide-react';
import { SAMPLE_SCRIPT } from '../constants';
import type { CaptionStyleId, StudioPreferences, VoiceChoice } from '../types';

const inputCls =
  'w-full bg-[#FAF7F2] border border-[#E6DFD5] rounded-xl px-3 py-2 text-xs text-[#2D2A26] focus:outline-none focus:border-[#D97D6E] transition-colors';

/* ============================================================================
   SETTINGS MODAL (Browser-Stored Gemini API Key & Studio Preferences)
============================================================================ */
interface SettingsModalProps {
  open: boolean;
  apiKey: string;
  onChangeApiKey: (nextKey: string) => void;
  prefs: StudioPreferences;
  onChangePrefs: (next: StudioPreferences) => void;
  onResetEpisode: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  apiKey,
  onChangeApiKey,
  prefs,
  onChangePrefs,
  onResetEpisode,
  onClose,
}) => {
  const [showKey, setShowKey] = useState(false);

  if (!open) return null;

  const hasKey = apiKey.trim().length > 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#2D2A26]/35 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#2D2A26]">Studio Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-xl text-[#8C8378] hover:text-[#2D2A26] hover:bg-[#FAF7F2]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 pb-4 border-b border-[#EFE9E0]">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-[#2D2A26]">
            <KeyRound className="w-3.5 h-3.5 text-[#D97D6E]" />
            Gemini API Key (Saved Locally)
          </label>
          <div className="relative flex items-center">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => onChangeApiKey(e.target.value)}
              placeholder="Paste your AIza... Gemini API key"
              autoComplete="off"
              spellCheck={false}
              className={`${inputCls} pr-10 font-mono`}
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              className="absolute right-2.5 text-[#8C8378] hover:text-[#2D2A26]"
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-[11px] text-[#6E665C] leading-relaxed">
            {hasKey
              ? 'Key saved in your browser. Auto-Edit Script and AI Voiceover call Gemini directly with no backend server required.'
              : 'Stored only in this browser (localStorage). Without a key, local script parsing and female browser voiceover fallback still work.'}
          </p>
        </div>

        <div className="space-y-4">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-[#4E4740]">
            AI Female Voice Preset
            <select
              value={prefs.voice}
              onChange={(e) =>
                onChangePrefs({ ...prefs, voice: e.target.value as VoiceChoice })
              }
              className={inputCls}
            >
              <option value="Zephyr">Zephyr — Bright, Youthful &amp; Expressive</option>
              <option value="Kore">Kore — Warm, Clear &amp; Storyteller</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-medium text-[#4E4740]">
            Script Auto-Edit Engine
            <select
              value={prefs.parserMode}
              onChange={(e) =>
                onChangePrefs({
                  ...prefs,
                  parserMode: e.target.value as 'ai' | 'local',
                })
              }
              className={inputCls}
            >
              <option value="ai">Gemini AI (with local fallback)</option>
              <option value="local">Local Regex Parser (instant)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-medium text-[#4E4740]">
            Default Caption Style
            <select
              value={prefs.defaultCaptionStyle}
              onChange={(e) =>
                onChangePrefs({
                  ...prefs,
                  defaultCaptionStyle: e.target.value as CaptionStyleId,
                })
              }
              className={inputCls}
            >
              <option value="viral">Warm Terracotta Highlight</option>
              <option value="yellow">Soft Honey Gold</option>
              <option value="clean">Charcoal Scrim Bar</option>
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-[#EFE9E0]">
          <button
            onClick={() => {
              onResetEpisode();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[#C84B55] hover:bg-[#FDF0F1] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset sample episode
          </button>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#D97D6E] hover:bg-[#cb6f60] text-white transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   SCRIPT AUTO-EDIT MODAL
============================================================================ */
interface ScriptModalProps {
  open: boolean;
  rawScript: string;
  isParsing: boolean;
  parseStatus: string;
  onChangeScript: (val: string) => void;
  onBuildSlides: () => void;
  onClose: () => void;
}

export const ScriptModal: React.FC<ScriptModalProps> = ({
  open,
  rawScript,
  isParsing,
  parseStatus,
  onChangeScript,
  onBuildSlides,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#2D2A26]/35 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#2D2A26]">Auto-Edit from Script</h2>
          <button
            onClick={onClose}
            aria-label="Close script modal"
            className="p-1.5 rounded-xl text-[#8C8378] hover:text-[#2D2A26] hover:bg-[#FAF7F2]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#6E665C] leading-relaxed">
          Paste your story script below. Timeline slides are generated automatically with Days,
          Glow-Up, Confidence, backgrounds, outfits, characters, expressions, skin conditions,
          props, effects, tags, and exact spoken dialogue.
        </p>

        <div className="flex items-center justify-between">
          <button
            onClick={() => onChangeScript(SAMPLE_SCRIPT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#7FA38D] text-[#2D2A26] transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-[#7FA38D]" />
            Load sample 30-day glow-up script
          </button>
          {parseStatus && (
            <span className="text-[11px] font-medium text-[#D97D6E]">{parseStatus}</span>
          )}
        </div>

        <textarea
          value={rawScript}
          onChange={(e) => onChangeScript(e.target.value)}
          placeholder="Paste script scenes separated by blank lines..."
          rows={11}
          className={`${inputCls} font-mono leading-relaxed resize-y`}
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[#6E665C] hover:text-[#2D2A26] hover:bg-[#FAF7F2] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onBuildSlides}
            disabled={isParsing || !rawScript.trim()}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#D97D6E] hover:bg-[#cb6f60] disabled:opacity-45 text-white transition-colors"
          >
            {isParsing ? 'Building slides...' : 'Build timeline slides'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   EXPORT PROGRESS & DOWNLOAD MODAL
============================================================================ */
interface ExportModalProps {
  open: boolean;
  withSound: boolean;
  percent: number;
  status: string;
  phase: 'rendering' | 'done' | 'error';
  blobUrl?: string;
  filename?: string;
  sizeBytes?: number;
  errorMessage?: string;
  onCancel: () => void;
  onClose: () => void;
  onPlayFullscreen: () => void;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  withSound,
  percent,
  status,
  phase,
  blobUrl,
  filename,
  sizeBytes,
  errorMessage,
  onCancel,
  onClose,
  onPlayFullscreen,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#2D2A26]/45 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#2D2A26]">
            {phase === 'done'
              ? 'Video Ready to Download'
              : phase === 'error'
                ? 'Export Needs Fallback'
                : withSound
                  ? 'Rendering Video (With Sound)'
                  : 'Rendering Video (Video Only)'}
          </h2>
          {phase !== 'error' && (
            <span className="text-xs font-mono tabular-nums text-[#D97D6E] font-bold">
              {phase === 'done' ? '100%' : `${percent}%`}
            </span>
          )}
        </div>

        <p className="text-xs text-[#6E665C] leading-relaxed">
          {phase === 'error'
            ? errorMessage || 'Browser video encoding was unavailable.'
            : phase === 'done'
              ? `Your 720×1280 vertical video (${formatBytes(sizeBytes) || 'ready'}) is prepared. If your browser paused the automatic download, click the button below.`
              : status || `Rendering Video... ${percent}%`}
        </p>

        {phase !== 'error' && (
          <div className="w-full h-3 bg-[#EFE9E0] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#7FA38D] transition-all duration-150"
              style={{ width: `${phase === 'done' ? 100 : percent}%` }}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {phase === 'rendering' && (
            <>
              <button
                onClick={onPlayFullscreen}
                className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#7FA38D] text-[#2D2A26] transition-colors"
              >
                Play Fullscreen Instead
              </button>
              <button
                onClick={onCancel}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#C84B55] text-[#2D2A26] transition-colors"
              >
                Cancel
              </button>
            </>
          )}

          {phase === 'done' && (
            <div className="w-full space-y-3">
              {blobUrl && (
                <div className="w-full flex justify-center bg-[#FAF7F2] border border-[#E6DFD5] rounded-xl p-2">
                  <video
                    src={blobUrl}
                    controls
                    playsInline
                    className="h-48 aspect-[9/16] rounded-lg bg-[#2D2A26] object-contain"
                  />
                </div>
              )}
              {blobUrl && filename && (
                <a
                  href={blobUrl}
                  download={filename}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm font-bold bg-[#4F8A66] hover:bg-[#427656] text-white shadow-sm transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Save Video File Now{sizeBytes ? ` (${formatBytes(sizeBytes)})` : ''}
                </a>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={onPlayFullscreen}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#7FA38D] text-[#2D2A26] transition-colors"
                >
                  Play Fullscreen
                </button>
                <button
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#6E665C] hover:text-[#2D2A26] hover:bg-[#FAF7F2] transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {phase === 'error' && (
            <>
              <button
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#6E665C] hover:text-[#2D2A26] hover:bg-[#FAF7F2] transition-colors"
              >
                Close
              </button>
              <button
                onClick={onPlayFullscreen}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#7FA38D] hover:bg-[#70937e] text-white transition-colors"
              >
                Play Fullscreen for Screen Recording
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

