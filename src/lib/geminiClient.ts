import { STORAGE_API_KEY } from '../constants';
import type { ParsedSlideInput } from './localScriptParser';
import type { VoiceChoice } from '../types';

const GEMINI_REST_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export function getStoredGeminiApiKey(): string {
  try {
    return (localStorage.getItem(STORAGE_API_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredGeminiApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_API_KEY, trimmed);
    } else {
      localStorage.removeItem(STORAGE_API_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function parseScriptWithGeminiDirect(
  scriptText: string,
  apiKey: string
): Promise<ParsedSlideInput[]> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('MISSING_API_KEY');
  }

  const schema = {
    type: 'ARRAY',
    items: {
      type: 'OBJECT',
      properties: {
        days: { type: 'INTEGER' },
        glowUp: { type: 'INTEGER' },
        confidence: { type: 'INTEGER' },
        glowBadge: { type: 'STRING' },
        confBadge: { type: 'STRING' },
        tag: { type: 'STRING' },
        background: {
          type: 'STRING',
          enum: ['bedroom', 'vanity', 'cafe', 'lecture', 'hallway', 'graduation', 'sunburst'],
        },
        effect: {
          type: 'STRING',
          enum: ['none', 'shake', 'zoom', 'crack', 'sparkle', 'confetti'],
        },
        speaker: { type: 'STRING' },
        dialogue: { type: 'STRING' },
        emotion: {
          type: 'STRING',
          enum: ['auto', 'cheerful', 'excited', 'shocked', 'sad', 'sarcastic', 'confident'],
        },
        tableProp: { type: 'STRING' },
        characters: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              charId: {
                type: 'STRING',
                enum: ['lara', 'maya', 'liam', 'chloe', 'miller', 'zoe'],
              },
              outfit: {
                type: 'STRING',
                enum: ['default', 'hoodie', 'sweater', 'dress', 'gown'],
              },
              expression: {
                type: 'STRING',
                enum: ['happy', 'shocked', 'suspicious', 'annoyed', 'thinking', 'sad', 'smirk'],
              },
              skinConditions: {
                type: 'ARRAY',
                items: {
                  type: 'STRING',
                  enum: ['acne', 'darkCircles', 'dull', 'glassGlow', 'coffeeStain'],
                },
              },
              facialOverlay: {
                type: 'STRING',
                enum: ['none', 'creamDots', 'sheetMask', 'eyePatches', 'sparklingClean'],
              },
              posePreset: {
                type: 'STRING',
                enum: ['neutral', 'stop', 'crossed', 'thinking', 'waving', 'hips', 'shocked'],
              },
              propLeft: { type: 'STRING' },
              propRight: { type: 'STRING' },
              posture: { type: 'STRING', enum: ['standing', 'seated'] },
            },
            required: ['charId', 'outfit', 'expression'],
          },
        },
      },
      required: [
        'days',
        'glowUp',
        'confidence',
        'tag',
        'background',
        'effect',
        'speaker',
        'dialogue',
        'characters',
      ],
    },
  };

  const prompt = `Convert this vertical 9:16 animated storytime script into an ordered JSON array of timeline slides.
Accurately map Days:, Glow-Up:, Confidence:, Tag:, Background:, Outfit:, Character(s): (max 3 per slide), Expression:, Skin Condition:, Props:, Effect:, and exact spoken dialogue after ":".
Use only these prop IDs: none, cleanser, moisturizer, serum, hairbrush, notebook, textbooks, laptop, usb, exam, campusId, phone, icedCoffee, spilledCoffee, tissueBox, giftBag, secretNote, diploma, gradCap, polaroid.
Infer fitting expressions, outfits, props, and postures if not explicitly stated. Keep spoken dialogue verbatim without prefixes.

Script:
${scriptText}`;

  const url = `${GEMINI_REST_BASE}/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: 'You are a storyboard parser for viral 2D flat-vector storytime shorts. Return only valid JSON matching the requested schema.',
          },
        ],
      },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    }),
  });

  const data = await resp.json().catch(() => null);
  if (!resp.ok) {
    const msg = data?.error?.message || `Gemini request failed (${resp.status}).`;
    throw new Error(msg);
  }

  const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Empty JSON output returned by Gemini.');
  }

  const parsed = JSON.parse(rawText);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Gemini returned no slides.');
  }

  return parsed as ParsedSlideInput[];
}

export interface DirectVoiceResult {
  data: string;
  mimeType: string;
  voice: VoiceChoice;
}

export async function generateVoiceWithGeminiDirect(options: {
  text: string;
  actingDirection: string;
  voice: VoiceChoice;
  apiKey: string;
}): Promise<DirectVoiceResult> {
  const cleanKey = options.apiKey.trim();
  if (!cleanKey) {
    throw new Error('MISSING_API_KEY');
  }

  const url = `${GEMINI_REST_BASE}/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(cleanKey)}`;
  const promptText = `${options.actingDirection}\nRead the following line naturally with zero extra words:\n"${options.text.trim()}"`;

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: options.voice,
            },
          },
        },
      },
    }),
  });

  const json = await resp.json().catch(() => null);
  if (!resp.ok) {
    const errMsg = json?.error?.message || `Gemini audio failed (${resp.status}).`;
    const error = new Error(errMsg) as Error & { status?: number };
    error.status = resp.status;
    throw error;
  }

  const parts = json?.candidates?.[0]?.content?.parts || [];
  const audioPart = parts.find(
    (p: { inlineData?: { data?: string; mimeType?: string } }) => p?.inlineData?.data
  );

  if (!audioPart?.inlineData?.data) {
    throw new Error('No audio returned by Gemini.');
  }

  return {
    data: audioPart.inlineData.data,
    mimeType: audioPart.inlineData.mimeType || 'audio/L16;rate=24000',
    voice: options.voice,
  };
}
