import React, { useState } from 'react';
import { ChevronDown, Mic, Play, Sparkles } from 'lucide-react';
import { BACKGROUNDS, CHARACTERS, EFFECTS_LIST, EMOTIONS, PROPS_LIST } from '../constants';
import type {
  CaptionStyleId,
  CharacterId,
  EffectId,
  EmotionId,
  PropId,
  SlideOverlay,
  StorySlide,
  TableMode,
} from '../types';

interface LeftPanelProps {
  slide: StorySlide;
  isVoiceCached: boolean;
  isGeneratingVoice: boolean;
  onUpdateSlide: <K extends keyof StorySlide>(field: K, value: StorySlide[K]) => void;
  onUpdateOverlay: <K extends keyof SlideOverlay>(field: K, value: SlideOverlay[K]) => void;
  onGenerateVoice: (force?: boolean) => void;
  onPreviewAudio: () => void;
  onTestEffect: (fx: EffectId) => void;
}

const CHAR_OPTIONS = (Object.keys(CHARACTERS) as CharacterId[]).filter(
  (k) => k !== 'custom'
) as Exclude<CharacterId, 'custom'>[];

const inputCls =
  'w-full bg-[#FAF7F2] border border-[#E6DFD5] rounded-xl px-3 py-2 text-xs text-[#2D2A26] placeholder:text-[#9A9186] focus:outline-none focus:border-[#D97D6E] transition-colors';

interface CollapsibleCardProps {
  title: string;
  subtitle?: string;
  open: boolean;
  onToggle: () => void;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}

