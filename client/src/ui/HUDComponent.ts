import { eventBus } from '../core/EventBus.js';
import { CultivationSystem } from '../systems/CultivationSystem.js';
import { firebaseAuth } from '../services/firebaseAuthService.js';
import { DEFAULT_AVATAR_PATH, resolveCharacterAvatar } from '../services/firebaseCharacterService.js';

export class HUDComponent {
  private playerNameEl: HTMLElement;
  private playerAvatarEl: HTMLImageElement | null;
  private levelEl: HTMLElement | null;
  private flightPillEl: HTMLElement;
  private hpFillEl: HTMLElement;
  private hpTextEl: HTMLElement;
  private mpFillEl: HTMLElement;
  private mpTextEl: HTMLElement;
  private tuViFillEl: HTMLElement;
  private tuViTextEl: HTMLElement;
  private realmBadgeEl: HTMLElement;
  private medBtPanelEl: HTMLElement | null;
  private medBtLabelEl: HTMLElement | null;
  private medBtFillEl: HTMLElement | null;
  private medBtTextEl: HTMLElement | null;
  private medBtGoBtn: HTMLElement | null;

  constructor(private cultivation: CultivationSystem) {
    this.playerNameEl = document.getElementById('hud-player-name')!;
    this.playerAvatarEl = document.getElementById('hud-player-avatar') as HTMLImageElement | null;
    this.levelEl = document.getElementById('hud-player-level');
    this.flightPillEl = document.getElementById('hud-flight-pill')!;
    this.hpFillEl = document.getElementById('hp-bar-fill')!;
    this.hpTextEl = document.getElementById('hp-bar-text')!;
    this.mpFillEl = document.getElementById('mp-bar-fill')!;
    this.mpTextEl = document.getElementById('mp-bar-text')!;
    this.tuViFillEl = document.getElementById('tuvi-bar-fill')!;
    this.tuViTextEl = document.getElementById('tuvi-bar-text')!;
    this.realmBadgeEl = document.getElementById('hud-realm-badge')!;
    this.medBtPanelEl = document.getElementById('meditation-breakthrough-panel');
    this.medBtLabelEl = document.getElementById('meditation-bt-label');
    this.medBtFillEl = document.getElementById('meditation-bt-bar-fill');
    this.medBtTextEl = document.getElementById('meditation-bt-bar-text');
    this.medBtGoBtn = document.getElementById('btn-meditation-breakthrough-go');

    // Khôi phục tên đạo hiệu & avatar đã lưu
    const savedName = localStorage.getItem('player_name');
    if (savedName) this.setPlayerName(savedName);
    const savedAvatar = localStorage.getItem('player_avatar');
    if (savedAvatar) this.setPlayerAvatar(savedAvatar);

    this.bindEvents();
    this.update();
  }

