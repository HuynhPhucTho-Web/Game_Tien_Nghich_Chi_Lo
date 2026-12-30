import { eventBus } from '../core/EventBus.js';
import {
  DailyRewardSystem,
  CHECKIN_REWARDS,
  DAILY_QUEST_DEFS,
} from '../systems/DailyRewardSystem.js';
import { AchievementSystem, ACHIEVEMENT_DEFS } from '../systems/AchievementSystem.js';

type WelfareTab = 'checkin' | 'daily' | 'achievement';

export class WelfareModalComponent {
  private modal: HTMLElement;
  private bodyEl: HTMLElement;
  private currentTab: WelfareTab = 'checkin';
  private badgeEl: HTMLElement | null = null;

  constructor(
    private dailySystem: DailyRewardSystem,
    private achievementSystem: AchievementSystem
  ) {
    this.modal = document.createElement('div');
    this.modal.id = 'welfare-modal';
    this.modal.className =
      'hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 select-none';
    this.modal.innerHTML = `
      <div class="mmorpg-dark-box w-full max-w-xl max-h-[86vh] flex flex-col p-4 sm:p-5 text-slate-100">
        <div class="flex items-center justify-between border-b border-amber-400/30 pb-2.5 mb-3">
          <div class="flex items-center gap-2">
            <span class="text-xl">🎁</span>
            <h2 class="font-xianxia text-lg sm:text-xl font-bold text-amber-200">Phúc Lợi & Thành Tựu</h2>
          </div>
          <button id="btn-close-welfare-modal" type="button" class="text-slate-400 hover:text-white text-sm px-2 py-0.5 rounded cursor-pointer">✕</button>
        </div>

        <div class="grid grid-cols-3 gap-1.5 mb-3 text-xs">
          <button data-wtab="checkin" type="button" class="welfare-tab-btn py-1.5 rounded-lg bg-amber-600/45 border border-amber-300 font-bold text-amber-100 cursor-pointer">📅 Điểm Danh</button>
          <button data-wtab="daily" type="button" class="welfare-tab-btn py-1.5 rounded-lg bg-slate-800/80 border border-slate-600 text-slate-300 font-semibold cursor-pointer">⚡ NV Ngày</button>
          <button data-wtab="achievement" type="button" class="welfare-tab-btn py-1.5 rounded-lg bg-slate-800/80 border border-slate-600 text-slate-300 font-semibold cursor-pointer">🏆 Thành Tựu</button>
        </div>

        <div id="welfare-modal-body" class="flex-1 overflow-y-auto pr-1 space-y-2"></div>
      </div>
    `;

    const hudRoot = document.getElementById('in-game-hud-root') || document.body;
    hudRoot.appendChild(this.modal);

    this.bodyEl = this.modal.querySelector('#welfare-modal-body')!;
    const welfareBtn = document.getElementById('btn-welfare');
    this.badgeEl = welfareBtn?.querySelector('span.rounded-full') as HTMLElement | null;

    this.bindEvents();
    this.syncBadge();
  }

