import { eventBus } from '../core/EventBus.js';

export interface CharacterActionItem {
  id: string;
  label: string;
  icon: string;
  hint?: string;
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
    onTrigger: () => {
      eventBus.emit('player:toggle_sit');
    },
  },
  {
    id: 'jump',
    label: 'Nhảy Khinh Công',
    icon: '🕊️',
    hint: 'Space',
    onTrigger: () => {
      eventBus.emit('player:jump_start');
      setTimeout(() => eventBus.emit('player:jump_end'), 140);
    },
  },
  {
    id: 'flight',
    label: 'Ngự Kiếm Bay',
    icon: '⚔️',
    hint: 'Phím F',
    onTrigger: () => {
      eventBus.emit('player:toggle_flight');
    },
  },
  {
    id: 'phap_bao',
    label: 'Pháp Bảo Hộ Thể',
    icon: '🪷',
    hint: 'Phím Q',
    onTrigger: () => {
      eventBus.emit('player:toggle_phap_bao');
    },
  },
];

export class ActionMenuComponent {
  private rootEl: HTMLElement | null;
  private toggleBtn: HTMLElement | null;
  private closeBtn: HTMLElement | null;
  private popupEl: HTMLElement | null;
  private listEl: HTMLElement | null;
  private isOpen = false;

  constructor(private actions: CharacterActionItem[] = CHARACTER_ACTIONS) {
    this.rootEl = document.getElementById('hud-action-menu-root');
    this.toggleBtn = document.getElementById('btn-action-menu-toggle');
    this.closeBtn = document.getElementById('btn-close-action-menu');
    this.popupEl = document.getElementById('action-menu-popup');
    this.listEl = document.getElementById('action-menu-list');

    this.renderActions();
    this.bindEvents();
  }

  private renderActions(): void {
    if (!this.listEl) return;
    this.listEl.innerHTML = '';

    for (const action of this.actions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.actionId = action.id;
      btn.className =
        'w-full px-2.5 py-1.5 rounded-lg bg-slate-900/75 hover:bg-amber-900/45 border border-amber-400/20 hover:border-amber-300/60 text-left flex items-center justify-between gap-2 text-xs text-amber-100 transition cursor-pointer';
      btn.innerHTML = `
        <span class="flex items-center gap-2 min-w-0">
          <span class="text-sm shrink-0">${action.icon}</span>
          <span class="action-label font-medium truncate">${action.label}</span>
        </span>
        ${action.hint ? `<span class="text-[9.5px] text-amber-300/70 font-mono shrink-0">${action.hint}</span>` : ''}
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        action.onTrigger();
        this.close();
      });
      this.listEl.appendChild(btn);
    }
  }

  private bindEvents(): void {
    this.toggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });

    this.closeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });

    document.addEventListener('click', (e) => {
      if (!this.isOpen || !this.rootEl) return;
      if (!this.rootEl.contains(e.target as Node)) {
        this.close();
      }
    });

    eventBus.on('ui:close_all_modals', () => {
      this.close();
    });

    eventBus.on('player:sit_state_change', (isSitting: boolean) => {
      const btn = this.listEl?.querySelector('button[data-action-id="meditate"]');
      if (!btn) return;
      const labelEl = btn.querySelector('.action-label');
      if (labelEl) {
        labelEl.textContent = isSitting ? 'Đứng Dậy' : 'Ngồi Thiền';
      }
    });
  }

  public toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  public open(): void {
    if (!this.popupEl) return;
    this.isOpen = true;
    this.popupEl.classList.remove('hidden');
  }

  public close(): void {
    if (!this.popupEl) return;
    this.isOpen = false;
    this.popupEl.classList.add('hidden');
  }
}
