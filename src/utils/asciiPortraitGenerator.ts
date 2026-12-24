/**
 * Pure Canvas/ImageData High-Definition Optical-Fill ASCII Portrait Generator for HASIFA.
 * Strictly separated from Three.js particle animation.
 *
 * Uses true positive optical-density mapping on a midnight-black background so Hasifa's
 * face, eyes, eyebrows, rounded glasses, nose, lips, flowing dark wavy hair, and top
 * are INSTANTLY recognizable purely from crisp monospace ASCII characters:
 *   @ # % & * + = - : . / \ | ( ) [ ]
 *
 * Key recognizability principles:
 * - Native JetBrains Mono cell aspect ratio (~0.60 width:height) — zero stretching!
 * - Zero artificial oval masks or hard rectangular background cutouts!
 * - True optical fill-factor ramp (brighter lit skin planes = higher-fill dense gold chars;
 *   darker hair & shadows = lighter/sparser dim bronze chars) so lighting reads 3D & natural!
 * - Subtle directional Sobel edge strokes strictly on crisp strong edges (glasses rim, hair outline).
 */

export interface AsciiCell {
  col: number;
  row: number;
  char: string;
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  alpha: number; // 0..1
  lum: number; // 0..1
  edge: number; // 0..1
  layer: 0 | 1 | 2 | 3; // formation animation order
  normX: number; // -0.5 .. +0.5
  normY: number; // -0.5 .. +0.5 (+Y is up)
}

export interface AsciiPortraitResult {
  cols: number;
  rows: number;
  cells: AsciiCell[];
  aspectRatio: number;
}

// Classic optical-density ASCII ramp: LOW ink coverage (darks) -> HIGH ink coverage (bright lit planes!)
const OPTICAL_RAMP = [' ', '.', ':', '-', '=', '+', '*', '&', '%', '#', '@'];

