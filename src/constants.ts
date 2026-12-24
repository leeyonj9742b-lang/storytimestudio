import type {
  ArmJoints,
  BackgroundId,
  CharacterId,
  CharacterProfile,
  EffectId,
  EmotionId,
  ExpressionId,
  FacialOverlayId,
  OutfitId,
  PosePresetId,
  PropId,
  SkinConditionId,
  StageCharacter,
  StorySlide,
  StudioPreferences,
} from './types';

export const CANVAS_W = 1080;
export const CANVAS_H = 1920;
export const OUTLINE = '#3D281E';
export const STORAGE_PROJECT_KEY = 'storytime_studio_project_v1';
export const STORAGE_PREFS_KEY = 'storytime_studio_prefs_v1';
export const STORAGE_API_KEY = 'storytime_gemini_api_key_v1';

export const DEFAULT_PREFS: StudioPreferences = {
  voice: 'Zephyr',
  parserMode: 'ai',
  defaultCaptionStyle: 'viral',
  soundMuted: false,
};

export const CHARACTERS: Record<CharacterId, CharacterProfile> = {
  lara: {
    name: 'Lara',
    role: 'Protagonist',
    skin: '#FAD7BC',
    skinShade: '#E9B996',
    hair: '#5B3726',
    hairHi: '#85533C',
    eye: '#593A28',
    defaultOutfit: 'hoodie',
    topColor: '#98A0AC',
    bottomColor: '#485B7B',
    freckles: false,
    glasses: false,
  },
  maya: {
    name: 'Maya',
    role: 'Fake Best Friend',
    skin: '#F5C9A8',
    skinShade: '#E0AA83',
    hair: '#923728',
    hairHi: '#BF513D',
    eye: '#3B6F4A',
    defaultOutfit: 'default',
    topColor: '#E5506F',
    bottomColor: '#2B2635',
    freckles: true,
    glasses: false,
  },
  liam: {
    name: 'Liam',
    role: 'Supportive Classmate',
    skin: '#F2C8A5',
    skinShade: '#DAA882',
    hair: '#4B3224',
    hairHi: '#6F4B37',
    eye: '#426080',
    defaultOutfit: 'default',
    topColor: '#41698E',
    bottomColor: '#2A3342',
    freckles: false,
    glasses: false,
  },
  chloe: {
    name: 'Chloe',
    role: 'Ex-Lab Partner',
    skin: '#FCE1CA',
    skinShade: '#EAC09E',
    hair: '#E6BF67',
    hairHi: '#F9E099',
    eye: '#4A7FB0',
    defaultOutfit: 'default',
    topColor: '#8673DF',
    bottomColor: '#3E4C66',
    freckles: false,
    glasses: false,
  },
  miller: {
    name: 'Prof. Miller',
    role: 'University Professor',
    skin: '#EBC0A0',
    skinShade: '#D3A07C',
    hair: '#6B6A72',
    hairHi: '#9C9BA5',
    eye: '#474D58',
    defaultOutfit: 'default',
    topColor: '#3A4559',
    bottomColor: '#242934',
    freckles: false,
    glasses: true,
  },
  zoe: {
    name: 'Zoe',
    role: 'Campus Gossip',
    skin: '#D69E7A',
    skinShade: '#B87E5B',
    hair: '#221C25',
    hairHi: '#42364A',
    eye: '#34221B',
    defaultOutfit: 'default',
    topColor: '#D94B88',
    bottomColor: '#201E28',
    freckles: false,
    glasses: false,
  },
  custom: {
    name: 'Custom PNG',
    role: 'Uploaded Art',
    skin: '#FAD7BC',
    skinShade: '#E9B996',
    hair: '#5B3726',
    hairHi: '#85533C',
    eye: '#593A28',
    defaultOutfit: 'default',
    topColor: '#98A0AC',
    bottomColor: '#485B7B',
    freckles: false,
    glasses: false,
  },
};

