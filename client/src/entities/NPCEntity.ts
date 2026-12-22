import * as THREE from 'three';
import { NPCDef } from '../data/npcData.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { AssetManager } from '../resources/AssetManager.js';
import { AssetTextureLibrary } from '../gfx/AssetTextureLibrary.js';

export class NPCEntity {
  private static sharedFabricPair: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
  private static sharedHeadMat: THREE.MeshStandardMaterial | null = null;
  private static sharedCrownMat: THREE.MeshStandardMaterial | null = null;

  public mesh = new THREE.Group();
  public markerRing: THREE.Mesh;
  public questBeaconGroup = new THREE.Group();
  public questBeam: THREE.Mesh;
  public questArrow: THREE.Mesh;
  public def: NPCDef;
  public baseY: number;

  constructor(def: NPCDef, scene: THREE.Scene) {
    this.def = def;
    let npcY = def.y;
    if (!def.exactY) {
      const surfaceY = TerrainService.getWalkableSurfaceHeight(def.x, def.z);
      npcY = surfaceY > -500 ? surfaceY : def.y;
      // Raycast xuống các bề mặt 3D đi được (Đại Điện, bậc thang) để NPC không bị chìm dưới sàn thành
      const walkableMeshes: THREE.Object3D[] = [];
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && obj.visible && (obj.userData.isWalkable === true || obj.userData.isStairRamp === true)) {
          walkableMeshes.push(obj);
        }
      });
      if (walkableMeshes.length > 0) {
        scene.updateMatrixWorld(true);
        const rc = new THREE.Raycaster(
          new THREE.Vector3(def.x, Math.max(npcY, def.y) + 8.0, def.z),
          new THREE.Vector3(0, -1, 0),
          0.01,
          24.0
        );
        const hits = rc.intersectObjects(walkableMeshes, false);
        if (hits.length > 0 && hits[0].point.y > npcY) {
          npcY = hits[0].point.y;
        }
      }
    }
    this.baseY = npcY;
    this.mesh.position.set(def.x, npcY, def.z);
    if (def.rotY !== undefined) {
      this.mesh.rotation.y = def.rotY;
    }

    if (!NPCEntity.sharedFabricPair) {
      NPCEntity.sharedFabricPair = AssetTextureLibrary.createVaiTho();
    }
    if (!NPCEntity.sharedHeadMat) {
      const grainPair = AssetTextureLibrary.createOrganicGrainPair();
      NPCEntity.sharedHeadMat = new THREE.MeshStandardMaterial({
        color: 0xe8cab0,
        map: grainPair.map,
        bumpMap: grainPair.bumpMap,
        bumpScale: 0.02,
        roughness: 0.82,
        metalness: 0.01
      });
    }
    if (!NPCEntity.sharedCrownMat) {
      const goldPair = AssetTextureLibrary.createVangCo();
      NPCEntity.sharedCrownMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: goldPair.map,
        bumpMap: goldPair.bumpMap,
        roughnessMap: goldPair.roughnessMap,
        bumpScale: 0.03,
        metalness: 0.82,
        roughness: 0.36
      });
    }

    const robe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.68, 1.55, 12),
      new THREE.MeshStandardMaterial({
        color: def.robeColor,
        map: NPCEntity.sharedFabricPair.map,
        bumpMap: NPCEntity.sharedFabricPair.bumpMap,
        bumpScale: 0.03,
        roughness: 0.86,
        metalness: 0.02
      })
    );
    robe.position.y = 0.78;
    robe.castShadow = true;

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 12),
      NPCEntity.sharedHeadMat
    );
    head.position.y = 1.92;

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.24, 8),
      NPCEntity.sharedCrownMat
    );
    crown.position.y = 2.32;

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.82, 24),
      new THREE.MeshBasicMaterial({
        color: def.haloColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    halo.position.set(0, 1.65, -0.32);

    this.markerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.42, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    this.markerRing.rotation.x = -Math.PI / 2;
    this.markerRing.position.y = 0.028;

    // Cột sáng nhiệm vụ thiên trụ & Mũi tên 3D hoàng kim
    this.questBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.75, 24, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.questBeam.position.y = 12.0;

    this.questArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.85, 8),
      new THREE.MeshStandardMaterial({
        color: 0xf7e6a3,
        map: AssetTextureLibrary.createVangCo().map,
        bumpMap: AssetTextureLibrary.createVangCo().bumpMap,
        bumpScale: 0.025,
        emissive: 0xb8650a,
        emissiveIntensity: 0.55,
        metalness: 0.76,
        roughness: 0.38
      })
    );
    this.questArrow.rotation.z = Math.PI; // chúc mũi nhọn xuống
    this.questArrow.position.y = 3.8;

    const questGroundRing = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.1, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    questGroundRing.rotation.x = -Math.PI / 2;
    questGroundRing.position.y = 0.042;

    this.questBeaconGroup.add(this.questBeam, this.questArrow, questGroundRing);
    this.questBeaconGroup.visible = false;

    this.mesh.add(robe, head, crown, halo, this.markerRing, this.questBeaconGroup);
    this.mesh.scale.setScalar(0.75);
    scene.add(this.mesh);

    // GLB hook for custom NPC models
    AssetManager.loadGLB(`/models/${def.id}.glb`).then((glb) => {
      if (glb && glb.children.length > 0 && !(glb instanceof THREE.Mesh)) {
        this.mesh.clear();
        this.mesh.add(glb);
        this.mesh.add(this.markerRing);
        this.mesh.add(this.questBeaconGroup);
      }
    });
  }

  public update(
    elapsed: number,
    idx: number,
    playerPos?: THREE.Vector3,
    isQuestTarget: boolean = false,
    maxViewDistance = 40
  ): void {
    const dist = playerPos ? Math.hypot(this.def.x - playerPos.x, this.def.z - playerPos.z) : 0;
    if (playerPos && dist > maxViewDistance + 6) {
      if (this.mesh.visible) this.mesh.visible = false;
      return;
    }
    if (!this.mesh.visible) this.mesh.visible = true;

    if (isQuestTarget) {
      this.questBeaconGroup.visible = true;
      this.questBeam.rotation.y = elapsed * 1.2;
      this.questArrow.rotation.y = elapsed * 2.8;
      this.questArrow.position.y = 3.6 + Math.sin(elapsed * 4.2) * 0.18;
      if (this.markerRing) this.markerRing.visible = true;
    } else {
      this.questBeaconGroup.visible = false;
      if (this.markerRing) {
        this.markerRing.visible = dist <= maxViewDistance;
      }
    }

    // NPC đứng bình thường vững chãi trên mặt nền đất, không lơ lửng bồng bềnh
    this.mesh.position.y = this.baseY;
    if (this.markerRing.visible) {
      this.markerRing.scale.setScalar(1.0 + Math.sin(elapsed * 3.5 + idx) * 0.12);
    }
  }
}
