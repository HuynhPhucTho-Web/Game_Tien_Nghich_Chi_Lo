import { eventBus } from '../core/EventBus.js';
import {
  QuestBoardSystem,
  BOUNTY_QUESTS,
  MAX_ACTIVE_BOUNTIES,
  BountyTier,
} from '../systems/QuestBoardSystem.js';

const TIER_BADGE: Record<BountyTier, string> = {
  pham: 'bg-slate-700/90 text-slate-200 border-slate-500/60',
  linh: 'bg-emerald-950/90 text-emerald-200 border-emerald-400/60',
  huyen: 'bg-sky-950/90 text-sky-200 border-sky-400/60',
  dia: 'bg-amber-950/90 text-amber-200 border-amber-400/70',
  thien: 'bg-rose-950/90 text-rose-200 border-rose-400/75',
};

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}p ${String(r).padStart(2, '0')}s` : `${r}s`;
}

export class QuestBoardModalComponent {
  private modal: HTMLElement;
  private bodyEl: HTMLElement;
  private countEl: HTMLElement;
  private promptBtn: HTMLButtonElement;
  private trackerWrap: HTMLElement;

  constructor(private system: QuestBoardSystem) {
    const hudRoot = document.getElementById('in-game-hud-root') || document.body;

    // 1. Modal Bảng Nhiệm Vụ Trung Tâm
    this.modal = document.createElement('div');
    this.modal.id = 'quest-board-modal';
    this.modal.className =
      'hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 select-none';
    this.modal.innerHTML = `
      <div class="mmorpg-dark-box w-full max-w-xl max-h-[86vh] flex flex-col p-4 sm:p-5 text-slate-100">
        <div class="flex items-center justify-between border-b border-amber-400/30 pb-2.5 mb-2.5">
          <div class="flex items-center gap-2">
            <span class="text-xl">📜</span>
            <div>
              <h2 class="font-xianxia text-lg sm:text-xl font-bold text-amber-200 leading-tight">Bảng Treo Thưởng Trung Tâm</h2>
              <div class="text-[10px] text-slate-300">Đang nhận: <b id="qb-active-count" class="text-amber-300">0/${MAX_ACTIVE_BOUNTIES}</b> • Có giới hạn thời gian & tranh nhiệm vụ</div>
            </div>
          </div>
          <button id="btn-close-quest-board" type="button" class="text-slate-400 hover:text-white text-sm px-2 py-0.5 rounded cursor-pointer">✕</button>
        </div>
        <div id="qb-list-body" class="flex-1 overflow-y-auto pr-1 space-y-2"></div>
      </div>
    `;
    hudRoot.appendChild(this.modal);

    this.bodyEl = this.modal.querySelector('#qb-list-body')!;
    this.countEl = this.modal.querySelector('#qb-active-count')!;

    // 2. Prompt nổi khi đứng gần Bảng Nhiệm Vụ
    this.promptBtn = document.createElement('button');
    this.promptBtn.id = 'questboard-interact-prompt';
    this.promptBtn.type = 'button';
    this.promptBtn.className =
      'hidden fixed bottom-24 sm:bottom-32 left-1/2 -translate-x-1/2 z-40 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-slate-900/92 border border-amber-400/80 text-amber-200 font-semibold text-xs sm:text-sm shadow-lg shadow-amber-500/20 hover:bg-amber-950/90 transition cursor-pointer flex items-center gap-2 whitespace-nowrap';
    this.promptBtn.textContent = '📜 [E] Bảng Nhiệm Vụ';
    hudRoot.appendChild(this.promptBtn);

    // 3. Khung theo dõi nhiệm vụ treo thưởng đang nhận ngay dưới Bảng Nhiệm Vụ bên trái HUD
    this.trackerWrap = document.createElement('div');
    this.trackerWrap.id = 'active-bounty-tracker';
    this.trackerWrap.className =
      'hidden mt-1.5 space-y-1 pointer-events-auto';
    const questPanel = document.getElementById('quest-tracker-panel');
    if (questPanel && questPanel.parentElement) {
      questPanel.parentElement.appendChild(this.trackerWrap);
    } else {
      hudRoot.appendChild(this.trackerWrap);
    }

    this.bindEvents();
    this.renderTracker();
  }

  private bindEvents(): void {
    this.modal.querySelector('#btn-close-quest-board')?.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });
    this.promptBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.open();
    });

    eventBus.on('ui:open_quest_board', () => this.open());
    eventBus.on('questboard:updated', () => {
      if (!this.modal.classList.contains('hidden')) this.render();
      this.renderTracker();
      this.syncPrompt();
    });
    eventBus.on('questboard:tick', () => {
      if (!this.modal.classList.contains('hidden')) this.render();
      this.renderTracker();
    });
    eventBus.on('questboard:near_changed', (near: boolean) => {
      this.system.isNearBoard = near;
      this.syncPrompt();
    });
  }

  private syncPrompt(): void {
    const ready = this.system.getReadyToClaimCount();
    this.promptBtn.textContent = ready > 0
      ? `📜 [E] Bảng Nhiệm Vụ (${ready} trả thưởng)`
      : '📜 [E] Bảng Nhiệm Vụ';
    this.promptBtn.classList.toggle('hidden', !this.system.isNearBoard);
  }

  public open(): void {
    this.render();
    this.modal.classList.remove('hidden');
  }

  public close(): void {
    this.modal.classList.add('hidden');
  }

  private renderTracker(): void {
    const actives = this.system.getActiveBounties();
    if (actives.length === 0) {
      this.trackerWrap.classList.add('hidden');
      this.trackerWrap.innerHTML = '';
      return;
    }

    this.trackerWrap.classList.remove('hidden');
    this.trackerWrap.innerHTML = actives
      .map((b) => {
        const timerCls = b.remainingSec <= 60 ? 'text-rose-300 font-bold' : 'text-cyan-200';
        const statusText = b.done
          ? `<span class="text-emerald-300 font-bold">✓ Trả thưởng</span>`
          : `<span class="${timerCls}">⏳ ${fmtTime(b.remainingSec)}</span>`;
        return `
          <div class="rounded-lg bg-slate-950/70 backdrop-blur-sm border ${b.done ? 'border-emerald-400/60' : 'border-amber-400/35'} px-2 py-1.5 text-[10px]">
            <div class="flex items-center justify-between gap-1">
              <span class="font-bold text-amber-200 truncate">📜 ${b.title}</span>
              <span class="shrink-0 font-mono text-[9.5px]">${statusText}</span>
            </div>
            <div class="flex items-center justify-between gap-1 mt-0.5 text-[9.5px]">
              <span class="text-emerald-300 font-mono">${b.prog}/${b.goal}</span>
              <span class="px-1 py-0.2 rounded border text-[8.5px] ${TIER_BADGE[b.tier]}">${b.tierLabel}</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  private render(): void {
    const st = this.system.state;
    const now = Date.now();
    const activeCount = st.accepted.filter((id) => !st.claimed[id]).length;
    this.countEl.textContent = `${activeCount}/${MAX_ACTIVE_BOUNTIES}`;

    this.bodyEl.innerHTML = BOUNTY_QUESTS.map((q) => {
      const accepted = st.accepted.includes(q.id);
      const claimed = Boolean(st.claimed[q.id]);
      const prog = Math.floor(st.progress[q.id] || 0);
      const done = prog >= q.goal;
      const pct = Math.min(100, Math.round((prog / q.goal) * 100));
      const taker = this.system.takenByOthers[q.id];
      const takenActive = Boolean(taker && now < taker.until && !accepted && !claimed);
      const remSec = accepted && st.expiresAt[q.id] ? Math.max(0, Math.ceil((st.expiresAt[q.id] - now) / 1000)) : 0;

      let actionHtml = '';
      if (claimed) {
        actionHtml = `<span class="px-2.5 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold shrink-0">✓ Xong</span>`;
      } else if (accepted && done) {
        actionHtml = `<button data-qb-claim="${q.id}" type="button" class="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 hover:brightness-110 text-slate-950 text-[11px] font-bold cursor-pointer shrink-0">Nhận thưởng</button>`;
      } else if (accepted) {
        actionHtml = `
          <div class="flex flex-col items-end gap-1 shrink-0">
            <span class="px-2 py-0.5 rounded bg-sky-950/80 border border-sky-400/40 text-sky-200 text-[10px] font-mono">⏳ ${fmtTime(remSec)}</span>
            <button data-qb-abandon="${q.id}" type="button" class="text-[9.5px] text-rose-300 hover:underline cursor-pointer">Hủy</button>
          </div>
        `;
      } else if (takenActive && taker) {
        const lockSec = Math.max(1, Math.ceil((taker.until - now) / 1000));
        actionHtml = `
          <div class="text-right shrink-0">
            <span class="inline-block px-2 py-1 rounded-lg bg-rose-950/70 border border-rose-400/50 text-rose-200 text-[10px] font-bold">🔒 ${taker.name}</span>
            <div class="text-[9px] text-slate-400 mt-0.5">Mở sau ${fmtTime(lockSec)}</div>
          </div>
        `;
      } else {
        actionHtml = `<button data-qb-accept="${q.id}" type="button" class="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer shrink-0">Nhận</button>`;
      }

      return `
        <div class="rounded-xl border ${done && accepted && !claimed ? 'border-emerald-400/70 bg-emerald-950/25' : takenActive ? 'border-rose-500/35 bg-slate-950/60 opacity-85' : 'border-slate-700 bg-slate-900/70'} p-3 flex items-center justify-between gap-3">
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[9.5px] px-1.5 py-0.5 rounded border font-bold ${TIER_BADGE[q.tier]}">${q.tierLabel}</span>
              <span class="text-xs font-bold text-amber-200">${q.title}</span>
              <span class="text-[9.5px] text-slate-400">(${Math.round(q.durationSec / 60)}p)</span>
            </div>
            <div class="text-[10.5px] text-slate-300 mt-0.5">${q.desc}</div>
            ${takenActive && taker ? `<div class="text-[10px] text-rose-300 mt-0.5">Đã có người nhận làm: <b>${taker.name}</b></div>` : ''}
            ${accepted ? `
              <div class="mt-1.5 flex items-center gap-2">
                <div class="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div class="h-full bg-gradient-to-r from-cyan-400 to-emerald-400" style="width:${pct}%"></div>
                </div>
                <span class="text-[10px] font-mono text-emerald-300 shrink-0">${prog}/${q.goal}</span>
              </div>
            ` : ''}
            <div class="text-[10px] text-amber-300/90 mt-1">Thưởng: +${q.rewardStones} LT • +${q.rewardExp} Tu Vi${q.rewardItem ? ` • +${q.rewardItem.count} ${q.rewardItem.name}` : ''}</div>
          </div>
          ${actionHtml}
        </div>
      `;
    }).join('');

    this.bodyEl.querySelectorAll('[data-qb-accept]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.qbAccept || '';
        const res = this.system.accept(id);
        eventBus.emit('ui:banner', res.message);
        this.render();
      });
    });

    this.bodyEl.querySelectorAll('[data-qb-abandon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.qbAbandon || '';
        this.system.abandon(id);
        this.render();
      });
    });

    this.bodyEl.querySelectorAll('[data-qb-claim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.qbClaim || '';
        const res = this.system.claim(id);
        eventBus.emit('ui:banner', res.message);
        this.render();
      });
    });
  }
}
