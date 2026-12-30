import * as THREE from 'three';
import { Environment } from './Environment.js';
import { CameraController } from './CameraController.js';
import { NatureBuilder } from './NatureBuilder.js';
import { ProceduralTextures } from './ProceduralTextures.js';
import { ScenicStreamSystem } from './ScenicStreamSystem.js';
import { RendererManager } from '../engine/RendererManager.js';
import { ChunkManager } from '../world/spatial/ChunkManager.js';
import { MapManager } from '../maps/MapManager.js';
import { DEFAULT_MAP_ID } from '../maps/MapRegistry.js';
import { SpawnPointDef } from '../world/contracts/MapTypes.js';
import { DEFAULT_QUALITY_TIER, GRAPHICS_PRESETS, QualityTier } from '../config/graphicsPresets.js';
import { spatialAudio } from '../core/SpatialAudioManager.js';
import { eventBus } from '../core/EventBus.js';

/**
 * Coordinates the Three.js Scene, Camera, Lighting Environment, RendererManager,
 * ChunkManager (LOD/Culling), and MapManager (multi-map loading & disposal).
 */
export class SceneManager {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public rendererManager: RendererManager;
  public renderer: THREE.WebGLRenderer;
  public environment: Environment;
  public cameraController: CameraController;
  public chunkManager: ChunkManager;
  public mapManager: MapManager;