  private bindEvents(): void {
    eventBus.on('player:rename', (name: string) => {
      if (name) this.setPlayerName(name);
    });

    eventBus.on('player:avatar_changed', (avatarUrl: string) => {
      if (avatarUrl) this.setPlayerAvatar(avatarUrl);
    });

    eventBus.on('game:character_selected', (char: any) => {
      if (char && char.name) this.setPlayerName(char.name);
      this.setPlayerAvatar(resolveCharacterAvatar(char, firebaseAuth.currentUser));
      this.update();
    });

    eventBus.on('game:entered_world', (data: any) => {
      if (data?.character?.name) this.setPlayerName(data.character.name);
      this.setPlayerAvatar(resolveCharacterAvatar(data?.character, firebaseAuth.currentUser));
      this.update();
    });

    document.getElementById('btn-open-gdd')?.addEventListener('click', () => {
      eventBus.emit('ui:toggle_gdd_modal');
    });

    document.getElementById('btn-open-bag-hud')?.addEventListener('click', () => {
      eventBus.emit('ui:toggle_inventory');
    });

    document.getElementById('btn-scenic-stream')?.addEventListener('click', () => {
      eventBus.emit('player:toggle_scenic_stream');
    });

    this.medBtGoBtn?.addEventListener('click', () => {
      eventBus.emit('player:breakthrough');
    });

    document.getElementById('btn-rename-avatar')?.addEventListener('click', () => {
      eventBus.emit('ui:open_rename_modal');
    });
    this.playerNameEl?.addEventListener('click', () => {
      eventBus.emit('ui:open_rename_modal');
    });

    document.getElementById('btn-toggle-hud')?.addEventListener('click', () => {
      eventBus.emit('ui:toggle_hud_visibility');
    });

    document.getElementById('btn-welfare')?.addEventListener('click', () => {
      const banner = document.getElementById('center-banner');
      const bannerText = document.getElementById('center-banner-text');
      if (banner && bannerText) {
        bannerText.textContent = '🎁 Đã nhận Điểm Danh Phúc Lợi Ngày: +100 Linh Thạch!';
        banner.removeAttribute('hidden');
        banner.removeAttribute('style');
        banner.classList.remove('opacity-0', '-translate-y-2');
        banner.classList.add('opacity-100', 'translate-y-0');
        setTimeout(() => {
          banner.classList.remove('opacity-100', 'translate-y-0');
          banner.classList.add('opacity-0', '-translate-y-2');
          window.setTimeout(() => {
            banner.setAttribute('hidden', '');
            banner.setAttribute('style', 'display:none');
          }, 300);
        }, 2500);
      }
    });

    document.getElementById('btn-events')?.addEventListener('click', () => {
      eventBus.emit('ui:toggle_gdd_modal');
    });

    this.flightPillEl?.addEventListener('click', () => {
      eventBus.emit('player:toggle_flight');
    });

    const autoMoveBtn = document.getElementById('btn-auto-move');
    autoMoveBtn?.addEventListener('click', (e) => {
      eventBus.emit('player:toggle_automove');
      (e.currentTarget as HTMLButtonElement | null)?.blur();
    });

    eventBus.on('input:automove_changed', (payload: { active: boolean; isFlying: boolean }) => {
      if (!autoMoveBtn) return;
      const { active, isFlying } = payload;
      const label = active
        ? (isFlying ? 'Đang Tự Bay' : 'Đang Tự Chạy')
        : (isFlying ? 'Tự Bay' : 'Tự Chạy');
      autoMoveBtn.title = `${label} [Phím Z]`;
      autoMoveBtn.className = active
        ? 'xx-menu-pill xx-icon-pill xx-menu-pill-active animate-pulse'
        : 'xx-menu-pill xx-icon-pill text-amber-100';
    });
  }

  public updateFlightPill(isFlying: boolean, isSitting = false, canFly = true): void {
    if (!this.flightPillEl) return;
    if (isSitting) {
      this.flightPillEl.textContent = 'Tọa Thiền [X]';
      this.flightPillEl.className = 'text-[9px] px-2 py-0.5 rounded-full bg-emerald-950/35 backdrop-blur-sm border border-[#10b981]/65 text-emerald-100 font-bold shadow shrink-0 whitespace-nowrap';
      this.flightPillEl.title = 'Nhấn [X] hoặc di chuyển để đứng dậy';
    } else if (!canFly) {
      this.flightPillEl.textContent = 'Chưa học bay';
      this.flightPillEl.className = 'text-[9px] px-2 py-0.5 rounded-full bg-slate-900/25 backdrop-blur-sm border border-white/25 text-slate-200 font-semibold shadow cursor-pointer hover:border-amber-400/50 shrink-0 whitespace-nowrap';
      this.flightPillEl.title = 'Chưa nhận kiếm & học bay (Cần hoàn thành Khảo Hạch Nhập Môn hoặc đạt Tầng 3)';
    } else if (isFlying) {
      this.flightPillEl.textContent = 'Ngự Kiếm [F]';
      this.flightPillEl.className = 'text-[9px] px-2 py-0.5 rounded-full bg-sky-950/35 backdrop-blur-sm border border-[#38bdf8]/70 text-sky-100 font-bold shadow animate-pulse cursor-pointer shrink-0 whitespace-nowrap';
      this.flightPillEl.title = 'Nhấn [F] để thu kiếm bộ hành';
    } else {
      this.flightPillEl.textContent = 'Bộ hành [F]';
      this.flightPillEl.className = 'text-[9px] px-2 py-0.5 rounded-full bg-slate-900/25 backdrop-blur-sm border border-[#38bdf8]/55 text-sky-100 font-semibold shadow hover:brightness-125 cursor-pointer shrink-0 whitespace-nowrap';
      this.flightPillEl.title = 'Nhấn [F] để Ngự Kiếm Phi Hành';
    }
  }

  public setPlayerName(name: string): void {
    if (!name) return;
    if (this.playerNameEl) {
      this.playerNameEl.textContent = name;
      this.playerNameEl.title = `${name} (Nhấn để đổi Đạo Hiệu)`;
    }
    localStorage.setItem('player_name', name);
  }

