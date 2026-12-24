import * as THREE from 'three';

export const ASCII_CHARS =
  ' .·:-=+*#%@HASEIFBDY0123456789abcdefghijklmnopqrstuvwxyz✦•°';

export interface AsciiAtlas {
  texture: THREE.CanvasTexture;
  charCount: number;
  cols: number;
  rows: number;
  getCharIndex: (ch: string) => number;
}

let cachedAtlas: AsciiAtlas | null = null;

/**
 * Generates a crisp high-DPI monospace glyph atlas texture for GLSL particle shaders.
 * Used across the golden envelope, firework trails, ambient embers, and Hasifa's ASCII portrait.
 */
export function getAsciiAtlas(): AsciiAtlas {
  if (cachedAtlas) return cachedAtlas;

  const cols = 8;
  const rows = 8;
  const cellSize = 64;
  const width = cols * cellSize;
  const height = rows * cellSize;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const chars = Array.from(ASCII_CHARS);
  const maxChars = Math.min(chars.length, cols * rows);

  for (let i = 0; i < maxChars; i++) {
    const ch = chars[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = col * cellSize + cellSize * 0.5;
    const cy = row * cellSize + cellSize * 0.53;

    // Slight soft outer halo inside the atlas cell for velvety bloom response
    ctx.save();
    ctx.font =
      ch === '✦' || ch === '•' || ch === '°' || ch === '·'
        ? `600 ${Math.floor(cellSize * 0.72)}px "JetBrains Mono", monospace`
        : `600 ${Math.floor(cellSize * 0.76)}px "JetBrains Mono", "Consolas", monospace`;

    ctx.shadowColor = 'rgba(255,255,255,0.65)';
    ctx.shadowBlur = 4;
    ctx.fillText(ch, cx, cy);
    ctx.shadowBlur = 0;
    ctx.fillText(ch, cx, cy);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  const indexMap = new Map<string, number>();
  for (let i = 0; i < maxChars; i++) {
    if (!indexMap.has(chars[i])) {
      indexMap.set(chars[i], i);
    }
  }

  cachedAtlas = {
    texture,
    charCount: maxChars,
    cols,
    rows,
    getCharIndex: (ch: string) => indexMap.get(ch) ?? 4,
  };
  return cachedAtlas;
}

/**
 * Generates a soft radial glow dot sprite texture for bokeh/embers/flames.
 */
let cachedGlowTexture: THREE.CanvasTexture | null = null;
export function getGlowTexture(): THREE.CanvasTexture {
  if (cachedGlowTexture) return cachedGlowTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.18, 'rgba(255,244,210,0.85)');
  g.addColorStop(0.45, 'rgba(255,200,110,0.28)');
  g.addColorStop(1.0, 'rgba(255,160,60,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedGlowTexture = tex;
  return tex;
}