  public isWorldBuilt = false;
  private buildPromise: Promise<void> | null = null;
  private readonly nearbyTreeTrunksBuf: THREE.Object3D[] = [];
  private readonly nearbyStreamRocksBuf: THREE.Object3D[] = [];

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.35, 650);

    this.rendererManager = new RendererManager(container, this.camera);
    this.renderer = this.rendererManager.renderer;

    this.environment = new Environment(this.scene, this.renderer);
    spatialAudio.attachToCamera(this.camera, this.scene);
    this.cameraController = new CameraController(this.camera);
    this.chunkManager = new ChunkManager();

    this.mapManager = new MapManager({
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      sunLight: this.environment.sunLight,
      lanternMatRef: this.environment.lanternMatRef,
      cloudOpacity: this.environment.settings.cloudOpacity,
      chunkManager: this.chunkManager,
      onMapEnvironmentChanged: (env) => {
        this.environment.setMapFogOverride(env);
      },
    });

    // Luôn khởi tạo ở mức đồ họa thấp nhất khi vào game
    this.setQualityTier(DEFAULT_QUALITY_TIER);
    localStorage.setItem('gfx-quality-tier', DEFAULT_QUALITY_TIER);
  }

  public get maxViewDistance(): number {
    return this.chunkManager.maxViewDistance;
  }

  public set maxViewDistance(value: number) {
    this.chunkManager.maxViewDistance = value;
  }

  public async buildWorldAsync(
    onProgress?: (percent: number, msg: string) => void,
    mapId: string = DEFAULT_MAP_ID
  ): Promise<void> {
    if (this.isWorldBuilt && this.mapManager.getCurrentMapId() === mapId) {
      onProgress?.(100, 'Không gian Tiên Cảnh đã sẵn sàng!');
      return;
    }
    if (this.buildPromise) {
      return this.buildPromise;
    }

    this.buildPromise = (async () => {
      try {
        await this.loadMapInternal(mapId, undefined, onProgress);
        this.isWorldBuilt = true;
      } finally {
        this.buildPromise = null;
      }
    })();

    return this.buildPromise;
  }

  public async switchMap(
    mapId: string,
    spawnId?: string,
    onProgress?: (percent: number, msg: string) => void
  ): Promise<SpawnPointDef> {
    this.isWorldBuilt = false;
    const spawn = await this.loadMapInternal(mapId, spawnId, onProgress);
    this.isWorldBuilt = true;
    return spawn;
  }

  private async loadMapInternal(
    mapId: string,
    spawnId?: string,
    onProgress?: (percent: number, msg: string) => void
  ): Promise<SpawnPointDef> {
    onProgress?.(10, 'Đang thiết lập môi trường & PMREM Environment Map...');
    if (!this.scene.environment) {
      const envTex = ProceduralTextures.generateJadePalaceEnvironmentMap(this.renderer);
      if (envTex) this.scene.environment = envTex;
    }

    spatialAudio.clearMapAmbience();
    const spawn = await this.mapManager.loadMap(mapId, spawnId, onProgress);
    if (mapId === 'map_01_thien_ha') {
      spatialAudio.addAmbientLoop(new THREE.Vector3(0, 0.5, 0), 'altar_hum', 6, 24);
      spatialAudio.addAmbientLoop(new THREE.Vector3(58, 2.1, 34), 'altar_hum', 6, 22);
    }

    // Register procedural trees into ChunkManager for unified distance + shadow LOD culling
    if (mapId === 'map_01_thien_ha' && NatureBuilder.treesRootGroup && NatureBuilder.treesRootGroup.children.length > 0) {
      this.chunkManager.registerSpatialProps(NatureBuilder.treesRootGroup.children);
      const trunksBuf = this.nearbyTreeTrunksBuf;
      const getNearbyTreeTrunks = (playerPos: THREE.Vector3, maxDist: number): THREE.Object3D[] => {
        const trees = NatureBuilder.treesRootGroup.children;
        const maxDistSq = maxDist * maxDist;
        trunksBuf.length = 0;
        for (let i = 0; i < trees.length; i++) {
          const tree = trees[i];
          if (!tree.visible) continue;
          const dx = playerPos.x - tree.position.x;
          const dz = playerPos.z - tree.position.z;
          if (dx * dx + dz * dz <= maxDistSq && tree.children[0]) {
            trunksBuf.push(tree.children[0]);
          }
        }
        return trunksBuf;
      };
      this.chunkManager.addExtraColliderProvider(getNearbyTreeTrunks);
      this.chunkManager.addExtraPlayerObstacleProvider(getNearbyTreeTrunks);
    }

    // Register scenic stream rocks as extra nearby camera & player colliders when present
    if (mapId === 'map_01_thien_ha') {
      const rocksBuf = this.nearbyStreamRocksBuf;
      const getNearbyStreamRocks = (playerPos: THREE.Vector3, maxDist: number) => {
        const stream = ScenicStreamSystem.getInstance();
        if (!stream || !stream.rocksGroup || stream.rocksGroup.children.length === 0) return [];
        const rocks = stream.rocksGroup.children;
        const limitSq = Math.min(25, maxDist) ** 2;
        rocksBuf.length = 0;
        for (let i = 0; i < rocks.length; i++) {
          const r = rocks[i];
          const dx = playerPos.x - r.position.x;
          const dz = playerPos.z - r.position.z;
          if (dx * dx + dz * dz < limitSq) {
            rocksBuf.push(r);
          }
        }
        return rocksBuf;
      };
      this.chunkManager.addExtraColliderProvider(getNearbyStreamRocks);
      this.chunkManager.addExtraPlayerObstacleProvider(getNearbyStreamRocks);
    }

    if (mapId === 'map_01_thien_ha') {
      ScenicStreamSystem.getInstance().applyQualityTier(this.rendererManager.currentTier);
    }

    if (!this.mapManager.lastLoadFromCache) {
      onProgress?.(95, 'Đang biên dịch Shader & tải tài nguyên lên GPU...');
      this.precompileScene();
    }

    return spawn;
  }

  /**
   * Pre-compiles all shaders and uploads textures to the GPU during the loading screen
   * so rotating the camera for the first time does not trigger WebGL compilation hitches.
   */
  private precompileScene(): void {
    const uploadedTextures = new Set<THREE.Texture>();
    const invalidMaterialObjects: Array<{ obj: THREE.Object3D & { material?: unknown; geometry?: unknown }; material: unknown }> = [];
    const hiddenObjects: THREE.Object3D[] = [];

    this.scene.traverse((obj) => {
      if (!obj.visible) {
        hiddenObjects.push(obj);
        obj.visible = true;
      }
      const anyObj = obj as THREE.Object3D & { material?: THREE.Material | THREE.Material[]; geometry?: THREE.BufferGeometry };
      if (anyObj.material) {
        if (!anyObj.geometry) {
          invalidMaterialObjects.push({ obj: anyObj, material: anyObj.material });
          anyObj.material = undefined;
        } else {
          const materials = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
          for (let i = 0; i < materials.length; i++) {
            const m = materials[i];
            if (!m) continue;
            for (const value of Object.values(m)) {
              if (value instanceof THREE.Texture && !uploadedTextures.has(value)) {
                uploadedTextures.add(value);
                this.renderer.initTexture(value);
              }
            }
          }
        }
      }
    });

    try {
      this.renderer.compile(this.scene, this.camera);
    } catch (err) {
      console.warn('[SceneManager] Shader pre-compilation warning:', err);
    } finally {
      for (let i = 0; i < hiddenObjects.length; i++) {
        hiddenObjects[i].visible = false;
      }
      for (let i = 0; i < invalidMaterialObjects.length; i++) {
        invalidMaterialObjects[i].obj.material = invalidMaterialObjects[i].material;
      }
    }
  }

  public getNearbyCollisionObjects(playerPos: THREE.Vector3, maxDist = 55): THREE.Object3D[] {
    return this.chunkManager.getNearbyCollisionObjects(playerPos, maxDist);
  }

  public getNearbyPlayerObstacles(playerPos: THREE.Vector3, maxDist = 16): THREE.Object3D[] {
    return this.chunkManager.getNearbyPlayerObstacles(playerPos, maxDist);
  }

  public render(dt: number, elapsed: number, targetPos: THREE.Vector3, targetVel?: THREE.Vector3): void {
    if (!this.isWorldBuilt) return;

    const camCheckDist = Math.min(28, this.cameraController.camDist + 8);
    const colliders = this.chunkManager.getNearbyCollisionObjects(targetPos, camCheckDist);
    this.cameraController.update(dt, targetPos, colliders, targetVel);
    this.environment.update(this.camera.position, dt, this.chunkManager.maxViewDistance, targetPos);

    // Unified Chunk Frustum/Distance Culling + Distant Misty Silhouette LOD
    this.chunkManager.setSilhouetteAppearance(this.environment.getCurrentFogColor());
    this.chunkManager.update(this.camera, targetPos, dt);

    // Update map-specific shaders, water, streams, clouds, rotating formations
    this.mapManager.update(dt, elapsed, this.camera.position, targetPos, targetVel, this.chunkManager.maxViewDistance);
    NatureBuilder.updateClouds(elapsed, this.environment.settings);

    this.rendererManager.render(this.scene, this.camera);
  }

  public setQualityTier(tier: QualityTier): void {
    this.rendererManager.setQualityTier(tier);
    this.chunkManager.setQualityTier(tier);

    const shadowSize = GRAPHICS_PRESETS[tier].shadowMapSize;
    const shadow = this.environment.sunLight.shadow;
    if (shadow.mapSize.x !== shadowSize || shadow.mapSize.y !== shadowSize) {
      shadow.mapSize.set(shadowSize, shadowSize);
      if (shadow.map) {
        shadow.map.dispose();
        shadow.map = null;
      }
    }
    this.environment.settings.cloudDensity = Math.min(this.environment.settings.cloudDensity, GRAPHICS_PRESETS[tier].cloudDensityMultiplier);

    if (this.mapManager.getCurrentMapId() === 'map_01_thien_ha') {
      ScenicStreamSystem.getInstance().applyQualityTier(tier);
    }

    eventBus.emit('graphics:tier_changed', tier);
  }

  public dispose(): void {
    this.mapManager.unloadCurrentMap();
    this.rendererManager.dispose();
  }
}