  private bindEvents(): void {
    this.modal.querySelector('#btn-close-welfare-modal')?.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    this.modal.querySelectorAll('.welfare-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = (btn as HTMLElement).dataset.wtab as WelfareTab;
        if (!tab) return;
        this.currentTab = tab;
        this.syncTabButtons();
        this.render();
      });
    });

    eventBus.on('ui:open_welfare_modal', (tab?: WelfareTab) => {
      if (tab) this.currentTab = tab;
      this.open();
    });

    eventBus.on('welfare:updated', () => {
      this.syncBadge();
      if (!this.modal.classList.contains('hidden')) {
        this.render();
      }
    });
  }

  public open(): void {
    this.syncTabButtons();
    this.render();
    this.modal.classList.remove('hidden');
  }

  public close(): void {
    this.modal.classList.add('hidden');
  }

  public syncBadge(): void {
    if (!this.badgeEl) return;
    const total = this.dailySystem.getUnclaimedCount() + this.achievementSystem.getUnclaimedCount();
    this.badgeEl.textContent = total > 9 ? '9+' : String(total);
    this.badgeEl.classList.toggle('hidden', total <= 0);
  }

  private syncTabButtons(): void {
    this.modal.querySelectorAll('.welfare-tab-btn').forEach((b) => {
      const active = (b as HTMLElement).dataset.wtab === this.currentTab;
      b.className = active
        ? 'welfare-tab-btn py-1.5 rounded-lg bg-amber-600/45 border border-amber-300 font-bold text-amber-100 cursor-pointer'
        : 'welfare-tab-btn py-1.5 rounded-lg bg-slate-800/80 border border-slate-600 text-slate-300 font-semibold cursor-pointer hover:border-amber-300/60';
    });
  }

  private render(): void {
    if (this.currentTab === 'checkin') {
      this.renderCheckin();
    } else if (this.currentTab === 'daily') {
      this.renderDailyQuests();
    } else {
      this.renderAchievements();
    }
  }

  private renderCheckin(): void {
    const canClaim = this.dailySystem.canCheckInToday();
    const claimedDays = this.dailySystem.state.checkinDay;
    const nextDay = this.dailySystem.getNextCheckinDay();

    const cards = CHECKIN_REWARDS.map((r) => {
      const isDone = r.day <= claimedDays && !(claimedDays === 7 && canClaim);
      const isToday = canClaim && r.day === nextDay;
      const cls = isDone
        ? 'border-emerald-400/50 bg-emerald-950/35 opacity-80'
        : isToday
          ? 'border-amber-300 bg-amber-950/45 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
          : 'border-slate-700 bg-slate-900/65';
      return `
        <div class="rounded-xl border ${cls} p-2.5 text-center flex flex-col justify-between min-h-[78px]">
          <div class="text-[10px] font-bold ${isToday ? 'text-amber-300' : 'text-slate-400'}">Ngày ${r.day}</div>
          <div class="text-xs font-semibold text-amber-100 my-1 leading-tight">${r.label}</div>
          <div class="text-[10px] font-bold ${isDone ? 'text-emerald-300' : isToday ? 'text-amber-300' : 'text-slate-500'}">
            ${isDone ? '✓ Đã nhận' : isToday ? 'Hôm nay' : 'Chưa mở'}
          </div>
        </div>
      `;
    }).join('');

    this.bodyEl.innerHTML = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">${cards}</div>
      <div class="pt-2">
        <button id="btn-claim-checkin" type="button" ${canClaim ? '' : 'disabled'}
          class="w-full py-2 rounded-xl font-bold text-xs sm:text-sm transition ${
            canClaim
              ? 'bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 text-slate-950 cursor-pointer shadow-lg'
              : 'bg-slate-800 text-slate-400 cursor-not-allowed'
          }">
          ${canClaim ? `🎁 Điểm Danh Ngày ${nextDay}` : '✓ Đã Điểm Danh Hôm Nay'}
        </button>
      </div>
    `;

    this.bodyEl.querySelector('#btn-claim-checkin')?.addEventListener('click', () => {
      const res = this.dailySystem.claimCheckin();
      eventBus.emit('ui:banner', res.message);
      this.render();
      this.syncBadge();
    });
  }

  private renderDailyQuests(): void {
    const items = DAILY_QUEST_DEFS.map((q) => {
      const prog = Math.floor(this.dailySystem.state.questProgress[q.id] || 0);
      const claimed = Boolean(this.dailySystem.state.questClaimed[q.id]);
      const done = prog >= q.goal;
      const pct = Math.min(100, Math.round((prog / q.goal) * 100));
      return `
        <div class="rounded-xl border ${done ? 'border-amber-300/60 bg-amber-950/25' : 'border-slate-700 bg-slate-900/65'} p-3 flex items-center justify-between gap-3">
          <div class="flex-1 min-w-0">
            <div class="text-xs font-bold text-amber-200">${q.title}</div>
            <div class="text-[10.5px] text-slate-300 mt-0.5">${q.desc}</div>
            <div class="mt-1.5 flex items-center gap-2">
              <div class="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div class="h-full bg-gradient-to-r from-cyan-400 to-emerald-400" style="width:${pct}%"></div>
              </div>
              <span class="text-[10px] font-mono text-emerald-300 shrink-0">${prog}/${q.goal}</span>
            </div>
            <div class="text-[10px] text-amber-300/90 mt-1">Thưởng: +${q.rewardStones} LT, +${q.rewardExp} Tu Vi${q.rewardItem ? `, +${q.rewardItem.count} ${q.rewardItem.name}` : ''}</div>
          </div>
          <button data-claim-dq="${q.id}" type="button" ${!done || claimed ? 'disabled' : ''}
            class="px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 ${
              claimed
                ? 'bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 cursor-not-allowed'
                : done
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }">
            ${claimed ? 'Đã nhận' : done ? 'Nhận' : 'Chưa xong'}
          </button>
        </div>
      `;
    }).join('');

    this.bodyEl.innerHTML = items;
    this.bodyEl.querySelectorAll('[data-claim-dq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.claimDq as typeof DAILY_QUEST_DEFS[number]['id'];
        const res = this.dailySystem.claimDailyQuest(id);
        eventBus.emit('ui:banner', res.message);
        this.render();
        this.syncBadge();
      });
    });
  }

  private renderAchievements(): void {
    const equipped = this.achievementSystem.state.equippedTitle;
    const titlesHtml = this.achievementSystem.state.unlockedTitles.length > 0
      ? `
        <div class="rounded-xl border border-cyan-500/30 bg-slate-900/75 p-2.5 mb-2">
          <div class="text-[10.5px] font-bold text-cyan-200 mb-1.5">Danh hiệu đang đeo: <span class="text-amber-300">${equipped || 'Chưa chọn'}</span></div>
          <div class="flex flex-wrap gap-1.5">
            ${this.achievementSystem.state.unlockedTitles.map((t) => `
              <button data-equip-title="${t}" type="button" class="px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer border ${
                equipped === t
                  ? 'bg-amber-500/35 border-amber-300 text-amber-100'
                  : 'bg-slate-800 border-slate-600 text-slate-300 hover:border-cyan-300'
              }">${t}</button>
            `).join('')}
          </div>
        </div>
      `
      : '';

    const listHtml = ACHIEVEMENT_DEFS.map((a) => {
      const prog = Math.floor(this.achievementSystem.state.progress[a.id] || 0);
      const done = prog >= a.goal;
      const claimed = Boolean(this.achievementSystem.state.claimed[a.id]);
      return `
        <div class="rounded-xl border ${done ? 'border-amber-300/60 bg-amber-950/25' : 'border-slate-700 bg-slate-900/65'} p-2.5 flex items-center justify-between gap-3">
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="text-xs font-bold text-amber-200">${a.title}</span>
              <span class="text-[9.5px] px-1.5 py-0.5 rounded bg-cyan-950/70 border border-cyan-400/35 text-cyan-200">${a.badgeTitle}</span>
            </div>
            <div class="text-[10.5px] text-slate-300 mt-0.5">${a.desc}</div>
            <div class="text-[10px] font-mono text-emerald-300 mt-0.5">Tiến độ: ${prog}/${a.goal} • +${a.rewardStones} LT, +${a.rewardExp} Tu Vi</div>
          </div>
          <button data-claim-ach="${a.id}" type="button" ${!done || claimed ? 'disabled' : ''}
            class="px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 ${
              claimed
                ? 'bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 cursor-not-allowed'
                : done
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }">
            ${claimed ? 'Đã nhận' : done ? 'Nhận' : 'Chưa đạt'}
          </button>
        </div>
      `;
    }).join('');

    this.bodyEl.innerHTML = titlesHtml + listHtml;

    this.bodyEl.querySelectorAll('[data-equip-title]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const title = (btn as HTMLElement).dataset.equipTitle || '';
        this.achievementSystem.equipTitle(title);
        eventBus.emit('ui:banner', `✦ Đã đeo danh hiệu: [${title}]`);
        this.render();
      });
    });

    this.bodyEl.querySelectorAll('[data-claim-ach]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.claimAch || '';
        const res = this.achievementSystem.claim(id);
        eventBus.emit('ui:banner', res.message);
        this.render();
        this.syncBadge();
      });
    });
  }
}