const CollapsibleCard: React.FC<CollapsibleCardProps> = ({
  title,
  subtitle,
  open,
  onToggle,
  rightSlot,
  children,
}) => (
  <div className="bg-white border border-[#E6DFD5] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(45,42,38,0.03)]">
    <div className="flex items-center justify-between px-3 py-2.5 gap-2">
      <button
        type="button"
        onClick={onToggle}
        className="flex-1 flex items-center gap-1.5 text-left min-w-0"
      >
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#8C8378] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-0' : '-rotate-90'
          }`}
        />
        <span className="text-[12.5px] font-semibold text-[#2D2A26] truncate">{title}</span>
        {subtitle && (
          <span className="text-[10.5px] text-[#8C8378] truncate">{subtitle}</span>
        )}
      </button>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
    {open && <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-[#F1EBE2]">{children}</div>}
  </div>
);

export const LeftPanel: React.FC<LeftPanelProps> = ({
  slide,
  isVoiceCached,
  isGeneratingVoice,
  onUpdateSlide,
  onUpdateOverlay,
  onGenerateVoice,
  onPreviewAudio,
  onTestEffect,
}) => {
  const [tab, setTab] = useState<'scene' | 'overlays'>('scene');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    voice: true,
    bg: true,
    hud: false,
    fx: true,
    captions: true,
    bubble: false,
    comment: false,
    compare: false,
    poll: false,
  });

  const toggle = (key: string) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <aside className="flex flex-col h-full min-h-0 bg-[#FAF7F2] border-r border-[#E6DFD5] p-2.5 gap-2.5">
      {/* Segmented Cozy Tabs */}
      <div className="flex p-1 bg-[#EFE9E0] rounded-2xl shrink-0">
        <button
          onClick={() => setTab('scene')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            tab === 'scene'
              ? 'bg-white text-[#2D2A26] shadow-sm'
              : 'text-[#6E665C] hover:text-[#2D2A26]'
          }`}
        >
          Scene &amp; HUD
        </button>
        <button
          onClick={() => setTab('overlays')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            tab === 'overlays'
              ? 'bg-white text-[#2D2A26] shadow-sm'
              : 'text-[#6E665C] hover:text-[#2D2A26]'
          }`}
        >
          Overlays &amp; FX
        </button>
      </div>

      {tab === 'scene' ? (
        <div className="flex-1 overflow-y-auto studio-scroll space-y-3 pr-0.5">
          <CollapsibleCard
            title="Dialogue & AI Voice"
            subtitle={isVoiceCached ? 'Cached' : 'Needs voice'}
            open={openSections.voice}
            onToggle={() => toggle('voice')}
          >
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
                Speaker
                <input
                  type="text"
                  value={slide.speaker}
                  onChange={(e) => onUpdateSlide('speaker', e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
                Acting Tone
                <select
                  value={slide.emotion}
                  onChange={(e) => onUpdateSlide('emotion', e.target.value as EmotionId)}
                  className={inputCls}
                >
                  {EMOTIONS.map((em) => (
                    <option key={em.id} value={em.id}>
                      {em.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
              Spoken dialogue
              <textarea
                rows={3}
                value={slide.dialogue}
                onChange={(e) => onUpdateSlide('dialogue', e.target.value)}
                className={`${inputCls} leading-relaxed resize-y`}
              />
            </label>

            <div className="flex items-end gap-2">
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C] w-20 shrink-0">
                Sec
                <input
                  type="number"
                  step={0.1}
                  min={1}
                  max={30}
                  value={slide.duration}
                  onChange={(e) =>
                    onUpdateSlide('duration', Math.max(1, parseFloat(e.target.value) || 3))
                  }
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </label>
              <button
                onClick={() => onGenerateVoice(isVoiceCached)}
                disabled={isGeneratingVoice}
                className="flex-1 h-[34px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D97D6E] hover:bg-[#cb6f60] disabled:opacity-55 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Mic className="w-3.5 h-3.5" />
                {isGeneratingVoice
                  ? 'Creating...'
                  : isVoiceCached
                    ? 'Regenerate'
                    : 'Generate AI Voice'}
              </button>
              <button
                onClick={onPreviewAudio}
                disabled={isGeneratingVoice}
                title="Play AI voiceover"
                aria-label="Play AI voiceover"
                className="h-[34px] w-[36px] inline-flex items-center justify-center rounded-xl bg-[#7FA38D] hover:bg-[#70937e] disabled:opacity-55 text-white transition-colors shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
              </button>
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Background & Table"
            open={openSections.bg}
            onToggle={() => toggle('bg')}
          >
            <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C] pt-2">
              Setting
              <select
                value={slide.background}
                onChange={(e) =>
                  onUpdateSlide('background', e.target.value as StorySlide['background'])
                }
                className={inputCls}
              >
                {BACKGROUNDS.map((bg) => (
                  <option key={bg.id} value={bg.id}>
                    {bg.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
                Foreground table
                <select
                  value={slide.tableMode}
                  onChange={(e) => onUpdateSlide('tableMode', e.target.value as TableMode)}
                  className={inputCls}
                >
                  <option value="auto">Auto default</option>
                  <option value="on">Always show</option>
                  <option value="off">Hidden</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
                Table prop
                <select
                  value={slide.tableProp}
                  onChange={(e) => onUpdateSlide('tableProp', e.target.value as PropId)}
                  className={inputCls}
                >
                  {PROPS_LIST.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Top Story HUD"
            open={openSections.hud}
            onToggle={() => toggle('hud')}
            rightSlot={
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#6E665C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={slide.hudVisible}
                  onChange={(e) => onUpdateSlide('hudVisible', e.target.checked)}
                  className="accent-[#7FA38D]"
                />
                Show
              </label>
            }
          >
            <div className="grid grid-cols-[78px_1fr] gap-2.5 pt-2">
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
                Days left
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={slide.days}
                  onChange={(e) =>
                    onUpdateSlide('days', Math.max(0, parseInt(e.target.value, 10) || 0))
                  }
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
                Scene tag
                <input
                  type="text"
                  value={slide.tag}
                  placeholder="DAY 1 · THE BETRAYAL"
                  onChange={(e) => onUpdateSlide('tag', e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            <div className="grid grid-cols-[1fr_72px] gap-2.5 items-end">
              <label className="flex flex-col gap-1.5 text-[11px] font-medium text-[#6E665C]">
                <span className="flex justify-between">
                  <span>Glow-Up</span>
                  <span className="font-mono tabular-nums text-[#2D2A26]">{slide.glowUp}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={slide.glowUp}
                  onChange={(e) => onUpdateSlide('glowUp', parseInt(e.target.value, 10))}
                  className="studio-slider"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
                Badge
                <input
                  type="text"
                  value={slide.glowBadge}
                  placeholder="+15%"
                  onChange={(e) => onUpdateSlide('glowBadge', e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            <div className="grid grid-cols-[1fr_72px] gap-2.5 items-end">
              <label className="flex flex-col gap-1.5 text-[11px] font-medium text-[#6E665C]">
                <span className="flex justify-between">
                  <span>Confidence</span>
                  <span className="font-mono tabular-nums text-[#2D2A26]">
                    {slide.confidence}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={slide.confidence}
                  onChange={(e) => onUpdateSlide('confidence', parseInt(e.target.value, 10))}
                  className="studio-slider studio-slider-sage"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
                Badge
                <input
                  type="text"
                  value={slide.confBadge}
                  placeholder="+20%"
                  onChange={(e) => onUpdateSlide('confBadge', e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
          </CollapsibleCard>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto studio-scroll space-y-3 pr-0.5">
          <CollapsibleCard
            title="Scene Effects"
            open={openSections.fx}
            onToggle={() => toggle('fx')}
            rightSlot={
              <button
                onClick={() => onTestEffect(slide.effect)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D97D6E] hover:text-[#bf6556]"
              >
                <Sparkles className="w-3 h-3" /> Preview
              </button>
            }
          >
            <div className="flex flex-wrap gap-1.5 pt-2">
              {EFFECTS_LIST.map((fx) => (
                <button
                  key={fx.id}
                  onClick={() => {
                    onUpdateSlide('effect', fx.id);
                    onTestEffect(fx.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                    slide.effect === fx.id
                      ? 'bg-[#D97D6E] border-[#D97D6E] text-white'
                      : 'bg-[#FAF7F2] border-[#E6DFD5] text-[#2D2A26] hover:border-[#D97D6E]'
                  }`}
                >
                  {fx.label}
                </button>
              ))}
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Pop-Up Captions"
            open={openSections.captions}
            onToggle={() => toggle('captions')}
            rightSlot={
              <input
                type="checkbox"
                checked={slide.captionsOn}
                onChange={(e) => onUpdateSlide('captionsOn', e.target.checked)}
                className="accent-[#7FA38D]"
              />
            }
          >
            <div className="pt-2">
              <select
                value={slide.captionStyle}
                onChange={(e) =>
                  onUpdateSlide('captionStyle', e.target.value as CaptionStyleId)
                }
                className={inputCls}
              >
                <option value="viral">Warm Terracotta Highlight</option>
                <option value="yellow">Soft Honey Gold</option>
                <option value="clean">Charcoal Scrim Bar</option>
              </select>
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Speech Bubble"
            open={openSections.bubble}
            onToggle={() => toggle('bubble')}
            rightSlot={
              <input
                type="checkbox"
                checked={slide.overlay.bubbleOn}
                onChange={(e) => onUpdateOverlay('bubbleOn', e.target.checked)}
                className="accent-[#7FA38D]"
              />
            }
          >
            <div className="space-y-2.5 pt-2">
              <input
                type="text"
                value={slide.overlay.bubbleText}
                placeholder="Wait... she actually did that?"
                onChange={(e) => onUpdateOverlay('bubbleText', e.target.value)}
                className={inputCls}
              />
              <select
                value={slide.overlay.bubbleTail}
                onChange={(e) =>
                  onUpdateOverlay('bubbleTail', e.target.value as SlideOverlay['bubbleTail'])
                }
                className={inputCls}
              >
                <option value="left">Tail Left</option>
                <option value="center">Tail Center</option>
                <option value="right">Tail Right</option>
              </select>
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Top Comment Card"
            open={openSections.comment}
            onToggle={() => toggle('comment')}
            rightSlot={
              <input
                type="checkbox"
                checked={slide.overlay.commentOn}
                onChange={(e) => onUpdateOverlay('commentOn', e.target.checked)}
                className="accent-[#7FA38D]"
              />
            }
          >
            <div className="space-y-2.5 pt-2">
              <div className="grid grid-cols-[1fr_80px] gap-2">
                <input
                  type="text"
                  value={slide.overlay.commentUser}
                  placeholder="@bestie_vibes"
                  onChange={(e) => onUpdateOverlay('commentUser', e.target.value)}
                  className={inputCls}
                />
                <input
                  type="text"
                  value={slide.overlay.commentLikes}
                  placeholder="42.8K"
                  onChange={(e) => onUpdateOverlay('commentLikes', e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <input
                type="text"
                value={slide.overlay.commentText}
                placeholder="Lara really turned the whole lecture around"
                onChange={(e) => onUpdateOverlay('commentText', e.target.value)}
                className={inputCls}
              />
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Comparison Split"
            open={openSections.compare}
            onToggle={() => toggle('compare')}
            rightSlot={
              <input
                type="checkbox"
                checked={slide.overlay.compareOn}
                onChange={(e) => onUpdateOverlay('compareOn', e.target.checked)}
                className="accent-[#7FA38D]"
              />
            }
          >
            <div className="space-y-2.5 pt-2">
              <div className="grid grid-cols-[1fr_58px_1fr] gap-2">
                <select
                  value={slide.overlay.compareLeft}
                  onChange={(e) =>
                    onUpdateOverlay(
                      'compareLeft',
                      e.target.value as Exclude<CharacterId, 'custom'>
                    )
                  }
                  className={inputCls}
                >
                  {CHAR_OPTIONS.map((cid) => (
                    <option key={cid} value={cid}>
                      {CHARACTERS[cid].name}
                    </option>
                  ))}
                </select>
                <select
                  value={slide.overlay.compareMode}
                  onChange={(e) =>
                    onUpdateOverlay('compareMode', e.target.value as 'VS' | '=')
                  }
                  className={`${inputCls} text-center px-1`}
                >
                  <option value="VS">VS</option>
                  <option value="=">=</option>
                </select>
                <select
                  value={slide.overlay.compareRight}
                  onChange={(e) =>
                    onUpdateOverlay(
                      'compareRight',
                      e.target.value as Exclude<CharacterId, 'custom'>
                    )
                  }
                  className={inputCls}
                >
                  {CHAR_OPTIONS.map((cid) => (
                    <option key={cid} value={cid}>
                      {CHARACTERS[cid].name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={slide.overlay.compareLabelL}
                  placeholder="Day 30"
                  onChange={(e) => onUpdateOverlay('compareLabelL', e.target.value)}
                  className={inputCls}
                />
                <input
                  type="text"
                  value={slide.overlay.compareLabelR}
                  placeholder="Day 1"
                  onChange={(e) => onUpdateOverlay('compareLabelR', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="End Poll Card (Yes / No)"
            open={openSections.poll}
            onToggle={() => toggle('poll')}
            rightSlot={
              <input
                type="checkbox"
                checked={slide.overlay.pollOn}
                onChange={(e) => onUpdateOverlay('pollOn', e.target.checked)}
                className="accent-[#7FA38D]"
              />
            }
          >
            <div className="space-y-2.5 pt-2">
              <input
                type="text"
                value={slide.overlay.pollQuestion}
                placeholder="Did Maya deserve that karma?"
                onChange={(e) => onUpdateOverlay('pollQuestion', e.target.value)}
                className={inputCls}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={slide.overlay.pollYes}
                  placeholder="YES (94%)"
                  onChange={(e) => onUpdateOverlay('pollYes', e.target.value)}
                  className={inputCls}
                />
                <input
                  type="text"
                  value={slide.overlay.pollNo}
                  placeholder="NO (6%)"
                  onChange={(e) => onUpdateOverlay('pollNo', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </CollapsibleCard>
        </div>
      )}
    </aside>
  );
};
