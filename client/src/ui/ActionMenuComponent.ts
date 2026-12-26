import { eventBus } from '../core/EventBus.js';
import type { TeaTableStatePacket } from './TeaActionBarComponent.js';

export interface CharacterActionItem {
  id: string;
  label: string;
  icon: string;
  hint?: string;
  active?: boolean;
  tone?: 'default' | 'emerald' | 'amber' | 'cyan' | 'rose' | 'indigo';
  onTrigger: () => void;
}

/**
 * Danh sách hành động nhân vật — dễ dàng mở rộng bằng cách thêm phần tử mới vào mảng này.
 */
export const CHARACTER_ACTIONS: CharacterActionItem[] = [
  {
    id: 'meditate',
    label: 'Ngồi Thiền',
    icon: '🧘',
    hint: 'Tĩnh tọa',
    tone: 'emerald',
    onTrigger: () => {
      eventBus.emit('player:toggle_sit');
    },
  },
  {
    id: 'jump',
    label: 'Nhảy Khinh Công',
    icon: '🕊️',
    hint: 'Space',
    tone: 'cyan',
    onTrigger: () => {
      eventBus.emit('player:jump_start');
      setTimeout(() => eventBus.emit('player:jump_end'), 140);
    },
  },
  {
    id: 'withdraw_sword',
    label: 'Rút Kiếm',
    icon: '🗡️',
    hint: 'Xuất vỏ',
    tone: 'rose',
    onTrigger: () => {
      eventBus.emit('player:withdraw_sword');
    },
  },
  {
    id: 'flight',
    label: 'Ngự Kiếm Bay',
    icon: '⚔️',
    hint: 'Phím F',
    tone: 'amber',
    onTrigger: () => {
      eventBus.emit('player:toggle_flight');
    },
  },
  {
    id: 'phap_bao',
    label: 'Pháp Bảo',
    icon: '🪷',
    hint: 'Phím Q',
    tone: 'indigo',
    onTrigger: () => {
      eventBus.emit('player:toggle_phap_bao');
    },
  },
];

const TONE_CLASSES: Record<string, string> = {
  default: 'bg-slate-900/90 border-amber-400/50 hover:border-amber-200 hover:bg-amber-900/70 text-amber-100',
  emerald: 'bg-emerald-950/90 border-emerald-400/55 hover:border-emerald-200 hover:bg-emerald-800/80 text-emerald-100',
  amber: 'bg-amber-950/90 border-amber-400/60 hover:border-amber-200 hover:bg-amber-800/80 text-amber-100',
  cyan: 'bg-cyan-950/90 border-cyan-400/55 hover:border-cyan-200 hover:bg-cyan-800/80 text-cyan-100',
  rose: 'bg-rose-950/90 border-rose-400/55 hover:border-rose-200 hover:bg-rose-800/80 text-rose-100',
  indigo: 'bg-indigo-950/90 border-indigo-400/55 hover:border-indigo-200 hover:bg-indigo-800/80 text-indigo-100',
};

export class ActionMenuComponent {
  private rootEl: HTMLElement | null;
  private toggleBtn: HTMLElement | null;
  private popupEl: HTMLElement | null;
  private listEl: HTMLElement | null;
  private isOpen = false;
  private teaState: TeaTableStatePacket = { active: false };
  private isSitting = false;
  private isFlying = false;
  private canDismountJump = false;
  private hasSword = false;
  private isSwordDrawn = false;
  private isSwordCrouching = false;

  constructor(private actions: CharacterActionItem[] = CHARACTER_ACTIONS) {
    this.rootEl = document.getElementById('hud-action-menu-root');
    this.toggleBtn = document.getElementById('btn-action-menu-toggle');
    this.popupEl = document.getElementById('action-menu-popup');
    this.listEl = document.getElementById('action-menu-list');

    this.renderActions();
    this.bindEvents();
  }

