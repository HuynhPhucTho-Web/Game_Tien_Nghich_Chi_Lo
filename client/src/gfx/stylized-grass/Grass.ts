import * as THREE from 'three';
import { cloneCoverage, coverageEquals, normalizeCoverage, validateSurfaceCoverage } from './coverage.js';
import {
  DEFAULT_GRASS_OPTIONS,
  DEFAULT_TERRAIN_OPTIONS,
  DEFAULT_WILDFLOWER_OPTIONS,
} from './defaults.js';
import { GrassLayer } from './GrassLayer.js';
import { vegetationSeeds } from './seedStreams.js';
import type {
  GrassCoverageMap,
  GrassOptions,
  NormalizedGrassFacadeOptions,
} from './types.js';
import { finiteNonNegative, finitePositive, hasOwn } from './utils.js';
import { Wildflowers } from './Wildflowers.js';

function isMesh(surface: unknown): surface is THREE.Mesh {
  return surface instanceof THREE.Mesh;
}

function validateExternalSurface(surface: unknown): asserts surface is THREE.Mesh {
  if (!isMesh(surface) || !surface.geometry?.getAttribute('position')) {
    throw new RangeError('Grass surface must be a THREE.Mesh with position geometry.');
  }
}

function surfaceSize(surface: THREE.Mesh): { width: number; depth: number } {
  surface.geometry.computeBoundingBox();
  const size = surface.geometry.boundingBox?.getSize(new THREE.Vector3());
  return {
    width: Math.max(size?.x ?? 0, Number.EPSILON),
    depth: Math.max(size?.z ?? 0, Number.EPSILON),
  };
}

function normalizedColor(value: THREE.ColorRepresentation): string {
  return `#${new THREE.Color(value).getHexString()}`;
}

function cloneOptions(options: GrassOptions): GrassOptions {
  const clone: GrassOptions = {};
  if (hasOwn(options, 'surface')) clone.surface = options.surface;
  if (hasOwn(options, 'renderExternalSurface')) {
    clone.renderExternalSurface = options.renderExternalSurface;
  }
  if (hasOwn(options, 'coverage')) clone.coverage = cloneCoverage(options.coverage);
  if (options.terrain) {
    clone.terrain = {
      ...options.terrain,
      groundColor:
        options.terrain.groundColor === undefined
          ? undefined
          : normalizedColor(options.terrain.groundColor),
    };
  }
  if (options.grass) {
    clone.grass = {
      ...options.grass,
      coverage: cloneCoverage(options.grass.coverage),
      blade: options.grass.blade && { ...options.grass.blade },
      wind: options.grass.wind && { ...options.grass.wind },
      colors: options.grass.colors && {
        bottom:
          options.grass.colors.bottom === undefined
            ? undefined
            : normalizedColor(options.grass.colors.bottom),
        top:
          options.grass.colors.top === undefined
            ? undefined
            : normalizedColor(options.grass.colors.top),
        backlight:
          options.grass.colors.backlight === undefined
            ? undefined
            : normalizedColor(options.grass.colors.backlight),
        ground:
          options.grass.colors.ground === undefined
            ? undefined
            : normalizedColor(options.grass.colors.ground),
      },
      lighting: options.grass.lighting && {
        ...options.grass.lighting,
        direction: options.grass.lighting.direction?.clone(),
        color:
          options.grass.lighting.color === undefined
            ? undefined
            : normalizedColor(options.grass.lighting.color),
      },
    };
  }
  if (options.wildflowers) {
    clone.wildflowers = {
      ...options.wildflowers,
      coverage: cloneCoverage(options.wildflowers.coverage),
    };
  }
  return clone;
}

