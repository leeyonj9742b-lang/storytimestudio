import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const apiKey = (process.env.GEMINI_API_KEY || '').trim();

const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const audioAi = apiKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const ALLOWED_VOICES = new Set(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);

const app = express();
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(apiKey),
  });
});

app.post('/api/script/parse', async (req, res) => {
  try {
    const scriptText = typeof req.body?.script === 'string' ? req.body.script.trim() : '';
    if (!scriptText) {
      res.status(400).json({ error: 'Please paste a story script first.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured on the server.',
        fallback: true,
      });
      return;
    }

    const schema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          days: { type: 'integer' },
          glowUp: { type: 'integer' },
          confidence: { type: 'integer' },
          glowBadge: { type: 'string' },
          confBadge: { type: 'string' },
          tag: { type: 'string' },
          background: {
            type: 'string',
            enum: ['bedroom', 'vanity', 'cafe', 'lecture', 'hallway', 'graduation', 'sunburst'],
          },
          effect: {
            type: 'string',
            enum: ['none', 'shake', 'zoom', 'crack', 'sparkle', 'confetti'],
          },
          speaker: { type: 'string' },
          dialogue: { type: 'string' },
          emotion: {
            type: 'string',
            enum: ['auto', 'cheerful', 'excited', 'shocked', 'sad', 'sarcastic', 'confident'],
          },
          tableProp: { type: 'string' },
          characters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                charId: {
                  type: 'string',
                  enum: ['lara', 'maya', 'liam', 'chloe', 'miller', 'zoe'],
                },
                outfit: {
                  type: 'string',
                  enum: ['default', 'hoodie', 'sweater', 'dress', 'gown'],
                },
                expression: {
                  type: 'string',
                  enum: ['happy', 'shocked', 'suspicious', 'annoyed', 'thinking', 'sad', 'smirk'],
                },
                skinConditions: {
                  type: 'array',
                  items: {
                    type: 'string',
                    enum: ['acne', 'darkCircles', 'dull', 'glassGlow', 'coffeeStain'],
                  },
                },
                facialOverlay: {
                  type: 'string',
                  enum: ['none', 'creamDots', 'sheetMask', 'eyePatches', 'sparklingClean'],
                },
                posePreset: {
                  type: 'string',
                  enum: ['neutral', 'stop', 'crossed', 'thinking', 'waving', 'hips', 'shocked'],
                },
                propLeft: { type: 'string' },
                propRight: { type: 'string' },
                posture: { type: 'string', enum: ['standing', 'seated'] },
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

    const prompt = `Convert this vertical 9:16 animated storytime script into an ordered array of timeline slides.
Accurately map Days:, Glow-Up:, Confidence:, Tag:, Background:, Outfit:, Character(s): (max 3 per slide), Expression:, Skin Condition:, Props:, Effect:, and exact spoken dialogue after ":".
Use only these prop IDs: none, cleanser, moisturizer, serum, hairbrush, notebook, textbooks, laptop, usb, exam, campusId, phone, icedCoffee, spilledCoffee, tissueBox, giftBag, secretNote, diploma, gradCap, polaroid.
Infer fitting expressions, outfits, props, and postures if not explicitly stated. Keep spoken dialogue verbatim without prefixes.

Script:
${scriptText}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a storyboard parser for viral 2D flat-vector storytime shorts. Always return valid JSON matching the requested schema.',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
      generation_config: {
        thinking_level: 'low',
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('Empty JSON output returned by model.');
    }

    const slides = JSON.parse(rawText);
    res.json({ slides });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Script parsing failed.';
    console.error('[script/parse error]', err);
    res.status(502).json({ error: message, fallback: true });
  }
});

const MAX_VOICE_CACHE = 60;
const voiceResponseCache = new Map<string, { data: string; mimeType: string; voice: string }>();

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; statusCode?: number; code?: string; message?: string };
  if (e.status === 429 || e.statusCode === 429 || e.code === 'too_many_requests') return true;
  const msg = typeof e.message === 'string' ? e.message : '';
  return /429|rate limit|too_many_requests|quota/i.test(msg);
}

app.post('/api/voice/generate', async (req, res) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const rawTone =
      typeof req.body?.tone === 'string' ? req.body.tone.trim() : 'cheerful and relatable';
    const rawDirection =
      typeof req.body?.actingDirection === 'string' ? req.body.actingDirection.trim() : '';
    const requestedVoice = typeof req.body?.voice === 'string' ? req.body.voice.trim() : 'Zephyr';
    const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Zephyr';

    if (!text) {
      res.status(400).json({ error: 'Dialogue text is required.' });
      return;
    }

    if (!audioAi) {
      res.status(503).json({
        error: 'Gemini voice service is not configured on this server. Check Settings > Secrets.',
      });
      return;
    }

    const baseDirection =
      rawDirection ||
      `Speak in a lively, cheerful, relatable young woman's voice with a ${rawTone} delivery. Sound naturally excited on exclamation marks (!), soft and vulnerable on sad lines, and dramatic on plot twists or reveals.`;

    const cacheKey = `${voice}::${baseDirection}::${text}`;
    const cached = voiceResponseCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    // Use gemini-3.8-flash-lite-tts as the primary model for single-speaker narration
    // (lower latency and much higher quota than gemini-3.8-flash-tts, which is limited to 10/day on Free Tier).
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text' as const,
          text,
          annotations: [
            {
              type: 'speech_metadata' as const,
              style: baseDirection,
            },
          ],
        },
      ],
      response_format: { type: 'audio' as const },
      generation_config: {
        speech_config: [
          {
            language: 'en-US',
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('No audio data returned by voice model.');
    }

    const payload = {
      data: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      voice,
    };

    if (voiceResponseCache.size >= MAX_VOICE_CACHE) {
      const oldestKey = voiceResponseCache.keys().next().value;
      if (oldestKey) voiceResponseCache.delete(oldestKey);
    }
    voiceResponseCache.set(cacheKey, payload);

    res.json(payload);
  } catch (err: unknown) {
    if (isRateLimitError(err)) {
      const rawMsg = err instanceof Error ? err.message : 'Rate limit exceeded.';
      console.warn('[voice/generate] rate limit reached:', rawMsg);
      res.status(429).json({
        error:
          'Voice generation rate limit reached right now. Please wait a moment and try again, or export Video Only / Play Fullscreen.',
      });
      return;
    }
    const message = err instanceof Error ? err.message : 'Voice generation failed.';
    console.error('[voice/generate error]', message);
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Storytime Shorts Studio server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
