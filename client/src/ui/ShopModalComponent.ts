import { ITEM_DATABASE } from '../data/itemData.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { eventBus } from '../core/EventBus.js';
import { MODEL_THUMB_CACHE, ensureWeaponThumbnails } from './weaponThumbnail.js';

export class ShopModalComponent {
  private modal: HTMLElement | null;
  private listEl: HTMLElement | null;
  private stonesEl: HTMLElement | null;
  private sellFooterEl: HTMLElement | null;
  private buyTabBtn: HTMLElement | null;
  private sellTabBtn: HTMLElement | null;
  private categoryBarEl: HTMLElement | null;
  private mode: 'buy' | 'sell' = 'buy';
  private category: 'all' | 'weapon' | 'pill' | 'herb' | 'artifact' = 'all';

  constructor(private inventory: InventorySystem) {
    this.modal = document.getElementById('shop-modal');
    this.listEl = document.getElementById('shop-list-container');
    this.stonesEl = document.getElementById('shop-spirit-stones');
    this.sellFooterEl = document.getElementById('shop-sell-footer');
    this.buyTabBtn = document.getElementById('tab-shop-buy');
    this.sellTabBtn = document.getElementById('tab-shop-sell');
    this.categoryBarEl = document.getElementById('shop-category-bar');

    this.bindEvents();
  }

