import { HUDComponent } from './HUDComponent.js';
import { QuestTrackerComponent } from './QuestTrackerComponent.js';
import { SkillBarComponent } from './SkillBarComponent.js';
import { MiniMapComponent } from './MiniMapComponent.js';
import { ChatComponent } from './ChatComponent.js';
import { InventoryComponent } from './InventoryComponent.js';
import { GDDModalComponent } from './GDDModalComponent.js';
import { NPCDialogComponent } from './NPCDialogComponent.js';
import { WorldOverlayComponent } from './WorldOverlayComponent.js';
import { StartupFlowComponent } from './StartupFlowComponent.js';
import { GameSettingsModalComponent } from './GameSettingsModalComponent.js';
import { MobileControlsComponent } from './MobileControlsComponent.js';
import { ActionMenuComponent } from './ActionMenuComponent.js';

import { CultivationSystem } from '../systems/CultivationSystem.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { SceneManager } from '../gfx/SceneManager.js';
import { BotManager } from '../entities/BotManager.js';
import { eventBus } from '../core/EventBus.js';
import { GameStore } from '../bridge/GameStore.js';
import { soundManager } from '../core/SoundManager.js';

export class UIManager {
  public hud: HUDComponent;
  public questTracker: QuestTrackerComponent;
  public skillBar: SkillBarComponent;
  public miniMap: MiniMapComponent;
  public chat: ChatComponent;
  public inventory: InventoryComponent;
  public gddModal: GDDModalComponent;
  public npcDialog: NPCDialogComponent;
  public worldOverlay: WorldOverlayComponent;
  public startupFlow: StartupFlowComponent;
  public gameSettingsModal: GameSettingsModalComponent;
  public mobileControls: MobileControlsComponent;
  public actionMenu: ActionMenuComponent;

  private bannerEl: HTMLElement;
  private bannerTextEl: HTMLElement;
  private bannerTimer: any = null;
  private mapTransitionOverlay: HTMLElement | null = null;
  private mapTransitionVideo: HTMLVideoElement | null = null;
  private mapTransitionHideTimer: number | null = null;
  private mapTransitionPlayFailed = false;

  constructor(
    cultivation: CultivationSystem,
    quest: QuestSystem,
    inventory: InventorySystem,
    sceneManager: SceneManager,
    botManager: BotManager,
    engine?: any
  ) {
    this.bannerEl = document.getElementById('center-banner')!;
    this.bannerTextEl = document.getElementById('center-banner-text')!;

    this.hud = new HUDComponent(cultivation);
    this.questTracker = new QuestTrackerComponent(quest);
    this.skillBar = new SkillBarComponent();
    this.miniMap = new MiniMapComponent();
    this.chat = new ChatComponent();
    this.inventory = new InventoryComponent(inventory);
    this.gddModal = new GDDModalComponent(cultivation, inventory);
    this.npcDialog = new NPCDialogComponent(quest, cultivation, inventory);
    this.worldOverlay = new WorldOverlayComponent(18);
    this.startupFlow = new StartupFlowComponent(
      cultivation,
      quest,
      inventory,
      (char, server) => {
        eventBus.emit('game:character_selected', char);
        eventBus.emit('game:server_selected', server);
      },
      engine
    );
    this.gameSettingsModal = new GameSettingsModalComponent(
      sceneManager,
      sceneManager.environment,
      botManager,
      this.startupFlow
    );
    this.mobileControls = new MobileControlsComponent();
    this.actionMenu = new ActionMenuComponent();

    this.bindEvents();
    this.bindRenameModal();
    this.bindGameStoreBridge();
  }

