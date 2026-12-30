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
import type { QuarksVfxSystem } from '../core/QuarksVfxSystem.js';
import { PLAYER_SKIN_TEXTURES, SkinTextureOption, getCharacterModel } from '../data/characterCatalog.js';

export { PLAYER_SKIN_TEXTURES, type SkinTextureOption };

export class PlayerEntity {
  public root = new THREE.Group();
  public body = new THREE.Group();
  public characterModel: THREE.Object3D | null = null;
  public mixer: THREE.AnimationMixer | null = null;
  public actions: Record<string, THREE.AnimationAction> = {};
  public currentActionName: string = '';
  public isModelLoaded = false;
  public selectedModelId: string = 'nam_pham_nhan';
  public selectedSkinTexture: string = 'texture1';
  private appliedSkinTexture: THREE.Texture | null = null;
  private headBone: THREE.Bone | null = null;
  private headBoneBaseScale = new THREE.Vector3(1, 1, 1);
  private rightArmBone: THREE.Bone | null = null;
  private rightForeArmBone: THREE.Bone | null = null;
  private rightHandBone: THREE.Bone | null = null;
  private leftArmBone: THREE.Bone | null = null;
  private leftForeArmBone: THREE.Bone | null = null;
  private leftHandBone: THREE.Bone | null = null;
  private leftFootBone: THREE.Bone | null = null;
  private rightFootBone: THREE.Bone | null = null;
  private leftToeBone: THREE.Bone | null = null;
  private rightToeBone: THREE.Bone | null = null;
  public introHandBlend = 0;
  private introHandVisual = 0;
  private introHandTime = 0;
  public isPlayingAwakening = false;
  public isDying = false;
  public diveRollTimer = 0;
  private diveRollDuration = 0;
  public dodgeRightTimer = 0;
  private dodgeRightDuration = 0;
  public dodgeLeftTimer = 0;
  private dodgeLeftDuration = 0;
  public isSwordDrawn = false;
  public isSwordCrouching = false;
  public swordGuardDurability = 300;
  public readonly swordGuardMaxDurability = 300;
  private frontShieldMesh: THREE.Mesh | null = null;
  private frontShieldMat: THREE.MeshBasicMaterial | null = null;
  private frontShieldRippleMesh: THREE.Mesh | null = null;
  private frontShieldRippleMat: THREE.MeshBasicMaterial | null = null;
  private frontShieldFormProgress = 1;
  private frontShieldRippleTimer = 0;
  private frontShieldFlash = 0;
  private headLookDirTmp = new THREE.Vector3();
  private headWorldQuatTmp = new THREE.Quaternion();
  private rootWorldQuatTmp = new THREE.Quaternion();
  private headRestLocalForward = new THREE.Vector3(0, 0, 1);
  private headBaseQuatInRoot = new THREE.Quaternion();
  private hasHeadRestQuat = false;
  private teaCupGroup: THREE.Group | null = null;
  private teaSteamWisps: THREE.Mesh[] = [];
  private teaCupWorldScaleNormalized = false;
  private lastTeaCupShown = false;
  private handSwordGroup: THREE.Group | null = null;
  private handSwordModel: THREE.Object3D | null = null;
  private currentHandSwordPath: string | null = null;
  private handSwordLoadingPath: string | null = null;
  private handSwordWorldScaleNormalized = false;
  public teaAction: 'none' | 'drinking' | 'pouring' | 'thumbs_up' | 'clap' = 'none';
  private teaActionTimer = 0;
  public teaAutoDrink = false;
  private teaAutoCooldown = 3.2;
  private teaSipRewarded = false;
  private teaPourRewarded = false;
  public teaPourBuff = false;
  private teaArmBlend = 0;
  private teaSteamPhase = 0;
  private loadModelPromise: Promise<void> | null = null;
  private prevStepPhase = -1;
  private lastStepAction = '';

  // Đánh thường tia phép 3 giai đoạn (Nữ Kiếm Khách — Standing_1H_Magic_Attack_01)
  private magicAtkReleaseCb: ((origin: THREE.Vector3, dir: THREE.Vector3) => void) | null = null;
  private magicAtkReleased = false;
  private magicAtkChargeGroup: THREE.Group | null = null;
  private magicAtkOrbMesh: THREE.Mesh | null = null;
  private magicAtkRingMesh: THREE.Mesh | null = null;
  private magicAtkMotes: THREE.Mesh[] = [];
  private magicAtkShockMesh: THREE.Mesh | null = null;
  private magicAtkShockTimer = 0;
  private maleSkill1ImpactCb: ((impactPos: THREE.Vector3) => void) | null = null;
  private maleSkill1Triggered = false;
  private maleS1CircleMesh: THREE.Mesh | null = null;
  private maleS1CircleMat: THREE.MeshBasicMaterial | null = null;
  private maleS1Ring1: THREE.Mesh | null = null;
  private maleS1Ring1Mat: THREE.MeshBasicMaterial | null = null;
  private maleS1Ring2: THREE.Mesh | null = null;
  private maleS1Ring2Mat: THREE.MeshBasicMaterial | null = null;
  private maleS1ShockTimer = 0;
  private quarksVfx: QuarksVfxSystem | null = null;

  public setQuarksVfx(sys: QuarksVfxSystem): void {
    this.quarksVfx = sys;
  }

  // Thanh phi kiếm ngự hành xuất hiện dưới chân khi cưỡi kiếm bay
  public flyingSwordMesh = new THREE.Group();
  private proceduralFlyingSword = new THREE.Group();
  private equippedFlyingSword: THREE.Object3D | null = null;
  private swordAuraRing: THREE.Mesh | null = null;
  private swordAuraRingMat: THREE.MeshBasicMaterial | null = null;
  private swordEdgeWisps: THREE.Mesh[] = [];
  private swordEdgeWispMats: THREE.MeshBasicMaterial[] = [];
  private swordPommelAnchor = new THREE.Object3D();
  private swordPosSmoothed = new THREE.Vector3(0.03, 0.04, 0.01);
  private swordYawSmoothed = 0.26;
  private ridingSwordBaseYaw = 0.26;
  private ridingBodyYawOffset = 0;
  private bodyYawOffsetVisual = 0;
  private swordFootTmpL = new THREE.Vector3();
  private swordFootTmpR = new THREE.Vector3();
  private swordToeTmpL = new THREE.Vector3();
  private swordToeTmpR = new THREE.Vector3();
  private swordFxTime = 0;

  // Dải sợi linh khí bay lượn 3D trong không gian thế giới xuất phát từ chóp chuôi kiếm (giống phim tu tiên)
  private swordTrailGroup = new THREE.Group();
  private swordTrailAttached = false;
  private readonly TRAIL_SEGMENTS = 36;
  private trailPoints: THREE.Vector3[] = [];
  private trailAges: number[] = [];
  private trailSampleTimer = 0;
  private trailRibbons: {
    mesh: THREE.Mesh;
    posAttr: THREE.BufferAttribute;
    colAttr: THREE.BufferAttribute;
    baseWidth: number;
    waveAmp: number;
    waveFreq: number;
    phase: number;
    color: THREE.Color;
    vertOffset: number;
  }[] = [];
  private trailMotes: THREE.Points | null = null;
  private trailMotePos: THREE.BufferAttribute | null = null;
  private trailMoteCol: THREE.BufferAttribute | null = null;
  private readonly MOTE_COUNT = 28;
  private moteData: { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number }[] = [];
  private moteSpawnTimer = 0;
  private tmpPommelWorld = new THREE.Vector3();
  private tmpSwordDirWorld = new THREE.Vector3();
  private tmpRibbonTan = new THREE.Vector3();
  private tmpRibbonSide = new THREE.Vector3();
  private tmpRibbonUp = new THREE.Vector3(0, 1, 0);
  private tmpRibbonCenter = new THREE.Vector3();
  private tmpCharFootL = new THREE.Vector3();
  private tmpCharFootR = new THREE.Vector3();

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

  // Trạng thái cất cánh nhảy lên Jumping_ride trước khi chuyển sang Riding
  public takeOffTimer = 0;
  private takeOffDuration = 1.65;
  private takeOffStartY = 0;
  private takeOffHoverLift = 1.35;
  private readonly takeOffTimeScale = 1.15;
  // Trạng thái nhảy xuống khỏi kiếm khi ngừng bay (Dismount_Jump.glb)
  public dismountTimer = 0;
  private dismountDuration = 1.9;
  private dismountStartY = 0;
  private dismountTargetY = 0;
  private readonly dismountTimeScale = 1.10;
  public landTimer = 0;
  private wasJumping = false;
  private isAirborneJump = false;
  private isPlayingJumpAnim = false;
  private lastJumpAtMs = 0;

  // Hiệu ứng cung ánh sáng tụ quang & trạng thái NHẤN GIỮ KÉO CUNG -> THẢ TAY MỚI BẮN (Xích Quang Tiễn)
  private lightBeamChargeGroup: THREE.Group | null = null;
  private lightBeamChargeSprite: THREE.Sprite | null = null;
  private lightBeamChargeMat: THREE.SpriteMaterial | null = null;
  private lightBeamBowArc: THREE.Mesh | null = null;
  private lightBeamBowArcMat: THREE.MeshBasicMaterial | null = null;
  private lightBeamString: THREE.Line | null = null;
  private lightBeamStringAttr: THREE.BufferAttribute | null = null;
  private lightBeamArrowLine: THREE.Line | null = null;
  private lightBeamArrowAttr: THREE.BufferAttribute | null = null;
  private lightBeamCastTimer = 0;
  private lightBeamCastDuration = 0;
  private lightBeamReleaseAt = 0;
  private lightBeamReleased = false;
  public isHoldingBow = false;
  public bowChargeLevel = 0;
  private bowChargeElapsed = 0;
  private readonly bowMaxChargeTime = 1.55;
  private lightBeamActionKey: 'Skill1' | 'Skill1Upper' = 'Skill1';
  private lightBeamReleaseCb: ((origin: THREE.Vector3, dir: THREE.Vector3, charge: number) => void) | null = null;
  private lightBeamIsUpper = false;
  private readonly lightBeamTimeScale = 1.95;
  // Đồng bộ 3 nhịp vung lưỡi liềm kiếm khí chuẩn theo đúng frame trong Skill_2_SwordCombo.glb
  private swordComboTriggeredMask = 0;
  private swordComboSlashCb: ((index: number, origin: THREE.Vector3) => void) | null = null;
  private lightBeamAimYawOffset = 0;
  private tmpLhWorld = new THREE.Vector3();
  private tmpRhWorld = new THREE.Vector3();
  private tmpLhInRoot = new THREE.Vector3();
  private tmpRhInRoot = new THREE.Vector3();
  private tmpBowDir = new THREE.Vector3();
  private tmpBowTop = new THREE.Vector3();
  private tmpBowBot = new THREE.Vector3();
  private tmpBowOrigin = new THREE.Vector3();
  private bowAimTargetWorld: THREE.Vector3 | null = null;

  public setBowAimTarget(worldPoint: THREE.Vector3 | null): void {
    if (!worldPoint) {
      this.bowAimTargetWorld = null;
      return;
    }
    if (!this.bowAimTargetWorld) {
      this.bowAimTargetWorld = worldPoint.clone();
    } else {
      this.bowAimTargetWorld.copy(worldPoint);
    }
  }

  // Trạng thái hành động quyền cước & tọa đàm thưởng trà
  public isAttacking = false;
  public attackTimer = 0;
  public isKicking = false;
  public kickTimer = 0;
  public isSitting = false;
  public isTransitioningSit = false;
  public sitTransitionTimer = 0;
  public currentSeat: (TeaSeatDef & { chairId?: string }) | null = null;

  // Tọa độ khởi tạo: Xuất phát tại Nghênh Tiên Sơn Môn (y = -3.5 + 0.28 = -3.22m, z = 62.0m)
  // yaw = Math.PI: Hướng nhìn về hướng Bắc thẳng vào Cổng Tam Quan và Cầu dẫn vào Tông môn
  public pos = new THREE.Vector3(0, -3.22, 74.0);
  public vel = new THREE.Vector3(0, 0, 0);
  public yaw = Math.PI;
  public bankRoll = 0;
  public isFlying = false;
  public isGrounded = true;
  // Năng lượng phi tốc (Shift khi ngự kiếm): hết sẽ tự hạ tốc bay chậm & đợi hồi >= 35% mới tăng tốc lại được
  public flightEnergy = 100;
  public readonly maxFlightEnergy = 100;
  public isFlightBoostExhausted = false;
  public isFlightBoosting = false;
  private readonly flightEnergyDrainPerSec = 25;
  private readonly flightEnergyRegenAirPerSec = 16;
  private readonly flightEnergyRegenGroundPerSec = 30;
  private readonly flightEnergyRecoverThreshold = 35;
  private lastCanDismountJump = false;
  private readonly dismountJumpMaxHeight = 5.5;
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
  private steerHoldTimer = 0;
  private heldSteerAngle = 0;
  private smoothedSteer = { x: 0, z: 0, init: false };
  private autoRunActive = false;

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

    // Xoay thanh kiếm gỗ/xanh fallback nằm phẳng ngang dọc trục +X (nhỏ gọn 1.38m) cho đồng nhất với kiếm GLB
    this.proceduralFlyingSword.add(blade, coreGlow, guard, hilt);
    this.proceduralFlyingSword.rotation.y = Math.PI * 0.5;
    this.proceduralFlyingSword.scale.setScalar(0.68);
    this.flyingSwordMesh.add(this.proceduralFlyingSword);

    // Điểm neo chóp chuôi/đuôi kiếm (nơi phát ra dải sợi linh khí bay lượn)
    this.swordPommelAnchor.position.set(-0.72, 0.0, 0.0);
    this.flyingSwordMesh.add(this.swordPommelAnchor);

    // 2 sợi kiếm khí mỏng ôm sát dọc 2 cạnh lưỡi kiếm (tạo chiều sâu mềm, tuyệt đối KHÔNG có viền hộp chữ nhật)
    const wispCanvas = document.createElement('canvas');
    wispCanvas.width = 256;
    wispCanvas.height = 32;
    const wctx = wispCanvas.getContext('2d')!;
    const wgrad = wctx.createLinearGradient(0, 0, 256, 0);
    wgrad.addColorStop(0.0, 'rgba(103, 232, 249, 0.0)');
    wgrad.addColorStop(0.25, 'rgba(165, 243, 252, 0.55)');
    wgrad.addColorStop(0.75, 'rgba(224, 242, 254, 0.72)');
    wgrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    wctx.fillStyle = wgrad;
    wctx.fillRect(0, 0, 256, 32);
    // Feather top/bottom smoothly to zero so no hard border is ever visible
    wctx.globalCompositeOperation = 'destination-in';
    const wvgrad = wctx.createLinearGradient(0, 0, 0, 32);
    wvgrad.addColorStop(0.0, 'rgba(0,0,0,0)');
    wvgrad.addColorStop(0.5, 'rgba(0,0,0,1)');
    wvgrad.addColorStop(1.0, 'rgba(0,0,0,0)');
    wctx.fillStyle = wvgrad;
    wctx.fillRect(0, 0, 256, 32);
    const wispTex = new THREE.CanvasTexture(wispCanvas);

    this.swordEdgeWisps = [];
    this.swordEdgeWispMats = [];
    for (const side of [-1, 1]) {
      const mat = new THREE.MeshBasicMaterial({
        map: wispTex,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const wisp = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.14), mat);
      wisp.rotation.x = -Math.PI * 0.5;
      wisp.position.set(0.04, 0.005, side * 0.048);
      this.flyingSwordMesh.add(wisp);
      this.swordEdgeWisps.push(wisp);
      this.swordEdgeWispMats.push(mat);
    }

    // Vòng sóng linh khí CHỈ bùng nở khi triệu hồi kiếm sau lưng & khi chân đáp lên kiếm (ẩn khi đang bay)
    const ringCanvas = document.createElement('canvas');
    ringCanvas.width = 128;
    ringCanvas.height = 128;
    const rctx = ringCanvas.getContext('2d')!;
    rctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
    rctx.lineWidth = 4;
    rctx.beginPath();
    rctx.arc(64, 64, 52, 0, Math.PI * 2);
    rctx.stroke();
    rctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    rctx.lineWidth = 1.5;
    rctx.beginPath();
    rctx.arc(64, 64, 44, 0, Math.PI * 2);
    rctx.stroke();
    const ringTex = new THREE.CanvasTexture(ringCanvas);

