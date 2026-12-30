import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGltfCached, safeLoadGltfCached } from '../resources/SharedGltfCache.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { eventBus } from '../core/EventBus.js';

export interface CompanionBotConfig {
  id: string;
  name: string;
  gender: 'male' | 'female';
  skinTexture: string;
  isFlying: boolean;
  homeX: number;
  homeY: number;
  homeZ: number;
  waypoints: Array<{ x: number; z: number; y?: number }>;
  orbitRx?: number;
  orbitRz?: number;
  orbitAngle?: number;
  orbitSpeed?: number;
  teaSeat?: { x: number; y: number; z: number; facingYaw: number };
}

const BOT_CHATS = [
  'Chào mọi người',
  'Lát đi săn không?',
  'Ai đi Vườn Địa Đàng k',
  'Vừa mở được rương nè',
  'Mới bán đồ xong',
  'Đang farm linh thạch',
  'Chút nữa đột phá rồi',
  'Đợi bạn xíu nha',
  'Map này đẹp ghê',
  'Lag nhẹ tí',
  'Ai biết mua kiếm ở đâu k?',
  'Luyện cấp tiếp thôi',
  'Ngự kiếm đã quá',
  'Hết mana rồi',
  'Nghỉ xíu đã',
  'Đi dạo chút',
  'Tìm rương mệt ghê',
  'Hôm nay may mắn thật',
  'Ok đi thôi',
  'Chào bạn nha',
  'Vào chơi tiếp nào',
  'Cần thêm linh thạch',
  'Quái ở đây mạnh phết',
  'Cẩn thận cầu lửa nhé',
  'Đứng chờ hồi máu xíu',
];

const FLYING_SWORD_MODELS = [
  '/models/weapons/sword_thanh_phong.glb',
  '/models/weapons/sword_huyen_thiet.glb',
  '/models/weapons/sword_bach_ngoc.glb',
  '/models/weapons/sword_hoang_kim.glb',
];

const SKIN_PATHS: Record<string, string> = {
  texture1: '/models/figure/nam_pham_nhan/texture_skin/textures/texture1.webp',
  texture2: '/models/figure/nam_pham_nhan/texture_skin/textures/texture2.webp',
  robe_01_crimson_red: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_01_crimson_red.webp',
  robe_02_forest_green: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_02_forest_green.webp',
  robe_03_golden_ochre: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_03_golden_ochre.webp',
  robe_04_deep_navy: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_04_deep_navy.webp',
  robe_05_charcoal_black: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_05_charcoal_black.webp',
  robe_06_original_blue: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_06_original_blue.webp',
};

/**
 * Mỗi bot đạo hữu là 1 thực thể độc lập hoàn toàn (cùng kiến trúc đơn giản & ổn định với NPCEntity):
 * - Có THREE.Group, THREE.AnimationMixer riêng biệt
 * - Chỉ dùng 4 hoạt ảnh chuẩn khớp xương: Idle1, Walk, Run, Riding
 * - Máy trạng thái tuần tự độc lập, không qua lớp mạng 8Hz / moveDist / InstancedMesh
 */
export class CompanionBotEntity {
  public readonly id: string;
  public readonly name: string;
  public readonly gender: 'male' | 'female';
  public readonly isFlying: boolean;
  public readonly mesh = new THREE.Group();

  public chatBubbleText = '';
  public chatBubbleUntil = 0;

  private mixer: THREE.AnimationMixer | null = null;
  private idleAction: THREE.AnimationAction | null = null;
  private walkAction: THREE.AnimationAction | null = null;
  private runAction: THREE.AnimationAction | null = null;
  private rideAction: THREE.AnimationAction | null = null;
  private sitAction: THREE.AnimationAction | null = null;
  private activeState: 'idle' | 'walk' | 'run' | 'fly' | 'sit' = 'idle';
  private readonly teaSeat: { x: number; y: number; z: number; facingYaw: number } | null;
  private swordMesh: THREE.Object3D | null = null;
  private disposed = false;

