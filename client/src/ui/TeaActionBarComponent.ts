import { eventBus } from '../core/EventBus.js';

export interface TeaTableStatePacket {
  active: boolean;
  tableName?: string;
  autoDrink?: boolean;
  action?: 'none' | 'drinking' | 'pouring' | 'thumbs_up' | 'clap';
}

/**
 * Thanh hành động nổi khi người chơi đang ngồi tại bàn trà
 * Cho phép cầm chén uống trà, rót thêm trà, bật tự động ngồi uống trà liên tục, hoặc đứng dậy.
 */
export class TeaActionBarComponent {
  private container: HTMLElement | null = null;
  private tableLabelEl: HTMLElement | null = null;
  private btnDrink: HTMLButtonElement | null = null;
  private btnPour: HTMLButtonElement | null = null;
  private btnAuto: HTMLButtonElement | null = null;
  private btnStand: HTMLButtonElement | null = null;
  private isActive = false;
  private autoDrink = false;

  constructor() {
    this.mount();
    this.bindEvents();
  }

  private mount(): void {
    const existing = document.getElementById('tea-action-bar');
    if (existing) existing.remove();
    // Không render thanh nổi bên ngoài nữa — đã gộp vào ActionMenuComponent

    // Hành động bàn trà đã chuyển vào bên trong Menu Hành Động (ActionMenuComponent);
    // ẩn hoàn toàn thanh nổi bên ngoài, chỉ giữ phím tắt 1/2/3 khi đang ngồi tại bàn trà.
    this.container = null;
    this.tableLabelEl = null;
    this.btnDrink = null;
    this.btnPour = null;
    this.btnAuto = null;
    this.btnStand = null;
  }

  private bindEvents(): void {
    this.btnDrink?.addEventListener('click', () => eventBus.emit('player:tea_action', 'drink'));
    this.btnPour?.addEventListener('click', () => eventBus.emit('player:tea_action', 'pour'));
    this.btnAuto?.addEventListener('click', () => eventBus.emit('player:tea_action', 'toggle_auto'));
    this.btnStand?.addEventListener('click', () => eventBus.emit('player:tea_action', 'stand'));

    // Phím tắt 1/2/3 chỉ hoạt động khi đang ngồi tại bàn trà
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (!this.isActive) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key === '1') {
        e.preventDefault();
        e.stopPropagation();
        eventBus.emit('player:tea_action', 'drink');
      } else if (e.key === '2') {
        e.preventDefault();
        e.stopPropagation();
        eventBus.emit('player:tea_action', 'thumbs_up');
      } else if (e.key === '3') {
        e.preventDefault();
        e.stopPropagation();
        eventBus.emit('player:tea_action', 'clap');
      }
    }, true);

    eventBus.on('player:tea_table_state', (state: TeaTableStatePacket) => {
      this.updateState(state);
    });
  }

  private updateState(state: TeaTableStatePacket): void {
    this.isActive = Boolean(state?.active);
    this.autoDrink = Boolean(state?.autoDrink);

    if (!this.container) return;
    if (!this.isActive) {
      this.container.classList.add('hidden');
      return;
    }

    this.container.classList.remove('hidden');
    if (this.tableLabelEl && state.tableName) {
      this.tableLabelEl.textContent = state.tableName;
    }

    const autoLabel = document.getElementById('tea-auto-label');
    if (this.btnAuto && autoLabel) {
      if (this.autoDrink) {
        this.btnAuto.className =
          'px-3 py-1.5 rounded-xl bg-cyan-500/45 hover:bg-cyan-500/60 border border-cyan-200/80 text-white text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap active:scale-95 shadow-[0_0_16px_rgba(34,211,238,0.4)]';
        autoLabel.textContent = '✨ Đang tự uống trà';
      } else {
        this.btnAuto.className =
          'px-3 py-1.5 rounded-xl bg-cyan-600/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-100 text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap active:scale-95';
        autoLabel.textContent = '😌 Tiếp tục uống trà';
      }
    }

    if (this.btnDrink) {
      if (state.action === 'drinking') {
        this.btnDrink.classList.add('ring-2', 'ring-emerald-300/80');
      } else {
        this.btnDrink.classList.remove('ring-2', 'ring-emerald-300/80');
      }
    }
    if (this.btnPour) {
      if (state.action === 'pouring') {
        this.btnPour.classList.add('ring-2', 'ring-amber-300/80');
      } else {
        this.btnPour.classList.remove('ring-2', 'ring-amber-300/80');
      }
    }
  }
}