function mergeOptions(current: GrassOptions, patch: GrassOptions): GrassOptions {
  const next = cloneOptions(current);
  if (hasOwn(patch, 'surface')) next.surface = patch.surface;
  if (hasOwn(patch, 'renderExternalSurface')) {
    next.renderExternalSurface = patch.renderExternalSurface;
  }
  if (hasOwn(patch, 'coverage')) next.coverage = cloneCoverage(patch.coverage);
  if (patch.terrain) next.terrain = { ...current.terrain, ...patch.terrain };
  if (patch.grass) {
    next.grass = {
      ...current.grass,
      ...patch.grass,
      blade: { ...current.grass?.blade, ...patch.grass.blade },
      wind: { ...current.grass?.wind, ...patch.grass.wind },
      colors: { ...current.grass?.colors, ...patch.grass.colors },
      lighting: { ...current.grass?.lighting, ...patch.grass.lighting },
    };
  }
  if (patch.wildflowers) next.wildflowers = { ...current.wildflowers, ...patch.wildflowers };
  return next;
}

function validateOptions(options: NormalizedGrassFacadeOptions): void {
  const { grass, wildflowers } = options;
  if (!finitePositive(grass.density)) {
    throw new RangeError('Grass density must be a finite positive number.');
  }
  if (!Number.isFinite(grass.seed)) throw new RangeError('Grass seed must be finite.');
  if (
    !finiteNonNegative(wildflowers.density) ||
    !Number.isInteger(wildflowers.maxCount) ||
    wildflowers.maxCount < 0
  ) {
    throw new RangeError('Wildflower density and maximum count must be nonnegative.');
  }
  if (!Number.isFinite(wildflowers.seed)) throw new RangeError('Wildflower seed must be finite.');
}

function normalizeOptions(input: GrassOptions = {}): NormalizedGrassFacadeOptions {
  const terrainInput = input.terrain ?? {};
  const grassInput = input.grass ?? {};
  const wildflowerInput = input.wildflowers ?? {};
  const terrain = {
    ...DEFAULT_TERRAIN_OPTIONS,
    ...terrainInput,
    groundColor: normalizedColor(terrainInput.groundColor ?? DEFAULT_TERRAIN_OPTIONS.groundColor),
  };
  const seeds = vegetationSeeds(terrain.seed);
  const coverage = normalizeCoverage(input.coverage);
  const surface = input.surface;
  if (!surface) {
    throw new RangeError('Grass requires an external sampling surface mesh.');
  }
  validateExternalSurface(surface);
  const dimensions = surfaceSize(surface);
  const grass = {
    surface,
    width: dimensions.width,
    depth: dimensions.depth,
    density: grassInput.density ?? DEFAULT_GRASS_OPTIONS.density,
    seed: grassInput.seed ?? seeds.grass,
    coverage: normalizeCoverage(grassInput.coverage ?? input.coverage),
    blade: {
      ...DEFAULT_GRASS_OPTIONS.blade,
      ...grassInput.blade,
    },
    wind: {
      ...DEFAULT_GRASS_OPTIONS.wind,
      ...grassInput.wind,
    },
    colors: {
      bottom: new THREE.Color(grassInput.colors?.bottom ?? DEFAULT_GRASS_OPTIONS.colors.bottom),
      top: new THREE.Color(grassInput.colors?.top ?? DEFAULT_GRASS_OPTIONS.colors.top),
      backlight: new THREE.Color(
        grassInput.colors?.backlight ?? DEFAULT_GRASS_OPTIONS.colors.backlight,
      ),
      ground: new THREE.Color(grassInput.colors?.ground ?? DEFAULT_GRASS_OPTIONS.colors.ground),
    },
    brightness: grassInput.brightness ?? DEFAULT_GRASS_OPTIONS.brightness,
    shadow: grassInput.shadow ?? DEFAULT_GRASS_OPTIONS.shadow,
    lighting: {
      direction: new THREE.Vector3(
        ...(grassInput.lighting?.direction?.toArray() ?? DEFAULT_GRASS_OPTIONS.lighting.direction),
      ).normalize(),
      color: new THREE.Color(grassInput.lighting?.color ?? DEFAULT_GRASS_OPTIONS.lighting.color),
      intensity: grassInput.lighting?.intensity ?? DEFAULT_GRASS_OPTIONS.lighting.intensity,
      backlightStrength:
        grassInput.lighting?.backlightStrength ?? DEFAULT_GRASS_OPTIONS.lighting.backlightStrength,
      backlightPower:
        grassInput.lighting?.backlightPower ?? DEFAULT_GRASS_OPTIONS.lighting.backlightPower,
      backlightTip:
        grassInput.lighting?.backlightTip ?? DEFAULT_GRASS_OPTIONS.lighting.backlightTip,
    },
    maxDistance: grassInput.maxDistance ?? DEFAULT_GRASS_OPTIONS.maxDistance,
  };
  const wildflowers = {
    enabled: wildflowerInput.enabled ?? DEFAULT_WILDFLOWER_OPTIONS.enabled,
    density: wildflowerInput.density ?? DEFAULT_WILDFLOWER_OPTIONS.density,
    maxCount: wildflowerInput.maxCount ?? DEFAULT_WILDFLOWER_OPTIONS.maxCount,
    seed: wildflowerInput.seed ?? seeds.wildflowers,
    coverage: normalizeCoverage(wildflowerInput.coverage),
    minHeight: wildflowerInput.minHeight ?? DEFAULT_WILDFLOWER_OPTIONS.minHeight,
    maxHeight: wildflowerInput.maxHeight ?? DEFAULT_WILDFLOWER_OPTIONS.maxHeight,
    maxDistance: wildflowerInput.maxDistance ?? DEFAULT_WILDFLOWER_OPTIONS.maxDistance,
  };

  const normalized: NormalizedGrassFacadeOptions = {
    surface,
    renderExternalSurface: input.renderExternalSurface ?? true,
    coverage,
    terrain,
    grass,
    wildflowers,
  };
  validateOptions(normalized);
  return normalized;
}

