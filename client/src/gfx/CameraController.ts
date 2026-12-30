import * as THREE from 'three';
import { eventBus } from '../core/EventBus.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { DanDinhPalaceBuilder } from '../world/buildings/DanDinhPalaceBuilder.js';
import { TavernShopBuilder } from '../world/buildings/TavernShopBuilder.js';

export type CameraMode = 'classic_rpg' | 'action_shoulder' | 'first_person' | 'panoramic' | 'scenic_stream';

export interface CameraPresetConfig {
  name: CameraMode;
  label: string;
  icon: string;
  targetDist: number;
  minDist: number;
  maxDist: number;
  pitch: number;
  minPitch: number;
  maxPitch: number;
  heightOffset: number;
  shoulderX: number;
  lookLead: number;
  fov: number;
}

export const CAMERA_PRESETS: Record<CameraMode, CameraPresetConfig> = {
  classic_rpg: {
    name: 'classic_rpg',
    label: 'Tiêu chuẩn',
    icon: '🧘',
    targetDist: 13.1,
    minDist: 4.9,
    maxDist: 28.5,
    pitch: 0.30,
    minPitch: -0.65,
    maxPitch: 1.32,
    heightOffset: 1.46,
    shoulderX: 0.0,
    lookLead: 0.0,
    fov: 56
  },
  action_shoulder: {
    name: 'action_shoulder',
    label: 'Qua vai (ARPG)',
    icon: '⚔️',
    targetDist: 3.15,
    minDist: 1.2,
    maxDist: 5.1,
    pitch: 0.14,
    minPitch: -0.75,
    maxPitch: 1.25,
    heightOffset: 1.18,
    shoulderX: 0.51, // Lệch vai phải vừa phải, luôn ghim nhân vật gọn trong khung hình
    lookLead: 0.0,   // Luôn khóa tâm ngắm vào trục nhân vật khi xoay yaw/pitch
    fov: 62
  },
  first_person: {
    name: 'first_person',
    label: 'Góc nhìn thứ nhất',
    icon: '👁️',
    targetDist: 0.05,
    minDist: 0.01,
    maxDist: 0.2,
    pitch: 0.05,
    minPitch: -1.35, // Nhìn thẳng lên bầu trời/thiên thanh
    maxPitch: 1.35,  // Nhìn xuống chân ngắm phi kiếm & biển mây
    heightOffset: 1.33, // Khớp đúng tầm mắt nhân vật (1.46x scale) để nhìn rõ cả hai tay khi giơ lên
    shoulderX: 0.0,
    lookLead: 15.0,
    fov: 68
  },
  panoramic: {
    name: 'panoramic',
    label: 'Viễn cảnh Thần Thức',
    icon: '🦅',
    targetDist: 27.0,
    minDist: 16.5,
    maxDist: 36.0, // Giới hạn tầm nhìn viễn cảnh 36m, ngăn nhìn toàn cảnh quá rộng gây tụt FPS và lag UI
    pitch: 0.46,
    minPitch: -0.45,
    maxPitch: 1.30,
    heightOffset: 1.58,
    shoulderX: 0.0,
    lookLead: 0.0,
    fov: 56
  },
  scenic_stream: {
    name: 'scenic_stream',
    label: 'Suối Tiên Cỏ Biếc',
    icon: '🌿',
    targetDist: 10.1,
    minDist: 3.4,
    maxDist: 19.5,
    pitch: 0.20,
    minPitch: -0.50,
    maxPitch: 1.15,
    heightOffset: 1.12,
    shoulderX: -0.49,
    lookLead: 3.0,
    fov: 52
  }
};

const MODE_ORDER: CameraMode[] = ['classic_rpg', 'action_shoulder', 'first_person', 'panoramic'];

export class CameraController {
  public camYaw = 0.0;
  public camPitch = CAMERA_PRESETS.first_person.pitch;
  public camDist = CAMERA_PRESETS.first_person.targetDist;
  public targetCamDist = CAMERA_PRESETS.first_person.targetDist;
  public currentCollisionDist = CAMERA_PRESETS.first_person.targetDist;

  public currentMode: CameraMode = 'first_person';
  private isPlayerFlying = false;
  private curShoulderX = 0.0;
  private curHeight = CAMERA_PRESETS.first_person.heightOffset;
  private curFpForwardOffset = 0.06;
  private curFpHeightDrop = 0.0;
  private fpBowAimBlend = 0.0;
  private isFpBowAiming = false;