export const OUTFITS: { id: OutfitId; label: string }[] = [
  { id: 'default', label: 'Character Signature' },
  { id: 'hoodie', label: 'Messy Bun + Grey Hoodie' },
  { id: 'sweater', label: 'Cream Sweater + Jeans' },
  { id: 'dress', label: 'Chic Glow-Up Dress' },
  { id: 'gown', label: 'Graduation Gown' },
];

export const BACKGROUNDS: { id: BackgroundId; label: string }[] = [
  { id: 'bedroom', label: 'Cozy Bedroom' },
  { id: 'vanity', label: 'Vanity Mirror Table' },
  { id: 'cafe', label: 'Campus Cafe' },
  { id: 'lecture', label: 'Study / Lecture Hall' },
  { id: 'hallway', label: 'University Hallway' },
  { id: 'graduation', label: 'Graduation Stage' },
  { id: 'sunburst', label: 'Pastel Pink Sunburst' },
];

export const EMOTIONS: { id: EmotionId; label: string }[] = [
  { id: 'auto', label: 'Auto (Match Face)' },
  { id: 'cheerful', label: 'Cheerful / Upbeat' },
  { id: 'excited', label: 'Excited / Dramatic' },
  { id: 'shocked', label: 'Shocked / Gasping' },
  { id: 'sad', label: 'Sad / Emotional' },
  { id: 'sarcastic', label: 'Sarcastic / Petty' },
  { id: 'confident', label: 'Confident / Bold' },
];

export const EXPRESSIONS: { id: ExpressionId; label: string }[] = [
  { id: 'happy', label: 'Happy' },
  { id: 'shocked', label: 'Shocked' },
  { id: 'suspicious', label: 'Suspicious' },
  { id: 'annoyed', label: 'Annoyed' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'sad', label: 'Sad / Crying' },
  { id: 'smirk', label: 'Smirk' },
];

export const SKIN_CONDITIONS: { id: SkinConditionId; label: string }[] = [
  { id: 'acne', label: 'Acne / Pimples' },
  { id: 'darkCircles', label: 'Dark Eye Circles' },
  { id: 'dull', label: 'Dull / Tired Skin' },
  { id: 'glassGlow', label: 'Glass-Skin Glow' },
  { id: 'coffeeStain', label: 'Coffee Stain on Shirt' },
];

export const FACIAL_OVERLAYS: { id: FacialOverlayId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'creamDots', label: 'Cream Dots' },
  { id: 'sheetMask', label: 'Sheet Mask' },
  { id: 'eyePatches', label: 'Under-Eye Patches' },
  { id: 'sparklingClean', label: 'Sparkling Clean' },
];

export const POSE_PRESETS: Record<Exclude<PosePresetId, 'custom'>, { label: string } & ArmJoints> = {
  neutral: { label: 'Neutral', ls: 10, le: 8, rs: 10, re: 8 },
  stop: { label: 'Hand "Stop"', ls: 12, le: 14, rs: 102, re: 58 },
  crossed: { label: 'Arms Crossed', ls: -24, le: 104, rs: -24, re: 104 },
  thinking: { label: 'Thinking', ls: 12, le: 22, rs: 46, re: 118 },
  waving: { label: 'Waving', ls: 12, le: 16, rs: 138, re: 32 },
  hips: { label: 'Hands on Hips', ls: 42, le: -78, rs: 42, re: -78 },
  shocked: { label: 'Hands Up', ls: 118, le: 48, rs: 118, re: 48 },
};

