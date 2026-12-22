import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface MergeBucket {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  isCameraCollider: boolean;
  isPlayerObstacle: boolean;
  isWalkableGround: boolean;
  isWalkable: boolean;
  isStairRamp: boolean;
  allowCastShadow: boolean;
  meshes: THREE.Mesh[];
}

function normalizeGeometry(
  source: THREE.BufferGeometry,
  worldMatrix: THREE.Matrix4,
  keepUv: boolean
): THREE.BufferGeometry | null {
  if (!source.getAttribute('position')) return null;

  const nonIndexed = source.index ? source.toNonIndexed() : source.clone();
  nonIndexed.applyMatrix4(worldMatrix);

  if (!nonIndexed.getAttribute('normal')) {
    nonIndexed.computeVertexNormals();
  }

  const posCount = nonIndexed.getAttribute('position').count;
  const keepAttrs = new Set<string>(['position', 'normal']);
  if (keepUv) {
    if (!nonIndexed.getAttribute('uv')) {
      nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posCount * 2), 2));
    }
    keepAttrs.add('uv');
  }

  for (const attrName of Object.keys(nonIndexed.attributes)) {
    if (!keepAttrs.has(attrName)) {
      nonIndexed.deleteAttribute(attrName);
    }
  }

  return nonIndexed;
}

/**
 * Marks an object and all of its descendants so mergeStaticMeshesByMaterial skips them.
 * Use for animated doors, swinging banners/lanterns, interactive chairs, etc.
 */
export function markNoMergeSubtree(obj: THREE.Object3D | null | undefined): void {
  if (!obj) return;
  obj.traverse((child) => {
    child.userData.noMerge = true;
  });
}

/**
 * Safely merges purely static THREE.Mesh descendants of `rootGroup` by shared material
 * and shadow/collision flags to cut WebGL draw calls without affecting colliders,
 * raycasting, or material-based animations (e.g. night emissive updates).
 */
export function mergeStaticMeshesByMaterial(rootGroup: THREE.Group): number {
  rootGroup.updateMatrixWorld(true);
  const invRoot = rootGroup.matrixWorld.clone().invert();
  const buckets = new Map<string, MergeBucket>();

  rootGroup.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.InstancedMesh || obj instanceof THREE.SkinnedMesh) return;
    if (Array.isArray(obj.material) || !obj.material) return;
    if (!obj.visible || obj.userData.dynamic === true || obj.userData.isAnimated === true) return;
    if (obj.userData.noMerge === true) return;
    // Skip transparent/additive glow planes whose render order or blending depends on individual sorting
    if (obj.material.transparent) return;
    if (!obj.geometry?.getAttribute('position')) return;

    const ud = obj.userData;
    const isCameraCollider = ud.isCameraCollider !== false;
    const isPlayerObstacle = ud.isPlayerObstacle === true;
    const isWalkableGround = ud.isWalkableGround === true;
    const isWalkable = ud.isWalkable === true;
    const isStairRamp = ud.isStairRamp === true;
    const allowCastShadow = ud.allowCastShadow !== false;

    const key = [
      obj.material.uuid,
      obj.castShadow ? 1 : 0,
      obj.receiveShadow ? 1 : 0,
      isCameraCollider ? 1 : 0,
      isPlayerObstacle ? 1 : 0,
      isWalkableGround ? 1 : 0,
      isWalkable ? 1 : 0,
      isStairRamp ? 1 : 0,
      allowCastShadow ? 1 : 0,
    ].join('|');

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: obj.material,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        isCameraCollider,
        isPlayerObstacle,
        isWalkableGround,
        isWalkable,
        isStairRamp,
        allowCastShadow,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(obj);
  });

  let savedDrawCalls = 0;
  const relMatrix = new THREE.Matrix4();
  const mergedGroup = new THREE.Group();
  mergedGroup.name = `${rootGroup.name || 'building'}_merged_static`;

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    const hasAnyUv = bucket.meshes.some((m) => Boolean(m.geometry.getAttribute('uv')));
    const geos: THREE.BufferGeometry[] = [];
    let failed = false;

    for (let i = 0; i < bucket.meshes.length; i++) {
      const m = bucket.meshes[i];
      relMatrix.multiplyMatrices(invRoot, m.matrixWorld);
      const normalized = normalizeGeometry(m.geometry, relMatrix, hasAnyUv);
      if (!normalized) {
        failed = true;
        break;
      }
      geos.push(normalized);
    }

    if (failed || geos.length < 2) {
      geos.forEach((g) => g.dispose());
      continue;
    }

    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;

    merged.computeBoundingSphere();
    const mergedMesh = new THREE.Mesh(merged, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.userData.isCameraCollider = bucket.isCameraCollider;
    mergedMesh.userData.isPlayerObstacle = bucket.isPlayerObstacle;
    mergedMesh.userData.isWalkableGround = bucket.isWalkableGround;
    mergedMesh.userData.isWalkable = bucket.isWalkable;
    mergedMesh.userData.isStairRamp = bucket.isStairRamp;
    mergedMesh.userData.allowCastShadow = bucket.allowCastShadow;
    mergedGroup.add(mergedMesh);

    for (let i = 0; i < bucket.meshes.length; i++) {
      const m = bucket.meshes[i];
      if (m.parent) m.parent.remove(m);
    }

    savedDrawCalls += bucket.meshes.length - 1;
  }

  if (mergedGroup.children.length > 0) {
    rootGroup.add(mergedGroup);
    // Ensure newly added merged meshes have up-to-date matrixWorld before any
    // immediate raycasting (e.g. NPCEntity ground snapping during map load).
    rootGroup.updateMatrixWorld(true);
  }

  return savedDrawCalls;
}
