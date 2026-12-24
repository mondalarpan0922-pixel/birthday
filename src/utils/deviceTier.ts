import { TierConfig } from '../types/experience';

export function detectTierConfig(): TierConfig {
  const isTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const isMobile = isTouch && vw < 900;
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const mem =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? (navigator as unknown as { deviceMemory?: number }).deviceMemory || 4
      : 4;

  if (isMobile || cores <= 4 || mem <= 4) {
    return {
      tier: isMobile && mem <= 3 ? 'low' : 'medium',
      isMobile,
      dpr: [1, 1.5],
      ambientDustCount: isMobile ? 280 : 420,
      envelopeGridCols: isMobile ? 74 : 92,
      envelopeGridRows: isMobile ? 48 : 58,
      portraitSampleW: isMobile ? 102 : 128,
      portraitSampleH: isMobile ? 136 : 170,
      fireworkScale: isMobile ? 0.65 : 0.85,
      enableBloom: true,
    };
  }

  return {
    tier: 'high',
    isMobile: false,
    dpr: [1, 2],
    ambientDustCount: 650,
    envelopeGridCols: 112,
    envelopeGridRows: 70,
    portraitSampleW: 144,
    portraitSampleH: 192,
    fireworkScale: 1.0,
    enableBloom: true,
  };
}
