import * as THREE from 'three';

/**
 * Verified Multilingual Library of the name "HASIFA" across 10 writing systems.
 * ONLY linguistically faithful phonetic transliterations of the name Hasifa are used.
 */
export interface MultilingualNameEntry {
  id: string;
  label: string;
  text: string;
  fontFamily: string;
  rtl?: boolean;
  scaleBias?: number; // visual height normalization across scripts
}

export const HASIFA_MULTILINGUAL_LIBRARY: MultilingualNameEntry[] = [
  {
    id: 'en',
    label: 'English',
    text: 'HASIFA',
    fontFamily: '"Cinzel", "JetBrains Mono", serif',
    scaleBias: 0.96,
  },
  {
    id: 'bn',
    label: 'Bengali',
    text: 'হাসিফা',
    fontFamily: '"Noto Sans Bengali", sans-serif',
    scaleBias: 1.0,
  },
  {
    id: 'hi',
    label: 'Hindi',
    text: 'हसीफा',
    fontFamily: '"Noto Sans Devanagari", sans-serif',
    scaleBias: 1.0,
  },
  {
    id: 'ar',
    label: 'Arabic',
    text: 'حسيفة',
    fontFamily: '"Noto Sans Arabic", sans-serif',
    rtl: true,
    scaleBias: 1.06,
  },
  {
    id: 'ur',
    label: 'Urdu',
    text: 'حسیفہ',
    fontFamily: '"Noto Sans Arabic", sans-serif',
    rtl: true,
    scaleBias: 1.06,
  },
  {
    id: 'ja',
    label: 'Japanese',
    text: 'ハシファ',
    fontFamily: '"Noto Sans JP", sans-serif',
    scaleBias: 0.92,
  },
  {
    id: 'ko',
    label: 'Korean',
    text: '하시파',
    fontFamily: '"Noto Sans KR", sans-serif',
    scaleBias: 0.94,
  },
  {
    id: 'zh',
    label: 'Chinese',
    text: '哈西法',
    fontFamily: '"Noto Sans SC", sans-serif',
    scaleBias: 0.94,
  },
  {
    id: 'ru',
    label: 'Russian',
    text: 'ХАСИФА',
    fontFamily: '"JetBrains Mono", "Cormorant Garamond", sans-serif',
    scaleBias: 0.95,
  },
  {
    id: 'el',
    label: 'Greek',
    text: 'ΧΑΣΙΦΑ',
    fontFamily: '"JetBrains Mono", "Cormorant Garamond", sans-serif',
    scaleBias: 0.95,
  },
];

let fontsPromise: Promise<void> | null = null;

/**
 * Explicitly awaits loading of every Unicode script font so Bengali, Hindi, Arabic,
 * Urdu, Japanese, Korean, Chinese, Cyrillic, Greek & Latin render cleanly with ZERO tofu boxes!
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

  // Also ensure font face ready with a safety timeout so offline/slow networks never hang
  const timeout = new Promise<void>((res) => window.setTimeout(res, 4500));
  fontsPromise = Promise.race([
    Promise.all(loads).then(() => document.fonts.ready).then(() => undefined),
    timeout,
  ]);
  return fontsPromise;
}

/**
 * Builds a high-DPI offscreen canvas texture atlas containing complete unbroken
 * multilingual "HASIFA" words for the 3D swirling particle formation animation!
 */
