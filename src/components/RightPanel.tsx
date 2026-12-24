import React, { useState } from 'react';
import { ChevronDown, FlipHorizontal2, Plus, Trash2, Upload } from 'lucide-react';
import {
  CHARACTERS,
  EXPRESSIONS,
  FACIAL_OVERLAYS,
  OUTFITS,
  POSE_PRESETS,
  PROPS_LIST,
  SKIN_CONDITIONS,
} from '../constants';
import type {
  ArmJoints,
  CharacterId,
  FacialOverlayId,
  OutfitId,
  PosePresetId,
  PropId,
  SkinConditionId,
  StageCharacter,
} from '../types';

interface RightPanelProps {
  characters: StageCharacter[];
  activeCharIdx: number;
  onSelectChar: (idx: number) => void;
  onAddChar: () => void;
  onRemoveChar: () => void;
  onUpdateChar: <K extends keyof StageCharacter>(field: K, value: StageCharacter[K]) => void;
  onToggleSkin: (cond: SkinConditionId) => void;
  onApplyPreset: (preset: Exclude<PosePresetId, 'custom'>) => void;
  onUpdateArm: (joint: keyof ArmJoints, deg: number) => void;
  onUploadCustomPng: (file: File) => void;
}

const inputCls =
  'w-full bg-[#FAF7F2] border border-[#E6DFD5] rounded-xl px-2.5 py-2 text-xs text-[#2D2A26] focus:outline-none focus:border-[#D97D6E] transition-colors';

const CollapsibleCard: React.FC<{
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ title, open, onToggle, children }) => (
  <div className="bg-white border border-[#E6DFD5] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(45,42,38,0.03)]">
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left"
    >
      <ChevronDown
        className={`w-3.5 h-3.5 text-[#8C8378] shrink-0 transition-transform duration-150 ${
          open ? 'rotate-0' : '-rotate-90'
        }`}
      />
      <span className="text-[12.5px] font-semibold text-[#2D2A26]">{title}</span>
    </button>
    {open && <div className="px-3 pb-3 pt-2 space-y-2.5 border-t border-[#F1EBE2]">{children}</div>}
  </div>
);

