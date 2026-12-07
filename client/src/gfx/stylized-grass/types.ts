import type * as THREE from 'three';

export type GrassColor = THREE.ColorRepresentation;

export type GrassCoverageChannel = 'r' | 'g' | 'b' | 'a';

/** A readable texture, or a URL loaded by the Grass facade. */
export type GrassCoverageMap = THREE.Texture | string;

export interface GrassCoveragePoint {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  uv: THREE.Vector2 | null;
  seed: number;
}

export interface GrassCoverageOptions {
  map?: GrassCoverageMap;
  attribute?: string;
  sample?: (point: GrassCoveragePoint) => number;
  channel?: GrassCoverageChannel;
  threshold?: number;
  power?: number;
}

export interface NormalizedGrassCoverageOptions {
  map?: THREE.Texture;
  attribute?: string;
  sample?: (point: GrassCoveragePoint) => number;
  channel: GrassCoverageChannel;
  threshold: number;
  power: number;
}

export interface GrassBladeOptions {
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
  segments?: number;
  lean?: number;
}

export interface GrassWindOptions {
  strength?: number;
  speed?: number;
  frequency?: number;
  turbulence?: number;
  lean?: number;
  direction?: number;
}

export interface GrassColorOptions {
  bottom?: GrassColor;
  top?: GrassColor;
  backlight?: GrassColor;
  ground?: GrassColor;
}

export interface GrassLightingOptions {
  direction?: THREE.Vector3;
  color?: GrassColor;
  intensity?: number;
  backlightStrength?: number;
  backlightPower?: number;
  backlightTip?: number;
}

export interface TerrainOptions {
  width?: number;
  depth?: number;
  segments?: number;
  seed?: number;
  terrainDegree?: number;
  groundColor?: THREE.ColorRepresentation;
}

export interface GrassLayerOptions {
  density?: number;
  seed?: number;
  coverage?: GrassCoverageOptions;
  blade?: GrassBladeOptions;
  wind?: GrassWindOptions;
  colors?: GrassColorOptions;
  brightness?: number;
  /** Whether grass blades cast directional shadows (always receives shadows). */
  shadow?: boolean;
  lighting?: GrassLightingOptions;
  maxDistance?: number;
}

export interface WildflowerLayerOptions {
  enabled?: boolean;
  density?: number;
  maxCount?: number;
  seed?: number;
  coverage?: GrassCoverageOptions;
  minHeight?: number;
  maxHeight?: number;
  maxDistance?: number;
}

/** Public configuration accepted by the Grass facade. */
export interface GrassOptions {
  surface?: THREE.Mesh;
  /** When false, caller renders the external surface separately (default true). */
  renderExternalSurface?: boolean;
  coverage?: GrassCoverageOptions;
  terrain?: TerrainOptions;
  grass?: GrassLayerOptions;
  wildflowers?: WildflowerLayerOptions;
}

export interface NormalizedGrassBladeOptions {
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  segments: number;
  lean: number;
}

export interface NormalizedGrassWindOptions {
  strength: number;
  speed: number;
  frequency: number;
  turbulence: number;
  lean: number;
  direction: number;
}

export interface NormalizedGrassColorOptions {
  bottom: THREE.Color;
  top: THREE.Color;
  backlight: THREE.Color;
  ground: THREE.Color;
}

export interface NormalizedGrassLightingOptions {
  direction: THREE.Vector3;
  color: THREE.Color;
  intensity: number;
  backlightStrength: number;
  backlightPower: number;
  backlightTip: number;
}

export interface NormalizedTerrainOptions {
  width: number;
  depth: number;
  segments: number;
  seed: number;
  terrainDegree: number;
  groundColor: GrassColor;
}

export interface NormalizedGrassLayerOptions {
  surface: THREE.Mesh;
  width: number;
  depth: number;
  density: number;
  seed: number;
  coverage?: NormalizedGrassCoverageOptions;
  blade: NormalizedGrassBladeOptions;
  wind: NormalizedGrassWindOptions;
  colors: NormalizedGrassColorOptions;
  brightness: number;
  shadow: boolean;
  lighting: NormalizedGrassLightingOptions;
  maxDistance: number;
}

export interface NormalizedWildflowerLayerOptions {
  enabled: boolean;
  density: number;
  maxCount: number;
  seed: number;
  coverage?: NormalizedGrassCoverageOptions;
  minHeight: number;
  maxHeight: number;
  maxDistance: number;
}

export interface NormalizedGrassFacadeOptions {
  surface: THREE.Mesh;
  renderExternalSurface: boolean;
  coverage?: NormalizedGrassCoverageOptions;
  terrain: NormalizedTerrainOptions;
  grass: NormalizedGrassLayerOptions;
  wildflowers: NormalizedWildflowerLayerOptions;
}
