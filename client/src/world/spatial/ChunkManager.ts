import * as THREE from 'three';
import { MapChunk } from '../contracts/MapTypes.js';
import { DEFAULT_QUALITY_TIER, GRAPHICS_PRESETS, QualityTier } from '../../config/graphicsPresets.js';

export type ChunkLOD = 'near' | 'mid' | 'silhouette' | 'culled';

export interface SpatialTreeGroup {
  object: THREE.Object3D;
  x: number;
  z: number;
  radius?: number;
}

/**
 * Unified spatial manager for chunk-based visibility culling, 3-tier LOD shadow/detail scaling,
 * distant dark silhouette rendering outside maxViewDistance, frustum culling, and cached camera colliders.
 */
export class ChunkManager {
  public chunks: MapChunk[] = [];
  public maxViewDistance = GRAPHICS_PRESETS[DEFAULT_QUALITY_TIER].maxViewDistance;
  private nearFactor = GRAPHICS_PRESETS[DEFAULT_QUALITY_TIER].nearChunkDistanceFactor;
  private treeCullPadding = GRAPHICS_PRESETS[DEFAULT_QUALITY_TIER].treeCullPadding;

  private chunkColliders = new Map<string, THREE.Object3D[]>();
  private chunkPlayerObstacles = new Map<string, THREE.Object3D[]>();
  private chunkMeshes = new Map<string, THREE.Mesh[]>();
  private chunkSprites = new Map<string, THREE.Sprite[]>();
  private extraColliderProviders: Array<(playerPos: THREE.Vector3, maxDist: number) => THREE.Object3D[]> = [];
  private extraPlayerObstacleProviders: Array<(playerPos: THREE.Vector3, maxDist: number) => THREE.Object3D[]> = [];
  private spatialProps: SpatialTreeGroup[] = [];

  private frustum = new THREE.Frustum();
  private projScreenMatrix = new THREE.Matrix4();
  private tmpSphere = new THREE.Sphere();
  private readonly tmpCollisionObjects: THREE.Object3D[] = [];
  private readonly tmpPlayerObstacles: THREE.Object3D[] = [];

  /** Shared opaque misty silhouette material for chunks outside clear view range (matches fog haze cleanly) */
  private readonly silhouetteMat = new THREE.MeshBasicMaterial({
    color: 0xc2dfea,
    transparent: false,
    depthWrite: true,
    fog: true,
  });

  private lodUpdateAccumulator = 0;
  private lodLastTarget = new THREE.Vector3(Infinity, Infinity, Infinity);
  private lodLastCamQuat = new THREE.Quaternion();
  private lodUpdateDirty = true;

  public setQualityTier(tier: QualityTier): void {
    const preset = GRAPHICS_PRESETS[tier];
    this.maxViewDistance = preset.maxViewDistance;
    this.nearFactor = preset.nearChunkDistanceFactor;
    this.treeCullPadding = preset.treeCullPadding;
    this.lodUpdateDirty = true;
  }

  public setSilhouetteAppearance(fogColor: THREE.Color): void {
    // Match atmospheric fog haze with a tiny 10% cool-slate tint so distant terrain fades like the bridge
    this.silhouetteMat.color.copy(fogColor).lerp(new THREE.Color(0x6e8294), 0.1);
  }

