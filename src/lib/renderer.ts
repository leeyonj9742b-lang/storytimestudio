import { CANVAS_H, CANVAS_W, CHARACTERS, OUTLINE } from '../constants';
import type {
  BackgroundId,
  CharacterId,
  CharacterProfile,
  EffectId,
  ExpressionId,
  FacialOverlayId,
  OutfitId,
  PropId,
  StageCharacter,
  StorySlide,
} from '../types';
import { audioBufferCache } from './audio';

export const customImageCache: Record<string, HTMLImageElement> = {};

export interface RenderOptions {
  showSelection?: boolean;
  activeCharIdx?: number;
  isSpeaking?: boolean;
}

function roundRectPath(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

/** Adds a closed rotated ellipse subpath with exact start point so Canvas never draws a stray connecting segment. */
function addClosedEllipseSubpath(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot = 0
) {
  const sx = cx + rx * Math.cos(rot);
  const sy = cy + rx * Math.sin(rot);
  c.moveTo(sx, sy);
  c.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  c.closePath();
}

function drawTaperedLimb(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number,
  fill: string,
  shadeColor?: string,
  stroke = OUTLINE,
  lineWidth = 5.5
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);

  c.save();
  c.translate(x1, y1);
  c.rotate(ang);

  c.beginPath();
  c.arc(0, 0, r1, Math.PI * 0.5, Math.PI * 1.5);
  c.lineTo(len, -r2);
  c.arc(len, 0, r2, -Math.PI * 0.5, Math.PI * 0.5);
  c.closePath();

  c.fillStyle = fill;
  c.fill();

  if (shadeColor) {
    c.save();
    c.clip();
    c.fillStyle = shadeColor;
    c.beginPath();
    c.moveTo(-r1, r1 * 0.18);
    c.lineTo(len + r2, r2 * 0.25);
    c.lineTo(len + r2, r1 + 20);
    c.lineTo(-r1, r1 + 20);
    c.closePath();
    c.fill();
    c.restore();
  }

  c.lineWidth = lineWidth;
  c.strokeStyle = stroke;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
  c.restore();
}

export function renderSlideToContext(
  c: CanvasRenderingContext2D,
  slide: StorySlide,
  tInSlide: number,
  opts: RenderOptions = {}
): void {
  const { showSelection = false, activeCharIdx = 0, isSpeaking = false } = opts;

  c.save();
  c.clearRect(0, 0, CANVAS_W, CANVAS_H);

  let camScale = 1;
  let camX = 0;
  let camY = 0;
  if (slide.effect === 'shake' && tInSlide < 0.78) {
    const decay = 1 - tInSlide / 0.78;
    camX = Math.sin(tInSlide * 68) * 22 * decay;
    camY = Math.cos(tInSlide * 54) * 16 * decay;
  } else if (slide.effect === 'zoom' && tInSlide < 0.9) {
    const p = tInSlide / 0.9;
    camScale = 1 + 0.13 * Math.sin(p * Math.PI) * (1 - p * 0.35);
  }

  c.translate(CANVAS_W / 2 + camX, CANVAS_H / 2 + camY);
  c.scale(camScale, camScale);
  c.translate(-CANVAS_W / 2, -CANVAS_H / 2);

  // 1. Background
  drawBackground(c, slide.background, tInSlide);

  const autoTable = ['vanity', 'cafe', 'lecture'].includes(slide.background);
  const showTable = slide.tableMode === 'on' || (slide.tableMode === 'auto' && autoTable);

  // 2. Webtoon Characters
  slide.characters.forEach((ch, idx) => {
    const isCharSpeaking =
      isSpeaking &&
      slide.dialogue.trim().length > 0 &&
      (CHARACTERS[ch.charId]?.name.toLowerCase() === slide.speaker.trim().toLowerCase() ||
        (idx === 0 &&
          !slide.characters.some(
            (other) =>
              CHARACTERS[other.charId]?.name.toLowerCase() === slide.speaker.trim().toLowerCase()
          )));
    drawCharacter(c, ch, tInSlide, {
      isSelected: showSelection && idx === activeCharIdx,
      isSpeaking: isCharSpeaking,
      hasForegroundTable: showTable,
    });
  });

  // 3. Foreground Table & Prop
  if (showTable) {
    drawForegroundTable(c, slide.background, slide.tableProp);
  }

  // 4. Screen FX Overlays
  drawScreenEffect(c, slide.effect, tInSlide);

  c.restore();

  // 5. Top Story HUD
  if (slide.hudVisible) {
    drawTopStoryHud(c, slide, tInSlide);
  }

  // 6. Overlays
  drawOverlays(c, slide);

  // 7. Word-by-Word Pop-Up Captions
  if (slide.captionsOn && slide.dialogue.trim()) {
    drawWordCaptions(c, slide, tInSlide);
  }
}

