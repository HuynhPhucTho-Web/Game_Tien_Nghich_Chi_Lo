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
import { ShopModalComponent } from './ShopModalComponent.js';
import { TeaActionBarComponent } from './TeaActionBarComponent.js';
import { ComboHudComponent } from './ComboHudComponent.js';
import { WelfareModalComponent } from './WelfareModalComponent.js';

import { CultivationSystem } from '../systems/CultivationSystem.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { DailyRewardSystem } from '../systems/DailyRewardSystem.js';
import { AchievementSystem } from '../systems/AchievementSystem.js';
import { SceneManager } from '../gfx/SceneManager.js';
import { BotManager } from '../entities/BotManager.js';
import { eventBus } from '../core/EventBus.js';
import { GameStore } from '../bridge/GameStore.js';
import { soundManager } from '../core/SoundManager.js';
import { TeleportTunnelEffect } from '../gfx/TeleportTunnelEffect.js';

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
  public shopModal: ShopModalComponent;
  public teaActionBar: TeaActionBarComponent;
  public comboHud: ComboHudComponent;
  public welfareModal: WelfareModalComponent;

  private bannerEl: HTMLElement;
  private bannerTextEl: HTMLElement;
  private bannerTimer: any = null;
  private mapTransitionOverlay: HTMLElement | null = null;
  private teleportEffect: TeleportTunnelEffect | null = null;
  private mapTransitionHideTimer: number | null = null;
  private hudManuallyHidden = false;
  private restoreHudBtn: HTMLElement | null = null;
  private syncPromptsFn: (() => void) | null = null;

  constructor(
    cultivation: CultivationSystem,
    quest: QuestSystem,
    inventory: InventorySystem,
    sceneManager: SceneManager,
    botManager: BotManager,
    engine?: any,
    dailyRewardSystem?: DailyRewardSystem,
    achievementSystem?: AchievementSystem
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
    this.shopModal = new ShopModalComponent(inventory);
    this.teaActionBar = new TeaActionBarComponent();
    this.comboHud = new ComboHudComponent();
    const daily = dailyRewardSystem ?? new DailyRewardSystem(inventory, cultivation);
    const ach = achievementSystem ?? new AchievementSystem(inventory, cultivation);
    this.welfareModal = new WelfareModalComponent(daily, ach);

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
      if (!portal) return;
      if (portal.id === 'portal_to_huyen_thien') {
        eventBus.emit('ui:open_teleport_list');
        return;
      }
      eventBus.emit('map:request_switch', {
        mapId: portal.targetMapId,
        spawnId: portal.targetSpawnId,
      });
    });
    document.body.appendChild(portalPrompt);

    // Teleport Destination Selector Modal (Trích Tinh Đài)
    const teleportModal = document.createElement('div');
    teleportModal.id = 'teleport-list-modal';
    teleportModal.className =
      'hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 select-none';
    teleportModal.innerHTML = `
      <div class="mmorpg-dark-box w-full max-w-md p-4 sm:p-5 text-slate-100">
        <div class="flex items-center justify-between border-b border-cyan-400/30 pb-2.5 mb-3">
          <div class="flex items-center gap-2">
            <span class="text-xl">🌀</span>
            <div>
              <h3 class="font-xianxia text-lg font-bold text-cyan-200 leading-tight">Trích Tinh Đài — Chọn Điểm Đến</h3>
              <div class="text-[10px] text-slate-300">Chọn bí cảnh muốn truyền tống tới</div>
            </div>
          </div>
          <button id="btn-close-teleport-list" type="button" class="text-slate-400 hover:text-white text-sm px-2 py-0.5 rounded cursor-pointer">✕</button>
        </div>
        <div class="space-y-2">
          <button type="button" data-tp-map="map_02_huyen_thien" data-tp-spawn="arrival_south"
            class="w-full text-left p-3 rounded-xl bg-slate-900/85 hover:bg-sky-950/70 border border-sky-400/45 transition cursor-pointer flex items-center justify-between gap-2">
            <div>
              <div class="text-xs sm:text-sm font-bold text-sky-200">🌌 Huyền Thiên Bí Cảnh</div>
              <div class="text-[10.5px] text-slate-300 mt-0.5">Đảo phù không cổ xưa & linh khí tinh thuần</div>
            </div>
            <span class="text-[10px] font-bold text-sky-300 shrink-0">Truyền tống →</span>
          </button>
          <button type="button" data-tp-map="map_04_han_bang_coc" data-tp-spawn="arrival_south"
            class="w-full text-left p-3 rounded-xl bg-slate-900/85 hover:bg-cyan-950/75 border border-cyan-300/55 transition cursor-pointer flex items-center justify-between gap-2">
            <div>
              <div class="text-xs sm:text-sm font-bold text-cyan-100">❄️ Hàn Băng Cốc</div>
              <div class="text-[10.5px] text-slate-300 mt-0.5">Săn Băng Hồ, Boss Khôi Lỗi Vương & hái Băng Tâm Liên</div>
            </div>
            <span class="text-[10px] font-bold text-cyan-200 shrink-0">Truyền tống →</span>
          </button>
          <button type="button" data-tp-map="map_05_huyet_ma_son" data-tp-spawn="arrival_south"
            class="w-full text-left p-3 rounded-xl bg-slate-900/85 hover:bg-rose-950/75 border border-rose-400/55 transition cursor-pointer flex items-center justify-between gap-2">
            <div>
              <div class="text-xs sm:text-sm font-bold text-rose-200">🔥 Huyết Ma Sơn</div>
              <div class="text-[10.5px] text-slate-300 mt-0.5">Săn Ma Thú, Boss Huyết Ma Vương & hái Linh Thảo hiếm</div>
            </div>
            <span class="text-[10px] font-bold text-rose-300 shrink-0">Truyền tống →</span>
          </button>
        </div>
      </div>
    `;
    const hudRootForTp = document.getElementById('in-game-hud-root') || document.body;
    hudRootForTp.appendChild(teleportModal);
    const closeTpModal = () => teleportModal.classList.add('hidden');
    teleportModal.querySelector('#btn-close-teleport-list')?.addEventListener('click', closeTpModal);
    teleportModal.addEventListener('click', (e) => {
      if (e.target === teleportModal) closeTpModal();
    });
    teleportModal.querySelectorAll('[data-tp-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = btn as HTMLElement;
        const mapId = el.dataset.tpMap;
        const spawnId = el.dataset.tpSpawn || 'arrival_south';
        closeTpModal();
        if (mapId) {
          eventBus.emit('map:request_switch', { mapId, spawnId });
        }
      });
    });
    eventBus.on('ui:open_teleport_list', () => {
      this.closeAllModals('teleport-list-modal');
      teleportModal.classList.remove('hidden');
    });

    // Chest open interaction prompt pill
    const chestPrompt = document.createElement('button');
    chestPrompt.id = 'chest-interact-prompt';
    chestPrompt.className =
      'hidden fixed bottom-24 sm:bottom-32 left-1/2 -translate-x-1/2 z-40 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-slate-900/90 border border-amber-400/80 text-amber-200 font-semibold text-xs sm:text-sm shadow-lg shadow-amber-500/25 hover:bg-amber-950/90 transition cursor-pointer flex items-center gap-2 whitespace-nowrap max-w-[90vw] truncate';
    chestPrompt.addEventListener('click', () => {
      eventBus.emit('chest:request_open');
    });
    document.body.appendChild(chestPrompt);

    // Chest Loot Modal (opens when player interacts with a chest)
    const chestLootModal = document.createElement('div');
    chestLootModal.id = 'chest-loot-modal';
    chestLootModal.className =
      'hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4';
    chestLootModal.innerHTML = `
      <div class="w-full max-w-sm rounded-2xl bg-slate-950/95 border border-amber-400/70 p-4 sm:p-5 shadow-2xl shadow-amber-950/60">
        <div class="flex items-center justify-between border-b border-amber-500/30 pb-2.5 mb-3">
          <div class="flex items-center gap-2">
            <span class="text-xl">📦</span>
            <h3 id="chest-loot-title" class="font-bold text-amber-300 text-sm sm:text-base">Rương Tín Vật Vườn Địa Đàng</h3>
          </div>
          <button id="btn-chest-close-x" class="text-slate-400 hover:text-white text-sm px-2 py-0.5 rounded cursor-pointer">✕</button>
        </div>
        <div class="text-xs text-slate-300 mb-3">Bên trong rương chứa các vật phẩm sau. Hãy lấy vật phẩm mang về nộp cho Trần Mặc:</div>
        <div class="space-y-2 mb-4">
          <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-950/40 border border-amber-400/40">
            <div class="flex items-center gap-2.5">
              <span class="text-lg">📜</span>
              <div>
                <div class="text-xs font-bold text-amber-200">Tín Vật Vườn Địa Đàng</div>
                <div class="text-[10px] text-emerald-300">Vật phẩm nhiệm vụ</div>
              </div>
            </div>
            <span class="text-xs font-mono font-bold text-amber-300">×1</span>
          </div>
          <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/80 border border-cyan-500/30">
            <div class="flex items-center gap-2.5">
              <span class="text-lg">💎</span>
              <div>
                <div class="text-xs font-semibold text-cyan-200">Linh Thạch</div>
                <div class="text-[10px] text-slate-400">Phần thưởng khám phá</div>
              </div>
            </div>
            <span class="text-xs font-mono font-bold text-cyan-300">+300</span>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button id="btn-chest-claim" class="flex-1 py-2 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:brightness-110 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer transition shadow-lg shadow-amber-500/20">✦ Lấy Vật Phẩm</button>
          <button id="btn-chest-cancel" class="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer transition">Đóng</button>
        </div>
      </div>
    `;
    document.body.appendChild(chestLootModal);
    let activeChestId: string | null = null;
    const closeChestModal = () => {
      activeChestId = null;
      chestLootModal.classList.add('hidden');
    };
    document.getElementById('btn-chest-close-x')?.addEventListener('click', closeChestModal);
    document.getElementById('btn-chest-cancel')?.addEventListener('click', closeChestModal);
    document.getElementById('btn-chest-claim')?.addEventListener('click', () => {
      if (activeChestId) {
        eventBus.emit('chest:claim_loot', activeChestId);
      }
      closeChestModal();
    });
    eventBus.on('ui:open_chest_modal', (payload: { chestId: string; label?: string }) => {
      activeChestId = payload.chestId;
      const titleEl = document.getElementById('chest-loot-title');
      if (titleEl && payload.label) titleEl.textContent = payload.label;
      this.closeAllModals('chest-loot-modal');
      chestLootModal.classList.remove('hidden');
    });

    // Chair sit interaction prompt pill
    const chairPrompt = document.createElement('button');
    chairPrompt.id = 'chair-interact-prompt';
    chairPrompt.className =
      'hidden fixed bottom-24 sm:bottom-32 left-1/2 -translate-x-1/2 z-40 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-slate-900/90 border border-amber-400/70 text-amber-200 font-semibold text-xs sm:text-sm shadow-lg shadow-amber-500/20 hover:bg-amber-950/90 transition cursor-pointer flex items-center gap-2 whitespace-nowrap max-w-[90vw] truncate';
    chairPrompt.addEventListener('click', () => {
      eventBus.emit('player:toggle_sit');
    });
    document.body.appendChild(chairPrompt);

    // Shopkeeper nearby greeting chat card with Gian Hàng & Bán Hàng buttons
    const shopGreetingCard = document.createElement('div');
    shopGreetingCard.id = 'shopkeeper-greeting-card';
    shopGreetingCard.className =
      'hidden fixed bottom-24 sm:bottom-32 left-1/2 -translate-x-1/2 z-40 w-[92vw] max-w-md rounded-xl bg-slate-950/92 border border-amber-400/70 p-3 sm:p-4 shadow-2xl shadow-amber-950/50 backdrop-blur-md';
    shopGreetingCard.innerHTML = `
      <div class="flex items-start gap-2.5">
        <div class="w-9 h-9 rounded-full bg-amber-900/60 border border-amber-400/60 flex items-center justify-center text-lg shrink-0">🏪</div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span id="shop-greet-name" class="font-bold text-amber-300 text-xs sm:text-sm">Lão Bản Thương Điếm</span>
            <span id="shop-greet-role" class="text-[10px] px-2 py-0.5 rounded bg-amber-950/80 border border-amber-500/40 text-amber-200">Chưởng Quầy</span>
          </div>
          <p id="shop-greet-text" class="text-slate-200 text-xs mt-1 leading-relaxed"></p>
          <div class="flex items-center gap-2 mt-2.5">
            <button id="btn-greet-open-buy" class="flex-1 py-1.5 px-3 rounded-lg bg-amber-600/85 hover:bg-amber-500 text-slate-950 font-bold text-xs transition cursor-pointer">🛒 Mở Gian Hàng</button>
            <button id="btn-greet-open-sell" class="flex-1 py-1.5 px-3 rounded-lg bg-emerald-700/85 hover:bg-emerald-600 text-emerald-50 font-bold text-xs transition cursor-pointer">🐺 Bán Thú Rừng</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(shopGreetingCard);
    const shopGreetName = document.getElementById('shop-greet-name');
    const shopGreetRole = document.getElementById('shop-greet-role');
    const shopGreetText = document.getElementById('shop-greet-text');
    document.getElementById('btn-greet-open-buy')?.addEventListener('click', () => {
      this.closeAllModals('shop-modal');
      eventBus.emit('ui:open_shop_modal', 'buy');
    });
    document.getElementById('btn-greet-open-sell')?.addEventListener('click', () => {
      this.closeAllModals('shop-modal');
      eventBus.emit('ui:open_shop_modal', 'sell');
    });

    // Map transition loading overlay (3D Spatial Teleportation Tunnel + subtle status HUD)
    const loadingOverlay = document.createElement('div');
    loadingOverlay.id = 'map-transition-overlay';
    loadingOverlay.className =
      'hidden fixed inset-0 z-[90] bg-[#010208] flex flex-col items-center justify-end text-center pb-12 px-6 select-none overflow-hidden';
    loadingOverlay.style.opacity = '0';
    loadingOverlay.style.transition = 'opacity 500ms ease-out';
    loadingOverlay.innerHTML = `
      <div id="teleport-canvas-container" class="absolute inset-0 w-full h-full pointer-events-none"></div>
      <div id="teleport-hyperspace-overlay" class="absolute pointer-events-none" style="inset:-15%;opacity:0;mix-blend-mode:screen;background:radial-gradient(circle at center, rgba(0,229,255,0) 18%, rgba(56,189,248,0.25) 58%, rgba(168,85,247,0.55) 88%, rgba(10,5,30,0.85) 100%), repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.22) 0deg 0.8deg, transparent 0.8deg 5.5deg, rgba(0,229,255,0.28) 5.5deg 6.3deg, transparent 6.3deg 11deg, rgba(192,132,252,0.22) 11deg 11.7deg, transparent 11.7deg 18deg);"></div>
      <div id="teleport-flash-overlay" class="absolute inset-0 pointer-events-none" style="opacity:0;background:radial-gradient(circle at center, #ffffff 0%, #c8f9ff 38%, #00d8ff 72%, #5a189a 100%);"></div>
      <div id="teleport-flash-core" class="absolute inset-0 pointer-events-none" style="opacity:0;background:#ffffff;"></div>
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
    const tpContainer = document.getElementById('teleport-canvas-container');
    const tpHyper = document.getElementById('teleport-hyperspace-overlay');
    const tpFlash = document.getElementById('teleport-flash-overlay');
    const tpCore = document.getElementById('teleport-flash-core');
    if (tpContainer && tpHyper && tpFlash && tpCore) {
      this.teleportEffect = new TeleportTunnelEffect(tpContainer, tpHyper, tpFlash, tpCore);
    }

    const fpsEl = document.getElementById('hud-fps');
    const pingEl = document.getElementById('hud-ping');
    const timeBadgeEl = document.getElementById('hud-time-badge');
    const moodLblEl = document.getElementById('lbl-mood-name');
    const msgEl = document.getElementById('map-transition-msg');
    const barEl = document.getElementById('map-transition-bar');

    const syncPrompts = (state = GameStore.getState()) => {
      if (this.hudManuallyHidden || state.isTransitioningMap) {
        portalPrompt.classList.add('hidden');
        chestPrompt.classList.add('hidden');
        chairPrompt.classList.add('hidden');
        shopGreetingCard.classList.add('hidden');
        return;
      }

      if (state.nearbyPortal) {
        portalPrompt.textContent = `🌀 [E] ${state.nearbyPortal.name}`;
        portalPrompt.classList.remove('hidden');
        chestPrompt.classList.add('hidden');
        chairPrompt.classList.add('hidden');
        shopGreetingCard.classList.add('hidden');
      } else if (state.nearbyChest) {
        portalPrompt.classList.add('hidden');
        chestPrompt.textContent = `📦 [E] Mở ${state.nearbyChest.label}`;
        chestPrompt.classList.remove('hidden');
        chairPrompt.classList.add('hidden');
        shopGreetingCard.classList.add('hidden');
      } else {
        portalPrompt.classList.add('hidden');
        chestPrompt.classList.add('hidden');
        if (state.nearbyChair) {
          chairPrompt.textContent = `🍵 [X] Ngồi vào ${state.nearbyChair.tableName}`;
          chairPrompt.classList.remove('hidden');
          shopGreetingCard.classList.add('hidden');
        } else if (state.nearbyShopKeeper) {
          chairPrompt.classList.add('hidden');
          if (shopGreetName) shopGreetName.textContent = state.nearbyShopKeeper.name;
          if (shopGreetRole) shopGreetRole.textContent = state.nearbyShopKeeper.role;
          if (shopGreetText) shopGreetText.textContent = state.nearbyShopKeeper.greeting;
          shopGreetingCard.classList.remove('hidden');
        } else {
          chairPrompt.classList.add('hidden');
          shopGreetingCard.classList.add('hidden');
        }
      }
    };
    this.syncPromptsFn = () => syncPrompts();

    GameStore.subscribe((state) => {
      if (fpsEl) fpsEl.textContent = String(state.fps);
      if (pingEl) pingEl.textContent = String(state.pingMs);
      if (timeBadgeEl && state.timePhaseLabel) {
        timeBadgeEl.textContent = state.timePhaseLabel.replace(/^[^\p{L}\p{N}]+/u, '').trim();
      }
      if (moodLblEl && state.timePhaseLabel) {
        moodLblEl.textContent = `${state.timePhaseLabel} (Tự động)`;
      }

      syncPrompts(state);

      if (state.isTransitioningMap) {
        if (msgEl) msgEl.textContent = state.transitionMessage || 'Đang tải bản đồ...';
        if (barEl) barEl.style.width = `${Math.min(100, Math.max(5, state.transitionProgress))}%`;
      }
    });
  }

  /**
   * Khởi chạy hiệu ứng 3D Truyền Tống Trận (mờ dần hiện dãy chữ cổ xoay sáng -> không gian vũ trụ).
   * Trả về Promise hoàn tất sau khi màn hiệu ứng đã mờ vào xong để nạp map mượt mà phía sau.
   */
  public startMapTransitionVideo(): Promise<void> {
    const overlay = this.mapTransitionOverlay;
    if (!overlay) return Promise.resolve();

    if (this.mapTransitionHideTimer !== null) {
      window.clearTimeout(this.mapTransitionHideTimer);
      this.mapTransitionHideTimer = null;
    }

    soundManager.pauseBGM(400);
    soundManager.playSFX('teleport_portal', 1.0);

    overlay.classList.remove('hidden', 'pointer-events-none');
    overlay.classList.add('pointer-events-auto');
    overlay.style.transition = 'opacity 550ms ease-out';
    overlay.style.opacity = '0';
    void overlay.offsetWidth;
    overlay.style.opacity = '1';

    this.teleportEffect?.start();

    return new Promise((resolve) => {
      window.setTimeout(resolve, 560);
    });
  }

  /**
   * Lao xuyên không gian vũ trụ -> lóe sáng trắng-xanh -> mờ dần hiện bản đồ đích.
   */
  public async finishMapTransitionVideo(): Promise<void> {
    const overlay = this.mapTransitionOverlay;
    if (!overlay || overlay.classList.contains('hidden')) {
      soundManager.resumeBGM(800);
      return;
    }

    if (this.teleportEffect) {
      soundManager.playSFX('flight_whoosh', 0.95);
      await this.teleportEffect.playWarpAndFinish();
    }

    const fadeDurationMs = 750;
    overlay.classList.remove('pointer-events-auto');
    overlay.classList.add('pointer-events-none');
    overlay.style.transition = `opacity ${fadeDurationMs}ms ease-in-out`;
    overlay.style.opacity = '0';

    soundManager.resumeBGM(fadeDurationMs);

    await new Promise<void>((resolve) => {
      this.mapTransitionHideTimer = window.setTimeout(() => {
        this.mapTransitionHideTimer = null;
        overlay.classList.add('hidden');
        this.teleportEffect?.stop();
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
      'exit-confirm-modal',
      'shop-modal',
      'chest-loot-modal',
      'welfare-modal',
      'quest-board-modal',
      'teleport-list-modal'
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

  private setHudHidden(hidden: boolean, showBanner = true): void {
    const hud = document.getElementById('in-game-hud-root');
    if (!hud) return;
    this.hudManuallyHidden = hidden;
    hud.classList.toggle('hidden', hidden);
    if (this.restoreHudBtn) {
      this.restoreHudBtn.classList.toggle('hidden', !hidden);
      this.restoreHudBtn.style.display = hidden ? 'flex' : 'none';
    }
    this.syncPromptsFn?.();
    if (hidden && showBanner) {
      this.showBanner('🌿 Đã ẩn toàn bộ UI (Nhấn nút ✕ góc phải hoặc phím [H] để hiện lại)');
    }
  }

  private bindEvents(): void {
    this.restoreHudBtn = document.getElementById('btn-restore-hud');
    if (this.restoreHudBtn && this.restoreHudBtn.parentElement !== document.body) {
      document.body.appendChild(this.restoreHudBtn);
    }
    this.restoreHudBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setHudHidden(false, false);
    });

    // Ẩn/Hiện HUD in-game theo trạng thái vào thế giới
    eventBus.on('game:entered_world', (data?: any) => {
      this.setHudHidden(false, false);
      if (data?.character?.name) {
        this.hud.setPlayerName(data.character.name);
      }
      this.hud.update();
    });

    eventBus.on('ui:open_startup_flow', (step?: number) => {
      this.hudManuallyHidden = false;
      if (this.restoreHudBtn) {
        this.restoreHudBtn.classList.add('hidden');
        this.restoreHudBtn.style.display = 'none';
      }
      document.getElementById('in-game-hud-root')?.classList.add('hidden');
      this.startupFlow.open(step ?? 3);
    });
    eventBus.on('ui:banner', (msg: string) => {
      this.showBanner(msg);
    });

    eventBus.on('ui:close_all_modals', () => {
      if (this.hudManuallyHidden) {
        this.setHudHidden(false, false);
        return;
      }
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

    eventBus.on('ui:open_welfare_modal', () => {
      this.closeAllModals('welfare-modal');
    });

    eventBus.on('ui:open_quest_board', () => {
      this.closeAllModals('quest-board-modal');
    });

    eventBus.on('ui:toggle_hud_visibility', () => {
      this.setHudHidden(!this.hudManuallyHidden, true);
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