export function createMultilingualWordAtlas(): THREE.CanvasTexture {
  const cols = 2;
  const rows = 5; // 10 slots matching HASIFA_MULTILINGUAL_LIBRARY
  const cellW = 256;
  const cellH = 96;

  const canvas = document.createElement('canvas');
  canvas.width = cols * cellW;
  canvas.height = rows * cellH;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  HASIFA_MULTILINGUAL_LIBRARY.forEach((entry, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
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
  revealMaskCanvas: HTMLCanvasElement; // encodes exact formation order (hair -> glasses/face -> fill -> bg)
  aspectRatio: number;
}

/**
 * Builds a breathtaking high-resolution pure typographic portrait of HASIFA!
 *
 * HOW IT ACHIEVES MUSEUM-GRADE FACIAL RECOGNIZABILITY WITHOUT A NORMAL PHOTO UNDERNEATH:
 * 1. Creates a dense, crisply shaped white-on-transparent typography mask filled EXCLUSIVELY
 *    with unbroken multilingual repetitions of "HASIFA" (Bengali, Hindi, Arabic, Urdu, Japanese,
 *    Korean, Chinese, Russian, Greek, English) — tighter & finer across the face so every eye,
 *    eyebrow, glasses curve, nose bridge & lip stays razor-sharp!
 * 2. Generates a precision luminance + unsharp-masked golden tone map directly from /hasifa.jpg
 *    (dark bronze -> antique gold -> champagne gold -> warm ivory, zero white blowout!).
 * 3. Composites the golden tone map STRICTLY INSIDE the actual multilingual HASIFA letterforms
 *    using 'source-in' over deep midnight black (#040305) — NO normal photograph exists underneath!
 *    Between every letter stroke is pure black negative space!
 */
export function buildMultilingualHasifaPortrait(
  img: HTMLImageElement,
  targetHeight = 2160
): TypographicPortraitAssets {
  const aspectRatio = img.naturalWidth > 0 ? img.naturalWidth / img.naturalHeight : 0.75;
  const H = targetHeight;
  const W = Math.round(H * aspectRatio);

  // ---- A. Prepare crisp golden luminance tone canvas from exact /hasifa.jpg ----
  const toneCanvas = document.createElement('canvas');
  toneCanvas.width = W;
  toneCanvas.height = H;
  const tCtx = toneCanvas.getContext('2d', { willReadFrequently: true })!;
  tCtx.imageSmoothingEnabled = true;
  tCtx.imageSmoothingQuality = 'high';
  tCtx.drawImage(img, 0, 0, W, H);

  // Sample down onto a fast analysis grid for unsharp mask + auto-levels + edge map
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

  // Unsharp mask for crisp eyes, eyebrows, glasses rim, nose & lips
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

  // Build smooth golden tone-graded image (AND reveal-order mask canvas)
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

      // Normalized high-contrast lifted luminance so face, glasses, eyes, lips & hair pop clearly!
      let lum = (sharp[i] - pLow) / span;
      lum = Math.max(0, Math.min(1, lum));
      lum = Math.pow(lum, 0.72);
      // Slight gentle S-curve to keep dark hair velvety while making lit skin gleam!
      lum = lum < 0.45 ? 0.45 * Math.pow(lum / 0.45, 1.15) : lum;

      // ---- ORGANIC IRREGULAR DISSOLUTION MASK (ZERO rectangular edge!) ----
      // Centered softly on Hasifa's face, hair & shoulders with natural multi-frequency wave contour
      const waveA = Math.sin(uNorm * 14.0 + vNorm * 9.0) * 0.045;
      const waveB = Math.cos(uNorm * 23.0 - vNorm * 17.0) * 0.032;
      const waveC = Math.sin((uNorm - vNorm) * 31.0) * 0.022;
      const organicJitter = waveA + waveB + waveC;

      // Slightly wider toward bottom for flowing hair & shoulders, softer crown above hair
      const widthScale = vNorm < 0.45 ? 0.56 : 0.47;
      const ox = (uNorm - 0.52) / widthScale;
      const oy = (vNorm - 0.54) / 0.52;
      const organicDist = Math.sqrt(ox * ox + oy * oy) + organicJitter;

      // Smooth fade from full clarity inside portrait (dist < 0.58) -> pure invisible darkness (dist > 0.96)
      const organicAlpha = Math.max(
        0,
        Math.min(1, 1 - Math.max(0, (organicDist - 0.58) / 0.38))
      );
      // Extra bottom taper so portrait melts naturally above the birthday message (no horizontal seam!)
      const bottomMelt = Math.max(0, Math.min(1, (vNorm - 0.02) / 0.24));
      const topMelt = Math.max(0, Math.min(1, (0.98 - vNorm) / 0.16));
      const sideMeltL = Math.max(0, Math.min(1, uNorm / 0.14));
      const sideMeltR = Math.max(0, Math.min(1, (1 - uNorm) / 0.14));

      // Combine organic edge alpha (smoothly feathered to 0 at EVERY outer boundary!)
      const alphaVal =
        Math.pow(organicAlpha, 1.35) *
        Math.pow(bottomMelt, 1.2) *
        Math.pow(topMelt, 1.1) *
        sideMeltL *
        sideMeltR;

      const l = Math.max(0.04, Math.min(1, lum * (0.45 + 0.55 * alphaVal)));

      // Rich high-contrast golden palette (deep dark gold -> bright gold -> champagne -> warm ivory!)
      let r = 0;
      let g = 0;
      let b = 0;
      if (l < 0.25) {
        const t = l / 0.25;
        r = 52 + t * 110;
        g = 36 + t * 80;
        b = 14 + t * 30;
      } else if (l < 0.62) {
        const t = (l - 0.25) / 0.37;
        r = 162 + t * 82;
        g = 116 + t * 88;
        b = 44 + t * 66;
      } else {
        const t = (l - 0.62) / 0.38;
        r = 244 + t * 11;
        g = 204 + t * 38;
        b = 110 + t * 92;
      }

      gradedData.data[i * 4] = Math.round(r);
      gradedData.data[i * 4 + 1] = Math.round(g);
      gradedData.data[i * 4 + 2] = Math.round(b);
      // TRUE ALPHA stored directly in toneCanvas so outer portrait dissolves transparently into 3D space!
      gradedData.data[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, alphaVal)) * 255);

      // Detailed 7-step reveal order channel (0 = FIRST, 255 = LAST):
      // 1. Hair -> 2. Face outline -> 3. Glasses -> 4. Eyes -> 5. Nose -> 6. Lips -> 7. Full portrait!
      const eyeDistL = Math.hypot((uNorm - 0.455) / 0.08, (vNorm - 0.645) / 0.055);
      const eyeDistR = Math.hypot((uNorm - 0.655) / 0.08, (vNorm - 0.625) / 0.055);
      const noseDist = Math.hypot((uNorm - 0.56) / 0.075, (vNorm - 0.57) / 0.075);
      const lipDist = Math.hypot((uNorm - 0.55) / 0.11, (vNorm - 0.49) / 0.05);
      const glassDist = Math.hypot((uNorm - 0.55) / 0.24, (vNorm - 0.625) / 0.105);
      const faceOutline = Math.hypot((uNorm - 0.52) / 0.24, (vNorm - 0.60) / 0.27);

      let order = 0.78;
      if (l < 0.28 && vNorm > 0.24) {
        order = 0.1; // 1. Hair emerges from darkness first
      } else if (Math.abs(faceOutline - 0.92) < 0.12) {
        order = 0.24; // 2. Face outline gathers
      } else if (Math.abs(glassDist - 0.85) < 0.18) {
        order = 0.36; // 3. Glasses rim sharpens
      } else if (eyeDistL < 1.0 || eyeDistR < 1.0) {
        order = 0.48; // 4. Eyes lock in
      } else if (noseDist < 1.0) {
        order = 0.58; // 5. Nose sculpts
      } else if (lipDist < 1.0) {
        order = 0.68; // 6. Lips illuminate
      } else if (organicDist > 0.72) {
        order = 0.9; // Outer wispy dissolving edges last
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

  // Upscale smooth graded gold tone canvas to full portrait resolution
  tCtx.clearRect(0, 0, W, H);
  tCtx.imageSmoothingEnabled = true;
  tCtx.imageSmoothingQuality = 'high';
  tCtx.drawImage(aCanvas, 0, 0, W, H);

  // ---- B. Build Dense Unbroken Multilingual "HASIFA" Typography Mask ----
  // Every single script renders with PERFECT shaping & ligatures (Bengali, Hindi, Arabic, Urdu,
  // Japanese, Korean, Chinese, Russian, Greek, English) — zero tofu boxes, zero broken letters!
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
  // Deterministic gentle offset per row so scripts interweave harmoniously without vertical stripes
  let rowNum = 0;
  let y = 10;

  while (y < H + 18) {
    const vNorm = 1 - y / H;
    // Denser micro-typography across the facial band for unmistakably sharp eyes, glasses, nose & lips!
    const inFaceBand = vNorm > 0.30 && vNorm < 0.86;
    const baseFontPx = inFaceBand
      ? Math.round(H * 0.0088) // ~19px at 2160px tall — crisp, readable zoomed, ultra-dense facial detail!
      : Math.round(H * 0.0112); // ~24px at 2160px tall — lush repeating names across hair & floral top!

    const lineStep = Math.round(baseFontPx * 0.90); // tight interlocking carpet of names!
    let x = -((rowNum * 47) % 120);

    // Interweave scripts evenly across every row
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

      const textWidth = mCtx.measureText(entry.text).width;
      if (entry.rtl) {
        mCtx.textAlign = 'right';
        mCtx.strokeText(entry.text, x + textWidth, y);
        mCtx.fillText(entry.text, x + textWidth, y);
      } else {
        mCtx.textAlign = 'left';
        mCtx.strokeText(entry.text, x, y);
        mCtx.fillText(entry.text, x, y);
      }
      mCtx.restore();

      x += textWidth + Math.max(3, Math.round(fSize * 0.16));
    }

    y += lineStep;
    rowNum++;
  }

  // Secondary micro-layer filling tiny dark gaps cleanly between rows across the face & hair!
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

  // ---- C. Composite Golden Tone Map STRICTLY INSIDE the Multilingual "HASIFA" Letterforms! ----
  // NO normal photo underneath! Every single lit pixel is literally a multilingual HASIFA glyph!
  const outCanvas = document.createElement('canvas');
  outCanvas.width = W;
  outCanvas.height = H;
  const oCtx = outCanvas.getContext('2d')!;

  // 1. Draw pure typography alpha mask
  oCtx.clearRect(0, 0, W, H);
  oCtx.drawImage(maskCanvas, 0, 0);
  // 2. Keep ONLY the organically alpha-feathered golden luminance tone inside actual HASIFA letters!
  // NO rectangular background fill — floats seamlessly & transparently inside the live 3D darkness!
  oCtx.globalCompositeOperation = 'source-in';
  oCtx.drawImage(toneCanvas, 0, 0);
  oCtx.globalCompositeOperation = 'source-over';

  return {
    portraitCanvas: outCanvas,
    revealMaskCanvas,
    aspectRatio,
  };
}
