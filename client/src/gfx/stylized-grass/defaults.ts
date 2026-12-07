export const DEFAULT_TERRAIN_OPTIONS = Object.freeze({
  width: 20,
  depth: 20,
  segments: 72,
  seed: 17,
  terrainDegree: 0.8,
  groundColor: '#557d24',
});

export const DEFAULT_GRASS_OPTIONS = Object.freeze({
  density: 40,
  seed: 1,
  blade: Object.freeze({
    minWidth: 0.04,
    maxWidth: 0.095,
    minHeight: 0.24,
    maxHeight: 0.52,
    segments: 3,
    lean: 0.085,
  }),
  wind: Object.freeze({
    strength: 0.15,
    speed: 1.25,
    frequency: 0.52,
    turbulence: 0.22,
    lean: 0.035,
    direction: 32,
  }),
  colors: Object.freeze({
    bottom: '#2f521e',
    top: '#78a43a',
    backlight: '#b6da54',
    ground: '#3c6224',
  }),
  brightness: 0.58,
  shadow: false,
  lighting: Object.freeze({
    direction: Object.freeze([-0.4, 0.85, 0.3] as const),
    color: '#fff5cf',
    intensity: 1.1,
    backlightStrength: 1.85,
    backlightPower: 3.0,
    backlightTip: 0.65,
  }),
  maxDistance: 72,
});

export const DEFAULT_WILDFLOWER_OPTIONS = Object.freeze({
  enabled: true,
  density: 0.14,
  maxCount: 420,
  seed: 29,
  minHeight: 0.30,
  maxHeight: 0.62,
  maxDistance: 68,
});