/**
 * Stylized grass & wildflower meadow facade adapted from three-stylized
 * for external archipelago island meshes without duplicating ground geometry.
 */
export class Grass extends THREE.Group {
  blades: GrassLayer;
  wildflowers?: Wildflowers;
  ready: Promise<void> = Promise.resolve();

  private externalSurface: THREE.Mesh;
  private externalSurfaceVisual?: THREE.Mesh;
  private sourceOptions: GrassOptions;
  private normalized: NormalizedGrassFacadeOptions;
  private readonly coverageMapLoads = new Map<
    string,
    { texture: THREE.Texture; ready: Promise<void> }
  >();
  private initialized = false;
  private disposed = false;

  get surface(): THREE.Mesh {
    return this.externalSurface;
  }

  get bladeCount(): number {
    return this.blades.bladeCount;
  }

  get wildflowerCount(): number {
    return this.wildflowers?.count ?? 0;
  }

  constructor(options: GrassOptions) {
    super();
    this.sourceOptions = cloneOptions(options);
    this.normalized = this.normalizeSourceOptions(this.sourceOptions);
    this.validateCoverageOptions(this.normalized);
    this.externalSurface = this.normalized.surface;
    this.blades = this.createBlades();
    if (this.normalized.renderExternalSurface) {
      this.addExternalSurfaceVisual();
    }
    this.add(this.blades);
    this.rebuildWildflowers();
    this.initialized = true;
    this.ready = this.coverageReady(this.sourceOptions);
  }

  setOptions(patch: GrassOptions): void {
    if (this.disposed) return;

    const nextSource = mergeOptions(this.sourceOptions, patch);
    const next = this.normalizeSourceOptions(nextSource);
    this.validateCoverageOptions(next);
    const surfaceChanged = this.externalSurface !== next.surface;
    const wildflowersChanged =
      !coverageEquals(this.normalized.coverage, next.coverage) ||
      this.normalized.wildflowers.enabled !== next.wildflowers.enabled ||
      this.normalized.wildflowers.density !== next.wildflowers.density ||
      this.normalized.wildflowers.maxCount !== next.wildflowers.maxCount ||
      this.normalized.wildflowers.seed !== next.wildflowers.seed ||
      !coverageEquals(this.normalized.wildflowers.coverage, next.wildflowers.coverage);

    this.sourceOptions = nextSource;
    this.normalized = next;
    this.ready = this.coverageReady(nextSource);
    this.disposeUnusedCoverageMaps(nextSource);
    if (surfaceChanged) {
      this.rebuildVegetation();
      return;
    }

    this.applyLiveOptions();
    if (wildflowersChanged) this.rebuildWildflowers();
  }