export const PROPS_LIST: { id: PropId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'cleanser', label: 'Facial Cleanser Bottle' },
  { id: 'moisturizer', label: 'Moisturizer Cream Jar' },
  { id: 'serum', label: 'Skincare Serum Dropper' },
  { id: 'hairbrush', label: 'Hairbrush / Comb' },
  { id: 'notebook', label: 'Open Notebook & Pen' },
  { id: 'textbooks', label: 'Stack of Textbooks' },
  { id: 'laptop', label: 'Laptop / Tablet' },
  { id: 'usb', label: 'USB Flash Drive' },
  { id: 'exam', label: 'Graded Exam Paper' },
  { id: 'campusId', label: 'Campus ID' },
  { id: 'phone', label: 'Smartphone' },
  { id: 'icedCoffee', label: 'Iced Coffee Cup' },
  { id: 'spilledCoffee', label: 'Spilled Coffee Cup' },
  { id: 'tissueBox', label: 'Tissue Box' },
  { id: 'giftBag', label: 'Gift Bag / Bouquet' },
  { id: 'secretNote', label: 'Secret Note' },
  { id: 'diploma', label: 'Rolled Diploma' },
  { id: 'gradCap', label: 'Graduation Cap' },
  { id: 'polaroid', label: 'Polaroid Camera' },
];

export const EFFECTS_LIST: { id: EffectId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'shake', label: 'Screen Shake' },
  { id: 'zoom', label: 'Zoom Punch' },
  { id: 'crack', label: 'Screen Crack' },
  { id: 'sparkle', label: 'Sparkle Burst' },
  { id: 'confetti', label: 'Confetti' },
];

export const SAMPLE_SCRIPT = `Days: 30 | Glow-Up: 10% | Confidence: 15% | Tag: DAY 30 · THE SABOTAGE
Background: Campus Cafe | Character: Lara (Messy Bun + Grey Hoodie, Shocked, Acne, Dark Eye Circles, Spilled Coffee Cup) & Maya (Smirk, USB Flash Drive) | Effect: Screen Shake
Lara: Wait—did you just spill iced coffee on my laptop and take my project USB?!

Days: 20 | Glow-Up: 45% | Confidence: 50% | Tag: DAY 20 · GLOW UP BEGINS
Background: Vanity Mirror Table | Character: Lara (Cream Sweater + Blue Jeans, Happy, Cream Dots on Cheeks, Moisturizer Cream Jar, Skincare Serum Dropper) | Effect: Sparkle Burst
Lara: Instead of crying, I started my 30-day skincare reset and rebuilt every slide from scratch!

Days: 5 | Glow-Up: 85% | Confidence: 88% | Tag: DAY 5 · THE RECEIPTS
Background: Study / Lecture Hall | Character: Lara (Chic Glow-Up Dress, Confident Smirk, Glass-Skin Glow) & Chloe (Suspicious, Polaroid Camera) & Prof. Miller (Annoyed, Graded Exam Paper) | Effect: Zoom Punch
Prof. Miller: Maya, why does this stolen presentation have Lara's campus ID in the metadata?

Days: 1 | Glow-Up: 100% | Confidence: 100% | Tag: DAY 1 · GRADUATION VICTORY
Background: Graduation Stage | Character: Lara (Graduation Gown, Happy, Glass-Skin Glow, Rolled Diploma, Graduation Cap) | Effect: Confetti
Lara: Top honors, glowing skin, and zero fake friends! Should I accept Maya's apology?`;

