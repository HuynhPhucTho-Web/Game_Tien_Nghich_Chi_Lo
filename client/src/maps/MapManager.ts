import * as THREE from 'three';
import { AssetManager } from '../resources/AssetManager.js';
import { MaterialLibrary } from '../resources/MaterialLibrary.js';
import { ResourceCache } from '../resources/ResourceCache.js';
import { ResourceScope } from '../resources/ResourceScope.js';
import {
  IMapDefinition,
  MapBuildResult,
  SpawnPointDef,
} from '../world/contracts/MapTypes.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { PortalEntity } from '../world/portals/PortalEntity.js';
import { PortalSystem } from '../world/portals/PortalSystem.js';
import { ChunkManager } from '../world/spatial/ChunkManager.js';
import {
  StoneLanternSystem,
  StoneLanternSystemState,
} from '../world/buildings/StoneLanternBuilder.js';
import { DEFAULT_MAP_ID, MapRegistry } from './MapRegistry.js';
import { eventBus } from '../core/EventBus.js';

interface CachedMapEntry {
  mapDef: IMapDefinition;
  result: MapBuildResult;
  scope: ResourceScope;
  portals: PortalEntity[];
  portalWalkables: THREE.Object3D[];
  stoneLanternState: StoneLanternSystemState;
}

export interface MapRuntimeHandles {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  sunLight: THREE.DirectionalLight;
  lanternMatRef: THREE.MeshStandardMaterial;
  cloudOpacity: number;
  chunkManager: ChunkManager;
  onMapEnvironmentChanged?: (env: IMapDefinition['environment']) => void;
}

/**
 * Orchestrates async map loading, scoped resource disposal on map change,
 * terrain sampler switching, and portal management.
 */
export class MapManager {
  public currentMap: IMapDefinition | null = null;
  public currentResult: MapBuildResult | null = null;
  public portalSystem = new PortalSystem();
  public lastLoadFromCache = false;
  private currentScope: ResourceScope | null = null;
  private currentPortalWalkables: THREE.Object3D[] = [];
  private cachedMaps = new Map<string, CachedMapEntry>();
  private activeTransition: Promise<SpawnPointDef> | null = null;

  constructor(private handles: MapRuntimeHandles) {}

  public getCurrentMapId(): string {
    return this.currentMap?.id ?? DEFAULT_MAP_ID;
  }

  private resolveSpawnPoint(targetDef: IMapDefinition, spawnId?: string): SpawnPointDef {
    return (
      (spawnId && targetDef.spawns[spawnId]) ||
      targetDef.spawns[targetDef.defaultSpawnId] ||
      Object.values(targetDef.spawns)[0] || {
        id: 'default',
        x: 0,
        y: 1,
        z: 0,
        yaw: 0,
      }
    );
  }

  private parkCurrentMap(): void {
    if (!this.currentMap || !this.currentResult || !this.currentScope) return;
    const mapId = this.currentMap.id;
    const stoneLanternState = StoneLanternSystem.captureState();
    const portals = [...this.portalSystem.portals];

    this.portalSystem.clear();
    this.handles.chunkManager.clear();
    this.currentScope.detachRoots();

    this.cachedMaps.set(mapId, {
      mapDef: this.currentMap,
      result: this.currentResult,
      scope: this.currentScope,
      portals,
      portalWalkables: this.currentPortalWalkables,
      stoneLanternState,
    });

    this.currentMap = null;
    this.currentResult = null;
    this.currentScope = null;
    this.currentPortalWalkables = [];
  }

