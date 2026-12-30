import { eventBus } from '../core/EventBus.js';
import { LootDropSystem, NearbyLootItemView } from '../systems/LootDropSystem.js';

/**
 * Hiển thị danh sách vật phẩm đang rơi gần nhân vật.
 * Người chơi nhấn vào vật phẩm nào sẽ nhặt đúng vật phẩm đó.
 * Tự động nằm trong #in-game-hud-root nên khi ẩn UI (nút con mắt) cũng tự ẩn theo.
 */
export class LootListComponent {
  private root: HTMLElement;
  private countEl: HTMLElement;
  private listEl: HTMLElement;
  private pickAllBtn: HTMLButtonElement;

  constructor(
    private lootSystem: LootDropSystem,
    private getPlayerPos: () => { x: number; y: number; z: number } | any
  ) {
    this.root = document.createElement('div');
    this.root.id = 'nearby-loot-panel';
    this.root.className =
      'hidden fixed left-1/2 -translate-x-1/2 bottom-24 sm:bottom-28 z-30 w-[250px] sm:w-[285px] max-w-[88vw] rounded-xl bg-slate-950/88 border border-amber-400/65 shadow-[0_8px_24px_rgba(0,0,0,0.75)] backdrop-blur-md p-2 select-none pointer-events-auto';
    this.root.innerHTML = `
      <div class="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-amber-400/25">
        <span class="text-[11px] font-bold text-amber-200 flex items-center gap-1">
          <span>✨</span>
          <span>Vật phẩm rơi (<span id="nearby-loot-count">0</span>)</span>
        </span>
        <button id="btn-loot-pick-all" type="button"
          class="hidden px-2 py-0.5 rounded-md bg-amber-500/85 hover:bg-amber-400 text-slate-950 text-[10px] font-bold cursor-pointer transition">
          Nhặt hết
        </button>
      </div>
      <div id="nearby-loot-list" class="max-h-40 overflow-y-auto space-y-1 pr-0.5"></div>
    `;

    const hudRoot = document.getElementById('in-game-hud-root') || document.body;
    hudRoot.appendChild(this.root);

    this.countEl = this.root.querySelector('#nearby-loot-count')!;
    this.listEl = this.root.querySelector('#nearby-loot-list')!;
    this.pickAllBtn = this.root.querySelector('#btn-loot-pick-all')!;

    this.pickAllBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.lootSystem.pickupAllNearby(this.getPlayerPos());
    });

    eventBus.on('loot:nearby_changed', (items: NearbyLootItemView[]) => {
      this.render(items);
    });
  }

  private render(items: NearbyLootItemView[]): void {
    if (!items || items.length === 0) {
      this.root.classList.add('hidden');
      this.listEl.innerHTML = '';
      return;
    }

    this.root.classList.remove('hidden');
    this.countEl.textContent = String(items.length);
    this.pickAllBtn.classList.toggle('hidden', items.length < 2);

    this.listEl.innerHTML = items
      .map((it) => {
        const qualityColor =
          it.itemId === 'spirit_stones'
            ? 'text-cyan-200 border-cyan-400/40'
            : it.quality === 'legendary'
              ? 'text-orange-300 border-orange-400/50'
              : it.quality === 'epic'
                ? 'text-purple-200 border-purple-400/50'
                : it.quality === 'rare'
                  ? 'text-sky-200 border-sky-400/45'
                  : 'text-amber-100 border-amber-400/35';
        const timerColor = it.remainingSec <= 15 ? 'text-rose-400 font-bold' : 'text-slate-400';

        return `
          <button type="button" data-loot-id="${it.id}"
            class="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-amber-950/65 border ${qualityColor} transition cursor-pointer active:scale-[0.98]">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-sm shrink-0">${it.icon}</span>
              <span class="text-[11px] font-semibold truncate">${it.name}</span>
              <span class="text-[10px] font-mono text-amber-300 shrink-0">×${it.count}</span>
            </div>
            <span class="text-[10px] font-mono ${timerColor} shrink-0">${it.remainingSec}s</span>
          </button>
        `;
      })
      .join('');

    this.listEl.querySelectorAll('[data-loot-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = (btn as HTMLElement).dataset.lootId;
        if (id) this.lootSystem.pickup(id);
      });
    });
  }
}
