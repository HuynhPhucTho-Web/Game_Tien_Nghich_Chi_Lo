import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { NPCDef } from '../data/npcData.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { AssetManager } from '../resources/AssetManager.js';
import { safeLoadGltfCached } from '../resources/SharedGltfCache.js';
import { AssetTextureLibrary } from '../gfx/AssetTextureLibrary.js';
import { eventBus } from '../core/EventBus.js';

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
  private mixer: THREE.AnimationMixer | null = null;
  private idleAction: THREE.AnimationAction | null = null;
  private talkingAction: THREE.AnimationAction | null = null;
  private walkAction: THREE.AnimationAction | null = null;
  private activeAnimState: 'idle' | 'walk' | 'talk' = 'idle';
  private isTalking = false;
  private disposed = false;
  private dialogStateHandler: ((payload: { npcId: string; open: boolean }) => void) | null = null;

  // Trạng thái đi dạo quanh vị trí gốc (chỉ dừng lại khi đang nói chuyện)
  private readonly homeX: number;
  private readonly homeZ: number;
  private readonly homeY: number;
  private patrolTarget: { x: number; z: number } | null = null;
  private patrolWaitTimer = 2.0 + Math.random() * 2.5;
  private readonly patrolSpeed = 1.15;

  constructor(def: NPCDef, scene: THREE.Scene, cachedWalkableMeshes?: THREE.Object3D[]) {
    this.def = def;
    let npcY = def.y;
    if (!def.exactY) {
      const surfaceY = TerrainService.getWalkableSurfaceHeight(def.x, def.z);
      npcY = surfaceY > -500 ? surfaceY : def.y;
      // Dùng danh sách bề mặt 3D đi được đã cache từ EntityManager để tránh traverse + updateMatrixWorld lặp lại
      let walkableMeshes = cachedWalkableMeshes;
      if (!walkableMeshes) {
        walkableMeshes = [];
        scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && obj.visible && (obj.userData.isWalkable === true || obj.userData.isStairRamp === true)) {
            walkableMeshes!.push(obj);
          }
        });
        if (walkableMeshes.length > 0) {
          scene.updateMatrixWorld(true);
        }
      }
      if (walkableMeshes.length > 0) {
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
    this.homeX = def.x;
    this.homeZ = def.z;
    this.homeY = npcY;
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
    this.mesh.scale.setScalar(0.62);
    scene.add(this.mesh);

    // Load custom rigged GLB model (e.g. NPC_tran_mac.glb with Idle, Talking & Walking animations)
    if (def.modelPath) {
      const talkingPromise = def.talkingAnimPath
        ? safeLoadGltfCached(def.talkingAnimPath)
        : Promise.resolve(null);
      const walkingPromise = def.walkingAnimPath
        ? safeLoadGltfCached(def.walkingAnimPath)
        : Promise.resolve(null);

      Promise.all([safeLoadGltfCached(def.modelPath), talkingPromise, walkingPromise]).then(([gltf, talkGltf, walkGltf]) => {
        if (!gltf || this.disposed) return;
        const model = cloneSkinned(gltf.scene);
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            const mat = (obj as THREE.Mesh).material;
            if (Array.isArray(mat)) {
              mat.forEach((m) => { m.side = THREE.DoubleSide; });
            } else if (mat) {
              mat.side = THREE.DoubleSide;
            }
          }
        });

        this.mesh.clear();
        this.mesh.scale.setScalar(def.modelScale ?? 0.83);
        this.markerRing.scale.setScalar(1.0);
        this.mesh.add(model, this.markerRing, this.questBeaconGroup);

        const hasAnyAnim =
          (gltf.animations && gltf.animations.length > 0) ||
          (talkGltf?.animations && talkGltf.animations.length > 0) ||
          (walkGltf?.animations && walkGltf.animations.length > 0);
        if (hasAnyAnim) {
          this.mixer = new THREE.AnimationMixer(model);
          if (gltf.animations && gltf.animations.length > 0) {
            this.idleAction = this.mixer.clipAction(gltf.animations[0]);
            this.idleAction.loop = THREE.LoopRepeat;
            this.idleAction.play();
            this.activeAnimState = 'idle';
          }
          if (talkGltf?.animations && talkGltf.animations.length > 0) {
            const talkClip = talkGltf.animations[0].clone();
            talkClip.name = 'Talking';
            this.talkingAction = this.mixer.clipAction(talkClip);
            this.talkingAction.loop = THREE.LoopRepeat;
          }
          if (walkGltf?.animations && walkGltf.animations.length > 0) {
            const walkClip = walkGltf.animations[0].clone();
            walkClip.name = 'Walking';
            this.walkAction = this.mixer.clipAction(walkClip);
            this.walkAction.loop = THREE.LoopRepeat;
            this.walkAction.timeScale = 0.92;
          }
          if (this.isTalking && this.talkingAction) {
            this.transitionAnim('talk', 0.25);
          }
        }
      });

      this.dialogStateHandler = (payload: { npcId: string; open: boolean }) => {
        if (payload?.npcId !== this.def.id) return;
        this.setTalking(Boolean(payload.open));
      };
      eventBus.on('npc:dialog_state', this.dialogStateHandler);
    } else {
      // GLB hook for custom NPC models
      AssetManager.loadGLB(`/models/${def.id}.glb`).then((glb) => {
        if (this.disposed) return;
        if (glb && glb.children.length > 0 && !(glb instanceof THREE.Mesh)) {
          this.mesh.clear();
          this.mesh.add(glb);
          this.mesh.add(this.markerRing);
          this.mesh.add(this.questBeaconGroup);
        }
      });
    }
  }

  private getActionForState(state: 'idle' | 'walk' | 'talk'): THREE.AnimationAction | null {
    if (state === 'talk') return this.talkingAction || this.idleAction;
    if (state === 'walk') return this.walkAction || this.idleAction;
    return this.idleAction;
  }

  private transitionAnim(nextState: 'idle' | 'walk' | 'talk', fade = 0.25): void {
    if (!this.mixer) return;
    if (this.activeAnimState === nextState) return;
    const nextAction = this.getActionForState(nextState);
    if (!nextAction) return;
    const prevAction = this.getActionForState(this.activeAnimState);
    if (prevAction && prevAction !== nextAction) {
      prevAction.fadeOut(fade);
    }
    this.activeAnimState = nextState;
    nextAction
      .reset()
      .setEffectiveWeight(1.0)
      .fadeIn(fade)
      .play();
  }

  public setTalking(talking: boolean): void {
    this.isTalking = talking;
    if (talking) {
      this.patrolTarget = null;
      this.transitionAnim('talk', 0.25);
    } else {
      this.patrolWaitTimer = 2.0 + Math.random() * 2.0;
      this.transitionAnim('idle', 0.25);
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.dialogStateHandler) {
      eventBus.off('npc:dialog_state', this.dialogStateHandler);
      this.dialogStateHandler = null;
    }
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.mixer.getRoot());
      this.mixer = null;
    }
    this.idleAction = null;
    this.talkingAction = null;
    this.walkAction = null;
  }

  private rotateToward(targetYaw: number, dt: number, speed = 6.0): void {
    let diff = ((targetYaw - this.mesh.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    this.mesh.rotation.y += diff * (1 - Math.exp(-speed * dt));
  }

  public update(
    elapsed: number,
    idx: number,
    playerPos?: THREE.Vector3,
    isQuestTarget: boolean = false,
    maxViewDistance = 40,
    dt = 1 / 60
  ): void {
    const dist = playerPos ? Math.hypot(this.mesh.position.x - playerPos.x, this.mesh.position.z - playerPos.z) : 0;
    if (playerPos && dist > maxViewDistance + 6) {
      if (this.mesh.visible) this.mesh.visible = false;
      return;
    }
    if (!this.mesh.visible) this.mesh.visible = true;

    // Hành vi di chuyển quanh vị trí đứng gốc — CHỈ dừng lại & quay mặt về người chơi khi đang nói chuyện
    const patrolRadius = this.def.patrolRadius ?? 0;
    const patrolBounds = this.def.patrolBounds;
    if (this.isTalking) {
      if (playerPos) {
        const yawToPlayer = Math.atan2(playerPos.x - this.mesh.position.x, playerPos.z - this.mesh.position.z);
        this.rotateToward(yawToPlayer, dt, 7.5);
      }
      if (this.activeAnimState !== 'talk') {
        this.transitionAnim('talk', 0.25);
      }
    } else if (patrolRadius > 0 || patrolBounds) {
      if (this.patrolTarget) {
        const dx = this.patrolTarget.x - this.mesh.position.x;
        const dz = this.patrolTarget.z - this.mesh.position.z;
        const rem = Math.hypot(dx, dz);
        if (rem <= 0.14) {
          this.patrolTarget = null;
          this.patrolWaitTimer = 2.5 + Math.random() * 3.0;
          this.transitionAnim('idle', 0.25);
        } else {
          const step = Math.min(rem, this.patrolSpeed * dt);
          const nx = this.mesh.position.x + (dx / rem) * step;
          const nz = this.mesh.position.z + (dz / rem) * step;
          if (patrolBounds) {
            if (nx >= patrolBounds.minX && nx <= patrolBounds.maxX && nz >= patrolBounds.minZ && nz <= patrolBounds.maxZ) {
              this.mesh.position.x = nx;
              this.mesh.position.z = nz;
              this.baseY = this.homeY;
              const targetYaw = Math.atan2(dx, dz);
              this.rotateToward(targetYaw, dt, 6.5);
              this.transitionAnim('walk', 0.22);
            } else {
              this.patrolTarget = null;
              this.patrolWaitTimer = 1.8 + Math.random() * 1.5;
              this.transitionAnim('idle', 0.25);
            }
          } else {
            const ny = TerrainService.getWalkableSurfaceHeight(nx, nz);
            if (ny > -500 && Math.abs(ny - this.homeY) <= 0.65) {
              this.mesh.position.x = nx;
              this.mesh.position.z = nz;
              this.baseY = Math.max(this.homeY - 0.1, ny);
              const targetYaw = Math.atan2(dx, dz);
              this.rotateToward(targetYaw, dt, 6.5);
              this.transitionAnim('walk', 0.22);
            } else {
              // Gặp mép nền/bậc dốc -> dừng và chọn điểm mới
              this.patrolTarget = null;
              this.patrolWaitTimer = 1.8 + Math.random() * 1.5;
              this.transitionAnim('idle', 0.25);
            }
          }
        }
      } else {
        this.patrolWaitTimer -= dt;
        if (this.patrolWaitTimer <= 0) {
          // Chọn điểm ngẫu nhiên trong vùng giới hạn (sân thành/đại điện) hoặc bán kính quanh vị trí gốc
          for (let attempt = 0; attempt < 10; attempt++) {
            let tx: number;
            let tz: number;
            if (patrolBounds) {
              tx = patrolBounds.minX + Math.random() * (patrolBounds.maxX - patrolBounds.minX);
              tz = patrolBounds.minZ + Math.random() * (patrolBounds.maxZ - patrolBounds.minZ);
              if (Math.hypot(tx - this.mesh.position.x, tz - this.mesh.position.z) >= 1.2) {
                this.patrolTarget = { x: tx, z: tz };
                break;
              }
            } else {
              const ang = Math.random() * Math.PI * 2;
              const r = 0.85 + Math.random() * Math.max(0.2, patrolRadius - 0.85);
              tx = this.homeX + Math.cos(ang) * r;
              tz = this.homeZ + Math.sin(ang) * r;
              const ty = TerrainService.getWalkableSurfaceHeight(tx, tz);
              if (ty > -500 && Math.abs(ty - this.homeY) <= 0.55 && Math.hypot(tx - this.mesh.position.x, tz - this.mesh.position.z) >= 0.75) {
                this.patrolTarget = { x: tx, z: tz };
                break;
              }
            }
          }
          if (!this.patrolTarget) {
            this.patrolWaitTimer = 2.0;
          }
        }
      }
    }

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
    if (this.mixer) {
      this.mixer.update(dt);
    }
    if (this.markerRing.visible) {
      const baseRingScale = 1.0;
      this.markerRing.scale.setScalar(baseRingScale * (1.0 + Math.sin(elapsed * 3.5 + idx) * 0.12));
    }
  }
}
