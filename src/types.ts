export type CharacterId = 'lara' | 'maya' | 'liam' | 'chloe' | 'miller' | 'zoe' | 'custom';

export type OutfitId = 'default' | 'hoodie' | 'sweater' | 'dress' | 'gown';

export type ExpressionId =
  | 'happy'
  | 'shocked'
  | 'suspicious'
  | 'annoyed'
  | 'thinking'
  | 'sad'
  | 'smirk';

export type SkinConditionId = 'acne' | 'darkCircles' | 'dull' | 'glassGlow' | 'coffeeStain';

export type FacialOverlayId =
  | 'none'
  | 'creamDots'
  | 'sheetMask'
  | 'eyePatches'
  | 'sparklingClean';

export type PosePresetId =
  | 'neutral'
  | 'stop'
  | 'crossed'
  | 'thinking'
  | 'waving'
  | 'hips'
  | 'shocked'
  | 'custom';

export type PropId =
  | 'none'
  | 'cleanser'
  | 'moisturizer'
  | 'serum'
  | 'hairbrush'
  | 'notebook'
  | 'textbooks'
  | 'laptop'
  | 'usb'
  | 'exam'
  | 'campusId'
  | 'phone'
  | 'icedCoffee'
  | 'spilledCoffee'
  | 'tissueBox'
  | 'giftBag'
  | 'secretNote'
  | 'diploma'
  | 'gradCap'
  | 'polaroid';

export type BackgroundId =
  | 'bedroom'
  | 'vanity'
  | 'cafe'
  | 'lecture'
  | 'hallway'
  | 'graduation'
  | 'sunburst';

export type EffectId = 'none' | 'shake' | 'zoom' | 'crack' | 'sparkle' | 'confetti';

export type EmotionId =
  | 'auto'
  | 'cheerful'
  | 'excited'
  | 'shocked'
  | 'sad'
  | 'sarcastic'
  | 'confident';

export type CaptionStyleId = 'viral' | 'yellow' | 'clean';

export type TableMode = 'auto' | 'on' | 'off';

export type VoiceChoice = 'Kore' | 'Zephyr';

export interface ArmJoints {
  ls: number;
  le: number;
  rs: number;
  re: number;
}

export interface StageCharacter {
  charId: CharacterId;
  outfit: OutfitId;
  xNorm: number;
  scale: number;
  posture: 'standing' | 'seated';
  flip: boolean;
  expression: ExpressionId;
  skinConditions: SkinConditionId[];
  facialOverlay: FacialOverlayId;
  posePreset: PosePresetId;
  arms: ArmJoints;
  propLeft: PropId;
  propRight: PropId;
  customImgKey: string | null;
}

export interface SlideOverlay {
  bubbleOn: boolean;
  bubbleText: string;
  bubbleTail: 'left' | 'center' | 'right';
  commentOn: boolean;
  commentUser: string;
  commentLikes: string;
  commentText: string;
  compareOn: boolean;
  compareLeft: Exclude<CharacterId, 'custom'>;
  compareRight: Exclude<CharacterId, 'custom'>;
  compareMode: 'VS' | '=';
  compareLabelL: string;
  compareLabelR: string;
  pollOn: boolean;
  pollQuestion: string;
  pollYes: string;
  pollNo: string;
}

export interface StorySlide {
  id: string;
  days: number;
  glowUp: number;
  glowBadge: string;
  confidence: number;
  confBadge: string;
  hudVisible: boolean;
  tag: string;
  background: BackgroundId;
  tableMode: TableMode;
  tableProp: PropId;
  speaker: string;
  emotion: EmotionId;
  dialogue: string;
  duration: number;
  effect: EffectId;
  captionsOn: boolean;
  captionStyle: CaptionStyleId;
  characters: StageCharacter[];
  overlay: SlideOverlay;
  audioSource: 'gemini' | 'none';
  audioBase64?: string | null;
  audioMimeType?: string | null;
  audioCacheKey?: string | null;
}

export interface StudioPreferences {
  voice: VoiceChoice;
  parserMode: 'ai' | 'local';
  defaultCaptionStyle: CaptionStyleId;
  soundMuted: boolean;
}

export interface CharacterProfile {
  name: string;
  role: string;
  skin: string;
  skinShade: string;
  hair: string;
  hairHi: string;
  eye: string;
  defaultOutfit: OutfitId;
  topColor: string;
  bottomColor: string;
  freckles: boolean;
  glasses: boolean;
}
