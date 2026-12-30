import { eventBus } from '../core/EventBus.js';

/**
 * Widget hiển thị chuỗi Combo & bonus sát thương nhỏ gọn phía trên cụm kỹ năng.
 * Tự động ẩn khi hết thời gian combo (4s) và nằm trong #in-game-hud-root.
 */
export class ComboHudComponent {
  private root: HTMLElement;
  private countEl: HTMLElement;
  private bonusEl: HTMLElement;
  private barFillEl: HTMLElement;

  constructor() {
    this.root = document.createElement('div');
    this.root.id = 'combo-hud-widget';
    this.root.className =
      'hidden fixed right-3 top-[28%] z-20 pointer-events-none select-none flex flex-col items-end transition-transform duration-100';
    this.root.innerHTML = `
      <div class="px-2.5 py-1 rounded-xl bg-slate-950/65 backdrop-blur-sm border border-amber-400/55 shadow-[0_4px_14px_rgba(0,0,0,0.65)] text-right">
        <div class="flex items-baseline justify-end gap-1 leading-none">
          <span id="combo-count-num" class="font-xianxia text-2xl sm:text-3xl font-black text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.85)]">0</span>
          <span class="text-[10px] font-bold tracking-wider text-amber-100 uppercase">COMBO</span>
        </div>
        <div id="combo-bonus-label" class="text-[9.5px] font-bold text-emerald-300 mt-0.5">+0% DMG</div>
        <div class="w-20 h-1 rounded-full bg-slate-800/90 overflow-hidden mt-1">
          <div id="combo-timer-fill" class="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-rose-400" style="width:100%"></div>
        </div>
      </div>
    `;

    const hudRoot = document.getElementById('in-game-hud-root') || document.body;
    hudRoot.appendChild(this.root);

    this.countEl = this.root.querySelector('#combo-count-num')!;
    this.bonusEl = this.root.querySelector('#combo-bonus-label')!;
    this.barFillEl = this.root.querySelector('#combo-timer-fill')!;

    this.bindEvents();
  }

  private bindEvents(): void {
    eventBus.on(
      'combat:combo_updated',
      (p: { combo: number; timer: number; maxTimer: number; bonusPct: number; isCrit: boolean }) => {
        if (p.combo <= 0) {
          this.root.classList.add('hidden');
          return;
        }
        this.root.classList.remove('hidden');
        this.countEl.textContent = String(p.combo);
        this.countEl.className = p.isCrit
          ? 'font-xianxia text-2xl sm:text-3xl font-black text-rose-300 drop-shadow-[0_0_12px_rgba(251,113,133,0.95)]'
          : 'font-xianxia text-2xl sm:text-3xl font-black text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.85)]';

        this.bonusEl.textContent = p.bonusPct > 0 ? `+${p.bonusPct}% DMG` : 'Liên Kích!';
        const pct = Math.max(0, Math.min(100, (p.timer / Math.max(0.1, p.maxTimer)) * 100));
        this.barFillEl.style.width = `${pct}%`;

        // Hiệu ứng nảy nhẹ mỗi hit
        this.root.style.transform = p.isCrit ? 'scale(1.16)' : 'scale(1.08)';
        window.setTimeout(() => {
          this.root.style.transform = 'scale(1)';
        }, 90);
      }
    );

    eventBus.on('combat:combo_tick', (p: { combo: number; timer: number; maxTimer: number }) => {
      if (p.combo <= 0) {
        this.root.classList.add('hidden');
        return;
      }
      const pct = Math.max(0, Math.min(100, (p.timer / Math.max(0.1, p.maxTimer)) * 100));
      this.barFillEl.style.width = `${pct}%`;
    });
  }
}
