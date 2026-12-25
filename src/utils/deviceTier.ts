import { PerformanceTier, TierConfig } from '../types/experience';

/**
 * Probes actual WebGL renderer capabilities safely without leaving a stray context open.
 */
function probeWebGLCapability(): { maxTextureSize: number; isLowEndGpu: boolean } {
  if (typeof document === 'undefined') {
    return { maxTextureSize: 4096, isLowEndGpu: false };
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return { maxTextureSize: 2048, isLowEndGpu: true };

    const maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048);
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isLowEndGpu =
      maxTextureSize < 4096 ||
      /mali-4|mali-t7|adreno\s*(3|4|50[0-5])|powervr\s*sgx|swiftshader|llvmpipe/i.test(
        renderer
      );

    // Release probe context immediately to keep Android GPU memory clean
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return { maxTextureSize, isLowEndGpu };
  } catch {
    return { maxTextureSize: 2048, isLowEndGpu: false };
  }
}

export function buildTierConfig(tier: PerformanceTier): TierConfig {
  const isTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const minDim =
    typeof window !== 'undefined'
      ? Math.min(window.innerWidth, window.innerHeight)
      : 720;
  const isMobile = isTouch && minDim < 820;

  if (tier === 'performance') {
    return {
      tier: 'performance',
      label: 'Performance',
      isMobile,
      isTouch,
      dpr: [1, 1.25],
      ambientDustCount: 220,
      envelopeGridCols: 64,
      envelopeGridRows: 42,
      portraitSampleW: 96,
      portraitSampleH: 128,
      portraitTargetH: 1280,
      fireworkScale: 0.58,
      enableBloom: false,
      enableShadows: false,
    };
  }

  if (tier === 'balanced') {
    return {
      tier: 'balanced',
      label: 'Balanced',
      isMobile,
      isTouch,
      dpr: [1, 1.65],
      ambientDustCount: 400,
      envelopeGridCols: 88,
      envelopeGridRows: 56,
      portraitSampleW: 118,
      portraitSampleH: 158,
      portraitTargetH: 1680,
      fireworkScale: 0.82,
      enableBloom: true,
      enableShadows: true,
    };
  }

  return {
    tier: 'high',
    label: 'High',
    isMobile,
    isTouch,
    dpr: [1, 2],
    ambientDustCount: 620,
    envelopeGridCols: 110,
    envelopeGridRows: 68,
    portraitSampleW: 144,
    portraitSampleH: 192,
    portraitTargetH: 2160,
    fireworkScale: 1.0,
    enableBloom: true,
    enableShadows: true,
  };
}

/**
 * Automatically selects the optimal rendering tier across Windows Desktop/Laptop
 * and Android Smartphones/Tablets based on screen size, CPU, memory, touch, and WebGL GPU.
 */
export function detectTierConfig(): TierConfig {
  const isTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const isMobile = isTouch && Math.min(vw, vh) < 820;

  const cores =
    typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const mem =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? (navigator as unknown as { deviceMemory?: number }).deviceMemory || 4
      : 4;
  const { isLowEndGpu } = probeWebGLCapability();

  let tier: PerformanceTier = 'high';
  if (isLowEndGpu && isMobile) {
    tier = 'performance';
  } else if (isMobile && (cores <= 4 || mem <= 3)) {
    tier = 'performance';
  } else if (isMobile || cores <= 4 || mem <= 4 || isLowEndGpu) {
    tier = 'balanced';
  }

  return buildTierConfig(tier);
}
