import * as THREE from 'three';
import { coverageEquals, normalizeCoverage, validateSurfaceCoverage } from './coverage.js';
import { DEFAULT_GRASS_OPTIONS } from './defaults.js';
import {
  grassFragmentShader,
  grassVertexShader,
  grassWindVertexTransform,
  grassWindVertexUniforms,
} from './shaders.js';
import { buildSurfaceLayout, sampleSurfaceData } from './surfaceSampler.js';
import type {
  GrassColorOptions,
  GrassLayerOptions as FacadeGrassLayerOptions,
  NormalizedGrassBladeOptions,
  NormalizedGrassCoverageOptions,
  NormalizedGrassLightingOptions,
  NormalizedGrassWindOptions,
} from './types.js';
import { finiteNonNegative, finitePositive, hasOwn, seededRandom, windDirectionVec2 } from './utils.js';

type GrassLayerOptions = Omit<FacadeGrassLayerOptions, 'colors'> & {
  surface: THREE.Mesh;
  colors?: Omit<GrassColorOptions, 'ground'>;
};

type GrassLayerPatch = Omit<GrassLayerOptions, 'surface'> & { surface?: THREE.Mesh };

type NormalizedGrassLayerRendererOptions = {
  surface: THREE.Mesh;
  density: number;
  seed: number;
  coverage?: NormalizedGrassCoverageOptions;
  blade: NormalizedGrassBladeOptions;
  wind: NormalizedGrassWindOptions;
  colors: {
    bottom: THREE.Color;
    top: THREE.Color;
    backlight: THREE.Color;
  };
  brightness: number;
  shadow: boolean;
  lighting: NormalizedGrassLightingOptions;
  maxDistance: number;
};

const DEFAULT_LAYER_OPTIONS: Omit<NormalizedGrassLayerRendererOptions, 'surface'> = {
  density: DEFAULT_GRASS_OPTIONS.density,
  seed: DEFAULT_GRASS_OPTIONS.seed,
  blade: { ...DEFAULT_GRASS_OPTIONS.blade },
  wind: { ...DEFAULT_GRASS_OPTIONS.wind },
  colors: {
    bottom: new THREE.Color(DEFAULT_GRASS_OPTIONS.colors.bottom),
    top: new THREE.Color(DEFAULT_GRASS_OPTIONS.colors.top),
    backlight: new THREE.Color(DEFAULT_GRASS_OPTIONS.colors.backlight),
  },
  brightness: DEFAULT_GRASS_OPTIONS.brightness,
  shadow: DEFAULT_GRASS_OPTIONS.shadow,
  lighting: {
    direction: new THREE.Vector3(...DEFAULT_GRASS_OPTIONS.lighting.direction).normalize(),
    color: new THREE.Color(DEFAULT_GRASS_OPTIONS.lighting.color),
    intensity: DEFAULT_GRASS_OPTIONS.lighting.intensity,
    backlightStrength: DEFAULT_GRASS_OPTIONS.lighting.backlightStrength,
    backlightPower: DEFAULT_GRASS_OPTIONS.lighting.backlightPower,
    backlightTip: DEFAULT_GRASS_OPTIONS.lighting.backlightTip,
  },
  maxDistance: DEFAULT_GRASS_OPTIONS.maxDistance,
};

type GrassUniforms = {
  uTime: THREE.IUniform<number>;
  uWindStrength: THREE.IUniform<number>;
  uWindSpeed: THREE.IUniform<number>;
  uWindFrequency: THREE.IUniform<number>;
  uWindTurbulence: THREE.IUniform<number>;
  uWindLean: THREE.IUniform<number>;
  uWindDirection: THREE.IUniform<THREE.Vector2>;
  uPlayerPos: THREE.IUniform<THREE.Vector3>;
  uGrassBottom: THREE.IUniform<THREE.Color>;
  uGrassTop: THREE.IUniform<THREE.Color>;
  uLightDirection: THREE.IUniform<THREE.Vector3>;
  uLightColor: THREE.IUniform<THREE.Color>;
  uLightIntensity: THREE.IUniform<number>;
  uBacklightColor: THREE.IUniform<THREE.Color>;
  uBacklightStrength: THREE.IUniform<number>;
  uBacklightPower: THREE.IUniform<number>;
  uBacklightTip: THREE.IUniform<number>;
  uBrightness: THREE.IUniform<number>;
  uMaxDistance: THREE.IUniform<number>;
};