  private bindEvents(): void {
    document.getElementById('btn-close-shop-modal')?.addEventListener('click', () => this.close());
    this.modal?.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    this.buyTabBtn?.addEventListener('click', () => {
      this.mode = 'buy';
      this.render();
    });

    this.sellTabBtn?.addEventListener('click', () => {
      this.mode = 'sell';
      this.render();
    });

    this.categoryBarEl?.querySelectorAll<HTMLButtonElement>('[data-shop-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.shopCat as 'all' | 'weapon' | 'pill' | 'herb' | 'artifact' | undefined;
        if (cat) {
          this.category = cat;
          this.render();
        }
      });
    });

    document.getElementById('btn-sell-all-loot')?.addEventListener('click', () => {
      const res = this.inventory.sellAllHuntingLoot();
      if (res.count > 0) {
        eventBus.emit('ui:banner', `💰 Đã bán ${res.count} chiến lợi phẩm thú rừng (+${res.earned} Linh Thạch)!`);
      } else {
        eventBus.emit('ui:banner', 'Không có chiến lợi phẩm thú rừng nào trong túi!');
      }
      this.render();
    });

    eventBus.on('ui:open_shop_modal', (defaultTab?: 'buy' | 'sell') => {
      if (defaultTab) this.mode = defaultTab;
      this.open();
    });

    eventBus.on('inventory:updated', () => {
      if (this.modal && !this.modal.classList.contains('hidden')) {
        this.render();
      }
    });
  }

  public open(): void {
    this.render();
    this.modal?.classList.remove('hidden');
  }

  public close(): void {
    this.modal?.classList.add('hidden');
  }

  public render(): void {
    if (this.stonesEl) {
      this.stonesEl.textContent = String(this.inventory.spiritStones);
    }

    if (this.buyTabBtn && this.sellTabBtn) {
      const activeCls = 'py-1.5 rounded-lg bg-amber-600/50 border border-amber-300 font-bold text-amber-100 cursor-pointer';
      const idleCls = 'py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-slate-300 font-semibold cursor-pointer';
      this.buyTabBtn.className = this.mode === 'buy' ? activeCls : idleCls;
      this.sellTabBtn.className = this.mode === 'sell' ? activeCls : idleCls;
    }

    if (this.categoryBarEl) {
      this.categoryBarEl.classList.toggle('hidden', this.mode !== 'buy');
      this.categoryBarEl.querySelectorAll<HTMLButtonElement>('[data-shop-cat]').forEach((btn) => {
        const isAct = btn.dataset.shopCat === this.category;
        btn.className = isAct
          ? 'px-2.5 py-1 rounded-md bg-amber-500/30 border border-amber-300 text-amber-100 font-bold text-[11px] cursor-pointer'
          : 'px-2.5 py-1 rounded-md bg-slate-800 border border-slate-600 text-slate-300 font-semibold text-[11px] cursor-pointer hover:border-amber-400/50';
      });
    }

    if (this.sellFooterEl) {
      this.sellFooterEl.classList.toggle('hidden', this.mode !== 'sell');
    }

    if (!this.listEl) return;
    this.listEl.innerHTML = '';

    if (this.mode === 'buy') {
      const qualityColor: Record<string, string> = {
        common: 'text-amber-200',
        rare: 'text-cyan-300',
        epic: 'text-purple-300',
        legendary: 'text-amber-300'
      };
      const buyableItems = Object.values(ITEM_DATABASE).filter((item) => {
        if (!item.buyPrice || item.buyPrice <= 0) return false;
        if (this.category === 'all') return true;
        return item.shopCategory === this.category;
      });
      const missingThumbs = buyableItems.some((it) => it.modelPath && !MODEL_THUMB_CACHE.has(it.modelPath));
      if (missingThumbs) {
        void ensureWeaponThumbnails(buyableItems).then(() => {
          if (this.modal && !this.modal.classList.contains('hidden') && this.mode === 'buy') {
            this.render();
          }
        });
      }
      const qualityBorder: Record<string, string> = {
        common: 'border-slate-500/50 bg-slate-950/70',
        rare: 'border-cyan-400/50 bg-cyan-950/30',
        epic: 'border-purple-400/60 bg-purple-950/30',
        legendary: 'border-amber-400/70 bg-amber-950/35'
      };
      for (const item of buyableItems) {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-900/80 border border-amber-400/20';
        const canAfford = this.inventory.spiritStones >= (item.buyPrice || 0);
        const nameCls = qualityColor[item.quality] || 'text-amber-200';
        const thumbUrl = item.modelPath ? MODEL_THUMB_CACHE.get(item.modelPath) : undefined;
        const iconHtml = item.modelPath
          ? `<div class="relative w-12 h-12 shrink-0 rounded-lg border ${qualityBorder[item.quality] || qualityBorder.common} flex items-center justify-center overflow-hidden">
               ${thumbUrl
                 ? `<img src="${thumbUrl}" alt="${item.name}" class="w-11 h-11 object-contain drop-shadow-[0_0_6px_rgba(251,191,36,0.45)]" />`
                 : `<span class="text-xl">${item.icon}</span>`}
               <span class="absolute bottom-0 right-0 px-1 text-[8px] font-bold bg-black/70 text-amber-300 rounded-tl">3D</span>
             </div>`
          : `<span class="text-xl shrink-0">${item.icon}</span>`;
        const statHtml = item.effect.atk
          ? `<div class="text-[10px] font-semibold text-rose-300 mt-0.5">⚔️ +${item.effect.atk} Công Lực</div>`
          : '';
        row.innerHTML = `
          <div class="flex items-center gap-2 min-w-0">
            ${iconHtml}
            <div class="min-w-0">
              <div class="font-bold ${nameCls} truncate">${item.name}</div>
              <div class="text-[10px] text-slate-300 line-clamp-2">${item.description}</div>
              ${statHtml}
            </div>
          </div>
          <button type="button" class="shrink-0 px-2.5 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
            canAfford
              ? 'bg-amber-600 hover:bg-amber-500 text-white'
              : 'bg-slate-700 text-slate-400 cursor-not-allowed'
          }">💎 ${item.buyPrice}</button>
        `;
        row.querySelector('button')?.addEventListener('click', () => {
          const res = this.inventory.buyItem(item.id);
          eventBus.emit('ui:banner', res.message);
          this.render();
        });
        this.listEl.appendChild(row);
      }
      return;
    }

    // Sell tab
    let hasSellable = false;
    for (let i = 0; i < this.inventory.slots.length; i++) {
      const slot = this.inventory.slots[i];
      if (!slot || !slot.item.sellPrice) continue;
      hasSellable = true;
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-900/80 border border-emerald-400/20';
      row.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-xl shrink-0">${slot.item.icon}</span>
          <div class="min-w-0">
            <div class="font-bold text-emerald-200 truncate">${slot.item.name} <span class="text-amber-300 font-mono">x${slot.count}</span></div>
            <div class="text-[10px] text-slate-400">Giá thu mua: ${slot.item.sellPrice} Linh Thạch / cái</div>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button data-sell-one type="button" class="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[10px] cursor-pointer">Bán 1</button>
          ${slot.count > 1 ? `<button data-sell-all type="button" class="px-2 py-1 rounded bg-amber-700 hover:bg-amber-600 text-white font-bold text-[10px] cursor-pointer">Hết</button>` : ''}
        </div>
      `;
      row.querySelector('[data-sell-one]')?.addEventListener('click', () => {
        const res = this.inventory.sellSlot(i, 1);
        eventBus.emit('ui:banner', res.message);
        this.render();
      });
      row.querySelector('[data-sell-all]')?.addEventListener('click', () => {
        const res = this.inventory.sellSlot(i, slot.count);
        eventBus.emit('ui:banner', res.message);
        this.render();
      });
      this.listEl.appendChild(row);
    }

    if (!hasSellable) {
      const empty = document.createElement('div');
      empty.className = 'text-center text-slate-400 py-6';
      empty.textContent = 'Trong túi chưa có chiến lợi phẩm thú rừng hoặc vật phẩm để bán. Hãy vào Vườn Địa Đàng săn thú!';
      this.listEl.appendChild(empty);
    }
  }
}
