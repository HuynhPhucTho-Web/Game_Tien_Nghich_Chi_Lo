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

import { CultivationSystem } from '../systems/CultivationSystem.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { SceneManager } from '../gfx/SceneManager.js';
import { BotManager } from '../entities/BotManager.js';
import { eventBus } from '../core/EventBus.js';
import { GameStore } from '../bridge/GameStore.js';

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

  private bannerEl: HTMLElement;
  private bannerTextEl: HTMLElement;
  private bannerTimer: any = null;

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

    this.bindEvents();
    this.bindRenameModal();
    this.bindGameStoreBridge();
  }

  private bindGameStoreBridge(): void {
    // Portal interaction prompt pill
    const portalPrompt = document.createElement('button');
    portalPrompt.id = 'portal-interact-prompt';
    portalPrompt.className =
      'hidden fixed bottom-32 left-1/2 -translate-x-1/2 z-40 px-5 py-2.5 rounded-full bg-slate-900/90 border border-cyan-400/70 text-cyan-200 font-semibold text-sm shadow-lg shadow-cyan-500/20 hover:bg-cyan-950/90 transition cursor-pointer flex items-center gap-2';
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
      'hidden fixed bottom-32 left-1/2 -translate-x-1/2 z-40 px-5 py-2.5 rounded-full bg-slate-900/90 border border-amber-400/70 text-amber-200 font-semibold text-sm shadow-lg shadow-amber-500/20 hover:bg-amber-950/90 transition cursor-pointer flex items-center gap-2';
    chairPrompt.addEventListener('click', () => {
      eventBus.emit('player:toggle_sit');
    });
    document.body.appendChild(chairPrompt);

    // Palace door open/close prompt pill
    const doorPrompt = document.createElement('button');
    doorPrompt.id = 'door-interact-prompt';
    doorPrompt.className =
      'hidden fixed bottom-32 left-1/2 -translate-x-1/2 z-40 px-5 py-2.5 rounded-full bg-slate-900/90 border border-amber-400/70 text-amber-100 font-semibold text-sm shadow-lg shadow-amber-500/20 hover:bg-amber-950/90 transition cursor-pointer flex items-center gap-2';
    doorPrompt.addEventListener('click', () => {
      const door = GameStore.getState().nearbyDoor;
      eventBus.emit(door?.target === 'tavern' ? 'tavern:toggle_door' : 'palace:toggle_door');
    });
    document.body.appendChild(doorPrompt);

    // Map transition loading overlay
    const loadingOverlay = document.createElement('div');
    loadingOverlay.id = 'map-transition-overlay';
    loadingOverlay.className =
      'hidden fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex flex-col items-center justify-center text-center px-6';
    loadingOverlay.innerHTML = `
      <div class="text-cyan-300 font-xianxia text-2xl font-bold mb-2">✦ Truyền Tống Trận Đang Khai Mở ✦</div>
      <div id="map-transition-msg" class="text-slate-300 text-sm mb-4">Đang dịch chuyển không gian...</div>
      <div class="w-72 h-2.5 rounded-full bg-slate-800 overflow-hidden border border-cyan-500/40">
        <div id="map-transition-bar" class="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-150" style="width: 0%"></div>
      </div>
    `;
    document.body.appendChild(loadingOverlay);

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
        timeBadgeEl.textContent = state.timePhaseLabel;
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
        loadingOverlay.classList.remove('hidden');
        if (msgEl) msgEl.textContent = state.transitionMessage || 'Đang tải bản đồ...';
        if (barEl) barEl.style.width = `${Math.min(100, Math.max(5, state.transitionProgress))}%`;
      } else {
        loadingOverlay.classList.add('hidden');
      }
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

    eventBus.on('ui:open_rename_modal', () => {
      this.closeAllModals('rename-modal');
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
    this.bannerEl.classList.remove('opacity-0', '-translate-y-2');
    this.bannerEl.classList.add('opacity-100', 'translate-y-0');

    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.bannerEl.classList.remove('opacity-100', 'translate-y-0');
      this.bannerEl.classList.add('opacity-0', '-translate-y-2');
    }, 2400);
  }

  private bindRenameModal(): void {
    const modal = document.getElementById('rename-modal');
    const input = document.getElementById('rename-input') as HTMLInputElement;

    eventBus.on('ui:open_rename_modal', () => {
      this.closeAllModals('rename-modal');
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

    document.getElementById('btn-save-rename')?.addEventListener('click', () => {
      const v = input?.value.trim();
      if (v) {
        eventBus.emit('player:rename', v);
        this.hud.setPlayerName(v);
        this.showBanner(`✦ Đã đổi Đạo Hiệu thành: [${v}]`);
      }
      modal?.classList.add('hidden');
    });
  }
}