  private bindGameStoreBridge(): void {
    // Portal interaction prompt pill
    const portalPrompt = document.createElement('button');
    portalPrompt.id = 'portal-interact-prompt';
    portalPrompt.className =
      'hidden fixed bottom-24 sm:bottom-32 left-1/2 -translate-x-1/2 z-40 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-slate-900/90 border border-cyan-400/70 text-cyan-200 font-semibold text-xs sm:text-sm shadow-lg shadow-cyan-500/20 hover:bg-cyan-950/90 transition cursor-pointer flex items-center gap-2 whitespace-nowrap max-w-[90vw] truncate';
    portalPrompt.addEventListener('click', () => {
      const portal = GameStore.getState().nearbyPortal;
      if (portal) {
        eventBus.emit('map:request_switch', {
          mapId: portal.targetMapId,
          spawnId: portal.targetSpawnId,
        });
      }
    });
    document.body.appendChild(portalPrompt);

    // Chair sit interaction prompt pill
    const chairPrompt = document.createElement('button');
    chairPrompt.id = 'chair-interact-prompt';
    chairPrompt.className =
      'hidden fixed bottom-24 sm:bottom-32 left-1/2 -translate-x-1/2 z-40 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-slate-900/90 border border-amber-400/70 text-amber-200 font-semibold text-xs sm:text-sm shadow-lg shadow-amber-500/20 hover:bg-amber-950/90 transition cursor-pointer flex items-center gap-2 whitespace-nowrap max-w-[90vw] truncate';
    chairPrompt.addEventListener('click', () => {
      eventBus.emit('player:toggle_sit');
    });
    document.body.appendChild(chairPrompt);

    // Palace door open/close prompt pill
    const doorPrompt = document.createElement('button');
    doorPrompt.id = 'door-interact-prompt';
    doorPrompt.className =
      'hidden fixed bottom-24 sm:bottom-32 left-1/2 -translate-x-1/2 z-40 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-slate-900/90 border border-amber-400/70 text-amber-100 font-semibold text-xs sm:text-sm shadow-lg shadow-amber-500/20 hover:bg-amber-950/90 transition cursor-pointer flex items-center gap-2 whitespace-nowrap max-w-[90vw] truncate';
    doorPrompt.addEventListener('click', () => {
      const door = GameStore.getState().nearbyDoor;
      eventBus.emit(door?.target === 'tavern' ? 'tavern:toggle_door' : 'palace:toggle_door');
    });
    document.body.appendChild(doorPrompt);

    // Map transition loading overlay (fullscreen teleport video + subtle status HUD)
    const loadingOverlay = document.createElement('div');
    loadingOverlay.id = 'map-transition-overlay';
    loadingOverlay.className =
      'hidden fixed inset-0 z-[90] bg-slate-950 flex flex-col items-center justify-end text-center pb-12 px-6 select-none';
    loadingOverlay.style.opacity = '0';
    loadingOverlay.style.transition = 'opacity 500ms ease-out';
    loadingOverlay.innerHTML = `
      <video
        id="map-transition-video"
        src="/models/video/video_dich_chuyen.mp4"
        class="absolute inset-0 w-full h-full object-cover pointer-events-none"
        playsinline
        preload="auto"
      ></video>
      <div class="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/35 pointer-events-none"></div>
      <div class="relative z-10 flex flex-col items-center pointer-events-none">
        <div class="text-cyan-300 font-xianxia text-xl md:text-2xl font-bold mb-1.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">✦ Truyền Tống Trận Đang Khai Mở ✦</div>
        <div id="map-transition-msg" class="text-slate-200 text-xs md:text-sm mb-3 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">Đang dịch chuyển không gian...</div>
        <div class="w-72 h-2 rounded-full bg-slate-900/80 overflow-hidden border border-cyan-400/50 shadow-lg">
          <div id="map-transition-bar" class="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-150" style="width: 0%"></div>
        </div>
      </div>
    `;
    document.body.appendChild(loadingOverlay);
    this.mapTransitionOverlay = loadingOverlay;
    this.mapTransitionVideo = document.getElementById('map-transition-video') as HTMLVideoElement | null;

    const fpsEl = document.getElementById('hud-fps');
    const pingEl = document.getElementById('hud-ping');
    const timeBadgeEl = document.getElementById('hud-time-badge');
    const moodLblEl = document.getElementById('lbl-mood-name');
    const msgEl = document.getElementById('map-transition-msg');
    const barEl = document.getElementById('map-transition-bar');

    GameStore.subscribe((state) => {
      if (fpsEl) fpsEl.textContent = String(state.fps);
      if (pingEl) pingEl.textContent = String(state.pingMs);
      if (timeBadgeEl && state.timePhaseLabel) {
        timeBadgeEl.textContent = state.timePhaseLabel.replace(/^[^\p{L}\p{N}]+/u, '').trim();
      }
      if (moodLblEl && state.timePhaseLabel) {
        moodLblEl.textContent = `${state.timePhaseLabel} (Tự động)`;
      }

      if (state.nearbyPortal && !state.isTransitioningMap) {
        portalPrompt.textContent = `🌀 [E] ${state.nearbyPortal.name}`;
        portalPrompt.classList.remove('hidden');
        chairPrompt.classList.add('hidden');
        doorPrompt.classList.add('hidden');
      } else {
        portalPrompt.classList.add('hidden');
        if (state.nearbyChair && !state.isTransitioningMap) {
          chairPrompt.textContent = `🍵 [X] Ngồi vào ${state.nearbyChair.tableName}`;
          chairPrompt.classList.remove('hidden');
          doorPrompt.classList.add('hidden');
        } else if (state.nearbyDoor && !state.isTransitioningMap) {
          chairPrompt.classList.add('hidden');
          doorPrompt.textContent = state.nearbyDoor.open
            ? `🚪 [E] Đóng cửa ${state.nearbyDoor.label}`
            : `🚪 [E] Mở cửa ${state.nearbyDoor.label}`;
          doorPrompt.classList.remove('hidden');
        } else {
          chairPrompt.classList.add('hidden');
          doorPrompt.classList.add('hidden');
        }
      }

      if (state.isTransitioningMap) {
        if (msgEl) msgEl.textContent = state.transitionMessage || 'Đang tải bản đồ...';
        if (barEl) barEl.style.width = `${Math.min(100, Math.max(5, state.transitionProgress))}%`;
      }
    });
  }