  // Vị trí & AI độc lập của riêng bot này
  private readonly homeY: number;
  private readonly waypoints: Array<{ x: number; z: number; y?: number }>;
  private targetPos: { x: number; z: number; y?: number } | null = null;
  private waypointIdx = 0;
  private waitTimer: number;
  private nextChatAt: number;

  // Quỹ đạo nếu là bot bay
  private readonly centerX: number;
  private readonly centerZ: number;
  private readonly orbitRx: number;
  private readonly orbitRz: number;
  private orbitAngle: number;
  private readonly orbitSpeed: number;

  private static sharedSwordGeo: THREE.BoxGeometry | null = null;
  private static sharedSwordMat: THREE.MeshStandardMaterial | null = null;
  private static sharedTexCache = new Map<string, Promise<THREE.Texture | null>>();

  constructor(cfg: CompanionBotConfig, private scene: THREE.Scene) {
    this.id = cfg.id;
    this.name = cfg.name;
    this.gender = cfg.gender;
    this.isFlying = cfg.isFlying;
    this.homeY = cfg.homeY;
    this.waypoints = cfg.waypoints;
    this.centerX = cfg.homeX;
    this.centerZ = cfg.homeZ;
    this.orbitRx = cfg.orbitRx ?? 18;
    this.orbitRz = cfg.orbitRz ?? 16;
    this.orbitAngle = cfg.orbitAngle ?? 0;
    this.orbitSpeed = cfg.orbitSpeed ?? 0.12;
    this.waitTimer = 1.5 + Math.random() * 3.0;
    this.nextChatAt = performance.now() + 8000 + Math.random() * 18000;
    this.teaSeat = cfg.teaSeat ?? null;

    if (this.teaSeat) {
      this.mesh.position.set(this.teaSeat.x, this.teaSeat.y, this.teaSeat.z);
      this.mesh.rotation.y = this.teaSeat.facingYaw;
      this.activeState = 'sit';
      this.waitTimer = 18 + Math.random() * 12;
    } else if (this.isFlying) {
      this.mesh.position.set(cfg.homeX, cfg.homeY, cfg.homeZ);
      this.activeState = 'fly';
      this.pickNextTarget();
    } else {
      this.mesh.position.set(cfg.homeX, cfg.homeY, cfg.homeZ);
      this.activeState = 'idle';
      this.pickNextTarget();
    }

    this.scene.add(this.mesh);
    void this.loadModelAndAnimations(cfg.skinTexture);
  }

  private static loadSkinTexture(skinKey: string): Promise<THREE.Texture | null> {
    const url = SKIN_PATHS[skinKey] || SKIN_PATHS.texture1;
    let p = CompanionBotEntity.sharedTexCache.get(url);
    if (!p) {
      const loader = new THREE.TextureLoader();
      p = loader
        .loadAsync(url)
        .then((tex) => {
          tex.flipY = false;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          return tex;
        })
        .catch(() => null);
      CompanionBotEntity.sharedTexCache.set(url, p);
    }
    return p;
  }

