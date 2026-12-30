import { eventBus } from '../core/EventBus.js';

/**
 * Điều khiển cảm ứng cho thiết bị di động:
 * - Cần gạt ảo (Virtual Joystick) 360° kết hợp mũi tên định hướng dễ bấm
 * - Nút Ngự Kiếm / Bộ Hành nhanh cạnh cần gạt
 * - Nhắc xoay ngang màn hình khi dùng điện thoại ở chế độ dọc
 */
export class MobileControlsComponent {
  private controlsRoot: HTMLElement | null;
  private joystickZone: HTMLElement | null;
  private joystickThumb: HTMLElement | null;
  private flightBtn: HTMLElement | null;
  private togglePadBtn: HTMLElement | null;
  private rotatePrompt: HTMLElement | null;
  private dismissRotateBtn: HTMLElement | null;
  private chatToggleBtn: HTMLElement | null;
  private chatPanel: HTMLElement | null;
  private autoSprintLockBtn: HTMLElement | null;
  private autoSprintLabelEl: HTMLElement | null;
  private fullscreenBtn: HTMLElement | null;
  private autoFullscreenTried = false;

  private activePointerId: number | null = null;
  private manualPadOverride: boolean | null = null;
  private dismissedPortraitPrompt = false;
  private isFlying = false;
  private mobileChatOpen = false;
  private autoSprintArmed = false;
  private autoSprintActive = false;