export function makeId(prefix = 's'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function makeChar(overrides: Partial<StageCharacter> = {}): StageCharacter {
  return {
    charId: 'lara',
    outfit: 'hoodie',
    xNorm: 0.5,
    scale: 1.0,
    posture: 'standing',
    flip: false,
    expression: 'happy',
    skinConditions: [],
    facialOverlay: 'none',
    posePreset: 'neutral',
    arms: { ls: 10, le: 8, rs: 10, re: 8 },
    propLeft: 'none',
    propRight: 'none',
    customImgKey: null,
    ...overrides,
  };
}

export function makeSlide(overrides: Partial<StorySlide> = {}): StorySlide {
  return {
    id: makeId(),
    days: 30,
    glowUp: 10,
    glowBadge: '',
    confidence: 15,
    confBadge: '',
    hudVisible: true,
    tag: 'DAY 30 · THE BETRAYAL',
    background: 'cafe',
    tableMode: 'auto',
    tableProp: 'none',
    speaker: 'Lara',
    emotion: 'auto',
    dialogue: 'I caught my best friend Maya deleting my entire senior project off my laptop!',
    duration: 4.2,
    effect: 'none',
    captionsOn: true,
    captionStyle: 'viral',
    characters: [makeChar()],
    overlay: {
      bubbleOn: false,
      bubbleText: '',
      bubbleTail: 'center',
      commentOn: false,
      commentUser: '@campus_tea',
      commentLikes: '24.5K',
      commentText: 'No way she actually did that!',
      compareOn: false,
      compareLeft: 'lara',
      compareRight: 'maya',
      compareMode: 'VS',
      compareLabelL: 'Day 30',
      compareLabelR: 'Day 1',
      pollOn: false,
      pollQuestion: 'Did Maya deserve what happened next?',
      pollYes: 'YES (96%)',
      pollNo: 'NO (4%)',
    },
    audioSource: 'none',
    audioBase64: null,
    audioMimeType: null,
    audioCacheKey: null,
    ...overrides,
  };
}

export function createInitialSlides(): StorySlide[] {
  return [
    makeSlide({
      days: 30,
      glowUp: 12,
      confidence: 18,
      tag: 'DAY 30 · THE BETRAYAL',
      background: 'cafe',
      tableMode: 'auto',
      tableProp: 'laptop',
      speaker: 'Lara',
      emotion: 'shocked',
      dialogue:
        '30 days before graduation, I caught my best friend Maya spilling iced coffee on my laptop and stealing my USB!',
      duration: 5.2,
      effect: 'shake',
      characters: [
        makeChar({
          charId: 'lara',
          outfit: 'hoodie',
          xNorm: 0.33,
          posture: 'seated',
          expression: 'shocked',
          skinConditions: ['acne', 'darkCircles', 'coffeeStain'],
          posePreset: 'shocked',
          arms: { ls: 118, le: 48, rs: 118, re: 48 },
          propRight: 'spilledCoffee',
        }),
        makeChar({
          charId: 'maya',
          outfit: 'default',
          xNorm: 0.7,
          posture: 'seated',
          flip: true,
          expression: 'smirk',
          posePreset: 'stop',
          arms: { ls: 18, le: 25, rs: 70, re: 45 },
          propLeft: 'usb',
        }),
      ],
    }),
    makeSlide({
      days: 28,
      glowUp: 24,
      glowBadge: '+12%',
      confidence: 30,
      confBadge: '+12%',
      tag: 'DAY 28 · NO MORE TEARS',
      background: 'hallway',
      tableMode: 'off',
      speaker: 'Liam',
      emotion: 'cheerful',
      dialogue:
        "Liam found me crying by the lockers and handed me a backup drive. That's when I decided to level up for real.",
      duration: 4.8,
      effect: 'zoom',
      characters: [
        makeChar({
          charId: 'lara',
          outfit: 'hoodie',
          xNorm: 0.34,
          expression: 'sad',
          skinConditions: ['darkCircles', 'dull'],
          posePreset: 'neutral',
          propLeft: 'tissueBox',
        }),
        makeChar({
          charId: 'liam',
          outfit: 'default',
          xNorm: 0.68,
          flip: true,
          expression: 'happy',
          posePreset: 'waving',
          arms: { ls: 15, le: 20, rs: 85, re: 50 },
          propRight: 'usb',
        }),
      ],
    }),
    makeSlide({
      days: 15,
      glowUp: 68,
      glowBadge: '+44%',
      confidence: 72,
      confBadge: '+42%',
      tag: 'DAY 15 · SKINCARE ERA',
      background: 'vanity',
      tableMode: 'auto',
      tableProp: 'moisturizer',
      speaker: 'Lara',
      emotion: 'cheerful',
      dialogue:
        'Two weeks of morning skincare, serum drops, and late-night studying—my skin and my grades were finally glowing!',
      duration: 5.0,
      effect: 'sparkle',
      characters: [
        makeChar({
          charId: 'lara',
          outfit: 'sweater',
          xNorm: 0.5,
          posture: 'seated',
          expression: 'happy',
          skinConditions: ['glassGlow'],
          facialOverlay: 'creamDots',
          posePreset: 'thinking',
          arms: { ls: 25, le: 85, rs: 65, re: 95 },
          propLeft: 'cleanser',
          propRight: 'serum',
        }),
      ],
    }),
    makeSlide({
      days: 3,
      glowUp: 90,
      glowBadge: '+22%',
      confidence: 92,
      confBadge: '+20%',
      tag: 'DAY 3 · EXPOSED IN CLASS',
      background: 'lecture',
      tableMode: 'auto',
      tableProp: 'exam',
      speaker: 'Prof. Miller',
      emotion: 'confident',
      dialogue:
        "In Prof. Miller's hall, Chloe backed me up with the Polaroid proof, and Maya's fake presentation crashed!",
      duration: 5.0,
      effect: 'crack',
      characters: [
        makeChar({
          charId: 'lara',
          outfit: 'dress',
          xNorm: 0.24,
          expression: 'smirk',
          skinConditions: ['glassGlow'],
          posePreset: 'hips',
          arms: { ls: 42, le: -78, rs: 42, re: -78 },
        }),
        makeChar({
          charId: 'chloe',
          outfit: 'default',
          xNorm: 0.52,
          expression: 'suspicious',
          posePreset: 'stop',
          arms: { ls: 12, le: 14, rs: 102, re: 58 },
          propRight: 'polaroid',
        }),
        makeChar({
          charId: 'miller',
          outfit: 'default',
          xNorm: 0.78,
          flip: true,
          expression: 'annoyed',
          posePreset: 'crossed',
          arms: { ls: -24, le: 104, rs: -24, re: 104 },
          propLeft: 'exam',
        }),
      ],
      overlay: {
        bubbleOn: true,
        bubbleText: "Wait—that timestamp is Lara's!",
        bubbleTail: 'center',
        commentOn: true,
        commentUser: '@zoe_news',
        commentLikes: '89.4K',
        commentText: 'CHLOE DROPPING RECEIPTS IN FRONT OF THE WHOLE HALL',
        compareOn: false,
        compareLeft: 'lara',
        compareRight: 'maya',
        compareMode: 'VS',
        compareLabelL: 'Day 30',
        compareLabelR: 'Day 1',
        pollOn: false,
        pollQuestion: 'Did Maya deserve that karma?',
        pollYes: 'YES (96%)',
        pollNo: 'NO (4%)',
      },
    }),
    makeSlide({
      days: 1,
      glowUp: 100,
      glowBadge: 'MAX',
      confidence: 100,
      confBadge: 'MAX',
      tag: 'GRADUATION DAY · GLOW-UP',
      background: 'graduation',
      tableMode: 'off',
      speaker: 'Lara',
      emotion: 'excited',
      dialogue:
        'Graduation day! Top of the class, glowing skin, and real friends. Should I forgive Maya or cut her off? Vote below!',
      duration: 5.4,
      effect: 'confetti',
      characters: [
        makeChar({
          charId: 'lara',
          outfit: 'gown',
          xNorm: 0.5,
          expression: 'happy',
          skinConditions: ['glassGlow'],
          facialOverlay: 'sparklingClean',
          posePreset: 'waving',
          arms: { ls: 45, le: 60, rs: 135, re: 35 },
          propLeft: 'diploma',
          propRight: 'gradCap',
        }),
      ],
      overlay: {
        bubbleOn: false,
        bubbleText: '',
        bubbleTail: 'center',
        commentOn: false,
        commentUser: '',
        commentLikes: '',
        commentText: '',
        compareOn: false,
        compareLeft: 'lara',
        compareRight: 'maya',
        compareMode: 'VS',
        compareLabelL: 'Day 30',
        compareLabelR: 'Day 1',
        pollOn: true,
        pollQuestion: 'Should Lara forgive Maya?',
        pollYes: 'NO WAY (93%)',
        pollNo: 'MAYBE (7%)',
      },
    }),
  ];
}
