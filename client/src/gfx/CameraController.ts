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
    pitch: 0.36,
    minPitch: 0.06,
    maxPitch: 1.22,
    heightOffset: 1.46,
    shoulderX: 0.0,
    lookLead: 0.0,
    fov: 46
  },
  action_shoulder: {
    name: 'action_shoulder',
    label: 'Qua vai (ARPG)',
    icon: '⚔️',
    targetDist: 3.15,
    minDist: 1.2,
    maxDist: 5.1,
    pitch: 0.18,
    minPitch: -0.35,
    maxPitch: 0.95,
    heightOffset: 1.14,
    shoulderX: 0.51, // Lệch vai phải vừa phải, luôn ghim nhân vật gọn trong khung hình
    lookLead: 0.0,   // Luôn khóa tâm ngắm vào trục nhân vật khi xoay yaw/pitch
    fov: 54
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
    heightOffset: 1.48, // Ngang tầm mắt nhân vật (nhìn thấy tay chân khi cúi/vung tay)
    shoulderX: 0.0,
    lookLead: 15.0,
    fov: 58
  },
  panoramic: {
    name: 'panoramic',
    label: 'Viễn cảnh Thần Thức',
    icon: '🦅',
    targetDist: 27.0,
    minDist: 16.5,
    maxDist: 36.0, // Giới hạn tầm nhìn viễn cảnh 36m, ngăn nhìn toàn cảnh quá rộng gây tụt FPS và lag UI
    pitch: 0.52,
    minPitch: 0.20,
    maxPitch: 1.15,
    heightOffset: 1.58,
    shoulderX: 0.0,
    lookLead: 0.0,
    fov: 46
  },
  scenic_stream: {
    name: 'scenic_stream',
    label: 'Suối Tiên Cỏ Biếc',
    icon: '🌿',
    targetDist: 10.1,
    minDist: 3.4,
    maxDist: 19.5,
    pitch: 0.24,
    minPitch: 0.05,
    maxPitch: 0.75,
    heightOffset: 1.12,
    shoulderX: -0.49,
    lookLead: 3.0,
    fov: 44
  }
};

const MODE_ORDER: CameraMode[] = ['classic_rpg', 'action_shoulder', 'first_person', 'panoramic'];

export class CameraController {
  public camYaw = 0.22;
  public camPitch = 0.36;
  public camDist = 13.1;
  public targetCamDist = 13.1;
  public currentCollisionDist = 13.1;