  constructor() {
    this.controlsRoot = document.getElementById('mobile-controls-root');
    this.joystickZone = document.getElementById('mobile-joystick-zone');
    this.joystickThumb = document.getElementById('mobile-joystick-thumb');
    this.flightBtn = document.getElementById('btn-mobile-flight');
    this.togglePadBtn = document.getElementById('btn-toggle-mobile-pad');
    this.rotatePrompt = document.getElementById('mobile-rotate-prompt');
    this.dismissRotateBtn = document.getElementById('btn-dismiss-rotate-prompt');
    this.chatToggleBtn = document.getElementById('btn-mobile-chat-toggle');
    this.chatPanel = document.getElementById('hud-chat-panel');
    this.autoSprintLockBtn = document.getElementById('mobile-autosprint-lock');
    this.autoSprintLabelEl = this.autoSprintLockBtn?.querySelector('[data-autosprint-label]') as HTMLElement | null;
    this.fullscreenBtn = document.getElementById('btn-top-fullscreen');
    const toolsToggleBtn = document.getElementById('btn-mobile-tools-toggle');
    const topToolbar = document.getElementById('hud-top-toolbar');

    this.bindJoystickEvents();
    this.bindUIEvents();
    this.refreshResponsiveState();

    toolsToggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      topToolbar?.classList.toggle('mobile-tools-open');
      toolsToggleBtn.classList.toggle('xx-menu-pill-active', topToolbar?.classList.contains('mobile-tools-open') ?? false);
    });
  }

  private isTouchCapable(): boolean {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    return coarse || navigator.maxTouchPoints > 0;
  }

  private isMobileLayout(): boolean {
    return this.isTouchCapable() || window.innerWidth <= 920 || window.innerHeight <= 520;
  }

  private shouldShowControls(): boolean {
    if (this.manualPadOverride !== null) {
      return this.manualPadOverride;
    }
    return this.isMobileLayout();
  }

  private refreshResponsiveState(): void {
    const showControls = this.shouldShowControls();
    if (this.controlsRoot) {
      this.controlsRoot.classList.toggle('hidden', !showControls);
    }
    document.body.classList.toggle('mobile-controls-active', showControls);

    if (this.togglePadBtn) {
      this.togglePadBtn.classList.toggle('xx-menu-pill-active', showControls);
    }

    if (!showControls) {
      this.resetJoystick();
      this.chatPanel?.classList.remove('mobile-chat-open');
    } else {
      this.syncMobileChatVisibility();
    }

    this.updateRotatePrompt();
  }

  private syncMobileChatVisibility(): void {
    if (!this.chatPanel) return;
    this.chatPanel.classList.toggle('mobile-chat-open', this.mobileChatOpen);
    if (this.chatToggleBtn) {
      this.chatToggleBtn.classList.toggle('xx-menu-pill-active', this.mobileChatOpen);
    }
  }

  private updateRotatePrompt(): void {
    if (!this.rotatePrompt) return;
    const isPortrait = window.innerHeight > window.innerWidth;
    const isPhoneLike = this.isTouchCapable() || window.innerWidth <= 640;

    if (!isPortrait) {
      // Tự động đặt lại trạng thái nhắc khi người chơi đã xoay ngang xong
      this.dismissedPortraitPrompt = false;
      this.rotatePrompt.classList.add('hidden');
      return;
    }

    if (isPhoneLike && !this.dismissedPortraitPrompt) {
      this.rotatePrompt.classList.remove('hidden');
    } else {
      this.rotatePrompt.classList.add('hidden');
    }
  }

  private bindJoystickEvents(): void {
    if (!this.joystickZone) return;

    const updateStick = (clientX: number, clientY: number) => {
      if (!this.joystickZone || !this.joystickThumb) return;
      const rect = this.joystickZone.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxRadius = Math.max(24, rect.width * 0.36);

      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, maxRadius);
      const angle = Math.atan2(dy, dx);

      const offsetX = Math.cos(angle) * clampedDist;
      const offsetY = Math.sin(angle) * clampedDist;
      this.joystickThumb.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;

      const norm = clampedDist / maxRadius;
      if (norm < 0.12) {
        eventBus.emit('input:virtual_move', { x: 0, z: 0 });
        return;
      }

      const scaled = (norm - 0.12) / 0.88;
      const vx = Math.cos(angle) * scaled;
      const vz = Math.sin(angle) * scaled;
      // Chỉ hiện nút Tự Chạy khi kéo thẳng lên trên vượt mép trên cần gạt, kéo cao hơn nữa để khóa
      const isSwipingHigh = dy < -maxRadius * 1.05 && Math.abs(dx) < maxRadius * 0.85;
      const isArmed = dy < -maxRadius * 1.55 && Math.abs(dx) < maxRadius * 0.78;
      this.autoSprintArmed = isArmed;
      eventBus.emit('input:virtual_move', { x: vx, z: vz, sprint: isSwipingHigh });
      this.syncAutoSprintLockUI(isSwipingHigh || this.autoSprintActive);
    };

    // Isolate joystick touch events from canvas multi-touch orbit/pinch handlers
    const stopTouchBubble = (e: TouchEvent) => {
      e.stopPropagation();
    };
    this.joystickZone.addEventListener('touchstart', stopTouchBubble, { passive: true });
    this.joystickZone.addEventListener('touchmove', stopTouchBubble, { passive: true });
    this.joystickZone.addEventListener('touchend', stopTouchBubble, { passive: true });
    this.joystickZone.addEventListener('touchcancel', stopTouchBubble, { passive: true });

    this.joystickZone.addEventListener('pointerdown', (e) => {
      if (this.activePointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.activePointerId = e.pointerId;
      try {
        this.joystickZone?.setPointerCapture(e.pointerId);
      } catch {}
      this.joystickZone?.classList.add('is-active');
      updateStick(e.clientX, e.clientY);
    });

    this.joystickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      e.stopPropagation();
      updateStick(e.clientX, e.clientY);
    });

    const endPointer = (e: PointerEvent) => {
      if (e.pointerId !== this.activePointerId) return;
      e.stopPropagation();
      const shouldLockAutoSprint = this.autoSprintArmed;
      try {
        if (this.joystickZone?.hasPointerCapture(e.pointerId)) {
          this.joystickZone.releasePointerCapture(e.pointerId);
        }
      } catch {}
      this.resetJoystick();
      if (shouldLockAutoSprint) {
        eventBus.emit('player:set_automove', true);
      }
    };

    this.joystickZone.addEventListener('pointerup', endPointer);
    this.joystickZone.addEventListener('pointercancel', endPointer);
  }

  private syncAutoSprintLockUI(showWhileDragging = false): void {
    if (!this.autoSprintLockBtn) return;
    const visible = this.autoSprintActive || showWhileDragging;
    this.autoSprintLockBtn.classList.toggle('hidden', !visible);
    this.autoSprintLockBtn.classList.toggle('is-armed', this.autoSprintArmed);
    this.autoSprintLockBtn.classList.toggle('is-locked', this.autoSprintActive && !this.autoSprintArmed);
    if (this.autoSprintArmed) {
      this.autoSprintLockBtn.title = 'Thả để Khóa Chạy Nhanh';
    } else if (this.autoSprintActive) {
      this.autoSprintLockBtn.title = 'Đang Chạy Nhanh • Chạm để Dừng';
    } else {
      this.autoSprintLockBtn.title = 'Chạy Nhanh Tự Động';
    }
  }

  private resetJoystick(): void {
    this.activePointerId = null;
    this.autoSprintArmed = false;
    this.joystickZone?.classList.remove('is-active');
    if (this.joystickThumb) {
      this.joystickThumb.style.transform = 'translate3d(0px, 0px, 0)';
    }
    this.syncAutoSprintLockUI(false);
    eventBus.emit('input:virtual_move', { x: 0, z: 0, sprint: false });
  }

  private bindUIEvents(): void {
    this.flightBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      eventBus.emit('player:toggle_flight');
    });

    this.togglePadBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = !this.shouldShowControls();
      this.manualPadOverride = next;
      this.refreshResponsiveState();
      (e.currentTarget as HTMLButtonElement | null)?.blur();
    });

    this.chatToggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.mobileChatOpen = !this.mobileChatOpen;
      this.syncMobileChatVisibility();
    });

    this.autoSprintLockBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.autoSprintActive) {
        eventBus.emit('player:set_automove', false);
      }
    });

    eventBus.on('input:automove_changed', (payload: { active: boolean; isFlying: boolean }) => {
      this.autoSprintActive = payload.active;
      this.syncAutoSprintLockUI(false);
    });

    this.dismissRotateBtn?.addEventListener('click', () => {
      this.dismissedPortraitPrompt = true;
      this.updateRotatePrompt();
      void this.tryEnterMobileFullscreen(true);
    });

    this.fullscreenBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      void this.toggleFullscreen();
    });

    document.addEventListener('fullscreenchange', () => {
      this.syncFullscreenButton();
      window.dispatchEvent(new Event('resize'));
    });

    // Tự động ẩn thanh URL/tab trình duyệt trên điện thoại khi người chơi chạm màn hình lần đầu ở chế độ ngang
    const onFirstMobileTouch = () => {
      if (this.autoFullscreenTried) return;
      if (!this.isTouchCapable()) return;
      const isLandscape = window.innerWidth > window.innerHeight;
      if (!isLandscape) return;
      this.autoFullscreenTried = true;
      void this.tryEnterMobileFullscreen(false);
    };
    window.addEventListener('pointerdown', onFirstMobileTouch, { passive: true });
    window.addEventListener('touchend', onFirstMobileTouch, { passive: true });

    eventBus.on('player:flight_state', (flying: boolean) => {
      this.isFlying = flying;
      if (!this.flightBtn) return;
      this.flightBtn.classList.toggle('is-flying', this.isFlying);
      const labelEl = this.flightBtn.querySelector('[data-mobile-flight-label]');
      if (labelEl) {
        labelEl.textContent = this.isFlying ? 'Hạ Kiếm' : 'Ngự Kiếm';
      }
    });

    window.addEventListener('resize', () => this.refreshResponsiveState());
    window.addEventListener('orientationchange', () => {
      this.autoFullscreenTried = false;
      this.refreshResponsiveState();
    });
    window.screen?.orientation?.addEventListener?.('change', () => {
      this.autoFullscreenTried = false;
      this.refreshResponsiveState();
    });
    window.addEventListener('blur', () => this.resetJoystick());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetJoystick();
    });
  }

  private getFullscreenElement(): Element | null {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
  }

  private syncFullscreenButton(): void {
    if (!this.fullscreenBtn) return;
    const isFs = Boolean(this.getFullscreenElement());
    this.fullscreenBtn.classList.toggle('xx-menu-pill-active', isFs);
  }

  private async tryEnterMobileFullscreen(lockLandscape: boolean): Promise<void> {
    if (this.getFullscreenElement()) return;
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' });
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
      if (lockLandscape) {
        const orientation = window.screen?.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
        if (orientation?.lock) {
          await orientation.lock('landscape').catch(() => {});
        }
      }
    } catch {
      // Một số trình duyệt (iOS Safari) không hỗ trợ Fullscreen API cho <html>; bỏ qua nhẹ nhàng
    }
    this.syncFullscreenButton();
  }

  private async toggleFullscreen(): Promise<void> {
    if (this.getFullscreenElement()) {
      const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {}
      this.syncFullscreenButton();
      return;
    }
    await this.tryEnterMobileFullscreen(this.isTouchCapable());
  }
}