  public setBowAimActive(active: boolean): void {
    this.isFpBowAiming = active;
  }
  private fpEyeWorldPos: THREE.Vector3 | null = null;
  private smoothedFpEye = new THREE.Vector3();
  private hasFpEyeInit = false;
  private shakeTimer = 0;
  private shakeDuration = 0;
  private shakeIntensity = 0;

  public triggerShake(intensity = 0.12, duration = 0.15): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeDuration = Math.max(duration, 0.05);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }
  private indoorFactor = 0.0;
  private smoothedTarget = new THREE.Vector3();
  private hasTargetInit = false;

  // Hoạt ảnh nhập thế (nhìn lên trời -> nhìn phải -> nhìn bàn tay -> nhìn trái -> chính diện)
  private awakeningActive = false;
  private awakeningTime = 0;
  private awakeningBaseYaw = 0;
  private awakeningHandBlend = 0;
  private awakeningFollowHead = false;
  private awakeningHeadOffset: { yaw: number; pitch: number; eyePos?: THREE.Vector3 } | null = null;
  private readonly AWAKENING_DURATION = 6.45;

  // Tái sử dụng đối tượng Vector & Raycaster tránh cấp phát bộ nhớ rác (GC Zero-Allocation)
  private raycaster = new THREE.Raycaster();
  private focusPos = new THREE.Vector3();
  private idealCamPos = new THREE.Vector3();
  private camDirVec = new THREE.Vector3();
  private normDir = new THREE.Vector3();
  private worldUp = new THREE.Vector3(0, 1, 0);
  private camRight = new THREE.Vector3();
  private camUp = new THREE.Vector3();
  private targetOffset = new THREE.Vector3();
  private probeRayDir = new THREE.Vector3();
  private actualCamPos = new THREE.Vector3();
  private shoulderDir = new THREE.Vector3();
  private headPos = new THREE.Vector3();

  constructor(public camera: THREE.PerspectiveCamera) {
    // Mặt cắt gần (Near Plane) 0.35m tối ưu độ chính xác Depth Buffer, triệt tiêu Z-fighting ở khoảng cách xa
    this.camera.near = 0.35;
    this.camera.far = 650;
    this.camera.updateProjectionMatrix();

    this.bindEvents();
    this.updateHUDButton();
  }

  private bindEvents(): void {
    eventBus.on('player:flight_state', (flying: boolean) => {
      this.isPlayerFlying = flying;
    });

    // Xoay góc nhìn bằng chuột hoặc chạm vuốt
    eventBus.on('camera:orbit', (delta: { dx: number; dy: number }) => {
      const cancelThresh = window.matchMedia?.('(pointer: coarse)').matches ? 4.5 : 2.0;
      if (this.awakeningActive && (Math.abs(delta.dx) > cancelThresh || Math.abs(delta.dy) > cancelThresh)) {
        this.cancelAwakeningIntro();
      }
      const preset = CAMERA_PRESETS[this.currentMode];
      this.camYaw -= delta.dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + delta.dy * 0.005,
        preset.minPitch,
        preset.maxPitch
      );
    });

    // Lăn chuột thu phóng khoảng cách camera
    eventBus.on('camera:zoom', (deltaY: number) => {
      const preset = CAMERA_PRESETS[this.currentMode];
      if (this.currentMode === 'first_person') {
        if (deltaY > 0) {
          if (this.awakeningActive) this.cancelAwakeningIntro(false);
          this.setMode('classic_rpg', false);
          this.targetCamDist = CAMERA_PRESETS.classic_rpg.minDist;
        }
        return;
      }
      if (this.awakeningActive && Math.abs(deltaY) > 4) {
        this.cancelAwakeningIntro(false);
      }
      this.targetCamDist = THREE.MathUtils.clamp(
        this.targetCamDist + deltaY * 0.012,
        preset.minDist,
        preset.maxDist
      );
    });

    // Cố định khoảng cách camera theo từng góc nhìn; chỉ đổi khi người chơi bấm nút hoặc nhấn [V]
    eventBus.on('camera:cycle_mode', () => {
      if (this.awakeningActive) this.cancelAwakeningIntro(false);
      this.cycleMode();
    });

    eventBus.on('camera:reset', () => {
      this.setMode('classic_rpg', true);
      this.camYaw = 0.22;
      this.camPitch = 0.36;
    });

    eventBus.on('camera:shake', (p: { intensity?: number; duration?: number }) => {
      this.triggerShake(p?.intensity ?? 0.12, p?.duration ?? 0.14);
    });

    eventBus.on('combat:hit_feedback', (p: { isCrit: boolean; combo: number }) => {
      if (p.isCrit) {
        this.triggerShake(0.11, 0.12);
      } else if (p.combo > 0 && p.combo % 5 === 0) {
        this.triggerShake(0.06, 0.08);
      }
    });

    // Bắt sự kiện bấm nút UI camera để chuyển góc nhìn cố định
    document.getElementById('btn-camera-mode')?.addEventListener('click', (e) => {
      this.cycleMode();
      (e.currentTarget as HTMLButtonElement | null)?.blur();
    });
  }

  public isFirstPerson(): boolean {
    return this.currentMode === 'first_person' || this.camDist < 0.25;
  }

  public shouldHidePlayer(): boolean {
    return !this.isFirstPerson() && this.currentCollisionDist < 0.45;
  }

  public startAwakeningIntro(baseYaw?: number, followHeadBone = false): void {
    this.setMode('first_person', true, true);
    this.awakeningBaseYaw = baseYaw !== undefined ? baseYaw : this.camYaw;
    this.camYaw = this.awakeningBaseYaw;
    this.camPitch = 0.20;
    this.awakeningTime = 0;
    this.awakeningHandBlend = 0;
    this.awakeningFollowHead = followHeadBone;
    this.awakeningHeadOffset = null;
    this.awakeningActive = true;
  }

  public setAwakeningHeadOffset(offset: { yaw: number; pitch: number; eyePos?: THREE.Vector3 } | null): void {
    this.awakeningHeadOffset = offset;
  }

  public setFirstPersonEyePos(eyePos: THREE.Vector3 | null): void {
    this.fpEyeWorldPos = eyePos;
    if (!eyePos) {
      this.hasFpEyeInit = false;
    }
  }

  public cancelAwakeningIntro(stopAnimation = true): void {
    if (!this.awakeningActive) return;
    this.awakeningActive = false;
    this.awakeningHandBlend = 0;
    this.awakeningFollowHead = false;
    this.awakeningHeadOffset = null;
    eventBus.emit('camera:awakening_cancelled', { stopAnimation });
  }

  public isAwakeningIntroActive(): boolean {
    return this.awakeningActive;
  }

  public getIntroHandBlend(): number {
    return this.awakeningHandBlend;
  }

  private smoothstep(edge0: number, edge1: number, x: number): number {
    const t = THREE.MathUtils.clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  private easeInOutSine(t: number): number {
    const c = THREE.MathUtils.clamp(t, 0, 1);
    return -(Math.cos(Math.PI * c) - 1) / 2;
  }

  private updateAwakeningIntro(safeDt: number): void {
    if (!this.awakeningActive) {
      if (this.awakeningHandBlend > 0.001) {
        this.awakeningHandBlend = Math.max(0, this.awakeningHandBlend - safeDt * 3.0);
      }
      return;
    }

    this.awakeningTime += safeDt;
    const t = this.awakeningTime;
    const settlePitch = CAMERA_PRESETS.first_person.pitch;

    // Bám sát 1:1 theo chuyển động thực tế của xương Head từ Awakening_Intro.glb (Blender)
    if (this.awakeningFollowHead && this.awakeningHeadOffset) {
      this.camYaw = this.awakeningBaseYaw + THREE.MathUtils.clamp(this.awakeningHeadOffset.yaw, -1.45, 1.45);
      this.camPitch = THREE.MathUtils.clamp(
        this.awakeningHeadOffset.pitch,
        CAMERA_PRESETS.first_person.minPitch,
        CAMERA_PRESETS.first_person.maxPitch
      );
      this.awakeningHandBlend = 0;

      if (t >= this.AWAKENING_DURATION) {
        this.awakeningActive = false;
        this.awakeningFollowHead = false;
        this.awakeningHeadOffset = null;
      }
      return;
    }

    if (t >= this.AWAKENING_DURATION) {
      this.camYaw = this.awakeningBaseYaw;
      this.camPitch = settlePitch;
      this.awakeningHandBlend = 0;
      this.awakeningActive = false;
      this.awakeningFollowHead = false;
      this.awakeningHeadOffset = null;
      return;
    }

    let yawOffset = 0;
    let pitch = 0.22;
    let hand = 0;

    if (t < 0.50) {
      // Thức tỉnh nhẹ, mở mắt ngẩng đầu từ hơi cúi lên ngang tầm
      const k = this.easeInOutSine(t / 0.50);
      pitch = THREE.MathUtils.lerp(0.22, 0.0, k);
      yawOffset = 0;
      hand = 0;
    } else if (t < 1.85) {
      // Nhìn lên bầu trời tiên giới đầy ngỡ ngàng
      const k = this.easeInOutSine((t - 0.50) / 1.05);
      pitch = THREE.MathUtils.lerp(0.0, -0.68, k);
      yawOffset = THREE.MathUtils.lerp(0.0, 0.06, k);
      hand = 0;
    } else if (t < 3.05) {
      // Xoay nhẹ nhìn sang phải quan sát khung cảnh
      const k = this.easeInOutSine((t - 1.85) / 1.05);
      pitch = THREE.MathUtils.lerp(-0.68, -0.04, k);
      yawOffset = THREE.MathUtils.lerp(0.06, -0.74, k);
      hand = 0;
    } else if (t < 4.55) {
      // Cúi xuống nhìn đôi bàn tay của mình (góc cúi ~47° khớp đúng vị trí 2 bàn tay trong Awakening_Intro.glb)
      const k = this.easeInOutSine((t - 3.05) / 0.72);
      pitch = THREE.MathUtils.lerp(-0.04, 0.80, k);
      const lookAcrossHands = Math.sin(Math.min(1, (t - 3.35) / 1.1) * Math.PI) * 0.14;
      yawOffset = THREE.MathUtils.lerp(-0.74, -0.04, k) + lookAcrossHands;
      const raiseIn = this.smoothstep(3.05, 3.55, t);
      const holdOut = 1 - this.smoothstep(4.25, 4.70, t);
      hand = raiseIn * holdOut;
    } else if (t < 5.65) {
      // Ngẩng lên và xoay sang trái nhìn xung quanh
      const k = this.easeInOutSine((t - 4.55) / 0.92);
      pitch = THREE.MathUtils.lerp(0.80, -0.03, k);
      yawOffset = THREE.MathUtils.lerp(-0.04, 0.68, k);
      hand = 1 - this.smoothstep(4.55, 4.95, t);
    } else {
      // Trở về chính diện sẵn sàng khám phá
      const k = this.easeInOutSine((t - 5.65) / 0.80);
      pitch = THREE.MathUtils.lerp(-0.03, settlePitch, k);
      yawOffset = THREE.MathUtils.lerp(0.68, 0.0, k);
      hand = 0;
    }

    // Nhịp thở / lắc đầu rất nhẹ cho cảm giác tự nhiên
    const breathPitch = Math.sin(t * 2.1) * 0.012;
    const breathYaw = Math.sin(t * 1.35 + 0.6) * 0.010;

    this.camYaw = this.awakeningBaseYaw + yawOffset + breathYaw;
    this.camPitch = pitch + breathPitch;
    this.awakeningHandBlend = hand;
  }

  public setMode(mode: CameraMode, resetDist = true, silent = false): void {
    // Nếu đang ở hiệu ứng chớp mắt/xoay đầu lúc mới vào game mà người chơi chuyển sang góc nhìn khác:
    // chỉ dừng chớp mắt và dừng xoay camera, vẫn giữ hành động Awakening_Intro trên nhân vật.
    if (this.awakeningActive && mode !== 'first_person') {
      this.cancelAwakeningIntro(false);
    }

    this.currentMode = mode;
    const preset = CAMERA_PRESETS[mode];

    if (resetDist) {
      this.targetCamDist = preset.targetDist;
      this.camPitch = preset.pitch;
      this.currentCollisionDist = Math.min(this.currentCollisionDist, preset.targetDist);
    }

    this.updateHUDButton();
    if (!silent) {
      eventBus.emit('ui:banner', `${preset.icon} Góc nhìn: ${preset.label} [Phím V]`);
    }
    eventBus.emit('camera:mode_changed', { mode, preset });
  }

  public cycleMode(): void {
    const idx = MODE_ORDER.indexOf(this.currentMode);
    const nextMode = MODE_ORDER[(idx + 1) % MODE_ORDER.length];
    this.setMode(nextMode, true);
  }

  private updateHUDButton(): void {
    const btn = document.getElementById('btn-camera-mode');
    if (!btn) return;
    const preset = CAMERA_PRESETS[this.currentMode];
    btn.innerHTML = `<span>${preset.label}</span><span class="hud-kbd-hint">[V]</span>`;
  }

  public update(dt: number, targetPos: THREE.Vector3, colliders?: THREE.Object3D[], targetVel?: THREE.Vector3): void {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
    this.updateAwakeningIntro(safeDt);
    // Phát hiện tự động khi nhân vật đi bộ vào bên trong công trình (Tiên Cung, Tửu Quán):
    // KHÔNG tự chuyển khi đang Ngự Kiếm bay qua nóc nhà/công trình.
    const isInsideBuilding =
      DanDinhPalaceBuilder.isInsideInterior(targetPos) ||
      TavernShopBuilder.isInsideInterior(targetPos);

    if (this.currentMode !== 'first_person' && !this.isPlayerFlying && isInsideBuilding) {
      this.currentMode = 'first_person';
      this.camPitch = CAMERA_PRESETS.first_person.pitch;
      this.updateHUDButton();
      eventBus.emit('ui:banner', '👁️ Vào trong công trình: Đã chuyển Góc nhìn thứ nhất (Nhấn [V] để đổi)');
    }

    const activePreset = CAMERA_PRESETS[this.currentMode];

    if (!this.hasTargetInit) {
      this.smoothedTarget.copy(targetPos);
      this.hasTargetInit = true;
    } else if (this.isFirstPerson()) {
      // Góc nhìn thứ nhất bám sát tâm nhân vật ngay lập tức để mắt không trễ xuyên vào tường
      this.smoothedTarget.x = targetPos.x;
      this.smoothedTarget.z = targetPos.z;
      const yAlpha = 1 - Math.exp(-24 * safeDt);
      this.smoothedTarget.y += (targetPos.y - this.smoothedTarget.y) * yAlpha;
    } else {
      // Bám mượt theo trục ngang và bám nhạy theo trục dọc khi leo cầu thang hoặc lên chỗ cao
      const xzAlpha = 1 - Math.exp(-26 * safeDt);
      const dy = Math.abs(targetPos.y - this.smoothedTarget.y);
      const yRate = dy > 8.0 ? 35.0 : 16.0;
      const yAlpha = 1 - Math.exp(-yRate * safeDt);
      this.smoothedTarget.x += (targetPos.x - this.smoothedTarget.x) * xzAlpha;
      this.smoothedTarget.z += (targetPos.z - this.smoothedTarget.z) * xzAlpha;
      this.smoothedTarget.y += (targetPos.y - this.smoothedTarget.y) * yAlpha;
    }

    // Làm mượt chuyển đổi giữa các góc nhìn khi click thay đổi và khóa hẳn khi đã khớp
    if (Math.abs(this.targetCamDist - this.camDist) > 0.005) {
      this.camDist += (this.targetCamDist - this.camDist) * (1 - Math.exp(-12 * safeDt));
    } else {
      this.camDist = this.targetCamDist;
    }
    this.curShoulderX += (activePreset.shoulderX - this.curShoulderX) * (1 - Math.exp(-12 * safeDt));
    this.curHeight += (activePreset.heightOffset - this.curHeight) * (1 - Math.exp(-12 * safeDt));

    this.camPitch = THREE.MathUtils.clamp(this.camPitch, activePreset.minPitch, activePreset.maxPitch);
    const effectivePitch = this.camPitch;

    // Chuyển đổi mượt trường nhìn (Field of View) và Near Plane khi đổi góc nhìn
    // Góc nhìn thứ nhất dùng near = 0.06m để không bao giờ cắt mất đôi bàn tay khi đưa gần mặt
    const targetNear = this.isFirstPerson() ? 0.06 : 0.35;
    // Tự động mở rộng FOV dọc trên màn hình điện thoại dọc (aspect < 1) để không bị cắt mất 2 bàn tay và tầm nhìn ngang
    const aspect = this.camera.aspect || (window.innerWidth / Math.max(1, window.innerHeight));
    const isPortraitMobile = aspect < 1.0;
    const targetFov = isPortraitMobile
      ? THREE.MathUtils.clamp(
          activePreset.fov / Math.pow(Math.max(0.45, aspect), this.isFirstPerson() ? 0.42 : 0.25),
          activePreset.fov,
          this.isFirstPerson() ? 92 : 68
        )
      : activePreset.fov;

    let projDirty = false;
    if (Math.abs(this.camera.near - targetNear) > 0.005) {
      this.camera.near = targetNear;
      projDirty = true;
    }
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-10 * safeDt));
      projDirty = true;
    } else if (this.camera.fov !== targetFov) {
      this.camera.fov = targetFov;
      projDirty = true;
    }
    if (projDirty) {
      this.camera.updateProjectionMatrix();
    }

    if (this.isFirstPerson()) {
      // 1. GÓC NHÌN THỨ NHẤT: Luôn gắn trực tiếp camera vào vị trí mắt theo xương Head thực tế
      // để khi ngồi ghế, khòm người uống trà, ngồi thiền, chạy, đứng dậy... góc nhìn đi liền theo đầu.
      this.currentCollisionDist = 0.05;
      const hSpd = targetVel ? Math.hypot(targetVel.x, targetVel.z) : 0;
      let targetForwardOffset = 0.22;
      if (hSpd > 0.35) {
        const moveRatio = THREE.MathUtils.clamp((hSpd - 0.35) / 14.0, 0, 1);
        targetForwardOffset = THREE.MathUtils.lerp(0.24, 0.36, moveRatio);
      }
      const fpAlpha = 1 - Math.exp(-18 * safeDt);
      this.curFpForwardOffset += (targetForwardOffset - this.curFpForwardOffset) * fpAlpha;

      const targetBowBlend = this.isFpBowAiming ? 1.0 : 0.0;
      this.fpBowAimBlend += (targetBowBlend - this.fpBowAimBlend) * (1 - Math.exp(-10 * safeDt));

      // Khi kéo cung ở góc nhìn thứ nhất: giữ camera NGAY TRƯỚC ĐẦU đúng hướng đầu (không lệch phải!),
      // chỉ lùi nhẹ (-0.18m) để nhìn trọn cánh cung & tay kéo ở chính giữa.
      const bowRightOffset = 0.0;
      const bowBackOffset = this.fpBowAimBlend * 0.18;
      const bowUpOffset = this.fpBowAimBlend * 0.02;
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      const fwdOffset = this.curFpForwardOffset - bowBackOffset;

      let eyeX: number;
      let eyeY: number;
      let eyeZ: number;
      if (this.fpEyeWorldPos) {
        if (!this.hasFpEyeInit) {
          this.smoothedFpEye.copy(this.fpEyeWorldPos);
          this.hasFpEyeInit = true;
        } else {
          // Khóa cứng trục ngang X/Z theo đúng vị trí đầu (0 trễ!) để khi bay nhanh/chậm
          // camera KHÔNG BAO GIỜ bị tuột lại phía sau lọt vào trong đầu nhân vật.
          this.smoothedFpEye.x = this.fpEyeWorldPos.x;
          this.smoothedFpEye.z = this.fpEyeWorldPos.z;
          const eyeYFollow = 1 - Math.exp(-38 * safeDt);
          this.smoothedFpEye.y += (this.fpEyeWorldPos.y - this.smoothedFpEye.y) * eyeYFollow;
        }
        eyeX = this.smoothedFpEye.x - Math.sin(this.camYaw) * fwdOffset + rightX * bowRightOffset;
        eyeY = this.smoothedFpEye.y + bowUpOffset;
        eyeZ = this.smoothedFpEye.z - Math.cos(this.camYaw) * fwdOffset + rightZ * bowRightOffset;
      } else {
        let targetHeightDrop = 0.0;
        if (hSpd > 0.35) {
          const moveRatio = THREE.MathUtils.clamp((hSpd - 0.35) / 4.2, 0, 1);
          targetHeightDrop = THREE.MathUtils.lerp(0.01, 0.05, moveRatio);
        }
        this.curFpHeightDrop += (targetHeightDrop - this.curFpHeightDrop) * fpAlpha;
        eyeX = this.smoothedTarget.x - Math.sin(this.camYaw) * fwdOffset + rightX * bowRightOffset;
        eyeY = this.smoothedTarget.y + this.curHeight - this.curFpHeightDrop + bowUpOffset;
        eyeZ = this.smoothedTarget.z - Math.cos(this.camYaw) * fwdOffset + rightZ * bowRightOffset;
      }

      this.camera.position.set(eyeX, eyeY, eyeZ);

      const lookDist = 25.0;
      const cosP = Math.cos(this.camPitch);
      const lookX = eyeX - Math.sin(this.camYaw) * cosP * lookDist;
      const lookY = eyeY - Math.sin(this.camPitch) * lookDist;
      const lookZ = eyeZ - Math.cos(this.camYaw) * cosP * lookDist;

      this.camera.lookAt(lookX, lookY, lookZ);
    } else {
      // 2. GÓC NHÌN THỨ BA (Qua Vai ARPG / Tiêu Chuẩn / Viễn Cảnh Thần Thức / Suối Tiên)
      const headX = this.smoothedTarget.x;
      const headY = this.smoothedTarget.y + this.curHeight;
      const headZ = this.smoothedTarget.z;
      this.headPos.set(headX, headY, headZ);

      // Tính vector lệch vai (Over-the-shoulder right offset), tự co theo khoảng cách thực để nhân vật không bị lệch khỏi khung hình khi gần tường
      const shoulderScale = Math.min(1.0, this.currentCollisionDist / Math.max(1.0, activePreset.targetDist));
      const activeShoulderX = this.curShoulderX * shoulderScale;
      const rightX = Math.cos(this.camYaw) * activeShoulderX;
      const rightZ = -Math.sin(this.camYaw) * activeShoulderX;

      let centerFocusX = headX + rightX;
      let centerFocusZ = headZ + rightZ;
      const focusY = headY;

      // Chỉ kiểm tra lệch vai va chạm tường khi đang ở bên trong nhà/công trình
      if (isInsideBuilding && Math.abs(activeShoulderX) > 0.05 && colliders && colliders.length > 0) {
        const shoulderDist = Math.abs(activeShoulderX);
        this.shoulderDir.set(rightX, 0, rightZ).normalize();
        this.raycaster.set(this.headPos, this.shoulderDir);
        this.raycaster.near = 0.02;
        this.raycaster.far = shoulderDist + 0.38;
        const shoulderHits = this.raycaster.intersectObjects(colliders, false);
        if (shoulderHits.length > 0 && shoulderHits[0].distance < shoulderDist + 0.38) {
          const safeShoulder = Math.max(0, shoulderHits[0].distance - 0.38);
          centerFocusX = headX + this.shoulderDir.x * safeShoulder;
          centerFocusZ = headZ + this.shoulderDir.z * safeShoulder;
        }
      }

      this.focusPos.set(centerFocusX, focusY, centerFocusZ);

      // Tính vị trí camera lý tưởng chưa xét va chạm
      const hDist = Math.cos(effectivePitch) * this.camDist;
      const idealCamX = centerFocusX + Math.sin(this.camYaw) * hDist;
      const idealCamZ = centerFocusZ + Math.cos(this.camYaw) * hDist;
      const idealCamY = focusY + Math.sin(effectivePitch) * this.camDist;
      this.idealCamPos.set(idealCamX, idealCamY, idealCamZ);

      // Tính hướng và khoảng cách từ tâm ngắm tới camera lý tưởng
      this.camDirVec.subVectors(this.idealCamPos, this.focusPos);
      const idealDist = this.camDirVec.length();

      let safeDist = idealDist;

      // Ngoài trời giữ nguyên khoảng cách camera cố định; chỉ thu gần tránh tường khi ở trong nhà/công trình
      if (isInsideBuilding && idealDist > 0.05 && colliders && colliders.length > 0) {
        this.normDir.copy(this.camDirVec).normalize();

        // Vector cơ sở trực giao để bắn 5 tia kiểm tra toàn bộ 4 góc Near Plane (không cho nhìn xuyên vật thể)
        this.camRight.crossVectors(this.normDir, this.worldUp);
        if (this.camRight.lengthSq() < 0.001) {
          this.camRight.set(1, 0, 0);
        } else {
          this.camRight.normalize();
        }
        this.camUp.crossVectors(this.camRight, this.normDir).normalize();

        const probeX = 0.22;
        const probeY = 0.16;
        const probeOffsets: [number, number][] = [
          [0, 0],
          [probeX, probeY],
          [-probeX, probeY],
          [probeX, -probeY],
          [-probeX, -probeY]
        ];

        let minHitDist = idealDist;
        const collisionMargin = 0.38; // Lớn hơn near plane (0.35m) để triệt tiêu hoàn toàn clip xuyên tường

        for (let i = 0; i < probeOffsets.length; i++) {
          const [rx, ry] = probeOffsets[i];
          this.targetOffset.copy(this.idealCamPos)
            .addScaledVector(this.camRight, rx)
            .addScaledVector(this.camUp, ry);

          this.probeRayDir.subVectors(this.targetOffset, this.focusPos);
          const maxCheckDist = this.probeRayDir.length();
          if (maxCheckDist < 0.01) continue;
          this.probeRayDir.normalize();

          this.raycaster.set(this.focusPos, this.probeRayDir);
          this.raycaster.near = 0.02;
          this.raycaster.far = maxCheckDist;

          const intersects = this.raycaster.intersectObjects(colliders, false);
          if (intersects.length > 0) {
            const hit = intersects[0];
            const hitDistOnAxis = hit.distance * Math.max(0.25, this.probeRayDir.dot(this.normDir));
            if (hitDistOnAxis < minHitDist) {
              minHitDist = hitDistOnAxis;
            }
          }
        }

        if (minHitDist < idealDist) {
          // Cho phép thu sát tới 0.12m (tự ẩn model nhân vật khi < 0.55m) để camera không bao giờ bị đẩy lùi xuyên ra sau tường
          safeDist = Math.max(0.12, minHitDist - collisionMargin);
        }
      }

      // Kéo camera vào mượt cực nhanh khi gặp vật cản (tránh giật/loạn góc nhìn 1-frame khi lướt qua cột/tường),
      // và nới ra êm ái khi không còn vật cản
      if (safeDist < this.currentCollisionDist) {
        this.currentCollisionDist += (safeDist - this.currentCollisionDist) * (1 - Math.exp(-26 * safeDt));
      } else if (safeDist > this.currentCollisionDist) {
        this.currentCollisionDist += (safeDist - this.currentCollisionDist) * (1 - Math.exp(-7 * safeDt));
      }

      this.currentCollisionDist = Math.min(this.currentCollisionDist, this.camDist);

      // Đặt camera trực tiếp từ pivot và khoảng cách đã xử lý va chạm
      const actualHDist = Math.cos(effectivePitch) * this.currentCollisionDist;
      const actualCamX = centerFocusX + Math.sin(this.camYaw) * actualHDist;
      const actualCamZ = centerFocusZ + Math.cos(this.camYaw) * actualHDist;
      let actualCamY = focusY + Math.sin(effectivePitch) * this.currentCollisionDist;

      // Ngăn mặt cắt gần (Near Plane) của camera chui xuống dưới bề mặt địa hình đảo khi người chơi đứng trên mặt đất
      const camGroundY = TerrainService.getSmoothCameraSurfaceHeight(actualCamX, actualCamZ);
      if (camGroundY > -50 && this.headPos.y >= camGroundY - 0.15) {
        const minCamY = camGroundY + 0.24;
        if (actualCamY < minCamY) {
          actualCamY = minCamY;
        }
      }

      this.actualCamPos.set(actualCamX, actualCamY, actualCamZ);
      this.camera.position.copy(this.actualCamPos);

      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
        const decay = this.shakeDuration > 0 ? this.shakeTimer / this.shakeDuration : 0;
        const amp = this.shakeIntensity * decay;
        this.camera.position.x += (Math.random() - 0.5) * 2 * amp;
        this.camera.position.y += (Math.random() - 0.5) * 2 * amp;
        this.camera.position.z += (Math.random() - 0.5) * 2 * amp;
        if (this.shakeTimer <= 0) {
          this.shakeIntensity = 0;
        }
      }

      // Điều chỉnh điểm ngắm camera
      const lookLeadFactor = Math.min(1.0, this.currentCollisionDist / Math.max(1.0, activePreset.targetDist * 0.4));
      const effectiveLookLead = activePreset.lookLead * lookLeadFactor;
      const lookForwardX = centerFocusX - Math.sin(this.camYaw) * effectiveLookLead;
      const lookForwardZ = centerFocusZ - Math.cos(this.camYaw) * effectiveLookLead;
      this.camera.lookAt(lookForwardX, focusY, lookForwardZ);
    }
  }
}