function validateOptions(options: NormalizedGrassLayerRendererOptions): void {
  if (!options.surface) throw new RangeError('GrassLayer requires a sampling surface.');
  if (!finitePositive(options.density)) {
    throw new RangeError('Grass density must be a finite positive number.');
  }
  if (!Number.isFinite(options.seed)) throw new RangeError('Grass seed must be finite.');
  const { blade } = options;
  if (!Number.isInteger(blade.segments) || blade.segments < 1) {
    throw new RangeError('Grass blade segments must be a positive integer.');
  }
  if (!finitePositive(blade.minWidth) || !finitePositive(blade.maxWidth)) {
    throw new RangeError('Grass blade widths must be finite positive numbers.');
  }
  if (!finitePositive(blade.minHeight) || !finitePositive(blade.maxHeight)) {
    throw new RangeError('Grass blade heights must be finite positive numbers.');
  }
  if (blade.minWidth > blade.maxWidth || blade.minHeight > blade.maxHeight) {
    throw new RangeError('Grass blade minimum dimensions cannot exceed maximum dimensions.');
  }
  if (!Number.isFinite(blade.lean)) throw new RangeError('Grass blade lean must be finite.');
  if (!finiteNonNegative(options.brightness)) {
    throw new RangeError('Grass brightness must be finite and nonnegative.');
  }
  if (!finitePositive(options.maxDistance)) {
    throw new RangeError('Grass maxDistance must be a finite positive number.');
  }
}

function normalizedOptions(
  input: GrassLayerOptions | GrassLayerPatch,
  previous?: NormalizedGrassLayerRendererOptions,
): NormalizedGrassLayerRendererOptions {
  const suppliedSurface = hasOwn(input, 'surface') ? input.surface : previous?.surface;
  if (!suppliedSurface) throw new RangeError('GrassLayer requires a sampling surface.');

  const source = previous ?? { ...DEFAULT_LAYER_OPTIONS, surface: suppliedSurface };
  const wind = { ...source.wind, ...input.wind };
  const blade = { ...source.blade, ...input.blade };
  const colors = {
    bottom: new THREE.Color(input.colors?.bottom ?? source.colors.bottom),
    top: new THREE.Color(input.colors?.top ?? source.colors.top),
    backlight: new THREE.Color(input.colors?.backlight ?? source.colors.backlight),
  };
  const lighting = {
    direction: (input.lighting?.direction ?? source.lighting.direction).clone().normalize(),
    color: new THREE.Color(input.lighting?.color ?? source.lighting.color),
    intensity: input.lighting?.intensity ?? source.lighting.intensity,
    backlightStrength: input.lighting?.backlightStrength ?? source.lighting.backlightStrength,
    backlightPower: input.lighting?.backlightPower ?? source.lighting.backlightPower,
    backlightTip: input.lighting?.backlightTip ?? source.lighting.backlightTip,
  };
  const next: NormalizedGrassLayerRendererOptions = {
    surface: suppliedSurface,
    density: input.density ?? source.density,
    seed: input.seed ?? source.seed,
    coverage: normalizeCoverage(hasOwn(input, 'coverage') ? input.coverage : source.coverage),
    blade,
    wind,
    colors,
    brightness: input.brightness ?? source.brightness,
    shadow: input.shadow ?? source.shadow,
    lighting,
    maxDistance: input.maxDistance ?? source.maxDistance,
  };
  validateOptions(next);
  return next;
}