/* ============================================================================
   BACKGROUNDS & FOREGROUND FURNITURE
============================================================================ */
function drawBackground(c: CanvasRenderingContext2D, bg: BackgroundId, t: number) {
  c.save();
  c.lineWidth = 5.5;
  c.strokeStyle = OUTLINE;

  if (bg === 'bedroom') {
    const g = c.createLinearGradient(0, 0, 0, CANVAS_H);
    g.addColorStop(0, '#FDF1F4');
    g.addColorStop(0.68, '#F6DAE2');
    g.addColorStop(1, '#EAC4CE');
    c.fillStyle = g;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    c.fillStyle = 'rgba(255,255,255,0.42)';
    for (let y = 320; y < 1420; y += 92) {
      for (let x = 48; x < CANVAS_W; x += 92) {
        c.beginPath();
        c.arc(x + ((y / 92) % 2) * 46, y, 4.5, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Window with sky & soft clouds
    c.fillStyle = '#C8E6FA';
    roundRectPath(c, 96, 376, 368, 430, 22);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.88)';
    c.beginPath();
    c.ellipse(210, 495, 56, 26, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(245, 480, 42, 24, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(365, 565, 52, 22, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#FFF9FA';
    c.lineWidth = 12;
    roundRectPath(c, 96, 376, 368, 430, 22);
    c.stroke();
    c.strokeStyle = OUTLINE;
    c.lineWidth = 5.5;
    roundRectPath(c, 96, 376, 368, 430, 22);
    c.stroke();
    c.beginPath();
    c.moveTo(280, 376);
    c.lineTo(280, 806);
    c.moveTo(96, 591);
    c.lineTo(464, 591);
    c.stroke();

    // Soft blush curtains
    c.fillStyle = '#E8A3A8';
    roundRectPath(c, 62, 360, 86, 480, 24);
    c.fill();
    c.stroke();
    roundRectPath(c, 412, 360, 86, 480, 24);
    c.fill();
    c.stroke();
    drawTaperedLimb(c, 46, 355, 514, 355, 9, 9, '#C49A74', undefined, OUTLINE, 5);

    // Framed poster
    c.fillStyle = '#FFFDF9';
    roundRectPath(c, 610, 420, 208, 252, 16);
    c.fill();
    c.stroke();
    c.fillStyle = '#F7DFE4';
    roundRectPath(c, 632, 442, 164, 208, 10);
    c.fill();
    c.fillStyle = '#D97D6E';
    c.beginPath();
    c.arc(714, 535, 40, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#3D281E';
    c.font = '800 21px "Plus Jakarta Sans", sans-serif';
    c.textAlign = 'center';
    c.fillText('GLOW UP', 714, 618);
    c.textAlign = 'left';

    // Warm string lights
    c.strokeStyle = '#6B4D3E';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(500, 310);
    c.quadraticCurveTo(780, 390, 1080, 315);
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const fx = 555 + i * 86;
      const fy = 330 + Math.sin((i / 5) * Math.PI) * 32;
      c.fillStyle = 'rgba(255,244,185,0.45)';
      c.beginPath();
      c.arc(fx, fy, 18, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#FFF8CC';
      c.beginPath();
      c.arc(fx, fy, 8, 0, Math.PI * 2);
      c.fill();
    }

    // Floor & bed
    c.fillStyle = '#DEC0A8';
    c.fillRect(0, 1455, CANVAS_W, 465);
    c.strokeStyle = OUTLINE;
    c.lineWidth = 5.5;
    c.beginPath();
    c.moveTo(0, 1455);
    c.lineTo(CANVAS_W, 1455);
    c.stroke();
    c.fillStyle = '#C998A2';
    roundRectPath(c, 580, 1070, 460, 420, 30);
    c.fill();
    c.stroke();
    c.fillStyle = '#FFFDFB';
    roundRectPath(c, 622, 1170, 376, 290, 22);
    c.fill();
    c.stroke();
    c.fillStyle = '#EBB9BD';
    roundRectPath(c, 622, 1280, 376, 180, 18);
    c.fill();
    c.stroke();
  } else if (bg === 'vanity') {
    const g = c.createLinearGradient(0, 0, 0, CANVAS_H);
    g.addColorStop(0, '#FDF5F2');
    g.addColorStop(1, '#F1DCE0');
    c.fillStyle = g;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    c.fillStyle = 'rgba(255,255,255,0.5)';
    for (let x = 0; x < CANVAS_W; x += 120) c.fillRect(x, 0, 58, CANVAS_H);

    // Hollywood Vanity Mirror
    c.fillStyle = '#FAEAEF';
    roundRectPath(c, 180, 340, 720, 910, 48);
    c.fill();
    c.stroke();
    const mg = c.createLinearGradient(230, 390, 850, 1200);
    mg.addColorStop(0, '#E6F4FB');
    mg.addColorStop(0.55, '#D2EAF6');
    mg.addColorStop(1, '#E2F2FA');
    c.fillStyle = mg;
    roundRectPath(c, 232, 392, 616, 806, 30);
    c.fill();
    c.stroke();

    c.strokeStyle = 'rgba(255,255,255,0.78)';
    c.lineWidth = 18;
    c.beginPath();
    c.moveTo(290, 540);
    c.lineTo(440, 396);
    c.moveTo(290, 660);
    c.lineTo(560, 396);
    c.stroke();

    c.strokeStyle = OUTLINE;
    c.lineWidth = 4;
    for (let y = 408; y <= 1170; y += 126) {
      [206, 874].forEach((bx) => {
        c.fillStyle = 'rgba(255, 244, 182, 0.42)';
        c.beginPath();
        c.arc(bx, y, 28, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#FFF9CB';
        c.beginPath();
        c.arc(bx, y, 18, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      });
    }
  } else if (bg === 'cafe') {
    const g = c.createLinearGradient(0, 0, 0, CANVAS_H);
    g.addColorStop(0, '#F8EBDC');
    g.addColorStop(1, '#E6CCA9');
    c.fillStyle = g;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    c.fillStyle = '#CFA988';
    c.fillRect(0, 1020, CANVAS_W, 900);
    c.beginPath();
    c.moveTo(0, 1020);
    c.lineTo(CANVAS_W, 1020);
    c.stroke();

    c.fillStyle = '#332F35';
    roundRectPath(c, 82, 370, 434, 290, 20);
    c.fill();
    c.lineWidth = 10;
    c.strokeStyle = '#9D734F';
    c.stroke();
    c.lineWidth = 5;
    c.strokeStyle = OUTLINE;
    c.stroke();

    c.fillStyle = '#F5DC9B';
    c.font = '800 32px "Plus Jakarta Sans", sans-serif';
    c.fillText('CAMPUS BREW', 132, 436);
    c.fillStyle = '#FAF5EF';
    c.font = '600 23px "DM Sans", sans-serif';
    c.fillText('Iced Matcha        $4.50', 132, 495);
    c.fillText('Caramel Latte      $4.00', 132, 540);
    c.fillText('Vanilla Oat Cold   $4.75', 132, 585);

    c.fillStyle = '#D1EAF8';
    roundRectPath(c, 576, 360, 428, 620, 26);
    c.fill();
    c.fillStyle = '#9FBFA2';
    c.fillRect(580, 790, 420, 186);
    c.fillStyle = '#7FA38D';
    c.beginPath();
    c.arc(680, 790, 72, Math.PI, 0);
    c.arc(845, 790, 88, Math.PI, 0);
    c.fill();
    c.strokeStyle = OUTLINE;
    c.lineWidth = 6;
    roundRectPath(c, 576, 360, 428, 620, 26);
    c.stroke();

    [280, 795].forEach((lx) => {
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(lx, 0);
      c.lineTo(lx, 285);
      c.stroke();
      c.fillStyle = 'rgba(255, 228, 165, 0.24)';
      c.beginPath();
      c.moveTo(lx - 45, 325);
      c.lineTo(lx + 45, 325);
      c.lineTo(lx + 165, 760);
      c.lineTo(lx - 165, 760);
      c.closePath();
      c.fill();
      c.fillStyle = '#E6A274';
      c.beginPath();
      c.arc(lx, 322, 56, Math.PI, 0);
      c.closePath();
      c.fill();
      c.stroke();
    });
  } else if (bg === 'lecture') {
    c.fillStyle = '#F2EFEA';
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    c.fillStyle = '#3B6352';
    roundRectPath(c, 68, 360, 944, 570, 18);
    c.fill();
    c.lineWidth = 14;
    c.strokeStyle = '#9D734F';
    c.stroke();
    c.lineWidth = 5;
    c.strokeStyle = OUTLINE;
    c.stroke();

    c.fillStyle = 'rgba(250,247,242,0.92)';
    c.textAlign = 'center';
    c.font = '800 38px "Plus Jakarta Sans", sans-serif';
    c.fillText('SENIOR CAPSTONE · FINALS', 540, 456);
    c.font = '500 26px "JetBrains Mono", monospace';
    c.fillText('Original Work Only  |  Rubric: 100%', 540, 526);
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(190, 568);
    c.lineTo(890, 568);
    c.stroke();
    c.textAlign = 'left';

    c.fillStyle = '#DED8CE';
    c.fillRect(0, 1080, CANVAS_W, 840);
    c.strokeStyle = OUTLINE;
    c.lineWidth = 5.5;
    c.beginPath();
    c.moveTo(0, 1080);
    c.lineTo(CANVAS_W, 1080);
    c.stroke();
  } else if (bg === 'hallway') {
    c.fillStyle = '#F7F2EA';
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const colors = ['#92AFC4', '#84A2B8'];
    for (let i = 0; i < 6; i++) {
      const lx = 36 + i * 168;
      c.fillStyle = colors[i % 2];
      roundRectPath(c, lx, 440, 160, 980, 10);
      c.fill();
      c.stroke();
      c.fillStyle = '#607B8E';
      c.fillRect(lx + 28, 492, 104, 14);
      c.fillRect(lx + 28, 520, 104, 14);
      c.fillRect(lx + 28, 548, 104, 14);
      c.fillStyle = '#F2CE7E';
      c.beginPath();
      c.arc(lx + 132, 920, 11, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }

    c.fillStyle = '#E2D6C5';
    c.fillRect(0, 1420, CANVAS_W, 500);
    c.beginPath();
    c.moveTo(0, 1420);
    c.lineTo(CANVAS_W, 1420);
    c.stroke();
    c.strokeStyle = 'rgba(61,40,30,0.12)';
    c.lineWidth = 3;
    for (let x = -200; x <= CANVAS_W + 200; x += 220) {
      c.beginPath();
      c.moveTo(540 + (x - 540) * 0.45, 1420);
      c.lineTo(x, CANVAS_H);
      c.stroke();
    }
  } else if (bg === 'graduation') {
    const g = c.createLinearGradient(0, 0, 0, CANVAS_H);
    g.addColorStop(0, '#362B45');
    g.addColorStop(0.62, '#5D486E');
    g.addColorStop(1, '#2B2237');
    c.fillStyle = g;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    c.fillStyle = 'rgba(255, 240, 195, 0.12)';
    c.beginPath();
    c.moveTo(220, 0);
    c.lineTo(420, 0);
    c.lineTo(680, 1520);
    c.lineTo(220, 1520);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(660, 0);
    c.lineTo(860, 0);
    c.lineTo(860, 1520);
    c.lineTo(400, 1520);
    c.closePath();
    c.fill();

    c.fillStyle = '#A84858';
    roundRectPath(c, -24, 0, 210, 1520, 44);
    c.fill();
    c.stroke();
    roundRectPath(c, 894, 0, 210, 1520, 44);
    c.fill();
    c.stroke();

    c.fillStyle = '#F2CE7E';
    roundRectPath(c, 185, 390, 710, 145, 24);
    c.fill();
    c.stroke();
    c.fillStyle = '#3D281E';
    c.font = '800 54px "Plus Jakarta Sans", sans-serif';
    c.textAlign = 'center';
    c.fillText('CLASS OF 2026', 540, 480);
    c.textAlign = 'left';

    c.fillStyle = '#B0825D';
    c.fillRect(0, 1480, CANVAS_W, 440);
    c.beginPath();
    c.moveTo(0, 1480);
    c.lineTo(CANVAS_W, 1480);
    c.stroke();
  } else if (bg === 'sunburst') {
    c.fillStyle = '#F5C4C4';
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);
    c.save();
    c.translate(CANVAS_W / 2, CANVAS_H * 0.48);
    c.rotate(t * 0.14);
    c.fillStyle = '#FCE1E0';
    for (let i = 0; i < 16; i++) {
      c.rotate((Math.PI * 2) / 16);
      if (i % 2 === 0) {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(-150, -1550);
        c.lineTo(150, -1550);
        c.closePath();
        c.fill();
      }
    }
    c.restore();
  }

  c.restore();
}

function drawForegroundTable(
  c: CanvasRenderingContext2D,
  bg: BackgroundId,
  tableProp: PropId
) {
  c.save();
  c.lineWidth = 6;
  c.strokeStyle = OUTLINE;
  const tableY = 1380;
  let topCol = '#D8B18B';
  let frontCol = '#BA8F67';
  if (bg === 'vanity') {
    topCol = '#FFF8F6';
    frontCol = '#EFE2DF';
  } else if (bg === 'cafe') {
    topCol = '#C8976B';
    frontCol = '#A6754B';
  }

  c.fillStyle = topCol;
  roundRectPath(c, -20, tableY, CANVAS_W + 40, 88, 16);
  c.fill();
  c.stroke();
  c.fillStyle = frontCol;
  c.fillRect(-20, tableY + 84, CANVAS_W + 40, 500);
  c.strokeRect(-20, tableY + 84, CANVAS_W + 40, 500);

  if (tableProp && tableProp !== 'none') {
    drawProp(c, tableProp, 540, tableY + 12, 1.38, 0);
  }
  c.restore();
}

/* ============================================================================
   SLEEK WEBTOON / ANIMATED SHORT CHARACTER ENGINE
============================================================================ */
function drawHeadSilhouettePath(c: CanvasRenderingContext2D, isMasculine = false) {
  // Natural sculpted Webtoon jawline with soft chin taper
  const hw = isMasculine ? 116 : 112;
  const jawX = isMasculine ? 94 : 84;
  const chinY = isMasculine ? 132 : 126;

  c.beginPath();
  c.moveTo(0, -138);
  c.bezierCurveTo(hw * 0.92, -138, hw * 1.06, -68, hw * 0.98, 6);
  c.bezierCurveTo(hw * 0.94, 62, jawX * 0.88, 102, 18, chinY - 2);
  c.quadraticCurveTo(0, chinY + 6, -18, chinY - 2);
  c.bezierCurveTo(-jawX * 0.88, 102, -hw * 0.94, 62, -hw * 0.98, 6);
  c.bezierCurveTo(-hw * 1.06, -68, -hw * 0.92, -138, 0, -138);
  c.closePath();
}

function drawCharacter(
  c: CanvasRenderingContext2D,
  ch: StageCharacter,
  t: number,
  opts: { isSelected: boolean; isSpeaking: boolean; hasForegroundTable: boolean }
) {
  const { isSelected, isSpeaking, hasForegroundTable } = opts;
  const profile = CHARACTERS[ch.charId] || CHARACTERS.lara;
  const isMasc = ch.charId === 'liam' || ch.charId === 'miller';

  const cx = ch.xNorm * CANVAS_W;
  const baseY = ch.posture === 'seated' ? 1480 : 1460;
  const breath = Math.sin(t * 2.4 + cx * 0.01) * 3.4;

  // Custom PNG Upload
  if (ch.charId === 'custom' && ch.customImgKey && customImageCache[ch.customImgKey]) {
    const img = customImageCache[ch.customImgKey];
    c.save();
    c.translate(cx, baseY - 460 * ch.scale + breath);
    if (ch.flip) c.scale(-1, 1);
    const h = 940 * ch.scale;
    const w = (img.width / img.height) * h;
    c.drawImage(img, -w / 2, -h / 2, w, h);
    c.restore();
    if (isSelected) drawSelectionBrackets(c, cx, baseY - 430 * ch.scale, ch.scale);
    return;
  }

  c.save();
  c.translate(cx, baseY + breath);
  c.scale(ch.scale * (ch.flip ? -1 : 1), ch.scale);

  // Subtle chair back when seated without foreground table
  if (ch.posture === 'seated' && !hasForegroundTable) {
    c.fillStyle = '#B89172';
    c.lineWidth = 5.5;
    c.strokeStyle = OUTLINE;
    roundRectPath(c, -124, -430, 248, 286, 26);
    c.fill();
    c.stroke();
  }

  const skinColor = ch.skinConditions.includes('dull') ? '#D6B8A6' : profile.skin;
  const outfit: OutfitId =
    ch.outfit === 'default' && ch.charId === 'lara' ? 'hoodie' : ch.outfit;

  // 1. Hair back layer (flowing silhouettes & curls)
  drawWebtoonHairBack(c, ch.charId, outfit, profile);

  // 2. Lower body / sculpted legs
  drawWebtoonLegs(c, ch, outfit, profile, skinColor, isMasc);

  // 3. Sculpted natural torso & tailored outfit
  drawWebtoonTorso(c, ch, outfit, profile, skinColor, isMasc);

  // 4. Tapered slender neck + clipped chin drop shadow
  const neckW = isMasc ? 31 : 23;
  const buildNeckPath = () => {
    c.beginPath();
    c.moveTo(-neckW, -578);
    c.lineTo(neckW, -578);
    c.quadraticCurveTo(neckW + 3, -530, neckW + 10, -496);
    c.quadraticCurveTo(0, -482, -neckW - 10, -496);
    c.quadraticCurveTo(-neckW - 3, -530, -neckW, -578);
    c.closePath();
  };
  c.save();
  buildNeckPath();
  c.fillStyle = skinColor;
  c.fill();
  c.save();
  buildNeckPath();
  c.clip();
  c.fillStyle = profile.skinShade;
  c.beginPath();
  c.moveTo(-neckW - 6, -578);
  c.lineTo(neckW + 6, -578);
  c.lineTo(neckW + 8, -535);
  c.quadraticCurveTo(0, -512, -neckW - 8, -535);
  c.closePath();
  c.fill();
  c.restore();
  buildNeckPath();
  c.lineWidth = 5.5;
  c.strokeStyle = OUTLINE;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
  c.restore();

  // 5. Head & Facial Architecture
  c.save();
  c.translate(0, -688);

  // Ears with clipped inner curves & dainty jewelry
  [-108, 108].forEach((ex, sideIdx) => {
    const sign = sideIdx === 0 ? -1 : 1;
    c.save();
    c.beginPath();
    c.ellipse(ex, 16, 17, 26, sign * 0.14, 0, Math.PI * 2);
    c.closePath();
    c.fillStyle = skinColor;
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = profile.skinShade;
    c.lineWidth = 3.5;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.arc(ex - sign * 3, 16, 9, Math.PI * 0.35, Math.PI * 1.35);
    c.stroke();
    c.restore();
    c.lineWidth = 5;
    c.strokeStyle = OUTLINE;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    c.ellipse(ex, 16, 17, 26, sign * 0.14, 0, Math.PI * 2);
    c.closePath();
    c.stroke();

    // Earrings for Maya / Zoe / Lara Glow-Up Dress
    if (ch.charId === 'maya' || ch.charId === 'zoe' || outfit === 'dress') {
      c.strokeStyle = '#E8B962';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(ex + sign * 2, 46, ch.charId === 'maya' ? 10 : 6.5, 0, Math.PI * 2);
      c.closePath();
      c.stroke();
    }
    c.restore();
  });

  // Head Base
  drawHeadSilhouettePath(c, isMasc);
  c.fillStyle = skinColor;
  c.fill();

  // Clip ALL interior face shading, blush, freckles, skin conditions & masks strictly inside head outline
  c.save();
  drawHeadSilhouettePath(c, isMasc);
  c.clip();

  // Subtle side-cheek cel shadow & forehead hair shadow
  c.fillStyle = profile.skinShade;
  c.globalAlpha = 0.28;
  c.beginPath();
  c.ellipse(98, 22, 52, 140, 0.1, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 0.22;
  c.beginPath();
  c.ellipse(0, -108, 128, 60, 0, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;

  // Soft watercolor cheek blush gradient
  const blushAlpha = ch.skinConditions.includes('glassGlow') ? 0.44 : 0.28;
  [-64, 64].forEach((bx) => {
    const bg = c.createRadialGradient(bx, 34, 4, bx, 34, 34);
    bg.addColorStop(0, `rgba(232, 122, 132, ${blushAlpha})`);
    bg.addColorStop(1, 'rgba(232, 122, 132, 0)');
    c.fillStyle = bg;
    c.beginPath();
    c.ellipse(bx, 34, 34, 18, 0, 0, Math.PI * 2);
    c.fill();
  });

  // Skin condition toggles (clipped strictly inside jawline)
  drawSkinConditionsOnFace(c, ch);

  // Delicate freckles for Maya
  if (profile.freckles) {
    c.fillStyle = '#B86E52';
    [
      [-68, 24],
      [-54, 31],
      [-62, 39],
      [-46, 26],
      [68, 24],
      [54, 31],
      [62, 39],
      [46, 26],
    ].forEach(([fx, fy]) => {
      c.beginPath();
      c.arc(fx, fy, 2.3, 0, Math.PI * 2);
      c.fill();
    });
  }

  // Interior skincare overlays (clipped inside face)
  if (ch.facialOverlay !== 'sparklingClean') {
    drawFacialOverlay(c, ch.facialOverlay, t);
  }
  c.restore();

  // Crisp closed head outline on top of all clipped interior layers
  drawHeadSilhouettePath(c, isMasc);
  c.lineWidth = 5.5;
  c.strokeStyle = OUTLINE;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();

  // Ambient sparkles intentionally float around the face
  if (ch.facialOverlay === 'sparklingClean') {
    drawFacialOverlay(c, ch.facialOverlay, t);
  }

  // Webtoon Eyes, Brows, Nose, Lip shading, Glasses
  const blink = t % 4.1 > 3.96;
  drawWebtoonExpression(c, ch.expression, profile, skinColor, blink, isSpeaking, t, isMasc);

  // Layered Front Bangs + clipped glossy hair ribbon highlight
  drawWebtoonHairFront(c, ch.charId, outfit, profile);

  if (outfit === 'gown' && ch.propRight !== 'gradCap' && ch.propLeft !== 'gradCap') {
    drawGradCapOnHead(c);
  }
  c.restore();

  // 6. Clean Jointed FK Arms with Tapered Sleeves & Sculpted Hands
  const shoulderX = isMasc ? 94 : 78;
  const sleeveCol = getSleeveColor(outfit, profile);
  const sleeveShade = 'rgba(45, 32, 26, 0.14)';
  const skinShade = 'rgba(180, 120, 92, 0.22)';

  drawWebtoonArm(
    c,
    -shoulderX,
    -472,
    ch.arms.ls,
    ch.arms.le,
    -1,
    skinColor,
    skinShade,
    sleeveCol,
    sleeveShade,
    ch.flip ? ch.propRight : ch.propLeft
  );
  drawWebtoonArm(
    c,
    shoulderX,
    -472,
    ch.arms.rs,
    ch.arms.re,
    1,
    skinColor,
    skinShade,
    sleeveCol,
    sleeveShade,
    ch.flip ? ch.propLeft : ch.propRight
  );

  c.restore();

  if (isSelected) {
    drawSelectionBrackets(c, cx, baseY - 430 * ch.scale, ch.scale);
  }
}

function drawSelectionBrackets(c: CanvasRenderingContext2D, x: number, y: number, sc: number) {
  const w = 172 * sc;
  const h = 420 * sc;
  const l = 36;
  c.save();
  c.strokeStyle = '#D97D6E';
  c.lineWidth = 6;
  c.lineCap = 'round';
  const corners = [
    [x - w, y - h, 1, 1],
    [x + w, y - h, -1, 1],
    [x - w, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ];
  corners.forEach(([cx, cy, dx, dy]) => {
    c.beginPath();
    c.moveTo(cx + dx * l, cy);
    c.lineTo(cx, cy);
    c.lineTo(cx, cy + dy * l);
    c.stroke();
  });
  c.restore();
}

function getSleeveColor(outfit: OutfitId, profile: CharacterProfile): string {
  if (outfit === 'hoodie') return '#A4ACB6';
  if (outfit === 'sweater') return '#F6ECE0';
  if (outfit === 'dress') return '#DF7F7E';
  if (outfit === 'gown') return '#2E3148';
  return profile.topColor;
}

function drawWebtoonLegs(
  c: CanvasRenderingContext2D,
  ch: StageCharacter,
  outfit: OutfitId,
  profile: CharacterProfile,
  skinColor: string,
  isMasc: boolean
) {
  c.save();
  c.lineWidth = 5.5;
  c.strokeStyle = OUTLINE;
  const isSeated = ch.posture === 'seated';
  const legLen = isSeated ? 168 : 330;
  let col = profile.bottomColor;
  if (outfit === 'hoodie') col = '#44506B';
  else if (outfit === 'sweater') col = '#537BA8';
  else if (outfit === 'dress') col = '#DF7F7E';
  else if (outfit === 'gown') col = '#2E3148';

  if (outfit === 'dress' || outfit === 'gown') {
    const spread = outfit === 'gown' ? 132 : 124;
    const buildSkirtPath = () => {
      c.beginPath();
      c.moveTo(-66, -245);
      c.lineTo(66, -245);
      c.quadraticCurveTo(spread * 0.92, -110, spread, -220 + legLen);
      c.quadraticCurveTo(0, -196 + legLen, -spread, -220 + legLen);
      c.quadraticCurveTo(-spread * 0.92, -110, -66, -245);
      c.closePath();
    };

    if (!isSeated && outfit === 'dress') {
      drawTaperedLimb(c, -40, -210 + legLen, -40, -108 + legLen, 22, 17, skinColor, 'rgba(180,120,92,0.16)');
      drawTaperedLimb(c, 40, -210 + legLen, 40, -108 + legLen, 22, 17, skinColor, 'rgba(180,120,92,0.16)');
    }

    buildSkirtPath();
    c.fillStyle = col;
    c.fill();

    // Clip pleat fold lines strictly inside the skirt outline
    c.save();
    c.clip();
    c.strokeStyle = 'rgba(45, 32, 26, 0.18)';
    c.lineWidth = 4;
    c.lineCap = 'round';
    [-42, 0, 42].forEach((px) => {
      c.beginPath();
      c.moveTo(px * 0.65, -242);
      c.lineTo(px * 1.38, -200 + legLen);
      c.stroke();
    });
    // Subtle side hem cel shadow
    c.fillStyle = 'rgba(45, 32, 26, 0.12)';
    c.fillRect(spread * 0.45, -250, spread, legLen + 60);
    c.restore();

    // Re-trace the closed skirt silhouette so the outer #3D281E outline wraps cleanly
    buildSkirtPath();
    c.strokeStyle = OUTLINE;
    c.lineWidth = 5.5;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke();
  } else {
    const lw1 = isMasc ? 34 : 30;
    const lw2 = isMasc ? 26 : 22;
    const hipX = isMasc ? 46 : 40;
    drawTaperedLimb(c, -hipX, -225, -hipX - 4, -220 + legLen, lw1, lw2, col, 'rgba(20,18,24,0.16)');
    drawTaperedLimb(c, hipX, -225, hipX + 4, -220 + legLen, lw1, lw2, col, 'rgba(20,18,24,0.16)');
  }
  c.restore();
}

function drawWebtoonTorso(
  c: CanvasRenderingContext2D,
  ch: StageCharacter,
  outfit: OutfitId,
  profile: CharacterProfile,
  skinColor: string,
  isMasc: boolean
) {
  c.save();
  c.lineWidth = 5.5;
  c.strokeStyle = OUTLINE;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const topCol = getSleeveColor(outfit, profile);

  // Stylized natural sloped-shoulder Webtoon silhouette
  const shW = isMasc ? 102 : 84;
  const waistW = isMasc ? 84 : 62;
  const hipW = isMasc ? 88 : 76;

  const buildTorsoPath = () => {
    c.beginPath();
    c.moveTo(-26, -508);
    c.quadraticCurveTo(-shW * 0.78, -504, -shW, -468);
    c.quadraticCurveTo(-shW * 0.92, -370, -waistW, -295);
    c.quadraticCurveTo(-hipW * 1.02, -245, -hipW, -212);
    c.quadraticCurveTo(0, -196, hipW, -212);
    c.quadraticCurveTo(hipW * 1.02, -245, waistW, -295);
    c.quadraticCurveTo(shW * 0.92, -370, shW, -468);
    c.quadraticCurveTo(shW * 0.78, -504, 26, -508);
    c.closePath();
  };

  buildTorsoPath();
  c.fillStyle = topCol;
  c.fill();

  // Clip ALL outfit details, seams, ribs, ribbons, stains & cel shading STRICTLY inside torso outline
  c.save();
  buildTorsoPath();
  c.clip();

  // Subtle side shading for depth
  c.fillStyle = 'rgba(45, 32, 26, 0.1)';
  c.fillRect(waistW - 22, -520, 90, 340);

  if (outfit === 'hoodie') {
    // Drawstrings with cream aglets
    c.strokeStyle = '#F7F4F0';
    c.lineWidth = 4.5;
    c.beginPath();
    c.moveTo(-18, -482);
    c.quadraticCurveTo(-22, -430, -16, -396);
    c.moveTo(18, -482);
    c.quadraticCurveTo(22, -430, 16, -396);
    c.stroke();
    // Kangaroo pocket
    c.fillStyle = '#929BA6';
    c.strokeStyle = OUTLINE;
    c.lineWidth = 4.5;
    roundRectPath(c, -52, -310, 104, 72, 18);
    c.fill();
    c.stroke();
  } else if (outfit === 'sweater') {
    // Vertical cozy knit ribs clipped inside sweater
    c.strokeStyle = 'rgba(130, 108, 92, 0.22)';
    c.lineWidth = 3.5;
    [-40, -14, 14, 40].forEach((kx) => {
      c.beginPath();
      c.moveTo(kx, -484);
      c.quadraticCurveTo(kx * 0.85, -340, kx * 0.92, -218);
      c.stroke();
    });
    // Clean belt at hem
    c.fillStyle = '#4B362A';
    c.fillRect(-hipW - 10, -228, (hipW + 10) * 2, 20);
    c.fillStyle = '#E8B962';
    roundRectPath(c, -14, -230, 28, 22, 4);
    c.fill();
  } else if (outfit === 'dress') {
    // Satin waist ribbon clipped neatly to dress sides
    c.fillStyle = '#F2CE7E';
    c.strokeStyle = OUTLINE;
    c.lineWidth = 4.5;
    c.fillRect(-waistW - 16, -304, (waistW + 16) * 2, 22);
    c.beginPath();
    c.moveTo(-waistW - 16, -304);
    c.lineTo(waistW + 16, -304);
    c.moveTo(-waistW - 16, -282);
    c.lineTo(waistW + 16, -282);
    c.stroke();
    // Open sweetheart collarbone neckline
    c.fillStyle = skinColor;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-46, -514);
    c.lineTo(46, -514);
    c.lineTo(46, -500);
    c.quadraticCurveTo(18, -445, 0, -460);
    c.quadraticCurveTo(-18, -445, -46, -500);
    c.closePath();
    c.fill();
    c.stroke();
    // Dainty gold pendant necklace
    c.strokeStyle = '#E8B962';
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(0, -492, 26, 0.25, Math.PI - 0.25);
    c.stroke();
    c.fillStyle = '#F7DC8C';
    c.beginPath();
    c.arc(0, -466, 5.5, 0, Math.PI * 2);
    c.fill();
  } else if (outfit === 'gown') {
    // V-neck collar + draped gold stole
    c.fillStyle = '#FFFDF9';
    c.strokeStyle = OUTLINE;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-26, -512);
    c.lineTo(26, -512);
    c.lineTo(0, -442);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#F2CE7E';
    roundRectPath(c, -56, -512, 30, 260, 8);
    c.fill();
    c.stroke();
    roundRectPath(c, 26, -512, 30, 260, 8);
    c.fill();
    c.stroke();
  } else if (ch.charId === 'miller') {
    // Academic Blazer shirt, tie & pocket square
    c.fillStyle = '#F6F4EF';
    c.strokeStyle = OUTLINE;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-34, -512);
    c.lineTo(34, -512);
    c.lineTo(0, -356);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#9E3E4C';
    c.beginPath();
    c.moveTo(-9, -482);
    c.lineTo(9, -482);
    c.lineTo(13, -384);
    c.lineTo(0, -360);
    c.lineTo(-13, -384);
    c.closePath();
    c.fill();
    c.stroke();
    // Pocket square
    c.fillStyle = '#F2CE7E';
    roundRectPath(c, 32, -378, 28, 12, 3);
    c.fill();
  } else if (ch.charId === 'liam') {
    // Open layered jacket over clean white tee
    c.fillStyle = '#FAF8F5';
    c.strokeStyle = OUTLINE;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-28, -512);
    c.lineTo(28, -512);
    c.lineTo(18, -196);
    c.lineTo(-18, -196);
    c.closePath();
    c.fill();
    c.stroke();
    // Collar lapels
    c.fillStyle = '#315270';
    c.beginPath();
    c.moveTo(-28, -508);
    c.lineTo(-56, -456);
    c.lineTo(-24, -448);
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(28, -508);
    c.lineTo(56, -456);
    c.lineTo(24, -448);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (ch.charId === 'maya' || ch.charId === 'zoe') {
    // Stylish sculpted neckline + dainty necklace
    c.fillStyle = skinColor;
    c.strokeStyle = OUTLINE;
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(0, -504, 46, 26, 0, 0, Math.PI);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = '#E8B962';
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(0, -496, 28, 0.25, Math.PI - 0.25);
    c.stroke();
  }

  // Coffee Stain on Shirt overlay (strictly clipped inside torso)
  if (ch.skinConditions.includes('coffeeStain')) {
    c.fillStyle = 'rgba(116, 68, 38, 0.68)';
    c.beginPath();
    c.ellipse(16, -365, 38, 32, 0.3, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(-18, -340, 12, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(42, -328, 9, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();

  // Crisp closed torso outline on top of all interior details
  buildTorsoPath();
  c.strokeStyle = OUTLINE;
  c.lineWidth = 5.5;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();

  // Exterior collars sitting cleanly along the neckline seam
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (outfit === 'hoodie') {
    c.fillStyle = '#8E97A3';
    c.beginPath();
    c.moveTo(-58, -500);
    c.quadraticCurveTo(0, -458, 58, -500);
    c.quadraticCurveTo(46, -524, 0, -514);
    c.quadraticCurveTo(-46, -524, -58, -500);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (outfit === 'sweater') {
    c.fillStyle = '#ECE0D0';
    c.beginPath();
    c.ellipse(0, -498, 45, 16, 0, 0, Math.PI * 2);
    c.closePath();
    c.fill();
    c.stroke();
  }

  c.restore();
}

function drawWebtoonArm(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  shoulderDeg: number,
  elbowDeg: number,
  sideSign: number,
  skinCol: string,
  skinShade: string,
  sleeveCol: string,
  sleeveShade: string,
  propId: PropId
) {
  const upperLen = 128;
  const foreLen = 116;
  const rad1 = Math.PI / 2 - sideSign * ((shoulderDeg * Math.PI) / 180);
  const ex = sx + Math.cos(rad1) * upperLen;
  const ey = sy + Math.sin(rad1) * upperLen;

  const rad2 = rad1 - sideSign * ((-elbowDeg * Math.PI) / 180);
  const hx = ex + Math.cos(rad2) * foreLen;
  const hy = ey + Math.sin(rad2) * foreLen;

  drawTaperedLimb(c, sx, sy, ex, ey, 25, 20, sleeveCol, sleeveShade, OUTLINE, 5.5);
  drawTaperedLimb(c, ex, ey, hx, hy, 18, 14, skinCol, skinShade, OUTLINE, 5);

  // Single closed smooth palm + thumb silhouette (zero overlapping strokes or stray lines)
  c.save();
  c.translate(hx, hy);
  c.rotate(rad2 - Math.PI / 2);
  const ts = -sideSign;
  const buildHandPath = () => {
    c.beginPath();
    c.moveTo(-11, -7);
    c.quadraticCurveTo(ts * 22, -4, ts * 21, 9);
    c.quadraticCurveTo(ts * 19, 16, ts * 12, 14);
    c.quadraticCurveTo(ts * 14, 23, ts * 9, 27);
    c.quadraticCurveTo(0, 34, -ts * 10, 27);
    c.quadraticCurveTo(-ts * 16, 12, -ts * 12, -7);
    c.closePath();
  };
  buildHandPath();
  c.fillStyle = skinCol;
  c.fill();
  c.save();
  buildHandPath();
  c.clip();
  c.fillStyle = skinShade;
  c.globalAlpha = 0.2;
  c.fillRect(-20, 14, 40, 22);
  c.restore();
  buildHandPath();
  c.strokeStyle = OUTLINE;
  c.lineWidth = 4.5;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
  c.restore();

  if (propId && propId !== 'none') {
    drawProp(c, propId, hx, hy, 1.0, rad2 - Math.PI / 2);
  }
}

/* ============================================================================
   DETAILED LAYERED WEBTOON HAIR (CLEAN CLOSED PATHS + CLIPPED HIGHLIGHTS)
============================================================================ */
function drawMergedShapeGroup(
  c: CanvasRenderingContext2D,
  drawEach: () => void,
  fill: string,
  outlineWidth = 5.5
) {
  // Pass 1: thick outer silhouette stroke so adjacent curls/loops merge with zero internal lines
  c.save();
  c.strokeStyle = OUTLINE;
  c.lineWidth = outlineWidth * 2;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  drawEach();
  c.stroke();
  // Pass 2: clean interior fill hiding internal overlaps
  c.fillStyle = fill;
  drawEach();
  c.fill();
  c.restore();
}

function drawWebtoonHairBack(
  c: CanvasRenderingContext2D,
  charId: CharacterId,
  outfit: OutfitId,
  profile: CharacterProfile
) {
  c.save();
  c.fillStyle = profile.hair;
  c.strokeStyle = OUTLINE;
  c.lineWidth = 5.5;
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (charId === 'lara') {
    if (outfit === 'hoodie') {
      // Single clean closed messy high bun silhouette (clip interior highlight before stroking border once)
      const buildBunPath = () => {
        c.beginPath();
        c.moveTo(-44, -804);
        c.bezierCurveTo(-68, -826, -62, -878, -14, -892);
        c.quadraticCurveTo(12, -899, 28, -880);
        c.bezierCurveTo(64, -878, 70, -834, 44, -804);
        c.closePath();
      };
      buildBunPath();
      c.fillStyle = profile.hair;
      c.fill();

      c.save();
      buildBunPath();
      c.clip();
      c.fillStyle = profile.hairHi;
      c.globalAlpha = 0.28;
      c.beginPath();
      c.ellipse(-8, -872, 42, 16, -0.14, 0, Math.PI * 2);
      c.closePath();
      c.fill();
      c.restore();

      buildBunPath();
      c.strokeStyle = OUTLINE;
      c.lineWidth = 5.5;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.stroke();

      // Plush scrunchie band
      c.fillStyle = '#D97D6E';
      roundRectPath(c, -40, -808, 80, 22, 11);
      c.fill();
      c.stroke();
    } else {
      // Flowing wavy long brown hair with clipped lower shade
      const buildLaraBack = () => {
        c.beginPath();
        c.moveTo(-128, -730);
        c.bezierCurveTo(-158, -590, -146, -455, -132, -330);
        c.quadraticCurveTo(-88, -356, -62, -312);
        c.quadraticCurveTo(0, -342, 62, -312);
        c.quadraticCurveTo(88, -356, 132, -330);
        c.bezierCurveTo(146, -455, 158, -590, 128, -730);
        c.arc(0, -730, 128, 0, Math.PI, true);
        c.closePath();
      };
      buildLaraBack();
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = 'rgba(28, 16, 12, 0.22)';
      c.fillRect(-165, -430, 330, 140);
      c.restore();
      buildLaraBack();
      c.stroke();
    }
  } else if (charId === 'maya') {
    // Bouncy curly reddish-brown side ponytail merged cleanly with zero internal rings
    const curls = [
      [124, -666, 54],
      [148, -584, 50],
      [134, -498, 44],
      [150, -432, 32],
      [120, -398, 25],
    ];
    const drawMayaMass = () => {
      c.beginPath();
      addClosedEllipseSubpath(c, 0, -708, 126, 124, 0);
      curls.forEach(([cx, cy, r]) => {
        addClosedEllipseSubpath(c, cx, cy, r, r, 0);
      });
    };
    drawMergedShapeGroup(c, drawMayaMass, profile.hair, 5.5);

    // Clipped subtle warm curl sheen inside ponytail
    c.save();
    drawMayaMass();
    c.clip();
    c.fillStyle = profile.hairHi;
    c.globalAlpha = 0.24;
    c.beginPath();
    c.ellipse(158, -600, 22, 95, -0.1, 0, Math.PI * 2);
    c.closePath();
    c.fill();
    c.restore();

    // Sage hair tie cleanly capping the ponytail join
    c.fillStyle = '#7FA38D';
    c.beginPath();
    c.ellipse(106, -706, 16, 26, 0.28, 0, Math.PI * 2);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (charId === 'chloe') {
    // Silky golden blonde layered waves
    const buildChloeBack = () => {
      c.beginPath();
      c.moveTo(-124, -720);
      c.bezierCurveTo(-150, -595, -154, -470, -126, -365);
      c.quadraticCurveTo(-80, -385, -52, -342);
      c.quadraticCurveTo(0, -368, 52, -342);
      c.quadraticCurveTo(80, -385, 126, -365);
      c.bezierCurveTo(154, -470, 150, -595, 124, -720);
      c.arc(0, -720, 124, 0, Math.PI, true);
      c.closePath();
    };
    buildChloeBack();
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = 'rgba(130, 86, 36, 0.16)';
    c.fillRect(-165, -450, 330, 130);
    c.restore();
    buildChloeBack();
    c.stroke();
  } else if (charId === 'zoe') {
    // Razor-sharp sleek chin-length angled bob
    const buildZoeBack = () => {
      c.beginPath();
      c.moveTo(-126, -718);
      c.quadraticCurveTo(-142, -610, -116, -545);
      c.quadraticCurveTo(0, -562, 116, -545);
      c.quadraticCurveTo(142, -610, 126, -718);
      c.arc(0, -718, 126, 0, Math.PI, true);
      c.closePath();
    };
    buildZoeBack();
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = 'rgba(20, 16, 26, 0.24)';
    c.fillRect(-150, -610, 300, 80);
    c.restore();
    buildZoeBack();
    c.stroke();
  } else {
    // Liam / Prof. Miller neat tapered back silhouette
    c.beginPath();
    c.ellipse(0, -720, 124, 120, 0, Math.PI * 0.9, Math.PI * 2.1);
    c.closePath();
    c.fill();
    c.stroke();
  }

  c.restore();
}

function buildHairFrontPath(c: CanvasRenderingContext2D, charId: CharacterId) {
  if (charId === 'lara') {
    // Soft center-part curtain bangs tucked neatly along cheek boundary
    c.beginPath();
    c.moveTo(0, -108);
    c.bezierCurveTo(-24, -58, -72, -18, -114, 34);
    c.quadraticCurveTo(-132, -68, -110, -124);
    c.quadraticCurveTo(-56, -156, 0, -152);
    c.quadraticCurveTo(56, -156, 110, -124);
    c.quadraticCurveTo(132, -68, 114, 34);
    c.bezierCurveTo(72, -18, 24, -58, 0, -108);
    c.closePath();
  } else if (charId === 'chloe') {
    // Sweeping blonde waves
    c.beginPath();
    c.moveTo(-24, -110);
    c.bezierCurveTo(-56, -58, -90, -18, -114, 32);
    c.quadraticCurveTo(-130, -72, -106, -126);
    c.quadraticCurveTo(-48, -158, 0, -154);
    c.quadraticCurveTo(58, -158, 110, -124);
    c.quadraticCurveTo(134, -68, 112, 34);
    c.bezierCurveTo(74, -34, 18, -74, -24, -110);
    c.closePath();
  } else if (charId === 'maya') {
    // Wavy playful fringe
    c.beginPath();
    c.moveTo(-116, 12);
    c.quadraticCurveTo(-84, -66, -42, -58);
    c.quadraticCurveTo(-14, -76, 12, -54);
    c.quadraticCurveTo(58, -82, 114, 10);
    c.quadraticCurveTo(134, -78, 106, -132);
    c.quadraticCurveTo(0, -164, -106, -132);
    c.quadraticCurveTo(-134, -78, -116, 12);
    c.closePath();
  } else if (charId === 'zoe') {
    // Chic sleek side-part asymmetrical bob
    c.beginPath();
    c.moveTo(-114, 42);
    c.quadraticCurveTo(-104, -54, -46, -80);
    c.quadraticCurveTo(22, -108, 112, -40);
    c.quadraticCurveTo(134, -96, 98, -136);
    c.quadraticCurveTo(0, -166, -104, -132);
    c.quadraticCurveTo(-134, -72, -114, 42);
    c.closePath();
  } else if (charId === 'miller') {
    // Distinguished swept silver-streaked hair
    c.beginPath();
    c.moveTo(-116, -28);
    c.quadraticCurveTo(-68, -104, 12, -88);
    c.quadraticCurveTo(78, -102, 116, -26);
    c.quadraticCurveTo(134, -110, 82, -150);
    c.quadraticCurveTo(-8, -168, -92, -142);
    c.quadraticCurveTo(-134, -100, -116, -28);
    c.closePath();
  } else {
    // Liam textured modern swept fringe
    c.beginPath();
    c.moveTo(-116, -18);
    c.quadraticCurveTo(-78, -92, -22, -62);
    c.quadraticCurveTo(18, -100, 58, -68);
    c.quadraticCurveTo(96, -88, 116, -22);
    c.quadraticCurveTo(134, -114, 78, -154);
    c.quadraticCurveTo(0, -170, -84, -148);
    c.quadraticCurveTo(-134, -106, -116, -18);
    c.closePath();
  }
}

function drawWebtoonHairFront(
  c: CanvasRenderingContext2D,
  charId: CharacterId,
  _outfit: OutfitId,
  profile: CharacterProfile
) {
  c.save();
  c.fillStyle = profile.hair;
  c.strokeStyle = OUTLINE;
  c.lineWidth = 5.5;
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // 1. Fill closed front hair shape
  buildHairFrontPath(c, charId);
  c.fill();

  // 2. Clip ALL hair highlights, crown sheen & silver streaks strictly INSIDE hair boundary
  c.save();
  buildHairFrontPath(c, charId);
  c.clip();

  // Soft crown shading along upper edge
  c.fillStyle = 'rgba(255, 255, 255, 0.08)';
  c.beginPath();
  c.ellipse(0, -138, 128, 34, 0, 0, Math.PI * 2);
  c.fill();

  // Prof. Miller silver temple streak strictly inside hair clip
  if (charId === 'miller') {
    c.strokeStyle = '#C9C8D0';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(-104, -52);
    c.quadraticCurveTo(-64, -114, -16, -120);
    c.stroke();
  }

  // Glossy silky hair halo highlight ribbons (strictly clipped inside!)
  c.strokeStyle = profile.hairHi;
  c.globalAlpha = 0.52;
  c.lineWidth = 10;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, -30, 88, Math.PI * 1.24, Math.PI * 1.42);
  c.stroke();
  c.beginPath();
  c.arc(0, -30, 88, Math.PI * 1.56, Math.PI * 1.72);
  c.stroke();

  c.restore();

  // 3. Crisp closed outer #3D281E outline on top so zero highlights bleed over the border
  buildHairFrontPath(c, charId);
  c.strokeStyle = OUTLINE;
  c.lineWidth = 5.5;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();

  // Dainty hair clip for Chloe positioned cleanly on her left wave
  if (charId === 'chloe') {
    c.save();
    c.translate(-74, -84);
    c.rotate(-0.35);
    c.fillStyle = '#D97D6E';
    c.strokeStyle = OUTLINE;
    c.lineWidth = 4;
    roundRectPath(c, -18, -5.5, 36, 11, 5);
    c.fill();
    c.stroke();
    c.restore();
  }

  c.restore();
}

function drawGradCapOnHead(c: CanvasRenderingContext2D) {
  c.save();
  c.fillStyle = '#2E3148';
  c.strokeStyle = OUTLINE;
  c.lineWidth = 5.5;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  roundRectPath(c, -82, -176, 164, 48, 8);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(0, -218);
  c.lineTo(142, -166);
  c.lineTo(0, -122);
  c.lineTo(-142, -166);
  c.closePath();
  c.fill();
  c.stroke();
  c.strokeStyle = '#F2CE7E';
  c.lineWidth = 6.5;
  c.beginPath();
  c.moveTo(0, -166);
  c.lineTo(118, -148);
  c.lineTo(122, -82);
  c.stroke();
  c.fillStyle = '#F2CE7E';
  c.beginPath();
  c.arc(0, -166, 7.5, 0, Math.PI * 2);
  c.closePath();
  c.fill();
  c.beginPath();
  c.arc(122, -80, 9, 0, Math.PI * 2);
  c.closePath();
  c.fill();
  c.restore();
}

function drawSkinConditionsOnFace(c: CanvasRenderingContext2D, ch: StageCharacter) {
  if (ch.skinConditions.includes('darkCircles')) {
    c.fillStyle = 'rgba(112, 82, 128, 0.32)';
    c.beginPath();
    c.ellipse(-46, 12, 28, 12, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(46, 12, 28, 12, 0, 0, Math.PI * 2);
    c.fill();
  }
  if (ch.skinConditions.includes('acne')) {
    c.fillStyle = '#D9626E';
    [
      [-60, 32, 4.5],
      [-48, 46, 3.8],
      [56, 36, 4.5],
      [70, 24, 3.6],
      [-12, -48, 3.8],
      [14, 78, 3.6],
    ].forEach(([x, y, r]) => {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    });
  }
  if (ch.skinConditions.includes('glassGlow')) {
    c.fillStyle = 'rgba(255,255,255,0.78)';
    c.beginPath();
    c.ellipse(-64, 24, 17, 6.5, -0.32, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(64, 24, 17, 6.5, 0.32, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(0, 22, 5.5, 16, 0, 0, Math.PI * 2);
    c.fill();
  }
}

function drawFacialOverlay(c: CanvasRenderingContext2D, overlay: FacialOverlayId, t: number) {
  if (overlay === 'creamDots') {
    c.fillStyle = '#FFFDF9';
    c.strokeStyle = '#E5DCD5';
    c.lineWidth = 3;
    [
      [-62, 28],
      [-44, 40],
      [62, 28],
      [44, 40],
      [0, -46],
      [0, 72],
    ].forEach(([x, y]) => {
      c.beginPath();
      c.arc(x, y, 9.5, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    });
  } else if (overlay === 'sheetMask') {
    c.fillStyle = 'rgba(255, 255, 255, 0.9)';
    c.strokeStyle = '#D6DFEA';
    c.lineWidth = 4;
    c.beginPath();
    c.ellipse(0, 14, 98, 108, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#FAD7BC';
    c.beginPath();
    c.ellipse(-44, -12, 28, 20, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(44, -12, 28, 20, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(0, 66, 30, 16, 0, 0, Math.PI * 2);
    c.fill();
  } else if (overlay === 'eyePatches') {
    c.fillStyle = '#9EDCE6';
    c.strokeStyle = '#5CA8B5';
    c.lineWidth = 3;
    [-1, 1].forEach((s) => {
      c.beginPath();
      c.ellipse(s * 46, 16, 30, 14, s * -0.18, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    });
  } else if (overlay === 'sparklingClean') {
    const pulse = 0.72 + 0.28 * Math.sin(t * 6);
    [
      [-104, -72],
      [106, -54],
      [-92, 68],
      [100, 62],
    ].forEach(([sx, sy]) => {
      drawFourPointStar(c, sx, sy, 16 * pulse, '#F5DF98');
    });
  }
}

function drawFourPointStar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
) {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, -r);
  c.quadraticCurveTo(0, 0, r, 0);
  c.quadraticCurveTo(0, 0, 0, r);
  c.quadraticCurveTo(0, 0, -r, 0);
  c.quadraticCurveTo(0, 0, 0, -r);
  c.fill();
  c.restore();
}

function drawWebtoonExpression(
  c: CanvasRenderingContext2D,
  expr: ExpressionId,
  profile: CharacterProfile,
  skinColor: string,
  blink: boolean,
  isSpeaking: boolean,
  t: number,
  isMasc: boolean
) {
  c.save();
  c.strokeStyle = OUTLINE;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  const drawEye = (ex: number, side: number, openFactor = 1, px = 0, py = 0) => {
    if (blink || expr === 'happy') {
      c.lineWidth = isMasc ? 6 : 7;
      c.beginPath();
      c.moveTo(ex - 24, -4);
      c.quadraticCurveTo(ex, -23, ex + 24, -4);
      c.stroke();
      return;
    }

    c.save();
    c.translate(ex, -10);
    const eh = (isMasc ? 18 : 22) * openFactor;

    // Almond sclera shape
    c.beginPath();
    c.moveTo(-27, 2);
    c.quadraticCurveTo(-4, -eh - 4, 27, 1);
    c.quadraticCurveTo(4, eh + 4, -27, 2);
    c.closePath();
    c.fillStyle = '#FFFFFF';
    c.fill();

    // Clip to sclera for layered Webtoon iris
    c.save();
    c.clip();
    const irisR = expr === 'shocked' ? 11.5 : isMasc ? 13.5 : 16;
    const ig = c.createLinearGradient(px, py - irisR, px, py + irisR);
    ig.addColorStop(0, '#1E1512');
    ig.addColorStop(0.32, profile.eye);
    ig.addColorStop(1, profile.hairHi);
    c.fillStyle = ig;
    c.beginPath();
    c.ellipse(px, py + 1, irisR * 0.94, irisR * 1.06, 0, 0, Math.PI * 2);
    c.fill();

    // Crisp pupil
    c.fillStyle = '#19110E';
    c.beginPath();
    c.arc(px, py + 1, irisR * 0.44, 0, Math.PI * 2);
    c.fill();

    // Dual glossy catchlights
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.ellipse(px - 5.5, py - 5.5, 5.2, 4.2, -0.35, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(px + 5.5, py + 5.5, 2.4, 0, Math.PI * 2);
    c.fill();

    // Upper eyelid ambient shadow inside sclera clip
    c.fillStyle = 'rgba(45, 32, 26, 0.16)';
    c.fillRect(-30, -eh - 6, 60, 12);

    // Suspicious half-closed eyelid strictly clipped inside sclera (never overflows eye outline!)
    if (expr === 'suspicious') {
      c.fillStyle = skinColor;
      c.fillRect(-30, -eh - 8, 60, eh * 0.92 + 2);
    }
    c.restore();

    // Clean closed upper lash curve strictly matched to sclera width
    c.strokeStyle = OUTLINE;
    c.lineWidth = isMasc ? 6 : 7.5;
    c.beginPath();
    c.moveTo(-26, 2);
    c.quadraticCurveTo(0, expr === 'suspicious' ? -10 : -eh - 4, 26, 1);
    c.stroke();

    c.restore();
  };

  // Eyes & Sculpted Eyebrows per expression
  c.strokeStyle = OUTLINE;
  if (expr === 'happy') {
    drawEye(-44, -1);
    drawEye(44, 1);
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-66, -46);
    c.quadraticCurveTo(-44, -58, -22, -48);
    c.moveTo(22, -48);
    c.quadraticCurveTo(44, -58, 66, -46);
    c.stroke();
  } else if (expr === 'shocked') {
    drawEye(-44, -1, 1.15, 0, 0);
    drawEye(44, 1, 1.15, 0, 0);
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-66, -54);
    c.quadraticCurveTo(-44, -72, -20, -56);
    c.moveTo(20, -56);
    c.quadraticCurveTo(44, -72, 66, -54);
    c.stroke();
  } else if (expr === 'suspicious') {
    drawEye(-44, -1, 0.78, 6, 0);
    drawEye(44, 1, 0.78, 6, 0);
    c.lineWidth = 5.5;
    c.beginPath();
    c.moveTo(-68, -36);
    c.lineTo(-22, -30);
    c.moveTo(22, -44);
    c.quadraticCurveTo(46, -56, 68, -42);
    c.stroke();
  } else if (expr === 'annoyed') {
    drawEye(-44, -1, 0.9, 0, -9);
    drawEye(44, 1, 0.9, 0, -9);
    c.lineWidth = 5.5;
    c.beginPath();
    c.moveTo(-66, -44);
    c.lineTo(-22, -46);
    c.moveTo(22, -52);
    c.quadraticCurveTo(46, -62, 68, -46);
    c.stroke();
  } else if (expr === 'thinking') {
    drawEye(-44, -1, 0.95, 7, -5);
    drawEye(44, 1, 0.95, 7, -5);
    c.lineWidth = 5.5;
    c.beginPath();
    c.moveTo(-66, -40);
    c.lineTo(-22, -42);
    c.moveTo(22, -52);
    c.quadraticCurveTo(46, -64, 68, -50);
    c.stroke();
  } else if (expr === 'sad') {
    drawEye(-44, -1, 0.94, 0, 3);
    drawEye(44, 1, 0.94, 0, 3);
    c.lineWidth = 5.2;
    c.beginPath();
    c.moveTo(-66, -34);
    c.lineTo(-22, -52);
    c.moveTo(66, -34);
    c.lineTo(22, -52);
    c.stroke();
    // Translucent teardrops drawn separately so no bar connects them
    c.fillStyle = 'rgba(135, 212, 232, 0.85)';
    c.beginPath();
    c.ellipse(-50, 28, 6.5, 13, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(50, 28, 6.5, 13, 0, 0, Math.PI * 2);
    c.fill();
  } else {
    drawEye(-44, -1, 0.88, 3, 1);
    drawEye(44, 1, 0.88, 3, 1);
    c.lineWidth = 5.5;
    c.beginPath();
    c.moveTo(-66, -42);
    c.lineTo(-22, -38);
    c.moveTo(22, -46);
    c.quadraticCurveTo(46, -58, 68, -42);
    c.stroke();
  }

  // Subtle shaded Webtoon nose bridge + tip highlight
  c.fillStyle = profile.skinShade;
  c.beginPath();
  c.moveTo(-1, 12);
  c.lineTo(5, 28);
  c.lineTo(-4, 29);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.beginPath();
  c.arc(2, 26, 2.6, 0, Math.PI * 2);
  c.fill();

  // Sleek rectangular glasses (Prof. Miller)
  if (profile.glasses) {
    c.lineWidth = 5.5;
    c.strokeStyle = '#332C28';
    c.lineJoin = 'round';
    c.lineCap = 'round';
    roundRectPath(c, -78, -36, 66, 48, 12);
    c.stroke();
    roundRectPath(c, 12, -36, 66, 48, 12);
    c.stroke();
    c.beginPath();
    c.moveTo(-12, -12);
    c.lineTo(12, -12);
    c.stroke();
  }

  // Soft tinted lips & talking lip-flap
  const talkOpen = isSpeaking ? (Math.sin(t * 17) * 0.5 + 0.5) * 11 : 0;
  c.strokeStyle = OUTLINE;
  c.lineWidth = 4.8;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (talkOpen > 3 && expr !== 'shocked') {
    const buildTalkMouth = () => {
      c.beginPath();
      c.ellipse(0, 62, 20, 5.5 + talkOpen, 0, 0, Math.PI * 2);
      c.closePath();
    };
    buildTalkMouth();
    c.fillStyle = '#C96F76';
    c.fill();
    c.save();
    c.clip();
    // Teeth peek clipped strictly inside mouth contour
    c.fillStyle = '#FFFFFF';
    c.fillRect(-16, 56 - talkOpen, 32, 9);
    c.restore();
    buildTalkMouth();
    c.stroke();
  } else if (expr === 'happy') {
    const buildSmileMouth = () => {
      c.beginPath();
      c.arc(0, 52, 25, 0.1, Math.PI - 0.1);
      c.closePath();
    };
    buildSmileMouth();
    c.fillStyle = '#FFFFFF';
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = '#D97D7E';
    c.beginPath();
    c.ellipse(0, 74, 18, 12, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    buildSmileMouth();
    c.stroke();
  } else if (expr === 'shocked') {
    c.fillStyle = '#B85460';
    c.beginPath();
    c.ellipse(0, 65, 16, 22 + talkOpen * 0.35, 0, 0, Math.PI * 2);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (expr === 'sad') {
    c.beginPath();
    c.moveTo(-20, 70);
    c.quadraticCurveTo(0, 54, 20, 70);
    c.stroke();
  } else if (expr === 'smirk') {
    c.beginPath();
    c.moveTo(-16, 62);
    c.quadraticCurveTo(10, 66, 28, 49);
    c.stroke();
    c.fillStyle = 'rgba(217, 125, 110, 0.35)';
    c.beginPath();
    c.ellipse(4, 67, 14, 4, -0.15, 0, Math.PI * 2);
    c.fill();
  } else if (expr === 'thinking') {
    c.beginPath();
    c.moveTo(-14, 63);
    c.lineTo(15, 59);
    c.stroke();
  } else {
    c.beginPath();
    c.moveTo(-20, 62);
    c.quadraticCurveTo(0, 58, 20, 62);
    c.stroke();
  }

  c.restore();
}

/* ============================================================================
   20 HAND-HELD & TABLE PROPS
============================================================================ */
function drawProp(
  c: CanvasRenderingContext2D,
  propId: PropId,
  x: number,
  y: number,
  sc = 1,
  rot = 0
) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(sc, sc);
  c.lineWidth = 5;
  c.strokeStyle = OUTLINE;
  c.lineJoin = 'round';
  c.lineCap = 'round';

  switch (propId) {
    case 'cleanser':
      c.fillStyle = '#9EDCE6';
      roundRectPath(c, -22, -46, 44, 72, 12);
      c.fill();
      c.stroke();
      c.fillStyle = '#FFFFFF';
      roundRectPath(c, -10, -64, 20, 18, 5);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(0, -64);
      c.lineTo(0, -78);
      c.lineTo(18, -74);
      c.stroke();
      break;
    case 'moisturizer':
      c.fillStyle = '#F2C1C4';
      roundRectPath(c, -28, -26, 56, 38, 12);
      c.fill();
      c.stroke();
      c.fillStyle = '#FFFFFF';
      roundRectPath(c, -30, -38, 60, 16, 7);
      c.fill();
      c.stroke();
      break;
    case 'serum':
      c.fillStyle = '#F2CE7E';
      roundRectPath(c, -16, -34, 32, 54, 9);
      c.fill();
      c.stroke();
      c.fillStyle = '#332C28';
      roundRectPath(c, -9, -62, 18, 28, 8);
      c.fill();
      c.stroke();
      break;
    case 'hairbrush':
      c.fillStyle = '#D97D6E';
      roundRectPath(c, -16, -70, 32, 52, 16);
      c.fill();
      c.stroke();
      roundRectPath(c, -6, -18, 12, 48, 5);
      c.fill();
      c.stroke();
      break;
    case 'notebook':
      c.fillStyle = '#FFFDF9';
      roundRectPath(c, -48, -34, 96, 66, 6);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(0, -34);
      c.lineTo(0, 32);
      c.stroke();
      c.fillStyle = '#D97D6E';
      roundRectPath(c, 22, -48, 10, 62, 4);
      c.fill();
      c.stroke();
      break;
    case 'textbooks':
      ['#7FA38D', '#E8A3A8', '#F2CE7E'].forEach((col, i) => {
        c.fillStyle = col;
        roundRectPath(c, -46, -12 - i * 20, 92, 20, 5);
        c.fill();
        c.stroke();
      });
      break;
    case 'laptop':
      c.fillStyle = '#DAD6CF';
      roundRectPath(c, -56, -68, 112, 68, 8);
      c.fill();
      c.stroke();
      c.fillStyle = '#A8D8E6';
      roundRectPath(c, -48, -60, 96, 52, 4);
      c.fill();
      c.fillStyle = '#B5B0A8';
      roundRectPath(c, -66, 0, 132, 14, 5);
      c.fill();
      c.stroke();
      break;
    case 'usb':
      c.fillStyle = '#D97D6E';
      roundRectPath(c, -14, -26, 28, 44, 6);
      c.fill();
      c.stroke();
      c.fillStyle = '#DEDAD3';
      roundRectPath(c, -9, -42, 18, 16, 2);
      c.fill();
      c.stroke();
      break;
    case 'exam':
      c.fillStyle = '#FFFDF9';
      roundRectPath(c, -30, -44, 60, 78, 5);
      c.fill();
      c.stroke();
      c.fillStyle = '#C84B55';
      c.font = '800 28px "Plus Jakarta Sans", sans-serif';
      c.fillText('A+', -18, -6);
      break;
    case 'campusId':
      c.fillStyle = '#FFFDF9';
      roundRectPath(c, -34, -24, 68, 44, 7);
      c.fill();
      c.stroke();
      c.fillStyle = '#89AFC4';
      c.fillRect(-26, -16, 20, 26);
      break;
    case 'phone':
      c.fillStyle = '#332C28';
      roundRectPath(c, -22, -42, 44, 78, 9);
      c.fill();
      c.stroke();
      c.fillStyle = '#A8D8E6';
      roundRectPath(c, -17, -34, 34, 60, 4);
      c.fill();
      break;
    case 'icedCoffee':
      c.fillStyle = '#C9966B';
      c.beginPath();
      c.moveTo(-22, -32);
      c.lineTo(22, -32);
      c.lineTo(15, 32);
      c.lineTo(-15, 32);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#FFFDF9';
      roundRectPath(c, -24, -40, 48, 10, 5);
      c.fill();
      c.stroke();
      c.strokeStyle = '#7FA38D';
      c.beginPath();
      c.moveTo(6, -40);
      c.lineTo(14, -64);
      c.stroke();
      break;
    case 'spilledCoffee':
      c.save();
      c.rotate(0.95);
      c.fillStyle = '#C9966B';
      c.beginPath();
      c.moveTo(-22, -32);
      c.lineTo(22, -32);
      c.lineTo(15, 32);
      c.lineTo(-15, 32);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#6E4224';
      c.beginPath();
      c.ellipse(0, -45, 28, 12, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
      break;
    case 'tissueBox':
      c.fillStyle = '#B7D4C3';
      roundRectPath(c, -40, -24, 80, 46, 8);
      c.fill();
      c.stroke();
      c.fillStyle = '#FFFDF9';
      c.beginPath();
      c.moveTo(-14, -24);
      c.lineTo(0, -56);
      c.lineTo(22, -24);
      c.closePath();
      c.fill();
      c.stroke();
      break;
    case 'giftBag':
      c.fillStyle = '#E8A3A8';
      roundRectPath(c, -30, -28, 60, 62, 8);
      c.fill();
      c.stroke();
      c.fillStyle = '#F2CE7E';
      c.beginPath();
      c.arc(-10, -34, 14, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(10, -34, 14, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      break;
    case 'secretNote':
      c.fillStyle = '#F7E7B4';
      roundRectPath(c, -30, -22, 60, 42, 4);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-30, -22);
      c.lineTo(0, 4);
      c.lineTo(30, -22);
      c.stroke();
      c.fillStyle = '#D97D6E';
      c.beginPath();
      c.arc(0, 4, 7, 0, Math.PI * 2);
      c.fill();
      break;
    case 'diploma':
      c.save();
      c.rotate(-0.35);
      c.fillStyle = '#FAF3E3';
      roundRectPath(c, -42, -14, 84, 28, 12);
      c.fill();
      c.stroke();
      c.fillStyle = '#D97D6E';
      roundRectPath(c, -7, -15, 14, 30, 3);
      c.fill();
      c.stroke();
      c.restore();
      break;
    case 'gradCap':
      c.fillStyle = '#2E3148';
      c.beginPath();
      c.moveTo(0, -48);
      c.lineTo(54, -22);
      c.lineTo(0, 4);
      c.lineTo(-54, -22);
      c.closePath();
      c.fill();
      c.stroke();
      roundRectPath(c, -28, -14, 56, 26, 6);
      c.fill();
      c.stroke();
      break;
    case 'polaroid':
      c.fillStyle = '#FFFDF9';
      roundRectPath(c, -30, -36, 60, 72, 6);
      c.fill();
      c.stroke();
      c.fillStyle = '#9EDCE6';
      c.fillRect(-22, -28, 44, 42);
      break;
  }

  c.restore();
}

/* ============================================================================
   SCREEN FX, HUD, OVERLAYS & CAPTIONS
============================================================================ */
function drawScreenEffect(c: CanvasRenderingContext2D, fx: EffectId, t: number) {
  if (fx === 'crack') {
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.92)';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(540, 820);
    c.lineTo(420, 620);
    c.lineTo(310, 410);
    c.moveTo(540, 820);
    c.lineTo(710, 640);
    c.lineTo(890, 520);
    c.moveTo(540, 820);
    c.lineTo(460, 1120);
    c.lineTo(290, 1430);
    c.moveTo(540, 820);
    c.lineTo(680, 1080);
    c.lineTo(860, 1360);
    c.stroke();
    c.restore();
  } else if (fx === 'sparkle') {
    for (let i = 0; i < 16; i++) {
      const ang = i * 2.1 + t * 1.4;
      const rx = 540 + Math.cos(ang) * (180 + (i % 4) * 95);
      const ry = 820 + Math.sin(ang * 1.3) * (240 + (i % 3) * 110);
      const size = 14 + 10 * Math.abs(Math.sin(t * 5 + i));
      drawFourPointStar(c, rx, ry, size, i % 2 ? '#F7E39E' : '#F2B8B5');
    }
  } else if (fx === 'confetti') {
    const cols = ['#D97D6E', '#F2CE7E', '#7FA38D', '#9EDCE6', '#E8A3A8'];
    for (let i = 0; i < 38; i++) {
      const cx = (i * 173 + Math.sin(t * 3 + i) * 40) % CANVAS_W;
      const cy = ((i * 97 + t * 380) % (CANVAS_H + 80)) - 40;
      c.save();
      c.translate(cx, cy);
      c.rotate(t * 4 + i);
      c.fillStyle = cols[i % cols.length];
      c.fillRect(-12, -7, 24, 14);
      c.restore();
    }
  }
}

function drawTopStoryHud(c: CanvasRenderingContext2D, slide: StorySlide, t: number) {
  c.save();
  c.fillStyle = 'rgba(255, 252, 247, 0.94)';
  c.strokeStyle = '#E6DFD5';
  c.lineWidth = 5;
  roundRectPath(c, 42, 42, CANVAS_W - 84, 215, 30);
  c.fill();
  c.stroke();

  c.fillStyle = '#D97D6E';
  roundRectPath(c, 66, 62, 310, 108, 22);
  c.fill();
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'center';
  c.font = '700 20px "Plus Jakarta Sans", sans-serif';
  c.fillText('DAYS TILL GRADUATION', 221, 95);
  c.font = '800 56px "Plus Jakarta Sans", sans-serif';
  c.fillText(`DAY ${slide.days}`, 221, 154);

  const animP = Math.min(1, 0.45 + t * 1.8);
  const drawHudBar = (
    label: string,
    val: number,
    badge: string,
    x: number,
    y: number,
    col1: string,
    col2: string
  ) => {
    c.textAlign = 'left';
    c.fillStyle = '#2D2A26';
    c.font = '800 24px "Plus Jakarta Sans", sans-serif';
    c.fillText(`${label}: ${val}%`, x, y);
    if (badge) {
      c.fillStyle = '#7FA38D';
      roundRectPath(c, x + 465, y - 24, 120, 32, 16);
      c.fill();
      c.fillStyle = '#FFFFFF';
      c.textAlign = 'center';
      c.font = '800 20px "Plus Jakarta Sans", sans-serif';
      c.fillText(badge, x + 525, y - 1);
    }
    c.fillStyle = '#EAE2D7';
    roundRectPath(c, x, y + 12, 590, 24, 12);
    c.fill();
    const fillW = Math.max(20, (590 * Math.min(100, val) * animP) / 100);
    const g = c.createLinearGradient(x, 0, x + 590, 0);
    g.addColorStop(0, col1);
    g.addColorStop(1, col2);
    c.fillStyle = g;
    roundRectPath(c, x, y + 12, fillW, 24, 12);
    c.fill();
  };

  drawHudBar('GLOW-UP', slide.glowUp, slide.glowBadge, 405, 86, '#D97D6E', '#F2CE7E');
  drawHudBar('CONFIDENCE', slide.confidence, slide.confBadge, 405, 160, '#7FA38D', '#A7C7B3');

  if (slide.tag.trim()) {
    c.fillStyle = '#F2CE7E';
    c.strokeStyle = OUTLINE;
    c.lineWidth = 4.5;
    roundRectPath(c, 66, 188, CANVAS_W - 132, 48, 24);
    c.fill();
    c.stroke();
    c.fillStyle = '#2D2A26';
    c.textAlign = 'center';
    c.font = '800 24px "Plus Jakarta Sans", sans-serif';
    c.fillText(slide.tag.toUpperCase(), CANVAS_W / 2, 220);
  }
  c.restore();
}

function drawMiniPortrait(
  c: CanvasRenderingContext2D,
  cid: Exclude<CharacterId, 'custom'>,
  cx: number,
  cy: number,
  label: string
) {
  const p = CHARACTERS[cid] || CHARACTERS.lara;
  const isMasc = cid === 'liam' || cid === 'miller';
  c.save();
  c.beginPath();
  c.arc(cx, cy, 98, 0, Math.PI * 2);
  c.fillStyle = '#FAF7F2';
  c.fill();
  c.lineWidth = 7;
  c.strokeStyle = '#FFFFFF';
  c.stroke();

  c.save();
  c.beginPath();
  c.arc(cx, cy, 94, 0, Math.PI * 2);
  c.clip();

  c.translate(cx, cy + 16);
  c.scale(0.56, 0.56);
  // drawWebtoonHairBack expects body coordinates where head center sits at y = -688
  c.save();
  c.translate(0, 688);
  drawWebtoonHairBack(c, cid, cid === 'lara' ? 'sweater' : 'default', p);
  c.restore();
  drawHeadSilhouettePath(c, isMasc);
  c.fillStyle = p.skin;
  c.fill();
  c.save();
  drawHeadSilhouettePath(c, isMasc);
  c.clip();
  c.fillStyle = p.skinShade;
  c.globalAlpha = 0.25;
  c.beginPath();
  c.ellipse(98, 22, 52, 140, 0.1, 0, Math.PI * 2);
  c.fill();
  c.restore();
  drawHeadSilhouettePath(c, isMasc);
  c.lineWidth = 6;
  c.strokeStyle = OUTLINE;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
  drawWebtoonExpression(c, 'smirk', p, p.skin, false, false, 0, isMasc);
  drawWebtoonHairFront(c, cid, 'default', p);
  c.restore();

  c.fillStyle = '#2D2A26';
  c.textAlign = 'center';
  c.font = '800 26px "Plus Jakarta Sans", sans-serif';
  c.fillText(`${p.name} (${label})`, cx, cy + 144);
  c.restore();
}

function drawOverlays(c: CanvasRenderingContext2D, slide: StorySlide) {
  const ov = slide.overlay;
  c.save();

  if (ov.bubbleOn && ov.bubbleText.trim()) {
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = OUTLINE;
    c.lineWidth = 6;
    roundRectPath(c, 120, 315, 840, 140, 36);
    c.fill();
    c.stroke();
    const tx = ov.bubbleTail === 'left' ? 280 : ov.bubbleTail === 'right' ? 800 : 540;
    c.beginPath();
    c.moveTo(tx - 26, 452);
    c.lineTo(tx, 505);
    c.lineTo(tx + 26, 452);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#2D2A26';
    c.textAlign = 'center';
    c.font = '800 34px "Plus Jakarta Sans", sans-serif';
    wrapCanvasText(c, ov.bubbleText, 540, 375, 760, 42);
  }

  if (ov.commentOn && ov.commentText.trim()) {
    c.fillStyle = 'rgba(255,253,249,0.97)';
    c.strokeStyle = OUTLINE;
    c.lineWidth = 5.5;
    roundRectPath(c, 90, 1340, 900, 155, 28);
    c.fill();
    c.stroke();
    c.fillStyle = '#D97D6E';
    c.beginPath();
    c.arc(155, 1418, 36, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#FFFFFF';
    c.textAlign = 'center';
    c.font = '800 26px "Plus Jakarta Sans", sans-serif';
    c.fillText('TC', 155, 1428);
    c.textAlign = 'left';
    c.fillStyle = '#6E6860';
    c.font = '700 23px "DM Sans", sans-serif';
    c.fillText(`${ov.commentUser || '@viewer'} · ${ov.commentLikes || '12K'} likes`, 212, 1388);
    c.fillStyle = '#2D2A26';
    c.font = '800 30px "Plus Jakarta Sans", sans-serif';
    wrapCanvasText(c, ov.commentText, 212, 1435, 730, 38, 'left');
  }

  if (ov.compareOn) {
    c.fillStyle = 'rgba(250, 247, 242, 0.96)';
    c.strokeStyle = '#D97D6E';
    c.lineWidth = 6;
    roundRectPath(c, 80, 480, 920, 365, 36);
    c.fill();
    c.stroke();
    drawMiniPortrait(c, ov.compareLeft, 290, 640, ov.compareLabelL || 'Before');
    drawMiniPortrait(c, ov.compareRight, 790, 640, ov.compareLabelR || 'After');
    c.fillStyle = '#D97D6E';
    c.beginPath();
    c.arc(540, 640, 56, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#FFFFFF';
    c.textAlign = 'center';
    c.font = '800 44px "Plus Jakarta Sans", sans-serif';
    c.fillText(ov.compareMode || 'VS', 540, 656);
  }

  if (ov.pollOn) {
    c.fillStyle = 'rgba(255, 253, 249, 0.97)';
    c.strokeStyle = OUTLINE;
    c.lineWidth = 6;
    roundRectPath(c, 110, 1020, 860, 290, 32);
    c.fill();
    c.stroke();
    c.fillStyle = '#2D2A26';
    c.textAlign = 'center';
    c.font = '800 34px "Plus Jakarta Sans", sans-serif';
    wrapCanvasText(c, ov.pollQuestion || 'Vote below!', 540, 1085, 790, 40);
    c.fillStyle = '#7FA38D';
    roundRectPath(c, 150, 1170, 370, 96, 22);
    c.fill();
    c.stroke();
    c.fillStyle = '#D97D6E';
    roundRectPath(c, 560, 1170, 370, 96, 22);
    c.fill();
    c.stroke();
    c.fillStyle = '#FFFFFF';
    c.font = '800 30px "Plus Jakarta Sans", sans-serif';
    c.fillText(ov.pollYes || 'YES', 335, 1228);
    c.fillText(ov.pollNo || 'NO', 745, 1228);
  }

  c.restore();
}

function drawWordCaptions(c: CanvasRenderingContext2D, slide: StorySlide, t: number) {
  const words = slide.dialogue.trim().split(/\s+/);
  if (!words.length) return;
  const cachedBuf = audioBufferCache.get(slide.id);
  const speechDur = cachedBuf ? cachedBuf.duration : Math.max(1.5, slide.duration - 0.3);
  const progress = Math.min(0.999, Math.max(0, t / speechDur));
  const activeIdx = Math.floor(progress * words.length);
  const chunkStart = Math.floor(activeIdx / 3) * 3;
  const chunk = words.slice(chunkStart, chunkStart + 3);

  c.save();
  c.textAlign = 'center';
  c.font = '800 54px "Plus Jakarta Sans", sans-serif';
  const y = 1685;

  if (slide.captionStyle === 'clean') {
    c.fillStyle = 'rgba(45, 42, 38, 0.86)';
    roundRectPath(c, 90, y - 64, CANVAS_W - 180, 98, 28);
    c.fill();
  }

  const totalText = chunk.join(' ');
  const fullW = c.measureText(totalText).width;
  let curX = CANVAS_W / 2 - fullW / 2;

  chunk.forEach((w, wi) => {
    const isCurrent = chunkStart + wi === activeIdx;
    const wWidth = c.measureText(w + ' ').width;
    const wx = curX + wWidth / 2 - c.measureText(' ').width / 2;
    c.save();
    c.translate(wx, y);
    if (isCurrent) c.scale(1.14, 1.14);
    c.lineWidth = 13;
    c.strokeStyle = '#2D2A26';
    c.lineJoin = 'round';
    c.strokeText(w, 0, 0);
    c.fillStyle = isCurrent
      ? slide.captionStyle === 'yellow'
        ? '#F2CE7E'
        : '#E68B7C'
      : '#FFFFFF';
    c.fillText(w, 0, 0);
    c.restore();
    curX += wWidth;
  });
  c.restore();
}

function wrapCanvasText(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
  align: CanvasTextAlign = 'center'
) {
  c.textAlign = align;
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (let i = 0; i < words.length; i++) {
    const test = line + words[i] + ' ';
    if (c.measureText(test).width > maxW && i > 0) {
      c.fillText(line.trim(), x, cy);
      line = words[i] + ' ';
      cy += lineH;
    } else {
      line = test;
    }
  }
  c.fillText(line.trim(), x, cy);
}
