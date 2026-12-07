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
import { PortalSystem } from '../world/portals/PortalSystem.js';
import { ChunkManager } from '../world/spatial/ChunkManager.js';
import { DEFAULT_MAP_ID, MapRegistry } from './MapRegistry.js';
import { eventBus } from '../core/EventBus.js';

export interface MapRuntimeHandles {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  sunLight: THREE.DirectionalLight;
  lanternMatRef: THREE.MeshStandardMaterial;
  cloudOpacity: number;
  chunkManager: ChunkManager;
}

/**
 * Orchestrates async map loading, scoped resource disposal on map change,
 * terrain sampler switching, and portal management.
 */
export class MapManager {
  public currentMap: IMapDefinition | null = null;
  public currentResult: MapBuildResult | null = null;
  public portalSystem = new PortalSystem();
  private currentScope: ResourceScope | null = null;
  private activeTransition: Promise<SpawnPointDef> | null = null;

  constructor(private handles: MapRuntimeHandles) {}

  public getCurrentMapId(): string {
    return this.currentMap?.id ?? DEFAULT_MAP_ID;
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
      onProgress?.(5, `Đang giải phóng linh vực cũ...`);
      this.unloadCurrentMap();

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
          if ((obj as THREE.Mesh).isMesh && (obj.userData.isWalkable || obj.userData.isStairRamp)) {
            portalWalkables.push(obj);
          }
        });
      }
      if (portalWalkables.length > 0) {
        this.handles.chunkManager.addExtraPlayerObstacleProvider(() => portalWalkables);
      }

      // Apply map fog tint if specified
      if (this.handles.scene.fog instanceof THREE.FogExp2 && targetDef.environment.fogColor !== undefined) {
        this.handles.scene.fog.color.setHex(targetDef.environment.fogColor);
      }

      const chosenSpawn =
        (spawnId && targetDef.spawns[spawnId]) ||
        targetDef.spawns[targetDef.defaultSpawnId] ||
        Object.values(targetDef.spawns)[0] || {
          id: 'default',
          x: 0,
          y: 1,
          z: 0,
          yaw: 0,
        };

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

    if (this.currentScope) {
      this.currentScope.disposeAll();
      this.currentScope = null;
    }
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
