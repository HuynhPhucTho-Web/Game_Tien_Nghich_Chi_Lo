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

  private chunkColliders = new Map<string, THREE.Object3D[]>();
  private chunkPlayerObstacles = new Map<string, THREE.Object3D[]>();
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
  private lodUpdateDirty = true;

  public setQualityTier(tier: QualityTier): void {
    const preset = GRAPHICS_PRESETS[tier];
    this.maxViewDistance = preset.maxViewDistance;
    this.nearFactor = preset.nearChunkDistanceFactor;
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
    this.lodUpdateDirty = true;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (chunk.colliders) {
        this.chunkColliders.set(chunk.id, chunk.colliders);
        this.chunkPlayerObstacles.set(
          chunk.id,
          chunk.colliders.filter(
            (obj) => obj.userData.isPlayerObstacle === true || obj.userData.isWalkableGround !== true
          )
        );
        continue;
      }
      const cols: THREE.Object3D[] = [];
      const playerObs: THREE.Object3D[] = [];
      chunk.group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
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
      });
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

    const isSilhouette = lod === 'silhouette';
    const enableShadow = lod === 'near';

    chunk.group.traverse((obj) => {
      if (obj instanceof THREE.Sprite) {
        obj.visible = !isSilhouette;
        return;
      }
      if (!(obj instanceof THREE.Mesh)) return;

      const mesh = obj as THREE.Mesh;
      if (!mesh.userData.origMaterial) {
        mesh.userData.origMaterial = mesh.material;
      }

      if (isSilhouette) {
        mesh.material = this.silhouetteMat;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
      } else {
        mesh.material = mesh.userData.origMaterial;
        mesh.castShadow = enableShadow && mesh.userData.allowCastShadow !== false;
        mesh.receiveShadow = enableShadow && mesh.userData.allowReceiveShadow !== false;
      }
    });
  }

  public update(camera: THREE.Camera, targetPos: THREE.Vector3, dt = 1 / 60): void {
    this.lodUpdateAccumulator += dt;

    const movedDistanceSq = this.lodLastTarget.distanceToSquared(targetPos);
    const canSkip = this.lodUpdateAccumulator < 0.1 && movedDistanceSq < 2.25 && !this.lodUpdateDirty;
    if (canSkip) return;

    this.lodUpdateAccumulator = 0;
    this.lodUpdateDirty = false;
    this.lodLastTarget.copy(targetPos);

    camera.updateMatrixWorld();
    this.projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    const maxDist = this.maxViewDistance;
    const nearDist = maxDist * this.nearFactor;
    const silhouetteMaxDist = Math.max(220, maxDist * 5.0);
    const px = targetPos.x;
    const pz = targetPos.z;

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      const dx = px - chunk.center.x;
      const dz = pz - chunk.center.z;
      const dSq = dx * dx + dz * dz;
      const dist = Math.sqrt(dSq);

      const clearDist = maxDist + Math.min(chunk.radius * 0.45, 14);
      const maxOuterDist = silhouetteMaxDist + chunk.radius;

      if (dist > maxOuterDist) {
        chunk.group.visible = false;
        continue;
      }

      // Frustum check (always keep immediate near chunks visible)
      this.tmpSphere.set(chunk.center, chunk.radius + 8);
      const inFrustum = dSq <= nearDist * nearDist || this.frustum.intersectsSphere(this.tmpSphere);
      if (!inFrustum) {
        chunk.group.visible = false;
        continue;
      }

      chunk.group.visible = true;
      const nextLod: ChunkLOD = chunk.group.userData.alwaysSilhouette
        ? 'silhouette'
        : dist <= nearDist
          ? 'near'
          : dist <= clearDist
            ? 'mid'
            : 'silhouette';

      this.applyChunkLOD(chunk, nextLod);
    }

    // Strictly hide trees/foliage props outside maxViewDistance or behind camera frustum
    const propMaxDistSq = (maxDist + 6) * (maxDist + 6);
    const propShadowDistSq = nearDist * nearDist;
    for (let i = 0; i < this.spatialProps.length; i++) {
      const prop = this.spatialProps[i];
      const dx = px - prop.x;
      const dz = pz - prop.z;
      const dSq = dx * dx + dz * dz;
      let visible = dSq <= propMaxDistSq;
      if (visible && dSq > 144) {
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
