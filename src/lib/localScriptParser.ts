import { CHARACTERS, POSE_PRESETS, PROPS_LIST, makeChar, makeSlide } from '../constants';
import type {
  BackgroundId,
  CharacterId,
  EffectId,
  EmotionId,
  ExpressionId,
  FacialOverlayId,
  OutfitId,
  PosePresetId,
  PropId,
  SkinConditionId,
  StorySlide,
} from '../types';

export interface ParsedSlideInput {
  days?: number;
  glowUp?: number;
  confidence?: number;
  glowBadge?: string;
  confBadge?: string;
  tag?: string;
  background?: BackgroundId;
  effect?: EffectId;
  speaker?: string;
  dialogue?: string;
  emotion?: EmotionId;
  tableProp?: string;
  characters?: Array<{
    charId?: string;
    outfit?: string;
    expression?: string;
    skinConditions?: string[];
    facialOverlay?: string;
    posePreset?: string;
    propLeft?: string;
    propRight?: string;
    posture?: 'standing' | 'seated';
  }>;
}

const VALID_BACKGROUNDS: BackgroundId[] = [
  'bedroom',
  'vanity',
  'cafe',
  'lecture',
  'hallway',
  'graduation',
  'sunburst',
];
const VALID_EFFECTS: EffectId[] = ['none', 'shake', 'zoom', 'crack', 'sparkle', 'confetti'];
const VALID_OUTFITS: OutfitId[] = ['default', 'hoodie', 'sweater', 'dress', 'gown'];
const VALID_EXPRESSIONS: ExpressionId[] = [
  'happy',
  'shocked',
  'suspicious',
  'annoyed',
  'thinking',
  'sad',
  'smirk',
];
const VALID_SKINS: SkinConditionId[] = [
  'acne',
  'darkCircles',
  'dull',
  'glassGlow',
  'coffeeStain',
];
const VALID_OVERLAYS: FacialOverlayId[] = [
  'none',
  'creamDots',
  'sheetMask',
  'eyePatches',
  'sparklingClean',
];
const VALID_EMOTIONS: EmotionId[] = [
  'auto',
  'cheerful',
  'excited',
  'shocked',
  'sad',
  'sarcastic',
  'confident',
];

function validProp(id?: string): PropId {
  return id && PROPS_LIST.some((p) => p.id === id) ? (id as PropId) : 'none';
}

export function normalizeParsedSlide(item: ParsedSlideInput, idx: number): StorySlide {
  const rawChars = Array.isArray(item.characters) ? item.characters.slice(0, 3) : [];
  const list =
    rawChars.length > 0
      ? rawChars
      : [{ charId: 'lara', outfit: 'hoodie', expression: 'happy' }];

  const count = list.length;
  const xs = count === 1 ? [0.5] : count === 2 ? [0.33, 0.7] : [0.24, 0.52, 0.78];

  const bg: BackgroundId =
    item.background && VALID_BACKGROUNDS.includes(item.background)
      ? item.background
      : 'bedroom';

  const characters = list.map((c, ci) => {
    const cid: CharacterId =
      c.charId && c.charId in CHARACTERS && c.charId !== 'custom'
        ? (c.charId as CharacterId)
        : 'lara';
    const outfit: OutfitId =
      c.outfit && VALID_OUTFITS.includes(c.outfit as OutfitId)
        ? (c.outfit as OutfitId)
        : cid === 'lara'
          ? 'hoodie'
          : 'default';
    const expression: ExpressionId =
      c.expression && VALID_EXPRESSIONS.includes(c.expression as ExpressionId)
        ? (c.expression as ExpressionId)
        : 'happy';
    const skinConditions = Array.isArray(c.skinConditions)
      ? c.skinConditions.filter((s): s is SkinConditionId =>
          VALID_SKINS.includes(s as SkinConditionId)
        )
      : [];
    const facialOverlay: FacialOverlayId =
      c.facialOverlay && VALID_OVERLAYS.includes(c.facialOverlay as FacialOverlayId)
        ? (c.facialOverlay as FacialOverlayId)
        : 'none';
    const presetKey =
      c.posePreset && c.posePreset in POSE_PRESETS
        ? (c.posePreset as Exclude<PosePresetId, 'custom'>)
        : 'neutral';
    const preset = POSE_PRESETS[presetKey];

    return makeChar({
      charId: cid,
      outfit,
      expression,
      skinConditions,
      facialOverlay,
      posePreset: presetKey,
      arms: { ls: preset.ls, le: preset.le, rs: preset.rs, re: preset.re },
      propLeft: validProp(c.propLeft),
      propRight: validProp(c.propRight),
      posture:
        c.posture === 'seated' || c.posture === 'standing'
          ? c.posture
          : bg === 'cafe' || bg === 'vanity'
            ? 'seated'
            : 'standing',
      xNorm: xs[ci] ?? 0.5,
      flip: ci === count - 1 && count > 1,
    });
  });

  const dialogue = (item.dialogue || '').trim() || 'And everything changed right after that...';
  const estDur = Math.max(2.6, Math.min(12, dialogue.split(/\s+/).length * 0.36 + 0.9));

  return makeSlide({
    days: Number.isFinite(item.days) ? Math.max(0, Number(item.days)) : Math.max(1, 30 - idx * 7),
    glowUp: Number.isFinite(item.glowUp)
      ? Math.max(0, Math.min(100, Number(item.glowUp)))
      : Math.min(100, 15 + idx * 25),
    confidence: Number.isFinite(item.confidence)
      ? Math.max(0, Math.min(100, Number(item.confidence)))
      : Math.min(100, 20 + idx * 25),
    glowBadge: item.glowBadge || '',
    confBadge: item.confBadge || '',
    tag: (item.tag || `SCENE ${idx + 1}`).trim(),
    background: bg,
    tableProp: validProp(item.tableProp),
    effect:
      item.effect && VALID_EFFECTS.includes(item.effect) ? item.effect : 'none',
    emotion:
      item.emotion && VALID_EMOTIONS.includes(item.emotion) ? item.emotion : 'auto',
    speaker: (item.speaker || 'Lara').trim(),
    dialogue,
    duration: Number(estDur.toFixed(1)),
    characters,
  });
}

