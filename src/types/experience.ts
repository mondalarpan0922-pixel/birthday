export type SceneId =
  | 'intro'
  | 'envelope'
  | 'letter'
  | 'cake'
  | 'fireworks'
  | 'portrait';

export type PerformanceTier = 'high' | 'medium' | 'low';

export interface TierConfig {
  tier: PerformanceTier;
  isMobile: boolean;
  dpr: [number, number];
  ambientDustCount: number;
  envelopeGridCols: number;
  envelopeGridRows: number;
  portraitSampleW: number;
  portraitSampleH: number;
  fireworkScale: number;
  enableBloom: boolean;
}
