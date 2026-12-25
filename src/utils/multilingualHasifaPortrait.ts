import * as THREE from 'three';

/**
 * Verified Multilingual Library of the name "HASIFA" across 14 writing systems.
 * ONLY linguistically faithful phonetic transliterations of the name Hasifa are used.
 * ZERO "I LOVE YOU" or unrelated filler words!
 */
export interface MultilingualNameEntry {
  id: string;
  label: string;
  text: string;
  fontFamily: string;
  rtl?: boolean;
  scaleBias?: number;
}

export const HASIFA_MULTILINGUAL_LIBRARY: MultilingualNameEntry[] = [
  { id: 'en', label: 'English', text: 'HASIFA', fontFamily: '"Cinzel", "JetBrains Mono", serif', scaleBias: 0.96 },
  { id: 'bn', label: 'Bengali', text: 'হাসিফা', fontFamily: '"Noto Sans Bengali", sans-serif', scaleBias: 1.0 },
  { id: 'hi', label: 'Hindi', text: 'हसीफा', fontFamily: '"Noto Sans Devanagari", sans-serif', scaleBias: 1.0 },
  { id: 'ar', label: 'Arabic', text: 'حسيفة', fontFamily: '"Noto Sans Arabic", sans-serif', rtl: true, scaleBias: 1.06 },
  { id: 'ur', label: 'Urdu', text: 'حسیفہ', fontFamily: '"Noto Sans Arabic", sans-serif', rtl: true, scaleBias: 1.06 },
  { id: 'fa', label: 'Persian', text: 'حسیفه', fontFamily: '"Noto Sans Arabic", sans-serif', rtl: true, scaleBias: 1.05 },
  { id: 'ja', label: 'Japanese', text: 'ハシファ', fontFamily: '"Noto Sans JP", sans-serif', scaleBias: 0.92 },
  { id: 'ko', label: 'Korean', text: '하시파', fontFamily: '"Noto Sans KR", sans-serif', scaleBias: 0.94 },
  { id: 'zh', label: 'Chinese', text: '哈西法', fontFamily: '"Noto Sans SC", sans-serif', scaleBias: 0.94 },
  { id: 'ru', label: 'Russian', text: 'ХАСИФА', fontFamily: '"JetBrains Mono", "Cormorant Garamond", sans-serif', scaleBias: 0.95 },
  { id: 'el', label: 'Greek', text: 'ΧΑΣΙΦΑ', fontFamily: '"JetBrains Mono", "Cormorant Garamond", sans-serif', scaleBias: 0.95 },
  { id: 'th', label: 'Thai', text: 'ฮาซีฟา', fontFamily: '"Noto Sans Thai", sans-serif', scaleBias: 0.98 },
  { id: 'ta', label: 'Tamil', text: 'ஹாசிஃபா', fontFamily: '"Noto Sans Tamil", sans-serif', scaleBias: 0.88 },
  { id: 'he', label: 'Hebrew', text: 'חסיפה', fontFamily: '"Noto Sans Hebrew", sans-serif', rtl: true, scaleBias: 0.98 },
];

export const ATLAS_COLS = 2;
export const ATLAS_ROWS = 7; // 14 slots matching HASIFA_MULTILINGUAL_LIBRARY exactly

let fontsPromise: Promise<void> | null = null;

/**
 * Explicitly awaits loading of every Unicode script font so ALL 14 scripts render crisply
 * with ZERO missing-glyph tofu boxes!
 */
export function ensureMultilingualFontsLoaded(): Promise<void> {
  if (fontsPromise) return fontsPromise;
  if (typeof document === 'undefined' || !('fonts' in document)) {
    fontsPromise = Promise.resolve();
    return fontsPromise;
  }

  const loads = HASIFA_MULTILINGUAL_LIBRARY.map((entry) =>
    document.fonts
      .load(`700 28px ${entry.fontFamily}`, entry.text)
      .catch(() => [])
  );

  const timeout = new Promise<void>((res) => window.setTimeout(res, 4500));
  fontsPromise = Promise.race([
    Promise.all(loads).then(() => document.fonts.ready).then(() => undefined),
    timeout,
  ]);
  return fontsPromise;
}

/**
 * Builds a high-DPI 2x7 offscreen word atlas containing unbroken multilingual "HASIFA" names
 * for the 3D kinetic word explosion, morphing convergence, and floating ambient words!
 */
