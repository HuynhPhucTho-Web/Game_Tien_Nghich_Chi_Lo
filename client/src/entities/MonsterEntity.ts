import * as THREE from 'three';
import { MonsterDef } from '../world/contracts/MapTypes.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { AssetManager } from '../resources/AssetManager.js';
import { AssetTextureLibrary } from '../gfx/AssetTextureLibrary.js';

export class MonsterEntity {
  private static sharedBodyMat: THREE.MeshStandardMaterial | null = null;
  public mesh = new THREE.Group();
  public hp: number;
  public maxHp: number;
  public id: string;
  public name: string;
  public x: number;
  public y: number;
  public z: number;

  constructor(def: MonsterDef, scene: THREE.Scene) {
    this.id = def.id;
    this.name = def.name;
    this.x = def.x;
    const surfaceY = TerrainService.getWalkableSurfaceHeight(def.x, def.z);
    this.y = surfaceY > -500 ? surfaceY : def.y;
    this.z = def.z;
    this.hp = def.hp;
    this.maxHp = def.maxHp;

    this.buildMesh();
    scene.add(this.mesh);
  }

  private buildMesh(): void {
    this.mesh.position.set(this.x, this.y, this.z);

    if (!MonsterEntity.sharedBodyMat) {
      const rockPair = AssetTextureLibrary.createDaCo();
      MonsterEntity.sharedBodyMat = new THREE.MeshStandardMaterial({
        color: 0x992b2b,
        map: rockPair.map,
        bumpMap: rockPair.bumpMap,
        bumpScale: 0.05,
        roughness: 0.85,
        metalness: 0.05,
        flatShading: true
      });
    }
    const bodyMat = MonsterEntity.sharedBodyMat;
    const jadePair = AssetTextureLibrary.createNgocBichPair();
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xf28b42,
      map: jadePair.map,
      bumpMap: jadePair.bumpMap,
      bumpScale: 0.025,
      emissive: 0xd95318,
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.08
    });

    const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 0), bodyMat);
    torso.position.y = 1.45;
    torso.scale.set(0.95, 1.4, 0.95);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), coreMat);
    core.position.y = 1.5;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.2, 16),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;

    this.mesh.add(torso, core, ring);

    // GLB hook for custom monster models from Blender
    AssetManager.loadGLB(`/models/${this.id}.glb`).then((glb) => {
      if (glb && glb.children.length > 0 && !(glb instanceof THREE.Mesh)) {
        this.mesh.clear();
        this.mesh.add(glb);
      }
    });
  }

  public update(elapsed: number, idx: number, playerPos?: THREE.Vector3, maxViewDistance = 40): void {
    if (playerPos) {
      const dist = Math.hypot(this.x - playerPos.x, this.z - playerPos.z);
      if (dist > maxViewDistance + 6) {
        if (this.mesh.visible) this.mesh.visible = false;
        return;
      }
      if (!this.mesh.visible) this.mesh.visible = true;
    }

    this.mesh.rotation.y = elapsed * 1.3 + idx;
  }
}
