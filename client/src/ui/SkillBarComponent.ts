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
    if (jumpBtn) {
      const startJump = (e: Event) => {
        e.preventDefault();
        eventBus.emit('player:jump_start');
      };
      const endJump = () => {
        eventBus.emit('player:jump_end');
      };

      jumpBtn.addEventListener('mousedown', startJump);
      jumpBtn.addEventListener('mouseup', endJump);
      jumpBtn.addEventListener('mouseleave', endJump);
      jumpBtn.addEventListener('touchstart', startJump, { passive: false });
      jumpBtn.addEventListener('touchend', endJump);
    }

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

    eventBus.on('player:flight_state', (isFlying: boolean) => {
      if (descendBtn) {
        if (isFlying) {
          descendBtn.classList.remove('opacity-60', 'scale-95');
          descendBtn.classList.add('opacity-100', 'scale-100', 'shadow-[0_0_18px_rgba(56,189,248,0.85)]');
        } else {
          descendBtn.classList.add('opacity-60', 'scale-95');
          descendBtn.classList.remove('opacity-100', 'scale-100', 'shadow-[0_0_18px_rgba(56,189,248,0.85)]');
        }
      }
    });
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