  public setPlayerAvatar(avatarUrl?: string): void {
    const src = avatarUrl && avatarUrl.trim() ? avatarUrl : DEFAULT_AVATAR_PATH;
    if (this.playerAvatarEl) {
      this.playerAvatarEl.src = src;
    }
    localStorage.setItem('player_avatar', src);
  }

  public update(): void {
    const curRealm = this.cultivation.getCurrentRealm();
    const hpPct = `${Math.min(100, Math.round((this.cultivation.hp / Math.max(1, this.cultivation.maxHp)) * 100))}%`;
    const mpPct = `${Math.min(100, Math.round((this.cultivation.mp / Math.max(1, this.cultivation.maxMp)) * 100))}%`;
    const tuViPct = `${Math.min(100, Math.round((this.cultivation.tuViExp / Math.max(1, curRealm.expReq)) * 100))}%`;

    const hpStr = `${Math.round(this.cultivation.hp)}/${this.cultivation.maxHp}`;
    const mpStr = `${Math.round(this.cultivation.mp)}/${this.cultivation.maxMp}`;
    const tuViStr = `${Math.floor(this.cultivation.tuViExp)}/${curRealm.expReq}`;
    const realmStr = `${curRealm.name} • ${curRealm.stage}`;

    // Cập nhật Cấp độ hiển thị theo Cảnh giới (1..87 -> Lv.1..Lv.100)
    if (this.levelEl) {
      const level = Math.min(100, Math.max(1, Math.round(1 + this.cultivation.realmIndex * (99 / 86))));
      const levelStr = `Lv.${level}`;
      if (this.levelEl.textContent !== levelStr) this.levelEl.textContent = levelStr;
    }

    if (this.hpFillEl && this.hpFillEl.style.width !== hpPct) this.hpFillEl.style.width = hpPct;
    if (this.hpTextEl && this.hpTextEl.textContent !== hpStr) this.hpTextEl.textContent = hpStr;

    if (this.mpFillEl && this.mpFillEl.style.width !== mpPct) this.mpFillEl.style.width = mpPct;
    if (this.mpTextEl && this.mpTextEl.textContent !== mpStr) this.mpTextEl.textContent = mpStr;

    if (this.tuViFillEl && this.tuViFillEl.style.width !== tuViPct) this.tuViFillEl.style.width = tuViPct;
    if (this.tuViTextEl && this.tuViTextEl.textContent !== tuViStr) {
      this.tuViTextEl.textContent = tuViStr;
      this.tuViTextEl.title = `${curRealm.energyType} (${curRealm.step})`;
    }

    if (this.realmBadgeEl && this.realmBadgeEl.textContent !== realmStr) this.realmBadgeEl.textContent = realmStr;
  }

  public updateMeditationBreakthroughBar(isSittingOnGround: boolean): void {
    if (!this.medBtPanelEl) return;
    const ready = this.cultivation.breakthroughReady;
    const unlocked = this.cultivation.meditateBreakthroughCompleted;
    const show = ready && (isSittingOnGround || unlocked);
    this.medBtPanelEl.classList.toggle('hidden', !show);
    if (!show) return;

    const cur = this.cultivation.getCurrentRealm();
    const next = this.cultivation.getNextRealm();
    const req = Math.max(1, cur.meditateBreakthroughSec);
    const prog = Math.min(req, this.cultivation.meditateBreakthroughProgress);
    const pct = Math.min(100, Math.round((prog / req) * 100));

    if (this.medBtLabelEl) {
      this.medBtLabelEl.textContent = unlocked
        ? `⚡ Đã sẵn sàng đột phá → ${next ? `${next.name} (${next.stage})` : 'Cảnh giới mới'}`
        : `🧘 Ngồi Thiền Đột Phá (${cur.energyType}) → ${next ? `${next.name}` : 'Kế tiếp'}`;
    }
    if (this.medBtFillEl) {
      const w = `${pct}%`;
      if (this.medBtFillEl.style.width !== w) this.medBtFillEl.style.width = w;
    }
    if (this.medBtTextEl) {
      const t = unlocked ? '100% — Hoàn tất tĩnh tọa' : `${prog.toFixed(1)}s / ${req.toFixed(0)}s (${pct}%)`;
      if (this.medBtTextEl.textContent !== t) this.medBtTextEl.textContent = t;
    }
    if (this.medBtGoBtn) {
      this.medBtGoBtn.classList.toggle('hidden', !unlocked);
      if (unlocked && next) {
        this.medBtGoBtn.textContent = `⚡ ĐỘT PHÁ CẢNH GIỚI TIẾP THEO: ${next.name.toUpperCase()} [B]`;
      }
    }
  }
}
