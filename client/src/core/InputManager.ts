import * as THREE from 'three';
import { eventBus } from './EventBus.js';

export class InputManager {
  public keys: Record<string, boolean> = {};
  public isDraggingCam = false;
  public isFlying = false;
  public autoMove = false;
  public virtualSprint = false;
  private pointerDownPos = { x: 0, y: 0 };
  private prevMouse = { x: 0, y: 0 };
  private touchId: number | null = null;
  private touchDownPos = { x: 0, y: 0 };
  private pinchDist: number | null = null;
  private virtualMove = { x: 0, z: 0 };
  private raycaster = new THREE.Raycaster();
  private mouseVec = new THREE.Vector2();

  constructor(private canvas: HTMLElement, private camera: THREE.Camera) {
    this.bindEvents();
  }

  private isTyping(): boolean {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea';
  }

  private bindEvents(): void {
    eventBus.on('player:flight_state', (flying: boolean) => {
      this.isFlying = flying;
      eventBus.emit('input:automove_changed', { active: this.autoMove, isFlying: this.isFlying });
    });

    eventBus.on('player:toggle_automove', () => {
      this.setAutoMove(!this.autoMove, true);
    });

    eventBus.on('player:set_automove', (active: boolean) => {
      this.setAutoMove(active, false);
    });

    eventBus.on('input:virtual_move', (vec: { x: number; z: number; sprint?: boolean }) => {
      this.virtualMove.x = Number.isFinite(vec?.x) ? vec.x : 0;
      this.virtualMove.z = Number.isFinite(vec?.z) ? vec.z : 0;
      this.virtualSprint = Boolean(vec?.sprint);
      if (this.autoMove && Math.abs(this.virtualMove.z) > 0.35) {
        this.setAutoMove(false, false);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (this.isTyping()) return;

      if (e.code === 'Escape') {
        eventBus.emit('ui:close_all_modals');
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        eventBus.emit('ui:toggle_world_map');
        return;
      }

      if (e.code === 'Space') {
        // Ngăn Space kích hoạt lại nút đang focus (ví dụ nút Ngừng Bay) làm mất cưỡi kiếm!
        e.preventDefault();
      }

      this.keys[e.code] = true;
      if (e.repeat) return;

      // Nếu người chơi chủ động bấm W/S để tự điều khiển tiến/lùi thì tắt chế độ tự động
      if (this.autoMove && (e.code === 'KeyW' || e.code === 'KeyS' || e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
        this.setAutoMove(false, false);
      }

      // Event triggers
      if (e.code === 'KeyV') eventBus.emit('camera:cycle_mode');
      else if (e.code === 'KeyZ') this.setAutoMove(!this.autoMove, true);
      else if (e.code === 'KeyF') eventBus.emit('player:toggle_flight');
      else if (e.code === 'KeyJ') eventBus.emit('player:cast_attack');
      else if (e.code === 'KeyE') eventBus.emit('player:interact_npc');
      else if (e.code === 'KeyG') eventBus.emit('player:autopath_quest');
      else if (e.code === 'KeyC') {
        // Khi đang bay hoặc đang giữ phím di chuyển, phím C không mở modal Đạo Lộ
        const isMovingKeys = !!(this.keys['KeyW'] || this.keys['KeyA'] || this.keys['KeyS'] || this.keys['KeyD']);
        if (!this.isFlying && !isMovingKeys) {
          eventBus.emit('ui:toggle_gdd_modal');
        }
      }
      else if (e.code === 'KeyB') eventBus.emit('player:breakthrough');
      else if (e.code === 'KeyR') eventBus.emit('player:divine_sense');
      else if (e.code === 'KeyI') eventBus.emit('ui:toggle_inventory');
      else if (e.code === 'KeyQ') eventBus.emit('player:toggle_phap_bao');
      else if (e.code === 'KeyX') eventBus.emit('player:toggle_sit');
      else if (e.code === 'KeyK') eventBus.emit('player:toggle_scenic_stream');
      else if (e.code === 'KeyH') eventBus.emit('ui:toggle_hud_visibility');
      else if (e.code === 'KeyO') eventBus.emit('ui:toggle_settings_modal');
      else if (e.code === 'KeyU') eventBus.emit('ui:open_settings_modal', 'audio');
      else if (e.code === 'KeyM') eventBus.emit('ui:open_settings_modal', 'graphics');
      else if (e.code === 'Digit1') {
        eventBus.emit('player:skill1_aim_keyboard', true);
        eventBus.emit('player:skill1_aim_start');
      }
      else if (e.code === 'Digit2') eventBus.emit('player:cast_skill', 2);
      else if (e.code === 'Digit3') eventBus.emit('player:cast_skill', 3);
      else if (e.code === 'Digit4') eventBus.emit('player:cast_skill', 4);
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Digit1') {
        eventBus.emit('player:skill1_aim_keyboard', false);
        eventBus.emit('player:skill1_aim_end');
      }
      this.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this.keys = {};
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.keys = {};
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      const isLocked = document.pointerLockElement === this.canvas;
      if (isLocked) {
        eventBus.emit('ui:banner', '🖱️ Đã ẩn chuột xoay Camera tự do (Nhấn Chuột Phải hoặc ESC để hiện chuột)');
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      // Nhấn chuột phải: Toggle Khóa/Ẩn chuột xoay Camera
      if (e.button === 2) {
        e.preventDefault();
        if (document.pointerLockElement !== this.canvas) {
          try {
            this.canvas.requestPointerLock();
          } catch {}
        } else {
          document.exitPointerLock();
        }
        return;
      }

      this.isDraggingCam = true;
      this.pointerDownPos.x = e.clientX;
      this.pointerDownPos.y = e.clientY;
      this.prevMouse.x = e.clientX;
      this.prevMouse.y = e.clientY;
    });

    window.addEventListener('mousemove', (e) => {
      // Khi chuột bị khóa ẩn vào canvas: di chuyển chuột xoay camera tự do mượt mà
      if (document.pointerLockElement === this.canvas) {
        eventBus.emit('camera:orbit', { dx: e.movementX * 1.05, dy: e.movementY * 1.05 });
        return;
      }

      if (!this.isDraggingCam) return;
      const dx = e.clientX - this.prevMouse.x;
      const dy = e.clientY - this.prevMouse.y;
      this.prevMouse.x = e.clientX;
      this.prevMouse.y = e.clientY;
      eventBus.emit('camera:orbit', { dx, dy });
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) return;
      if (!this.isDraggingCam) return;
      this.isDraggingCam = false;
      const moveDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);

      // Nếu chỉ là một cú click nhẹ (không kéo camera), thực hiện Raycast để di chuyển nhân vật
      if (e.button === 0 && moveDist < 6 && document.pointerLockElement !== this.canvas) {
        this.handleClickRaycast(e.clientX, e.clientY);
      }
    });

    // Lăn chuột để thu phóng khoảng cách camera mượt mà
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      eventBus.emit('camera:zoom', e.deltaY);
    }, { passive: false });

    // Touch events for mobile/tablets (supports multi-touch: 1 finger on joystick + 1 finger orbiting canvas, or 2 fingers on canvas for pinch zoom)
    // Use e.targetTouches so touches on UI controls (joystick/buttons) never interfere with canvas orbit/pinch.
    this.canvas.addEventListener('touchstart', (e) => {
      if (e.targetTouches.length >= 2) {
        const dx = e.targetTouches[0].clientX - e.targetTouches[1].clientX;
        const dy = e.targetTouches[0].clientY - e.targetTouches[1].clientY;
        this.pinchDist = Math.hypot(dx, dy);
        this.touchId = null;
        return;
      }

      if (this.touchId === null && e.targetTouches.length === 1) {
        const t = e.targetTouches[0];
        this.touchId = t.identifier;
        this.touchDownPos.x = t.clientX;
        this.touchDownPos.y = t.clientY;
        this.prevMouse.x = t.clientX;
        this.prevMouse.y = t.clientY;
      }
    }, { passive: true });

    this.canvas.addEventListener('touchmove', (e) => {
      if (e.targetTouches.length >= 2) {
        e.preventDefault();
        const dx = e.targetTouches[0].clientX - e.targetTouches[1].clientX;
        const dy = e.targetTouches[0].clientY - e.targetTouches[1].clientY;
        const newDist = Math.hypot(dx, dy);
        if (this.pinchDist !== null) {
          const delta = this.pinchDist - newDist;
          eventBus.emit('camera:zoom', delta * 2.4);
        }
        this.pinchDist = newDist;
        return;
      }

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.touchId) {
          e.preventDefault();
          const dx = t.clientX - this.prevMouse.x;
          const dy = t.clientY - this.prevMouse.y;
          this.prevMouse.x = t.clientX;
          this.prevMouse.y = t.clientY;
          eventBus.emit('camera:orbit', { dx: dx * 1.2, dy: dy * 1.1 });
          break;
        }
      }
    }, { passive: false });

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.targetTouches.length < 2) {
        this.pinchDist = null;
      }

      let endedOrbitTouch = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.touchId) {
          endedOrbitTouch = true;
          const moveDist = Math.hypot(t.clientX - this.touchDownPos.x, t.clientY - this.touchDownPos.y);
          this.touchId = null;
          if (moveDist < 8 && e.type === 'touchend') {
            this.handleClickRaycast(t.clientX, t.clientY);
          }
          break;
        }
      }

      // If lifting one finger after a 2-finger pinch on canvas, smoothly resume orbiting with the remaining finger
      if (!endedOrbitTouch && this.touchId === null && e.targetTouches.length === 1) {
        const remaining = e.targetTouches[0];
        this.touchId = remaining.identifier;
        this.touchDownPos.x = remaining.clientX;
        this.touchDownPos.y = remaining.clientY;
        this.prevMouse.x = remaining.clientX;
        this.prevMouse.y = remaining.clientY;
      }
    };

    this.canvas.addEventListener('touchend', handleTouchEnd, { passive: true });
    this.canvas.addEventListener('touchcancel', handleTouchEnd, { passive: true });
  }

  private handleClickRaycast(clientX: number, clientY: number): void {
    this.mouseVec.x = (clientX / window.innerWidth) * 2 - 1;
    this.mouseVec.y = -(clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.mouseVec, this.camera);
    eventBus.emit('input:raycast_click', { raycaster: this.raycaster });
  }

  private setAutoMove(active: boolean, showBanner: boolean): void {
    if (this.autoMove === active) return;
    this.autoMove = active;
    eventBus.emit('input:automove_changed', { active: this.autoMove, isFlying: this.isFlying });
    if (showBanner) {
      if (this.autoMove) {
        eventBus.emit(
          'ui:banner',
          this.isFlying
            ? '🪽 Đã bật Tự Động Bay [Phím Z / W-S để tắt]'
            : '🏃 Đã bật Tự Động Chạy [Phím Z / W-S để tắt]'
        );
      } else {
        eventBus.emit('ui:banner', '✦ Đã tắt tự động di chuyển');
      }
    }
  }

  public getMoveVector(): { x: number; z: number } {
    let x = this.virtualMove.x;
    let z = this.virtualMove.z;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) z -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) z += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) x -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) x += 1;
    if (this.autoMove && Math.abs(z) < 0.05) {
      z = -1;
    }
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }
}
