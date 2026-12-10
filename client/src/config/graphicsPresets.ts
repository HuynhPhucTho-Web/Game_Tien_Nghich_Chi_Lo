export type QualityTier = 'ultra' | 'high' | 'perf' | 'low';

export interface GraphicsPreset {
  tier: QualityTier;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  maxViewDistance: number;
  nearChunkDistanceFactor: number;
  lodMidDistanceFactor: number;
  treeCullPadding: number;
  cloudDensityMultiplier: number;
  grassDensity: number;
  grassSegments: number;
  grassMaxDistance: number;
  wildflowerMaxCount: number;
}

export const GRAPHICS_PRESETS: Record<QualityTier, GraphicsPreset> = {
  ultra: {
    tier: 'ultra',
    maxPixelRatio: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    maxViewDistance: 75,
    nearChunkDistanceFactor: 0.44,
    lodMidDistanceFactor: 0.80,
    treeCullPadding: 30,
    cloudDensityMultiplier: 1.0,
    grassDensity: 12.0,
    grassSegments: 3,
    grassMaxDistance: 64,
    wildflowerMaxCount: 650,
  },
  high: {
    tier: 'high',
    maxPixelRatio: 1.0,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    maxViewDistance: 60,
    nearChunkDistanceFactor: 0.42,
    lodMidDistanceFactor: 0.76,
    treeCullPadding: 26,
    cloudDensityMultiplier: 0.85,
    grassDensity: 9.0,
    grassSegments: 2,
    grassMaxDistance: 48,
    wildflowerMaxCount: 350,
  },
  perf: {
    tier: 'perf',
    maxPixelRatio: 0.9,
    shadowsEnabled: false,
    shadowMapSize: 512,
    maxViewDistance: 48,
    nearChunkDistanceFactor: 0.36,
    lodMidDistanceFactor: 0.68,
    treeCullPadding: 20,
    cloudDensityMultiplier: 0.6,
    grassDensity: 6.5,
    grassSegments: 2,
    grassMaxDistance: 34,
    wildflowerMaxCount: 150,
  },
  low: {
    tier: 'low',
    maxPixelRatio: 0.7,
    shadowsEnabled: false,
    shadowMapSize: 256,
    maxViewDistance: 32,
    nearChunkDistanceFactor: 0.30,
    lodMidDistanceFactor: 0.55,
    treeCullPadding: 12,
    cloudDensityMultiplier: 0.25,
    grassDensity: 1.5,
    grassSegments: 1,
    grassMaxDistance: 18,
    wildflowerMaxCount: 0,
  },
};

export const DEFAULT_QUALITY_TIER: QualityTier = 'perf';