  /**
   * Hiển thị video hiệu ứng dịch chuyển toàn màn hình, tắt nhạc nền, bật âm thanh video và hiện rõ dần (fade-in).
   */
  public startMapTransitionVideo(): void {
    const overlay = this.mapTransitionOverlay;
    if (!overlay) return;

    if (this.mapTransitionHideTimer !== null) {
      window.clearTimeout(this.mapTransitionHideTimer);
      this.mapTransitionHideTimer = null;
    }

    // Tạm tắt nhạc nền để lấy âm thanh của video dịch chuyển
    soundManager.pauseBGM(400);

    overlay.classList.remove('hidden', 'pointer-events-none');
    overlay.classList.add('pointer-events-auto');
    overlay.style.transition = 'opacity 600ms ease-out';
    overlay.style.opacity = '0';
    void overlay.offsetWidth;
    overlay.style.opacity = '1';

    const video = this.mapTransitionVideo;
    this.mapTransitionPlayFailed = false;
    if (video) {
      video.currentTime = 0;
      video.muted = soundManager.settings.isMuted;
      video.volume = soundManager.settings.isMuted
        ? 0
        : Math.max(0, Math.min(1, soundManager.settings.masterVolume));
      video.play().catch(() => {
        // Fallback nếu trình duyệt chặn autoplay có tiếng
        video.muted = true;
        video.play().catch(() => {
          this.mapTransitionPlayFailed = true;
        });
      });
    }
  }