function makeBladeGeometry(segments: number, lean: number): THREE.BufferGeometry {
  const positions = new Float32Array((segments * 2 + 1) * 3);
  const uvs = new Float32Array((segments * 2 + 1) * 2);
  const indices: number[] = [];
  for (let row = 0; row < segments; row += 1) {
    const t = row / segments;
    const width = 0.5 * Math.pow(1 - t, 1.2);
    const bend = lean * t * t;
    const vertex = row * 2;
    positions.set([-width, t, bend, width, t, bend], vertex * 3);
    uvs.set([0, t, 1, t], vertex * 2);
    if (row < segments - 1) {
      indices.push(vertex, vertex + 2, vertex + 1, vertex + 1, vertex + 2, vertex + 3);
    }
  }
  positions.set([0, 1, lean], segments * 6);
  uvs.set([0.5, 1], segments * 4);
  const finalLeft = (segments - 1) * 2;
  indices.push(finalLeft, segments * 2, finalLeft + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function layoutChanged(
  before: NormalizedGrassLayerRendererOptions,
  after: NormalizedGrassLayerRendererOptions,
): boolean {
  return (
    before.surface !== after.surface ||
    before.density !== after.density ||
    before.seed !== after.seed ||
    !coverageEquals(before.coverage, after.coverage) ||
    before.blade.minWidth !== after.blade.minWidth ||
    before.blade.maxWidth !== after.blade.maxWidth ||
    before.blade.minHeight !== after.blade.minHeight ||
    before.blade.maxHeight !== after.blade.maxHeight ||
    before.blade.segments !== after.blade.segments ||
    before.blade.lean !== after.blade.lean
  );
}

export class GrassLayer extends THREE.Group {
  blades!: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  bladeCount = 0;
  time = 0;

  private normalized: NormalizedGrassLayerRendererOptions;
  private readonly uniforms: GrassUniforms;
  private material: THREE.ShaderMaterial;
  private depthMaterial: THREE.MeshDepthMaterial;
  private readonly lightPosTmp = new THREE.Vector3();
  private readonly targetPosTmp = new THREE.Vector3();
  private disposed = false;

  constructor(options: GrassLayerOptions) {
    super();
    this.normalized = normalizedOptions(options);
    validateSurfaceCoverage(this.normalized.surface, this.normalized.coverage);
    this.uniforms = this.createUniforms();
    this.material = this.createMaterial();
    this.depthMaterial = this.createDepthMaterial();
    this.rebuild(true);
  }

  setOptions(options: GrassLayerPatch): void {
    if (this.disposed) return;
    const next = normalizedOptions(options, this.normalized);
    validateSurfaceCoverage(next.surface, next.coverage);
    const rebuild = layoutChanged(this.normalized, next);
    this.normalized = next;
    if (rebuild) {
      this.rebuild();
      return;
    }
    this.applyUniforms();
    this.applyShadowOptions();
  }

  refreshLayout(): void {
    if (this.disposed) return;
    this.rebuild();
  }

  setPlayerPosition(position: THREE.Vector3): void {
    if (this.disposed) return;
    this.uniforms.uPlayerPos.value.copy(position);
  }

  update(timeSeconds: number): void {
    if (!Number.isFinite(timeSeconds)) throw new RangeError('Grass update time must be finite.');
    if (this.disposed) return;
    this.time = timeSeconds;
    this.uniforms.uTime.value = timeSeconds;
  }

  /** Mirrors a scene directional light so grass highlights track the real sun/moon. */
  syncDirectionalLight(light: THREE.DirectionalLight): void {
    if (this.disposed) return;
    light.updateWorldMatrix(true, false);
    light.target.updateWorldMatrix(true, false);
    light.getWorldPosition(this.lightPosTmp);
    light.target.getWorldPosition(this.targetPosTmp);
    const direction = this.lightPosTmp.sub(this.targetPosTmp);
    if (direction.lengthSq() === 0) return;
    this.uniforms.uLightDirection.value.copy(direction.normalize());
    this.uniforms.uLightColor.value.copy(light.color);
    this.uniforms.uLightIntensity.value = light.intensity;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.remove(this.blades);
    this.disposeBladeMesh(this.blades);
    this.clear();
    this.bladeCount = 0;
  }

  private createUniforms(): GrassUniforms {
    const colors = this.normalized.colors;
    const lighting = this.normalized.lighting;
    return {
      uTime: { value: 0 },
      uWindStrength: { value: 0 },
      uWindSpeed: { value: 0 },
      uWindFrequency: { value: 0 },
      uWindTurbulence: { value: 0 },
      uWindLean: { value: 0 },
      uWindDirection: { value: new THREE.Vector2() },
      uPlayerPos: { value: new THREE.Vector3(-999, -999, -999) },
      uGrassBottom: { value: colors.bottom.clone() },
      uGrassTop: { value: colors.top.clone() },
      uLightDirection: { value: lighting.direction.clone() },
      uLightColor: { value: lighting.color.clone() },
      uLightIntensity: { value: lighting.intensity },
      uBacklightColor: { value: colors.backlight.clone() },
      uBacklightStrength: { value: lighting.backlightStrength },
      uBacklightPower: { value: lighting.backlightPower },
      uBacklightTip: { value: lighting.backlightTip },
      uBrightness: { value: this.normalized.brightness },
      uMaxDistance: { value: this.normalized.maxDistance },
    };
  }

  private createMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: Object.assign(
        THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
        THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        this.uniforms,
      ),
      vertexShader: grassVertexShader,
      fragmentShader: grassFragmentShader,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
      toneMapped: true,
      lights: true,
      fog: true,
    });
  }

  private createDepthMaterial(): THREE.MeshDepthMaterial {
    const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>\n${grassWindVertexUniforms}`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        'void main() {',
        `${grassWindVertexTransform}\nvoid main() {`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\ntransformed = deformGrassBlade(transformed);`,
      );
    };
    material.customProgramCacheKey = () => 'stylized-grass-wind-depth-v1';
    return material;
  }

  private rebuild(initial = false): void {
    const surface = this.normalized.surface;
    const layout = buildSurfaceLayout(surface, this.normalized.coverage);
    const requestedCount =
      layout.coveredArea > 0
        ? Math.max(1, Math.floor(layout.coveredArea * this.normalized.density))
        : 0;
    const samples = sampleSurfaceData(
      surface,
      requestedCount,
      this.normalized.seed,
      this.normalized.coverage,
      layout,
    );
    this.updateWorldMatrix(true, false);
    const worldToGrassLocal = this.matrixWorld.clone().invert();
    const geometry = makeBladeGeometry(this.normalized.blade.segments, this.normalized.blade.lean);
    const mesh = new THREE.InstancedMesh(geometry, this.material, samples.length);
    mesh.frustumCulled = false;
    mesh.castShadow = this.normalized.shadow;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = this.depthMaterial;

    const random = seededRandom(this.normalized.seed ^ 0x9e3779b9);
    const rotation = new THREE.Quaternion();
    const spin = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    const blade = this.normalized.blade;
    for (let index = 0; index < samples.length; index += 1) {
      const localNormal = samples[index].normal.clone().transformDirection(worldToGrassLocal);
      rotation.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, localNormal);
      spin.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, random() * Math.PI * 2);
      rotation.multiply(spin);
      scale.set(
        THREE.MathUtils.lerp(blade.minWidth, blade.maxWidth, random()),
        THREE.MathUtils.lerp(blade.minHeight, blade.maxHeight, random()),
        1,
      );
      matrix.compose(
        samples[index].position.clone().applyMatrix4(worldToGrassLocal),
        rotation,
        scale,
      );
      mesh.setMatrixAt(index, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.bladeCount = samples.length;

    if (!initial) {
      this.remove(this.blades);
      this.disposeBladeMesh(this.blades);
    }
    this.blades = mesh;
    this.add(mesh);
    this.applyUniforms();
    this.applyShadowOptions();
  }

  private applyUniforms(): void {
    const { wind, colors, brightness, lighting, maxDistance } = this.normalized;
    this.uniforms.uWindDirection.value.copy(windDirectionVec2(wind.direction));
    this.uniforms.uWindStrength.value = wind.strength;
    this.uniforms.uWindSpeed.value = wind.speed;
    this.uniforms.uWindFrequency.value = wind.frequency;
    this.uniforms.uWindTurbulence.value = wind.turbulence;
    this.uniforms.uWindLean.value = wind.lean;
    this.uniforms.uGrassBottom.value.copy(colors.bottom);
    this.uniforms.uGrassTop.value.copy(colors.top);
    this.uniforms.uBacklightColor.value.copy(colors.backlight);
    this.uniforms.uBrightness.value = brightness;
    this.uniforms.uLightDirection.value.copy(lighting.direction);
    this.uniforms.uLightColor.value.copy(lighting.color);
    this.uniforms.uLightIntensity.value = lighting.intensity;
    this.uniforms.uBacklightStrength.value = lighting.backlightStrength;
    this.uniforms.uBacklightPower.value = lighting.backlightPower;
    this.uniforms.uBacklightTip.value = lighting.backlightTip;
    this.uniforms.uMaxDistance.value = maxDistance;
  }

  private applyShadowOptions(): void {
    this.blades.castShadow = this.normalized.shadow;
    this.blades.receiveShadow = true;
  }

  private disposeBladeMesh(
    mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>,
  ): void {
    mesh.geometry.dispose();
    if (this.disposed) {
      mesh.material.dispose();
      this.depthMaterial.dispose();
    }
  }
}