export const RightPanel: React.FC<RightPanelProps> = ({
  characters,
  activeCharIdx,
  onSelectChar,
  onAddChar,
  onRemoveChar,
  onUpdateChar,
  onToggleSkin,
  onApplyPreset,
  onUpdateArm,
  onUploadCustomPng,
}) => {
  const [tab, setTab] = useState<'puppet' | 'rig'>('puppet');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    identity: true,
    expression: true,
    skin: false,
    skincare: false,
    presets: true,
    joints: true,
    props: true,
  });

  const toggle = (key: string) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const active = characters[activeCharIdx] || characters[0];
  if (!active) return null;

  return (
    <aside className="flex flex-col h-full min-h-0 bg-[#FAF7F2] border-l border-[#E6DFD5] p-2.5 gap-2.5">
      {/* Segmented Cozy Tabs */}
      <div className="flex p-1 bg-[#EFE9E0] rounded-2xl shrink-0">
        <button
          onClick={() => setTab('puppet')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            tab === 'puppet'
              ? 'bg-white text-[#2D2A26] shadow-sm'
              : 'text-[#6E665C] hover:text-[#2D2A26]'
          }`}
        >
          Cast &amp; Face
        </button>
        <button
          onClick={() => setTab('rig')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            tab === 'rig'
              ? 'bg-white text-[#2D2A26] shadow-sm'
              : 'text-[#6E665C] hover:text-[#2D2A26]'
          }`}
        >
          Arms &amp; Props
        </button>
      </div>

      {/* Stage Cast Selector Card */}
      <div className="bg-white border border-[#E6DFD5] rounded-2xl p-3 shrink-0 space-y-2.5 shadow-[0_1px_2px_rgba(45,42,38,0.03)]">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold text-[#2D2A26]">
            Stage Cast <span className="text-[#8C8378] font-mono tabular-nums font-normal">· {characters.length}/3</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={onAddChar}
              disabled={characters.length >= 3}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-[#7FA38D] hover:bg-[#70937e] disabled:opacity-40 text-white transition-colors whitespace-nowrap"
            >
              <Plus className="w-3 h-3" /> Add
            </button>
            <button
              onClick={onRemoveChar}
              disabled={characters.length <= 1}
              title="Remove selected character"
              aria-label="Remove selected character"
              className="inline-flex items-center justify-center p-1.5 rounded-xl text-[#8C8378] hover:text-[#C84B55] hover:bg-[#FDEEEF] disabled:opacity-35 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div className="flex gap-1.5">
          {characters.map((c, idx) => (
            <button
              key={idx}
              onClick={() => onSelectChar(idx)}
              className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold truncate border transition-colors ${
                idx === activeCharIdx
                  ? 'bg-[#D97D6E] border-[#D97D6E] text-white'
                  : 'bg-[#FAF7F2] border-[#E6DFD5] text-[#4E4740] hover:border-[#D97D6E]'
              }`}
            >
              {CHARACTERS[c.charId]?.name || `Slot ${idx + 1}`}
            </button>
          ))}
        </div>
      </div>

      {tab === 'puppet' ? (
        <div className="flex-1 overflow-y-auto studio-scroll space-y-3 pr-0.5">
          <CollapsibleCard
            title="Character & Placement"
            open={openSections.identity}
            onToggle={() => toggle('identity')}
          >
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
                Cast Member
                <select
                  value={active.charId}
                  onChange={(e) => {
                    const nextId = e.target.value as CharacterId;
                    onUpdateChar('charId', nextId);
                    onUpdateChar('outfit', nextId === 'lara' ? 'hoodie' : 'default');
                  }}
                  className={inputCls}
                >
                  {(Object.keys(CHARACTERS) as CharacterId[]).map((cid) => (
                    <option key={cid} value={cid}>
                      {CHARACTERS[cid].name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
                Outfit
                <select
                  value={active.outfit}
                  onChange={(e) => onUpdateChar('outfit', e.target.value as OutfitId)}
                  className={inputCls}
                >
                  {OUTFITS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {active.charId === 'custom' && (
              <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-[#D3C7B8] hover:border-[#D97D6E] bg-[#FAF7F2] text-xs font-medium text-[#4E4740] cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                Upload transparent PNG art
                <input
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadCustomPng(f);
                  }}
                />
              </label>
            )}

            <div className="flex items-center gap-2">
              <div className="flex flex-1 p-1 bg-[#EFE9E0] rounded-xl">
                <button
                  onClick={() => onUpdateChar('posture', 'standing')}
                  className={`flex-1 py-1 text-xs font-semibold rounded-lg transition-all ${
                    active.posture === 'standing'
                      ? 'bg-white text-[#2D2A26] shadow-sm'
                      : 'text-[#6E665C] hover:text-[#2D2A26]'
                  }`}
                >
                  Standing
                </button>
                <button
                  onClick={() => onUpdateChar('posture', 'seated')}
                  className={`flex-1 py-1 text-xs font-semibold rounded-lg transition-all ${
                    active.posture === 'seated'
                      ? 'bg-white text-[#2D2A26] shadow-sm'
                      : 'text-[#6E665C] hover:text-[#2D2A26]'
                  }`}
                >
                  Seated
                </button>
              </div>
              <button
                onClick={() => onUpdateChar('flip', !active.flip)}
                title="Flip facing direction"
                aria-label="Flip facing direction"
                className={`h-[32px] px-3 rounded-xl border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active.flip
                    ? 'bg-[#7FA38D] border-[#7FA38D] text-white'
                    : 'bg-[#FAF7F2] border-[#E6DFD5] text-[#2D2A26] hover:border-[#7FA38D]'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                Flip
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="flex flex-col gap-1.5 text-[11px] font-medium text-[#6E665C]">
                <span className="flex justify-between">
                  <span>Position X</span>
                  <span className="font-mono tabular-nums text-[#2D2A26]">
                    {Math.round(active.xNorm * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={12}
                  max={88}
                  value={Math.round(active.xNorm * 100)}
                  onChange={(e) =>
                    onUpdateChar('xNorm', parseInt(e.target.value, 10) / 100)
                  }
                  className="studio-slider"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[11px] font-medium text-[#6E665C]">
                <span className="flex justify-between">
                  <span>Scale</span>
                  <span className="font-mono tabular-nums text-[#2D2A26]">
                    {Math.round(active.scale * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={65}
                  max={135}
                  value={Math.round(active.scale * 100)}
                  onChange={(e) =>
                    onUpdateChar('scale', parseInt(e.target.value, 10) / 100)
                  }
                  className="studio-slider studio-slider-sage"
                />
              </label>
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Facial Expression"
            open={openSections.expression}
            onToggle={() => toggle('expression')}
          >
            <div className="flex flex-wrap gap-1.5">
              {EXPRESSIONS.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => onUpdateChar('expression', ex.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                    active.expression === ex.id
                      ? 'bg-[#D97D6E] border-[#D97D6E] text-white'
                      : 'bg-[#FAF7F2] border-[#E6DFD5] text-[#2D2A26] hover:border-[#D97D6E]'
                  }`}
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Skin & Shirt Conditions"
            open={openSections.skin}
            onToggle={() => toggle('skin')}
          >
            <div className="flex flex-wrap gap-1.5">
              {SKIN_CONDITIONS.map((sc) => {
                const isOn = active.skinConditions.includes(sc.id);
                return (
                  <button
                    key={sc.id}
                    onClick={() => onToggleSkin(sc.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                      isOn
                        ? 'bg-[#7FA38D] border-[#7FA38D] text-white'
                        : 'bg-[#FAF7F2] border-[#E6DFD5] text-[#2D2A26] hover:border-[#7FA38D]'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Skincare Action Overlay"
            open={openSections.skincare}
            onToggle={() => toggle('skincare')}
          >
            <div className="flex flex-wrap gap-1.5">
              {FACIAL_OVERLAYS.map((ov) => (
                <button
                  key={ov.id}
                  onClick={() =>
                    onUpdateChar('facialOverlay', ov.id as FacialOverlayId)
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                    active.facialOverlay === ov.id
                      ? 'bg-[#D97D6E] border-[#D97D6E] text-white'
                      : 'bg-[#FAF7F2] border-[#E6DFD5] text-[#2D2A26] hover:border-[#D97D6E]'
                  }`}
                >
                  {ov.label}
                </button>
              ))}
            </div>
          </CollapsibleCard>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto studio-scroll space-y-3 pr-0.5">
          <CollapsibleCard
            title="Quick Pose Presets"
            open={openSections.presets}
            onToggle={() => toggle('presets')}
          >
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(POSE_PRESETS) as Exclude<PosePresetId, 'custom'>[]).map(
                (key) => (
                  <button
                    key={key}
                    onClick={() => onApplyPreset(key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                      active.posePreset === key
                        ? 'bg-[#D97D6E] border-[#D97D6E] text-white'
                        : 'bg-[#FAF7F2] border-[#E6DFD5] text-[#2D2A26] hover:border-[#D97D6E]'
                    }`}
                  >
                    {POSE_PRESETS[key].label}
                  </button>
                )
              )}
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Arm Joint Sliders"
            open={openSections.joints}
            onToggle={() => toggle('joints')}
          >
            <div className="grid grid-cols-2 gap-x-3 gap-y-4">
              {(
                [
                  ['ls', 'Left Shoulder'],
                  ['rs', 'Right Shoulder'],
                  ['le', 'Left Elbow'],
                  ['re', 'Right Elbow'],
                ] as Array<[keyof ArmJoints, string]>
              ).map(([joint, label]) => (
                <label
                  key={joint}
                  className="flex flex-col gap-1.5 text-[11px] font-medium text-[#6E665C]"
                >
                  <span className="flex justify-between">
                    <span>{label}</span>
                    <span className="font-mono tabular-nums text-[#2D2A26]">
                      {active.arms[joint]}°
                    </span>
                  </span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={active.arms[joint]}
                    onChange={(e) =>
                      onUpdateArm(joint, parseInt(e.target.value, 10))
                    }
                    className={
                      joint === 'ls' || joint === 'le'
                        ? 'studio-slider'
                        : 'studio-slider studio-slider-sage'
                    }
                  />
                </label>
              ))}
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="Hand-Held Props"
            open={openSections.props}
            onToggle={() => toggle('props')}
          >
            <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
              Left hand (viewer left)
              <select
                value={active.propLeft}
                onChange={(e) => onUpdateChar('propLeft', e.target.value as PropId)}
                className={inputCls}
              >
                {PROPS_LIST.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-medium text-[#6E665C]">
              Right hand (viewer right)
              <select
                value={active.propRight}
                onChange={(e) => onUpdateChar('propRight', e.target.value as PropId)}
                className={inputCls}
              >
                {PROPS_LIST.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
          </CollapsibleCard>
        </div>
      )}
    </aside>
  );
};
