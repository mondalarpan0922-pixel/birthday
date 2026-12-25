export type SceneId =
  | 'intro'
  | 'envelope'
  | 'letter'
  | 'cake'
  | 'fireworks'
  | 'portrait';

export type PerformanceTier = 'high' | 'balanced' | 'performance';

export interface TierConfig {
  tier: PerformanceTier;
  label: string;
  isMobile: boolean;
  isTouch: boolean;
  dpr: [number, number];
  ambientDustCount: number;
  envelopeGridCols: number;
  envelopeGridRows: number;
  portraitSampleW: number;
  portraitSampleH: number;
  portraitTargetH: number;
  fireworkScale: number;
  enableBloom: boolean;
  enableShadows: boolean;
}