  setPlayerPosition(position: THREE.Vector3): void {
    if (this.disposed) return;
    this.blades.setPlayerPosition(position);
    this.wildflowers?.setPlayerPosition(position);
  }

  update(timeSeconds: number): void {
    if (!Number.isFinite(timeSeconds)) throw new RangeError('Grass update time must be finite.');
    if (this.disposed) return;
    this.syncExternalSurfaceVisual();
    this.blades.update(timeSeconds);
    this.wildflowers?.update(timeSeconds);
  }

  /** Keeps stylized blade & wildflower lighting synchronized with the scene DirectionalLight. */
  syncDirectionalLight(light: THREE.DirectionalLight): void {
    if (this.disposed) return;
    this.blades.syncDirectionalLight(light);
    this.wildflowers?.syncDirectionalLight(light);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.disposeVegetation();
    this.removeExternalSurfaceVisual();
    this.disposeCoverageMaps();
    this.clear();
  }

  private validateCoverageOptions(options: NormalizedGrassFacadeOptions): void {
    validateSurfaceCoverage(options.surface, options.grass.coverage);
    if (options.wildflowers.enabled) {
      validateSurfaceCoverage(options.surface, options.wildflowers.coverage ?? options.coverage);
    }
  }

  private createBlades(): GrassLayer {
    return new GrassLayer({
      surface: this.surface,
      density: this.normalized.grass.density,
      seed: this.normalized.grass.seed,
      coverage: this.normalized.grass.coverage,
      blade: this.normalized.grass.blade,
      wind: this.normalized.grass.wind,
      colors: {
        bottom: this.normalized.grass.colors.bottom,
        top: this.normalized.grass.colors.top,
        backlight: this.normalized.grass.colors.backlight,
      },
      brightness: this.normalized.grass.brightness,
      shadow: this.normalized.grass.shadow,
      lighting: this.normalized.grass.lighting,
      maxDistance: this.normalized.grass.maxDistance,
    });
  }

  private applyLiveOptions(): void {
    this.blades.setOptions({
      density: this.normalized.grass.density,
      seed: this.normalized.grass.seed,
      coverage: this.normalized.grass.coverage,
      blade: this.normalized.grass.blade,
      wind: this.normalized.grass.wind,
      colors: {
        bottom: this.normalized.grass.colors.bottom,
        top: this.normalized.grass.colors.top,
        backlight: this.normalized.grass.colors.backlight,
      },
      brightness: this.normalized.grass.brightness,
      shadow: this.normalized.grass.shadow,
      lighting: this.normalized.grass.lighting,
      maxDistance: this.normalized.grass.maxDistance,
    });
    this.wildflowers?.setWind(this.normalized.grass.wind);
    this.wildflowers?.setShadow(this.normalized.grass.shadow);
  }

  private rebuildVegetation(): void {
    this.disposeVegetation();
    this.removeExternalSurfaceVisual();
    this.externalSurface = this.normalized.surface;
    if (this.normalized.renderExternalSurface) {
      this.addExternalSurfaceVisual();
    }
    this.blades = this.createBlades();
    this.add(this.blades);
    this.rebuildWildflowers();
  }

  private rebuildWildflowers(): void {
    if (this.wildflowers) {
      this.remove(this.wildflowers);
      this.wildflowers.dispose();
      this.wildflowers = undefined;
    }
    if (!this.normalized.wildflowers.enabled) return;
    this.wildflowers = new Wildflowers({
      surface: this.surface,
      density: this.normalized.wildflowers.density,
      maxCount: this.normalized.wildflowers.maxCount,
      seed: this.normalized.wildflowers.seed,
      coverage: this.normalized.wildflowers.coverage ?? this.normalized.coverage,
      wind: this.normalized.grass.wind,
      shadow: this.normalized.grass.shadow,
      minHeight: this.normalized.wildflowers.minHeight,
      maxHeight: this.normalized.wildflowers.maxHeight,
      maxDistance: this.normalized.wildflowers.maxDistance,
    });
    this.add(this.wildflowers);
  }