  public currentMode: CameraMode = 'classic_rpg';
  private isPlayerFlying = false;
  private curShoulderX = 0.0;
  private curHeight = 1.46;
  private indoorFactor = 0.0;
  private smoothedTarget = new THREE.Vector3();
  private hasTargetInit = false;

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
      const preset = CAMERA_PRESETS[this.currentMode];
      this.camYaw -= delta.dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + delta.dy * 0.005,
        preset.minPitch,
        preset.maxPitch
      );
    });

    // Cố định khoảng cách camera theo từng góc nhìn; chỉ đổi khi người chơi bấm nút hoặc nhấn [V]
    eventBus.on('camera:cycle_mode', () => {
      this.cycleMode();
    });

    eventBus.on('camera:reset', () => {
      this.setMode('classic_rpg', true);
      this.camYaw = 0.22;
      this.camPitch = 0.36;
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

  public setMode(mode: CameraMode, resetDist = true): void {
    this.currentMode = mode;
    const preset = CAMERA_PRESETS[mode];

    if (resetDist) {
      this.targetCamDist = preset.targetDist;
      this.camPitch = preset.pitch;
      this.currentCollisionDist = Math.min(this.currentCollisionDist, preset.targetDist);
    }

    this.updateHUDButton();
    eventBus.emit('ui:banner', `${preset.icon} Góc nhìn: ${preset.label} [Phím V]`);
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
    btn.innerHTML = `${preset.icon} ${preset.label} [V]`;
  }

  public update(dt: number, targetPos: THREE.Vector3, colliders?: THREE.Object3D[]): void {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
    // Phát hiện tự động khi nhân vật đi bộ vào bên trong công trình (Tiên Cung, Tửu Quán) hoặc chỗ hẹp:
    // KHÔNG tự chuyển khi đang Ngự Kiếm bay qua nóc nhà/công trình.
    if (this.currentMode !== 'first_person' && !this.isPlayerFlying) {
      let isConfined = DanDinhPalaceBuilder.isInsideInterior(targetPos) || TavernShopBuilder.isInsideInterior(targetPos);
      if (!isConfined && this.camDist < 4.5 && colliders && colliders.length > 0) {
        this.headPos.set(targetPos.x, targetPos.y + 1.5, targetPos.z);
        this.raycaster.set(this.headPos, this.worldUp);
        this.raycaster.near = 0.2;
        this.raycaster.far = 6.0;
        if (this.raycaster.intersectObjects(colliders, false).length > 0) {
          isConfined = true;
        }

        if (!isConfined) {
          const rx = Math.cos(this.camYaw);
          const rz = -Math.sin(this.camYaw);
          this.shoulderDir.set(rx, 0, rz);
          this.raycaster.set(this.headPos, this.shoulderDir);
          this.raycaster.near = 0.15;
          this.raycaster.far = 1.55;
          const hitRight = this.raycaster.intersectObjects(colliders, false).length > 0;

          this.shoulderDir.set(-rx, 0, -rz);
          this.raycaster.set(this.headPos, this.shoulderDir);
          const hitLeft = this.raycaster.intersectObjects(colliders, false).length > 0;

          if (hitRight && hitLeft) {
            isConfined = true;
          }
        }
      }

      if (isConfined) {
        this.currentMode = 'first_person';
        this.camPitch = CAMERA_PRESETS.first_person.pitch;
        this.updateHUDButton();
        eventBus.emit('ui:banner', '👁️ Vào trong công trình: Đã chuyển Góc nhìn thứ nhất (Nhấn [V] để đổi)');
      }
    }

    const activePreset = CAMERA_PRESETS[this.currentMode];
    this.targetCamDist = activePreset.targetDist;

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
    const targetNear = this.isFirstPerson() ? 0.22 : 0.35;
    let projDirty = false;
    if (Math.abs(this.camera.near - targetNear) > 0.005) {
      this.camera.near = targetNear;
      projDirty = true;
    }
    if (Math.abs(this.camera.fov - activePreset.fov) > 0.05) {
      this.camera.fov += (activePreset.fov - this.camera.fov) * (1 - Math.exp(-10 * safeDt));
      projDirty = true;
    } else if (this.camera.fov !== activePreset.fov) {
      this.camera.fov = activePreset.fov;
      projDirty = true;
    }
    if (projDirty) {
      this.camera.updateProjectionMatrix();
    }

    if (this.isFirstPerson()) {
      // 1. GÓC NHÌN THỨ NHẤT: Đặt camera hơi tiến về trước tầm mắt để nhìn rõ tay chân & thân nhân vật
      this.currentCollisionDist = 0.05;
      const forwardOffset = 0.18;
      const eyeX = this.smoothedTarget.x - Math.sin(this.camYaw) * forwardOffset;
      const eyeY = this.smoothedTarget.y + this.curHeight;
      const eyeZ = this.smoothedTarget.z - Math.cos(this.camYaw) * forwardOffset;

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

      // Nếu có lệch vai, kiểm tra xem vị trí lệch vai có bị xuyên vào tường/cột/đá không
      if (Math.abs(activeShoulderX) > 0.05 && colliders && colliders.length > 0) {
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

      if (idealDist > 0.05 && colliders && colliders.length > 0) {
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
        const minCamY = camGroundY + 0.42;
        if (actualCamY < minCamY) {
          actualCamY = minCamY;
        }
      }

      this.actualCamPos.set(actualCamX, actualCamY, actualCamZ);
      this.camera.position.copy(this.actualCamPos);

      // Điều chỉnh điểm ngắm camera
      const lookLeadFactor = Math.min(1.0, this.currentCollisionDist / Math.max(1.0, activePreset.targetDist * 0.4));
      const effectiveLookLead = activePreset.lookLead * lookLeadFactor;
      const lookForwardX = centerFocusX - Math.sin(this.camYaw) * effectiveLookLead;
      const lookForwardZ = centerFocusZ - Math.cos(this.camYaw) * effectiveLookLead;
      this.camera.lookAt(lookForwardX, focusY, lookForwardZ);
    }
  }
}