  public setChunks(chunks: MapChunk[]): void {
    this.chunks = chunks;
    this.chunkColliders.clear();
    this.chunkPlayerObstacles.clear();
    this.chunkMeshes.clear();
    this.chunkSprites.clear();
    this.lodUpdateDirty = true;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const meshes: THREE.Mesh[] = [];
      const sprites: THREE.Sprite[] = [];
      const hasPresetColliders = Boolean(chunk.colliders);
      const cols: THREE.Object3D[] = hasPresetColliders ? chunk.colliders! : [];
      const playerObs: THREE.Object3D[] = hasPresetColliders
        ? chunk.colliders!.filter(
            (obj) => obj.userData.isPlayerObstacle === true || obj.userData.isWalkableGround !== true
          )
        : [];

      chunk.group.traverse((obj) => {
        if (obj instanceof THREE.Sprite) {
          sprites.push(obj);
          return;
        }
        if (!(obj instanceof THREE.Mesh)) return;
        meshes.push(obj);

        if (!hasPresetColliders) {
          if (obj.userData.isCameraCollider !== false) {
            cols.push(obj);
          }
          if (
            obj.userData.isPlayerObstacle === true ||
            (obj.userData.isPlayerObstacle !== false &&
              obj.userData.isCameraCollider !== false &&
              obj.userData.isWalkableGround !== true)
          ) {
            playerObs.push(obj);
          }
        }
      });

      this.chunkMeshes.set(chunk.id, meshes);
      this.chunkSprites.set(chunk.id, sprites);
      this.chunkColliders.set(chunk.id, cols);
      this.chunkPlayerObstacles.set(chunk.id, playerObs);
    }
  }

  public registerSpatialProps(objects: THREE.Object3D[]): void {
    for (let i = 0; i < objects.length; i++) {
      const obj = objects[i];
      this.spatialProps.push({
        object: obj,
        x: obj.position.x,
        z: obj.position.z,
        radius: 6,
      });
    }
  }

  public addExtraColliderProvider(
    provider: (playerPos: THREE.Vector3, maxDist: number) => THREE.Object3D[]
  ): void {
    this.extraColliderProviders.push(provider);
  }

  public addExtraPlayerObstacleProvider(
    provider: (playerPos: THREE.Vector3, maxDist: number) => THREE.Object3D[]
  ): void {
    this.extraPlayerObstacleProviders.push(provider);
  }

  public clear(): void {
    this.chunks = [];
    this.chunkColliders.clear();
    this.chunkPlayerObstacles.clear();
    this.chunkMeshes.clear();
    this.chunkSprites.clear();
    this.extraColliderProviders = [];
    this.extraPlayerObstacleProviders = [];
    this.spatialProps = [];
  }

  public getNearbyCollisionObjects(playerPos: THREE.Vector3, maxDist = 55): THREE.Object3D[] {
    const list = this.tmpCollisionObjects;
    list.length = 0;

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      const dx = playerPos.x - chunk.center.x;
      const dz = playerPos.z - chunk.center.z;
      const threshold = maxDist + chunk.radius;
      if (dx * dx + dz * dz <= threshold * threshold) {
        const cached = this.chunkColliders.get(chunk.id);
        if (cached) {
          for (let j = 0; j < cached.length; j++) {
            if (cached[j].visible) list.push(cached[j]);
          }
        }
      }
    }

    for (let i = 0; i < this.extraColliderProviders.length; i++) {
      const extra = this.extraColliderProviders[i](playerPos, maxDist);
      for (let j = 0; j < extra.length; j++) {
        list.push(extra[j]);
      }
    }

    return list;
  }

  public getNearbyPlayerObstacles(playerPos: THREE.Vector3, maxDist = 16): THREE.Object3D[] {
    const list = this.tmpPlayerObstacles;
    list.length = 0;

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      const dx = playerPos.x - chunk.center.x;
      const dz = playerPos.z - chunk.center.z;
      const threshold = maxDist + chunk.radius;
      if (dx * dx + dz * dz <= threshold * threshold) {
        const cached = this.chunkPlayerObstacles.get(chunk.id);
        if (cached) {
          for (let j = 0; j < cached.length; j++) {
            if (cached[j].visible) list.push(cached[j]);
          }
        }
      }
    }

    for (let i = 0; i < this.extraPlayerObstacleProviders.length; i++) {
      const extra = this.extraPlayerObstacleProviders[i](playerPos, maxDist);
      for (let j = 0; j < extra.length; j++) {
        list.push(extra[j]);
      }
    }

    return list;
  }

  private applyChunkLOD(chunk: MapChunk, lod: ChunkLOD): void {
    const prevLod = chunk.group.userData.lodState as ChunkLOD | undefined;
    if (prevLod === lod) return;
    chunk.group.userData.lodState = lod;

    const enableShadow = lod === 'near';
    const sprites = this.chunkSprites.get(chunk.id);
    if (sprites) {
      for (let i = 0; i < sprites.length; i++) {
        sprites[i].visible = true;
      }
    }

    const meshes = this.chunkMeshes.get(chunk.id);
    if (!meshes) return;
    for (let i = 0; i < meshes.length; i++) {
      const mesh = meshes[i];
      if (mesh.userData.origMaterial && mesh.material !== mesh.userData.origMaterial) {
        mesh.material = mesh.userData.origMaterial;
      }
      // Only toggle castShadow; keeping receiveShadow constant avoids WebGL shader recompilation hitches
      mesh.castShadow = enableShadow && mesh.userData.allowCastShadow !== false;
    }
  }

  public update(camera: THREE.Camera, targetPos: THREE.Vector3, dt = 1 / 60): void {
    this.lodUpdateAccumulator += dt;

    const movedDistanceSq = this.lodLastTarget.distanceToSquared(targetPos);
    const rotChanged = 1 - Math.abs(this.lodLastCamQuat.dot(camera.quaternion)) > 0.003;
    const canSkip =
      !this.lodUpdateDirty &&
      !rotChanged &&
      this.lodUpdateAccumulator < 0.12 &&
      movedDistanceSq < 3.0;
    if (canSkip) return;

    this.lodUpdateAccumulator = 0;
    this.lodUpdateDirty = false;
    this.lodLastTarget.copy(targetPos);
    this.lodLastCamQuat.copy(camera.quaternion);

    this.projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    const maxDist = this.maxViewDistance;
    const nearDist = maxDist * this.nearFactor;
    const nearDistSq = nearDist * nearDist;
    // Match Environment.ts fog.far (+ height margin) so objects fully hidden in fog are culled
    const fogCullBase = Math.min(135, Math.max(52, maxDist * 1.65)) + Math.max(0, camera.position.y) * 0.6;
    const propCullDist = fogCullBase + this.treeCullPadding;
    const propCullDistSq = propCullDist * propCullDist;
    const px = targetPos.x;
    const pz = targetPos.z;

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      const dx = px - chunk.center.x;
      const dz = pz - chunk.center.z;
      const dSq = dx * dx + dz * dz;

      // Distance cull chunks completely obscured by atmospheric fog
      const chunkCullDist = fogCullBase + chunk.radius + 14;
      if (dSq > chunkCullDist * chunkCullDist) {
        chunk.group.visible = false;
        continue;
      }

      // Frustum check with wider padding to prevent visibility thrashing & pop-in during fast camera pans
      this.tmpSphere.set(chunk.center, chunk.radius + 16);
      const inFrustum = dSq <= nearDistSq || this.frustum.intersectsSphere(this.tmpSphere);
      if (!inFrustum) {
        chunk.group.visible = false;
        continue;
      }

      chunk.group.visible = true;
      const nextLod: ChunkLOD = dSq <= nearDistSq ? 'near' : 'mid';
      this.applyChunkLOD(chunk, nextLod);
    }

    // Distance + frustum cull foliage/trees beyond fog range
    const propShadowDistSq = nearDistSq;
    for (let i = 0; i < this.spatialProps.length; i++) {
      const prop = this.spatialProps[i];
      const dx = px - prop.x;
      const dz = pz - prop.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > propCullDistSq) {
        prop.object.visible = false;
        continue;
      }
      let visible = true;
      if (dSq > 144) {
        this.tmpSphere.center.set(prop.x, prop.object.position.y + 3.0, prop.z);
        this.tmpSphere.radius = (prop.radius ?? 6) + 2.0;
        visible = this.frustum.intersectsSphere(this.tmpSphere);
      }
      prop.object.visible = visible;
      if (visible) {
        const wantShadow = dSq <= propShadowDistSq;
        if (prop.object.userData.propShadow !== wantShadow) {
          prop.object.userData.propShadow = wantShadow;
          prop.object.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.castShadow = wantShadow;
            }
          });
        }
      }
    }
  }
}