  private normalizeSourceOptions(options: GrassOptions): NormalizedGrassFacadeOptions {
    const resolved = cloneOptions(options);
    if (resolved.coverage) resolved.coverage.map = this.resolveCoverageMap(resolved.coverage.map);
    if (resolved.grass?.coverage) {
      resolved.grass.coverage.map = this.resolveCoverageMap(resolved.grass.coverage.map);
    }
    if (resolved.wildflowers?.coverage) {
      resolved.wildflowers.coverage.map = this.resolveCoverageMap(resolved.wildflowers.coverage.map);
    }
    return normalizeOptions(resolved);
  }

  private resolveCoverageMap(map: GrassCoverageMap | undefined): THREE.Texture | undefined {
    if (typeof map !== 'string') return map;
    let load = this.coverageMapLoads.get(map);
    if (!load) {
      let resolveReady!: () => void;
      let rejectReady!: (reason: unknown) => void;
      const ready = new Promise<void>((resolve, reject) => {
        resolveReady = resolve;
        rejectReady = reject;
      });
      const texture = new THREE.TextureLoader().load(
        map,
        () => {
          try {
            if (this.initialized && !this.disposed) this.refreshCoverageLayouts();
            resolveReady();
          } catch (error) {
            rejectReady(error);
          }
        },
        undefined,
        rejectReady,
      );
      load = { texture, ready };
      this.coverageMapLoads.set(map, load);
    }
    return load.texture;
  }

  private coverageReady(options: GrassOptions): Promise<void> {
    const urls = this.coverageMapUrls(options);
    return Promise.all(urls.map((url) => this.coverageMapLoads.get(url)!.ready)).then(
      () => undefined,
    );
  }

  private coverageMapUrls(options: GrassOptions): string[] {
    return [options.coverage, options.grass?.coverage, options.wildflowers?.coverage]
      .map((coverage) => coverage?.map)
      .filter((map): map is string => typeof map === 'string');
  }

  private refreshCoverageLayouts(): void {
    this.blades.refreshLayout();
    this.rebuildWildflowers();
  }

  private disposeCoverageMaps(): void {
    for (const { texture } of this.coverageMapLoads.values()) texture.dispose();
    this.coverageMapLoads.clear();
  }

  private disposeUnusedCoverageMaps(options: GrassOptions): void {
    const activeUrls = new Set(this.coverageMapUrls(options));
    for (const [url, { texture }] of this.coverageMapLoads) {
      if (activeUrls.has(url)) continue;
      texture.dispose();
      this.coverageMapLoads.delete(url);
    }
  }

  private disposeVegetation(): void {
    this.remove(this.blades);
    this.blades.dispose();
    if (this.wildflowers) {
      this.remove(this.wildflowers);
      this.wildflowers.dispose();
      this.wildflowers = undefined;
    }
  }

  private addExternalSurfaceVisual(): void {
    const visual = this.externalSurface.clone(false);
    visual.matrixAutoUpdate = false;
    visual.frustumCulled = false;
    visual.onBeforeRender = () => this.syncExternalSurfaceVisual();
    this.externalSurfaceVisual = visual;
    this.add(visual);
    this.syncExternalSurfaceVisual();
  }

  private removeExternalSurfaceVisual(): void {
    if (!this.externalSurfaceVisual) return;
    this.remove(this.externalSurfaceVisual);
    this.externalSurfaceVisual.onBeforeRender = () => undefined;
    this.externalSurfaceVisual = undefined;
  }

  private syncExternalSurfaceVisual(): void {
    if (!this.externalSurfaceVisual) return;
    this.externalSurface.updateWorldMatrix(true, false);
    this.updateWorldMatrix(true, false);
    this.externalSurfaceVisual.matrix
      .copy(this.matrixWorld)
      .invert()
      .multiply(this.externalSurface.matrixWorld);
    this.externalSurfaceVisual.matrix.decompose(
      this.externalSurfaceVisual.position,
      this.externalSurfaceVisual.quaternion,
      this.externalSurfaceVisual.scale,
    );
    this.externalSurfaceVisual.matrixWorld.copy(this.externalSurface.matrixWorld);
    this.externalSurfaceVisual.matrixWorldNeedsUpdate = true;
  }
}