  /**
   * Phát hết toàn bộ video dịch chuyển, mờ dần ở đoạn cuối (fade-out) để lộ map mới và bật lại nhạc nền.
   */
  public async finishMapTransitionVideo(): Promise<void> {
    const overlay = this.mapTransitionOverlay;
    const video = this.mapTransitionVideo;
    if (!overlay || overlay.classList.contains('hidden')) {
      soundManager.resumeBGM(800);
      return;
    }

    const fadeDurationMs = 800;

    if (video && !this.mapTransitionPlayFailed && !video.ended && !video.error) {
      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          video.removeEventListener('timeupdate', onTimeUpdate);
          video.removeEventListener('ended', done);
          video.removeEventListener('error', done);
          window.clearTimeout(safetyTimer);
          resolve();
        };

        const onTimeUpdate = () => {
          if (
            Number.isFinite(video.duration) &&
            video.duration > 0 &&
            video.duration - video.currentTime <= fadeDurationMs / 1000
          ) {
            done();
          }
        };

        // Timeout an toàn lớn (30s) để phát hết toàn bộ video, chỉ thoát nếu video bị kẹt/lỗi
        const safetyTimer = window.setTimeout(done, 30000);

        video.addEventListener('timeupdate', onTimeUpdate);
        video.addEventListener('ended', done);
        video.addEventListener('error', done);
        onTimeUpdate();
      });
    }

    overlay.classList.remove('pointer-events-auto');
    overlay.classList.add('pointer-events-none');
    overlay.style.transition = `opacity ${fadeDurationMs}ms ease-in-out`;
    overlay.style.opacity = '0';

    // Bật lại nhạc nền mượt mà khi video bắt đầu mờ dần để lộ map mới
    soundManager.resumeBGM(fadeDurationMs);

    await new Promise<void>((resolve) => {
      this.mapTransitionHideTimer = window.setTimeout(() => {
        this.mapTransitionHideTimer = null;
        overlay.classList.add('hidden');
        if (video) {
          video.pause();
          video.currentTime = 0;
        }
        resolve();
      }, fadeDurationMs);
    });
  }

  public closeAllModals(exceptId?: string): boolean {
    const modalIds = [
      'inventory-modal',
      'world-map-modal',
      'gdd-system-modal',
      'npc-dialog-modal',
      'rename-modal',
      'game-settings-modal',
      'exit-confirm-modal'
    ];
    let anyClosed = false;
    modalIds.forEach(id => {
      if (id !== exceptId) {
        const el = document.getElementById(id);
        if (el && !el.classList.contains('hidden')) {
          el.classList.add('hidden');
          anyClosed = true;
        }
      }
    });
    return anyClosed;
  }

  private bindEvents(): void {
    // Ẩn/Hiện HUD in-game theo trạng thái vào thế giới
    eventBus.on('game:entered_world', (data?: any) => {
      document.getElementById('in-game-hud-root')?.classList.remove('hidden');
      if (data?.character?.name) {
        this.hud.setPlayerName(data.character.name);
      }
      this.hud.update();
    });

    eventBus.on('ui:open_startup_flow', (step?: number) => {
      document.getElementById('in-game-hud-root')?.classList.add('hidden');
      this.startupFlow.open(step ?? 3);
    });
    eventBus.on('ui:banner', (msg: string) => {
      this.showBanner(msg);
    });

    eventBus.on('ui:close_all_modals', () => {
      const closed = this.closeAllModals();
      // Nếu không có modal nào đang mở và người chơi đang trong game -> Mở Bảng Cài Đặt [ESC]
      const hud = document.getElementById('in-game-hud-root');
      if (!closed && hud && !hud.classList.contains('hidden')) {
        this.gameSettingsModal.open();
      }
    });

    eventBus.on('ui:toggle_inventory', () => {
      this.closeAllModals('inventory-modal');
    });

    eventBus.on('ui:toggle_world_map', () => {
      this.closeAllModals('world-map-modal');
    });

    eventBus.on('ui:toggle_gdd_modal', () => {
      this.closeAllModals('gdd-system-modal');
    });

    eventBus.on('ui:open_settings_modal', () => {
      this.closeAllModals('game-settings-modal');
    });

    eventBus.on('ui:toggle_hud_visibility', () => {
      const hud = document.getElementById('in-game-hud-root');
      if (hud) {
        hud.classList.toggle('hidden');
        if (hud.classList.contains('hidden')) {
          this.showBanner('🌿 Đã ẩn toàn bộ HUD ngắm cảnh (Nhấn phím [H] để hiện lại)');
        }
      }
    });
  }

  public showBanner(msg: string): void {
    if (!this.bannerEl || !this.bannerTextEl) return;
    this.bannerTextEl.textContent = msg;
    this.bannerEl.removeAttribute('hidden');
    this.bannerEl.removeAttribute('style');

    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.bannerEl.classList.remove('opacity-100', 'translate-y-0');
      this.bannerEl.classList.add('opacity-0', '-translate-y-2');
      window.setTimeout(() => {
        this.bannerEl?.setAttribute('hidden', '');
        this.bannerEl?.setAttribute('style', 'display:none');
      }, 300);
    }, 2400);
  }

  private bindRenameModal(): void {
    const modal = document.getElementById('rename-modal');
    const input = document.getElementById('rename-input') as HTMLInputElement;

    eventBus.on('ui:open_rename_modal', () => {
      this.closeAllModals('rename-modal');
      modal?.classList.remove('hidden');
      const currentName = document.getElementById('hud-player-name')?.textContent?.trim() || 'Vương Lâm';
      if (input) {
        input.value = currentName;
        input.focus();
        input.select();
      }
    });

    document.getElementById('btn-cancel-rename')?.addEventListener('click', () => {
      modal?.classList.add('hidden');
    });

    const submitRename = () => {
      const v = input?.value.trim();
      if (v) {
        eventBus.emit('player:rename', v);
        this.hud.setPlayerName(v);
        this.showBanner(`✦ Đã đổi Đạo Hiệu thành: [${v}]`);
      }
      modal?.classList.add('hidden');
    };

    document.getElementById('btn-save-rename')?.addEventListener('click', submitRename);
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitRename();
      } else if (e.key === 'Escape') {
        modal?.classList.add('hidden');
      }
    });
  }
}