    this.swordAuraRingMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.swordAuraRing = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this.swordAuraRingMat);
    this.swordAuraRing.rotation.x = -Math.PI * 0.5;
    this.swordAuraRing.position.y = 0.01;
    this.flyingSwordMesh.add(this.swordAuraRing);

    // === KHỞI TẠO DẢI SỢI LINH KHÍ MẢNH 3D TRONG KHÔNG GIAN THẾ GIỚI ===
    this.swordTrailGroup.name = 'PlayerSwordSpiritTrail';
    this.swordTrailGroup.frustumCulled = false;
    this.trailPoints = [];
    this.trailAges = [];
    for (let i = 0; i < this.TRAIL_SEGMENTS; i++) {
      this.trailPoints.push(new THREE.Vector3());
      this.trailAges.push(999);
    }

    const ribbonSpecs = [
      { baseWidth: 0.052, waveAmp: 0.025, waveFreq: 5.5, phase: 0.0, color: 0xe0fbff, vertOffset: 0.0 },
      { baseWidth: 0.072, waveAmp: 0.14,  waveFreq: 3.4, phase: 0.4, color: 0x67e8f9, vertOffset: 0.03 },
      { baseWidth: 0.048, waveAmp: 0.18,  waveFreq: 4.1, phase: 2.6, color: 0xa5f3fc, vertOffset: -0.02 },
      { baseWidth: 0.032, waveAmp: 0.24,  waveFreq: 2.8, phase: 4.3, color: 0xffffff, vertOffset: 0.05 }
    ];
    this.trailRibbons = [];
    for (const spec of ribbonSpecs) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(this.TRAIL_SEGMENTS * 2 * 3);
      const colors = new Float32Array(this.TRAIL_SEGMENTS * 2 * 3);
      const indices: number[] = [];
      for (let i = 0; i < this.TRAIL_SEGMENTS - 1; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setIndex(indices);
      const mat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.swordTrailGroup.add(mesh);
      this.trailRibbons.push({
        mesh,
        posAttr: geo.getAttribute('position') as THREE.BufferAttribute,
        colAttr: geo.getAttribute('color') as THREE.BufferAttribute,
        baseWidth: spec.baseWidth,
        waveAmp: spec.waveAmp,
        waveFreq: spec.waveFreq,
        phase: spec.phase,
        color: new THREE.Color(spec.color),
        vertOffset: spec.vertOffset
      });
    }

    // Hạt tinh linh mảnh lấp lánh trôi ra sau đuôi kiếm và tự tan biến
    const moteCanvas = document.createElement('canvas');
    moteCanvas.width = 32;
    moteCanvas.height = 32;
    const mctx = moteCanvas.getContext('2d')!;
    const mgrad = mctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    mgrad.addColorStop(0.0, 'rgba(255,255,255,1)');
    mgrad.addColorStop(0.35, 'rgba(165,243,252,0.85)');
    mgrad.addColorStop(1.0, 'rgba(56,189,248,0)');
    mctx.fillStyle = mgrad;
    mctx.fillRect(0, 0, 32, 32);
    const moteTex = new THREE.CanvasTexture(moteCanvas);

    const motePosArr = new Float32Array(this.MOTE_COUNT * 3);
    const moteColArr = new Float32Array(this.MOTE_COUNT * 3);
    const moteGeo = new THREE.BufferGeometry();
    this.trailMotePos = new THREE.BufferAttribute(motePosArr, 3);
    this.trailMoteCol = new THREE.BufferAttribute(moteColArr, 3);
    moteGeo.setAttribute('position', this.trailMotePos);
    moteGeo.setAttribute('color', this.trailMoteCol);
    const moteMat = new THREE.PointsMaterial({
      map: moteTex,
      size: 0.14,
      transparent: true,
      opacity: 0.9,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    this.trailMotes = new THREE.Points(moteGeo, moteMat);
    this.trailMotes.frustumCulled = false;
    this.swordTrailGroup.add(this.trailMotes);
    this.moteData = Array.from({ length: this.MOTE_COUNT }, () => ({
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 99, life: 1
    }));

    // Đặt thanh kiếm ngay dưới lòng 2 bàn chân (y = 0.035)
    this.flyingSwordMesh.position.set(0.03, 0.035, 0.01);
    this.flyingSwordMesh.rotation.set(0, 0.26, 0);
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
   * Đổi mô hình nhân vật (modelId) và skin texture tương ứng
   */
  public async setCharacterModel(modelId?: string, skinIdOrPath?: string): Promise<void> {
    const modelDef = getCharacterModel(modelId);
    const nextModelId = modelDef.id;
    const nextSkin = skinIdOrPath || modelDef.defaultSkinId;
    this.selectedSkinTexture = nextSkin;
    if (this.selectedModelId !== nextModelId) {
      this.selectedModelId = nextModelId;
      if (this.isModelLoaded) {
        this.isModelLoaded = false;
        this.loadModelPromise = null;
        await this.load3DCharacter();
        return;
      }
    }
    if (this.isModelLoaded) {
      await this.setSkinTexture(nextSkin);
    }
  }

  /**
   * Đổi skin texture cho nhân vật (hỗ trợ gọi trước hoặc sau khi nạp model 3D)
   */
  public async setSkinTexture(skinIdOrPath: string): Promise<void> {
    this.selectedSkinTexture = skinIdOrPath || 'texture1';
    if (!this.characterModel) return;

    const skinDef = PLAYER_SKIN_TEXTURES[this.selectedSkinTexture];
    if (skinDef && !skinDef.path) {
      // Model có sẵn texture PBR WebP gốc trong file GLB — giữ nguyên không ghi đè
      return;
    }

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
        // Không ghi đè skin texture nhân vật lên tách trà hoặc thanh kiếm trong tay
        let p: THREE.Object3D | null = child;
        while (p) {
          if ((this.teaCupGroup && p === this.teaCupGroup) || (this.handSwordGroup && p === this.handSwordGroup)) {
            return;
          }
          p = p.parent;
        }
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
    const modelDef = getCharacterModel(this.selectedModelId);
    const tPoseUrl = `${modelDef.basePath}t_pose/T-pose1.glb?v=${Date.now()}`;
    const actionPath = basePath + 'skeletal_structure_action/';
    const skillPath = basePath + 'skill/';
    const safeLoad = (url: string) =>
      safeLoadGltfCached(url, (err) => {
        console.warn(`[PlayerEntity] Bỏ qua file animation lỗi/rỗng: ${url}`, err);
      });

    try {
      console.log('[PlayerEntity] Đang tải mô hình T-Pose, khung xương hành động & skill...');
      const isNuKiemKhach = modelDef.id === 'nu_kiem_khach';
      const hasOwnIdle = isNuKiemKhach;
      const ownActionPath = `${modelDef.basePath}skeletal_structure_action/`;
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
        dismountJumpGltf,
        diveRollGltf,
        dodgeRightGltf,
        dodgeLeftGltf,
        basicMagicAtkGltf,
        standToSitGltf,
        standToSitGroundGltf,
        sitOnGroundGltf,
        sitGroundToStandGltf,
        sitToStandGltf,
        situpToIdleGltf,
        awakeningIntroGltf,
        teaDrinkGltf,
        teaThumbsUpGltf,
        teaClapGltf,
        withdrawSwordGltf,
        sheathSwordGltf,
        swordIdleGltf,
        swordWalkGltf,
        swordCrouchGltf,
        skill1Gltf,
        femaleSkill1Gltf,
        namSkill1CastGltf,
        femaleSkill2Gltf,
        femaleSkill3BlockGltf,
        femaleSkill3BlockIdleGltf,
        femaleHitReactBlockGltf,
        dyingGltf,
        skill2Gltf,
        skill3Gltf,
        skill4Gltf,
        skill5Gltf
      ] = await Promise.all([
        loadGltfCached(tPoseUrl),
        safeLoad((hasOwnIdle ? ownActionPath : actionPath) + 'Idel.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Ninja_Idle.glb?v=' + Date.now()),
        safeLoad((hasOwnIdle ? ownActionPath : actionPath) + 'Walking.glb?v=' + Date.now()),
        safeLoad((hasOwnIdle ? ownActionPath : actionPath) + 'Fast_Run.glb?v=' + Date.now()),
        safeLoad(actionPath + 'Jump_Runing.glb'),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Jump_Idle.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Jump_Walk.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Jump_Run.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Jumping_ride.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Idel_riding_leap.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Dismount_Jump.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Dive_Roll.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Dodge_Right.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Dodge_Left.glb?v=' + Date.now()),
        isNuKiemKhach ? safeLoad(`${modelDef.basePath}skill/Basic_Attack_Magic.glb?v=${Date.now()}`) : Promise.resolve(null),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Stand_To_Sit.glb?v=' + Date.now()),
        safeLoad((hasOwnIdle ? ownActionPath : actionPath) + 'Stand_To_Sit_Ground.glb?v=' + Date.now()),
        safeLoad((hasOwnIdle ? ownActionPath : actionPath) + 'Sit_On_Ground.glb' + (hasOwnIdle ? '?v=' + Date.now() : '')),
        safeLoad((hasOwnIdle ? ownActionPath : actionPath) + 'Sit_Ground_To_Stand.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Sit_To_Stand.glb?v=' + Date.now()),
        safeLoad(actionPath + 'Situp_To_Idle.glb'),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Awakening_Intro.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Tea_Drink.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Sitting_Thumbs_Up.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Sitting_Clap.glb?v=' + Date.now()),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Withdrawing_Sword.glb?v=' + Date.now()),
        isNuKiemKhach ? safeLoad(ownActionPath + 'Sheathing_Sword.glb?v=' + Date.now()) : Promise.resolve(null),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Sword_Idle.glb?v=' + Date.now()),
        isNuKiemKhach ? safeLoad(ownActionPath + 'Sword_Walk.glb?v=' + Date.now()) : Promise.resolve(null),
        isNuKiemKhach ? safeLoad(ownActionPath + 'Sword_Crouch.glb?v=' + Date.now()) : Promise.resolve(null),
        safeLoad(skillPath + 'Skill_1.glb'),
        isNuKiemKhach ? safeLoad(`${modelDef.basePath}skill/Skill_1_LightBeam.glb?v=${Date.now()}`) : Promise.resolve(null),
        !isNuKiemKhach ? safeLoad(`${modelDef.basePath}skill/Skill_1_SwordCast.glb?v=${Date.now()}`) : Promise.resolve(null),
        isNuKiemKhach ? safeLoad(`${modelDef.basePath}skill/Skill_2_SwordCombo.glb?v=${Date.now()}`) : Promise.resolve(null),
        isNuKiemKhach ? safeLoad(`${modelDef.basePath}skill/Skill_3_ShieldBlock.glb?v=${Date.now()}`) : Promise.resolve(null),
        isNuKiemKhach ? safeLoad(`${modelDef.basePath}skill/Skill_3_ShieldBlock_Idle.glb?v=${Date.now()}`) : Promise.resolve(null),
        safeLoad(`${modelDef.basePath}skill/Hit_React_Block.glb?v=${Date.now()}`),
        safeLoad((isNuKiemKhach ? ownActionPath : actionPath) + 'Walking_To_Dying.glb?v=' + Date.now()),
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
      this.rightArmBone = null;
      this.rightForeArmBone = null;
      this.rightHandBone = null;
      this.leftArmBone = null;
      this.leftForeArmBone = null;
      this.leftHandBone = null;
      this.leftFootBone = null;
      this.rightFootBone = null;
      this.leftToeBone = null;
      this.rightToeBone = null;
      this.teaCupWorldScaleNormalized = false;
      this.handSwordWorldScaleNormalized = false;
      characterScene.traverse((child) => {
        if ((child as THREE.Bone).isBone) {
          const n = child.name;
          if (!this.headBone && /head/i.test(n) && !/top|end/i.test(n)) {
            this.headBone = child as THREE.Bone;
            this.headBoneBaseScale.copy(child.scale);
          }
          if (!this.rightHandBone && /right.?hand|hand.?r/i.test(n) && !/thumb|index|middle|ring|pinky|end/i.test(n)) {
            this.rightHandBone = child as THREE.Bone;
          }
          if (!this.rightForeArmBone && /right.?fore.?arm|lower.?arm.?r/i.test(n)) {
            this.rightForeArmBone = child as THREE.Bone;
          }
          if (!this.rightArmBone && /right.?arm|upper.?arm.?r/i.test(n) && !/fore/i.test(n)) {
            this.rightArmBone = child as THREE.Bone;
          }
          if (!this.leftHandBone && /left.?hand|hand.?l/i.test(n) && !/thumb|index|middle|ring|pinky|end/i.test(n)) {
            this.leftHandBone = child as THREE.Bone;
          }
          if (!this.leftForeArmBone && /left.?fore.?arm|lower.?arm.?l/i.test(n)) {
            this.leftForeArmBone = child as THREE.Bone;
          }
          if (!this.leftArmBone && /left.?arm|upper.?arm.?l/i.test(n) && !/fore/i.test(n)) {
            this.leftArmBone = child as THREE.Bone;
          }
          if (!this.leftFootBone && /left.?foot|foot.?l/i.test(n)) {
            this.leftFootBone = child as THREE.Bone;
          }
          if (!this.rightFootBone && /right.?foot|foot.?r/i.test(n)) {
            this.rightFootBone = child as THREE.Bone;
          }
          if (!this.leftToeBone && /left.?toe.?base/i.test(n)) {
            this.leftToeBone = child as THREE.Bone;
          }
          if (!this.rightToeBone && /right.?toe.?base/i.test(n)) {
            this.rightToeBone = child as THREE.Bone;
          }
        }
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          const m = (child as THREE.Mesh).material;
          if (m) {
            const matSide = modelDef.id === 'nu_kiem_khach' ? THREE.DoubleSide : THREE.FrontSide;
            if (Array.isArray(m)) {
              m.forEach(mat => { mat.side = matSide; });
            } else {
              m.side = matSide;
            }
          }
        }
      });

      // Gắn chén trà sứ ngọc 3D vào bàn tay phải (mặc định ẩn, chỉ hiện khi uống/rót trà)
      if (this.rightHandBone) {
        this.teaCupGroup = this.buildTeaCupProp();
        this.teaCupGroup.visible = false;
        this.rightHandBone.add(this.teaCupGroup);

        // Gắn nhóm kiếm 3D vào bàn tay phải (mặc định ẩn, chỉ hiện khi rút/cầm kiếm)
        if (!this.handSwordGroup) {
          this.handSwordGroup = new THREE.Group();
        }
        this.handSwordGroup.visible = false;
        this.rightHandBone.add(this.handSwordGroup);
        this.handSwordWorldScaleNormalized = false;
        if (this.currentHandSwordPath && !this.handSwordModel) {
          void this.setEquippedSword(this.currentHandSwordPath);
        }
      }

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
            if (isNuKiemKhach) {
              // nu_kiem_khach dùng hệ trục Y-up: chỉ khử lệch ngang X/Z, giữ nguyên độ cao đứng Y!
              const standEndZ = values[lastIdx * 3 + 2];
              for (let i = 0; i < count; i++) {
                values[i * 3 + 0] -= standEndX;
                values[i * 3 + 2] -= standEndZ;
              }
            } else {
              const standEndY = values[lastIdx * 3 + 1];
              for (let i = 0; i < count; i++) {
                values[i * 3 + 0] -= standEndX;
                values[i * 3 + 1] -= standEndY;
              }
            }
          }
        }
      }

      this.mixer = new THREE.AnimationMixer(characterScene);

      const idleClip = this.extractPrimaryClip(idleGltf);
      const stripPosScale = (clip: THREE.AnimationClip | null): THREE.AnimationClip | null => {
        if (!clip || !isNuKiemKhach) return clip;
        const c = clip.clone();
        c.tracks = c.tracks.filter((t) => !t.name.endsWith('.position') && !t.name.endsWith('.scale'));
        return c;
      };
      const ninjaIdleClip = this.extractPrimaryClip(ninjaIdleGltf);
      const walkClip = this.extractPrimaryClip(walkGltf);
      const runClip = this.extractPrimaryClip(runGltf);
      const jumpClip = stripPosScale(this.extractPrimaryClip(jumpGltf));
      const jumpIdleClip = this.extractPrimaryClip(jumpIdleGltf);
      const jumpWalkClip = this.extractPrimaryClip(jumpWalkGltf);
      const jumpRunClip = this.extractPrimaryClip(jumpRunGltf);
      const rideLeapClip = this.extractPrimaryClip(rideLeapGltf);
      const rideIdleClip = this.extractPrimaryClip(rideIdleGltf);
      const dismountJumpClip = this.extractPrimaryClip(dismountJumpGltf);
      const diveRollClip = this.extractPrimaryClip(diveRollGltf);
      const dodgeRightClip = this.extractPrimaryClip(dodgeRightGltf);
      const dodgeLeftClip = this.extractPrimaryClip(dodgeLeftGltf);
      const standToSitClip = this.extractPrimaryClip(standToSitGltf);
      // Tách riêng phần thân dưới (Hips & chân) của StandToSit để làm lớp khóa vị trí khi phát TeaDrink 100% weight
      const standToSitLowerClip = standToSitClip ? standToSitClip.clone() : null;
      if (standToSitLowerClip) {
        standToSitLowerClip.tracks = standToSitLowerClip.tracks.filter((track) => {
          const n = track.name.toLowerCase();
          return n.includes('hips') || n.includes('upleg') || n.includes('leg') || n.includes('foot') || n.includes('toe');
        });
      }
      const standToSitGroundClip = this.extractPrimaryClip(standToSitGroundGltf);
      const sitOnGroundClip = this.extractPrimaryClip(sitOnGroundGltf);
      const sitGroundToStandClip = this.extractPrimaryClip(sitGroundToStandGltf);
      const situpToIdleClip = stripPosScale(this.extractPrimaryClip(situpToIdleGltf));
      const awakeningIntroClip = this.extractPrimaryClip(awakeningIntroGltf);
      const teaDrinkClipRaw = this.extractPrimaryClip(teaDrinkGltf);
      // CHỈ giữ lại track phần thân trên (Spine, Neck, Head, Shoulder, Arm, Hand, fingers) cho TeaDrink
      // Bỏ hoàn toàn Hips & chân để nhân vật luôn ngồi dính đúng trên ghế (không bị bay/lệch vị trí)!
      const teaDrinkClip = teaDrinkClipRaw ? teaDrinkClipRaw.clone() : null;
      if (teaDrinkClip) {
        teaDrinkClip.tracks = teaDrinkClip.tracks.filter((track) => {
          const n = track.name.toLowerCase();
          if (n.includes('hips') || n.includes('upleg') || n.includes('leg') || n.includes('foot') || n.includes('toe')) {
            return false;
          }
          return true;
        });
      }
      const teaThumbsUpClipRaw = this.extractPrimaryClip(teaThumbsUpGltf);
      const teaThumbsUpClip = teaThumbsUpClipRaw ? teaThumbsUpClipRaw.clone() : null;
      if (teaThumbsUpClip) {
        teaThumbsUpClip.tracks = teaThumbsUpClip.tracks.filter((track) => {
          const n = track.name.toLowerCase();
          if (n.includes('hips') || n.includes('upleg') || n.includes('leg') || n.includes('foot') || n.includes('toe')) {
            return false;
          }
          return true;
        });
      }
      const teaClapClipRaw = this.extractPrimaryClip(teaClapGltf);
      const teaClapClip = teaClapClipRaw ? teaClapClipRaw.clone() : null;
      if (teaClapClip) {
        teaClapClip.tracks = teaClapClip.tracks.filter((track) => {
          const n = track.name.toLowerCase();
          if (n.includes('hips') || n.includes('upleg') || n.includes('leg') || n.includes('foot') || n.includes('toe')) {
            return false;
          }
          return true;
        });
      }
      const withdrawSwordClip = this.extractPrimaryClip(withdrawSwordGltf);
      const sheathSwordClip = this.extractPrimaryClip(sheathSwordGltf);
      const swordIdleClip = this.extractPrimaryClip(swordIdleGltf);
      const swordWalkClip = this.extractPrimaryClip(swordWalkGltf);
      const swordCrouchClip = this.extractPrimaryClip(swordCrouchGltf);
      const skill1Clip = this.extractPrimaryClip(skill1Gltf);
      const basicMagicAtkClip = this.extractPrimaryClip(basicMagicAtkGltf);
      const femaleSkill1Clip = this.extractPrimaryClip(femaleSkill1Gltf);
      const namSkill1CastClip = this.extractPrimaryClip(namSkill1CastGltf);
      const femaleSkill2Clip = this.extractPrimaryClip(femaleSkill2Gltf);
      const femaleSkill3BlockClip = this.extractPrimaryClip(femaleSkill3BlockGltf);
      const femaleSkill3BlockIdleClip = this.extractPrimaryClip(femaleSkill3BlockIdleGltf);
      const femaleHitReactBlockClip = this.extractPrimaryClip(femaleHitReactBlockGltf);
      const dyingClip = this.extractPrimaryClip(dyingGltf);
      let femaleSkill1UpperClip: THREE.AnimationClip | null = null;
      if (femaleSkill1Clip) {
        femaleSkill1UpperClip = femaleSkill1Clip.clone();
        femaleSkill1UpperClip.tracks = femaleSkill1UpperClip.tracks.filter((track) => {
          const n = track.name.toLowerCase();
          return !n.includes('hips') && !n.includes('upleg') && !n.includes('leg') && !n.includes('foot') && !n.includes('toe');
        });
      }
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
        { name: 'RidingLeap', clip: rideLeapClip, loopOnce: true, clamp: true, timeScale: this.takeOffTimeScale },
        { name: 'Riding', clip: rideIdleClip || rideLeapClip },
        { name: 'DismountJump', clip: dismountJumpClip, loopOnce: true, clamp: true, timeScale: this.dismountTimeScale },
        { name: 'StandToSit', clip: standToSitClip, loopOnce: true, clamp: true, timeScale: 1.25 },
        { name: 'StandToSitLower', clip: standToSitLowerClip, loopOnce: true, clamp: true, timeScale: 1.25 },
        { name: 'StandToSitGround', clip: standToSitGroundClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'SitOnGround', clip: sitOnGroundClip, timeScale: 1.0 },
        { name: 'SitGroundToStand', clip: sitGroundToStandClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'SitToStand', clip: sitToStandClip, loopOnce: true, clamp: true, timeScale: 1.35 },
        { name: 'SitupToIdle', clip: situpToIdleClip, loopOnce: true, clamp: true, timeScale: 1.2 },
        { name: 'AwakeningIntro', clip: awakeningIntroClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'TeaDrink', clip: teaDrinkClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'TeaThumbsUp', clip: teaThumbsUpClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'TeaClap', clip: teaClapClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'WithdrawSword', clip: withdrawSwordClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'SheathSword', clip: sheathSwordClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        { name: 'SwordIdle', clip: swordIdleClip },
        { name: 'SwordWalk', clip: swordWalkClip },
        { name: 'SwordCrouch', clip: swordCrouchClip },
        { name: 'ShieldBlock', clip: femaleSkill3BlockClip, loopOnce: true, clamp: true, timeScale: 1.2 },
        { name: 'ShieldBlockIdle', clip: femaleSkill3BlockIdleClip, timeScale: 1.0 },
        { name: 'HitReactBlock', clip: femaleHitReactBlockClip, loopOnce: true, clamp: true, timeScale: isNuKiemKhach ? 1.05 : 0.85 },
        { name: 'DiveRoll', clip: diveRollClip, loopOnce: true, clamp: true, timeScale: 1.35 },
        { name: 'DodgeRight', clip: dodgeRightClip, loopOnce: true, clamp: true, timeScale: 1.35 },
        { name: 'DodgeLeft', clip: dodgeLeftClip, loopOnce: true, clamp: true, timeScale: 1.35 },
        { name: 'Dying', clip: dyingClip, loopOnce: true, clamp: true, timeScale: 1.0 },
        // Đánh thường [J] dùng Skill_1.glb; Skill 1 của Nữ Kiếm Khách dùng Skill_1_LightBeam.glb (cả đứng đất & thân trên khi bay!)
        { name: 'Attack', clip: isNuKiemKhach && basicMagicAtkClip ? basicMagicAtkClip : skill1Clip, loopOnce: true, clamp: true, timeScale: isNuKiemKhach && basicMagicAtkClip ? 1.35 : 1.45 },
        { name: 'Skill1', clip: isNuKiemKhach && femaleSkill1Clip ? femaleSkill1Clip : (!isNuKiemKhach && namSkill1CastClip ? namSkill1CastClip : skill2Clip), loopOnce: true, clamp: true, timeScale: isNuKiemKhach && femaleSkill1Clip ? this.lightBeamTimeScale : (!isNuKiemKhach && namSkill1CastClip ? 1.45 : 1.35) },
        { name: 'Skill1Upper', clip: femaleSkill1UpperClip, loopOnce: true, clamp: true, timeScale: this.lightBeamTimeScale },
        { name: 'Skill2', clip: isNuKiemKhach && femaleSkill2Clip ? femaleSkill2Clip : skill3Clip, loopOnce: true, clamp: true, timeScale: isNuKiemKhach && femaleSkill2Clip ? 0.82 : 1.35 },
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
          // Dọn StandToSitLower sau khi StandToSit đã hạ cánh mượt ở frame 54
          if (this.actions['StandToSitLower']) {
            this.actions['StandToSitLower'].setEffectiveWeight(0);
            this.actions['StandToSitLower'].stop();
          }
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
        } else if (action === this.actions['AwakeningIntro']) {
          this.isPlayingAwakening = false;
          this.playAnimation('Idle1', 0.35);
        } else if (action === this.actions['WithdrawSword']) {
          this.isSwordDrawn = true;
          if (this.actions['SwordIdle']) {
            this.playAnimation('SwordIdle', 0.2);
          } else {
            this.playAnimation('Idle1', 0.35);
          }
        } else if (action === this.actions['SheathSword']) {
          this.isSwordDrawn = false;
          this.playAnimation('Idle1', 0.25);
        } else if (action === this.actions['ShieldBlock']) {
          // Chuyển mượt từ bắt đầu giơ khiên -> giữ tư thế idel khiên khi người chơi vẫn đang đỡ!
          if (this.isSwordCrouching && this.actions['ShieldBlockIdle']) {
            this.playAnimation('ShieldBlockIdle', 0.16);
          }
        } else if (action === this.actions['HitReactBlock']) {
          if (this.isSwordCrouching && this.actions['ShieldBlockIdle']) {
            this.playAnimation('ShieldBlockIdle', 0.16);
          } else {
            this.playAnimation(this.isSwordDrawn && this.actions['SwordIdle'] ? 'SwordIdle' : 'Idle1', 0.22);
          }
        } else if (action === this.actions['TeaDrink']) {
          // Kết thúc uống trà: giữ StandToSitLower ở dưới cho tới khi StandToSit xong frame 48 -> 54
          // (tránh hổng weight Hips dù chỉ 1 frame gây nhảy đứng-ngồi!)
          this.teaAction = 'none';
          this.teaActionTimer = 0;
          this.teaSipRewarded = false;
          if (this.actions['StandToSit']) {
            const sitAct = this.actions['StandToSit'];
            const clipDur = sitAct.getClip().duration;
            sitAct.enabled = true;
            sitAct.loop = THREE.LoopOnce;
            sitAct.clampWhenFinished = true;
            sitAct.paused = false;
            sitAct.time = Math.max(0, clipDur * (48 / 54));
            sitAct.setEffectiveWeight(1);
            action.fadeOut(0.14);
          } else {
            action.setEffectiveWeight(0);
            action.stop();
          }
          if (this.currentActionName === 'TeaDrink') {
            this.currentActionName = 'StandToSit';
          }
          if (this.teaCupGroup) this.teaCupGroup.visible = false;
          if (this.lastTeaCupShown) {
            this.lastTeaCupShown = false;
            if (this.currentSeat?.chairId) {
              eventBus.emit('player:tea_cup_visibility', { chairId: this.currentSeat.chairId, visible: true });
            }
          }
          eventBus.emit('player:tea_table_state', {
            active: this.isSitting && Boolean(this.currentSeat),
            tableName: this.currentSeat?.tableName || 'Bàn Trà',
            autoDrink: this.teaAutoDrink,
            action: 'none'
          });
        } else if (action === this.actions['TeaThumbsUp'] || action === this.actions['TeaClap']) {
          this.teaAction = 'none';
          this.teaActionTimer = 0;
          if (this.actions['StandToSit']) {
            const sitAct = this.actions['StandToSit'];
            const clipDur = sitAct.getClip().duration;
            sitAct.enabled = true;
            sitAct.loop = THREE.LoopOnce;
            sitAct.clampWhenFinished = true;
            sitAct.paused = false;
            sitAct.time = Math.max(0, clipDur * (48 / 54));
            sitAct.setEffectiveWeight(1);
            action.fadeOut(0.18);
          } else {
            action.setEffectiveWeight(0);
            action.stop();
          }
          if (this.currentActionName === 'TeaThumbsUp' || this.currentActionName === 'TeaClap') {
            this.currentActionName = 'StandToSit';
          }
          eventBus.emit('player:tea_table_state', {
            active: this.isSitting && Boolean(this.currentSeat),
            tableName: this.currentSeat?.tableName || 'Bàn Trà',
            autoDrink: this.teaAutoDrink,
            action: 'none'
          });
        }
      });

      // Gắn nhân vật 3D vào body và áp skin texture đã chọn
      this.body.add(characterScene);
      this.characterModel = characterScene;
      this.isModelLoaded = true;
      eventBus.emit('player:model_changed', modelDef.id);
      await this.setSkinTexture(this.selectedSkinTexture);

      // Ghi lại hướng gốc của xương Head trong hệ tọa độ root để tính góc nhìn theo hoạt ảnh Blender
      if (this.headBone) {
        this.root.updateMatrixWorld(true);
        this.root.getWorldQuaternion(this.rootWorldQuatTmp);
        this.headBone.getWorldQuaternion(this.headWorldQuatTmp);
        this.headBaseQuatInRoot.copy(this.rootWorldQuatTmp).invert().multiply(this.headWorldQuatTmp);
        this.headRestLocalForward.set(0, 0, 1).applyQuaternion(this.headBaseQuatInRoot).normalize();
        this.hasHeadRestQuat = true;
      }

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
  public playAttack(onMagicRelease?: (origin: THREE.Vector3, dir: THREE.Vector3) => void): boolean {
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
    this.magicAtkReleaseCb = onMagicRelease ?? null;
    this.magicAtkReleased = false;
    this.playDirectAction(this.actions['Attack'] ? 'Attack' : 'Skill1', 0.12);
    return true;
  }

  private ensureMagicAtkVfx(): void {
    if (this.magicAtkChargeGroup) return;
    const grp = new THREE.Group();
    grp.visible = false;

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 14),
      new THREE.MeshBasicMaterial({
        color: 0xa5f3fc,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    grp.add(orb);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.22, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    grp.add(ring);

    const motes: THREE.Mesh[] = [];
    const mGeo = new THREE.SphereGeometry(0.025, 6, 6);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        mGeo,
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      grp.add(m);
      motes.push(m);
    }

    const shock = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.26, 28),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    shock.visible = false;

    this.scene.add(grp);
    this.scene.add(shock);
    this.magicAtkChargeGroup = grp;
    this.magicAtkOrbMesh = orb;
    this.magicAtkRingMesh = ring;
    this.magicAtkMotes = motes;
    this.magicAtkShockMesh = shock;
  }

  /**
   * Thi triển kỹ năng theo thứ tự 1 -> 5 (Skill_1..Skill_5)
   */
  /**
   * Thi triển Skill 1 "Xích Quang Tiễn" riêng cho Nữ Kiếm Khách:
   * - Khi đứng đất: phát toàn thân Skill1 (Skill_1_LightBeam.glb)
   * - Khi đang cưỡi kiếm bay: phát lớp thân trên Skill1Upper (2 chân vẫn đứng chắc trên thanh phi kiếm!)
   * - Tụ cầu ánh sáng đỏ hồng vàng kim ở bàn tay trái -> đến frame thả tay sẽ gọi onRelease để bắn luồng ánh sáng phép!
   */
  private ensureLightBeamBowVisuals(): void {
    if (this.lightBeamChargeGroup) return;
    const grp = new THREE.Group();
    grp.visible = false;
    grp.frustumCulled = false;

    const gc = document.createElement('canvas');
    gc.width = 128; gc.height = 128;
    const gctx = gc.getContext('2d')!;
    const gg = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    gg.addColorStop(0.0, 'rgba(255,255,255,1)');
    gg.addColorStop(0.28, 'rgba(254,240,138,0.92)');
    gg.addColorStop(0.6, 'rgba(251,113,133,0.48)');
    gg.addColorStop(1.0, 'rgba(225,29,72,0)');
    gctx.fillStyle = gg;
    gctx.fillRect(0, 0, 128, 128);
    const gTex = new THREE.CanvasTexture(gc);

    this.lightBeamChargeMat = new THREE.SpriteMaterial({
      map: gTex,
      color: 0xfff7ed,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.lightBeamChargeSprite = new THREE.Sprite(this.lightBeamChargeMat);
    this.lightBeamChargeSprite.scale.set(0.3, 0.3, 1);

    // Đặt tâm tay cầm cung B(0.5) = (0, 0, 0) trùng KHÍT lòng bàn tay!
    // Kiểm tra Bezier bậc 2: 0.25*(-0.22) + 0.5*(+0.22) + 0.25*(-0.22) = 0.000
    const bowCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, -0.52, -0.22),
      new THREE.Vector3(0, 0, 0.22),
      new THREE.Vector3(0, 0.52, -0.22)
    );
    this.lightBeamBowArcMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.lightBeamBowArc = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 22, 0.009, 8, false), this.lightBeamBowArcMat);

    const strGeo = new THREE.BufferGeometry();
    this.lightBeamStringAttr = new THREE.BufferAttribute(new Float32Array(3 * 3), 3);
    strGeo.setAttribute('position', this.lightBeamStringAttr);
    this.lightBeamString = new THREE.Line(
      strGeo,
      new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending })
    );

    const arrGeo = new THREE.BufferGeometry();
    this.lightBeamArrowAttr = new THREE.BufferAttribute(new Float32Array(2 * 3), 3);
    arrGeo.setAttribute('position', this.lightBeamArrowAttr);
    this.lightBeamArrowLine = new THREE.Line(
      arrGeo,
      new THREE.LineBasicMaterial({ color: 0xfff1f2, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending })
    );

    grp.add(this.lightBeamBowArc, this.lightBeamChargeSprite);
    this.lightBeamChargeGroup = grp;
    if (this.root.parent) {
      this.root.parent.add(grp, this.lightBeamString, this.lightBeamArrowLine);
    }
  }

  /**
   * Bắt đầu nhấn giữ nút/phím 1: nhân vật giương cung ánh sáng & DỪNG GIỮ ở tư thế kéo căng cho đến khi buông thả!
   */
  public beginFemaleLightBeamHold(): boolean {
    if (this.selectedModelId !== 'nu_kiem_khach') return false;
    if (this.isSitting || this.isTransitioningSit) return false;
    if (this.isHoldingBow) return true;

    const useUpper = this.isFlying && !!this.actions['Skill1Upper'];
    const actionKey: 'Skill1' | 'Skill1Upper' = useUpper ? 'Skill1Upper' : 'Skill1';
    const action = this.actions[actionKey];
    if (!action) return false;

    this.ensureLightBeamBowVisuals();
    const clipDur = action.getClip().duration;
    this.lightBeamCastDuration = clipDur / this.lightBeamTimeScale;
    this.lightBeamCastTimer = 0;
    this.lightBeamReleaseAt = clipDur * 0.72; // thời điểm trong clip (giây gốc)
    this.lightBeamReleased = false;
    this.isHoldingBow = true;
    this.bowChargeLevel = 0;
    this.bowChargeElapsed = 0;
    this.lightBeamIsUpper = useUpper;
    this.lightBeamActionKey = actionKey;
    this.lightBeamAimYawOffset = 0;

    if (useUpper) {
      action.reset();
      action.loop = THREE.LoopOnce;
      action.clampWhenFinished = true;
      action.paused = false;
      action.setEffectiveTimeScale(this.lightBeamTimeScale);
      action.setEffectiveWeight(1.0);
      action.fadeIn(0.12);
      action.play();
    } else {
      this.moveTarget = null;
      this.vel.set(0, 0, 0);
      this.isKicking = true;
      this.kickTimer = 99;
      action.reset();
      action.loop = THREE.LoopOnce;
      action.clampWhenFinished = true;
      action.paused = false;
      action.setEffectiveTimeScale(this.lightBeamTimeScale);
      action.setEffectiveWeight(1.0);
      const prev = this.actions[this.currentActionName];
      if (prev && prev !== action) prev.fadeOut(0.12);
      this.currentActionName = 'Skill1';
      action.fadeIn(0.12).play();
    }

    if (this.root.parent && this.lightBeamChargeGroup && this.lightBeamChargeGroup.parent !== this.root.parent) {
      this.root.parent.add(this.lightBeamChargeGroup, this.lightBeamString!, this.lightBeamArrowLine!);
    }
    if (this.lightBeamChargeGroup) this.lightBeamChargeGroup.visible = true;
    if (this.lightBeamString) this.lightBeamString.visible = true;
    if (this.lightBeamArrowLine) this.lightBeamArrowLine.visible = true;
    return true;
  }

  /**
   * Thả nút/phím 1: nhả dây cung, tiếp tục chạy animation thu chiêu và gọi callback bắn luồng ánh sáng theo lực tụ!
   */
  public releaseFemaleLightBeamHold(onRelease: (origin: THREE.Vector3, dir: THREE.Vector3, charge: number) => void): { released: boolean; charge: number } {
    if (!this.isHoldingBow) return { released: false, charge: 0 };
    const charge = THREE.MathUtils.clamp(this.bowChargeLevel, 0, 1);
    this.isHoldingBow = false;
    this.lightBeamReleased = true;

    // Tiếp tục phát phần follow-through & thu tay sau khi thả dây cung
    const action = this.actions[this.lightBeamActionKey];
    let remainSec = 0.42;
    if (action) {
      action.paused = false;
      action.setEffectiveTimeScale(this.lightBeamTimeScale * 1.1);
      const clipDur = action.getClip().duration;
      if (action.time < this.lightBeamReleaseAt) {
        action.time = this.lightBeamReleaseAt;
      }
      remainSec = Math.max(0.28, (clipDur - action.time) / (this.lightBeamTimeScale * 1.1));
    }
    this.lightBeamCastTimer = remainSec;
    this.lightBeamCastDuration = remainSec;
    if (!this.lightBeamIsUpper) {
      this.kickTimer = remainSec + 0.05;
    }

    // Gọi bắn ngay tại vị trí thực đầu mũi tên ánh sáng trước bàn tay trái
    this.root.updateMatrixWorld(true);
    if (this.leftHandBone) {
      this.leftHandBone.getWorldPosition(this.tmpLhWorld);
    } else {
      this.tmpLhWorld.set(this.pos.x + Math.sin(this.yaw) * 0.55, this.pos.y + 1.55, this.pos.z + Math.cos(this.yaw) * 0.55);
    }
    const aimDir = this.tmpBowDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();
    this.tmpBowOrigin.copy(this.tmpLhWorld);

    if (this.lightBeamString) this.lightBeamString.visible = false;
    if (this.lightBeamArrowLine) this.lightBeamArrowLine.visible = false;
    onRelease(this.tmpBowOrigin.clone(), aimDir.clone(), charge);
    return { released: true, charge };
  }

  public triggerFemaleLightBeamSkill(onRelease: (origin: THREE.Vector3, dir: THREE.Vector3, charge: number) => void): boolean {
    if (!this.beginFemaleLightBeamHold()) return false;
    this.bowChargeLevel = 0.45;
    this.releaseFemaleLightBeamHold(onRelease);
    return true;
  }

  public startFemaleSwordCombo(onSlash: (index: number, origin: THREE.Vector3) => void): void {
    this.swordComboTriggeredMask = 0;
    this.swordComboSlashCb = onSlash;
    this.playSkill(2);
  }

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
  public startMaleSwordCastSkill(onImpact: (impactPos: THREE.Vector3) => void): boolean {
    if (this.isSitting || this.isTransitioningSit) {
      eventBus.emit('ui:show_banner', '🍵 Đang tọa đàm thưởng trà! Hãy đứng dậy [X] trước khi xuất chiêu.');
      return false;
    }
    if (this.isFlying || this.takeOffTimer > 0) {
      eventBus.emit('ui:show_banner', '✦ Hãy hạ phi kiếm tiếp đất để thi triển chiêu thức!');
      return false;
    }
    if (this.isActionBusy()) return false;
    const act = this.actions['Skill1'];
    if (!act) return false;
    const dur = act.getClip().duration / Math.max(0.1, act.timeScale || 1.0) + 0.05;
    this.isKicking = true;
    this.kickTimer = dur;
    this.moveTarget = null;
    this.vel.set(0, 0, 0);
    this.maleSkill1ImpactCb = onImpact;
    this.maleSkill1Triggered = false;
    this.playDirectAction('Skill1', 0.14);
    return true;
  }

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
    this.teaAction = 'none';
    this.teaActionTimer = 0;
    this.teaArmBlend = 0;
    this.teaAutoDrink = false;
    this.teaPourBuff = false;
    this.teaAutoCooldown = 2.8;
    if (!seat && this.actions['StandToSitGround']) {
      this.sitTransitionTimer = 2.3;
      this.playDirectAction('StandToSitGround', 0.2);
    } else {
      this.sitTransitionTimer = 1.9;
      this.playDirectAction('StandToSit', 0.2);
    }
    eventBus.emit('ui:show_banner', seat ? `🍵 Đang Tọa Đàm Uống Trà tại [${seat.tableName}]` : '🧘 Đang Tĩnh Tọa Tụ Khí • Linh Lực Quy Nguyên');
    eventBus.emit('player:sit_state_change', true);
    if (seat) {
      eventBus.emit('player:tea_table_state', {
        active: true,
        tableName: seat.tableName,
        autoDrink: false,
        action: 'none'
      });
    }
  }

  /**
   * Đứng lên từ bàn trà / ghế / tọa thiền (Sit To Stand)
   */
  public standUp(): void {
    if (!this.isSitting || this.currentActionName === 'SitToStand' || this.currentActionName === 'SitGroundToStand') return;
    this.cancelTeaAction();
    // Dừng hoàn toàn lớp TeaDrink & StandToSitLower trước khi đứng dậy
    if (this.actions['TeaDrink']) {
      this.actions['TeaDrink'].setEffectiveWeight(0);
      this.actions['TeaDrink'].stop();
    }
    if (this.actions['TeaThumbsUp']) {
      this.actions['TeaThumbsUp'].setEffectiveWeight(0);
      this.actions['TeaThumbsUp'].stop();
    }
    if (this.actions['TeaClap']) {
      this.actions['TeaClap'].setEffectiveWeight(0);
      this.actions['TeaClap'].stop();
    }
    if (this.actions['StandToSitLower']) {
      this.actions['StandToSitLower'].setEffectiveWeight(0);
      this.actions['StandToSitLower'].stop();
    }
    this.teaAutoDrink = false;
    this.teaPourBuff = false;
    eventBus.emit('player:tea_table_state', { active: false, autoDrink: false, action: 'none' });
    this.isTransitioningSit = true;
    if (!this.currentSeat && this.actions['SitGroundToStand']) {
      this.sitTransitionTimer = 2.3;
      this.playDirectAction('SitGroundToStand', 0.2);
    } else {
      this.sitTransitionTimer = 1.75;
      this.playDirectAction('SitToStand', 0.2);
    }
    eventBus.emit('ui:show_banner', '✦ Đã đứng dậy, chuẩn bị hành đạo.');
    eventBus.emit('player:sit_state_change', false);
  }

  /**
   * Tạo tách trà gốm trắng đồng bộ hoàn toàn với tách trà trên bàn
   * (chỉ hiện khi nhân vật đang nhấc đúng tách trà đó lên uống)
   */
  private buildTeaCupProp(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'PlayerTeaCupProp';

    const cupGeo = new THREE.CylinderGeometry(0.038, 0.025, 0.050, 14);
    const cupMat = new THREE.MeshStandardMaterial({
      color: 0xe9e7e2,
      roughness: 0.35,
      metalness: 0.04,
    });
    const cupMesh = new THREE.Mesh(cupGeo, cupMat);
    cupMesh.position.y = 0.025;
    group.add(cupMesh);

    const liquidGeo = new THREE.CircleGeometry(0.033, 14);
    const liquidMat = new THREE.MeshBasicMaterial({
      color: 0xc28a38,
      transparent: true,
      opacity: 0.88,
    });
    const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
    liquidMesh.rotation.x = -Math.PI / 2;
    liquidMesh.position.y = 0.046;
    group.add(liquidMesh);

    this.teaSteamWisps = [];
    // Đặt đáy chén gọn trong lòng bàn tay
    group.position.set(0.015, 0.035, 0.02);
    return group;
  }

  public cancelTeaAction(): void {
    this.teaAction = 'none';
    this.teaActionTimer = 0;
    this.teaSipRewarded = false;
    this.teaPourRewarded = false;
    if (this.teaCupGroup) this.teaCupGroup.visible = false;
    if (this.lastTeaCupShown) {
      this.lastTeaCupShown = false;
      if (this.currentSeat?.chairId) {
        eventBus.emit('player:tea_cup_visibility', { chairId: this.currentSeat.chairId, visible: true });
      }
    }
  }

  public triggerTeaAction(action: 'drink' | 'pour' | 'thumbs_up' | 'clap' | 'toggle_auto'): void {
    if (!this.isSitting || !this.currentSeat || this.currentActionName === 'SitToStand') return;

    if (action === 'toggle_auto') {
      this.teaAutoDrink = !this.teaAutoDrink;
      if (this.teaAutoDrink && this.teaAction === 'none') {
        this.triggerTeaAction('drink');
      }
      eventBus.emit('ui:show_banner', this.teaAutoDrink
        ? '🍵 Đã bật tự động ngồi thưởng trà (liên tục nhấp trà hồi linh lực)'
        : '⏸ Đã tạm dừng tự động uống trà');
      eventBus.emit('player:tea_table_state', {
        active: true,
        tableName: this.currentSeat.tableName,
        autoDrink: this.teaAutoDrink,
        action: this.teaAction
      });
      return;
    }

    if (action === 'drink') {
      // Tránh bấm lặp lại gây giật/khởi động lại khi đang thực hiện uống trà
      if (this.teaAction === 'drinking') return;
      this.teaAction = 'drinking';
      this.teaActionTimer = 0;
      this.teaSipRewarded = false;
      this.teaAutoCooldown = 3.8;
      if (this.actions['TeaDrink'] && this.mixer) {
        // KHÓA Hips & chân ở đúng khung hình cuối của StandToSit (StandToSitLower — KHÔNG chứa xương thân trên),
        // và tắt weight StandToSit trên thân trên để TeaDrink chạy ĐỦ 100% đúng chính xác như trong Blender.
        const sitAct = this.actions['StandToSit'];
        if (sitAct) {
          sitAct.setEffectiveWeight(0);
        }
        const sitLower = this.actions['StandToSitLower'];
        if (sitLower) {
          const clipDur = sitLower.getClip().duration;
          sitLower.enabled = true;
          sitLower.loop = THREE.LoopOnce;
          sitLower.clampWhenFinished = true;
          sitLower.time = Math.max(0, clipDur - 0.001);
          sitLower.setEffectiveWeight(1);
          sitLower.paused = true;
          sitLower.play();
        }
        const teaAct = this.actions['TeaDrink'];
        teaAct.stop();
        teaAct.reset();
        teaAct.enabled = true;
        teaAct.loop = THREE.LoopOnce;
        teaAct.clampWhenFinished = true;
        teaAct.timeScale = 0.92;
        teaAct.setEffectiveWeight(1);
        teaAct.play();
        this.currentActionName = 'TeaDrink';
      }
      eventBus.emit('player:tea_table_state', {
        active: true,
        tableName: this.currentSeat.tableName,
        autoDrink: this.teaAutoDrink,
        action: 'drinking'
      });
      return;
    }

    if (action === 'thumbs_up') {
      if (this.teaAction === 'thumbs_up') return;
      this.cancelTeaAction();
      this.teaAction = 'thumbs_up';
      this.teaActionTimer = 0;
      if (this.actions['TeaThumbsUp'] && this.mixer) {
        const sitAct = this.actions['StandToSit'];
        if (sitAct) {
          sitAct.setEffectiveWeight(0);
        }
        const teaAct = this.actions['TeaDrink'];
        if (teaAct) {
          teaAct.setEffectiveWeight(0);
          teaAct.stop();
        }
        const sitLower = this.actions['StandToSitLower'];
        if (sitLower) {
          const clipDur = sitLower.getClip().duration;
          sitLower.enabled = true;
          sitLower.loop = THREE.LoopOnce;
          sitLower.clampWhenFinished = true;
          sitLower.time = Math.max(0, clipDur - 0.001);
          sitLower.setEffectiveWeight(1);
          sitLower.paused = true;
          sitLower.play();
        }
        const act = this.actions['TeaThumbsUp'];
        act.stop();
        act.reset();
        act.enabled = true;
        act.loop = THREE.LoopOnce;
        act.clampWhenFinished = true;
        act.timeScale = 1.0;
        act.setEffectiveWeight(1);
        act.play();
        this.currentActionName = 'TeaThumbsUp';
      }
      eventBus.emit('ui:show_banner', '👍 Đạo hữu khen trà thơm hảo hạng!');
      eventBus.emit('player:tea_table_state', {
        active: true,
        tableName: this.currentSeat.tableName,
        autoDrink: this.teaAutoDrink,
        action: 'thumbs_up'
      });
      return;
    }

    if (action === 'clap') {
      if (this.teaAction === 'clap') return;
      this.cancelTeaAction();
      this.teaAction = 'clap';
      this.teaActionTimer = 0;
      if (this.actions['TeaClap'] && this.mixer) {
        const sitAct = this.actions['StandToSit'];
        if (sitAct) sitAct.setEffectiveWeight(0);
        const teaAct = this.actions['TeaDrink'];
        if (teaAct) {
          teaAct.setEffectiveWeight(0);
          teaAct.stop();
        }
        const thumbsAct = this.actions['TeaThumbsUp'];
        if (thumbsAct) {
          thumbsAct.setEffectiveWeight(0);
          thumbsAct.stop();
        }
        const sitLower = this.actions['StandToSitLower'];
        if (sitLower) {
          const clipDur = sitLower.getClip().duration;
          sitLower.enabled = true;
          sitLower.loop = THREE.LoopOnce;
          sitLower.clampWhenFinished = true;
          sitLower.time = Math.max(0, clipDur - 0.001);
          sitLower.setEffectiveWeight(1);
          sitLower.paused = true;
          sitLower.play();
        }
        const act = this.actions['TeaClap'];
        act.stop();
        act.reset();
        act.enabled = true;
        act.loop = THREE.LoopOnce;
        act.clampWhenFinished = true;
        act.timeScale = 1.0;
        act.setEffectiveWeight(1);
        act.play();
        this.currentActionName = 'TeaClap';
      }
      eventBus.emit('ui:show_banner', '👏 Đạo hữu vỗ tay tán thưởng!');
      eventBus.emit('player:tea_table_state', {
        active: true,
        tableName: this.currentSeat.tableName,
        autoDrink: this.teaAutoDrink,
        action: 'clap'
      });
      return;
    }

    if (action === 'pour') {
      this.teaAction = 'pouring';
      this.teaActionTimer = 0;
      this.teaPourRewarded = false;
      this.teaPourBuff = true;
      eventBus.emit('player:tea_table_state', {
        active: true,
        tableName: this.currentSeat.tableName,
        autoDrink: this.teaAutoDrink,
        action: 'pouring'
      });
    }
  }

  /**
   * Ghi đè nhẹ khớp tay phải / đầu để diễn hoạt cầm chén uống trà & rót trà
   * khi nhân vật đang ngồi tại bàn trà (chân & hông vẫn giữ nguyên 100% tư thế ngồi)
   */
  public playAwakeningIntro(): boolean {
    const action = this.actions['AwakeningIntro'];
    if (!action || !this.mixer) return false;
    this.isPlayingAwakening = true;
    action.reset();
    action.enabled = true;
    action.loop = THREE.LoopOnce;
    action.clampWhenFinished = true;
    action.timeScale = 1.0;
    action.setEffectiveWeight(1);
    if (this.currentActionName && this.actions[this.currentActionName] && this.actions[this.currentActionName] !== action) {
      action.crossFadeFrom(this.actions[this.currentActionName], 0.25, false);
    }
    action.play();
    this.currentActionName = 'AwakeningIntro';
    return true;
  }

  public stopAwakeningIntro(): void {
    if (!this.isPlayingAwakening) return;
    this.isPlayingAwakening = false;
    this.playAnimation('Idle1', 0.3);
  }

  /**
   * Trả về vị trí mắt thực tế của nhân vật theo xương Head trong không gian thế giới.
   * Giúp camera góc nhìn thứ nhất luôn gắn liền với đầu khi ngồi, uống trà, cúi/ngả, chạy, thi triển chiêu...
   */
  public getFirstPersonEyeWorldPos(out: THREE.Vector3): THREE.Vector3 | null {
    if (!this.headBone) return null;
    this.root.updateMatrixWorld(true);
    this.headBone.getWorldPosition(out);
    out.y += 0.11;
    return out;
  }

  /**
   * Trả về độ lệch góc nhìn (yaw, pitch) và vị trí mắt thế giới thực tế
   * theo xương Head trong hoạt ảnh Awakening_Intro.glb (tương đối so với thân nhân vật).
   */
  public getHeadLookOffset(): { yaw: number; pitch: number; eyePos: THREE.Vector3 } | null {
    if (!this.headBone || !this.hasHeadRestQuat || !this.isPlayingAwakening) return null;
    this.root.updateMatrixWorld(true);
    this.headBone.getWorldQuaternion(this.headWorldQuatTmp);
    this.root.getWorldQuaternion(this.rootWorldQuatTmp);

    // Quaternion quay của đầu trong hệ tọa độ root
    const curInRoot = this.rootWorldQuatTmp.clone().invert().multiply(this.headWorldQuatTmp);
    // Delta so với tư thế T-pose của đầu
    const delta = curInRoot.multiply(this.headBaseQuatInRoot.clone().invert());
    // Hướng mặt (+Z trong không gian local root của model Three.js)
    const lookDir = this.headLookDirTmp.set(0, 0, 1).applyQuaternion(delta).normalize();

    // Khi xoay PHẢI trong không gian local root (+Z forward): lookDir.x < 0 -> atan2 < 0.
    // Trong CameraController: lookX = eyeX - sin(camYaw) -> xoay PHẢI cần camYaw < 0.
    const yawOffset = Math.atan2(lookDir.x, lookDir.z);
    // pitch: Camera lookY = eyeY - sin(camPitch). Nhìn LÊN (lookDir.y > 0) -> camPitch < 0.
    const pitch = -Math.asin(THREE.MathUtils.clamp(lookDir.y, -0.95, 0.95));

    // Vị trí mắt thế giới bám theo xương Head thực tế (nâng nhẹ lên tầm mắt và đẩy nhẹ về trước)
    const eyePos = new THREE.Vector3();
    this.headBone.getWorldPosition(eyePos);
    const worldLookDir = lookDir.clone().applyQuaternion(this.rootWorldQuatTmp).normalize();
    eyePos.y += 0.14;
    eyePos.addScaledVector(worldLookDir, 0.14);

    return { yaw: yawOffset, pitch, eyePos };
  }

  private updateIntroHandPose(dt: number): void {
    // Nếu đang phát trực tiếp hoạt ảnh Blender Awakening_Intro.glb thì KHÔNG ghi đè xương tay bằng code procedural
    if (this.isPlayingAwakening) {
      this.introHandVisual = 0;
      this.introHandTime = 0;
      return;
    }
    const target = THREE.MathUtils.clamp(this.introHandBlend, 0, 1);
    this.introHandVisual += (target - this.introHandVisual) * (1 - Math.exp(-9 * dt));
    if (this.introHandVisual < 0.005) {
      this.introHandVisual = 0;
      this.introHandTime = 0;
      return;
    }

    this.introHandTime += dt;
    const b = this.introHandVisual;
    // Nghiêng nhẹ cổ tay qua lại như đang ngỡ ngàng ngắm đôi bàn tay mới
    const inspectWave = Math.sin(this.introHandTime * 2.8) * 0.18;
    const subtleSway = Math.sin(this.introHandTime * 1.9 + 0.7) * 0.06;

    if (this.rightArmBone) {
      this.rightArmBone.rotation.x += (-0.88 + subtleSway) * b;
      this.rightArmBone.rotation.z += -0.18 * b;
    }
    if (this.rightForeArmBone) {
      this.rightForeArmBone.rotation.x += -0.78 * b;
      this.rightForeArmBone.rotation.y += 0.22 * b;
    }
    if (this.rightHandBone) {
      this.rightHandBone.rotation.z += (0.28 + inspectWave) * b;
      this.rightHandBone.rotation.x += -0.22 * b;
    }

    if (this.leftArmBone) {
      this.leftArmBone.rotation.x += (-0.84 - subtleSway) * b;
      this.leftArmBone.rotation.z += 0.18 * b;
    }
    if (this.leftForeArmBone) {
      this.leftForeArmBone.rotation.x += -0.74 * b;
      this.leftForeArmBone.rotation.y += -0.22 * b;
    }
    if (this.leftHandBone) {
      this.leftHandBone.rotation.z += (-0.28 - inspectWave) * b;
      this.leftHandBone.rotation.x += -0.22 * b;
    }
  }

  private updateTeaPoseAndSteam(dt: number): void {
    const canAnimateTea = this.isSitting && Boolean(this.currentSeat) && this.currentActionName !== 'SitToStand' && !this.isTransitioningSit;

    if (!canAnimateTea) {
      if (this.teaArmBlend > 0.001) {
        this.teaArmBlend = Math.max(0, this.teaArmBlend - dt * 4.5);
      }
      if (this.teaCupGroup) this.teaCupGroup.visible = false;
      return;
    }

    // Tự động lặp hành động uống trà CHỈ khi người chơi chủ động bật "Tiếp tục uống trà"
    if (this.teaAction === 'none' && this.teaAutoDrink) {
      this.teaAutoCooldown -= dt;
      if (this.teaAutoCooldown <= 0) {
        this.teaAutoCooldown = 3.8;
        this.triggerTeaAction('drink');
      }
    }

    let targetBlend = 0;
    let armPitch = 0;
    let forearmBend = 0;
    let handTilt = 0;
    let headPitch = 0;
    let showCup = false;

    if (this.teaAction === 'drinking') {
      this.teaActionTimer += dt;
      const t = this.teaActionTimer;
      const hasBlenderTeaDrink = Boolean(this.actions['TeaDrink']);

      if (hasBlenderTeaDrink) {
        // Dùng trực tiếp thời gian clip thực (teaAct.time) để KHÔNG BAO GIỜ lệch dù chỉnh timeScale chậm lại!
        const teaAct = this.actions['TeaDrink'];
        const clipT = teaAct ? teaAct.time : t;
        // Chỉ lấy tách khi tay thực sự đưa ra tới mặt bàn (~1.15s) và đặt lại khi về mặt bàn (~3.10s)
        showCup = clipT >= 1.15 && clipT <= 3.10;
        targetBlend = 0;
        if (!this.teaSipRewarded && clipT >= 1.65) {
          this.teaSipRewarded = true;
          eventBus.emit('player:tea_sip_reward', {
            pos: this.pos.clone(),
            bonus: this.teaPourBuff ? 1.5 : 1.0,
            tableName: this.currentSeat?.tableName || 'Bàn Trà'
          });
          this.teaPourBuff = false;
        }
      } else {
        showCup = t >= 0.25 && t <= 3.15;
        if (t < 0.65) {
          const p = t / 0.65;
          const s = p * p * (3 - 2 * p);
          targetBlend = s;
          armPitch = -0.58 * s;
          forearmBend = -0.45 * s;
          handTilt = 0.05 * s;
        } else if (t < 1.35) {
          const p = (t - 0.65) / 0.70;
          const s = p * p * (3 - 2 * p);
          targetBlend = 1;
          armPitch = -0.58 - 0.52 * s;
          forearmBend = -0.45 - 0.92 * s;
          handTilt = 0.05 + 0.15 * s;
          headPitch = -0.06 * s;
        } else if (t < 2.35) {
          const p = (t - 1.35) / 1.0;
          const sip = Math.sin(p * Math.PI);
          targetBlend = 1;
          armPitch = -1.10;
          forearmBend = -1.37 - 0.12 * sip;
          handTilt = 0.20 + 0.42 * sip;
          headPitch = -0.06 - 0.14 * sip;
          if (!this.teaSipRewarded && t >= 1.55) {
            this.teaSipRewarded = true;
            eventBus.emit('player:tea_sip_reward', {
              pos: this.pos.clone(),
              bonus: this.teaPourBuff ? 1.5 : 1.0,
              tableName: this.currentSeat?.tableName || 'Bàn Trà'
            });
            this.teaPourBuff = false;
          }
        } else if (t < 3.35) {
          const p = (t - 2.35) / 1.0;
          const s = 1 - p * p * (3 - 2 * p);
          targetBlend = s;
          armPitch = -0.78 * s;
          forearmBend = -0.82 * s;
          handTilt = 0.12 * s;
          headPitch = -0.04 * s;
        } else {
          this.teaAction = 'none';
          this.teaActionTimer = 0;
          this.teaSipRewarded = false;
          eventBus.emit('player:tea_table_state', {
            active: true,
            tableName: this.currentSeat?.tableName || 'Bàn Trà',
            autoDrink: this.teaAutoDrink,
            action: 'none'
          });
        }
      }
    } else if (this.teaAction === 'pouring') {
      this.teaActionTimer += dt;
      const t = this.teaActionTimer;
      const env = t < 0.55 ? t / 0.55 : t < 1.85 ? 1 : Math.max(0, 1 - (t - 1.85) / 0.65);
      const s = env * env * (3 - 2 * env);
      targetBlend = s;
      armPitch = -0.72 * s;
      forearmBend = -0.68 * s;
      handTilt = 0.48 * Math.sin(Math.min(1, t / 1.6) * Math.PI) * s;

      if (!this.teaPourRewarded && t >= 1.1) {
        this.teaPourRewarded = true;
        eventBus.emit('player:tea_pour_reward', {
          pos: this.pos.clone(),
          tableName: this.currentSeat?.tableName || 'Bàn Trà'
        });
      }

      if (t >= 2.5) {
        this.teaAction = 'none';
        this.teaActionTimer = 0;
        this.teaPourRewarded = false;
        eventBus.emit('player:tea_table_state', {
          active: true,
          tableName: this.currentSeat?.tableName || 'Bàn Trà',
          autoDrink: this.teaAutoDrink,
          action: 'none'
        });
      }
    }

    this.teaArmBlend += (targetBlend - this.teaArmBlend) * Math.min(1, dt * 10);

    if (this.teaArmBlend > 0.01) {
      if (this.rightArmBone) {
        this.rightArmBone.rotation.x += armPitch * this.teaArmBlend;
      }
      if (this.rightForeArmBone) {
        this.rightForeArmBone.rotation.x += forearmBend * this.teaArmBlend;
      }
      if (this.rightHandBone) {
        this.rightHandBone.rotation.x += handTilt * this.teaArmBlend;
      }
      if (this.headBone) {
        this.headBone.rotation.x += headPitch * this.teaArmBlend;
      }
    }

    // Hiển thị chén trà trên tay & ẩn đúng chén trà đó trên mặt bàn (khi đặt lại thì hiện lại trên bàn)
    if (this.lastTeaCupShown !== showCup) {
      this.lastTeaCupShown = showCup;
      if (this.currentSeat?.chairId) {
        eventBus.emit('player:tea_cup_visibility', {
          chairId: this.currentSeat.chairId,
          visible: !showCup,
        });
      }
    }
    if (this.teaCupGroup && this.rightHandBone) {
      this.teaCupGroup.visible = showCup;
      if (showCup) {
        // Cập nhật toàn bộ chuỗi ma trận xương từ root xuống bàn tay để chén KHÔNG BAO GIỜ trễ/lệch 1 frame so với tay
        this.root.updateMatrixWorld(true);
        if (!this.teaCupWorldScaleNormalized) {
          this.teaCupWorldScaleNormalized = true;
          const ws = new THREE.Vector3();
          this.rightHandBone.getWorldScale(ws);
          const inv = 1 / Math.max(0.001, ws.x);
          this.teaCupGroup.scale.setScalar(inv);
        }

        // Luôn giữ chén trà THẲNG ĐỨNG theo trục +Y của thế giới (khớp với chén trên bàn),
        // tránh bị nằm ngang theo trục xương ngón tay Mixamo!
        const handWorldQ = new THREE.Quaternion();
        this.rightHandBone.getWorldQuaternion(handWorldQ);
        // Nghiêng miệng tách trà VÀO TRONG hướng về mặt/miệng nhân vật khi đưa lên uống (đồng bộ theo clipT)
        let sipTilt = 0;
        const teaActForTilt = this.actions['TeaDrink'];
        const clipTForTilt = teaActForTilt ? teaActForTilt.time : this.teaActionTimer;
        if (this.teaAction === 'drinking' && clipTForTilt >= 1.55 && clipTForTilt <= 2.85) {
          const p = (clipTForTilt - 1.55) / 1.30;
          sipTilt = Math.sin(p * Math.PI) * 0.56;
        }
        const uprightWorldQ = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(-sipTilt, this.yaw, 0, 'YXZ')
        );
        this.teaCupGroup.quaternion.copy(handWorldQ).invert().multiply(uprightWorldQ);

        // Định vị tách trà tách khỏi đốt ngón tay, ôm gọn phía lòng bàn tay
        const handWorldPos = new THREE.Vector3();
        this.rightHandBone.getWorldPosition(handWorldPos);
        const charLeft = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        const charFwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        // Hướng dọc từ cổ tay tới ngón tay (trục +Y local của xương bàn tay Mixamo)
        const handFingerDir = new THREE.Vector3(0, 1, 0).applyQuaternion(handWorldQ).normalize();
        handWorldPos.addScaledVector(handFingerDir, 0.056);
        handWorldPos.addScaledVector(charLeft, 0.032);
        handWorldPos.addScaledVector(charFwd, 0.004);
        this.rightHandBone.worldToLocal(handWorldPos);
        this.teaCupGroup.position.copy(handWorldPos);

        this.teaSteamPhase += dt * 1.8;
        for (let i = 0; i < this.teaSteamWisps.length; i++) {
          const wisp = this.teaSteamWisps[i];
          const p = (this.teaSteamPhase + i * 0.33) % 1;
          wisp.position.set(
            Math.sin(p * Math.PI * 2 + i) * 0.012,
            0.072 + p * 0.11,
            Math.cos(p * Math.PI * 2 + i) * 0.008
          );
          const s = 0.65 + p * 1.15;
          wisp.scale.setScalar(s);
          (wisp.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.34;
        }
      }
    }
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
  public async setEquippedSword(modelPath: string | null): Promise<void> {
    if (!modelPath) {
      this.currentHandSwordPath = null;
      this.handSwordLoadingPath = null;
      if (this.handSwordGroup && this.handSwordModel) {
        this.handSwordGroup.remove(this.handSwordModel);
        this.handSwordModel = null;
      }
      if (this.handSwordGroup) {
        this.handSwordGroup.visible = false;
      }
      if (this.equippedFlyingSword) {
        this.flyingSwordMesh.remove(this.equippedFlyingSword);
        this.equippedFlyingSword = null;
      }
      this.proceduralFlyingSword.visible = true;
      return;
    }

    if (modelPath === this.currentHandSwordPath && this.handSwordModel) return;
    if (modelPath === this.handSwordLoadingPath) return;

    this.handSwordLoadingPath = modelPath;
    const gltf = await safeLoadGltfCached(modelPath);
    if (this.handSwordLoadingPath !== modelPath) return;
    this.handSwordLoadingPath = null;
    if (!gltf?.scene) return;

    const raw = gltf.scene.clone(true);
    raw.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    // Chuẩn hóa kích thước thanh kiếm về ~0.95m và đặt điểm nắm tay (chuôi kiếm) về gốc (0, 0, 0)
    const box = new THREE.Box3().setFromObject(raw);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const targetLength = 0.95;
    const scale = targetLength / Math.max(0.001, size.y);

    const pivot = new THREE.Group();
    // Điểm nắm tay ở giữa chuôi kiếm (ngay dưới chắn tay, 15.5% chiều cao GLB)
    raw.position.set(-center.x, -(box.min.y + size.y * 0.155), -center.z);
    pivot.add(raw);
    pivot.scale.setScalar(scale);

    // Xoay kiếm theo đúng trục nắm bàn tay Mixamo (cả nam_pham_nhan & nu_kiem_khach):
    // Mũi kiếm (+Y của GLB) hướng theo ngón cái/ngón trỏ (+X local của RightHand),
    // lưỡi kiếm (+Z của GLB) song song mặt phẳng nắm đấm/lòng bàn tay (+Z local)
    pivot.rotation.set(0, 0, -Math.PI * 0.5);

    if (!this.handSwordGroup) {
      this.handSwordGroup = new THREE.Group();
      this.handSwordGroup.visible = false;
      if (this.rightHandBone) {
        this.rightHandBone.add(this.handSwordGroup);
      }
    }
    if (this.handSwordModel) {
      this.handSwordGroup.remove(this.handSwordModel);
    }
    this.handSwordModel = pivot;
    this.currentHandSwordPath = modelPath;
    this.handSwordWorldScaleNormalized = false;
    this.handSwordGroup.add(pivot);

    // Dùng CHÍNH thanh kiếm đã mua/trang bị làm phi kiếm cưỡi bay (nhỏ gọn 1.38m, nằm phẳng ngang mặt rộng hướng lên)
    const rideRaw = gltf.scene.clone(true);
    rideRaw.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    const rBox = new THREE.Box3().setFromObject(rideRaw);
    const rSize = rBox.getSize(new THREE.Vector3());
    const rCenter = rBox.getCenter(new THREE.Vector3());
    const maxDim = Math.max(0.001, rSize.y, rSize.x, rSize.z);
    const rideLength = 1.38;
    const rideScale = rideLength / maxDim;
    const ridePivot = new THREE.Group();
    // Căn giữa tâm kiếm tại (0, 0, 0)
    rideRaw.position.set(-rCenter.x, -rCenter.y, -rCenter.z);
    ridePivot.add(rideRaw);
    ridePivot.scale.setScalar(rideScale);
    // Tất cả sword GLB có: X = độ dày mỏng (0.03), Y = chiều dài lưỡi (0.56), Z = bề rộng phẳng (0.08).
    // Xoay -90° quanh trục Z -> mũi kiếm (+Y) hướng +X, MẶT PHẲNG rộng (+Z) nằm ngang, độ dày mỏng (+X) hướng lên/xuống (+Y)!
    ridePivot.rotation.set(0, 0, -Math.PI * 0.5);
    if (this.equippedFlyingSword) {
      this.flyingSwordMesh.remove(this.equippedFlyingSword);
    }
    this.equippedFlyingSword = ridePivot;
    this.flyingSwordMesh.add(ridePivot);
    this.proceduralFlyingSword.visible = false;
  }

  private updateHandSwordPose(): void {
    if (!this.handSwordGroup || !this.rightHandBone) return;
    let passedDrawPoint = true;
    if (this.currentActionName === 'WithdrawSword') {
      const drawAction = this.actions['WithdrawSword'];
      // Tay phải vươn sang hông trái rút kiếm đạt đỉnh tại t ≈ 0.75s (1.533s total)
      // Chỉ hiện kiếm từ t >= 0.68s khi tay đã chạm chuôi bên trái!
      passedDrawPoint = Boolean(drawAction && drawAction.time >= 0.68);
    }
    let showBySwordState = this.isSwordDrawn && passedDrawPoint;
    if (this.selectedModelId !== 'nu_kiem_khach' && this.currentActionName === 'Skill1' && this.isKicking) {
      // Cho nhân vật nam luôn cầm thanh kiếm đã trang bị trong lúc thi triển Thiên Kiếm Trảm Địa!
      showBySwordState = true;
    }
    if (this.currentActionName === 'SheathSword') {
      const sheathAction = this.actions['SheathSword'];
      // Giữ thanh kiếm trên tay cho tới khi tay phải tra kiếm vào hông trái (~1.20s, frame 36-41)
      showBySwordState = Boolean(sheathAction && sheathAction.time < 1.2);
    }
    const showSword =
      showBySwordState &&
      Boolean(this.handSwordModel) &&
      !this.isFlying &&
      !this.isSitting &&
      !this.isTransitioningSit;

    this.handSwordGroup.visible = showSword;
    if (!showSword) return;

    this.root.updateMatrixWorld(true);
    if (!this.handSwordWorldScaleNormalized) {
      this.handSwordWorldScaleNormalized = true;
      const ws = new THREE.Vector3();
      this.rightHandBone.getWorldScale(ws);
      const inv = 1 / Math.max(0.001, ws.x);
      this.handSwordGroup.scale.setScalar(inv);
    }

    // Đặt chuôi kiếm gọn đúng lòng bàn tay phải theo vị trí đã căn trong Blender (Sword_Grip_Edit.blend):
    // local Y = +0.052 (xuống giữa lòng bàn tay/ngón cuộn), local Z = +0.014 (ôm vào trong lòng bàn tay)
    const handWorldQ = new THREE.Quaternion();
    this.rightHandBone.getWorldQuaternion(handWorldQ);
    const handWorldPos = new THREE.Vector3();
    this.rightHandBone.getWorldPosition(handWorldPos);

    const fingerDir = new THREE.Vector3(0, 1, 0).applyQuaternion(handWorldQ).normalize();
    const palmDir = new THREE.Vector3(0, 0, 1).applyQuaternion(handWorldQ).normalize();
    handWorldPos.addScaledVector(fingerDir, 0.052);
    handWorldPos.addScaledVector(palmDir, 0.014);
    this.rightHandBone.worldToLocal(handWorldPos);
    this.handSwordGroup.position.copy(handWorldPos);
  }

  public playWithdrawSword(): boolean {
    if (!this.actions['WithdrawSword'] || this.isFlying || this.isSitting || this.isTransitioningSit) {
      return false;
    }
    this.vel.set(0, 0, 0);
    this.moveTarget = null;
    this.isSwordDrawn = true;
    eventBus.emit('player:sword_state_change', true);
    this.playAnimation('WithdrawSword', 0.18);
    return true;
  }

  private ensureFrontShieldMesh(): void {
    if (this.frontShieldMesh) return;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);

    // Lục giác năng lượng trung tâm (khiên pháp bảo tu tiên)
    const cx = 128, cy = 128, r = 104;
    const drawHex = (rad: number, stroke: string, lw: number, fill?: string) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const x = cx + Math.cos(a) * rad;
        const y = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    };

    const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, r);
    g.addColorStop(0.0, 'rgba(254, 240, 138, 0.28)');
    g.addColorStop(0.55, 'rgba(56, 189, 248, 0.34)');
    g.addColorStop(0.92, 'rgba(125, 211, 252, 0.72)');
    g.addColorStop(1.0, 'rgba(125, 211, 252, 0.0)');
    drawHex(r, 'rgba(224, 242, 254, 0.95)', 6, g as unknown as string);
    drawHex(r * 0.74, 'rgba(254, 240, 138, 0.65)', 3);
    drawHex(r * 0.42, 'rgba(255, 255, 255, 0.45)', 2);

    // Tia nối đỉnh tạo họa tiết trận pháp
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r * 0.42), cy + Math.sin(a) * (r * 0.42));
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    this.frontShieldMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.frontShieldMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), this.frontShieldMat);
    this.frontShieldMesh.position.set(0, 1.18, 0.96);
    this.frontShieldMesh.visible = false;
    this.body.add(this.frontShieldMesh);

    // Vòng năng lượng lan tỏa mềm khi hình thành khiên
    this.frontShieldRippleMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.frontShieldRippleMesh = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.72, 36), this.frontShieldRippleMat);
    this.frontShieldRippleMesh.position.set(0, 1.18, 0.99);
    this.frontShieldRippleMesh.visible = false;
    this.body.add(this.frontShieldRippleMesh);
  }

  public triggerDiveRoll(): boolean {
    if (this.isDying || this.isFlying || this.takeOffTimer > 0 || this.isSitting || this.isTransitioningSit) return false;
    if (this.diveRollTimer > 0) return false;
    const act = this.actions['DiveRoll'];
    if (!act) return false;
    this.isAttacking = false;
    this.isKicking = false;
    this.isHoldingBow = false;
    this.endSwordGuard();
    this.moveTarget = null;
    this.moveQueue = [];
    this.diveRollDuration = act.getClip().duration / Math.max(0.1, act.timeScale || 1.0);
    this.diveRollTimer = this.diveRollDuration;
    this.playDirectAction('DiveRoll', 0.10);
    if (this.quarksVfx) {
      this.quarksVfx.spawnShieldFormWave(this.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), new THREE.Vector3(0, 1, 0));
    }
    return true;
  }

  public triggerDodgeRight(): boolean {
    if (this.isDying || this.isFlying || this.takeOffTimer > 0 || this.isSitting || this.isTransitioningSit) return false;
    if (this.diveRollTimer > 0 || this.dodgeRightTimer > 0 || this.dodgeLeftTimer > 0) return false;
    const act = this.actions['DodgeRight'];
    if (!act) return false;
    this.isAttacking = false;
    this.isKicking = false;
    this.isHoldingBow = false;
    this.endSwordGuard();
    this.moveTarget = null;
    this.moveQueue = [];
    this.dodgeRightDuration = act.getClip().duration / Math.max(0.1, act.timeScale || 1.0);
    this.dodgeRightTimer = this.dodgeRightDuration;
    this.playDirectAction('DodgeRight', 0.10);
    if (this.quarksVfx) {
      this.quarksVfx.spawnShieldFormWave(this.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), new THREE.Vector3(0, 1, 0));
    }
    return true;
  }

  public triggerDodgeLeft(): boolean {
    if (this.isDying || this.isFlying || this.takeOffTimer > 0 || this.isSitting || this.isTransitioningSit) return false;
    if (this.diveRollTimer > 0 || this.dodgeRightTimer > 0 || this.dodgeLeftTimer > 0) return false;
    const act = this.actions['DodgeLeft'];
    if (!act) return false;
    this.isAttacking = false;
    this.isKicking = false;
    this.isHoldingBow = false;
    this.endSwordGuard();
    this.moveTarget = null;
    this.moveQueue = [];
    this.dodgeLeftDuration = act.getClip().duration / Math.max(0.1, act.timeScale || 1.0);
    this.dodgeLeftTimer = this.dodgeLeftDuration;
    this.playDirectAction('DodgeLeft', 0.10);
    if (this.quarksVfx) {
      this.quarksVfx.spawnShieldFormWave(this.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), new THREE.Vector3(0, 1, 0));
    }
    return true;
  }

  public playHitReactBlock(): void {
    if (this.isDying || this.isFlying || this.takeOffTimer > 0 || this.isSitting || this.isTransitioningSit) return;
    if (!this.actions['HitReactBlock']) return;
    if (this.isHoldingBow || this.isKicking || this.isAttacking) return;
    this.playDirectAction('HitReactBlock', 0.08);
  }

  public playDying(): number {
    this.isDying = true;
    this.isAttacking = false;
    this.isKicking = false;
    this.isHoldingBow = false;
    this.isPlayingAwakening = false;
    this.isSitting = false;
    this.isTransitioningSit = false;
    this.endSwordGuard();
    if (this.isFlying) {
      this.toggleFlight(false);
    }
    this.vel.set(0, 0, 0);
    this.moveTarget = null;
    this.moveQueue = [];
    const act = this.actions['Dying'];
    if (!act) return 0;
    this.playAnimation('Dying', 0.14);
    const clipDurSec = act.getClip().duration / Math.max(0.1, act.timeScale || 1.0);
    return Math.round((clipDurSec + 0.7) * 1000);
  }

  public resetFromDeath(): void {
    this.isDying = false;
    this.vel.set(0, 0, 0);
    this.moveTarget = null;
    this.moveQueue = [];
    this.playAnimation('Idle1', 0.25);
  }

  public absorbDamageWithGuard(rawDmg: number): { hpDmg: number; blocked: number; broke: boolean } {
    if (!this.isSwordCrouching || this.swordGuardDurability <= 0) {
      return { hpDmg: rawDmg, blocked: 0, broke: false };
    }
    this.frontShieldFlash = 1.0;
    const blocked = Math.min(this.swordGuardDurability, rawDmg);
    this.swordGuardDurability = Math.max(0, this.swordGuardDurability - blocked);
    const hpDmg = Math.max(0, rawDmg - blocked);
    const broke = this.swordGuardDurability <= 0;
    if (broke) {
      this.endSwordGuard(true);
    }
    return { hpDmg, blocked, broke };
  }

  public toggleSwordCrouch(): boolean {
    if (this.isFlying || this.isSitting || this.isTransitioningSit) {
      return false;
    }
    if (this.isSwordCrouching) {
      this.endSwordGuard(false);
      return true;
    }
    this.ensureFrontShieldMesh();
    this.isSwordCrouching = true;
    this.swordGuardDurability = this.swordGuardMaxDurability;
    this.frontShieldFlash = 0.7;
    this.frontShieldFormProgress = 0;
    this.frontShieldRippleTimer = 0.50;
    this.moveTarget = null;
    this.moveQueue = [];
    this.vel.set(0, 0, 0);
    if (this.frontShieldMesh) {
      this.frontShieldMesh.visible = true;
      this.frontShieldMesh.scale.setScalar(0.18);
    }
    if (this.frontShieldRippleMesh && this.frontShieldRippleMat) {
      this.frontShieldRippleMesh.visible = true;
      this.frontShieldRippleMesh.scale.setScalar(0.18);
      this.frontShieldRippleMat.opacity = 0.92;
    }
    if (this.quarksVfx) {
      const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();
      const waveOrigin = this.pos.clone().add(new THREE.Vector3(0, 1.18, 0)).addScaledVector(fwd, 0.96);
      this.quarksVfx.spawnShieldFormWave(waveOrigin, fwd);
    }
    eventBus.emit('player:sword_crouch_change', true);
    if (this.currentActionName !== 'WithdrawSword') {
      if (this.actions['ShieldBlock']) {
        this.playAnimation('ShieldBlock', 0.14);
      } else if (this.actions['SwordCrouch']) {
        this.playAnimation('SwordCrouch', 0.14);
        this.actions['SwordCrouch'].time = 0.08;
        this.actions['SwordCrouch'].paused = true;
      }
    }
    return true;
  }

  public endSwordGuard(broken = false): void {
    if (!this.isSwordCrouching) return;
    this.isSwordCrouching = false;
    this.frontShieldFormProgress = 0;
    this.frontShieldRippleTimer = 0;
    if (this.frontShieldMesh) this.frontShieldMesh.visible = false;
    if (this.frontShieldRippleMesh) this.frontShieldRippleMesh.visible = false;
    if (this.actions['SwordCrouch']) {
      this.actions['SwordCrouch'].paused = false;
    }
    eventBus.emit('player:sword_crouch_change', false);
    if (broken) {
      eventBus.emit('player:shield_broken');
    }
    if (!this.isFlying && !this.isSitting && !this.isTransitioningSit && !this.isAttacking && !this.isKicking &&
        (this.currentActionName === 'ShieldBlock' || this.currentActionName === 'ShieldBlockIdle' || this.currentActionName === 'SwordCrouch')) {
      this.playAnimation(this.isSwordDrawn && this.actions['SwordIdle'] ? 'SwordIdle' : 'Idle1', 0.2);
    }
  }

  public sheatheSword(): boolean {
    if (!this.isSwordDrawn) return false;
    this.isSwordDrawn = false;
    this.endSwordGuard();
    eventBus.emit('player:sword_state_change', false);
    if (!this.isFlying && !this.isSitting && !this.isTransitioningSit) {
      if (this.actions['SheathSword']) {
        this.vel.set(0, 0, 0);
        this.moveTarget = null;
        this.playAnimation('SheathSword', 0.18);
      } else {
        this.playAnimation('Idle1', 0.25);
      }
    }
    return true;
  }

  public playAnimation(name: 'Idle1' | 'NinjaIdle' | 'Walk' | 'Run' | 'Jump' | 'JumpIdle' | 'JumpWalk' | 'JumpRun' | 'RidingLeap' | 'Riding' | 'Attack' | 'SkillKick' | 'Skill1' | 'Skill2' | 'Skill3' | 'Skill4' | 'Skill5' | 'StandToSit' | 'StandToSitGround' | 'SitOnGround' | 'SitGroundToStand' | 'SitToStand' | 'SitupToIdle' | 'WithdrawSword' | 'SheathSword' | 'SwordIdle' | 'SwordWalk' | 'SwordCrouch' | 'ShieldBlock' | 'ShieldBlockIdle' | 'DiveRoll' | 'DodgeRight' | 'DodgeLeft' | 'Dying', duration = 0.2): void {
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
  private steerAroundObstacles(dirX: number, dirZ: number, dt = 0.016): { x: number; z: number } {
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

    const baseAng = Math.atan2(dirZ, dirX);
    let desiredX = dirX;
    let desiredZ = dirZ;

    if (this.steerHoldTimer > 0) {
      this.steerHoldTimer = Math.max(0, this.steerHoldTimer - dt);
      const hx = Math.cos(this.heldSteerAngle);
      const hz = Math.sin(this.heldSteerAngle);
      if (isDirClear(hx, hz)) {
        desiredX = hx;
        desiredZ = hz;
      } else {
        this.steerHoldTimer = 0;
      }
    }

    if (this.steerHoldTimer <= 0 && !isDirClear(dirX, dirZ)) {
      const s = this.lastSteerSign;
      const offsets = [0.55 * s, -0.55 * s, 1.05 * s, -1.05 * s, 1.55 * s, -1.55 * s];
      for (let i = 0; i < offsets.length; i++) {
        const a = baseAng + offsets[i];
        const cx = Math.cos(a);
        const cz = Math.sin(a);
        if (isDirClear(cx, cz)) {
          this.lastSteerSign = offsets[i] >= 0 ? 1 : -1;
          this.heldSteerAngle = a;
          this.steerHoldTimer = 0.28; // Giữ hướng tránh vật cản tối thiểu 0.28s để không rung giật trái-phải
          desiredX = cx;
          desiredZ = cz;
          break;
        }
      }
    }

    if (!this.smoothedSteer.init) {
      this.smoothedSteer.x = desiredX;
      this.smoothedSteer.z = desiredZ;
      this.smoothedSteer.init = true;
    } else {
      const blend = 1 - Math.exp(-9 * dt);
      this.smoothedSteer.x += (desiredX - this.smoothedSteer.x) * blend;
      this.smoothedSteer.z += (desiredZ - this.smoothedSteer.z) * blend;
    }
    const len = Math.hypot(this.smoothedSteer.x, this.smoothedSteer.z);
    if (len > 0.001) {
      return { x: this.smoothedSteer.x / len, z: this.smoothedSteer.z / len };
    }
    return { x: desiredX, z: desiredZ };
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
    if (this.isDying) {
      this.vel.set(0, 0, 0);
      this.moveTarget = null;
      this.moveQueue = [];
      this.root.position.copy(this.pos);
      this.body.rotation.set(0, this.yaw, 0);
      this.body.position.set(0, 0, 0);
      if (this.mixer) {
        this.mixer.update(dt);
      }
      return;
    }

    if (this.diveRollTimer > 0) {
      this.diveRollTimer -= dt;
      const p = THREE.MathUtils.clamp(1 - Math.max(0, this.diveRollTimer) / Math.max(0.001, this.diveRollDuration), 0, 1);
      // Tăng tốc lướt tới trước mượt trong pha lộn (đỉnh ở p ≈ 0.35), giảm dần khi chống tay đứng dậy
      const dashSpd = 7.4 * Math.sin(Math.min(1, p * 1.15) * Math.PI);
      const nx = this.pos.x + Math.sin(this.yaw) * dashSpd * dt;
      const nz = this.pos.z + Math.cos(this.yaw) * dashSpd * dt;
      const obs = this.worldObstacleProvider ? this.worldObstacleProvider() : [];
      if (!this.checkSolidMeshHit(this.pos.x, this.pos.z, nx, nz, this.pos.y, obs, false)) {
        this.pos.x = nx;
        this.pos.z = nz;
      }
      const surf = this.getCombinedSurfaceHeight(this.pos.x, this.pos.z, this.pos.y);
      if (surf > -50) this.pos.y = surf;
      this.root.position.copy(this.pos);
      this.root.rotation.y = this.yaw;
      this.body.rotation.y = 0;
      if (this.mixer) this.mixer.update(dt);
      if (this.diveRollTimer <= 0) {
        this.diveRollTimer = 0;
        this.playAnimation(this.isSwordDrawn && this.actions['SwordIdle'] ? 'SwordIdle' : 'Idle1', 0.2);
      }
      return;
    }

    if (this.dodgeRightTimer > 0) {
      this.dodgeRightTimer -= dt;
      const p = THREE.MathUtils.clamp(1 - Math.max(0, this.dodgeRightTimer) / Math.max(0.001, this.dodgeRightDuration), 0, 1);
      // Lướt ngang sang phải mượt theo hướng nhân vật đang quay mặt (+Z forward => right = (-cos(yaw), sin(yaw)))
      const dashSpd = 6.8 * Math.sin(Math.min(1, p * 1.15) * Math.PI);
      const rightX = -Math.cos(this.yaw);
      const rightZ = Math.sin(this.yaw);
      const nx = this.pos.x + rightX * dashSpd * dt;
      const nz = this.pos.z + rightZ * dashSpd * dt;
      const obs = this.worldObstacleProvider ? this.worldObstacleProvider() : [];
      if (!this.checkSolidMeshHit(this.pos.x, this.pos.z, nx, nz, this.pos.y, obs, false)) {
        this.pos.x = nx;
        this.pos.z = nz;
      }
      const surf = this.getCombinedSurfaceHeight(this.pos.x, this.pos.z, this.pos.y);
      if (surf > -50) this.pos.y = surf;
      this.root.position.copy(this.pos);
      this.root.rotation.y = this.yaw;
      this.body.rotation.y = 0;
      if (this.mixer) this.mixer.update(dt);
      if (this.dodgeRightTimer <= 0) {
        this.dodgeRightTimer = 0;
        this.playAnimation(this.isSwordDrawn && this.actions['SwordIdle'] ? 'SwordIdle' : 'Idle1', 0.2);
      }
      return;
    }

    if (this.dodgeLeftTimer > 0) {
      this.dodgeLeftTimer -= dt;
      const p = THREE.MathUtils.clamp(1 - Math.max(0, this.dodgeLeftTimer) / Math.max(0.001, this.dodgeLeftDuration), 0, 1);
      // Lướt ngang sang trái mượt theo hướng nhân vật đang quay mặt (+Z forward => left = (cos(yaw), -sin(yaw)))
      const dashSpd = 6.8 * Math.sin(Math.min(1, p * 1.15) * Math.PI);
      const leftX = Math.cos(this.yaw);
      const leftZ = -Math.sin(this.yaw);
      const nx = this.pos.x + leftX * dashSpd * dt;
      const nz = this.pos.z + leftZ * dashSpd * dt;
      const obs = this.worldObstacleProvider ? this.worldObstacleProvider() : [];
      if (!this.checkSolidMeshHit(this.pos.x, this.pos.z, nx, nz, this.pos.y, obs, false)) {
        this.pos.x = nx;
        this.pos.z = nz;
      }
      const surf = this.getCombinedSurfaceHeight(this.pos.x, this.pos.z, this.pos.y);
      if (surf > -50) this.pos.y = surf;
      this.root.position.copy(this.pos);
      this.root.rotation.y = this.yaw;
      this.body.rotation.y = 0;
      if (this.mixer) this.mixer.update(dt);
      if (this.dodgeLeftTimer <= 0) {
        this.dodgeLeftTimer = 0;
        this.playAnimation(this.isSwordDrawn && this.actions['SwordIdle'] ? 'SwordIdle' : 'Idle1', 0.2);
      }
      return;
    }

    let ix = inputVec.x;
    let iz = inputVec.z;

    if (ix !== 0 || iz !== 0) {
      this.moveTarget = null;
      this.moveQueue = [];
      this.autoRunActive = false;
      this.steerHoldTimer = 0;
      this.smoothedSteer.init = false;
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.pos.x;
      const dz = this.moveTarget.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      const threshold = this.moveTarget.threshold ?? 0.75;
      if (dist > threshold) {
        const sinC = Math.sin(camYaw), cosC = Math.cos(camYaw);
        const rawX = dx / dist, rawZ = dz / dist;
        const steered = dist > 2.2 ? this.steerAroundObstacles(rawX, rawZ, dt) : { x: rawX, z: rawZ };
        const wx = steered.x, wz = steered.z;
        ix = wx * cosC - wz * sinC;
        iz = wx * sinC + wz * cosC;
        // Hysteresis cho chạy/đi để không giật đổi Walk↔Run quanh mốc 14m
        if (dist > 14 || this.moveQueue.length > 0) {
          this.autoRunActive = true;
        } else if (dist < 5) {
          this.autoRunActive = false;
        }
        if (this.autoRunActive) {
          isShift = true;
        }
      } else {
        this.moveTarget = this.moveQueue.length > 0 ? this.moveQueue.shift()! : null;
        if (!this.moveTarget) {
          this.autoRunActive = false;
          this.steerHoldTimer = 0;
          this.smoothedSteer.init = false;
        }
      }
    }

    const sinCam = Math.sin(camYaw), cosCam = Math.cos(camYaw);
    const moveDirX = ix * cosCam + iz * sinCam;
    const moveDirZ = -ix * sinCam + iz * cosCam;

    // Quản lý năng lượng bay nhanh (Shift khi ngự kiếm): hết sẽ hạ tốc độ về bay chậm & chờ hồi >= 35%
    const hasHorizMoveInput = Math.hypot(inputVec.x, inputVec.z) > 0.05 || this.moveTarget !== null;
    if (this.isFlying) {
      const wantsBoost = isShift && hasHorizMoveInput;
      if (wantsBoost && !this.isFlightBoostExhausted && this.flightEnergy > 0) {
        this.isFlightBoosting = true;
        this.flightEnergy = Math.max(0, this.flightEnergy - this.flightEnergyDrainPerSec * dt);
        if (this.flightEnergy <= 0) {
          this.isFlightBoostExhausted = true;
          this.isFlightBoosting = false;
          eventBus.emit('ui:show_banner', '✦ Linh lực phi tốc đã cạn! Bay chậm chờ hồi năng lượng...');
        }
      } else {
        this.isFlightBoosting = false;
        this.flightEnergy = Math.min(this.maxFlightEnergy, this.flightEnergy + this.flightEnergyRegenAirPerSec * dt);
        if (this.isFlightBoostExhausted && this.flightEnergy >= this.flightEnergyRecoverThreshold) {
          this.isFlightBoostExhausted = false;
        }
      }
    } else {
      this.isFlightBoosting = false;
      this.flightEnergy = Math.min(this.maxFlightEnergy, this.flightEnergy + this.flightEnergyRegenGroundPerSec * dt);
      if (this.isFlightBoostExhausted && this.flightEnergy >= this.flightEnergyRecoverThreshold) {
        this.isFlightBoostExhausted = false;
      }
    }

    let maxSpd: number;
    if (this.isFlying || this.takeOffTimer > 0) {
      maxSpd = this.isFlightBoosting ? 26.0 : 15.0;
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
      this.updateTeaPoseAndSteam(dt);
      this.updateHandSwordPose();
      this.updateIntroHandPose(dt);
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

    // Cập nhật tiến trình NHẤN GIỮ KÉO CUNG -> GIỮ CĂNG -> THẢ MỚI BẮN (Xích Quang Tiễn)
    if (this.isHoldingBow) {
      this.bowChargeElapsed += dt;
      this.bowChargeLevel = THREE.MathUtils.clamp(this.bowChargeElapsed / this.bowMaxChargeTime, 0, 1);

      // Giữ dừng animation ngay tại tư thế kéo cung căng nhất (this.lightBeamReleaseAt) cho đến khi thả nút!
      const holdAction = this.actions[this.lightBeamActionKey];
      if (holdAction && holdAction.time >= this.lightBeamReleaseAt) {
        holdAction.time = this.lightBeamReleaseAt;
        holdAction.paused = true;
      }

      this.root.updateMatrixWorld(true);
      if (this.leftHandBone && this.rightHandBone) {
        this.leftHandBone.getWorldPosition(this.tmpLhWorld);
        this.rightHandBone.getWorldPosition(this.tmpRhWorld);
      } else {
        this.tmpLhWorld.set(this.pos.x + Math.sin(this.yaw) * 0.55, this.pos.y + 1.55, this.pos.z + Math.cos(this.yaw) * 0.55);
        this.tmpRhWorld.set(this.pos.x, this.pos.y + 1.55, this.pos.z);
      }

      // Luôn xoay nhân vật nhìn thẳng theo hướng camera khi đang ngắm kéo cung
      this.yaw = camYaw + Math.PI;
      if (this.isFirstPerson) {
        // Ở góc nhìn thứ nhất: KHÔNG xoay lệch thân so với camera để tay nắm cung luôn hiện tự nhiên đúng bên!
        this.lightBeamAimYawOffset = 0;
      } else {
        this.tmpLhInRoot.copy(this.tmpLhWorld);
        this.tmpRhInRoot.copy(this.tmpRhWorld);
        this.body.worldToLocal(this.tmpLhInRoot);
        this.body.worldToLocal(this.tmpRhInRoot);
        const ax = this.tmpLhInRoot.x - this.tmpRhInRoot.x;
        const az = this.tmpLhInRoot.z - this.tmpRhInRoot.z;
        if (ax * ax + az * az > 0.02) {
          this.lightBeamAimYawOffset = -Math.atan2(ax, az);
        }
      }

      const aimDir = this.tmpBowDir;
      if (this.bowAimTargetWorld) {
        aimDir.subVectors(this.bowAimTargetWorld, this.tmpLhWorld);
        if (aimDir.lengthSq() > 0.01) aimDir.normalize();
        else aimDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();
      } else {
        aimDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();
      }
      // Neo gốc tay cầm cung CHÍNH XÁC vào lòng bàn tay trái (không đẩy ra xa làm hở khỏi bàn tay!)
      this.tmpBowOrigin.copy(this.tmpLhWorld);

      const c = this.bowChargeLevel;
      if (this.lightBeamChargeGroup && this.lightBeamChargeSprite && this.lightBeamChargeMat && this.lightBeamBowArcMat) {
        this.lightBeamChargeGroup.visible = true;
        this.lightBeamChargeGroup.position.copy(this.tmpBowOrigin);
        this.lightBeamChargeGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), aimDir);
        const fadeIn = THREE.MathUtils.clamp(this.bowChargeElapsed * 5.0, 0, 1);
        this.lightBeamBowArcMat.opacity = fadeIn * (this.isFirstPerson ? 0.55 + c * 0.25 : 0.6 + c * 0.35);
        this.lightBeamBowArcMat.color.setHex(c >= 0.99 ? 0xfde68a : 0xfb7185);
        this.lightBeamChargeMat.opacity = fadeIn * (this.isFirstPerson ? 0.45 + c * 0.35 : 0.55 + c * 0.4);
        const orbBase = this.isFirstPerson ? 0.09 + c * 0.14 : 0.16 + c * 0.32;
        const orbSc = orbBase + Math.sin(elapsed * (20 + c * 18)) * 0.02;
        this.lightBeamChargeSprite.scale.set(orbSc, orbSc, 1);
        this.lightBeamChargeSprite.position.set(0, 0, 0.04);

        if (this.lightBeamString && this.lightBeamStringAttr) {
          this.lightBeamString.visible = true;
          this.tmpBowTop.set(0, 0.52, -0.22).applyQuaternion(this.lightBeamChargeGroup.quaternion).add(this.tmpBowOrigin);
          this.tmpBowBot.set(0, -0.52, -0.22).applyQuaternion(this.lightBeamChargeGroup.quaternion).add(this.tmpBowOrigin);
          const sa = this.lightBeamStringAttr.array as Float32Array;
          sa[0] = this.tmpBowTop.x;  sa[1] = this.tmpBowTop.y;  sa[2] = this.tmpBowTop.z;
          sa[3] = this.tmpRhWorld.x; sa[4] = this.tmpRhWorld.y; sa[5] = this.tmpRhWorld.z;
          sa[6] = this.tmpBowBot.x;  sa[7] = this.tmpBowBot.y;  sa[8] = this.tmpBowBot.z;
          this.lightBeamStringAttr.needsUpdate = true;
        }
        if (this.lightBeamArrowLine && this.lightBeamArrowAttr) {
          this.lightBeamArrowLine.visible = true;
          const aa = this.lightBeamArrowAttr.array as Float32Array;
          aa[0] = this.tmpRhWorld.x; aa[1] = this.tmpRhWorld.y; aa[2] = this.tmpRhWorld.z;
          aa[3] = this.tmpBowOrigin.x + aimDir.x * (0.28 + c * 0.24);
          aa[4] = this.tmpBowOrigin.y + aimDir.y * (0.28 + c * 0.24);
          aa[5] = this.tmpBowOrigin.z + aimDir.z * (0.28 + c * 0.24);
          this.lightBeamArrowAttr.needsUpdate = true;
        }
      }
      eventBus.emit('player:bow_charge_update', c);
    } else if (this.lightBeamCastTimer > 0) {
      // Sau khi buông tay: làm mờ cung ánh sáng & kết thúc phần thu chiêu mượt mà
      this.lightBeamCastTimer -= dt;
      const elapsedPost = this.lightBeamCastDuration - Math.max(0, this.lightBeamCastTimer);
      const fade = Math.max(0, 1 - elapsedPost / 0.22);
      if (this.lightBeamBowArcMat) this.lightBeamBowArcMat.opacity = fade * 0.7;
      if (this.lightBeamChargeMat) this.lightBeamChargeMat.opacity = fade * 0.5;
      if (fade <= 0.01 && this.lightBeamChargeGroup) {
        this.lightBeamChargeGroup.visible = false;
      }
      if (this.lightBeamCastTimer <= 0) {
        this.lightBeamCastTimer = 0;
        this.lightBeamAimYawOffset = 0;
        if (this.lightBeamChargeGroup) this.lightBeamChargeGroup.visible = false;
        if (this.lightBeamString) this.lightBeamString.visible = false;
        if (this.lightBeamArrowLine) this.lightBeamArrowLine.visible = false;
        if (this.lightBeamIsUpper && this.actions['Skill1Upper']) {
          this.actions['Skill1Upper'].fadeOut(0.18);
        }
        this.lightBeamReleaseCb = null;
        this.lightBeamIsUpper = false;
      }
    }

    // Đồng bộ 2 nhịp chém lưỡi liềm kiếm khí chính xác theo 2 cú vung kiếm chính trong Skill_2_SwordCombo.glb
    // Peaks đã đo trực tiếp từ Blender: f=48 (1.60s), f=73 (2.43s)
    // Đánh thường tia phép 3 giai đoạn (Nữ Kiếm Khách — Basic_Attack_Magic.glb)
    if (this.selectedModelId === 'nu_kiem_khach' && this.currentActionName === 'Attack' && this.isAttacking && this.rightHandBone) {
      const atkAct = this.actions['Attack'];
      if (atkAct) {
        this.ensureMagicAtkVfx();
        const t = atkAct.time;
        const handPos = new THREE.Vector3();
        this.root.updateMatrixWorld(true);
        this.rightHandBone.getWorldPosition(handPos);
        const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();

        // Giai đoạn 1 (f=4..22, t=0.10..0.76s): Tụ hạt linh khí mềm three.quarks vào lòng bàn tay phải
        if (t >= 0.06 && t < 0.78 && !this.magicAtkReleased) {
          const p = THREE.MathUtils.clamp((t - 0.06) / 0.70, 0, 1);
          const chargePos = handPos.clone().addScaledVector(fwd, 0.12);
          if (this.quarksVfx) {
            this.quarksVfx.updateChargeEffect(true, chargePos, p);
            if (this.magicAtkChargeGroup) this.magicAtkChargeGroup.visible = false;
          } else if (this.magicAtkChargeGroup && this.magicAtkOrbMesh && this.magicAtkRingMesh) {
            this.magicAtkChargeGroup.visible = true;
            this.magicAtkChargeGroup.position.copy(chargePos);
            const orbSc = THREE.MathUtils.lerp(0.35, 1.35, p) * (1 - p * 0.18 + Math.sin(elapsed * (18 + p * 26)) * 0.08);
            this.magicAtkOrbMesh.scale.setScalar(orbSc);
            this.magicAtkRingMesh.rotation.z += dt * (4.0 + p * 12.0);
            this.magicAtkRingMesh.rotation.y = this.yaw;
            this.magicAtkRingMesh.scale.setScalar(THREE.MathUtils.lerp(1.35, 0.65, p));
          }
        } else {
          if (this.quarksVfx) this.quarksVfx.updateChargeEffect(false);
          if (this.magicAtkChargeGroup) this.magicAtkChargeGroup.visible = false;
        }

        // Giai đoạn 2 (t >= 0.78s, frame ~24): Bùng hạt năng lượng & khói sáng three.quarks + phóng tia phép!
        if (!this.magicAtkReleased && t >= 0.78) {
          this.magicAtkReleased = true;
          if (this.quarksVfx) this.quarksVfx.updateChargeEffect(false);
          if (this.magicAtkChargeGroup) this.magicAtkChargeGroup.visible = false;
          const releaseOrigin = handPos.clone().addScaledVector(fwd, 0.22);
          if (this.quarksVfx) {
            this.quarksVfx.spawnReleaseBurst(releaseOrigin, fwd);
          } else if (this.magicAtkShockMesh) {
            this.magicAtkShockMesh.visible = true;
            this.magicAtkShockMesh.position.copy(releaseOrigin);
            this.magicAtkShockMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fwd);
            this.magicAtkShockMesh.scale.setScalar(0.5);
            (this.magicAtkShockMesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
            this.magicAtkShockTimer = 0.30;
          }
          if (this.magicAtkReleaseCb) {
            const cb = this.magicAtkReleaseCb;
            this.magicAtkReleaseCb = null;
            cb(handPos.clone().addScaledVector(fwd, 0.25), fwd.clone());
          }
        }
      }
    } else {
      if (this.quarksVfx) this.quarksVfx.updateChargeEffect(false);
      if (this.magicAtkChargeGroup && this.magicAtkChargeGroup.visible) {
        this.magicAtkChargeGroup.visible = false;
        this.magicAtkReleaseCb = null;
      }
    }

    if (this.magicAtkShockTimer > 0 && this.magicAtkShockMesh) {
      this.magicAtkShockTimer = Math.max(0, this.magicAtkShockTimer - dt);
      const u = 1 - this.magicAtkShockTimer / 0.30;
      this.magicAtkShockMesh.scale.setScalar(0.5 + u * 4.2);
      (this.magicAtkShockMesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.92;
      if (this.magicAtkShockTimer <= 0) {
        this.magicAtkShockMesh.visible = false;
      }
    }

    // Chiêu 1 nhân vật nam — Great_Sword_Casting.glb:
    // Giai đoạn 1 (0..2.30s): vòng tròn ma pháp dưới chân + hạt embers hút vào mũi kiếm
    // Giai đoạn 2 (2.30s): bổ kiếm đập đất bùng chớp + 2 vòng sóng xung kích + bụi đất
    // Giai đoạn 3 (2.30..4.80s): vòng ma pháp mờ dần & dư chấn lắng xuống
    if (this.selectedModelId !== 'nu_kiem_khach' && this.currentActionName === 'Skill1' && this.isKicking && this.rightHandBone) {
      const s1Act = this.actions['Skill1'];
      if (s1Act) {
        if (!this.maleS1CircleMesh) {
          const cGeo = new THREE.RingGeometry(0.95, 1.12, 48);
          this.maleS1CircleMat = new THREE.MeshBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          this.maleS1CircleMesh = new THREE.Mesh(cGeo, this.maleS1CircleMat);
          this.maleS1CircleMesh.rotation.x = -Math.PI * 0.5;
          this.maleS1CircleMesh.position.y = 0.08;
          this.body.add(this.maleS1CircleMesh);

          this.maleS1Ring1Mat = new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          this.maleS1Ring1 = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.02, 48), this.maleS1Ring1Mat);
          this.maleS1Ring1.rotation.x = -Math.PI * 0.5;
          this.maleS1Ring1.visible = false;
          this.scene.add(this.maleS1Ring1);

          this.maleS1Ring2Mat = new THREE.MeshBasicMaterial({
            color: 0xfb923c,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          this.maleS1Ring2 = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 48), this.maleS1Ring2Mat);
          this.maleS1Ring2.rotation.x = -Math.PI * 0.5;
          this.maleS1Ring2.visible = false;
          this.scene.add(this.maleS1Ring2);
        }

        const t = s1Act.time;
        this.root.updateMatrixWorld(true);
        const handPos = new THREE.Vector3();
        this.rightHandBone.getWorldPosition(handPos);

        // Vòng tròn ma pháp dưới chân xoay chậm khi tụ lực, mờ dần ở giai đoạn 3
        if (this.maleS1CircleMesh && this.maleS1CircleMat) {
          this.maleS1CircleMesh.visible = true;
          this.maleS1CircleMesh.rotation.z += dt * (t < 2.30 ? 1.2 + (t / 2.3) * 2.2 : 0.4);
          if (t < 2.30) {
            const p = THREE.MathUtils.clamp(t / 1.0, 0, 1);
            this.maleS1CircleMat.opacity = p * 0.72;
            this.maleS1CircleMesh.scale.setScalar(0.85 + Math.sin(elapsed * 5) * 0.04);
          } else {
            const fade = Math.max(0, 1 - (t - 2.30) / 1.8);
            this.maleS1CircleMat.opacity = fade * 0.65;
          }
        }

        if (t >= 0.35 && t < 2.28 && !this.maleSkill1Triggered && this.quarksVfx) {
          this.quarksVfx.updateChargeEffect(true, handPos, THREE.MathUtils.clamp((t - 0.35) / 1.9, 0, 1));
        } else if (!this.maleSkill1Triggered && t >= 2.30) {
          this.maleSkill1Triggered = true;
          if (this.quarksVfx) this.quarksVfx.updateChargeEffect(false);
          const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();
          const impactPos = this.pos.clone().addScaledVector(fwd, 1.45);
          impactPos.y = this.pos.y + 0.08;
          if (this.quarksVfx) {
            this.quarksVfx.spawnSwordSlamBurst(impactPos);
          }
          if (this.maleS1Ring1 && this.maleS1Ring1Mat) {
            this.maleS1Ring1.visible = true;
            this.maleS1Ring1.position.copy(impactPos);
            this.maleS1Ring1.scale.setScalar(0.4);
            this.maleS1Ring1Mat.opacity = 0.95;
          }
          if (this.maleS1Ring2 && this.maleS1Ring2Mat) {
            this.maleS1Ring2.visible = true;
            this.maleS1Ring2.position.copy(impactPos).add(new THREE.Vector3(0, 0.03, 0));
            this.maleS1Ring2.scale.setScalar(0.25);
            this.maleS1Ring2Mat.opacity = 0.85;
          }
          this.maleS1ShockTimer = 0.68;
          if (this.maleSkill1ImpactCb) {
            const cb = this.maleSkill1ImpactCb;
            this.maleSkill1ImpactCb = null;
            cb(impactPos);
          }
        }
      }
    } else if (this.maleS1CircleMesh && this.maleS1CircleMesh.visible) {
      this.maleS1CircleMesh.visible = false;
    }

    if (this.maleS1ShockTimer > 0) {
      this.maleS1ShockTimer = Math.max(0, this.maleS1ShockTimer - dt);
      const u = 1 - this.maleS1ShockTimer / 0.68;
      const easeOut = 1 - Math.pow(1 - u, 3);
      if (this.maleS1Ring1 && this.maleS1Ring1Mat) {
        this.maleS1Ring1.scale.setScalar(0.4 + easeOut * 6.8);
        this.maleS1Ring1Mat.opacity = (1 - u) * 0.9;
        if (this.maleS1ShockTimer <= 0) this.maleS1Ring1.visible = false;
      }
      if (this.maleS1Ring2 && this.maleS1Ring2Mat) {
        const u2 = Math.max(0, (u - 0.12) / 0.88);
        const e2 = 1 - Math.pow(1 - u2, 2.5);
        this.maleS1Ring2.scale.setScalar(0.25 + e2 * 5.2);
        this.maleS1Ring2Mat.opacity = (1 - u2) * 0.78;
        if (this.maleS1ShockTimer <= 0) this.maleS1Ring2.visible = false;
      }
    }

    if (this.swordComboSlashCb) {
      const s2 = this.actions['Skill2'];
      if (this.currentActionName === 'Skill2' && s2 && this.isKicking) {
        const t = s2.time;
        const slashTimes = [1.92, 2.78];
        for (let i = 0; i < slashTimes.length; i++) {
          const bit = 1 << i;
          if (!(this.swordComboTriggeredMask & bit) && t >= slashTimes[i]) {
            this.swordComboTriggeredMask |= bit;
            const origin = new THREE.Vector3(this.pos.x, this.pos.y + 1.25, this.pos.z);
            if (this.rightHandBone) {
              this.root.updateMatrixWorld(true);
              this.rightHandBone.getWorldPosition(origin);
              origin.y = Math.max(this.pos.y + 0.9, origin.y);
            }
            this.swordComboSlashCb(i, origin);
          }
        }
      } else {
        this.swordComboSlashCb = null;
        this.swordComboTriggeredMask = 0;
      }
    }

    // Khiên đỡ năng lượng phía trước (KHÔNG tự hết theo thời gian; giữ tới khi hết độ bền hoặc người chơi di chuyển/tắt)
    if (this.isSwordCrouching) {
      const wantsMove = Math.abs(inputVec.x) > 0.05 || Math.abs(inputVec.z) > 0.05 || this.moveTarget !== null;
      if (wantsMove || this.isFlying || this.isSitting) {
        this.endSwordGuard(false);
      } else {
        this.vel.set(0, 0, 0);
        if (this.frontShieldMesh && this.frontShieldMat) {
          this.frontShieldMesh.visible = true;
          this.frontShieldFlash = Math.max(0, this.frontShieldFlash - dt * 3.5);
          // Hiệu ứng hình thành & lan tỏa mượt khi mở khiên (0.18 -> 1.08 -> 1.0, xoay nhẹ khóa ấn)
          this.frontShieldFormProgress = Math.min(1, this.frontShieldFormProgress + dt / 0.44);
          const fp = this.frontShieldFormProgress;
          const easeOut = 1 - Math.pow(1 - fp, 3);
          const overshoot = fp < 1 ? Math.sin(fp * Math.PI) * 0.11 : 0;
          const ratio = this.swordGuardDurability / Math.max(1, this.swordGuardMaxDurability);
          const pulse = (0.18 + easeOut * 0.82 + overshoot) + Math.sin(elapsed * 5.0) * 0.03 * easeOut + this.frontShieldFlash * 0.12;
          this.frontShieldMesh.scale.setScalar(pulse);
          this.frontShieldMesh.rotation.z = (1 - easeOut) * 0.42;
          this.frontShieldMat.opacity = Math.min(1, (0.58 + ratio * 0.28 + this.frontShieldFlash * 0.3) * easeOut);
          this.frontShieldMat.color.setHex(ratio > 0.55 ? 0xbae6fd : ratio > 0.25 ? 0xfde68a : 0xfb7185);
          if (this.frontShieldRippleMesh && this.frontShieldRippleMat) {
            if (this.frontShieldRippleTimer > 0) {
              this.frontShieldRippleTimer = Math.max(0, this.frontShieldRippleTimer - dt);
              const u = 1 - this.frontShieldRippleTimer / 0.50;
              this.frontShieldRippleMesh.visible = true;
              this.frontShieldRippleMesh.scale.setScalar(0.18 + u * 1.75);
              this.frontShieldRippleMat.opacity = (1 - u) * 0.88;
            } else {
              this.frontShieldRippleMesh.visible = false;
            }
          }
        }
      }
    } else if (this.frontShieldMesh) {
      this.frontShieldMesh.visible = false;
      if (this.frontShieldRippleMesh) this.frontShieldRippleMesh.visible = false;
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
    // XỬ LÝ CHUỖI CƯỠI KIẾM: NHẢY LÊN KIẾM (Jumping_ride.glb) -> ĐANG CƯỠI (Idel_riding_leap)
    // Đồng bộ đường bay của phi kiếm: xuất hiện sau lưng -> bay vòng qua hông phải -> luồn xuống dưới 2 chân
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

      const rawProgress = 1 - Math.max(0, this.takeOffTimer) / Math.max(0.001, this.takeOffDuration);
      const p = THREE.MathUtils.clamp(rawProgress, 0, 1);

      // Đồng bộ độ cao nhân vật khớp với khung hình Jumping_ride.glb (30fps, frames 1..58):
      // p 0.00..0.18: khuỵu chân lấy đà (chưa rời mặt đất)
      // p 0.18..0.44: bật nhảy lên đỉnh không trung
      // p 0.44..0.68: hạ xuống nhẹ để đáp lên phi kiếm đang lơ lửng
      // p 0.68..1.00: nhún gối hấp thụ lực trên kiếm và đứng vững
      let lift = 0;
      if (p < 0.18) {
        lift = 0;
      } else if (p < 0.44) {
        const u = (p - 0.18) / 0.26;
        // Ease-out nhanh khi rời đất đạt đỉnh
        lift = (this.takeOffHoverLift + 0.55) * Math.sin(u * Math.PI * 0.5);
      } else if (p < 0.68) {
        const u = (p - 0.44) / 0.24;
        const smoothU = u * u * (3 - 2 * u);
        lift = (this.takeOffHoverLift + 0.55) - 0.55 * smoothU;
      } else {
        lift = this.takeOffHoverLift;
      }
      this.pos.y = this.takeOffStartY + lift;
      this.vel.y = 0;

      const takeOffNextX = this.pos.x + this.vel.x * dt;
      const takeOffNextZ = this.pos.z + this.vel.z * dt;
      const takeOffObs = this.worldObstacleProvider ? this.worldObstacleProvider() : [];
      if (!this.checkSolidMeshHit(this.pos.x, this.pos.z, takeOffNextX, takeOffNextZ, this.pos.y, takeOffObs, true)) {
        this.pos.x = takeOffNextX;
        this.pos.z = takeOffNextZ;
      }

      // Diễn hoạt thanh phi kiếm bay lượn vòng cung rộng sau lưng -> luồn phẳng ngang dưới 2 bàn chân
      this.flyingSwordMesh.visible = true;
      this.updateTakeOffSwordArc(p, dt);

      if (this.takeOffTimer <= 0) {
        // Hoàn tất động tác nhảy lên, khóa thanh kiếm nằm phẳng xuôi theo chân & chuyển sang Riding!
        this.takeOffTimer = 0;
        this.isFlying = true;
        this.vel.y = 0;
        this.playAnimation('Riding', 0.25);
        this.updateSwordAlignedToFeet(dt, 0, false, true);
        eventBus.emit('player:flight_state', true);
        eventBus.emit('ui:show_banner', '✦ Ngự Kiếm Phi Hành! (WASD: Lướt • Shift: Phi Tốc • Space: Lên • Ctrl: Xuống • F: Tiếp đất)');
      }
    } else if (this.isFlying) {
      // Đang trong trạng thái Cưỡi Kiếm Phi Hành: chỉ bay nhanh (NinjaIdle) khi còn năng lượng phi tốc
      const flySpd = Math.hypot(this.vel.x, this.vel.z);
      const boostingAnim = this.isFlightBoosting && flySpd > 2.5;
      if (boostingAnim && this.actions['NinjaIdle']) {
        this.playAnimation('NinjaIdle', 0.22);
        if (this.actions['NinjaIdle']) {
          this.actions['NinjaIdle'].timeScale = THREE.MathUtils.clamp(flySpd / 18.0, 1.0, 1.45);
        }
      } else {
        this.playAnimation('Riding', 0.25);
        if (this.actions['Riding']) {
          this.actions['Riding'].timeScale = THREE.MathUtils.clamp(0.85 + (flySpd / 16.0) * 0.45, 0.85, 1.3);
        }
      }
      this.flyingSwordMesh.visible = true;
      this.updateSwordAlignedToFeet(dt, flySpd, boostingAnim, false);

      let targetVy = 0;
      if (isJumping) {
        targetVy = 14.0;
        this.landTimer = 0;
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
      const canJumpDown = surfaceY > -50 && Math.max(0, this.pos.y - surfaceY) <= this.dismountJumpMaxHeight;
      if (canJumpDown !== this.lastCanDismountJump) {
        this.lastCanDismountJump = canJumpDown;
        eventBus.emit('player:can_dismount_jump_change', canJumpDown);
      }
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
      if (this.pos.y > 140) {
        this.pos.y = 140;
        if (this.vel.y > 0) this.vel.y = 0;
      } else if (this.pos.y < -12) {
        this.pos.y = -12;
        if (this.vel.y < 0) this.vel.y = 0;
      }
    } else if (this.dismountTimer > 0) {
      // =========================================================================
      // XỬ LÝ NHẢY XUỐNG KHỎI KIẾM (Dismount_Jump.glb) KHI NGỪNG BAY HOẶC HẠ THẤP
      // =========================================================================
      this.dismountTimer -= dt;
      if (this.actions['DismountJump'] && this.currentActionName !== 'DismountJump') {
        this.playDirectAction('DismountJump', 0.14);
      }
      const p = THREE.MathUtils.clamp(
        1 - Math.max(0, this.dismountTimer) / Math.max(0.001, this.dismountDuration),
        0,
        1
      );

      // Đồng bộ độ cao từ vị trí kiếm lơ lửng đáp mượt xuống mặt đất:
      // p 0.00..0.22: khuỵu lấy đà trên kiếm
      // p 0.22..0.54: bật nhảy rơi mượt xuống mặt đất
      // p 0.54..1.00: khuỵu gối tiếp đất & đứng thẳng dậy
      const curSurface = this.getCombinedSurfaceHeight(this.pos.x, this.pos.z, this.pos.y);
      if (curSurface > -50) {
        this.dismountTargetY = curSurface;
      }
      if (p < 0.22) {
        this.pos.y = this.dismountStartY;
      } else if (p < 0.54) {
        const u = (p - 0.22) / 0.32;
        const smoothFall = u * u * (3 - 2 * u);
        // Thêm nhịp bật nhẹ ban đầu trước khi rơi xuống đất
        const hop = Math.sin(u * Math.PI) * 0.28;
        this.pos.y = THREE.MathUtils.lerp(this.dismountStartY, this.dismountTargetY, smoothFall) + hop;
      } else {
        this.pos.y = this.dismountTargetY;
        this.isGrounded = true;
      }

      // Cho phép trượt nhẹ về trước khi bật nhảy xuống
      const glideScale = p < 0.54 ? 0.55 : 0.0;
      if (glideScale > 0) {
        const gx = this.pos.x + this.vel.x * dt * glideScale;
        const gz = this.pos.z + this.vel.z * dt * glideScale;
        const obs = this.worldObstacleProvider ? this.worldObstacleProvider() : [];
        if (!this.checkSolidMeshHit(this.pos.x, this.pos.z, gx, gz, this.pos.y, obs, false)) {
          this.pos.x = gx;
          this.pos.z = gz;
        }
      } else {
        this.vel.x *= Math.exp(-12 * dt);
        this.vel.z *= Math.exp(-12 * dt);
      }

      // Thanh kiếm thu nhỏ & tan biến kèm vòng sóng linh khí ngay sau khi nhân vật rời chân (p 0.00 -> 0.42)
      if (p < 0.42) {
        const u = p / 0.42;
        this.flyingSwordMesh.visible = true;
        this.flyingSwordMesh.scale.setScalar(Math.max(0.01, 1 - u * u));
        this.updateSwordFlightVFX(dt, 4, false, 1 - u);
      } else {
        this.flyingSwordMesh.visible = false;
        this.resetFlyingSwordTransform();
      }

      // Nếu người chơi nhấn WASD sau khi đã chạm đất nhún xong (p >= 0.78), cho di chuyển luôn
      const wantsMoveNow = Math.hypot(inputVec.x, inputVec.z) > 0.1 || this.moveTarget !== null;
      if (this.dismountTimer <= 0 || (p >= 0.78 && wantsMoveNow)) {
        this.dismountTimer = 0;
        this.pos.y = this.dismountTargetY;
        this.vel.y = 0;
        this.isGrounded = true;
        this.flyingSwordMesh.visible = false;
        this.resetFlyingSwordTransform();
        this.ridingBodyYawOffset = 0;
        if (!wantsMoveNow) {
          this.playAnimation('Idle1', 0.25);
        }
      }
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
        if (this.moveBlockedTimer > 1.1) {
          this.moveTarget = null;
          this.moveQueue = [];
          this.autoRunActive = false;
          this.steerHoldTimer = 0;
          this.smoothedSteer.init = false;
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

      // Quản lý animation đi bộ dưới đất (chỉ chuyển đổi khi không trong chiêu Quyền/Cước/Ngồi/Khiên đỡ)
      const hSpd = Math.hypot(this.vel.x, this.vel.z);
      if (!this.isAttacking && !this.isKicking && !this.isTransitioningSit && !this.isPlayingJumpAnim && !this.isSwordCrouching) {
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
            if (!this.isPlayingAwakening && this.currentActionName !== 'WithdrawSword' && this.currentActionName !== 'SheathSword') {
              const idleTarget = this.isSwordDrawn
                ? (this.isSwordCrouching && this.actions['SwordCrouch']
                    ? 'SwordCrouch'
                    : this.actions['SwordIdle']
                    ? 'SwordIdle'
                    : 'Idle1')
                : 'Idle1';
              this.playAnimation(idleTarget, 0.25);
            }
          } else {
            if (this.isPlayingAwakening) {
              this.stopAwakeningIntro();
            }
            const isRunning = isShift || hSpd > 3.2;
            if (isRunning) {
              this.playAnimation('Run', 0.2);
              if (this.actions['Run']) {
                this.actions['Run'].timeScale = THREE.MathUtils.clamp(hSpd / 4.2, 0.9, 1.25);
              }
            } else if (this.isSwordDrawn && this.isSwordCrouching && this.actions['SwordCrouch']) {
              this.playAnimation('SwordCrouch', 0.2);
              this.actions['SwordCrouch'].timeScale = THREE.MathUtils.clamp(hSpd / 1.55, 0.85, 1.15);
            } else if (this.isSwordDrawn && this.actions['SwordWalk']) {
              this.playAnimation('SwordWalk', 0.2);
              this.actions['SwordWalk'].timeScale = THREE.MathUtils.clamp(hSpd / 1.65, 0.85, 1.15);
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

    // Xoay nhân vật theo hướng di chuyển (chỉ xoay khi không đang tung đòn quyền/cước hoặc đang phát hoạt ảnh nhập thế)
    let dYaw = 0;
    if (this.isFirstPerson && !this.isPlayingAwakening) {
      this.yaw = camYaw + Math.PI;
    } else if (!this.isPlayingAwakening && hSpd > 0.35 && !this.isAttacking && !this.isKicking) {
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

    // Căn chiều đứng nhân vật + thanh phi kiếm thẳng hàng tuyệt đối theo hướng bay (+Z) khi Ngự Kiếm
    // Khi đang giương cung Xích Quang Tiễn: xoay thân để tay giương cung hướng thẳng tắp về phía trước!
    let targetBodyYawOffset = 0;
    if (this.isHoldingBow || (this.lightBeamCastTimer > 0 && !this.lightBeamReleased)) {
      targetBodyYawOffset = this.lightBeamAimYawOffset;
    } else if ((this.isFlying || this.takeOffTimer > 0) && this.leftFootBone && this.rightFootBone) {
      if (this.currentActionName === 'Riding' || this.currentActionName === 'RidingLeap') {
        this.root.updateMatrixWorld(true);
        const charObj = this.characterModel || this.body;
        this.leftFootBone.getWorldPosition(this.tmpCharFootL);
        this.rightFootBone.getWorldPosition(this.tmpCharFootR);
        this.body.worldToLocal(this.tmpCharFootL);
        this.body.worldToLocal(this.tmpCharFootR);
        const dx = this.tmpCharFootL.x - this.tmpCharFootR.x;
        const dz = this.tmpCharFootL.z - this.tmpCharFootR.z;
        if (dx * dx + dz * dz > 0.004 && charObj) {
          // Xoay this.body để đường nối 2 bàn chân (chân sau -> chân trước) thẳng tắp theo +Z (hướng bay!)
          const angFromZ = Math.atan2(dx, dz);
          this.ridingBodyYawOffset = -angFromZ;
        }
      }
      targetBodyYawOffset = this.ridingBodyYawOffset;
    }
    const yk = 1 - Math.exp(-9 * dt);
    let dBodyYaw = ((targetBodyYawOffset - this.bodyYawOffsetVisual + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (dBodyYaw < -Math.PI) dBodyYaw += Math.PI * 2;
    this.bodyYawOffsetVisual += dBodyYaw * yk;
    this.body.rotation.y = this.bodyYawOffsetVisual;
    this.body.rotation.z = this.bankRoll;

    // Cập nhật dải sợi linh khí bay lượn 3D trong không gian thế giới
    this.updateWorldSwordTrail(dt);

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
   * Tính toán vị trí tâm & góc xoay (yaw) chính xác dưới lòng 2 bàn chân trong không gian local của this.body
   * giúp thanh phi kiếm luôn nằm phẳng ngang và xuôi đúng theo đường nối giữa 2 bàn chân (từ chân sau -> chân trước)
   */
  private computeFootSwordTarget(): { pos: THREE.Vector3; yaw: number } {
    const outPos = new THREE.Vector3(0.03, 0.035, 0.01);
    let outYaw = 0.26;
    if (!this.leftFootBone || !this.rightFootBone) return { pos: outPos, yaw: outYaw };

    this.root.updateMatrixWorld(true);
    this.leftFootBone.getWorldPosition(this.swordFootTmpL);
    this.rightFootBone.getWorldPosition(this.swordFootTmpR);
    this.body.worldToLocal(this.swordFootTmpL);
    this.body.worldToLocal(this.swordFootTmpR);

    let soleY = Math.min(this.swordFootTmpL.y, this.swordFootTmpR.y) - 0.085;
    if (this.leftToeBone && this.rightToeBone) {
      this.leftToeBone.getWorldPosition(this.swordToeTmpL);
      this.rightToeBone.getWorldPosition(this.swordToeTmpR);
      this.body.worldToLocal(this.swordToeTmpL);
      this.body.worldToLocal(this.swordToeTmpR);
      soleY = Math.min(this.swordToeTmpL.y, this.swordToeTmpR.y) - 0.052;
    }

    const midX = (this.swordFootTmpL.x + this.swordFootTmpR.x) * 0.5;
    const midZ = (this.swordFootTmpL.z + this.swordFootTmpR.z) * 0.5;
    outPos.set(midX, THREE.MathUtils.clamp(soleY, 0.015, 0.28), midZ);

    // Khi bay nhanh (NinjaIdle), GIỮ NGUYÊN hướng chiều mũi kiếm giống tư thế cưỡi kiếm bình thường
    // để tránh thanh kiếm bị xoay ngang hoặc lật ngược 180° theo vị trí chân của Ninja_Idle.glb
    if (this.currentActionName === 'NinjaIdle') {
      outYaw = this.ridingSwordBaseYaw;
    } else {
      const dx = this.swordFootTmpL.x - this.swordFootTmpR.x;
      const dz = this.swordFootTmpL.z - this.swordFootTmpR.z;
      if (dx * dx + dz * dz > 0.002) {
        // ridePivot có mũi kiếm dọc +X khi flyingSwordMesh.rotation.y = 0
        // Luôn giữ đầu mũi kiếm không bị đảo chiều ngược lại khi chân bắt chéo
        const sx = dx < 0 ? -dx : dx;
        const sz = dx < 0 ? -dz : dz;
        outYaw = Math.atan2(-sz, sx);
        if (this.currentActionName === 'Riding') {
          this.ridingSwordBaseYaw = outYaw;
        }
      }
    }
    return { pos: outPos, yaw: outYaw };
  }

  /**
   * Đảm bảo dải sợi linh khí 3D gắn vào scene (không gắn vào player) để khi bay lượn cong,
   * dải sợi uốn cong mềm mại trong không gian và tự tan biến dần khi xa khỏi chuôi kiếm.
   */
  private ensureTrailAttached(): void {
    if (this.swordTrailAttached || !this.root.parent) return;
    this.root.parent.add(this.swordTrailGroup);
    this.swordTrailAttached = true;
  }

  private clearWorldSwordTrail(): void {
    this.swordTrailGroup.visible = false;
    if (this.quarksVfx) {
      this.quarksVfx.updateSwordFlightMist(false);
    }
    for (let i = 0; i < this.TRAIL_SEGMENTS; i++) {
      this.trailAges[i] = 999;
    }
    for (const m of this.moteData) {
      m.age = 99;
    }
    if (this.trailMoteCol) {
      const arr = this.trailMoteCol.array as Float32Array;
      arr.fill(0);
      this.trailMoteCol.needsUpdate = true;
    }
  }

  private updateWorldSwordTrail(dt: number): void {
    const active = this.flyingSwordMesh.visible && (this.isFlying || this.takeOffTimer > 0);
    if (!active) {
      if (this.swordTrailGroup.visible) {
        this.clearWorldSwordTrail();
      }
      return;
    }
    this.ensureTrailAttached();
    if (!this.swordTrailAttached) return;
    this.swordTrailGroup.visible = true;

    this.root.updateMatrixWorld(true);
    this.swordPommelAnchor.getWorldPosition(this.tmpPommelWorld);
    this.tmpSwordDirWorld.set(-1, 0, 0).applyQuaternion(this.flyingSwordMesh.getWorldQuaternion(this.headWorldQuatTmp)).normalize();

    const flySpd = Math.hypot(this.vel.x, this.vel.z);
    if (this.quarksVfx) {
      this.quarksVfx.updateSwordFlightMist(true, this.tmpPommelWorld, flySpd > 8 || this.takeOffTimer > 0);
      if (this.trailMotes) this.trailMotes.visible = false;
    }
    const speedFactor = THREE.MathUtils.clamp(flySpd / 16.0, 0, 1.6);
    const maxLife = this.takeOffTimer > 0 ? 0.28 : THREE.MathUtils.lerp(0.22, 0.34, Math.min(1, speedFactor));
    const driftSpeed = this.takeOffTimer > 0 ? 0.65 : THREE.MathUtils.lerp(0.60, 0.25, Math.min(1, speedFactor));

    // Dịch điểm cũ dần về phía sau đuôi kiếm khi đứng lơ lửng để dải sợi vẫn bay phất phơ tự nhiên như phim tu tiên
    for (let i = 0; i < this.TRAIL_SEGMENTS; i++) {
      this.trailAges[i] += dt;
      if (i > 0 && this.trailAges[i] < 10) {
        this.trailPoints[i].addScaledVector(this.tmpSwordDirWorld, driftSpeed * dt);
        this.trailPoints[i].y += Math.sin(this.swordFxTime * 4.5 - i * 0.35) * 0.08 * dt;
      }
    }

    // Luôn neo điểm đầu vào chính xác chóp chuôi/đuôi kiếm
    this.trailPoints[0].copy(this.tmpPommelWorld);
    this.trailAges[0] = 0;

    this.trailSampleTimer += dt;
    const sampleInterval = 0.016;
    if (this.trailSampleTimer >= sampleInterval) {
      this.trailSampleTimer = 0;
      for (let i = this.TRAIL_SEGMENTS - 1; i >= 1; i--) {
        this.trailPoints[i].copy(this.trailPoints[i - 1]);
        this.trailAges[i] = this.trailAges[i - 1];
      }
      this.trailPoints[0].copy(this.tmpPommelWorld);
      this.trailAges[0] = 0;
    }

    // Cập nhật hình học 4 sợi lụa linh khí mảnh uốn lượn & mờ dần về 0 khi xa kiếm
    for (const r of this.trailRibbons) {
      const pArr = r.posAttr.array as Float32Array;
      const cArr = r.colAttr.array as Float32Array;
      for (let i = 0; i < this.TRAIL_SEGMENTS; i++) {
        const pt = this.trailPoints[i];
        const ageNorm = THREE.MathUtils.clamp(this.trailAges[i] / maxLife, 0, 1);
        const idxNorm = i / (this.TRAIL_SEGMENTS - 1);
        const lifeFade = Math.pow(1 - Math.max(ageNorm, idxNorm), 2.8);
        const width = r.baseWidth * 0.52 * Math.pow(1 - idxNorm * 0.96, 1.45) * (0.55 + speedFactor * 0.32);

        const prev = i > 0 ? this.trailPoints[i - 1] : pt;
        const next = i < this.TRAIL_SEGMENTS - 1 ? this.trailPoints[i + 1] : pt;
        this.tmpRibbonTan.subVectors(prev, next);
        if (this.tmpRibbonTan.lengthSq() < 1e-6) {
          this.tmpRibbonTan.copy(this.tmpSwordDirWorld);
        } else {
          this.tmpRibbonTan.normalize();
        }
        this.tmpRibbonSide.crossVectors(this.tmpRibbonTan, this.tmpRibbonUp);
        if (this.tmpRibbonSide.lengthSq() < 1e-6) {
          this.tmpRibbonSide.set(1, 0, 0);
        } else {
          this.tmpRibbonSide.normalize();
        }

        // Gợn sóng xoắn ốc tự nhiên càng xa đuôi kiếm càng mềm rộng
        const spread = Math.sin(idxNorm * Math.PI * 0.85);
        const wave = Math.sin(this.swordFxTime * r.waveFreq - i * 0.28 + r.phase) * r.waveAmp * spread;
        const lift = Math.cos(this.swordFxTime * (r.waveFreq * 0.8) - i * 0.24 + r.phase) * (r.waveAmp * 0.45) * spread + r.vertOffset * spread;

        this.tmpRibbonCenter.copy(pt).addScaledVector(this.tmpRibbonSide, wave);
        this.tmpRibbonCenter.y += lift;

        const vi = i * 2 * 3;
        pArr[vi]     = this.tmpRibbonCenter.x - this.tmpRibbonSide.x * width;
        pArr[vi + 1] = this.tmpRibbonCenter.y - this.tmpRibbonSide.y * width;
        pArr[vi + 2] = this.tmpRibbonCenter.z - this.tmpRibbonSide.z * width;

        pArr[vi + 3] = this.tmpRibbonCenter.x + this.tmpRibbonSide.x * width;
        pArr[vi + 4] = this.tmpRibbonCenter.y + this.tmpRibbonSide.y * width;
        pArr[vi + 5] = this.tmpRibbonCenter.z + this.tmpRibbonSide.z * width;

        const intensity = lifeFade * (0.16 + Math.min(0.20, speedFactor * 0.14));
        const cr = r.color.r * intensity;
        const cg = r.color.g * intensity;
        const cb = r.color.b * intensity;
        cArr[vi]     = cr; cArr[vi + 1] = cg; cArr[vi + 2] = cb;
        cArr[vi + 3] = cr; cArr[vi + 4] = cg; cArr[vi + 5] = cb;
      }
      r.posAttr.needsUpdate = true;
      r.colAttr.needsUpdate = true;
    }

    // Sinh & cập nhật hạt linh khí nhỏ li ti (chỉ dùng fallback khi chưa có three.quarks)
    if (!this.quarksVfx && this.trailMotePos && this.trailMoteCol) {
      this.moteSpawnTimer += dt;
      const spawnEvery = flySpd > 6 || this.takeOffTimer > 0 ? 0.025 : 0.055;
      while (this.moteSpawnTimer >= spawnEvery) {
        this.moteSpawnTimer -= spawnEvery;
        const dead = this.moteData.find((m) => m.age >= m.life);
        if (dead) {
          dead.x = this.tmpPommelWorld.x + (Math.random() - 0.5) * 0.14;
          dead.y = this.tmpPommelWorld.y + (Math.random() - 0.5) * 0.08;
          dead.z = this.tmpPommelWorld.z + (Math.random() - 0.5) * 0.14;
          dead.vx = this.tmpSwordDirWorld.x * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.55;
          dead.vy = 0.2 + Math.random() * 0.45;
          dead.vz = this.tmpSwordDirWorld.z * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.55;
          dead.age = 0;
          dead.life = 0.45 + Math.random() * 0.45;
        }
      }
      const mp = this.trailMotePos.array as Float32Array;
      const mc = this.trailMoteCol.array as Float32Array;
      for (let i = 0; i < this.MOTE_COUNT; i++) {
        const m = this.moteData[i];
        m.age += dt;
        const o = i * 3;
        if (m.age >= m.life) {
          mc[o] = 0; mc[o + 1] = 0; mc[o + 2] = 0;
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        const f = Math.pow(1 - m.age / m.life, 1.5);
        mp[o] = m.x; mp[o + 1] = m.y; mp[o + 2] = m.z;
        mc[o] = 0.72 * f; mc[o + 1] = 0.96 * f; mc[o + 2] = 1.0 * f;
      }
      this.trailMotePos.needsUpdate = true;
      this.trailMoteCol.needsUpdate = true;
    }
  }

  /**
   * Cập nhật hào quang cạnh lưỡi kiếm mảnh & vòng sóng linh khí khi triệu hồi / đáp chân
   */
  private updateSwordFlightVFX(dt: number, flySpd: number, isBoosting: boolean, ringBurst = 0): void {
    this.swordFxTime += dt;
    const speedFactor = THREE.MathUtils.clamp(flySpd / 16.0, 0, 1.5);
    const pulse = 0.5 + 0.5 * Math.sin(this.swordFxTime * (isBoosting ? 10.0 : 4.2));

    for (let i = 0; i < this.swordEdgeWisps.length; i++) {
      const mat = this.swordEdgeWispMats[i];
      const wisp = this.swordEdgeWisps[i];
      mat.opacity = THREE.MathUtils.clamp(
        0.28 + pulse * 0.14 + speedFactor * 0.22 + (isBoosting ? 0.18 : 0),
        0,
        0.78
      );
      wisp.scale.set(1.0 + speedFactor * 0.12, 0.9 + pulse * 0.22, 1);
    }

    if (this.swordAuraRing && this.swordAuraRingMat) {
      if (ringBurst > 0.001) {
        const rs = THREE.MathUtils.lerp(0.35, 1.85, 1 - ringBurst);
        this.swordAuraRing.scale.set(rs, rs, 1);
        this.swordAuraRingMat.opacity = ringBurst * 0.75;
        this.swordAuraRing.rotation.z += dt * 4.5;
      } else {
        this.swordAuraRingMat.opacity = 0;
      }
    }
  }

  /**
   * Khóa mượt thanh phi kiếm nằm phẳng ngang đúng dưới 2 bàn chân khi đang bay
   */
  private updateSwordAlignedToFeet(dt: number, flySpd: number, isBoosting: boolean, snap = false): void {
    const target = this.computeFootSwordTarget();
    if (snap) {
      this.swordPosSmoothed.copy(target.pos);
      this.swordYawSmoothed = target.yaw;
    } else {
      const k = 1 - Math.exp(-10 * dt);
      this.swordPosSmoothed.lerp(target.pos, k);
      let dYaw = ((target.yaw - this.swordYawSmoothed + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.swordYawSmoothed += dYaw * k;
    }
    this.flyingSwordMesh.position.copy(this.swordPosSmoothed);
    this.flyingSwordMesh.rotation.set(0, this.swordYawSmoothed, 0);
    this.flyingSwordMesh.scale.set(1, 1, 1);
    this.updateSwordFlightVFX(dt, flySpd, isBoosting, 0);
  }

  /**
   * Đưa thanh phi kiếm về vị trí mặc định nằm phẳng ngang dưới 2 bàn chân
   */
  private resetFlyingSwordTransform(): void {
    this.flyingSwordMesh.position.copy(this.swordPosSmoothed);
    this.flyingSwordMesh.rotation.set(0, this.swordYawSmoothed, 0);
    this.flyingSwordMesh.scale.set(1, 1, 1);
    if (this.swordAuraRingMat) this.swordAuraRingMat.opacity = 0;
    this.clearWorldSwordTrail();
  }

  /**
   * Điều khiển quỹ đạo phi kiếm bay lượn vòng cung khi khởi động Ngự Kiếm (Jumping_ride.glb):
   * - 0.00 -> 0.18: kiếm hiện ra chéo sau lưng (-Z) cùng vòng linh khí bùng nở
   * - 0.18 -> 0.64: kiếm bay lượn vòng cung rộng ra sau & bên phải, hạ dần xuống nằm phẳng ngang
   * - 0.64 -> 0.74: lướt êm khóa đúng dưới lòng 2 bàn chân và song song hướng 2 chân
   * - 0.74 -> 1.00: nhún nhẹ đàn hồi khi chân đáp xuống + vòng sóng linh khí lan tỏa
   */
  private updateTakeOffSwordArc(p: number, dt = 0.016): void {
    const target = this.computeFootSwordTarget();

    if (p < 0.18) {
      const u = THREE.MathUtils.clamp(p / 0.18, 0, 1);
      const easeOut = 1 - Math.pow(1 - u, 3);
      this.flyingSwordMesh.scale.setScalar(THREE.MathUtils.lerp(0.08, 1.0, easeOut));
      this.flyingSwordMesh.position.set(0.28, THREE.MathUtils.lerp(1.38, 1.24, easeOut), -0.82);
      this.flyingSwordMesh.rotation.set(0.18, Math.PI * 0.5 + 0.35, -0.85);
      this.updateSwordFlightVFX(dt, 4, false, 1 - u);
      return;
    }

    if (p < 0.64) {
      const u = THREE.MathUtils.clamp((p - 0.18) / 0.46, 0, 1);
      const s = u * u * (3 - 2 * u);

      // Bay lượn vòng cung rộng: sau lưng (-Z) -> vòng qua mạn phải (+X) -> lượn xuống trước/dưới chân
      const arcAngle = THREE.MathUtils.lerp(Math.PI, Math.PI * 0.12, s);
      const radius = 0.82 + Math.sin(u * Math.PI) * 1.15;
      const arcX = Math.sin(arcAngle) * radius;
      const arcZ = Math.cos(arcAngle) * radius;
      const sx = THREE.MathUtils.lerp(arcX, target.pos.x, s * s);
      const sz = THREE.MathUtils.lerp(arcZ, target.pos.z, s * s);
      // Lượn cao nhẹ giữa cung rồi hạ êm sát dưới 2 bàn chân
      const sy = THREE.MathUtils.lerp(1.24, target.pos.y, Math.pow(s, 1.35)) + Math.sin(u * Math.PI) * 0.38;

      this.flyingSwordMesh.scale.setScalar(1.0);
      this.flyingSwordMesh.position.set(sx, sy, sz);

      // Xoay mượt từ dựng chéo sau lưng về nằm PHẲNG NGANG xuôi theo góc 2 bàn chân (target.yaw)
      const startYaw = Math.PI * 0.5 + 0.35;
      const ry = THREE.MathUtils.lerp(startYaw, target.yaw + Math.PI * 2, s);
      const rx = THREE.MathUtils.lerp(0.18, 0, s) + Math.sin(u * Math.PI) * 0.12;
      const rz = THREE.MathUtils.lerp(-0.85, 0, s);
      this.flyingSwordMesh.rotation.set(rx, ry, rz);
      this.updateSwordFlightVFX(dt, 20, true, 0);
      return;
    }

    if (p < 0.74) {
      const u = THREE.MathUtils.clamp((p - 0.64) / 0.10, 0, 1);
      const easeOut = 1 - Math.pow(1 - u, 2);
      this.flyingSwordMesh.scale.setScalar(1.0);
      this.flyingSwordMesh.position.set(
        THREE.MathUtils.lerp(this.flyingSwordMesh.position.x, target.pos.x, easeOut),
        THREE.MathUtils.lerp(this.flyingSwordMesh.position.y, target.pos.y, easeOut),
        THREE.MathUtils.lerp(this.flyingSwordMesh.position.z, target.pos.z, easeOut)
      );
      this.flyingSwordMesh.rotation.set(
        THREE.MathUtils.lerp(this.flyingSwordMesh.rotation.x, 0, easeOut),
        target.yaw,
        THREE.MathUtils.lerp(this.flyingSwordMesh.rotation.z, 0, easeOut)
      );
      this.updateSwordFlightVFX(dt, 14, false, 0);
      return;
    }

    // Chân chạm xuống kiếm: nhún đàn hồi + sóng linh khí lan tỏa dưới mặt lưỡi kiếm
    const u = THREE.MathUtils.clamp((p - 0.74) / 0.26, 0, 1);
    const recoil = Math.sin(u * Math.PI) * (1 - u) * -0.075;
    this.swordPosSmoothed.copy(target.pos);
    this.swordYawSmoothed = target.yaw;
    this.flyingSwordMesh.scale.setScalar(1.0);
    this.flyingSwordMesh.position.set(target.pos.x, target.pos.y + recoil, target.pos.z);
    this.flyingSwordMesh.rotation.set(0, target.yaw, 0);
    this.updateSwordFlightVFX(dt, 8, false, 1 - u);
  }

  /**
   * Kích hoạt hoặc hủy ngự kiếm phi hành
   * Khi kích hoạt: phát Jumping_ride.glb đồng bộ phi kiếm bay vòng từ sau lưng xuống dưới chân rồi chuyển sang Riding
   */
  public toggleFlight(fly?: boolean): void {
    const targetFly = fly !== undefined ? fly : !this.isFlying;
    if (targetFly) {
      if (!this.isFlying && this.takeOffTimer <= 0 && this.dismountTimer <= 0) {
        this.isPlayingAwakening = false;
        const leapAction = this.actions['RidingLeap'];
        const clipDur = leapAction ? leapAction.getClip().duration : 1.9;
        this.takeOffDuration = clipDur / this.takeOffTimeScale;
        this.takeOffTimer = this.takeOffDuration;
        this.takeOffStartY = this.pos.y;
        this.vel.y = 0;
        this.isGrounded = false;
        this.isAirborneJump = false;
        this.playDirectAction(leapAction ? 'RidingLeap' : 'Jump', 0.12);
        this.flyingSwordMesh.visible = true;
        this.updateTakeOffSwordArc(0);
        eventBus.emit('sound:play_sfx', 'sword_summon_flight');
        eventBus.emit('player:flight_state', true);
        eventBus.emit('ui:show_banner', '✦ Bật nhảy khởi động Ngự Kiếm Phi Hành...');
      }
    } else {
      if (!this.isFlying && this.takeOffTimer <= 0) return;
      const surfaceY = this.getCombinedSurfaceHeight(this.pos.x, this.pos.z, this.pos.y);
      const dropH = Math.max(0, this.pos.y - (surfaceY > -50 ? surfaceY : this.pos.y));
      this.isFlying = false;
      this.isFlightBoosting = false;
      this.takeOffTimer = 0;
      this.landTimer = 0;
      this.ridingBodyYawOffset = 0;
      // Hủy mọi trạng thái/lớp animation phụ (bắn cung, tay trên, nhảy...) để chỉ phát duy nhất DismountJump
      this.isAttacking = false;
      this.isKicking = false;
      this.isHoldingBow = false;
      this.isPlayingJumpAnim = false;
      this.lightBeamCastTimer = 0;
      this.lightBeamAimYawOffset = 0;
      this.lightBeamReleaseCb = null;
      this.lightBeamIsUpper = false;
      if (this.lightBeamChargeGroup) this.lightBeamChargeGroup.visible = false;
      if (this.lightBeamString) this.lightBeamString.visible = false;
      if (this.lightBeamArrowLine) this.lightBeamArrowLine.visible = false;
      if (this.lastCanDismountJump) {
        this.lastCanDismountJump = false;
        eventBus.emit('player:can_dismount_jump_change', false);
      }

      const dismountAction = this.actions['DismountJump'];
      if (dismountAction) {
        const clipDur = dismountAction.getClip().duration;
        const extraFall = Math.min(0.9, Math.max(0, (dropH - 2.0) * 0.08));
        this.dismountDuration = clipDur / this.dismountTimeScale + extraFall;
        this.dismountTimer = this.dismountDuration;
        this.dismountStartY = this.pos.y;
        this.dismountTargetY = surfaceY > -50 ? surfaceY : this.pos.y;
        this.isGrounded = false;
        this.isAirborneJump = false;
        // Fade out toàn bộ action khác đang chạy để không bị dính/blend với Riding, NinjaIdle hoặc Skill1Upper
        Object.entries(this.actions).forEach(([key, act]) => {
          if (key !== 'DismountJump' && act && act.isRunning()) {
            act.fadeOut(0.14);
          }
        });
        this.currentActionName = 'DismountJump';
        dismountAction
          .reset()
          .setEffectiveTimeScale(this.dismountTimeScale)
          .setEffectiveWeight(1.0)
          .fadeIn(0.14)
          .play();
        this.flyingSwordMesh.visible = true;
        eventBus.emit('player:flight_state', false);
        eventBus.emit('ui:show_banner', '✦ Thu kiếm, phi thân hạ địa!');
      } else {
        this.flyingSwordMesh.visible = false;
        this.resetFlyingSwordTransform();
        eventBus.emit('player:flight_state', false);
        eventBus.emit('ui:show_banner', '✦ Đã thu kiếm, trở lại bộ hành.');
      }
    }
  }
}
