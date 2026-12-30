import { NPCDef } from '../data/npcData.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { CultivationSystem } from '../systems/CultivationSystem.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { eventBus } from '../core/EventBus.js';

export class NPCDialogComponent {
  private modal: HTMLElement;
  private avatarEl: HTMLElement;
  private roleEl: HTMLElement;
  private nameEl: HTMLElement;
  private textEl: HTMLElement;
  private cursorEl: HTMLElement | null;
  private skipHintEl: HTMLElement | null;
  private contentAreaEl: HTMLElement | null;
  private choicesWrapEl: HTMLElement;

  private typeTimer: any = null;
  private fullText: string = '';
  private isTyping: boolean = false;
  private currentFinishCallback: (() => void) | null = null;
  private currentNpcId: string | null = null;

  constructor(
    private questSystem: QuestSystem,
    private cultivation: CultivationSystem,
    private inventory?: InventorySystem
  ) {
    this.modal = document.getElementById('npc-dialog-modal')!;
    this.avatarEl = document.getElementById('npc-dialog-avatar')!;
    this.roleEl = document.getElementById('npc-dialog-role')!;
    this.nameEl = document.getElementById('npc-dialog-name')!;
    this.textEl = document.getElementById('npc-dialog-text')!;
    this.cursorEl = document.getElementById('npc-dialog-cursor');
    this.skipHintEl = document.getElementById('npc-dialog-skip-hint');
    this.contentAreaEl = document.getElementById('npc-dialog-content-area');
    this.choicesWrapEl = document.getElementById('npc-dialog-choices')!;

    this.bindEvents();
  }

