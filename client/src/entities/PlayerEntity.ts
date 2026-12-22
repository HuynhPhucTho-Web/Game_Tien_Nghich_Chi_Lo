import * as THREE from 'three';
import { loadGltfCached, safeLoadGltfCached } from '../resources/SharedGltfCache.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { TeaSeatDef } from '../data/archipelagoData.js';
import { CircleObstacle } from './EntityManager.js';
import {
  DAN_DINH_GRASS_Y,
  EAST_PAGODA_GRASS_Y,
  NORTH_PALACE_GRASS_Y,
  getDanDinhMountainWalkableHeight,
  sampleDanDinhMountainMeshHeight,
  sampleEastPagodaMountainHeight,
  sampleNorthPalaceMountainHeight,
} from '../data/danDinhMountain.js';
import { AssetTextureLibrary } from '../gfx/AssetTextureLibrary.js';
import { eventBus } from '../core/EventBus.js';
import { PLAYER_SKIN_TEXTURES, SkinTextureOption } from '../data/characterCatalog.js';

export { PLAYER_SKIN_TEXTURES, type SkinTextureOption };

export class PlayerEntity {
  public root = new THREE.Group();
  public body = new THREE.Group();
  public characterModel: THREE.Object3D | null = null;
  public mixer: THREE.AnimationMixer | null = null;
  public actions: Record<string, THREE.AnimationAction> = {};
  public currentActionName: string = '';
  public isModelLoaded = false;
  public selectedSkinTexture: string = 'texture1';
  private appliedSkinTexture: THREE.Texture | null = null;
  private headBone: THREE.Bone | null = null;
  private headBoneBaseScale = new THREE.Vector3(1, 1, 1);
  private loadModelPromise: Promise<void> | null = null;
  private prevStepPhase = -1;
  private lastStepAction = '';

  // Thanh phi kiếm ngự hành xuất hiện dưới chân khi cưỡi kiếm bay
  public flyingSwordMesh = new THREE.Group();

  // Vòng sáng linh trận bát quái khi tọa đàm / ngồi thiền [Phím X]
  public meditationRing: THREE.Mesh | null = null;
  private meditationRingMat: THREE.MeshBasicMaterial | null = null;
  private groundShadowMesh: THREE.Mesh | null = null;
  private groundShadowMat: THREE.MeshBasicMaterial | null = null;

  // Giữ lại node trail tối thiểu tương thích GameEngine
  public trailNodes: THREE.Vector3[] = [];
  public phapBaoActive = false;
  public shieldUntil = 0;
  public lastSlashTime = -10;

  // Trạng thái cất cánh nhảy lên Jumping trước khi chuyển sang Riding
  public takeOffTimer = 0;
  public landTimer = 0;
  private wasJumping = false;
  private isAirborneJump = false;
  private isPlayingJumpAnim = false;
  private lastJumpAtMs = 0;

  // Trạng thái hành động quyền cước & tọa đàm thưởng trà
  public isAttacking = false;
  public attackTimer = 0;
  public isKicking = false;
  public kickTimer = 0;
  public isSitting = false;
  public isTransitioningSit = false;
  public sitTransitionTimer = 0;
  public currentSeat: TeaSeatDef | null = null;

  // Tọa độ khởi tạo: Xuất phát tại Nghênh Tiên Sơn Môn (y = -3.5 + 0.28 = -3.22m, z = 62.0m)
  // yaw = Math.PI: Hướng nhìn về hướng Bắc thẳng vào Cổng Tam Quan và Cầu dẫn vào Tông môn
  public pos = new THREE.Vector3(0, -3.22, 74.0);
  public vel = new THREE.Vector3(0, 0, 0);
  public yaw = Math.PI;
  public bankRoll = 0;
  public isFlying = false;
  public isGrounded = true;
  public isFirstPerson = false;
  public moveTarget: { x: number; z: number; threshold?: number } | null = null;
  public moveQueue: Array<{ x: number; z: number; threshold?: number }> = [];

  private readonly PLAYER_RADIUS = 0.34;
  private readonly MAX_STEP_HEIGHT = 0.62;
  private readonly MAX_CLIMB_SLOPE = 1.45;
  private readonly JUMP_VEL_Y = 7.8;
  private obstacleProvider: (() => CircleObstacle[]) | null = null;
  private worldObstacleProvider: (() => THREE.Object3D[]) | null = null;
  public canFlyProvider: (() => boolean) | null = null;
  private obstacleRaycaster = new THREE.Raycaster();
  private groundRaycaster = new THREE.Raycaster();
  private groundRayOrigin = new THREE.Vector3();
  private readonly downDir = new THREE.Vector3(0, -1, 0);
  private rayOrigin = new THREE.Vector3();
  private rayDir = new THREE.Vector3();
  private hitNormal = new THREE.Vector3();
  private normalMat = new THREE.Matrix3();
  private tmpWalkables: THREE.Object3D[] = [];
  private tmpSolidObstacles: THREE.Object3D[] = [];
  private moveBlockedTimer = 0;
  private lastSteerSign = 1;

  public setObstacleProvider(provider: () => CircleObstacle[]): void {
    this.obstacleProvider = provider;
  }

  public setWorldObstacleProvider(provider: () => THREE.Object3D[]): void {
    this.worldObstacleProvider = provider;
  }

  constructor(private scene: THREE.Scene) {
    this.root.add(this.body);
    this.scene.add(this.root);
    this.buildGroundShadow();
    this.buildFlyingSword();
    this.buildMeditationAura();
    // Mô hình 3D và 9 Animations sẽ được nạp bất đồng bộ theo tiến trình tại Bước 4 (WorldEntering)
  }