export function parseScriptLocally(raw: string): StorySlide[] {
  const blocks = raw
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  const chunks =
    blocks.length > 1
      ? blocks
      : raw
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);

  const propKeywords: Array<[string, PropId]> = [
    ['spilled coffee', 'spilledCoffee'],
    ['iced coffee', 'icedCoffee'],
    ['facial cleanser', 'cleanser'],
    ['cleanser', 'cleanser'],
    ['moisturizer', 'moisturizer'],
    ['cream jar', 'moisturizer'],
    ['serum', 'serum'],
    ['hairbrush', 'hairbrush'],
    ['comb', 'hairbrush'],
    ['notebook', 'notebook'],
    ['textbook', 'textbooks'],
    ['laptop', 'laptop'],
    ['tablet', 'laptop'],
    ['usb', 'usb'],
    ['flash drive', 'usb'],
    ['exam', 'exam'],
    ['campus id', 'campusId'],
    ['smartphone', 'phone'],
    ['phone', 'phone'],
    ['tissue', 'tissueBox'],
    ['gift', 'giftBag'],
    ['bouquet', 'giftBag'],
    ['secret note', 'secretNote'],
    ['diploma', 'diploma'],
    ['graduation cap', 'gradCap'],
    ['polaroid', 'polaroid'],
  ];

  return chunks.map((block, idx) => {
    const low = block.toLowerCase();
    const numMatch = (rx: RegExp, def: number) => {
      const m = block.match(rx);
      return m ? parseInt(m[1], 10) : def;
    };

    const days = numMatch(/days?\s*:\s*(\d+)/i, Math.max(1, 30 - idx * 6));
    const glowUp = numMatch(/glow-?up\s*:\s*(\d+)/i, Math.min(100, 15 + idx * 22));
    const confidence = numMatch(/confidence\s*:\s*(\d+)/i, Math.min(100, 20 + idx * 22));
    const tagMatch = block.match(/tag\s*:\s*([^|\n]+)/i);
    const tag = tagMatch ? tagMatch[1].trim() : `DAY ${days}`;

    let background: BackgroundId = 'bedroom';
    if (low.includes('vanity')) background = 'vanity';
    else if (low.includes('cafe')) background = 'cafe';
    else if (low.includes('lecture') || low.includes('study') || low.includes('class'))
      background = 'lecture';
    else if (low.includes('hallway')) background = 'hallway';
    else if (low.includes('graduation') || low.includes('stage')) background = 'graduation';
    else if (low.includes('sunburst') || low.includes('pink')) background = 'sunburst';

    let effect: EffectId = 'none';
    if (low.includes('shake')) effect = 'shake';
    else if (low.includes('zoom')) effect = 'zoom';
    else if (low.includes('crack')) effect = 'crack';
    else if (low.includes('sparkle')) effect = 'sparkle';
    else if (low.includes('confetti')) effect = 'confetti';

    let speaker = 'Lara';
    let dialogue = block;
    const lines = block.split('\n');
    for (const line of lines) {
      const m = line.match(/^([A-Za-z.\s]{2,22}):\s*(.+)$/);
      if (
        m &&
        !/^(days?|glow-?up|confidence|background|outfit|characters?|expression|skin(\s+condition)?|props?|effect|tag)$/i.test(
          m[1].trim()
        )
      ) {
        speaker = m[1].trim();
        dialogue = m[2].trim();
      }
    }

    const foundCharIds: Exclude<CharacterId, 'custom'>[] = [];
    (['lara', 'maya', 'liam', 'chloe', 'miller', 'zoe'] as const).forEach((cid) => {
      if (low.includes(cid)) foundCharIds.push(cid);
    });
    if (!foundCharIds.length) foundCharIds.push('lara');

    let outfit: OutfitId = 'default';
    if (low.includes('hoodie') || low.includes('messy bun')) outfit = 'hoodie';
    else if (low.includes('sweater') || low.includes('jeans')) outfit = 'sweater';
    else if (low.includes('dress')) outfit = 'dress';
    else if (low.includes('gown')) outfit = 'gown';

    let expression: ExpressionId = 'happy';
    if (low.includes('shock')) expression = 'shocked';
    else if (low.includes('suspicious') || low.includes('squint')) expression = 'suspicious';
    else if (low.includes('annoy') || low.includes('eye-roll')) expression = 'annoyed';
    else if (low.includes('think')) expression = 'thinking';
    else if (low.includes('sad') || low.includes('cry')) expression = 'sad';
    else if (low.includes('smirk') || low.includes('confident')) expression = 'smirk';

    const skinConditions: SkinConditionId[] = [];
    if (low.includes('acne') || low.includes('pimple')) skinConditions.push('acne');
    if (low.includes('dark eye') || low.includes('circle')) skinConditions.push('darkCircles');
    if (low.includes('dull') || low.includes('tired')) skinConditions.push('dull');
    if (low.includes('glass-skin') || low.includes('glass skin')) skinConditions.push('glassGlow');
    if (low.includes('coffee stain')) skinConditions.push('coffeeStain');

    let facialOverlay: FacialOverlayId = 'none';
    if (low.includes('cream dot')) facialOverlay = 'creamDots';
    else if (low.includes('sheet mask')) facialOverlay = 'sheetMask';
    else if (low.includes('gel patch') || low.includes('eye patch'))
      facialOverlay = 'eyePatches';
    else if (low.includes('sparkling clean')) facialOverlay = 'sparklingClean';

    const detectedProps: PropId[] = [];
    for (const [kw, pid] of propKeywords) {
      if (low.includes(kw) && !detectedProps.includes(pid)) detectedProps.push(pid);
    }

    const chars = foundCharIds.slice(0, 3).map((cid, i) => ({
      charId: cid,
      outfit: cid === 'lara' && outfit !== 'default' ? outfit : cid === 'lara' ? 'hoodie' : 'default',
      expression: i === 0 ? expression : cid === 'maya' ? 'smirk' : 'happy',
      skinConditions: i === 0 ? skinConditions : [],
      facialOverlay: i === 0 ? facialOverlay : 'none',
      posePreset:
        i === 0 && expression === 'shocked'
          ? 'shocked'
          : i === 0 && expression === 'smirk'
            ? 'hips'
            : 'neutral',
      propRight:
        i === 0 && detectedProps[0]
          ? detectedProps[0]
          : i === 1 && detectedProps[1]
            ? detectedProps[1]
            : i === 2 && detectedProps[2]
              ? detectedProps[2]
              : 'none',
      propLeft:
        i === 0 && detectedProps[1] && foundCharIds.length === 1 ? detectedProps[1] : 'none',
      posture: (background === 'cafe' || background === 'vanity' ? 'seated' : 'standing') as
        | 'seated'
        | 'standing',
    }));

    return normalizeParsedSlide(
      {
        days,
        glowUp,
        confidence,
        tag,
        background,
        effect,
        speaker,
        dialogue,
        characters: chars,
      },
      idx
    );
  });
}