export function generateAsciiPortrait(
  img: HTMLImageElement,
  cols = 124,
  rows = 100
): AsciiPortraitResult {
  const aspectRatio = img.naturalWidth > 0 ? img.naturalWidth / img.naturalHeight : 0.75;

  // Step 1: High-quality resampling onto exact (cols × rows) monospace grid
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = cols;
  sampleCanvas.height = rows;
  const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, cols, rows);
  const imgData = ctx.getImageData(0, 0, cols, rows).data;

  // Step 2: Perceived grayscale luminance + RGB arrays
  const rawLum = new Float32Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    rawLum[i] =
      (0.299 * imgData[i * 4] + 0.587 * imgData[i * 4 + 1] + 0.114 * imgData[i * 4 + 2]) / 255;
  }

  // Step 3: Gentle unsharp mask so eyelashes, irises, glasses frames, nose & lips stay crisp
  const blurred = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let sum = 0;
      let count = 0;
      for (let ky = -1; ky <= 1; ky++) {
        const ny = y + ky;
        if (ny < 0 || ny >= rows) continue;
        for (let kx = -1; kx <= 1; kx++) {
          const nx = x + kx;
          if (nx < 0 || nx >= cols) continue;
          sum += rawLum[ny * cols + nx];
          count++;
        }
      }
      blurred[y * cols + x] = sum / count;
    }
  }

  // Compute robust percentile range for balanced contrast without clipping highlights
  const sharpened = new Float32Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    let v = rawLum[i] + (rawLum[i] - blurred[i]) * 0.9;
    sharpened[i] = Math.max(0, Math.min(1, v));
  }

  // Build sorted luminance histogram for gentle auto-leveling (prevents dark muddy output!)
  const sorted = Array.from(sharpened).sort((a, b) => a - b);
  const pLow = sorted[Math.floor(sorted.length * 0.04)] ?? 0.04;
  const pHigh = sorted[Math.floor(sorted.length * 0.96)] ?? 0.94;
  const span = Math.max(0.25, pHigh - pLow);

  const cells: AsciiCell[] = [];

  for (let row = 0; row < rows; row++) {
    const vNorm = 1 - row / (rows - 1); // 0 bottom -> 1 top
    const normY = vNorm - 0.5;

    for (let col = 0; col < cols; col++) {
      const uNorm = col / (cols - 1); // 0 left -> 1 right
      const normX = uNorm - 0.5;
      const idx = row * cols + col;

      // Normalized auto-leveled luminance with lifted photographic gamma (brings out eyes, glasses & hair!)
      let lum = (sharpened[idx] - pLow) / span;
      lum = Math.max(0, Math.min(1, lum));
      lum = Math.pow(lum, 0.76);

      // Sobel gradient magnitude for crisp subtle feature contour preservation
      let gx = 0;
      let gy = 0;
      if (col > 0 && col < cols - 1 && row > 0 && row < rows - 1) {
        gx =
          -sharpened[(row - 1) * cols + (col - 1)] +
          sharpened[(row - 1) * cols + (col + 1)] -
          2 * sharpened[row * cols + (col - 1)] +
          2 * sharpened[row * cols + (col + 1)] -
          sharpened[(row + 1) * cols + (col - 1)] +
          sharpened[(row + 1) * cols + (col + 1)];
        gy =
          -sharpened[(row - 1) * cols + (col - 1)] -
          2 * sharpened[(row - 1) * cols + col] -
          sharpened[(row - 1) * cols + (col + 1)] +
          sharpened[(row + 1) * cols + (col - 1)] +
          2 * sharpened[(row + 1) * cols + col] +
          sharpened[(row + 1) * cols + (col + 1)];
      }
      const edge = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 1.15);

      // Gentle smooth edge vignette (NO hard box seams or artificial egg masks!)
      const rx = (uNorm - 0.5) / 0.56;
      const ry = (vNorm - 0.5) / 0.57;
      const radialDist = Math.sqrt(rx * rx + ry * ry);
      const softVig = 1 - Math.max(0, Math.min(1, (radialDist - 0.85) / 0.4)) * 0.3;

      const finalLum = Math.max(0, Math.min(1, lum * softVig));

      // Pure silky optical-density character selection — preserves every subtle eye, lip, glasses & hair nuance!
      const rampIdx = Math.min(
        OPTICAL_RAMP.length - 1,
        Math.max(0, Math.round(finalLum * (OPTICAL_RAMP.length - 1)))
      );
      const char = OPTICAL_RAMP[rampIdx];

      // Unified, timeless luxury golden palette (bronze -> metallic gold -> champagne ivory)
      // Zero blotchy red chin patch, zero blown-out harsh white glare!
      let cr = 0;
      let cg = 0;
      let cb = 0;
      if (finalLum < 0.25) {
        const t = finalLum / 0.25;
        cr = 86 + t * 84; // 86 -> 170
        cg = 60 + t * 62; // 60 -> 122
        cb = 24 + t * 28; // 24 -> 52
      } else if (finalLum < 0.65) {
        const t = (finalLum - 0.25) / 0.4;
        cr = 170 + t * 64; // 170 -> 234
        cg = 122 + t * 68; // 122 -> 190
        cb = 52 + t * 48; // 52 -> 100
      } else {
        const t = (finalLum - 0.65) / 0.35;
        cr = 234 + t * 18; // 234 -> 252
        cg = 190 + t * 42; // 190 -> 232
        cb = 100 + t * 82; // 100 -> 182
      }

      // Smooth readable alpha across the entire portrait
      const alpha = finalLum < 0.04 ? 0.2 : Math.min(1, 0.58 + finalLum * 0.42);

      // Clean layered formation order:
      // 0: Hair & outer silhouette gather first
      // 1: Glasses, eyes, eyebrows, nose & lips sharpen next
      // 2: Facial tones, cheeks, forehead & floral top fill in
      // 3: Soft background edges settle last
      const isCenterFace =
        Math.hypot((uNorm - 0.51) / 0.28, (vNorm - 0.61) / 0.28) < 1.0;

      let layer: 0 | 1 | 2 | 3 = 2;
      if (radialDist > 0.92) {
        layer = 3;
      } else if (finalLum < 0.26 && vNorm > 0.24) {
        layer = 0; // Long dark wavy hair & silhouette first!
      } else if (isCenterFace && (edge > 0.24 || finalLum < 0.4)) {
        layer = 1; // Glasses, eyes, brows, nose & lips!
      } else {
        layer = 2;
      }

      cells.push({
        col,
        row,
        char,
        r: Math.round(Math.max(0, Math.min(255, cr))),
        g: Math.round(Math.max(0, Math.min(255, cg))),
        b: Math.round(Math.max(0, Math.min(255, cb))),
        alpha,
        lum: finalLum,
        edge,
        layer,
        normX,
        normY,
      });
    }
  }

  return { cols, rows, cells, aspectRatio };
}

/**
 * Renders the pure ASCII portrait onto a razor-sharp high-DPI offscreen Canvas2D.
 * Every pixel of the completed portrait is 100% actual anti-aliased monospace ASCII typography!
 */
export function renderAsciiPortraitToCanvas(
  portrait: AsciiPortraitResult,
  targetHeight = 1920
): HTMLCanvasElement {
  const height = targetHeight;
  const width = Math.round(height * portrait.aspectRatio);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Deep rich midnight black canvas
  ctx.fillStyle = '#040305';
  ctx.fillRect(0, 0, width, height);

  const cellW = width / portrait.cols;
  const cellH = height / portrait.rows;
  // Slightly bold monospace glyph scale so characters are unmistakably crisp AND mesh into smooth 3D facial tones!
  const fontSize = Math.max(10, Math.round(Math.min(cellH * 1.15, cellW * 1.92)));

  ctx.font = `700 ${fontSize}px "JetBrains Mono", "Consolas", "Courier New", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < portrait.cells.length; i++) {
    const c = portrait.cells[i];
    if (c.char === ' ' || c.alpha < 0.04) continue;

    const px = (c.col + 0.5) * cellW;
    const py = (c.row + 0.52) * cellH;

    ctx.fillStyle = `rgba(${c.r}, ${c.g}, ${c.b}, ${c.alpha.toFixed(3)})`;
    ctx.fillText(c.char, px, py);
  }

  return canvas;
}