  private async loadModelAndAnimations(skinKey: string): Promise<void> {
    const basePath =
      this.gender === 'female'
        ? '/models/figure/nu_kiem_khach/'
        : '/models/figure/nam_pham_nhan/';
    const actionPath = `${basePath}skeletal_structure_action/`;

    try {
      const swordModelPath = this.isFlying
        ? FLYING_SWORD_MODELS[Math.floor(Math.random() * FLYING_SWORD_MODELS.length)]
        : null;

      const [tPoseGltf, idleGltf, walkGltf, runGltf, rideGltf, sitGltf, skinTex, swordGltf] = await Promise.all([
        loadGltfCached(`${basePath}t_pose/T-pose1.glb`),
        safeLoadGltfCached(`${actionPath}Idel.glb`),
        safeLoadGltfCached(`${actionPath}Walking.glb`),
        safeLoadGltfCached(`${actionPath}Fast_Run.glb`),
        safeLoadGltfCached(`${actionPath}Idel_riding_leap.glb`),
        this.teaSeat ? safeLoadGltfCached(`${actionPath}Stand_To_Sit.glb`) : Promise.resolve(null),
        this.gender === 'male' ? CompanionBotEntity.loadSkinTexture(skinKey) : Promise.resolve(null),
        swordModelPath ? safeLoadGltfCached(swordModelPath) : Promise.resolve(null),
      ]);

      if (this.disposed) return;

      const model = cloneSkinned(tPoseGltf.scene);
      model.scale.set(1.46, 1.46, 1.46);
      model.position.set(0, 0.03, 0);

      const matSide = this.gender === 'female' ? THREE.DoubleSide : THREE.FrontSide;
      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          mesh.frustumCulled = false;
          const m = mesh.material;
          if (m) {
            const applyMat = (mat: THREE.Material) => {
              const cloned = mat.clone();
              cloned.side = matSide;
              if (skinTex) {
                (cloned as THREE.MeshStandardMaterial).map = skinTex;
              }
              cloned.needsUpdate = true;
              return cloned;
            };
            mesh.material = Array.isArray(m) ? m.map(applyMat) : applyMat(m);
          }
        }
      });

      this.mesh.add(model);

      if (this.isFlying) {
        if (swordGltf?.scene) {
          // Gắn ngẫu nhiên 1 trong 4 mẫu phi kiếm 3D thật (chuẩn hóa tỷ lệ & hướng giống PlayerEntity)
          const rideRaw = swordGltf.scene.clone(true);
          rideRaw.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.castShadow = false;
              m.receiveShadow = false;
            }
          });
          const rBox = new THREE.Box3().setFromObject(rideRaw);
          const rSize = rBox.getSize(new THREE.Vector3());
          const rCenter = rBox.getCenter(new THREE.Vector3());
          const maxDim = Math.max(0.001, rSize.y, rSize.x, rSize.z);
          const rideLength = 1.52;
          const rideScale = rideLength / maxDim;

          const ridePivot = new THREE.Group();
          rideRaw.position.set(-rCenter.x, -rCenter.y, -rCenter.z);
          ridePivot.add(rideRaw);
          ridePivot.scale.setScalar(rideScale);
          // Mặt phẳng rộng nằm ngang, mũi kiếm hướng ra +X rồi xoay -90° Y để hướng thẳng +Z theo nhân vật
          ridePivot.rotation.set(0, 0, -Math.PI * 0.5);

          const swordWrap = new THREE.Group();
          swordWrap.rotation.y = -Math.PI * 0.5;
          swordWrap.position.set(0, -0.02, 0);
          swordWrap.add(ridePivot);

          this.swordMesh = swordWrap;
          this.mesh.add(swordWrap);
        } else {
          if (!CompanionBotEntity.sharedSwordGeo) {
            CompanionBotEntity.sharedSwordGeo = new THREE.BoxGeometry(0.32, 0.05, 2.3);
          }
          if (!CompanionBotEntity.sharedSwordMat) {
            CompanionBotEntity.sharedSwordMat = new THREE.MeshStandardMaterial({
              color: 0x7dd3fc,
              emissive: 0x0c5980,
              emissiveIntensity: 0.55,
              metalness: 0.8,
              roughness: 0.3,
            });
          }
          this.swordMesh = new THREE.Mesh(
            CompanionBotEntity.sharedSwordGeo,
            CompanionBotEntity.sharedSwordMat
          );
          this.swordMesh.position.set(0, -0.05, 0);
          this.mesh.add(this.swordMesh);
        }
      }

      const pickClip = (gltf: { animations?: THREE.AnimationClip[] } | null) =>
        gltf?.animations && gltf.animations.length > 0
          ? gltf.animations[gltf.animations.length - 1]
          : null;

      this.mixer = new THREE.AnimationMixer(model);

      const idleClip = pickClip(idleGltf);
      if (idleClip) {
        this.idleAction = this.mixer.clipAction(idleClip.clone());
        this.idleAction.loop = THREE.LoopRepeat;
      }
      const walkClip = pickClip(walkGltf);
      if (walkClip) {
        this.walkAction = this.mixer.clipAction(walkClip.clone());
        this.walkAction.loop = THREE.LoopRepeat;
        this.walkAction.timeScale = 0.92;
      }
      const runClip = pickClip(runGltf);
      if (runClip) {
        this.runAction = this.mixer.clipAction(runClip.clone());
        this.runAction.loop = THREE.LoopRepeat;
        this.runAction.timeScale = 1.0;
      }
      const rideClip = pickClip(rideGltf);
      if (rideClip) {
        this.rideAction = this.mixer.clipAction(rideClip.clone());
        this.rideAction.loop = THREE.LoopRepeat;
        this.rideAction.timeScale = 0.95;
      }
      const sitClip = pickClip(sitGltf);
      if (sitClip) {
        this.sitAction = this.mixer.clipAction(sitClip.clone());
        this.sitAction.loop = THREE.LoopOnce;
        this.sitAction.clampWhenFinished = true;
        this.sitAction.timeScale = 1.0;
      }

      // Khởi động đúng 1 action duy nhất khớp trạng thái ban đầu (giống NPCEntity)
      const startAct = this.getAction(this.activeState);
      if (startAct) {
        startAct.enabled = true;
        startAct.setEffectiveWeight(1);
        startAct.play();
        if (this.activeState === 'sit' && this.sitAction) {
          // Tua sẵn tới tư thế đã ngồi ổn định trên ghế bàn trà
          startAct.time = Math.max(0, startAct.getClip().duration - 0.05);
        }
      }
    } catch (err) {
      console.warn(`[CompanionBotEntity] Không tải được model cho ${this.name}:`, err);
    }
  }

  private getAction(state: 'idle' | 'walk' | 'run' | 'fly' | 'sit'): THREE.AnimationAction | null {
    if (state === 'sit') return this.sitAction || this.idleAction;
    if (state === 'fly') return this.rideAction || this.idleAction;
    if (state === 'run') return this.runAction || this.walkAction || this.idleAction;
    if (state === 'walk') return this.walkAction || this.idleAction;
    return this.idleAction;
  }

  private transitionAnim(nextState: 'idle' | 'walk' | 'run' | 'fly' | 'sit', fade = 0.25): void {
    if (!this.mixer || this.activeState === nextState) return;
    const nextAction = this.getAction(nextState);
    if (!nextAction) return;
    const prevAction = this.getAction(this.activeState);
    if (prevAction && prevAction !== nextAction) {
      prevAction.fadeOut(fade);
    }
    this.activeState = nextState;
    nextAction.reset().setEffectiveWeight(1.0).fadeIn(fade).play();
  }

  private rotateToward(targetYaw: number, dt: number, speed = 5.5): void {
    const diff = Math.atan2(
      Math.sin(targetYaw - this.mesh.rotation.y),
      Math.cos(targetYaw - this.mesh.rotation.y)
    );
    this.mesh.rotation.y += diff * (1 - Math.exp(-speed * dt));
  }

  private pickNextTarget(): void {
    if (this.waypoints.length === 0) return;

    if (this.isFlying) {
      // Bot bay chọn ngẫu nhiên 1 đảo / địa danh khác nhau để bay qua lại khắp bản đồ
      const curX = this.mesh.position.x;
      const curZ = this.mesh.position.z;
      const candidates = this.waypoints.filter((w) => Math.hypot(w.x - curX, w.z - curZ) > 14.0);
      const pool = candidates.length > 0 ? candidates : this.waypoints;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      this.targetPos = {
        x: picked.x + (Math.random() - 0.5) * 10,
        z: picked.z + (Math.random() - 0.5) * 10,
        y: (picked.y ?? this.homeY) + 7.5 + Math.random() * 5.0,
      };
      this.transitionAnim('fly', 0.25);
      this.activeState = 'fly';
      return;
    }

    // Bot mặt đất đi tuần tự theo tuyến đường nối liền (Quảng trường <-> Cầu <-> Sơn Môn / Đại Điện / các đảo)
    this.waypointIdx = (this.waypointIdx + 1) % this.waypoints.length;
    this.targetPos = this.waypoints[this.waypointIdx];
    const nextState: 'walk' | 'run' = Math.random() < 0.45 ? 'run' : 'walk';
    this.transitionAnim(nextState, 0.22);
    this.activeState = nextState;
  }

  public update(dt: number, elapsed: number): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const nowMs = performance.now();

    if (nowMs >= this.nextChatAt) {
      const msg = BOT_CHATS[Math.floor(Math.random() * BOT_CHATS.length)];
      this.chatBubbleText = msg;
      this.chatBubbleUntil = nowMs + 5000;
      this.nextChatAt = nowMs + 20000 + Math.random() * 20000;
      // Chỉ hiển thị tạm thời trên khung chat (không lưu database/Firebase)
      eventBus.emit('chat:received', {
        sender: this.name,
        text: msg,
        isSystem: false,
      });
    }

    if (this.teaSeat && this.activeState === 'sit') {
      // Ngồi uống trà thư thả ngay tại ghế Trà Đình
      this.mesh.position.set(this.teaSeat.x, this.teaSeat.y, this.teaSeat.z);
      this.mesh.rotation.y = this.teaSeat.facingYaw;
      if (this.mixer) this.mixer.update(safeDt);
      return;
    }

    if (this.isFlying) {
      if (!this.targetPos) {
        this.pickNextTarget();
      }
      if (this.targetPos) {
        const dx = this.targetPos.x - this.mesh.position.x;
        const dz = this.targetPos.z - this.mesh.position.z;
        const baseTargetY = this.targetPos.y ?? this.homeY;
        const ty = baseTargetY + Math.sin(elapsed * 0.8 + this.orbitRx) * 0.65;
        const dy = ty - this.mesh.position.y;
        const distXZ = Math.hypot(dx, dz);
        if (distXZ <= 2.0) {
          this.pickNextTarget();
        } else {
          const flySpd = 7.2;
          const step = Math.min(distXZ, flySpd * safeDt);
          const nx = this.mesh.position.x + (dx / distXZ) * step;
          const nz = this.mesh.position.z + (dz / distXZ) * step;
          const ny = this.mesh.position.y + dy * Math.min(1, safeDt * 1.4);
          this.mesh.position.set(nx, ny, nz);
          this.rotateToward(Math.atan2(dx, dz), safeDt, 3.2);
          this.transitionAnim('fly', 0.25);
        }
      }
    } else if (this.targetPos) {
      const dx = this.targetPos.x - this.mesh.position.x;
      const dz = this.targetPos.z - this.mesh.position.z;
      const rem = Math.hypot(dx, dz);
      if (rem <= 0.35) {
        this.targetPos = null;
        this.waitTimer = 2.0 + Math.random() * 3.5;
        this.transitionAnim('idle', 0.25);
      } else {
        const moveSpd = this.activeState === 'run' ? 3.6 : 1.35;
        const step = Math.min(rem, moveSpd * safeDt);
        const nx = this.mesh.position.x + (dx / rem) * step;
        const nz = this.mesh.position.z + (dz / rem) * step;
        const gy = TerrainService.getWalkableSurfaceHeight(nx, nz);
        const curY = this.mesh.position.y;
        // Cho phép leo cầu / bậc thang mượt mà nhưng vẫn chặn nhảy lên mái nhà hay rơi xuống vực
        const ny = gy > -50 && Math.abs(gy - curY) < 2.2 ? curY + (gy - curY) * Math.min(1, safeDt * 8) : curY;
        this.mesh.position.set(nx, ny, nz);
        this.rotateToward(Math.atan2(dx, dz), safeDt, 5.5);
      }
    } else {
      this.waitTimer -= safeDt;
      if (this.waitTimer <= 0) {
        this.pickNextTarget();
      }
    }

    if (this.mixer) {
      this.mixer.update(safeDt);
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.mixer.getRoot());
      this.mixer = null;
    }
    this.scene.remove(this.mesh);
    this.idleAction = null;
    this.walkAction = null;
    this.runAction = null;
    this.rideAction = null;
  }
}