  private bindEvents(): void {
    document.getElementById('btn-close-npc-dialog')?.addEventListener('click', () => {
      this.close();
    });

    // Nhấp vào vùng nội dung để hoàn thành nhanh chữ chạy
    this.contentAreaEl?.addEventListener('click', () => {
      if (this.isTyping) {
        this.skipTypewriter();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (this.modal.classList.contains('hidden')) return;
      if (e.code === 'Space' || e.code === 'KeyE') {
        if (this.isTyping) {
          e.preventDefault();
          this.skipTypewriter();
        }
      } else if (e.code === 'Escape') {
        this.close();
      }
    });

    eventBus.on('ui:open_npc_dialog', (npc: NPCDef) => {
      this.open(npc);
    });
  }

  public close(): void {
    this.stopTypewriter();
    this.modal.classList.add('hidden');
    if (this.currentNpcId) {
      const closedId = this.currentNpcId;
      this.currentNpcId = null;
      eventBus.emit('npc:dialog_state', { npcId: closedId, open: false });
    }
  }

  private stopTypewriter(): void {
    if (this.typeTimer) {
      clearInterval(this.typeTimer);
      this.typeTimer = null;
    }
    this.isTyping = false;
  }

  private skipTypewriter(): void {
    this.stopTypewriter();
    this.textEl.textContent = this.fullText;
    if (this.cursorEl) this.cursorEl.style.display = 'none';
    if (this.skipHintEl) this.skipHintEl.style.display = 'none';
    this.choicesWrapEl.classList.remove('opacity-40', 'pointer-events-none');
    if (this.currentFinishCallback) {
      const cb = this.currentFinishCallback;
      this.currentFinishCallback = null;
      cb();
    }
  }

  private startTypewriter(text: string, onFinish?: () => void): void {
    this.stopTypewriter();
    const normalized = text.normalize('NFC');
    const chars = Array.from(normalized);
    this.fullText = normalized;
    this.isTyping = true;
    this.currentFinishCallback = onFinish || null;
    this.textEl.textContent = '';

    if (this.cursorEl) this.cursorEl.style.display = 'inline-block';
    if (this.skipHintEl) this.skipHintEl.style.display = 'block';
    this.choicesWrapEl.classList.add('opacity-40', 'pointer-events-none');

    let charIdx = 0;
    const len = chars.length;

    this.typeTimer = setInterval(() => {
      if (charIdx < len) {
        charIdx++;
        this.textEl.textContent = chars.slice(0, charIdx).join('');
      } else {
        this.stopTypewriter();
        if (this.cursorEl) this.cursorEl.style.display = 'none';
        if (this.skipHintEl) this.skipHintEl.style.display = 'none';
        this.choicesWrapEl.classList.remove('opacity-40', 'pointer-events-none');
        if (this.currentFinishCallback) {
          const cb = this.currentFinishCallback;
          this.currentFinishCallback = null;
          cb();
        }
      }
    }, 20); // 20ms mỗi ký tự: vừa mắt, thanh thoát
  }

  public open(npc: NPCDef): void {
    if (this.currentNpcId && this.currentNpcId !== npc.id) {
      eventBus.emit('npc:dialog_state', { npcId: this.currentNpcId, open: false });
    }
    this.currentNpcId = npc.id;
    eventBus.emit('npc:dialog_state', { npcId: npc.id, open: true });

    this.avatarEl.textContent = npc.avatar;
    this.roleEl.textContent = npc.role;
    this.nameEl.textContent = npc.name;
    this.choicesWrapEl.innerHTML = '';

    const curQuest = this.questSystem.getCurrentQuest();
    const isTargetQuest = curQuest && curQuest.type === 'talk' && curQuest.targetNpcId === npc.id;

    // Chuẩn bị các nút lựa chọn
    if (isTargetQuest) {
      const qBtn = document.createElement('button');
      qBtn.className = 'w-full text-left px-3 py-2 rounded-xl bg-gradient-to-r from-amber-600/50 via-yellow-600/30 to-amber-700/40 hover:from-amber-500/70 border border-amber-300 text-amber-100 text-xs font-bold flex flex-col gap-0.5 cursor-pointer transition shadow-md shadow-amber-950/40';
      
      const rewardParts: string[] = [];
      if (curQuest.rewardExp > 0) rewardParts.push(`+${curQuest.rewardExp} Tu Vi`);
      if (curQuest.rewardComp > 0) rewardParts.push(`+${curQuest.rewardComp} Ngộ Đạo`);
      if (curQuest.rewardStones > 0) rewardParts.push(`+${curQuest.rewardStones} Linh Thạch`);
      const rewardDetail = rewardParts.length > 0 ? rewardParts.join(' • ') : 'Tiến trình Khảo Nghiệm';

      qBtn.innerHTML = `
        <div class="flex items-center justify-between w-full">
          <span class="text-amber-200 text-xs sm:text-sm font-semibold truncate">✦ [Cốt Truyện] Hoàn thành: ${curQuest.title}</span>
          <span class="text-amber-400 font-mono text-[10px] sm:text-xs font-bold ml-1">${rewardDetail}</span>
        </div>
        ${curQuest.rewardText ? `<div class="text-[10px] text-amber-300/80 font-normal italic">🎁 ${curQuest.rewardText}</div>` : ''}
      `;

      qBtn.addEventListener('click', () => {
        if (npc.id === 'tran_mac' && curQuest.id === 4) {
          const tokenCount = this.inventory?.getItemCount('tin_vat_dia_dang') ?? 0;
          if (tokenCount < 3) {
            eventBus.emit('ui:banner', `⚠️ Ngươi mới có ${tokenCount}/3 Tín Vật Vườn Địa Đàng! Hãy vào Vườn Địa Đàng mở rương lấy đủ vật phẩm mang về nộp.`);
            return;
          }
          this.inventory?.consumeItem('tin_vat_dia_dang', 3);
        }
        if (npc.id === 'huyen_dao_tu' && curQuest.id === 8) {
          if (!this.inventory?.hasSword()) {
            eventBus.emit('ui:banner', '⚠️ Ngươi chưa có Linh Kiếm! Hãy về Cửa Hàng Trung Tâm mua Thanh Phong Kiếm trước.');
            return;
          }
          this.inventory.setLearnedFlight(true);
        }
        this.questSystem.checkNpcTalkQuest(npc.id);
        if (curQuest.rewardExp > 0 || curQuest.rewardComp > 0) {
          this.cultivation.gainExp(curQuest.rewardExp, curQuest.rewardComp);
        }
        if (this.inventory && curQuest.rewardStones) {
          this.inventory.spiritStones += curQuest.rewardStones;
          eventBus.emit('inventory:updated');
        }
        
        eventBus.emit('ui:banner', `✨ Hoàn thành [${curQuest.title}]! ${curQuest.rewardText || ''}`);
        eventBus.emit('chat:system_notice', `[Thiên Đạo] Hoàn thành [${curQuest.title}]: ${rewardDetail}.`);
        this.close();
      });
      this.choicesWrapEl.appendChild(qBtn);
    }

    if (npc.id === 'shop_keeper') {
      const shopBtn = document.createElement('button');
      shopBtn.className = 'w-full text-left px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-700/60 to-amber-700/50 hover:brightness-110 border border-amber-300 text-amber-100 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition';
      shopBtn.innerHTML = `<span class="truncate">🏪 Mở Thương Điếm (Bán Thú Rừng / Mua Kiếm)</span><span class="text-amber-300 font-mono text-[10px] shrink-0">💎 ${this.inventory?.spiritStones ?? 0}</span>`;
      shopBtn.addEventListener('click', () => {
        const defaultTab = curQuest?.type === 'sell_loot' ? 'sell' : 'buy';
        this.close();
        eventBus.emit('ui:open_shop_modal', defaultTab);
      });
      this.choicesWrapEl.appendChild(shopBtn);
    }

    // Lựa chọn 1: Thỉnh giáo Ngộ Đạo (chống spam: tối đa 1 lần/ngày mỗi NPC, KHÔNG cộng Tu Vi miễn phí)
    if (this.questSystem.questIndex >= 5) {
      const today = this.getTodayKey();
      const consultKey = `npc_consult_date_${npc.id}`;
      const alreadyConsultedToday = localStorage.getItem(consultKey) === today;

      const c1 = document.createElement('button');
      c1.disabled = alreadyConsultedToday;
      c1.className = alreadyConsultedToday
        ? 'w-full text-left px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-slate-400 text-xs font-semibold flex items-center justify-between gap-2 cursor-not-allowed'
        : 'w-full text-left px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-purple-400/50 text-purple-200 text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition';
      c1.innerHTML = alreadyConsultedToday
        ? `<span class="truncate">🧘 [Ngộ Đạo] Đã thỉnh giáo ${npc.name} hôm nay</span><span class="text-slate-500 font-mono text-[10px] shrink-0">1 lần/ngày</span>`
        : `<span class="truncate">🧘 [Ngộ Đạo] Thỉnh giáo ${npc.name}</span><span class="text-purple-300 font-mono text-[10px] shrink-0">+10 Ngộ Đạo (1 lần/ngày)</span>`;
      if (!alreadyConsultedToday) {
        c1.addEventListener('click', () => {
          localStorage.setItem(consultKey, today);
          this.cultivation.gainExp(0, 10);
          this.cultivation.karmaScore += 2;
          eventBus.emit('ui:banner', `✦ Lĩnh ngộ đạo lý từ ${npc.name}: +10 Ngộ Đạo (Quay lại vào ngày mai)!`);
          this.close();
        });
      }
      this.choicesWrapEl.appendChild(c1);
    }

    // Lựa chọn 2: Nhận linh khí gia trì Hộ Thân (chống spam: hồi chiêu 10 phút mỗi NPC)
    const blessKey = `npc_bless_until_${npc.id}`;
    const blessUntil = Number(localStorage.getItem(blessKey) || 0);
    const nowWall = Date.now();
    const blessOnCooldown = nowWall < blessUntil;
    const remSec = blessOnCooldown ? Math.max(1, Math.ceil((blessUntil - nowWall) / 1000)) : 0;
    const remLabel = remSec >= 60 ? `${Math.floor(remSec / 60)}p ${remSec % 60}s` : `${remSec}s`;

    const c2 = document.createElement('button');
    c2.disabled = blessOnCooldown;
    c2.className = blessOnCooldown
      ? 'w-full text-left px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-slate-400 text-xs font-semibold flex items-center justify-between gap-2 cursor-not-allowed'
      : 'w-full text-left px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-400/50 text-cyan-200 text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition';
    c2.innerHTML = blessOnCooldown
      ? `<span class="truncate">🛡️ [Cơ Duyên] Đang ngưng tụ linh khí...</span><span class="text-slate-500 font-mono text-[10px] shrink-0">Còn ${remLabel}</span>`
      : `<span class="truncate">🛡️ [Cơ Duyên] Nhận linh khí gia trì</span><span class="text-cyan-300 font-mono text-[10px] shrink-0">+300 Shield • Đầy HP/MP</span>`;
    if (!blessOnCooldown) {
      c2.addEventListener('click', () => {
        localStorage.setItem(blessKey, String(Date.now() + 600_000)); // 10 phút cooldown
        this.cultivation.shield = Math.min(this.cultivation.maxShield, this.cultivation.shield + 300);
        this.cultivation.hp = this.cultivation.maxHp;
        this.cultivation.mp = this.cultivation.maxMp;
        this.cultivation.recalculateStats(false);
        eventBus.emit('ui:banner', `${npc.name} truyền thụ Chân Nguyên: Hồi đầy HP/MP & +300 Hộ Thân (Hồi chiêu 10 phút)!`);
        this.close();
      });
    }
    this.choicesWrapEl.appendChild(c2);

    this.modal.classList.remove('hidden');

    // Chạy hiệu ứng đánh chữ Typewriter
    const dialogueContent = isTargetQuest && curQuest.dialogText ? curQuest.dialogText : `"${npc.greeting}"`;
    this.startTypewriter(dialogueContent);
  }

  private getTodayKey(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