  private getCurrentGroup(): { title: string; icon: string; items: CharacterActionItem[] } {
    // 1. Đang ngồi tại bàn trà
    if (this.teaState.active) {
      return {
        title: 'Bàn Trà',
        icon: '🍵',
        items: [
          {
            id: 'tea-drink',
            icon: '🍵',
            label: 'Uống trà',
            hint: '1',
            tone: 'emerald',
            active: this.teaState.action === 'drinking',
            onTrigger: () => eventBus.emit('player:tea_action', 'drink'),
          },
          {
            id: 'tea-thumbs-up',
            icon: '👍',
            label: 'Khen trà',
            hint: '2',
            tone: 'amber',
            active: this.teaState.action === 'thumbs_up',
            onTrigger: () => eventBus.emit('player:tea_action', 'thumbs_up'),
          },
          {
            id: 'tea-clap',
            icon: '👏',
            label: 'Vỗ tay',
            hint: '3',
            tone: 'cyan',
            active: this.teaState.action === 'clap',
            onTrigger: () => eventBus.emit('player:tea_action', 'clap'),
          },
          {
            id: 'tea-stand',
            icon: '🚪',
            label: 'Đứng dậy',
            hint: 'X',
            tone: 'rose',
            onTrigger: () => eventBus.emit('player:tea_action', 'stand'),
          },
        ],
      };
    }

    // 2. Đang ngồi thiền trên mặt đất
    if (this.isSitting) {
      return {
        title: 'Thiền Định',
        icon: '🧘',
        items: [
          {
            id: 'meditate-stand',
            icon: '🚪',
            label: 'Đứng dậy',
            hint: 'X',
            tone: 'rose',
            onTrigger: () => eventBus.emit('player:toggle_sit'),
          },
          {
            id: 'meditate-phap-bao',
            icon: '🪷',
            label: 'Pháp Bảo',
            hint: 'Q',
            tone: 'indigo',
            onTrigger: () => eventBus.emit('player:toggle_phap_bao'),
          },
        ],
      };
    }

    // 3. Đang ngự kiếm bay: CHỈ hiển thị các hành động khi bay (ưu tiên trước trạng thái rút kiếm!)
    if (this.isFlying) {
      const flightItems: CharacterActionItem[] = [];
      if (this.canDismountJump) {
        flightItems.push({
          id: 'dismount-jump',
          icon: '🪂',
          label: 'Nhảy xuống',
          hint: 'Đáp đất',
          tone: 'cyan',
          active: true,
          onTrigger: () => eventBus.emit('player:dismount_jump'),
        });
      }
      const phapBao = this.actions.find((a) => a.id === 'phap_bao');
      if (phapBao) {
        flightItems.push(phapBao);
      }
      const flightToggle = this.actions.find((a) => a.id === 'flight');
      if (flightToggle) {
        flightItems.push({ ...flightToggle, label: 'Hạ kiếm', hint: 'F', tone: 'rose' as const });
      }
      return {
        title: 'Ngự Kiếm',
        icon: '☁️',
        items: flightItems,
      };
    }

    // 4. Đang rút kiếm: nhóm Kiếm Thế (chiêu Đỡ đòn đã đưa ra nút Skill 3!)
    if (this.isSwordDrawn) {
      return {
        title: 'Kiếm Thế',
        icon: '⚔️',
        items: [
          {
            id: 'sword-flight',
            icon: '⚔️',
            label: 'Ngự kiếm',
            hint: 'F',
            tone: 'cyan',
            onTrigger: () => eventBus.emit('player:toggle_flight'),
          },
          {
            id: 'sword-phap-bao',
            icon: '🪷',
            label: 'Hộ thể',
            hint: 'Q',
            tone: 'indigo',
            onTrigger: () => eventBus.emit('player:toggle_phap_bao'),
          },
          {
            id: 'sheathe-sword',
            icon: '🗡️',
            label: 'Cất kiếm',
            hint: 'Thu',
            tone: 'rose',
            onTrigger: () => eventBus.emit('player:sheathe_sword'),
          },
        ],
      };
    }

    // 5. Thường (chỉ hiện Rút Kiếm & Ngự Kiếm khi đã có kiếm)
    return {
      title: 'Hành Động',
      icon: '✦',
      items: this.actions.filter((a) => {
        if (a.id === 'withdraw_sword' || a.id === 'flight') {
          return this.hasSword;
        }
        return true;
      }),
    };
  }

