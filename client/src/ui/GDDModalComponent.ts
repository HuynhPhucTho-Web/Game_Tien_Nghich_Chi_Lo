import { CultivationSystem } from '../systems/CultivationSystem.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { eventBus } from '../core/EventBus.js';

export class GDDModalComponent {
  private modal: HTMLElement;

  constructor(private cultivation: CultivationSystem, private inventory: InventorySystem) {
    this.modal = document.getElementById('gdd-system-modal')!;
    this.bindEvents();
    // Lazy load: Không render sẵn khi khởi động để tối ưu tốc độ tải trang
  }

  private bindEvents(): void {
    document.getElementById('btn-close-gdd')?.addEventListener('click', () => {
      this.modal.classList.add('hidden');
    });

    eventBus.on('ui:toggle_gdd_modal', () => {
      this.modal.classList.toggle('hidden');
      if (!this.modal.classList.contains('hidden')) {
        this.render();
      }
    });

    eventBus.on('cultivation:stats_changed', () => {
      if (!this.modal.classList.contains('hidden')) {
        this.render();
      }
    });

    document.getElementById('btn-trigger-breakthrough')?.addEventListener('click', () => {
      eventBus.emit('player:breakthrough');
    });

    document.getElementById('btn-meditate-pill')?.addEventListener('click', () => {
      if (this.inventory.spiritStones < 50) {
        eventBus.emit('ui:banner', 'Cần 50 Linh Thạch để luyện hóa Ngưng Khí Đan!');
        return;
      }
      this.inventory.spiritStones -= 50;
      this.cultivation.gainExp(450, 12);
      eventBus.emit('ui:banner', 'Đã phục dụng Ngưng Khí Đan: +450 Tu Vi & +12 Ngộ Đạo!');
      this.render();
    });

    document.getElementById('btn-train-ancient-god')?.addEventListener('click', () => {
      if (this.inventory.spiritStones < 100) {
        eventBus.emit('ui:banner', 'Cần 100 Linh Thạch để tôi luyện Cổ Thần Chi Thể!');
        return;
      }
      this.inventory.spiritStones -= 100;
      const res = this.cultivation.trainAncientGod();
      eventBus.emit('ui:banner', res.message);
      this.render();
    });
  }

  public render(): void {
    const curRealm = this.cultivation.getCurrentRealm();

    document.getElementById('gdd-step-label')!.textContent = curRealm.step;
    document.getElementById('gdd-realm-full')!.textContent = `${curRealm.name} — ${curRealm.stage}`;
    document.getElementById('gdd-break-status')!.textContent = this.cultivation.breakthroughReady ? 'BREAKTHROUGH_READY (Sẵn sàng Độ Kiếp)' : 'Đang Tu Luyện';
    document.getElementById('gdd-exp-text')!.textContent = `${Math.floor(this.cultivation.tuViExp)} / ${curRealm.expReq}`;
    document.getElementById('gdd-comp-text')!.textContent = `${this.cultivation.comprehension} (Yêu cầu đột phá: ${curRealm.compReq})`;

    document.getElementById('gdd-mult')!.textContent = curRealm.mult.toFixed(1);
    document.getElementById('gdd-stat-hp')!.textContent = `${Math.round(this.cultivation.hp)} / ${this.cultivation.maxHp}`;
    document.getElementById('gdd-stat-shield')!.textContent = `${Math.round(this.cultivation.shield)} / ${this.cultivation.maxShield}`;
    document.getElementById('gdd-stat-atk')!.textContent = `${this.cultivation.atk} / ${this.cultivation.matk}`;
    document.getElementById('gdd-stat-def')!.textContent = `${this.cultivation.def} / ${this.cultivation.res}`;
    document.getElementById('gdd-stat-vit')!.textContent = `${this.cultivation.vit + this.cultivation.ancientGodStars * 12} / ${this.cultivation.agi}`;
    document.getElementById('gdd-stat-sense')!.textContent = `${this.cultivation.divineSenseRange}m`;
    document.getElementById('gdd-stat-life')!.textContent = `${this.cultivation.lifespanRemaining} / ${this.cultivation.lifespanMax} năm`;
    document.getElementById('gdd-stat-karma')!.textContent = `Nghịch Thiên +${this.cultivation.karmaScore}`;

    const starsStr = '★'.repeat(this.cultivation.ancientGodStars) + '☆'.repeat(Math.max(0, 5 - this.cultivation.ancientGodStars));
    document.getElementById('gdd-god-stars')!.textContent = starsStr;
    document.getElementById('gdd-god-rank')!.textContent = `Đồ Ti ${this.cultivation.ancientGodStars} Tinh`;
    document.getElementById('gdd-god-bonus')!.textContent = `+${this.cultivation.ancientGodStars * 12} VIT • +${this.cultivation.ancientGodStars * 25} DEF`;

    const techWrap = document.getElementById('gdd-techniques-list');
    if (techWrap && techWrap.children.length === 0) {
      this.cultivation.techniques.forEach(t => {
        const item = document.createElement('div');
        item.className = 'p-2 rounded-lg bg-black/40 border border-slate-700/80 flex items-center justify-between';
        item.innerHTML = `
          <div>
            <div class="font-bold text-amber-100 text-[11px]">${t.name} <span class="text-cyan-300 font-mono">Lv.${t.level}</span></div>
            <div class="text-[10px] text-slate-400">${t.desc}</div>
          </div>
          <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">${t.mastery}</span>
        `;
        techWrap.appendChild(item);
      });
    }
  }
}