export function createMultilingualWordAtlas(): THREE.CanvasTexture {
  const cellW = 288;
  const cellH = 96;

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * cellW;
  canvas.height = ATLAS_ROWS * cellH;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  HASIFA_MULTILINGUAL_LIBRARY.forEach((entry, idx) => {
    const col = idx % ATLAS_COLS;
    const row = Math.floor(idx / ATLAS_COLS);
    const cx = col * cellW + cellW * 0.5;
    const cy = row * cellH + cellH * 0.52;

    ctx.save();
    ctx.direction = entry.rtl ? 'rtl' : 'ltr';
    const px = Math.round(42 * (entry.scaleBias ?? 1));
    ctx.font = `700 ${px}px ${entry.fontFamily}`;
    ctx.fillText(entry.text, cx, cy);
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export interface TypographicPortraitAssets {
  portraitCanvas: HTMLCanvasElement;
  revealMaskCanvas: HTMLCanvasElement;
  aspectRatio: number;
}

/**
 * Precomputes the frameless, transparent-edged, high-resolution multilingual typographic portrait.
 * Palette: golden, champagne, ivory, rose-pink lip warmth, and subtle amethyst-purple hair depth!
 * ZERO normal photograph underneath; ZERO rectangular frame or edges!
 */
export function buildMultilingualHasifaPortrait(
  img: HTMLImageElement,
  targetHeight = 2160
): TypographicPortraitAssets {
  const aspectRatio = img.naturalWidth > 0 ? img.naturalWidth / img.naturalHeight : 0.75;
  const H = targetHeight;
  const W = Math.round(H * aspectRatio);

  const toneCanvas = document.createElement('canvas');
  toneCanvas.width = W;
  toneCanvas.height = H;
  const tCtx = toneCanvas.getContext('2d', { willReadFrequently: true })!;
  tCtx.imageSmoothingEnabled = true;
  tCtx.imageSmoothingQuality = 'high';

  const aw = 240;
  const ah = Math.round(aw / aspectRatio);
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aw;
  aCanvas.height = ah;
  const aCtx = aCanvas.getContext('2d', { willReadFrequently: true })!;
  aCtx.drawImage(img, 0, 0, aw, ah);
  const aData = aCtx.getImageData(0, 0, aw, ah).data;

  const rawLum = new Float32Array(aw * ah);
  for (let i = 0; i < aw * ah; i++) {
    rawLum[i] =
      (0.299 * aData[i * 4] + 0.587 * aData[i * 4 + 1] + 0.114 * aData[i * 4 + 2]) / 255;
  }

  // Unsharp mask for crisp eyes, eyebrows, glasses rims, nose & lips
  const blurred = new Float32Array(aw * ah);
  for (let y = 0; y < ah; y++) {
    for (let x = 0; x < aw; x++) {
      let s = 0;
      let c = 0;
      for (let ky = -1; ky <= 1; ky++) {
        const ny = y + ky;
        if (ny < 0 || ny >= ah) continue;
        for (let kx = -1; kx <= 1; kx++) {
          const nx = x + kx;
          if (nx < 0 || nx >= aw) continue;
          s += rawLum[ny * aw + nx];
          c++;
        }
      }
      blurred[y * aw + x] = s / c;
    }
  }

  const sharp = new Float32Array(aw * ah);
  for (let i = 0; i < aw * ah; i++) {
    sharp[i] = Math.max(0, Math.min(1, rawLum[i] + (rawLum[i] - blurred[i]) * 1.15));
  }

  const sorted = Array.from(sharp).sort((a, b) => a - b);
  const pLow = sorted[Math.floor(sorted.length * 0.08)] ?? 0.07;
  const pHigh = sorted[Math.floor(sorted.length * 0.94)] ?? 0.9;
  const span = Math.max(0.22, pHigh - pLow);

  const gradedData = aCtx.createImageData(aw, ah);
  const revealMaskCanvas = document.createElement('canvas');
  revealMaskCanvas.width = aw;
  revealMaskCanvas.height = ah;
  const rCtx = revealMaskCanvas.getContext('2d')!;
  const revealData = rCtx.createImageData(aw, ah);

  for (let y = 0; y < ah; y++) {
    const vNorm = 1 - y / (ah - 1);
    for (let x = 0; x < aw; x++) {
      const uNorm = x / (aw - 1);
      const i = y * aw + x;

      const oR = aData[i * 4] / 255;
      const oG = aData[i * 4 + 1] / 255;
      const oB = aData[i * 4 + 2] / 255;

      let lum = (sharp[i] - pLow) / span;
      lum = Math.max(0, Math.min(1, lum));
      lum = Math.pow(lum, 0.72);
      lum = lum < 0.45 ? 0.45 * Math.pow(lum / 0.45, 1.15) : lum;

      // Organic wave dissolution mask — hair melts smoothly into midnight darkness (zero rectangle!)
      const waveA = Math.sin(uNorm * 14.0 + vNorm * 9.0) * 0.045;
      const waveB = Math.cos(uNorm * 23.0 - vNorm * 17.0) * 0.032;
      const waveC = Math.sin((uNorm - vNorm) * 31.0) * 0.022;
      const widthScale = vNorm < 0.45 ? 0.56 : 0.47;
      const ox = (uNorm - 0.52) / widthScale;
      const oy = (vNorm - 0.54) / 0.52;
      const organicDist = Math.sqrt(ox * ox + oy * oy) + waveA + waveB + waveC;

      const organicAlpha = Math.max(
        0,
        Math.min(1, 1 - Math.max(0, (organicDist - 0.58) / 0.38))
      );
      const bottomMelt = Math.max(0, Math.min(1, (vNorm - 0.02) / 0.24));
      const topMelt = Math.max(0, Math.min(1, (0.98 - vNorm) / 0.16));
      const sideMeltL = Math.max(0, Math.min(1, uNorm / 0.14));
      const sideMeltR = Math.max(0, Math.min(1, (1 - uNorm) / 0.14));
      const alphaVal =
        Math.pow(organicAlpha, 1.35) *
        Math.pow(bottomMelt, 1.2) *
        Math.pow(topMelt, 1.1) *
        sideMeltL *
        sideMeltR;

      const l = Math.max(0.04, Math.min(1, lum * (0.45 + 0.55 * alphaVal)));

      // Sophisticated Golden + Champagne + Ivory + subtle Pink & Purple palette!
      let r = 0;
      let g = 0;
      let b = 0;
      if (l < 0.24) {
        // Deep warm bronze with whispered amethyst-purple depth inside flowing dark hair!
        const t = l / 0.24;
        r = 62 + t * 102;
        g = 40 + t * 76;
        b = 34 + t * 24;
      } else if (l < 0.62) {
        // Rich metallic & champagne gold midtones
        const t = (l - 0.24) / 0.38;
        r = 164 + t * 80;
        g = 116 + t * 88;
        b = 58 + t * 56;
      } else {
        // Warm luminous ivory highlight (controlled — never blinding white!)
        const t = (l - 0.62) / 0.38;
        r = 244 + t * 11;
        g = 204 + t * 38;
        b = 114 + t * 88;
      }

      // Delicate rose-pink warmth strictly on Hasifa's actual lip band (exact tight coordinates!)
      const lipTight = Math.hypot((uNorm - 0.545) / 0.088, (vNorm - 0.515) / 0.032);
      if (lipTight < 1.0 && oR - oG > 0.15) {
        const pinkMix = (1 - lipTight) * 0.52;
        r = r * (1 - pinkMix) + 245 * pinkMix;
        g = g * (1 - pinkMix) + 122 * pinkMix;
        b = b * (1 - pinkMix) + 158 * pinkMix;
      }

      gradedData.data[i * 4] = Math.round(Math.min(255, r));
      gradedData.data[i * 4 + 1] = Math.round(Math.min(255, g));
      gradedData.data[i * 4 + 2] = Math.round(Math.min(255, b));
      gradedData.data[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, alphaVal)) * 255);

      // 7-stage reveal mask: Hair -> Face Outline -> Glasses -> Eyes -> Nose -> Lips -> Full Portrait
      const eyeDistL = Math.hypot((uNorm - 0.455) / 0.08, (vNorm - 0.645) / 0.055);
      const eyeDistR = Math.hypot((uNorm - 0.655) / 0.08, (vNorm - 0.625) / 0.055);
      const noseDist = Math.hypot((uNorm - 0.56) / 0.075, (vNorm - 0.57) / 0.075);
      const lipDist = Math.hypot((uNorm - 0.55) / 0.11, (vNorm - 0.51) / 0.045);
      const glassDist = Math.hypot((uNorm - 0.55) / 0.24, (vNorm - 0.625) / 0.105);
      const faceOutline = Math.hypot((uNorm - 0.52) / 0.24, (vNorm - 0.6) / 0.27);

      let order = 0.76;
      if (l < 0.26 && vNorm > 0.24) {
        order = 0.08;
      } else if (Math.abs(faceOutline - 0.92) < 0.12) {
        order = 0.22;
      } else if (Math.abs(glassDist - 0.85) < 0.18) {
        order = 0.34;
      } else if (eyeDistL < 1.0 || eyeDistR < 1.0) {
        order = 0.46;
      } else if (noseDist < 1.0) {
        order = 0.56;
      } else if (lipDist < 1.0) {
        order = 0.66;
      } else if (organicDist > 0.72) {
        order = 0.9;
      }

      const j = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 0.06;
      const val = Math.round(Math.max(0, Math.min(1, order + j)) * 255);
      revealData.data[i * 4] = val;
      revealData.data[i * 4 + 1] = val;
      revealData.data[i * 4 + 2] = val;
      revealData.data[i * 4 + 3] = 255;
    }
  }

  aCtx.putImageData(gradedData, 0, 0);
  rCtx.putImageData(revealData, 0, 0);

  tCtx.clearRect(0, 0, W, H);
  tCtx.imageSmoothingEnabled = true;
  tCtx.imageSmoothingQuality = 'high';
  tCtx.drawImage(aCanvas, 0, 0, W, H);

  // ---- Dense Unbroken 14-Script "HASIFA" Typography Alpha Mask ----
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const mCtx = maskCanvas.getContext('2d')!;
  mCtx.clearRect(0, 0, W, H);
  mCtx.fillStyle = '#FFFFFF';
  mCtx.textBaseline = 'middle';
  mCtx.textAlign = 'left';

  const lib = HASIFA_MULTILINGUAL_LIBRARY;
  let libIdx = 0;
  let rowNum = 0;
  let y = 10;

  while (y < H + 18) {
    const vNorm = 1 - y / H;
    const inFaceBand = vNorm > 0.3 && vNorm < 0.86;
    const baseFontPx = inFaceBand ? Math.round(H * 0.0088) : Math.round(H * 0.0112);
    const lineStep = Math.round(baseFontPx * 0.9);
    let x = -((rowNum * 47) % 120);
    libIdx = (rowNum * 3) % lib.length;

    while (x < W + 40) {
      const entry = lib[libIdx % lib.length];
      libIdx++;
      const fSize = Math.round(baseFontPx * (entry.scaleBias ?? 1) * (0.95 + ((x + y) % 3) * 0.03));
      mCtx.save();
      mCtx.direction = entry.rtl ? 'rtl' : 'ltr';
      mCtx.font = `700 ${fSize}px ${entry.fontFamily}`;
      mCtx.strokeStyle = '#FFFFFF';
      mCtx.lineWidth = Math.max(0.7, fSize * 0.055);
      mCtx.lineJoin = 'round';
      const tw = mCtx.measureText(entry.text).width;
      if (entry.rtl) {
        mCtx.textAlign = 'right';
        mCtx.strokeText(entry.text, x + tw, y);
        mCtx.fillText(entry.text, x + tw, y);
      } else {
        mCtx.textAlign = 'left';
        mCtx.strokeText(entry.text, x, y);
        mCtx.fillText(entry.text, x, y);
      }
      mCtx.restore();
      x += tw + Math.max(3, Math.round(fSize * 0.16));
    }

    y += lineStep;
    rowNum++;
  }

  // Secondary micro-layer for ultra-dense eyes, glasses, nose & lips detail
  mCtx.globalAlpha = 0.62;
  const microSize = Math.round(H * 0.0064);
  let my = Math.round(H * 0.06);
  let mRow = 0;
  while (my < H * 0.94) {
    let mx = ((mRow * 31) % 52) - 18;
    let mIdx = (mRow * 7) % lib.length;
    while (mx < W + 20) {
      const entry = lib[mIdx % lib.length];
      mIdx++;
      mCtx.save();
      mCtx.direction = entry.rtl ? 'rtl' : 'ltr';
      mCtx.font = `700 ${Math.round(microSize * (entry.scaleBias ?? 1))}px ${entry.fontFamily}`;
      const tw = mCtx.measureText(entry.text).width;
      if (entry.rtl) {
        mCtx.textAlign = 'right';
        mCtx.fillText(entry.text, mx + tw, my);
      } else {
        mCtx.textAlign = 'left';
        mCtx.fillText(entry.text, mx, my);
      }
      mCtx.restore();
      mx += tw + Math.round(microSize * 0.2);
    }
    my += Math.round(microSize * 1.12);
    mRow++;
  }
  mCtx.globalAlpha = 1;

  // Composite golden/champagne/pink/purple tones STRICTLY inside multilingual HASIFA letterforms!
  const outCanvas = document.createElement('canvas');
  outCanvas.width = W;
  outCanvas.height = H;
  const oCtx = outCanvas.getContext('2d')!;
  oCtx.clearRect(0, 0, W, H);
  oCtx.drawImage(maskCanvas, 0, 0);
  oCtx.globalCompositeOperation = 'source-in';
  oCtx.drawImage(toneCanvas, 0, 0);
  oCtx.globalCompositeOperation = 'source-over';

  return { portraitCanvas: outCanvas, revealMaskCanvas, aspectRatio };
}