  private renderActions(): void {
    if (!this.listEl) return;
    this.listEl.innerHTML = '';

    const { title, icon, items } = this.getCurrentGroup();
    const size = 160;
    const cx = size / 2;
    const cy = size / 2;
    const iconR = 56;

    // Vòng chỉ dẫn nét mảnh trong suốt (không nền đen đặc!) cho gọn & thanh thoát kiểu tiên hiệp
    const bg = document.createElement('div');
    bg.className = 'absolute inset-0 pointer-events-none';
    bg.innerHTML = `
      <svg viewBox="0 0 ${size} ${size}" class="w-full h-full">
        <circle cx="${cx}" cy="${cy}" r="${iconR}" fill="none" stroke="rgba(253,224,71,0.32)" stroke-width="1" stroke-dasharray="3 4" />
      </svg>
    `;
    this.listEl.appendChild(bg);

    // Tâm vòng tròn: nút ✕ rõ ràng để tắt menu
    const centerBtn = document.createElement('button');
    centerBtn.type = 'button';
    centerBtn.title = 'Đóng menu hành động';
    centerBtn.setAttribute('aria-label', 'Đóng menu hành động');
    centerBtn.className =
      'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-950/60 backdrop-blur-sm border border-rose-300/75 hover:border-rose-200 hover:bg-rose-950/70 shadow-[0_0_14px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center text-rose-200 cursor-pointer transition active:scale-95 z-10';
    const resetCenter = () => {
      centerBtn.innerHTML = `<span class="text-base font-bold leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">✕</span>`;
    };
    resetCenter();
    centerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });
    this.listEl.appendChild(centerBtn);

    // Các nút icon nổi xòe gọn đều quanh vòng tròn + nhãn nhỏ rõ ràng cho mobile
    items.forEach((act, idx) => {
      const angle = (idx / items.length) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(angle) * iconR;
      const y = cy + Math.sin(angle) * iconR;

      const wrap = document.createElement('div');
      wrap.style.left = `${x}px`;
      wrap.style.top = `${y}px`;
      wrap.className = 'absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.actionId = act.id;
      btn.title = act.hint ? `${act.label} (${act.hint})` : act.label;
      const toneCls = TONE_CLASSES[act.tone || 'default'] || TONE_CLASSES.default;
      const activeRing = act.active ? 'ring-2 ring-amber-200 scale-110' : '';
      btn.className = `w-9 h-9 rounded-full border backdrop-blur-sm flex items-center justify-center text-base shadow-[0_2px_10px_rgba(0,0,0,0.65)] transition-transform duration-150 hover:scale-115 active:scale-95 cursor-pointer ${toneCls} ${activeRing}`;
      btn.innerHTML = `<span class="drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">${act.icon}</span>`;

      const lbl = document.createElement('span');
      lbl.className = 'text-[8.5px] font-semibold text-amber-50 whitespace-nowrap mt-0.5 leading-none pointer-events-none drop-shadow-[0_1px_3px_rgba(0,0,0,1)]';
      lbl.textContent = act.label;

      btn.addEventListener('mouseenter', () => {
        centerBtn.innerHTML = `
          <span class="text-xs leading-none">${act.icon}</span>
          <span class="text-[8px] font-bold text-amber-100 leading-tight mt-0.5 max-w-[42px] truncate">${act.label}</span>
        `;
      });
      btn.addEventListener('mouseleave', resetCenter);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        act.onTrigger();
        this.close();
      });
      wrap.appendChild(btn);
      wrap.appendChild(lbl);
      this.listEl!.appendChild(wrap);
    });
  }

  private bindEvents(): void {
    this.toggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });

    const closeIfOutside = (e: Event) => {
      if (!this.isOpen || !this.popupEl) return;
      const target = e.target as Node | null;
      if (!target) return;
      if (!this.popupEl.contains(target) && !this.toggleBtn?.contains(target)) {
        this.close();
      }
    };
    document.addEventListener('pointerdown', closeIfOutside);
    document.addEventListener('click', closeIfOutside);

    eventBus.on('ui:close_all_modals', () => {
      this.close();
    });

    eventBus.on('player:sit_state_change', (isSitting: boolean) => {
      this.isSitting = Boolean(isSitting);
      this.renderActions();
    });

    eventBus.on('player:flight_state', (flying: boolean) => {
      this.isFlying = Boolean(flying);
      if (!this.isFlying) {
        this.canDismountJump = false;
      }
      this.renderActions();
      this.toggleBtn?.classList.toggle('ring-1', this.isFlying && this.canDismountJump);
      this.toggleBtn?.classList.toggle('ring-cyan-300/80', this.isFlying && this.canDismountJump);
    });

    eventBus.on('player:can_dismount_jump_change', (canJump: boolean) => {
      this.canDismountJump = Boolean(canJump);
      if (this.isFlying) {
        this.renderActions();
      }
      this.toggleBtn?.classList.toggle('ring-1', this.isFlying && this.canDismountJump);
      this.toggleBtn?.classList.toggle('ring-cyan-300/80', this.isFlying && this.canDismountJump);
    });

    eventBus.on('player:sword_owned_change', (hasSword: boolean) => {
      this.hasSword = Boolean(hasSword);
      this.renderActions();
    });

    eventBus.on('player:sword_state_change', (isDrawn: boolean) => {
      this.isSwordDrawn = Boolean(isDrawn);
      if (!isDrawn) this.isSwordCrouching = false;
      this.renderActions();
      this.toggleBtn?.classList.toggle('ring-1', this.isSwordDrawn);
      this.toggleBtn?.classList.toggle('ring-rose-400/70', this.isSwordDrawn);
    });

    eventBus.on('player:sword_crouch_change', (isCrouching: boolean) => {
      this.isSwordCrouching = Boolean(isCrouching);
      this.renderActions();
    });

    eventBus.on('player:tea_table_state', (state: TeaTableStatePacket) => {
      this.teaState = state || { active: false };
      this.renderActions();
      this.toggleBtn?.classList.toggle('ring-1', Boolean(this.teaState.active));
      this.toggleBtn?.classList.toggle('ring-amber-300/70', Boolean(this.teaState.active));
    });
  }

  public toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  public open(): void {
    if (!this.popupEl) return;
    this.renderActions();
    this.isOpen = true;
    this.popupEl.classList.remove('hidden');
    this.toggleBtn?.parentElement?.classList.add('hidden');
  }

  public close(): void {
    if (!this.popupEl) return;
    this.isOpen = false;
    this.popupEl.classList.add('hidden');
    this.toggleBtn?.parentElement?.classList.remove('hidden');
  }
}
