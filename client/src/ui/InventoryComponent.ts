import { InventorySystem } from '../systems/InventorySystem.js';
import { eventBus } from '../core/EventBus.js';
import { MODEL_THUMB_CACHE, ensureWeaponThumbnails } from './weaponThumbnail.js';

export class InventoryComponent {
  private modal: HTMLElement;
  private gridEl: HTMLElement;
  private selectedItemDetailEl: HTMLElement;
  private stonesTextEl: HTMLElement;
  private selectedSlotIndex: number | null = null;

  constructor(private inventorySystem: InventorySystem) {
    this.modal = document.getElementById('inventory-modal')!;
    this.gridEl = document.getElementById('inventory-grid')!;
    this.selectedItemDetailEl = document.getElementById('inventory-item-details')!;
    this.stonesTextEl = document.getElementById('inventory-stones-val')!;

    this.bindEvents();
    // Lazy load: Không render 24 slot khi khởi động, chỉ render khi mở túi
  }

  private bindEvents(): void {
    document.getElementById('btn-close-inventory')?.addEventListener('click', () => {
      this.modal.classList.add('hidden');
    });

    eventBus.on('ui:toggle_inventory', () => {
      this.modal.classList.toggle('hidden');
      if (!this.modal.classList.contains('hidden')) {
        this.render();
      }
    });

    eventBus.on('inventory:updated', () => {
      if (!this.modal.classList.contains('hidden')) {
        this.render();
      }
    });

    document.getElementById('btn-use-selected-item')?.addEventListener('click', () => {
      if (this.selectedSlotIndex !== null) {
        const res = this.inventorySystem.useItem(this.selectedSlotIndex);
        if (res.success) {
          eventBus.emit('ui:banner', res.message);
          this.selectSlot(this.selectedSlotIndex);
        }
      }
    });
  }

  private selectSlot(index: number): void {
    this.selectedSlotIndex = index;
    const slot = this.inventorySystem.slots[index];
    if (!slot) {
      this.selectedItemDetailEl.innerHTML = '<p class="text-slate-400 italic">Chọn một vật phẩm trong túi đồ để xem chi tiết.</p>';
      document.getElementById('btn-use-selected-item')?.classList.add('hidden');
      return;
    }

    const item = slot.item;
    const isEquippedSword = Boolean(item.isSword && this.inventorySystem.getActiveSword()?.id === item.id);
    const qualityColors: Record<string, string> = {
      common: 'text-slate-200 border-slate-500',
      rare: 'text-sky-300 border-sky-400',
      epic: 'text-purple-300 border-purple-400',
      legendary: 'text-amber-300 border-amber-400'
    };
    const colClass = qualityColors[item.quality] || qualityColors.common;
    const thumbUrl = item.modelPath ? MODEL_THUMB_CACHE.get(item.modelPath) : undefined;
    const iconHtml = item.modelPath && thumbUrl
      ? `<img src="${thumbUrl}" alt="${item.name}" class="w-10 h-10 object-contain drop-shadow-[0_0_6px_rgba(251,191,36,0.5)]" />`
      : item.icon;
    const atkHtml = item.effect.atk
      ? `<div class="text-[11px] font-semibold text-rose-300 mb-2">⚔️ +${item.effect.atk} Công Lực${isEquippedSword ? ' <span class="text-emerald-300">(Đang trang bị)</span>' : ''}</div>`
      : '';

    this.selectedItemDetailEl.innerHTML = `
      <div class="flex items-center gap-3 mb-2">
        <div class="relative w-12 h-12 rounded-xl bg-slate-900 border ${colClass} flex items-center justify-center text-2xl shadow overflow-hidden shrink-0">
          ${iconHtml}
          ${item.modelPath ? '<span class="absolute bottom-0 right-0 px-1 text-[8px] font-bold bg-black/75 text-amber-300 rounded-tl">3D</span>' : ''}
        </div>
        <div>
          <h4 class="font-xianxia font-bold ${colClass} text-base">${item.name}</h4>
          <span class="text-[10px] px-2 py-0.5 rounded bg-black/40 text-amber-200 uppercase tracking-wider font-mono">
            Loại: ${item.type} • Số lượng: ${slot.count}
          </span>
        </div>
      </div>
      ${atkHtml}
      <p class="text-xs text-slate-300 leading-relaxed mb-3">${item.description}</p>
    `;

    const useBtn = document.getElementById('btn-use-selected-item') as HTMLButtonElement | null;
    if (useBtn) {
      useBtn.classList.remove('hidden');
      if (isEquippedSword) {
        useBtn.textContent = '✓ Đang Trang Bị';
        useBtn.disabled = true;
      } else {
        useBtn.disabled = false;
        useBtn.textContent = item.type === 'pill' || item.type === 'artifact' ? 'Sử Dụng' : 'Trang Bị';
      }
    }
  }

  public render(): void {
    if (!this.gridEl) return;
    this.gridEl.innerHTML = '';

    if (this.stonesTextEl) {
      this.stonesTextEl.textContent = this.inventorySystem.spiritStones.toString();
    }

    const modelItems = this.inventorySystem.slots
      .filter((s): s is NonNullable<typeof s> => Boolean(s?.item.modelPath))
      .map((s) => s.item);
    if (modelItems.some((it) => it.modelPath && !MODEL_THUMB_CACHE.has(it.modelPath))) {
      void ensureWeaponThumbnails(modelItems).then(() => {
        if (!this.modal.classList.contains('hidden')) {
          this.render();
          if (this.selectedSlotIndex !== null) {
            this.selectSlot(this.selectedSlotIndex);
          }
        }
      });
    }

    const activeSwordId = this.inventorySystem.getActiveSword()?.id ?? null;

    this.inventorySystem.slots.forEach((slot, idx) => {
      const isEquippedSword = Boolean(slot?.item.isSword && activeSwordId === slot.item.id);
      const cell = document.createElement('div');
      cell.className = `w-12 h-12 sm:w-14 sm:h-14 rounded-xl border bg-slate-950/80 hover:border-amber-300 transition cursor-pointer relative flex items-center justify-center overflow-hidden ${
        this.selectedSlotIndex === idx
          ? 'border-amber-400 ring-2 ring-amber-400/50'
          : isEquippedSword
          ? 'border-emerald-400/80 ring-1 ring-emerald-400/40'
          : 'border-amber-400/30'
      }`;

      if (slot) {
        const thumbUrl = slot.item.modelPath ? MODEL_THUMB_CACHE.get(slot.item.modelPath) : undefined;
        const visual = slot.item.modelPath && thumbUrl
          ? `<img src="${thumbUrl}" alt="${slot.item.name}" class="w-11 h-11 object-contain drop-shadow-[0_0_6px_rgba(251,191,36,0.45)]" />`
          : `<span class="text-2xl">${slot.item.icon}</span>`;
        cell.innerHTML = `
          ${visual}
          ${isEquippedSword ? `<span class="absolute top-0.5 left-0.5 px-1 rounded bg-emerald-600/90 text-[7px] font-bold text-white uppercase">E</span>` : ''}
          <span class="absolute bottom-1 right-1 px-1 rounded bg-black/80 font-mono text-[9px] font-bold text-amber-200">
            ${slot.count}
          </span>
        `;
      } else {
        cell.innerHTML = `<span class="opacity-15 text-xs text-amber-200">✦</span>`;
      }

      cell.addEventListener('click', () => {
        this.selectSlot(idx);
        this.render();
      });

      this.gridEl.appendChild(cell);
    });
  }
}
