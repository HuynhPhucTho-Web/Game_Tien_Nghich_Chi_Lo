import { eventBus } from '../core/EventBus.js';

export class SkillBarComponent {
  private cdOverlays: Record<number, HTMLElement> = {};

  constructor() {
    [1, 2, 3, 4].forEach(s => {
      const el = document.getElementById(`cd-skill-${s}`);
      if (el) this.cdOverlays[s] = el;
    });

    this.bindEvents();
  }

  private bindEvents(): void {
    document.getElementById('btn-main-attack')?.addEventListener('click', () => {
      eventBus.emit('player:cast_attack');
    });

    document.getElementById('btn-skill-1')?.addEventListener('click', () => eventBus.emit('player:cast_skill', 1));
    document.getElementById('btn-skill-2')?.addEventListener('click', () => eventBus.emit('player:cast_skill', 2));
    document.getElementById('btn-skill-3')?.addEventListener('click', () => eventBus.emit('player:cast_skill', 3));
    document.getElementById('btn-skill-4')?.addEventListener('click', () => eventBus.emit('player:cast_skill', 4));

    document.getElementById('btn-phap-bao')?.addEventListener('click', () => {
      eventBus.emit('player:toggle_phap_bao');
    });

    document.getElementById('btn-interact-action')?.addEventListener('click', () => {
      eventBus.emit('player:interact_npc');
    });

    const jumpBtn = document.getElementById('btn-jump-ascend');
    const flyAscendBtn = document.getElementById('btn-fly-ascend');
    const startJump = (e: Event) => {
      e.preventDefault();
      eventBus.emit('player:jump_start');
    };
    const endJump = () => {
      eventBus.emit('player:jump_end');
    };
    [jumpBtn, flyAscendBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('mousedown', startJump);
      btn.addEventListener('mouseup', endJump);
      btn.addEventListener('mouseleave', endJump);
      btn.addEventListener('touchstart', startJump, { passive: false });
      btn.addEventListener('touchend', endJump);
    });

    const descendBtn = document.getElementById('btn-fly-descend');
    if (descendBtn) {
      const startDescend = (e: Event) => {
        e.preventDefault();
        eventBus.emit('player:descend_start');
      };
      const endDescend = () => {
        eventBus.emit('player:descend_end');
      };

      descendBtn.addEventListener('mousedown', startDescend);
      descendBtn.addEventListener('mouseup', endDescend);
      descendBtn.addEventListener('mouseleave', endDescend);
      descendBtn.addEventListener('touchstart', startDescend, { passive: false });
      descendBtn.addEventListener('touchend', endDescend);
    }

    const wrapJumpGround = document.getElementById('wrap-jump-ground');
    const wrapFlyAscend = document.getElementById('wrap-fly-ascend');
    const wrapFlyDescend = document.getElementById('wrap-fly-descend');
    const sitHudBtn = document.getElementById('btn-toggle-sit-hud');
    const actionMenuRoot = document.getElementById('hud-action-menu-root');
    const actionMenuPopup = document.getElementById('action-menu-popup');

    const syncFlightButtons = (isFlying: boolean) => {
      // Nút Bay lên & Hạ xuống chỉ hiện khi đang bay
      wrapFlyAscend?.classList.toggle('hidden', !isFlying);
      wrapFlyDescend?.classList.toggle('hidden', !isFlying);
      // Các nút hành động mặt đất (Nhảy, Ngồi, Menu Hành Động: nhảy/ngồi/nằm) chỉ hiện khi chưa bay
      wrapJumpGround?.classList.toggle('hidden', isFlying);
      sitHudBtn?.classList.toggle('hidden', isFlying);
      actionMenuRoot?.classList.toggle('hidden', isFlying);
      if (isFlying) {
        actionMenuPopup?.classList.add('hidden');
      }
    };

    syncFlightButtons(false);
    eventBus.on('player:flight_state', syncFlightButtons);
  }

  public updateCooldowns(cooldowns: Record<number, number>): void {
    const now = performance.now();
    [1, 2, 3, 4].forEach(s => {
      const overlay = this.cdOverlays[s];
      if (!overlay) return;
      const rem = (cooldowns[s] - now) / 1000;
      if (rem > 0.05) {
        overlay.style.opacity = '1';
        overlay.textContent = rem.toFixed(1) + 's';
      } else {
        overlay.style.opacity = '0';
      }
    });
  }
}
