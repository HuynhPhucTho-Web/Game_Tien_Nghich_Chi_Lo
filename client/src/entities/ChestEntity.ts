import * as THREE from 'three';
import { ChestDef } from '../world/contracts/MapTypes.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { AssetTextureLibrary } from '../gfx/AssetTextureLibrary.js';

export class ChestEntity {
  private static sharedWoodMat: THREE.MeshStandardMaterial | null = null;
  private static sharedGoldMat: THREE.MeshStandardMaterial | null = null;

  public mesh = new THREE.Group();
  public lidPivot = new THREE.Group();
  public def: ChestDef;

  private static getMaterials(): { woodMat: THREE.MeshStandardMaterial; goldMat: THREE.MeshStandardMaterial } {
    if (!this.sharedWoodMat) {
      const woodPair = AssetTextureLibrary.createGoCo();
      this.sharedWoodMat = new THREE.MeshStandardMaterial({
        color: 0xdcc4aa,
        map: woodPair.map,
        bumpMap: woodPair.bumpMap,
        roughnessMap: woodPair.roughnessMap,
        bumpScale: 0.04,
        roughness: 0.72,
        metalness: 0.03
      });
    }
    if (!this.sharedGoldMat) {
      const goldPair = AssetTextureLibrary.createVangCo();
      this.sharedGoldMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: goldPair.map,
        bumpMap: goldPair.bumpMap,
        roughnessMap: goldPair.roughnessMap,
        bumpScale: 0.03,
        metalness: 0.80,
        roughness: 0.36
      });
    }
    return { woodMat: this.sharedWoodMat, goldMat: this.sharedGoldMat };
  }

  constructor(def: ChestDef, scene: THREE.Scene) {
    this.def = def;
    const surfaceY = TerrainService.getWalkableSurfaceHeight(def.x, def.z);
    const chestY = surfaceY > -500 ? surfaceY : def.y;
    this.mesh.position.set(def.x, chestY, def.z);
    this.mesh.rotation.y = def.rotY;

    const { woodMat, goldMat } = ChestEntity.getMaterials();

    const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 1.1), woodMat);
    box.position.y = 0.478; // Đáy hòm tách nền 0.003m chống Z-fighting
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 1.16), goldMat);
    rim.position.y = 0.90; // Top rim tại 0.98

    this.lidPivot.position.set(0, 0.985, -0.52); // Nắp đặt tách 5mm trên mép viền
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.44, 1.12), woodMat);
    lid.position.set(0, 0.22, 0.52);
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.08), goldMat);
    lock.position.set(0, 0.06, 1.12); // Khóa nhô hẳn ra phía trước nắp (1.08 + 0.04) chống giao cắt
    this.lidPivot.add(lid, lock);

    this.mesh.add(box, rim, this.lidPivot);
    scene.add(this.mesh);
  }

  public update(playerPos?: THREE.Vector3, maxViewDistance = 40): void {
    if (playerPos) {
      const dist = Math.hypot(this.def.x - playerPos.x, this.def.z - playerPos.z);
      if (dist > maxViewDistance + 6) {
        if (this.mesh.visible) this.mesh.visible = false;
        return;
      }
      if (!this.mesh.visible) this.mesh.visible = true;
    }

    const isOpened = performance.now() < this.def.openedUntil;
    this.lidPivot.rotation.x = THREE.MathUtils.lerp(this.lidPivot.rotation.x, isOpened ? -1.15 : 0, 0.15);
  }
}