  /**
   * Tạo bóng tiếp xúc mềm dưới chân nhân vật (hiển thị ổn định ở mọi mức đồ họa)
   */
  private buildGroundShadow(): void {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const half = size * 0.5;
      const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
      grad.addColorStop(0, 'rgba(6, 12, 20, 0.85)');
      grad.addColorStop(0.45, 'rgba(8, 15, 24, 0.48)');
      grad.addColorStop(0.8, 'rgba(10, 18, 28, 0.14)');
      grad.addColorStop(1, 'rgba(10, 18, 28, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;

    this.groundShadowMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.groundShadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), this.groundShadowMat);
    this.groundShadowMesh.rotation.x = -Math.PI / 2;
    this.groundShadowMesh.position.y = 0.025;
    this.groundShadowMesh.renderOrder = 1;
    this.groundShadowMesh.userData.isCameraCollider = false;
    this.groundShadowMesh.userData.isPlayerObstacle = false;
    this.root.add(this.groundShadowMesh);
  }

  /**
   * Tạo hiệu ứng hào quang linh trận xoay chuyển khi ngồi thiền [Phím X]
   */
  private buildMeditationAura(): void {
    this.meditationRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    this.meditationRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.48, 32),
      this.meditationRingMat
    );
    this.meditationRing.rotation.x = -Math.PI / 2;
    this.meditationRing.position.y = 0.05;
    this.meditationRing.visible = false;
    this.root.add(this.meditationRing);
  }

  /**
   * Tạo thanh phi kiếm ngự hành chuẩn PBR dưới hai bàn chân (chỉ hiện khi đang cưỡi kiếm bay)
   */
  private buildFlyingSword(): void {
    const steelPair = AssetTextureLibrary.createThepKiemPair();
    const goldPair = AssetTextureLibrary.createVangCo();
    const fabricPair = AssetTextureLibrary.createVaiTho();

    const swordMat = new THREE.MeshStandardMaterial({
      color: 0xbfe6f7,
      map: steelPair.map,
      bumpMap: steelPair.bumpMap,
      roughnessMap: steelPair.roughnessMap,
      bumpScale: 0.025,
      emissive: 0x0a5a85,
      emissiveIntensity: 0.35,
      metalness: 0.84,
      roughness: 0.34
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: goldPair.map,
      bumpMap: goldPair.bumpMap,
      roughnessMap: goldPair.roughnessMap,
      bumpScale: 0.025,
      metalness: 0.82,
      roughness: 0.38
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xdcf4ff,
      map: steelPair.map,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      metalness: 0.45,
      roughness: 0.25
    });

    // Lưỡi kiếm dài thanh mảnh dọc theo trục Z (từ chân sau đến chân trước)
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 2.1), swordMat);
    const coreGlow = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.045, 1.9), coreMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.14), goldMat);
    guard.position.z = -0.95;
    const hilt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.045, 0.38, 8),
      new THREE.MeshStandardMaterial({
        color: 0x6e2323,
        map: fabricPair.map,
        bumpMap: fabricPair.bumpMap,
        bumpScale: 0.025,
        roughness: 0.88,
        metalness: 0.02
      })
    );
    hilt.rotation.x = Math.PI / 2;
    hilt.position.z = -1.15;

    this.flyingSwordMesh.add(blade, coreGlow, guard, hilt);
    // Đặt thanh kiếm ngay dưới lòng 2 bàn chân (y = 0.02)
    this.flyingSwordMesh.position.set(0, 0.02, 0);
    this.flyingSwordMesh.visible = false;
    this.body.add(this.flyingSwordMesh);
  }

  private resolveSkinTexturePath(skinIdOrPath?: string): string {
    if (!skinIdOrPath) return PLAYER_SKIN_TEXTURES.texture1.path;
    if (PLAYER_SKIN_TEXTURES[skinIdOrPath]) {
      return PLAYER_SKIN_TEXTURES[skinIdOrPath].path;
    }
    if (skinIdOrPath.startsWith('/') || skinIdOrPath.startsWith('http')) {
      return skinIdOrPath;
    }
    return PLAYER_SKIN_TEXTURES.texture1.path;
  }

  /**
   * Đổi skin texture cho nhân vật (hỗ trợ gọi trước hoặc sau khi nạp model 3D)
   */
  public async setSkinTexture(skinIdOrPath: string): Promise<void> {
    this.selectedSkinTexture = skinIdOrPath || 'texture1';
    if (!this.characterModel) return;

    const texPath = this.resolveSkinTexturePath(this.selectedSkinTexture);
    try {
      const tex = await new THREE.TextureLoader().loadAsync(texPath);
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;

      if (this.appliedSkinTexture) {
        this.appliedSkinTexture.dispose();
      }
      this.appliedSkinTexture = tex;

      this.characterModel.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = (child as THREE.Mesh).material;
          const mats = Array.isArray(m) ? m : [m];
          mats.forEach((mat: any) => {
            if (mat) {
              mat.map = tex;
              mat.needsUpdate = true;
            }
          });
        }
      });
    } catch (err) {
      console.warn('[PlayerEntity] Không thể nạp skin texture:', texPath, err);
    }
  }

  /**
   * Trích xuất AnimationClip mới nhất trong file GLB (do export nối tiếp từ Blender/Mixamo)
   */
  private extractPrimaryClip(gltf: { animations?: THREE.AnimationClip[] } | null): THREE.AnimationClip | null {
    if (!gltf || !gltf.animations || gltf.animations.length === 0) return null;
    return gltf.animations[gltf.animations.length - 1];
  }

  /**
   * Tải mô hình T-Pose gốc (nhẹ) và toàn bộ khung xương hành động + kỹ năng rời
   */
  public async load3DCharacter(): Promise<void> {
    if (this.isModelLoaded) return;
    if (this.loadModelPromise) return this.loadModelPromise;

    this.loadModelPromise = this.doLoad3DCharacter();
    try {
      await this.loadModelPromise;
    } finally {
      this.loadModelPromise = null;
    }
  }

  private async doLoad3DCharacter(): Promise<void> {
    if (this.isModelLoaded) return;
    const basePath = '/models/figure/nam_pham_nhan/';
    const actionPath = basePath + 'skeletal_structure_action/';
    const skillPath = basePath + 'skill/';
    const safeLoad = (url: string) =>
      safeLoadGltfCached(url, (err) => {
        console.warn(`[PlayerEntity] Bỏ qua file animation lỗi/rỗng: ${url}`, err);
      });

    try {
      console.log('[PlayerEntity] Đang tải mô hình T-Pose, khung xương hành động & skill...');
      const [
        tPoseGltf,
        idleGltf,
        ninjaIdleGltf,
        walkGltf,
        runGltf,
        jumpGltf,
        jumpIdleGltf,
        jumpWalkGltf,
        jumpRunGltf,
        rideLeapGltf,
        rideIdleGltf,
        standToSitGltf,
        standToSitGroundGltf,
        sitOnGroundGltf,
        sitGroundToStandGltf,
        sitToStandGltf,
        situpToIdleGltf,
        skill1Gltf,
        skill2Gltf,
        skill3Gltf,
        skill4Gltf,
        skill5Gltf
      ] = await Promise.all([
        loadGltfCached(basePath + 't_pose/T-pose1.glb'),
        safeLoad(actionPath + 'Idel.glb'),
        safeLoad(actionPath + 'Ninja_Idle.glb'),
        safeLoad(actionPath + 'Walking.glb'),
        safeLoad(actionPath + 'Fast_Run.glb'),
        safeLoad(actionPath + 'Jump_Runing.glb'),
        safeLoad(actionPath + 'Jump_Idle.glb'),
        safeLoad(actionPath + 'Jump_Walk.glb'),
        safeLoad(actionPath + 'Jump_Run.glb'),
        safeLoad(actionPath + 'Sword-riding_leap.glb'),
        safeLoad(actionPath + 'Idel_riding_leap.glb'),
        safeLoad(actionPath + 'Stand_To_Sit.glb'),
        safeLoad(actionPath + 'Stand_To_Sit_Ground.glb'),
        safeLoad(actionPath + 'Sit_On_Ground.glb'),
        safeLoad(actionPath + 'Sit_Ground_To_Stand.glb'),
        safeLoad(actionPath + 'Sit_To_Stand.glb'),
        safeLoad(actionPath + 'Situp_To_Idle.glb'),
        safeLoad(skillPath + 'Skill_1.glb'),
        safeLoad(skillPath + 'Skill_2.glb'),
        safeLoad(skillPath + 'Skill_3.glb'),
        safeLoad(skillPath + 'Skill_4.glb'),
        safeLoad(skillPath + 'Skill_5.glb')
      ]);

      // Xóa triệt để mọi mô hình cũ hoặc dở dang trong body (chỉ giữ lại thanh flyingSwordMesh)
      const toRemove: THREE.Object3D[] = [];
      this.body.children.forEach(child => {
        if (child !== this.flyingSwordMesh) {
          toRemove.push(child);
        }
      });
      toRemove.forEach(child => {
        this.body.remove(child);
        child.traverse((obj: any) => {
          if (obj.geometry) obj.geometry.dispose();
        });
      });

      if (this.mixer) {
        this.mixer.stopAllAction();
        this.mixer.uncacheRoot(this.mixer.getRoot());
        this.mixer = null;
      }
      this.actions = {};

      // Clone mô hình T-Pose gốc bằng SkeletonUtils để bảo toàn xương & skin độc lập
      const characterScene = clone(tPoseGltf.scene);
      characterScene.scale.set(1.46, 1.46, 1.46);
      characterScene.rotation.y = 0;
      characterScene.position.set(0, 0.03, 0);

      this.headBone = null;
      characterScene.traverse((child) => {
        if ((child as THREE.Bone).isBone && !this.headBone && /head/i.test(child.name)) {
          this.headBone = child as THREE.Bone;
          this.headBoneBaseScale.copy(child.scale);
        }
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          const m = (child as THREE.Mesh).material;
          if (m) {
            if (Array.isArray(m)) {
              m.forEach(mat => { mat.side = THREE.FrontSide; });
            } else {
              m.side = THREE.FrontSide;
            }
          }
        }
      });

      // Chuẩn hóa quỹ đạo Hips của Sit_To_Stand để đứng dậy khớp mặt đất
      const sitToStandClipRaw = this.extractPrimaryClip(sitToStandGltf);
      const sitToStandClip = sitToStandClipRaw ? sitToStandClipRaw.clone() : null;
      if (sitToStandClip) {
        for (const track of sitToStandClip.tracks) {
          if (track.name.toLowerCase().includes('hips') && track.name.endsWith('.position')) {
            const values = track.values;
            const count = values.length / 3;
            const lastIdx = count - 1;
            const standEndX = values[lastIdx * 3 + 0];
            const standEndY = values[lastIdx * 3 + 1];
            for (let i = 0; i < count; i++) {
              values[i * 3 + 0] -= standEndX;
              values[i * 3 + 1] -= standEndY;
            }
          }
        }
      }

      this.mixer = new THREE.AnimationMixer(characterScene);

      const idleClip = this.extractPrimaryClip(idleGltf);
      const ninjaIdleClip = this.extractPrimaryClip(ninjaIdleGltf);
      const walkClip = this.extractPrimaryClip(walkGltf);
      const runClip = this.extractPrimaryClip(runGltf);
      const jumpClip = this.extractPrimaryClip(jumpGltf);
      const jumpIdleClip = this.extractPrimaryClip(jumpIdleGltf);
      const jumpWalkClip = this.extractPrimaryClip(jumpWalkGltf);
      const jumpRunClip = this.extractPrimaryClip(jumpRunGltf);
      const rideLeapClip = this.extractPrimaryClip(rideLeapGltf);
      const rideIdleClip = this.extractPrimaryClip(rideIdleGltf);
      const standToSitClip = this.extractPrimaryClip(standToSitGltf);
      const standToSitGroundClip = this.extractPrimaryClip(standToSitGroundGltf);
      const sitOnGroundClip = this.extractPrimaryClip(sitOnGroundGltf);
      const sitGroundToStandClip = this.extractPrimaryClip(sitGroundToStandGltf);
      const situpToIdleClip = this.extractPrimaryClip(situpToIdleGltf);
      const skill1Clip = this.extractPrimaryClip(skill1Gltf);
      const skill2Clip = this.extractPrimaryClip(skill2Gltf);
      const skill3Clip = this.extractPrimaryClip(skill3Gltf);
      const skill4Clip = this.extractPrimaryClip(skill4Gltf);
      const skill5Clip = this.extractPrimaryClip(skill5Gltf);

      const sources: { name: string; clip: THREE.AnimationClip | null; loopOnce?: boolean; clamp?: boolean; timeScale?: number }[] = [
        { name: 'Idle1', clip: idleClip },
        { name: 'NinjaIdle', clip: ninjaIdleClip },
        { name: 'Walk', clip: walkClip },
        { name: 'Run', clip: runClip },
        { name: 'Jump', clip: jumpClip, loopOnce: true, clamp: true },
        { name: 'JumpIdle', clip: jumpIdleClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'JumpWalk', clip: jumpWalkClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'JumpRun', clip: jumpRunClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'RidingLeap', clip: rideLeapClip, loopOnce: true, clamp: true, timeScale: 2.0 },
        { name: 'Riding', clip: rideIdleClip || rideLeapClip },
        { name: 'StandToSit', clip: standToSitClip, loopOnce: true, clamp: true, timeScale: 1.25 },
        { name: 'StandToSitGround', clip: standToSitGroundClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'SitOnGround', clip: sitOnGroundClip, timeScale: 1.0 },
        { name: 'SitGroundToStand', clip: sitGroundToStandClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'SitToStand', clip: sitToStandClip, loopOnce: true, clamp: true, timeScale: 1.35 },
        { name: 'SitupToIdle', clip: situpToIdleClip, loopOnce: true, clamp: true, timeScale: 1.2 },
        // Đánh thường [J] dùng Skill_1.glb; 3 skill trên thanh kỹ năng [1, 2, 3] lần lượt là Skill_2, Skill_3, Skill_5
        { name: 'Attack', clip: skill1Clip, loopOnce: true, clamp: true, timeScale: 1.45 },
        { name: 'Skill1', clip: skill2Clip, loopOnce: true, clamp: true, timeScale: 1.35 },
        { name: 'Skill2', clip: skill3Clip, loopOnce: true, clamp: true, timeScale: 1.35 },
        { name: 'Skill3', clip: skill5Clip || skill4Clip, loopOnce: true, clamp: true, timeScale: 1.4 },
        { name: 'Skill4', clip: skill4Clip, loopOnce: true, clamp: true, timeScale: 1.35 },
        { name: 'Skill5', clip: skill5Clip, loopOnce: true, clamp: true, timeScale: 1.4 },
        { name: 'SkillKick', clip: skill2Clip || skill1Clip, loopOnce: true, clamp: true, timeScale: 1.35 }
      ];

      sources.forEach(({ name, clip, loopOnce, clamp, timeScale }) => {
        if (clip) {
          const clonedClip = clip.clone();
          clonedClip.name = name;
          const action = this.mixer!.clipAction(clonedClip);
          if (loopOnce) {
            action.loop = THREE.LoopOnce;
            action.clampWhenFinished = !!clamp;
          } else {
            action.loop = THREE.LoopRepeat;
          }
          if (timeScale) {
            action.timeScale = timeScale;
          }
          this.actions[name] = action;
        }
      });

      const combatActionKeys = ['Attack', 'SkillKick', 'Skill1', 'Skill2', 'Skill3', 'Skill4', 'Skill5'];

      // Lắng nghe sự kiện kết thúc Animation LoopOnce để tự động chuyển trạng thái mượt mà
      this.mixer.addEventListener('finished', (e: any) => {
        const action = e.action;
        if (combatActionKeys.some(k => this.actions[k] === action)) {
          this.isAttacking = false;
          this.isKicking = false;
          this.attackTimer = 0;
          this.kickTimer = 0;
          this.restoreMovementAnimation();
        } else if (action === this.actions['StandToSit']) {
          this.isSitting = true;
          this.isTransitioningSit = false;
          this.sitTransitionTimer = 0;
        } else if (action === this.actions['StandToSitGround']) {
          this.isSitting = true;
          this.isTransitioningSit = false;
          this.sitTransitionTimer = 0;
          if (this.actions['SitOnGround']) {
            this.playDirectAction('SitOnGround', 0.25);
          }
        } else if (
          action === this.actions['JumpIdle'] ||
          action === this.actions['JumpWalk'] ||
          action === this.actions['JumpRun']
        ) {
          this.isPlayingJumpAnim = false;
          this.isAirborneJump = false;
          this.restoreMovementAnimation();
        } else if (action === this.actions['SitToStand'] || action === this.actions['SitGroundToStand'] || action === this.actions['SitupToIdle']) {
          this.isSitting = false;
          this.isTransitioningSit = false;
          this.sitTransitionTimer = 0;
          this.currentSeat = null;
          this.playAnimation('Idle1', 0.25);
          eventBus.emit('player:sit_state_change', false);
        }
      });

      // Gắn nhân vật 3D vào body và áp skin texture đã chọn
      this.body.add(characterScene);
      this.characterModel = characterScene;
      this.isModelLoaded = true;
      await this.setSkinTexture(this.selectedSkinTexture);

      // Khởi động ngay lập tức animation Idle1 ở trạng thái chuẩn 100% weight, loại bỏ hoàn toàn T-Pose
      this.currentActionName = 'Idle1';
      if (this.actions['Idle1']) {
        this.actions['Idle1'].reset().setEffectiveWeight(1.0).play();
      }
      eventBus.emit('ui:show_banner', '✦ Đã kích hoạt Nhân Vật 3D Tối Ưu Xương & Toàn Bộ Võ Học / Kỹ Năng!');
      console.log('[PlayerEntity] Tích hợp thành công T-Pose + Skeletal Actions + Skills!');
    } catch (err) {
      console.warn('[PlayerEntity] Lỗi nạp mô hình 3D:', err);
    }
  }

  /**
   * Khôi phục animation di chuyển sau khi tung đòn quyền/cước
   */
  public triggerGroundJump(): void {
    if (this.isFlying || !this.isGrounded || this.isSitting || this.isTransitioningSit) return;
    if (this.isPlayingJumpAnim) return;
    const nowMs = performance.now();
    if (nowMs - this.lastJumpAtMs < 250) return;
    this.lastJumpAtMs = nowMs;
    // Giữ nguyên hoàn toàn tọa độ & độ cao xương từ animation Blender, không cộng thêm vel.y vật lý
    const jumpName = this.pickJumpActionName();
    // Crossfade dài hơn khi đang chạy/đi để nối mượt từ mọi nhịp chân Run/Walk mà không khựng
    const fadeIn = jumpName === 'JumpRun' ? 0.18 : jumpName === 'JumpWalk' ? 0.15 : 0.1;
    this.isPlayingJumpAnim = true;
    this.isAirborneJump = false;
    this.playDirectAction(jumpName, fadeIn);
  }

  private pickJumpActionName(): 'JumpIdle' | 'JumpWalk' | 'JumpRun' | 'Jump' {
    const hSpd = Math.hypot(this.vel.x, this.vel.z);
    if (hSpd > 3.2 && this.actions['JumpRun']) return 'JumpRun';
    if (hSpd >= 0.25 && this.actions['JumpWalk']) return 'JumpWalk';
    if (this.actions['JumpIdle']) return 'JumpIdle';
    return 'Jump';
  }

  public restoreMovementAnimation(): void {
    if (this.isSitting || this.isTransitioningSit || this.isFlying || this.takeOffTimer > 0) return;
    const hSpd = Math.hypot(this.vel.x, this.vel.z);
    if (!this.isGrounded) {
      this.playAnimation(this.pickJumpActionName(), 0.12);
    } else if (hSpd < 0.25) {
      this.playAnimation('Idle1', 0.25);
    } else if (hSpd > 3.2) {
      this.playAnimation('Run', 0.22);
    } else {
      this.playAnimation('Walk', 0.22);
    }
  }

  /**
   * Trả về true nếu nhân vật đang bận thi triển chiêu thức / đánh thường / chuyển tư thế ngồi
   */
  public isActionBusy(): boolean {
    return this.isAttacking || this.isKicking || this.attackTimer > 0 || this.kickTimer > 0 || this.isTransitioningSit;
  }

  /**
   * Thi triển Quyền Pháp Đánh Thường (Skill_5 / Basic Attack).
   * Không cho reset đòn khi đang thi triển đòn đánh / chiêu thức khác.
   */
  public playAttack(): boolean {
    if (this.isSitting || this.isTransitioningSit) {
      eventBus.emit('ui:show_banner', '🍵 Đang tọa đàm thưởng trà! Hãy đứng dậy [X] trước khi xuất chiêu.');
      return false;
    }
    if (this.isFlying || this.takeOffTimer > 0) {
      eventBus.emit('ui:show_banner', '✦ Hãy hạ phi kiếm tiếp đất để thi triển võ học!');
      return false;
    }
    // Chống spam reset animation khi chiêu thức / đòn đánh thường trước chưa kết thúc
    if (this.isActionBusy()) {
      return false;
    }
    const action = this.actions['Attack'] || this.actions['Skill1'];
    const dur = action ? (action.getClip().duration / (action.timeScale || 1)) + 0.05 : 1.5;
    this.isAttacking = true;
    this.attackTimer = dur;
    this.moveTarget = null;
    this.vel.set(0, 0, 0);
    this.playDirectAction(this.actions['Attack'] ? 'Attack' : 'Skill1', 0.12);
    return true;
  }

  /**
   * Thi triển kỹ năng theo thứ tự 1 -> 5 (Skill_1..Skill_5)
   */
  public playSkill(slot: number): void {
    if (this.isSitting || this.isTransitioningSit) {
      eventBus.emit('ui:show_banner', '🍵 Đang tọa đàm thưởng trà! Hãy đứng dậy [X] trước khi xuất chiêu.');
      return;
    }
    if (this.isFlying || this.takeOffTimer > 0) {
      eventBus.emit('ui:show_banner', '✦ Hãy hạ phi kiếm tiếp đất để thi triển võ học!');
      return;
    }
    const preferredKey = `Skill${slot}`;
    const actionKey = this.actions[preferredKey]
      ? preferredKey
      : (this.actions['Skill1'] ? 'Skill1' : 'Attack');
    const action = this.actions[actionKey];
    if (!action) return;

    const dur = (action.getClip().duration / (action.timeScale || 1)) + 0.1;
    this.isKicking = true;
    this.kickTimer = dur;
    this.moveTarget = null;
    this.vel.set(0, 0, 0);
    this.playDirectAction(actionKey, 0.12);
  }

  /**
   * Thi triển Cước Pháp Chiêu 1 (tương thích ngược)
   */
  public playSkillKick(): void {
    this.playSkill(1);
  }

  /**
   * Ngồi xuống bàn trà hoặc tĩnh tọa trên mặt đất (Stand To Sit)
   */
  public sitDown(seat: TeaSeatDef | null = null): void {
    if (this.isFlying || this.takeOffTimer > 0) {
      this.toggleFlight(false);
    }
    if (this.isSitting || this.isTransitioningSit) return;

    if (seat) {
      this.currentSeat = seat;
      this.pos.set(seat.x, seat.y, seat.z);
      this.yaw = seat.facingYaw;
    }

    this.vel.set(0, 0, 0);
    this.moveTarget = null;
    this.isSitting = true;
    this.isTransitioningSit = true;
    if (!seat && this.actions['StandToSitGround']) {
      this.sitTransitionTimer = 2.05;
      this.playDirectAction('StandToSitGround', 0.2);
    } else {
      this.sitTransitionTimer = 1.9;
      this.playDirectAction('StandToSit', 0.2);
    }
    eventBus.emit('ui:show_banner', seat ? `🍵 Đang Tọa Đàm Uống Trà tại [${seat.tableName}]` : '🧘 Đang Tĩnh Tọa Tụ Khí • Linh Lực Quy Nguyên');
    eventBus.emit('player:sit_state_change', true);
  }

  /**
   * Đứng lên từ bàn trà / ghế / tọa thiền (Sit To Stand)
   */
  public standUp(): void {
    if (!this.isSitting || this.currentActionName === 'SitToStand' || this.currentActionName === 'SitGroundToStand') return;
    this.isTransitioningSit = true;
    if (!this.currentSeat && this.actions['SitGroundToStand']) {
      this.sitTransitionTimer = 2.05;
      this.playDirectAction('SitGroundToStand', 0.2);
    } else {
      this.sitTransitionTimer = 1.75;
      this.playDirectAction('SitToStand', 0.2);
    }
    eventBus.emit('ui:show_banner', '✦ Đã đứng dậy, chuẩn bị hành đạo.');
    eventBus.emit('player:sit_state_change', false);
  }

  /**
   * Chuyển đổi qua lại giữa Ngồi xuống / Đứng lên
   */
  public toggleSit(seat: TeaSeatDef | null = null): void {
    if (this.isSitting) {
      this.standUp();
    } else {
      this.sitDown(seat);
    }
  }

  /**
   * Phát trực tiếp action với reset & crossfade mượt mà, bảo toàn 100% skeletal bindings
   */
  public playDirectAction(name: string, duration = 0.15): void {
    if (!this.mixer) return;
    const nextAction = this.actions[name];
    if (!nextAction) return;

    const prevAction = this.actions[this.currentActionName];
    if (prevAction && prevAction !== nextAction) {
      prevAction.fadeOut(duration);
    }

    this.currentActionName = name;
    nextAction
      .reset()
      .setEffectiveTimeScale(nextAction.timeScale || 1.0)
      .setEffectiveWeight(1.0)
      .fadeIn(duration)
      .play();
  }

  /**
   * Chuyển đổi animation mượt mà (smooth crossfade), bảo toàn tổng trọng số weight = 1.0
   * Tuyệt đối không gọi stop() để tránh Three.js reset xương về T-Pose gốc
   */
  public playAnimation(name: 'Idle1' | 'NinjaIdle' | 'Walk' | 'Run' | 'Jump' | 'JumpIdle' | 'JumpWalk' | 'JumpRun' | 'RidingLeap' | 'Riding' | 'Attack' | 'SkillKick' | 'Skill1' | 'Skill2' | 'Skill3' | 'Skill4' | 'Skill5' | 'StandToSit' | 'StandToSitGround' | 'SitOnGround' | 'SitGroundToStand' | 'SitToStand' | 'SitupToIdle', duration = 0.2): void {
    if (!this.mixer) return;
    if (this.currentActionName === name && this.actions[name]?.isRunning()) return;

    const nextAction = this.actions[name];
    if (!nextAction) return;

    const prevAction = this.actions[this.currentActionName];
    if (prevAction && prevAction !== nextAction) {
      prevAction.fadeOut(duration);
    }

    this.currentActionName = name;
    nextAction
      .reset()
      .setEffectiveTimeScale(nextAction.timeScale || 1.0)
      .setEffectiveWeight(1.0)
      .fadeIn(duration)
      .play();
  }

  /**
   * Xử lý va chạm vật lý: ngăn nhân vật đi xuyên qua nền đá, lan can thành cầu,
   * Lư Hương, cột cổng, NPC, rương và các bức tường kiến trúc trong thế giới.
   */
  private resolveCollisions(nextX: number, nextZ: number): { x: number; z: number } {
    if (this.isFlying || this.takeOffTimer > 0) {
      return { x: nextX, z: nextZ };
    }

    let resolvedX = nextX;
    let resolvedZ = nextZ;

    // 1. Va chạm nhẹ với các NPC và Rương của bản đồ đang kích hoạt
    const circleObstacles = this.obstacleProvider ? this.obstacleProvider() : [];

    for (let i = 0; i < circleObstacles.length; i++) {
      const obs = circleObstacles[i];
      if (obs.y !== undefined && Math.abs(this.pos.y - obs.y) > 2.0) continue;
      const dx = resolvedX - obs.x;
      const dz = resolvedZ - obs.z;
      const dist = Math.hypot(dx, dz);
      const minDist = obs.r + this.PLAYER_RADIUS;
      if (dist < minDist && dist > 0.001) {
        const factor = minDist / dist;
        resolvedX = obs.x + dx * factor;
        resolvedZ = obs.z + dz * factor;
      }
    }

    // 3. Va chạm với lan can 2 bên thành cầu đá của bản đồ hiện tại
    const bridges = TerrainService.getSampler().getBridges();
    for (let i = 0; i < bridges.length; i++) {
      const b = bridges[i];
      const dx = b.x2 - b.x1;
      const dz = b.z2 - b.z1;
      const lenSq = dx * dx + dz * dz;
      const t = ((resolvedX - b.x1) * dx + (resolvedZ - b.z1) * dz) / lenSq;
      if (t > 0.08 && t < 0.92) {
        const projX = b.x1 + dx * t;
        const projZ = b.z1 + dz * t;
        const bridgeY = b.y1 + (b.y2 - b.y1) * t + Math.sin(t * Math.PI) * b.archHeight;
        if (Math.abs(this.pos.y - bridgeY) > 1.35) continue;
        const offset = Math.hypot(resolvedX - projX, resolvedZ - projZ);
        const maxWalkWidth = Math.max(0.6, b.halfWidth - this.PLAYER_RADIUS);
        // Chỉ giới hạn khi người chơi ở trên mặt cầu và va chạm vào dải lan can hai bên
        if (offset > maxWalkWidth && offset <= b.halfWidth + 0.6) {
          const normX = (resolvedX - projX) / offset;
          const normZ = (resolvedZ - projZ) / offset;
          resolvedX = projX + normX * maxWalkWidth;
          resolvedZ = projZ + normZ * maxWalkWidth;
        }
      }
    }

    return { x: resolvedX, z: resolvedZ };
  }

  /**
   * Kết hợp cao độ địa hình giải tích (đảo/cầu) và bề mặt 3D có thể đi bộ (isWalkable / isStairRamp)
   * như cầu thang & sàn Thiên Hà Đại Điện để nhân vật leo bậc thang mượt và không xuyên sàn.
   */
  private getCombinedSurfaceHeight(x: number, z: number, refY: number): number {
    let bestY = TerrainService.getWalkableSurfaceHeight(x, z);

    const worldObs = this.worldObstacleProvider ? this.worldObstacleProvider() : [];
    if (worldObs.length > 0) {
      const walkables = this.tmpWalkables;
      walkables.length = 0;
      for (let i = 0; i < worldObs.length; i++) {
        const obj = worldObs[i];
        if (obj.visible && (obj.userData.isWalkable === true || obj.userData.isStairRamp === true)) {
          walkables.push(obj);
        }
      }
      if (walkables.length > 0) {
        this.groundRayOrigin.set(x, refY + 1.65, z);
        this.groundRaycaster.set(this.groundRayOrigin, this.downDir);
        this.groundRaycaster.near = 0.01;
        this.groundRaycaster.far = 24.0;
        const hits = this.groundRaycaster.intersectObjects(walkables, false);
        for (let i = 0; i < hits.length; i++) {
          const hitY = hits[i].point.y;
          if (hitY <= refY + 1.25 && hitY > bestY) {
            bestY = hitY;
            break;
          }
        }
      }
    }

    return bestY;
  }

  /**
   * Kiểm tra xem nhân vật có thể bước/nhảy tới tọa độ (toX, toZ) hay không.
   * Ngăn nhân vật trèo lên vách đá, thềm cao, hoặc bờ vật thể vượt quá ngưỡng cho phép.
   */
  private canStepTo(fromX: number, fromZ: number, toX: number, toZ: number, curY: number): boolean {
    // Chặn không cho đi xuyên vào thân núi Đan Đỉnh Điện, Tàng Kinh Các & Thiên Hà Đại Điện
    // (nhưng nếu nhân vật đang lỡ kẹt bên trong thì vẫn cho phép bước ra ngoài/xuống dốc)
    const trailY = getDanDinhMountainWalkableHeight(toX, toZ);
    if (trailY < -500) {
      const toMtnY = sampleDanDinhMountainMeshHeight(toX, toZ);
      const fromMtnY = sampleDanDinhMountainMeshHeight(fromX, fromZ);
      if (toMtnY > DAN_DINH_GRASS_Y + 0.25 && curY < toMtnY - 0.15 && toMtnY >= fromMtnY - 0.02) {
        return false;
      }
    }
    const toEastMtnY = sampleEastPagodaMountainHeight(toX, toZ);
    const fromEastMtnY = sampleEastPagodaMountainHeight(fromX, fromZ);
    if (toEastMtnY > EAST_PAGODA_GRASS_Y + 0.25 && curY < toEastMtnY - 0.15 && toEastMtnY >= fromEastMtnY - 0.02) {
      return false;
    }
    const toNorthMtnY = sampleNorthPalaceMountainHeight(toX, toZ);
    const fromNorthMtnY = sampleNorthPalaceMountainHeight(fromX, fromZ);
    if (toNorthMtnY > NORTH_PALACE_GRASS_Y + 0.25 && curY < toNorthMtnY - 0.15 && toNorthMtnY >= fromNorthMtnY - 0.02) {
      return false;
    }

    const h = this.getCombinedSurfaceHeight(toX, toZ, curY);
    if (h <= -50) return true;

    if (!this.isGrounded) {
      return h <= curY + 0.55;
    }

    const dy = h - curY;
    if (dy <= 0.16) return true;
    if (dy > this.MAX_STEP_HEIGHT) return false;

    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const stepLen = Math.hypot(dx, dz);
    if (stepLen > 0.001) {
      const probeDist = 0.35;
      const px = toX + (dx / stepLen) * probeDist;
      const pz = toZ + (dz / stepLen) * probeDist;
      const ph = this.getCombinedSurfaceHeight(px, pz, Math.max(curY, h));
      if (ph > -50 && (ph - curY) > 0.75 && (ph - h) / probeDist > this.MAX_CLIMB_SLOPE) {
        return false;
      }
    }
    return true;
  }

  /**
   * Kiểm tra va chạm theo chiều ngang với các vật thể 3D cao hơn ngưỡng bước (tường, tảng đá, cột, núi, thân cây).
   * Quét nhiều tia theo bề ngang PLAYER_RADIUS và độ cao thân người để không lách qua góc cột/tường.
   */
  private checkSolidMeshHit(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    curY: number,
    obstacles: THREE.Object3D[],
    isFlying = false
  ): { nx: number; nz: number } | null {
    if (!obstacles || obstacles.length === 0) return null;

    // Cầu thang được leo bằng terrain sampler, không dùng mesh cầu thang làm va chạm ngang.
    const solidObstacles = this.tmpSolidObstacles;
    solidObstacles.length = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const obj = obstacles[i];
      const meshMat = (obj as THREE.Mesh).material;
      const firstMat = Array.isArray(meshMat) ? meshMat[0] : meshMat;
      const isInvisibleMat =
        !firstMat ||
        firstMat.visible === false ||
        firstMat.colorWrite === false ||
        (firstMat.transparent && firstMat.opacity <= 0.01);
      if (
        obj.visible &&
        !isInvisibleMat &&
        obj.userData.isStairRamp !== true &&
        obj.userData.isStairVisual !== true &&
        obj.userData.isWalkable !== true &&
        obj.userData.noPlayerCollision !== true &&
        obj.userData.isPlayerObstacle !== false &&
        (!isFlying || obj.userData.walkOnlyBarrier !== true)
      ) {
        solidObstacles.push(obj);
      }
    }
    if (solidObstacles.length === 0) return null;

    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const moveDist = Math.hypot(dx, dz);
    if (moveDist < 1e-5) return null;

    const dirX = dx / moveDist;
    const dirZ = dz / moveDist;
    this.rayDir.set(dirX, 0, dirZ);

    const perpX = -dirZ;
    const perpZ = dirX;
    const backstep = 0.10;
    const lateralOffsets = [
      0,
      -this.PLAYER_RADIUS * 0.42,
      this.PLAYER_RADIUS * 0.42,
      -this.PLAYER_RADIUS * 0.85,
      this.PLAYER_RADIUS * 0.85,
    ];
    const probeHeights = isFlying ? [0.75, 1.35] : [0.22, 0.46, 0.82, 1.25];

    let closest: THREE.Intersection | null = null;
    let minHitDist = Infinity;

    for (let li = 0; li < lateralOffsets.length; li++) {
      const lat = lateralOffsets[li];
      const reach = li === 0 ? this.PLAYER_RADIUS : this.PLAYER_RADIUS * 0.78;
      const maxCheckDist = backstep + moveDist + reach;
      const ox = fromX + perpX * lat - dirX * backstep;
      const oz = fromZ + perpZ * lat - dirZ * backstep;

      for (let hi = 0; hi < probeHeights.length; hi++) {
        this.rayOrigin.set(ox, curY + probeHeights[hi], oz);
        this.obstacleRaycaster.set(this.rayOrigin, this.rayDir);
        this.obstacleRaycaster.near = 0.01;
        this.obstacleRaycaster.far = Math.min(maxCheckDist, minHitDist);

        const hits = this.obstacleRaycaster.intersectObjects(solidObstacles, false);
        if (hits.length > 0 && hits[0].distance < minHitDist) {
          minHitDist = hits[0].distance;
          closest = hits[0];
        }
      }
    }

    if (!closest) return null;

    let nx = -dirX;
    let nz = -dirZ;
    if (closest.face) {
      this.normalMat.getNormalMatrix(closest.object.matrixWorld);
      this.hitNormal.copy(closest.face.normal).applyMatrix3(this.normalMat).normalize();
      const len2D = Math.hypot(this.hitNormal.x, this.hitNormal.z);
      if (len2D > 0.15) {
        nx = this.hitNormal.x / len2D;
        nz = this.hitNormal.z / len2D;
        // Đảm bảo pháp tuyến luôn ngược chiều tia di chuyển (tránh kẹt cứng khi va chạm mặt trong/backface)
        if (nx * dirX + nz * dirZ > 0) {
          nx = -nx;
          nz = -nz;
        }
      }
    }
    return { nx, nz };
  }

  /**
   * Kết hợp kiểm tra va chạm vòng tròn/cầu, giới hạn độ cao có thể bước lên,
   * và trượt mượt dọc bề mặt vật cản quá cao không cho phép trèo lên.
   */
  private resolveWalkableStep(targetX: number, targetZ: number): { x: number; z: number; blocked: boolean } {
    const curX = this.pos.x;
    const curZ = this.pos.z;
    const curY = this.pos.y;
    const coll = this.resolveCollisions(targetX, targetZ);

    if (Math.hypot(coll.x - curX, coll.z - curZ) < 1e-5) {
      return { x: curX, z: curZ, blocked: false };
    }

    const worldObs = this.worldObstacleProvider ? this.worldObstacleProvider() : [];
    const isClear = (x: number, z: number): { ok: boolean; hitNormal: { nx: number; nz: number } | null } => {
      if (!this.canStepTo(curX, curZ, x, z, curY)) {
        return { ok: false, hitNormal: null };
      }
      const meshHit = this.checkSolidMeshHit(curX, curZ, x, z, curY, worldObs);
      if (meshHit) {
        return { ok: false, hitNormal: meshHit };
      }
      return { ok: true, hitNormal: null };
    };

    const direct = isClear(coll.x, coll.z);
    if (direct.ok) {
      return { x: coll.x, z: coll.z, blocked: false };
    }

    // Thử trượt dọc theo pháp tuyến của vật thể 3D nếu bị va vào bề mặt nghiêng
    if (direct.hitNormal) {
      const dx = coll.x - curX;
      const dz = coll.z - curZ;
      const dot = dx * direct.hitNormal.nx + dz * direct.hitNormal.nz;
      if (dot < 0) {
        const slideColl = this.resolveCollisions(
          curX + (dx - dot * direct.hitNormal.nx),
          curZ + (dz - dot * direct.hitNormal.nz)
        );
        if (Math.hypot(slideColl.x - curX, slideColl.z - curZ) > 1e-5 && isClear(slideColl.x, slideColl.z).ok) {
          return { x: slideColl.x, z: slideColl.z, blocked: false };
        }
      }
    }

    // Fallback trượt dọc theo từng trục X hoặc Z
    const slideX = this.resolveCollisions(coll.x, curZ);
    if (Math.abs(slideX.x - curX) > 1e-5 && isClear(slideX.x, slideX.z).ok) {
      return { x: slideX.x, z: slideX.z, blocked: false };
    }

    const slideZ = this.resolveCollisions(curX, coll.z);
    if (Math.abs(slideZ.z - curZ) > 1e-5 && isClear(slideZ.x, slideZ.z).ok) {
      return { x: slideZ.x, z: slideZ.z, blocked: false };
    }

    // Thử trượt theo góc chéo (±35°, ±65°) để không bị kẹt khi nhấn W dọc mép cong hoặc bậc thang
    const stepDx = coll.x - curX;
    const stepDz = coll.z - curZ;
    const slideAngles = [0.61, -0.61, 1.13, -1.13];
    for (let ai = 0; ai < slideAngles.length; ai++) {
      const ang = slideAngles[ai];
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rx = curX + (stepDx * ca - stepDz * sa) * 0.72;
      const rz = curZ + (stepDx * sa + stepDz * ca) * 0.72;
      const angled = this.resolveCollisions(rx, rz);
      if (Math.hypot(angled.x - curX, angled.z - curZ) > 1e-5 && isClear(angled.x, angled.z).ok) {
        return { x: angled.x, z: angled.z, blocked: false };
      }
    }

    return { x: curX, z: curZ, blocked: true };
  }

  /**
   * Tự động né vật cản (cây, đèn đá, cột, NPC, mép vực) khi đang tự dẫn đường nhiệm vụ
   */
  private steerAroundObstacles(dirX: number, dirZ: number): { x: number; z: number } {
    const lookDist = 2.1;
    const worldObs = this.worldObstacleProvider ? this.worldObstacleProvider() : [];
    const circles = this.obstacleProvider ? this.obstacleProvider() : [];

    const isDirClear = (ux: number, uz: number): boolean => {
      const tx = this.pos.x + ux * lookDist;
      const tz = this.pos.z + uz * lookDist;
      if (!this.isFlying && !this.canStepTo(this.pos.x, this.pos.z, tx, tz, this.pos.y)) {
        return false;
      }
      if (this.checkSolidMeshHit(this.pos.x, this.pos.z, tx, tz, this.pos.y, worldObs, this.isFlying)) {
        return false;
      }
      // Kiểm tra các vòng tròn NPC / Rương báu trên đường đi (chừa 0.85m quanh đích)
      for (let i = 0; i < circles.length; i++) {
        const c = circles[i];
        if (c.y !== undefined && Math.abs(c.y - this.pos.y) > 2.8) continue;
        const dxC = c.x - this.pos.x;
        const dzC = c.z - this.pos.z;
        const proj = dxC * ux + dzC * uz;
        if (proj <= 0 || proj >= lookDist + c.r) continue;
        const perpSq = dxC * dxC + dzC * dzC - proj * proj;
        const minClear = this.PLAYER_RADIUS + c.r + 0.12;
        if (perpSq < minClear * minClear) return false;
      }
      return true;
    };

    if (isDirClear(dirX, dirZ)) {
      return { x: dirX, z: dirZ };
    }

    const baseAng = Math.atan2(dirZ, dirX);
    const s = this.lastSteerSign;
    const offsets = [0.55 * s, -0.55 * s, 1.05 * s, -1.05 * s, 1.55 * s, -1.55 * s];
    for (let i = 0; i < offsets.length; i++) {
      const a = baseAng + offsets[i];
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      if (isDirClear(cx, cz)) {
        this.lastSteerSign = offsets[i] >= 0 ? 1 : -1;
        return { x: cx, z: cz };
      }
    }
    return { x: dirX, z: dirZ };
  }

  public update(
    dt: number,
    elapsed: number,
    inputVec: { x: number; z: number },
    camYaw: number,
    isJumping: boolean,
    isShift: boolean = false,
    isDescending: boolean = false
  ): void {
    let ix = inputVec.x;
    let iz = inputVec.z;

    if (ix !== 0 || iz !== 0) {
      this.moveTarget = null;
      this.moveQueue = [];
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.pos.x;
      const dz = this.moveTarget.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      const threshold = this.moveTarget.threshold ?? 0.75;
      if (dist > threshold) {
        const sinC = Math.sin(camYaw), cosC = Math.cos(camYaw);
        const rawX = dx / dist, rawZ = dz / dist;
        const steered = dist > 2.2 ? this.steerAroundObstacles(rawX, rawZ) : { x: rawX, z: rawZ };
        const wx = steered.x, wz = steered.z;
        ix = wx * cosC - wz * sinC;
        iz = wx * sinC + wz * cosC;
        if (dist > 14 || this.moveQueue.length > 0) {
          isShift = true;
        }
      } else {
        this.moveTarget = this.moveQueue.length > 0 ? this.moveQueue.shift()! : null;
      }
    }

    const sinCam = Math.sin(camYaw), cosCam = Math.cos(camYaw);
    const moveDirX = ix * cosCam + iz * sinCam;
    const moveDirZ = -ix * sinCam + iz * cosCam;

    let maxSpd: number;
    if (this.isFlying || this.takeOffTimer > 0) {
      maxSpd = isShift ? 26.0 : 16.0;
    } else {
      maxSpd = isShift ? 4.4 : 1.65;
    }

    if (this.isAttacking || this.isKicking) {
      // Khi đang thi triển quyền cước: giữ chân bám đất vững chãi, triệt tiêu quán tính trôi trượt
      this.vel.set(0, 0, 0);
    } else {
      const damp = this.isFlying ? 7.5 : 12.5;
      this.vel.x += (moveDirX * maxSpd - this.vel.x) * (1 - Math.exp(-damp * dt));
      this.vel.z += (moveDirZ * maxSpd - this.vel.z) * (1 - Math.exp(-damp * dt));
    }

    // Cập nhật AnimationMixer & đồng bộ tiếng bước chân chuẩn 1:1 theo pha chân chạm đất của Walk / Run
    if (this.mixer) {
      this.mixer.update(dt);
      if (
        (this.currentActionName === 'Walk' || this.currentActionName === 'Run') &&
        this.isGrounded &&
        !this.isFlying &&
        !this.isSitting
      ) {
        const act = this.actions[this.currentActionName];
        const dur = act?.getClip().duration || 0;
        if (act && dur > 0.05) {
          const phase = (((act.time % dur) + dur) % dur) / dur;
          if (this.lastStepAction !== this.currentActionName) {
            this.lastStepAction = this.currentActionName;
            this.prevStepPhase = phase;
          } else {
            const p0 = this.prevStepPhase;
            const crossed = (mark: number) =>
              (p0 <= phase && p0 < mark && phase >= mark) ||
              (p0 > phase && (mark > p0 || mark <= phase));
            if (crossed(0.08) || crossed(0.58)) {
              eventBus.emit('player:footstep', { x: this.pos.x, z: this.pos.z });
            }
            this.prevStepPhase = phase;
          }
        }
      } else {
        this.lastStepAction = '';
        this.prevStepPhase = -1;
      }
    }

    // Cập nhật timer cho các chiêu thức & động tác
    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        this.isAttacking = false;
        this.restoreMovementAnimation();
      }
    }
    if (this.kickTimer > 0) {
      this.kickTimer -= dt;
      if (this.kickTimer <= 0) {
        this.isKicking = false;
        this.restoreMovementAnimation();
      }
    }
    if (this.sitTransitionTimer > 0) {
      this.sitTransitionTimer -= dt;
      if (this.sitTransitionTimer <= 0) {
        this.isTransitioningSit = false;
        if (this.currentActionName === 'SitToStand' && this.isSitting) {
          this.isSitting = false;
          this.currentSeat = null;
          this.playAnimation('Idle1', 0.25);
          eventBus.emit('player:sit_state_change', false);
        }
      }
    }

    // =========================================================================
    // XỬ LÝ TRẠNG THÁI NGỒI BÀN TRÀ / TĨNH TỌA (Sitting State)
    // =========================================================================
    if (this.isSitting) {
      this.flyingSwordMesh.visible = false;
      this.vel.set(0, 0, 0);

      // Hiệu ứng linh trận bát quái chỉ hiện khi Tĩnh Tọa mặt đất (ẩn khi ngồi ghế bàn trà)
      if (this.meditationRing && this.meditationRingMat) {
        if (this.currentSeat) {
          this.meditationRing.visible = false;
          this.meditationRingMat.opacity = 0;
        } else {
          this.meditationRing.visible = true;
          this.meditationRing.rotation.z += dt * 1.5;
          const targetOp = 0.85;
          this.meditationRingMat.opacity += (targetOp - this.meditationRingMat.opacity) * Math.min(1, dt * 6.0);
          this.meditationRing.scale.setScalar(1.0 + Math.sin(elapsed * 3.0) * 0.08);
        }
      }

      // Nếu người chơi nhấn phím di chuyển hoặc nhảy: tự động đứng dậy mượt mà
      const hasMoveInput = (inputVec.x !== 0 || inputVec.z !== 0 || isJumping || this.moveTarget !== null);
      if (hasMoveInput && !this.isTransitioningSit) {
        this.standUp();
      }

      if (this.currentSeat) {
        this.pos.set(this.currentSeat.x, this.currentSeat.y, this.currentSeat.z);
        this.yaw = this.currentSeat.facingYaw;
      }

      this.root.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.root.rotation.y = this.yaw;
      this.body.rotation.z = 0;
      return;
    } else {
      if (this.meditationRing && this.meditationRingMat) {
        if (this.meditationRingMat.opacity > 0.02) {
          this.meditationRingMat.opacity -= dt * 4.0;
        } else {
          this.meditationRing.visible = false;
        }
      }
    }

    // =========================================================================
    // XỬ LÝ CHUỖI CƯỠI KIẾM: NHẢY LÊN KIẾM (Sword-riding_leap) -> ĐANG CƯỠI (Idel_riding_leap)
    // =========================================================================
    if (this.takeOffTimer > 0) {
      this.takeOffTimer -= dt;
      if (this.actions['RidingLeap']) {
        if (this.currentActionName !== 'RidingLeap') {
          this.playAnimation('RidingLeap', 0.12);
        }
      } else {
        this.playAnimation('Jump', 0.12);
      }
      this.pos.y += this.vel.y * dt;
      this.vel.y -= 14.0 * dt;
      const takeOffNextX = this.pos.x + this.vel.x * dt;
      const takeOffNextZ = this.pos.z + this.vel.z * dt;
      const takeOffObs = this.worldObstacleProvider ? this.worldObstacleProvider() : [];
      if (!this.checkSolidMeshHit(this.pos.x, this.pos.z, takeOffNextX, takeOffNextZ, this.pos.y, takeOffObs, true)) {
        this.pos.x = takeOffNextX;
        this.pos.z = takeOffNextZ;
      }
      this.flyingSwordMesh.visible = true;

      if (this.takeOffTimer <= 0) {
        // Hoàn tất động tác nhảy lên, chuyển mượt mà sang tư thế Cưỡi Kiếm Riding!
        this.takeOffTimer = 0;
        this.isFlying = true;
        this.vel.y = 2.5;
        this.playAnimation('Riding', 0.25);
        eventBus.emit('player:flight_state', true);
        eventBus.emit('ui:show_banner', '✦ Ngự Kiếm Phi Hành! (WASD: Lướt • Space: Bay cao • C / Ctrl: Hạ xuống • F: Tiếp đất)');
      }
    } else if (this.isFlying) {
      // Đang trong trạng thái Cưỡi Kiếm Phi Hành: giữ Shift bay nhanh dùng Ninja_Idle.glb, bình thường dùng Idel_riding_leap.glb
      if (isShift && this.actions['NinjaIdle']) {
        this.playAnimation('NinjaIdle', 0.2);
      } else {
        this.playAnimation('Riding', 0.25);
      }
      this.flyingSwordMesh.visible = true;

      let targetVy = 0;
      if (isJumping) {
        targetVy = 14.0;
      } else if (isDescending) {
        targetVy = -14.0;
      }
      this.vel.y += (targetVy - this.vel.y) * (1 - Math.exp(-7 * dt));
      const nextFlyX = this.pos.x + this.vel.x * dt;
      const nextFlyZ = this.pos.z + this.vel.z * dt;
      const flyObs = this.worldObstacleProvider ? this.worldObstacleProvider() : [];
      const flyHit = this.checkSolidMeshHit(this.pos.x, this.pos.z, nextFlyX, nextFlyZ, this.pos.y, flyObs, true);
      const toDanMtn = sampleDanDinhMountainMeshHeight(nextFlyX, nextFlyZ);
      const fromDanMtn = sampleDanDinhMountainMeshHeight(this.pos.x, this.pos.z);
      const toEastMtn = sampleEastPagodaMountainHeight(nextFlyX, nextFlyZ);
      const fromEastMtn = sampleEastPagodaMountainHeight(this.pos.x, this.pos.z);
      const toNorthMtn = sampleNorthPalaceMountainHeight(nextFlyX, nextFlyZ);
      const fromNorthMtn = sampleNorthPalaceMountainHeight(this.pos.x, this.pos.z);
      const flyBlockedByMtn =
        (getDanDinhMountainWalkableHeight(nextFlyX, nextFlyZ) < -500 &&
          toDanMtn > DAN_DINH_GRASS_Y + 0.25 &&
          toDanMtn > this.pos.y + 0.25 &&
          toDanMtn >= fromDanMtn - 0.02) ||
        (toEastMtn > EAST_PAGODA_GRASS_Y + 0.25 &&
          toEastMtn > this.pos.y + 0.25 &&
          toEastMtn >= fromEastMtn - 0.02) ||
        (toNorthMtn > NORTH_PALACE_GRASS_Y + 0.25 &&
          toNorthMtn > this.pos.y + 0.25 &&
          toNorthMtn >= fromNorthMtn - 0.02);
      if (!flyHit && !flyBlockedByMtn) {
        this.pos.x = nextFlyX;
        this.pos.z = nextFlyZ;
      } else if (flyHit) {
        const dx = nextFlyX - this.pos.x;
        const dz = nextFlyZ - this.pos.z;
        const dot = dx * flyHit.nx + dz * flyHit.nz;
        let moved = false;
        if (dot < 0) {
          const sx = this.pos.x + (dx - dot * flyHit.nx);
          const sz = this.pos.z + (dz - dot * flyHit.nz);
          if (!this.checkSolidMeshHit(this.pos.x, this.pos.z, sx, sz, this.pos.y, flyObs, true)) {
            this.pos.x = sx;
            this.pos.z = sz;
            moved = true;
          }
        }
        if (!moved) {
          if (Math.abs(dx) > 1e-5 && !this.checkSolidMeshHit(this.pos.x, this.pos.z, nextFlyX, this.pos.z, this.pos.y, flyObs, true)) {
            this.pos.x = nextFlyX;
          } else if (Math.abs(dz) > 1e-5 && !this.checkSolidMeshHit(this.pos.x, this.pos.z, this.pos.x, nextFlyZ, this.pos.y, flyObs, true)) {
            this.pos.z = nextFlyZ;
          }
        }
      }
      let nextFlyY = this.pos.y + this.vel.y * dt;
      if (this.vel.y < 0 && this.tmpSolidObstacles.length > 0) {
        const downDist = 0.5 + (this.pos.y - nextFlyY) + 0.12;
        this.rayOrigin.set(this.pos.x, this.pos.y + 0.5, this.pos.z);
        this.rayDir.set(0, -1, 0);
        this.obstacleRaycaster.set(this.rayOrigin, this.rayDir);
        this.obstacleRaycaster.near = 0.02;
        this.obstacleRaycaster.far = downDist;
        const downHits = this.obstacleRaycaster.intersectObjects(this.tmpSolidObstacles, false);
        if (downHits.length > 0) {
          const floorY = downHits[0].point.y + 0.12;
          if (nextFlyY < floorY) {
            nextFlyY = floorY;
            this.vel.y = 0;
          }
        }
      }
      this.pos.y = nextFlyY;

      const surfaceY = this.getCombinedSurfaceHeight(this.pos.x, this.pos.z, this.pos.y);
      if (surfaceY > -50 && this.pos.y <= surfaceY + 0.65) {
        this.pos.y = surfaceY + 0.6;
        if (this.vel.y < 0) this.vel.y = 0;
        // Chỉ tự động tiếp đất khi giữ nút hạ độ cao lúc đang đứng yên (không giữ WASD)
        const hasHorizInput = Math.hypot(inputVec.x, inputVec.z) > 0.1;
        if (isDescending && !hasHorizInput) {
          this.landTimer += dt;
          if (this.landTimer > 0.3) {
            this.landTimer = 0;
            this.toggleFlight(false);
          }
        } else {
          this.landTimer = 0;
        }
      } else {
        this.landTimer = 0;
      }
      this.pos.y = THREE.MathUtils.clamp(this.pos.y, -12, 42);
    } else {
      // Ở trạng thái đi bộ dưới đất
      this.flyingSwordMesh.visible = false;

      // Nhảy thường khi đi bộ (chỉ nhảy 1 lần mỗi khi nhấn Space lúc đang đứng trên mặt đất)
      const jumpPressed = isJumping && !this.wasJumping;
      this.wasJumping = isJumping;
      if (jumpPressed && this.isGrounded) {
        this.triggerGroundJump();
      }

      const rawNextX = this.pos.x + this.vel.x * dt;
      const rawNextZ = this.pos.z + this.vel.z * dt;

      const stepRes = this.resolveWalkableStep(rawNextX, rawNextZ);
      const movedDist = Math.hypot(stepRes.x - this.pos.x, stepRes.z - this.pos.z);

      if (this.moveTarget && stepRes.blocked && movedDist < 0.005) {
        this.moveBlockedTimer += dt;
        if (this.moveBlockedTimer > 0.45) {
          this.moveTarget = null;
          this.moveBlockedTimer = 0;
          this.vel.x = 0;
          this.vel.z = 0;
        }
      } else {
        this.moveBlockedTimer = 0;
      }

      this.pos.x = stepRes.x;
      this.pos.z = stepRes.z;

      const nextSurface = this.getCombinedSurfaceHeight(this.pos.x, this.pos.z, this.pos.y);

      if (this.isGrounded) {
        if (nextSurface > -50) {
          if (nextSurface - this.pos.y <= this.MAX_STEP_HEIGHT) {
            this.pos.y = nextSurface;
          }
          this.vel.y = 0;
        } else {
          this.isGrounded = false;
        }
      } else {
        const prevY = this.pos.y;
        this.vel.y -= 15.5 * dt;
        this.pos.y += this.vel.y * dt;

        if (nextSurface > -50 && this.pos.y <= nextSurface) {
          if (prevY >= nextSurface - this.MAX_STEP_HEIGHT || this.vel.y <= 0) {
            this.pos.y = nextSurface;
            this.vel.y = 0;
            this.isGrounded = true;
            this.isAirborneJump = false;
          } else {
            this.vel.y = Math.min(0, this.vel.y);
          }
        } else if (nextSurface < -50 && this.pos.y < -6.5) {
          this.isAirborneJump = false;
          if (this.canFlyProvider && this.canFlyProvider()) {
            this.toggleFlight(true);
          } else if (this.pos.y < -12.0) {
            this.vel.set(0, 0, 0);
            eventBus.emit('player:fell_into_abyss');
          }
        }
      }

      // Quản lý animation đi bộ dưới đất (chỉ chuyển đổi khi không trong chiêu Quyền/Cước/Ngồi)
      const hSpd = Math.hypot(this.vel.x, this.vel.z);
      if (!this.isAttacking && !this.isKicking && !this.isTransitioningSit && !this.isPlayingJumpAnim) {
        if (!this.isGrounded && this.isAirborneJump) {
          if (
            this.currentActionName !== 'Jump' &&
            this.currentActionName !== 'JumpIdle' &&
            this.currentActionName !== 'JumpWalk' &&
            this.currentActionName !== 'JumpRun'
          ) {
            this.playAnimation(this.pickJumpActionName(), 0.12);
          }
        } else {
          if (hSpd < 0.25) {
            this.playAnimation('Idle1', 0.25);
          } else {
            const isRunning = isShift || hSpd > 3.2;
            if (isRunning) {
              this.playAnimation('Run', 0.2);
              if (this.actions['Run']) {
                this.actions['Run'].timeScale = THREE.MathUtils.clamp(hSpd / 4.2, 0.9, 1.25);
              }
            } else {
              this.playAnimation('Walk', 0.2);
              if (this.actions['Walk']) {
                this.actions['Walk'].timeScale = THREE.MathUtils.clamp(hSpd / 1.65, 0.85, 1.15);
              }
            }
          }
        }
      }
    }

    // Giới hạn vùng bay & di chuyển quanh quần đảo chính (mở rộng ra ngoài mép các đảo ~30m)
    const clampedX = THREE.MathUtils.clamp(this.pos.x, -145, 115);
    const clampedZ = THREE.MathUtils.clamp(this.pos.z, -180, 120);
    if ((clampedX !== this.pos.x || clampedZ !== this.pos.z) && this.isFlying) {
      eventBus.emit('ui:show_banner', '✦ Kết giới Vân Hải: Chỉ có thể ngự kiếm quanh khu vực các đảo chính!');
    }
    this.pos.x = clampedX;
    this.pos.z = clampedZ;

    const hSpd = Math.hypot(this.vel.x, this.vel.z);

    // Xoay nhân vật theo hướng di chuyển (chỉ xoay khi không đang tung đòn quyền/cước)
    let dYaw = 0;
    if (this.isFirstPerson) {
      this.yaw = camYaw + Math.PI;
    } else if (hSpd > 0.35 && !this.isAttacking && !this.isKicking) {
      const targetYaw = Math.atan2(this.vel.x, this.vel.z);
      dYaw = ((targetYaw - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      this.yaw += dYaw * (1 - Math.exp(-12 * dt));
    }
    const targetBank = (this.isFlying || this.takeOffTimer > 0) ? THREE.MathUtils.clamp(-dYaw * 0.45, -0.42, 0.42) : 0;
    this.bankRoll += (targetBank - this.bankRoll) * (1 - Math.exp(-8 * dt));

    // Hiệu ứng nhấp nhô nhẹ chỉ khi bay ngự kiếm
    const bob = this.isFlying ? Math.sin(elapsed * 3.8) * 0.12 : 0;

    this.root.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    this.root.rotation.y = this.yaw;
    this.body.rotation.z = this.bankRoll;

    // Cập nhật vị trí, kích thước và độ mờ của bóng tiếp xúc dưới chân nhân vật
    if (this.groundShadowMesh && this.groundShadowMat) {
      const surfaceY = this.isGrounded
        ? this.pos.y
        : this.getCombinedSurfaceHeight(this.pos.x, this.pos.z, this.pos.y);
      const heightAboveGround = Math.max(0, (this.pos.y + bob) - surfaceY);
      if (surfaceY <= -50 || heightAboveGround > 9.0) {
        this.groundShadowMesh.visible = false;
      } else {
        this.groundShadowMesh.visible = true;
        this.groundShadowMesh.position.y = surfaceY - (this.pos.y + bob) + 0.025;
        const s = THREE.MathUtils.clamp(1.0 - heightAboveGround * 0.075, 0.35, 1.0) * (this.isSitting ? 1.15 : 1.0);
        this.groundShadowMesh.scale.set(s, s, 1);
        this.groundShadowMat.opacity = THREE.MathUtils.clamp(0.48 * (1.0 - heightAboveGround * 0.11), 0.0, 0.48);
      }
    }

    // Ở góc nhìn thứ nhất, thu nhỏ xương đầu để không che camera trong khi vẫn thấy rõ tay chân
    if (this.headBone) {
      if (this.isFirstPerson) {
        this.headBone.scale.setScalar(0.0001);
      } else {
        this.headBone.scale.copy(this.headBoneBaseScale);
      }
    }
  }

  /**
   * Kích hoạt hoặc hủy ngự kiếm phi hành
   * Khi kích hoạt: bật nhảy Jumping trong 0.42s rồi chuyển sang Riding
   */
  public toggleFlight(fly?: boolean): void {
    const targetFly = fly !== undefined ? fly : !this.isFlying;
    if (targetFly) {
      if (!this.isFlying && this.takeOffTimer <= 0) {
        this.takeOffTimer = 0.65;
        this.vel.y = 9.5;
        this.isGrounded = false;
        this.isAirborneJump = false;
        this.playDirectAction(this.actions['RidingLeap'] ? 'RidingLeap' : 'Jump', 0.12);
        this.flyingSwordMesh.visible = true;
        eventBus.emit('player:flight_state', true);
        eventBus.emit('ui:show_banner', '✦ Bật nhảy khởi động Ngự Kiếm Phi Hành...');
      }
    } else {
      this.isFlying = false;
      this.takeOffTimer = 0;
      this.landTimer = 0;
      this.flyingSwordMesh.visible = false;
      eventBus.emit('player:flight_state', false);
      eventBus.emit('ui:show_banner', '✦ Đã thu kiếm, trở lại bộ hành.');
    }
  }
}
