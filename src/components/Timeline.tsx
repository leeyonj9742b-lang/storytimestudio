import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from 'lucide-react';
import { CANVAS_H, CANVAS_W } from '../constants';
import { renderSlideToContext } from '../lib/renderer';
import type { StorySlide } from '../types';

interface TimelineProps {
  slides: StorySlide[];
  currentIdx: number;
  onSelect: (idx: number) => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}

const SlideThumb: React.FC<{ slide: StorySlide }> = ({ slide }) => {
  const dataUrl = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 144;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.scale(144 / CANVAS_W, 256 / CANVAS_H);
    renderSlideToContext(ctx, slide, 0.5, { showSelection: false });
    return c.toDataURL('image/jpeg', 0.72);
  }, [
    slide.background,
    slide.days,
    slide.glowUp,
    slide.confidence,
    slide.tag,
    slide.hudVisible,
    slide.tableMode,
    slide.tableProp,
    slide.effect,
    slide.characters,
    slide.overlay,
  ]);

  if (!dataUrl) {
    return (
      <div className="w-[30px] h-[52px] rounded-md bg-[#EFE9E0] shrink-0" />
    );
  }
  return (
    <img
      src={dataUrl}
      alt={`Slide ${slide.tag}`}
      className="w-[30px] h-[52px] rounded-md object-cover shrink-0 border border-[#E6DFD5] bg-[#FAF7F2]"
    />
  );
};

export const Timeline: React.FC<TimelineProps> = ({
  slides,
  currentIdx,
  onSelect,
  onAdd,
  onDuplicate,
  onMove,
  onDelete,
}) => {
  const totalSec = slides.reduce((acc, s) => acc + s.duration, 0);

  return (
    <footer className="h-[108px] shrink-0 bg-white border-t border-[#E6DFD5] flex flex-col px-3.5 py-1.5 gap-1.5">
      <div className="flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-[#2D2A26]">Episode Timeline</span>
          <span className="text-[#BDB2A4]">·</span>
          <span className="text-[#6E665C] font-mono tabular-nums">
            {slides.length} {slides.length === 1 ? 'slide' : 'slides'}
          </span>
          <span className="text-[#BDB2A4]">·</span>
          <span className="text-[#6E665C] font-mono tabular-nums">
            {totalSec.toFixed(1)}s total
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onAdd}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-semibold bg-[#7FA38D] hover:bg-[#70937e] text-white transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Add slide
          </button>
          <button
            onClick={onDuplicate}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#D97D6E] text-[#2D2A26] transition-colors whitespace-nowrap"
          >
            <Copy className="w-3 h-3" /> Duplicate
          </button>
          <button
            onClick={() => onMove(-1)}
            disabled={currentIdx === 0}
            title="Move slide left"
            aria-label="Move slide left"
            className="inline-flex items-center justify-center p-1.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#D97D6E] disabled:opacity-35 text-[#2D2A26] transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onMove(1)}
            disabled={currentIdx === slides.length - 1}
            title="Move slide right"
            aria-label="Move slide right"
            className="inline-flex items-center justify-center p-1.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#D97D6E] disabled:opacity-35 text-[#2D2A26] transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onDelete}
            disabled={slides.length <= 1}
            title="Delete slide"
            aria-label="Delete slide"
            className="inline-flex items-center justify-center p-1.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] hover:border-[#C84B55] hover:text-[#C84B55] disabled:opacity-35 text-[#6E665C] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center gap-2 overflow-x-auto studio-scroll pb-0.5">
        {slides.map((s, idx) => {
          const isActive = idx === currentIdx;
          return (
            <button
              key={s.id}
              onClick={() => onSelect(idx)}
              className={`flex-[0_0_176px] h-[64px] rounded-xl px-2 py-1.5 flex items-center gap-2 text-left border transition-all ${
                isActive
                  ? 'bg-[#FDF4F2] border-[#D97D6E] shadow-sm'
                  : 'bg-[#FAF7F2] border-[#E6DFD5] hover:border-[#D97D6E]/60'
              }`}
            >
              <SlideThumb slide={s} />
              <div className="flex-1 min-w-0 h-full flex flex-col justify-between">
                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums leading-none">
                  <span
                    className={
                      isActive
                        ? 'text-[#C86455] font-semibold'
                        : 'text-[#2D2A26] font-medium'
                    }
                  >
                    #{idx + 1} · D{s.days}
                  </span>
                  <span className="text-[#8C8378]">{s.duration.toFixed(1)}s</span>
                </div>
                <p className="text-[10.5px] text-[#5B544C] leading-tight line-clamp-1">
                  {s.dialogue || s.tag}
                </p>
                <div className="text-[9.5px] text-[#8C8378] truncate leading-none">
                  {s.audioSource === 'gemini' ? 'AI voice ready' : 'Voice pending'}
                  {s.effect !== 'none' ? ` · ${s.effect}` : ''}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </footer>
  );
};