  public async loadMap(
    mapId: string = DEFAULT_MAP_ID,
    spawnId?: string,
    onProgress?: (percent: number, msg: string) => void
  ): Promise<SpawnPointDef> {
    if (this.activeTransition) {
      return this.activeTransition;
    }

    this.activeTransition = (async () => {
      const targetDef = MapRegistry.getOrDefault(mapId);

      // Fast path: already active map
      if (this.currentMap?.id === targetDef.id && this.currentResult && this.currentScope) {
        this.lastLoadFromCache = true;
        const chosenSpawn = this.resolveSpawnPoint(targetDef, spawnId);
        onProgress?.(100, `${targetDef.name} đã sẵn sàng!`);
        return chosenSpawn;
      }

      // Park current map in memory instead of disposing it
      if (this.currentMap) {
        onProgress?.(5, `Đang lưu tạm linh vực ${this.currentMap.name}...`);
        this.parkCurrentMap();
      }

      // Fast path: restore previously built map from cache
      const cached = this.cachedMaps.get(targetDef.id);
      if (cached) {
        this.cachedMaps.delete(targetDef.id);
        this.lastLoadFromCache = true;
        onProgress?.(40, `Đang khôi phục ${targetDef.name} từ bộ nhớ đệm...`);

        this.currentMap = cached.mapDef;
        this.currentResult = cached.result;
        this.currentScope = cached.scope;
        this.currentPortalWalkables = cached.portalWalkables;

        TerrainService.setSampler(cached.mapDef.terrainSampler);
        cached.scope.attachRoots(this.handles.scene);
        StoneLanternSystem.restoreState(cached.stoneLanternState);
        this.portalSystem.restorePortals(cached.portals);

        this.handles.chunkManager.setChunks(cached.result.chunks);
        if (cached.result.colliders && cached.result.colliders.length > 0) {
          const mapColliders = cached.result.colliders;
          this.handles.chunkManager.addExtraColliderProvider(() => mapColliders);
          this.handles.chunkManager.addExtraPlayerObstacleProvider(() => mapColliders);
        }
        if (cached.portalWalkables.length > 0) {
          const walkables = cached.portalWalkables;
          this.handles.chunkManager.addExtraPlayerObstacleProvider(() => walkables);
        }

        this.handles.onMapEnvironmentChanged?.(targetDef.environment);
        if (this.handles.scene.fog instanceof THREE.FogExp2 && targetDef.environment.fogColor !== undefined) {
          this.handles.scene.fog.color.setHex(targetDef.environment.fogColor);
        }

        const chosenSpawn = this.resolveSpawnPoint(targetDef, spawnId);
        onProgress?.(100, `${targetDef.name} đã sẵn sàng!`);
        eventBus.emit('map:loaded', {
          mapId: targetDef.id,
          mapName: targetDef.name,
          subtitle: targetDef.subtitle,
          spawn: chosenSpawn,
        });
        return chosenSpawn;
      }

      this.lastLoadFromCache = false;
      StoneLanternSystem.restoreState(null);

      const scope = new ResourceScope(`map:${targetDef.id}`);
      this.currentScope = scope;
      this.currentMap = targetDef;

      // Swap terrain height & zone sampler immediately so entities spawn at valid heights
      TerrainService.setSampler(targetDef.terrainSampler);

      if (targetDef.preloadAssets && targetDef.preloadAssets.length > 0) {
        onProgress?.(15, `Đang nạp tài nguyên ${targetDef.name}...`);
        await AssetManager.preloadBatch(targetDef.preloadAssets);
      }

      const materials = MaterialLibrary.createXianxiaMaterialPack(
        this.handles.renderer,
        this.handles.lanternMatRef,
        scope
      );

      const result = await targetDef.build(
        {
          scene: this.handles.scene,
          camera: this.handles.camera,
          renderer: this.handles.renderer,
          sunLight: this.handles.sunLight,
          lanternMatRef: this.handles.lanternMatRef,
          materials,
          scope,
          cloudOpacity: targetDef.environment.cloudOpacity ?? this.handles.cloudOpacity,
        },
        onProgress
      );

      this.currentResult = result;
      this.handles.chunkManager.setChunks(result.chunks);
      if (result.colliders && result.colliders.length > 0) {
        const mapColliders = result.colliders;
        this.handles.chunkManager.addExtraColliderProvider(() => mapColliders);
        this.handles.chunkManager.addExtraPlayerObstacleProvider(() => mapColliders);
      }
      this.portalSystem.spawnPortals(targetDef.portals, this.handles.scene, scope);
      const portalWalkables: THREE.Object3D[] = [];
      for (const p of this.portalSystem.portals) {
        p.group.updateMatrixWorld(true);
        p.group.traverse((obj) => {
          if (
            (obj as THREE.Mesh).isMesh &&
            obj.userData.noPlayerCollision !== true &&
            obj.userData.isStairVisual !== true
          ) {
            portalWalkables.push(obj);
          }
        });
      }
      // Also attach a solid cylinder/ring collider approximation for cached maps
      this.currentPortalWalkables = portalWalkables;
      if (portalWalkables.length > 0) {
        this.handles.chunkManager.addExtraPlayerObstacleProvider(() => portalWalkables);
      }

      // Apply map fog tint & density
      this.handles.onMapEnvironmentChanged?.(targetDef.environment);
      if (this.handles.scene.fog instanceof THREE.FogExp2 && targetDef.environment.fogColor !== undefined) {
        this.handles.scene.fog.color.setHex(targetDef.environment.fogColor);
      }

      // Pre-compile shaders during the loading screen to eliminate first-frame stutter
      onProgress?.(94, 'Đang đồng bộ Shader & Ánh sáng...');
      try {
        this.handles.renderer.compile(this.handles.scene, this.handles.camera);
      } catch {
        // Ignore shader compile errors on headless/edge contexts
      }

      const chosenSpawn = this.resolveSpawnPoint(targetDef, spawnId);

      onProgress?.(100, `${targetDef.name} đã sẵn sàng!`);
      eventBus.emit('map:loaded', {
        mapId: targetDef.id,
        mapName: targetDef.name,
        subtitle: targetDef.subtitle,
        spawn: chosenSpawn,
      });

      return chosenSpawn;
    })().finally(() => {
      this.activeTransition = null;
    });

    return this.activeTransition;
  }

  public unloadCurrentMap(): void {
    this.portalSystem.clear();
    this.handles.chunkManager.clear();
    this.currentResult = null;
    this.currentMap = null;
    this.currentPortalWalkables = [];

    if (this.currentScope) {
      this.currentScope.disposeAll();
      this.currentScope = null;
    }

    for (const cached of this.cachedMaps.values()) {
      cached.scope.disposeAll();
    }
    this.cachedMaps.clear();

    ResourceCache.clearTransient();
  }

  public update(
    dt: number,
    elapsed: number,
    cameraPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    targetVel?: THREE.Vector3,
    maxViewDistance?: number
  ): void {
    if (!this.currentResult) return;

    for (let i = 0; i < this.currentResult.rotatingObjects.length; i++) {
      const item = this.currentResult.rotatingObjects[i];
      item.object.rotation.y = elapsed * item.speedY;
    }

    for (let i = 0; i < this.currentResult.updaters.length; i++) {
      this.currentResult.updaters[i](dt, elapsed, cameraPos, targetPos, targetVel, maxViewDistance);
    }
  }
}
