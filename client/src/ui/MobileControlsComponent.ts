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

  private activePointerId: number | null = null;
  private manualPadOverride: boolean | null = null;
  private dismissedPortraitPrompt = false;
  private isFlying = false;
  private mobileChatOpen = false;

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
      eventBus.emit('input:virtual_move', { x: vx, z: vz });
    };

    this.joystickZone.addEventListener('pointerdown', (e) => {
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
      try {
        if (this.joystickZone?.hasPointerCapture(e.pointerId)) {
          this.joystickZone.releasePointerCapture(e.pointerId);
        }
      } catch {}
      this.resetJoystick();
    };

    this.joystickZone.addEventListener('pointerup', endPointer);
    this.joystickZone.addEventListener('pointercancel', endPointer);
  }

  private resetJoystick(): void {
    this.activePointerId = null;
    this.joystickZone?.classList.remove('is-active');
    if (this.joystickThumb) {
      this.joystickThumb.style.transform = 'translate3d(0px, 0px, 0)';
    }
    eventBus.emit('input:virtual_move', { x: 0, z: 0 });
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

    this.dismissRotateBtn?.addEventListener('click', () => {
      this.dismissedPortraitPrompt = true;
      this.updateRotatePrompt();
    });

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
    window.addEventListener('orientationchange', () => this.refreshResponsiveState());
    window.screen?.orientation?.addEventListener?.('change', () => this.refreshResponsiveState());
    window.addEventListener('blur', () => this.resetJoystick());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetJoystick();
    });
  }
}
