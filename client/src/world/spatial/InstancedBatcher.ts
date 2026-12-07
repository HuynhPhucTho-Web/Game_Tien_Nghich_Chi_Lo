import * as THREE from 'three';
import { ResourceScope } from '../../resources/ResourceScope.js';

export interface InstanceTransform {
  position: THREE.Vector3;
  rotation?: THREE.Euler;
  scale?: THREE.Vector3 | number;
  color?: THREE.Color | number;
}

/**
 * Helper to create an InstancedMesh from a list of transforms and register it in a ResourceScope.
 */
export class InstancedBatcher {
  public static createInstancedMesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    transforms: InstanceTransform[],
    scope: ResourceScope,
    options: { castShadow?: boolean; receiveShadow?: boolean; frustumCulled?: boolean } = {}
  ): THREE.InstancedMesh {
    const count = Math.max(1, transforms.length);
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.castShadow = options.castShadow ?? false;
    mesh.receiveShadow = options.receiveShadow ?? false;
    mesh.frustumCulled = options.frustumCulled ?? true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < transforms.length; i++) {
      const t = transforms[i];
      dummy.position.copy(t.position);
      if (t.rotation) {
        dummy.rotation.copy(t.rotation);
      } else {
        dummy.rotation.set(0, 0, 0);
      }
      if (typeof t.scale === 'number') {
        dummy.scale.setScalar(t.scale);
      } else if (t.scale) {
        dummy.scale.copy(t.scale);
      } else {
        dummy.scale.set(1, 1, 1);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      if (t.color !== undefined) {
        if (t.color instanceof THREE.Color) {
          mesh.setColorAt(i, t.color);
        } else {
          color.setHex(t.color);
          mesh.setColorAt(i, color);
        }
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    scope.trackGeometry(geometry);
    scope.trackMaterial(material);
    return mesh;
  }
}
