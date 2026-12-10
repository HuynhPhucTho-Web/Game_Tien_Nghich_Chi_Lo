import * as THREE from 'three';
import { SceneManager } from '../gfx/SceneManager.js';
import { InputManager } from './InputManager.js';
import { eventBus } from './EventBus.js';

import { PlayerEntity } from '../entities/PlayerEntity.js';
import { MonsterEntity } from '../entities/MonsterEntity.js';
import { NPCEntity } from '../entities/NPCEntity.js';
import { ChestEntity } from '../entities/ChestEntity.js';
import { BotManager } from '../entities/BotManager.js';
import { EntityManager } from '../entities/EntityManager.js';
import { GameLoop } from '../engine/GameLoop.js';
import { GameStore } from '../bridge/GameStore.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { IslandDef, PortalDef } from '../world/contracts/MapTypes.js';

import { CombatSystem } from '../systems/CombatSystem.js';
import { CultivationSystem } from '../systems/CultivationSystem.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { InventorySystem, InventorySlot } from '../systems/InventorySystem.js';
import { NetworkClient } from '../systems/NetworkClient.js';

import { UIManager } from '../ui/UIManager.js';
import { TeaSeatDef } from '../data/archipelagoData.js';
import { TeaPavilionBuilder, PavilionChairSeat } from '../world/buildings/TeaPavilionBuilder.js';
import { HexPavilionBuilder } from '../world/buildings/HexPavilionBuilder.js';
import { DanDinhPalaceBuilder } from '../world/buildings/DanDinhPalaceBuilder.js';
import { TavernShopBuilder } from '../world/buildings/TavernShopBuilder.js';
import { STORY_NPCS } from '../data/npcData.js';
import { ItemDef } from '../data/itemData.js';
import { firebaseChat } from '../services/firebaseChatService.js';
import { firebaseNotification } from '../services/firebaseNotificationService.js';
import { firebaseCharacter, CharacterDef, resolveCharacterAvatar } from '../services/firebaseCharacterService.js';
import { firebaseAuth } from '../services/firebaseAuthService.js';

export class GameEngine {
  public sceneManager: SceneManager;
  public inputManager: InputManager;
  public gameLoop = new GameLoop();
  public player: PlayerEntity;
  public entityManager: EntityManager;
  public botManager: BotManager;

  public get monsters(): MonsterEntity[] {
    return this.entityManager.monsters;
  }
  public get npcs(): NPCEntity[] {
    return this.entityManager.npcs;
  }
  public get chests(): ChestEntity[] {
    return this.entityManager.chests;
  }

  public combatSystem: CombatSystem;
  public cultivationSystem: CultivationSystem;
  public questSystem: QuestSystem;
  public inventorySystem: InventorySystem;
  public networkClient: NetworkClient;
  public uiManager: UIManager;

  public currentCharacterId: string | null = null;
  public currentUserId: string | null = null;
  public isWorldInitialized = false;
  private worldLoadPromise: Promise<void> | null = null;
  public isInWorld = false;
  private autoSaveTimer: any = null;
  private elapsedTime = 0;
  public playerName = localStorage.getItem('player_name') || 'Vương Lâm';
  private isJumping = false;
  private isDescending = false;
  public targetSeatToSit: TeaSeatDef | null = null;
  private activeSeatedChair: { seat: PavilionChairSeat; sidePos: { x: number; z: number } } | null = null;
  private chairSitSequence:
    | { phase: 'to_side'; seat: PavilionChairSeat; sidePos: { x: number; z: number } }
    | { phase: 'pulling_chair'; seat: PavilionChairSeat; sidePos: { x: number; z: number }; waitTimer: number }
    | { phase: 'entering_seat'; seat: PavilionChairSeat; sidePos: { x: number; z: number }; timer: number }
    | { phase: 'standing_up'; seat: PavilionChairSeat; sidePos: { x: number; z: number } }
    | { phase: 'stepping_aside'; seat: PavilionChairSeat; sidePos: { x: number; z: number }; timer: number }
    | null = null;
  private lastNearbyChairId: string | null = null;
  private wasNearDanDinhDoor = false;
  private lastDanDinhDoorOpen = false;
  private wasNearTavernDoor = false;
  private lastTavernDoorOpen = false;
  private teaCultivationTimer = 0;
  private readonly camTargetPos = new THREE.Vector3();

  constructor(container: HTMLElement) {
    this.sceneManager = new SceneManager(container);
    this.inputManager = new InputManager(this.sceneManager.renderer.domElement, this.sceneManager.camera);

    this.player = new PlayerEntity(this.sceneManager.scene);
    this.entityManager = new EntityManager(this.sceneManager.scene);
    this.player.setObstacleProvider(() => this.entityManager.getObstacleCircles());
    this.player.setWorldObstacleProvider(() => this.sceneManager.getNearbyPlayerObstacles(this.player.pos, 16));
    this.botManager = new BotManager(this.sceneManager.scene, 60);

    // Systems
    this.combatSystem = new CombatSystem(this.sceneManager.scene);
    this.cultivationSystem = new CultivationSystem(this.sceneManager.scene);
    this.questSystem = new QuestSystem();
    this.inventorySystem = new InventorySystem();
    this.networkClient = new NetworkClient();

    // UI
    this.uiManager = new UIManager(
      this.cultivationSystem,
      this.questSystem,
      this.inventorySystem,
      this.sceneManager,
      this.botManager,
      this
    );

    // Khôi phục nhân vật active từ cache nếu có
    const savedCharStr = localStorage.getItem('current_active_char');
    if (savedCharStr) {
      try {
        const savedChar = JSON.parse(savedCharStr);
        if (savedChar) {
          this.applyCharacter(savedChar);
        }
      } catch {}
    }

    // Chỉ lắng nghe thông báo toàn server khi khởi tạo
    firebaseNotification.subscribeNotifications();

    this.bindEvents();
    this.initAutoSaveListeners();

    eventBus.on('game:character_selected', (char: any) => {
      if (char) {
        this.applyCharacter(char);
      }
    });

    eventBus.on('game:entered_world', async (data: { character: any; server: any }) => {
      this.isInWorld = true;

      // 1. Đảm bảo thế giới 3D đã được nạp xong và khởi tạo
      if (!this.isWorldInitialized) {
        await this.loadWorldAsync((pct, msg) => {
          console.log(`[GameEngine] Đang nạp thế giới 3D: ${pct}% - ${msg}`);
        });
      }

      // 2. Kích hoạt Realtime Chat thế giới sau khi đã đăng nhập và vào game
      firebaseChat.subscribeChat();

      // 3. Kết nối Socket.IO máy chủ nhiều người chơi
      this.networkClient.connect();

      // 4. Kích hoạt AutoSave khi đã vào game
      this.startAutoSave();

      if (data.character) {
        this.applyCharacter(data.character);
        this.uiManager.showBanner(`💾 Đã đồng bộ tiến trình: [${this.playerName}] • Tầng ${this.cultivationSystem.realmIndex} • ${this.questSystem.getCurrentQuest().title}`);
      }
      this.currentUserId = data.character?.userId || firebaseAuth.currentUser?.id || this.currentUserId;
      this.networkClient.joinWorld(this.playerName, {
        x: this.player.pos.x,
        y: this.player.pos.y,
        z: this.player.pos.z,
        yaw: this.player.yaw,
        isFlying: this.player.isFlying,
        mapId: this.sceneManager.mapManager.getCurrentMapId(),
        skinTexture: this.player.selectedSkinTexture,
        action: this.player.currentActionName || 'Idle1',
        userId: this.currentUserId || undefined,
        characterId: data.character?.id || this.currentCharacterId || undefined,
      });
    });

    eventBus.on('network:world_init', (data: any) => {
      if (Array.isArray(data?.players)) {
        this.botManager.syncRemotePlayers(
          data.players,
          data.selfId || this.networkClient.selfId,
          this.currentUserId || undefined,
          this.currentCharacterId || undefined
        );
      }
    });

    eventBus.on('network:sync_players', (players: any[]) => {
      if (Array.isArray(players)) {
        this.botManager.syncRemotePlayers(
          players,
          this.networkClient.selfId,
          this.currentUserId || undefined,
          this.currentCharacterId || undefined
        );
      }
    });

    eventBus.on('network:player_left', (playerId: string) => {
      if (playerId) {
        this.botManager.removeRemotePlayer(playerId);
      }
    });

    eventBus.on('network:remote_skill', (packet: any) => {
      const pid = packet?.playerId || packet?.id;
      if (pid && typeof packet?.skillId === 'number') {
        this.botManager.triggerRemoteSkill(pid, packet.skillId);
      }
    });

    eventBus.on('game:left_world', () => {
      this.isInWorld = false;
      this.stopAutoSave();
      this.networkClient.disconnect();
      this.botManager.clearRemotePlayers();
    });
  }

  /**
   * Khôi phục toàn bộ tiến trình nhân vật vào GameEngine và các hệ thống
   */
  public applyCharacter(char: any): void {
    if (!char) return;
    this.currentCharacterId = char.id || this.currentCharacterId || null;
    this.currentUserId = char.userId || firebaseAuth.currentUser?.id || this.currentUserId;
    this.player.setSkinTexture(char.skinTexture || 'texture1');
    this.uiManager.hud.setPlayerAvatar(resolveCharacterAvatar(char, firebaseAuth.currentUser));
    if (char.name) {
      this.playerName = char.name;
      localStorage.setItem('player_name', char.name);
      this.uiManager.hud.setPlayerName(char.name);
      eventBus.emit('player:rename', char.name);
    }

    // 1. Cập nhật cảnh giới tu tiên
    if (char.realmIndex !== undefined) this.cultivationSystem.realmIndex = char.realmIndex;
    if (char.tuViExp !== undefined) this.cultivationSystem.tuViExp = char.tuViExp;
    if (char.comprehension !== undefined) this.cultivationSystem.comprehension = char.comprehension;
    if (char.ancientGodStars !== undefined) this.cultivationSystem.ancientGodStars = char.ancientGodStars;
    if (char.lifespanRemaining !== undefined) this.cultivationSystem.lifespanRemaining = char.lifespanRemaining;
    if (char.lifespanMax !== undefined) this.cultivationSystem.lifespanMax = char.lifespanMax;
    this.cultivationSystem.recalculateStats(true);

    // 2. Cập nhật tiến trình cốt truyện
    const qIdx = char.storyProgress?.questIndex ?? char.questIndex ?? 0;
    const qProg = char.storyProgress?.questProgress ?? char.questProgress ?? 0;
    this.questSystem.questIndex = qIdx;
    this.questSystem.questProgress = qProg;
    eventBus.emit('quest:updated');

    // 3. Cập nhật linh thạch & túi đồ
    if (char.spiritStones !== undefined) {
      this.inventorySystem.spiritStones = char.spiritStones;
    }
    if (char.inventory && Array.isArray(char.inventory) && char.inventory.length > 0) {
      this.inventorySystem.slots = new Array(24).fill(null);
      char.inventory.forEach((itemData: any) => {
        const id = itemData.itemId || itemData.id;
        const cnt = itemData.count || 1;
        if (id) this.inventorySystem.addItem(id, cnt);
      });
    }
    eventBus.emit('inventory:updated');

    // 4. Khôi phục vị trí nhân vật trong không gian 3D
    if (char.position && typeof char.position.x === 'number' && char.position.y > -50) {
      this.player.pos.set(char.position.x, char.position.y, char.position.z);
      if (char.position.yaw !== undefined) this.player.yaw = char.position.yaw;
    } else if (qIdx === 0) {
      // Khởi đầu cốt truyện: Người chơi xuất hiện trước cổng Nghênh Tiên Sơn Môn
      this.player.pos.set(0, -3.22, 62.0);
      this.player.yaw = Math.PI;
      this.sceneManager.cameraController.camYaw = Math.PI * 2;
    }

    // Lưu cache đồng bộ
    localStorage.setItem('current_active_char', JSON.stringify({ ...char, id: this.currentCharacterId }));
    this.uiManager.hud.updateFlightPill(this.player.isFlying, this.player.isSitting, this.canPlayerFly().allowed);
    this.uiManager.hud.update();
  }

  /**
   * Kiểm tra xem nhân vật đã đủ tư cách Ngự Kiếm Phi Hành hay chưa:
   * Tân thủ mới nhập môn (Chương 1: questIndex < 3) và chưa đạt Ngưng Khí Tầng 3 thì chỉ có thể chạy bộ.
   * Phải hoàn thành Khảo Hạch Nhập Môn (tiến vào Quảng Trường Tụ Linh) hoặc đạt Ngưng Khí Tầng 3 mới nhận kiếm và học bay.
   */
  public canPlayerFly(): { allowed: boolean; reason: string } {
    if (this.player.isSitting || this.player.isTransitioningSit) {
      return { allowed: false, reason: 'Đang tọa thiền, hãy nhấn [X] để đứng dậy trước!' };
    }
    const hasPassedIntro = this.questSystem.questIndex >= 3;
    const hasEnoughRealm = this.cultivationSystem.realmIndex >= 3;

    if (!hasPassedIntro && !hasEnoughRealm) {
      return {
        allowed: false,
        reason: 'Tân thủ mới nhập môn chưa nhận kiếm và chưa ngưng khí! Hãy hoàn thành Khảo Hạch Nhập Môn (Chương 1) hoặc đạt Ngưng Khí Tầng 3 để Ngự Kiếm Phi Hành!'
      };
    }
    return { allowed: true, reason: '' };
  }

  /**
   * Lưu toàn bộ tiến trình nhân vật hiện tại lên Cloud Firestore & LocalStorage
   */
  /**
   * Nạp thế giới 3D, vật liệu PBR, cây cối và mô hình nhân vật bất đồng bộ theo tiến trình
   */
  public async loadWorldAsync(onProgress: (percent: number, text: string) => void): Promise<void> {
    if (this.isWorldInitialized) {
      onProgress(100, 'Thế giới đã sẵn sàng!');
      return;
    }
    if (this.worldLoadPromise) {
      return this.worldLoadPromise;
    }

    this.worldLoadPromise = (async () => {
      try {
        onProgress(10, 'Đang khởi tạo không gian & ánh sáng Tiên Giới...');
        await this.sceneManager.buildWorldAsync((pct, msg) => {
          onProgress(Math.round(10 + pct * 0.55), msg); // 10% -> 65%
        });

        onProgress(70, 'Đang nạp mô hình Đạo Thân 3D & 9 bộ võ học...');
        await this.player.load3DCharacter();

        onProgress(90, 'Đang đồng bộ Thực thể Bản Đồ, NPC Cốt Truyện & Bots...');
        if (this.sceneManager.mapManager.currentMap) {
          this.entityManager.spawnForMap(this.sceneManager.mapManager.currentMap);
          this.botManager.rebuildBots(0);
        }
        await new Promise(r => setTimeout(r, 40));

        this.isWorldInitialized = true;
        onProgress(100, 'Nhập thế tu chân thành công!');
      } finally {
        this.worldLoadPromise = null;
      }
    })();

    return this.worldLoadPromise;
  }

  public saveCurrentProgress(immediate = false): void {
    if (!this.isInWorld || !this.currentCharacterId) return;
    if (!this.currentCharacterId) {
      try {
        const saved = localStorage.getItem('current_active_char');
        if (saved) {
          const obj = JSON.parse(saved);
          if (obj && obj.id) this.currentCharacterId = obj.id;
        }
      } catch {}
    }

    const updates: Partial<CharacterDef> = {
      name: this.playerName,
      skinTexture: this.player.selectedSkinTexture,
      realmIndex: this.cultivationSystem.realmIndex,
      tuViExp: this.cultivationSystem.tuViExp,
      comprehension: this.cultivationSystem.comprehension,
      ancientGodStars: this.cultivationSystem.ancientGodStars,
      lifespanRemaining: this.cultivationSystem.lifespanRemaining,
      lifespanMax: this.cultivationSystem.lifespanMax,
      questIndex: this.questSystem.questIndex,
      questProgress: this.questSystem.questProgress,
      spiritStones: this.inventorySystem.spiritStones,
      inventory: this.inventorySystem.slots
        .filter((s): s is InventorySlot => s !== null)
        .map(s => ({ itemId: s.item.id, count: s.count, slotIndex: s.slotIndex })),
      position: {
        x: Number(this.player.pos.x.toFixed(2)),
        y: Number(this.player.pos.y.toFixed(2)),
        z: Number(this.player.pos.z.toFixed(2)),
        yaw: Number(this.player.yaw.toFixed(2))
      },
      updatedAt: Date.now()
    };

    if (this.currentCharacterId) {
      if (immediate) {
        firebaseCharacter.saveProgressImmediate(this.currentCharacterId, updates);
      } else {
        firebaseCharacter.saveProgressDebounced(this.currentCharacterId, updates);
      }
    } else {
      firebaseCharacter.updateLocalCache('offline_active', updates);
    }
  }

  /**
   * Khởi tạo cơ chế tự động lưu (Auto-Save) định kỳ và theo sự kiện
   */
  public startAutoSave(): void {
    if (this.autoSaveTimer) clearInterval(this.autoSaveTimer);
    this.autoSaveTimer = setInterval(() => {
      if (this.isInWorld) {
        this.saveCurrentProgress(false);
      }
    }, 15000);
  }

  public stopAutoSave(): void {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
  }

  private initAutoSaveListeners(): void {
    // Tự động lưu tức thì khi đóng tab hoặc reload trình duyệt
    window.addEventListener('beforeunload', () => {
      if (this.isInWorld) this.saveCurrentProgress(true);
    });
    window.addEventListener('pagehide', () => {
      if (this.isInWorld) this.saveCurrentProgress(true);
    });

    // Lắng nghe các sự kiện thay đổi tiến trình quan trọng
    eventBus.on('quest:completed', () => {
      this.saveCurrentProgress(true);
      if (this.questSystem.questIndex === 3) {
        this.uiManager.showBanner('✨ [Ngự Kiếm Xuất Khiếu] Chúc mừng đạo hữu đã chính thức nhập môn & nhận Phi Kiếm! Hãy nhấn [F] để Ngự Kiếm Phi Hành lướt gió cưỡi mây!');
      }
      this.uiManager.hud.updateFlightPill(this.player.isFlying, this.player.isSitting, this.canPlayerFly().allowed);
    });
    eventBus.on('quest:updated', () => {
      this.saveCurrentProgress(false);
      this.uiManager.hud.updateFlightPill(this.player.isFlying, this.player.isSitting, this.canPlayerFly().allowed);
    });
    eventBus.on('inventory:updated', () => this.saveCurrentProgress(false));
    eventBus.on('cultivation:stats_changed', () => this.saveCurrentProgress(false));
    eventBus.on('player:breakthrough', () => this.saveCurrentProgress(true));
  }

  private bindEvents(): void {
    eventBus.on('player:cast_attack', () => {
      if (this.player.isSitting || this.player.isTransitioningSit) {
        this.uiManager.showBanner('🍵 Đang tọa đàm thưởng trà! Hãy nhấn [X] hoặc di chuyển để đứng dậy.');
        return;
      }
      this.player.playAttack();
      this.player.lastSlashTime = this.elapsedTime;
      this.combatSystem.castBasicAttack(this.player.pos, this.player.yaw, this.monsters);
      this.networkClient.sendSkillCast(0, this.player.pos, this.player.yaw);
    });

    eventBus.on('player:cast_skill', (slot: number) => {
      if (slot !== 4) {
        if (this.player.isSitting || this.player.isTransitioningSit) {
          this.uiManager.showBanner('🍵 Đang tọa đàm thưởng trà! Hãy nhấn [X] hoặc di chuyển để đứng dậy.');
          return;
        }
      }
      const res = this.combatSystem.castSkill(
        slot,
        this.player.pos,
        this.player.yaw,
        this.monsters,
        this.cultivationSystem.mp,
        (x, z) => TerrainService.getWalkableSurfaceHeight(x, z)
      );

      if (res.casted) {
        if (slot !== 4) {
          this.player.playSkill(slot);
        }
        if (res.costMp > 0) this.cultivationSystem.mp -= res.costMp;
        if (res.shieldAdded) {
          this.cultivationSystem.shield = Math.min(this.cultivationSystem.maxShield, this.cultivationSystem.shield + res.shieldAdded);
          this.player.shieldUntil = performance.now() + 8000;
        }
        if (res.healHp) {
          this.cultivationSystem.hp = Math.min(this.cultivationSystem.maxHp, this.cultivationSystem.hp + res.healHp);
          this.uiManager.worldOverlay.spawnFloatingDamage(
            this.player.pos.clone().add(new THREE.Vector3(0, 2.4, 0)),
            `+${res.shieldAdded} Shield • +${res.healHp} HP`,
            '#4ade80',
            this.sceneManager.camera
          );
        }
        if (res.banner) this.uiManager.showBanner(res.banner);
        this.uiManager.hud.update();
        this.networkClient.sendSkillCast(slot, this.player.pos, this.player.yaw);
      } else if (res.banner) {
        this.uiManager.showBanner(res.banner);
      }
    });

    eventBus.on('player:toggle_flight', () => {
      const check = this.canPlayerFly();
      if (!check.allowed) {
        this.uiManager.showBanner(`🚫 ${check.reason}`);
        this.uiManager.hud.updateFlightPill(false, this.player.isSitting, false);
        return;
      }

      this.player.toggleFlight();
      this.uiManager.hud.updateFlightPill(this.player.isFlying, this.player.isSitting, true);
    });

    eventBus.on('player:toggle_sit', () => {
      if (this.player.isSitting) {
        this.beginStandFromChair();
      } else if (this.chairSitSequence) {
        if (this.chairSitSequence.phase === 'to_side' || this.chairSitSequence.phase === 'pulling_chair' || this.chairSitSequence.phase === 'entering_seat') {
          this.chairSitSequence = null;
          this.player.moveTarget = null;
          this.releaseAllPavilionChairs();
        }
      } else {
        const chair = this.getNearestPavilionChair(this.player.pos.x, this.player.pos.z, 1.8);
        if (chair) {
          this.beginSitOnChair(chair);
        } else {
          this.player.sitDown(null);
        }
      }
      const isActivelySitting = this.player.isSitting && this.player.currentActionName !== 'SitToStand';
      this.uiManager.hud.updateFlightPill(this.player.isFlying, isActivelySitting, this.canPlayerFly().allowed);
    });

    eventBus.on('player:sit_state_change', (isSitting: boolean) => {
      this.uiManager.hud.updateFlightPill(this.player.isFlying, isSitting, this.canPlayerFly().allowed);
    });

    eventBus.on('player:toggle_phap_bao', () => {
      this.player.phapBaoActive = !this.player.phapBaoActive;
      this.uiManager.showBanner(this.player.phapBaoActive ? 'Tế xuất Pháp Bảo Phi Kiếm Hộ Thể!' : 'Đã thu hồi Pháp Bảo');
    });

    eventBus.on('player:jump_start', () => {
      this.isJumping = true;
      if (!this.player.isFlying && this.player.isGrounded) {
        this.player.vel.y = 8.2;
        this.player.isGrounded = false;
      }
    });
    eventBus.on('player:jump_end', () => {
      this.isJumping = false;
    });

    eventBus.on('player:descend_start', () => {
      this.isDescending = true;
    });
    eventBus.on('player:descend_end', () => {
      this.isDescending = false;
    });
    eventBus.on('player:flight_state', (flying: boolean) => {
      if (!flying) {
        this.isDescending = false;
        this.isJumping = false;
      }
    });
    window.addEventListener('blur', () => {
      this.isDescending = false;
      this.isJumping = false;
    });

    eventBus.on('player:teleport', (isl: IslandDef) => {
      this.chairSitSequence = null;
      this.activeSeatedChair = null;
      this.releaseAllPavilionChairs();
      const tx = isl.teleX !== undefined ? isl.teleX : isl.x;
      const tz = isl.teleZ !== undefined ? isl.teleZ : isl.z;
      const ty = TerrainService.getWalkableSurfaceHeight(tx, tz);
      this.player.pos.set(tx, ty > -50 ? ty + 0.1 : isl.y + 0.5, tz);
      this.player.vel.set(0, 0, 0);
      this.player.moveTarget = null;
      this.player.yaw = Math.atan2(isl.x - tx, isl.z - tz);
      this.player.trailNodes.forEach(n => n.copy(this.player.pos));
      this.uiManager.showBanner(`Truyền Tống Trận ✦ ${isl.name}`);
      this.uiManager.chat.appendMessage('Truyền Tống Trận', `Đã dịch chuyển tức thời tới [${isl.name}]!`, true);
    });

    eventBus.on('map:request_switch', (req: { mapId: string; spawnId?: string }) => {
      this.switchMap(req.mapId, req.spawnId);
    });

    eventBus.on('player:interact_npc', () => {
      // Ưu tiên kiểm tra Cổng Dịch Chuyển nếu đang đứng trong phạm vi Truyền Tống Trận
      const activatedPortal = this.sceneManager.mapManager.portalSystem.interactNearby(
        this.cultivationSystem.realmIndex,
        (portal: PortalDef) => {
          this.switchMap(portal.targetMapId, portal.targetSpawnId);
        }
      );
      if (activatedPortal) return;

      if (DanDinhPalaceBuilder.isNearDoor(this.player.pos)) {
        eventBus.emit('palace:toggle_door');
        return;
      }
      if (TavernShopBuilder.isNearDoor(this.player.pos)) {
        eventBus.emit('tavern:toggle_door');
        return;
      }

      // Tìm NPC gần nhất trong bản đồ hiện tại
      let nearestNpc: NPCEntity | null = null;
      let nearestDist = Infinity;
      for (const npc of this.npcs) {
        const d = Math.hypot(npc.def.x - this.player.pos.x, npc.def.z - this.player.pos.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestNpc = npc;
        }
      }
      if (nearestNpc && nearestDist <= 14.0) {
        eventBus.emit('ui:open_npc_dialog', nearestNpc.def);
      } else {
        eventBus.emit('player:autopath_quest');
      }
    });

    eventBus.on('palace:toggle_door', () => {
      const opened = DanDinhPalaceBuilder.toggleDoor();
      this.lastDanDinhDoorOpen = opened;
      if (this.wasNearDanDinhDoor) {
        GameStore.update({ nearbyDoor: { open: opened, label: 'Tiên Cung', target: 'palace' } });
      }
      this.uiManager.showBanner(opened ? '🚪 Đã mở cửa Tiên Cung!' : '🚪 Đã đóng cửa Tiên Cung!');
    });

    eventBus.on('tavern:toggle_door', () => {
      const opened = TavernShopBuilder.toggleDoor();
      this.lastTavernDoorOpen = opened;
      if (this.wasNearTavernDoor) {
        GameStore.update({ nearbyDoor: { open: opened, label: 'Tửu Quán', target: 'tavern' } });
      }
      this.uiManager.showBanner(opened ? '🚪 Đã mở cửa Tửu Quán!' : '🚪 Đã đóng cửa Tửu Quán!');
    });

    eventBus.on('player:autopath_quest', () => {
      const q = this.questSystem.getCurrentQuest();
      if (!q) return;
      const targetX = q.targetPos.x;
      const targetZ = q.targetPos.z + 2.2;
      const dist = Math.hypot(targetX - this.player.pos.x, targetZ - this.player.pos.z);

      // Quay mặt nhân vật và camera thẳng tới mục tiêu nhiệm vụ
      const targetAngle = Math.atan2(targetX - this.player.pos.x, targetZ - this.player.pos.z);
      this.player.yaw = targetAngle;
      this.sceneManager.cameraController.camYaw = targetAngle + Math.PI;

      if (dist > 55) {
        this.player.pos.set(targetX, q.targetPos.y + 0.25, targetZ);
        this.player.vel.set(0, 0, 0);
        this.uiManager.showBanner(`✨ Ngự phong truyền tống tới [${q.title}]!`);
      } else {
        const targetNpc = STORY_NPCS.find(n => n.id === q.targetNpcId);
        const targetName = targetNpc ? targetNpc.name : 'Mục tiêu';
        this.player.moveTarget = { x: targetX, z: targetZ };
        this.uiManager.showBanner(`🧭 Đang tự động tiến bước về phía [${targetName}] (${Math.round(dist)}m)...`);
      }
    });

    eventBus.on('player:breakthrough', () => {
      const res = this.cultivationSystem.attemptBreakthrough(this.player.pos);
      this.uiManager.showBanner(res.message);
      if (res.success) {
        this.uiManager.chat.appendMessage('Thiên Đạo Hồng Chung', `Chúc mừng đạo hữu [${this.playerName}] nghịch thiên độ kiếp thành công!`, true);
        if (this.cultivationSystem.realmIndex >= 3 && this.questSystem.questIndex < 3) {
          this.uiManager.showBanner('✨ [Ngự Kiếm Xuất Khiếu] Đạt Ngưng Khí Tầng 3! Kinh mạch thông suốt, đã mở khóa Ngự Kiếm Phi Hành [F]!');
        }
      }
      this.uiManager.hud.updateFlightPill(this.player.isFlying, this.player.isSitting, this.canPlayerFly().allowed);
      this.uiManager.hud.update();
    });

    eventBus.on('player:divine_sense', () => {
      if (this.cultivationSystem.mp < 25) {
        this.uiManager.showBanner('Không đủ Linh Lực để phóng Thần Thức!');
        return;
      }
      this.cultivationSystem.mp -= 25;
      const nearNpc = this.questSystem.getNearestNpc(this.player.pos);
      this.cultivationSystem.gainExp(40, 5, this.player.pos);
      this.uiManager.showBanner(`👁️ Thần Thức (${this.cultivationSystem.divineSenseRange}m): Phát hiện [${nearNpc ? nearNpc.npc.name : 'Vô Danh'}] cách ${Math.round(nearNpc ? nearNpc.distance : 0)}m!`);
    });

    eventBus.on('player:toggle_scenic_stream', () => {
      const camCtrl = this.sceneManager.cameraController;
      if (camCtrl.currentMode === 'scenic_stream') {
        camCtrl.setMode('classic_rpg', true);
        this.uiManager.showBanner('🧘 Trở về góc nhìn Tiêu chuẩn');
      } else {
        // Teleport nhân vật đến lối vào bậc thềm Đình Đào Hoa Thủy Tạ ngắm toàn cảnh suối tiên & bàn trà
        const ty = TerrainService.getWalkableSurfaceHeight(-59.0, 42.8);
        this.player.pos.set(-59.0, ty > -50 ? ty : -1.74, 42.8);
        this.player.vel.set(0, 0, 0);
        this.player.moveTarget = null;
        this.player.yaw = -Math.PI * 0.95; // Quay mặt về phía đình và bàn trà suối tiên
        camCtrl.setMode('scenic_stream', true);
        camCtrl.camYaw = -2.85;
        camCtrl.camPitch = 0.28;
        this.uiManager.showBanner('🌿 Suối Tiên Cỏ Biếc: Thảm cỏ bồng bềnh tiên cảnh rực rỡ ngàn hoa!');
        this.uiManager.chat.appendMessage('Tiên Cảnh', 'Đã đến bờ Suối Tiên. Thảm cỏ xanh mướt đan xen ngàn hoa thơm ngát rập rờn trong gió!', true);
      }
    });

    eventBus.on('combat:monster_killed', (m: MonsterEntity) => {
      this.inventorySystem.spiritStones += 60;
      this.cultivationSystem.gainExp(260, 8, this.player.pos);
      this.questSystem.checkMonsterKillQuest();
      this.uiManager.chat.appendMessage('Hệ thống', `Đạo hữu [${this.playerName}] trấn áp ${m.name}, nhận +260 Tu Vi & +60 Linh Thạch!`, true);
      this.uiManager.hud.update();
      this.uiManager.questTracker.update();
      this.networkClient.sendMonsterDamage(m.id, 9999);
    });

    eventBus.on('quest:completed', (q: any) => {
      this.inventorySystem.spiritStones += q.rewardStones;
      this.cultivationSystem.gainExp(q.rewardExp, q.rewardComp, this.player.pos);
      this.uiManager.chat.appendMessage('Cốt Truyện', `Hoàn thành [${q.title}]! Thưởng +${q.rewardExp} Tu Vi, +${q.rewardComp} Ngộ Đạo, +${q.rewardStones} Linh Thạch!`, true);
      this.uiManager.showBanner(`Hoàn thành: ${q.title} (+${q.rewardExp} Tu Vi)`);
      this.uiManager.hud.update();
      this.uiManager.questTracker.update();
    });

    eventBus.on('inventory:item_used', (item: ItemDef) => {
      if (item.effect.tuVi) this.cultivationSystem.gainExp(item.effect.tuVi, item.effect.comprehension || 0, this.player.pos);
      if (item.effect.hp) this.cultivationSystem.hp = Math.min(this.cultivationSystem.maxHp, this.cultivationSystem.hp + item.effect.hp);
      if (item.effect.mp) this.cultivationSystem.mp = Math.min(this.cultivationSystem.maxMp, this.cultivationSystem.mp + item.effect.mp);
      if (item.effect.shield) this.cultivationSystem.shield = Math.min(this.cultivationSystem.maxShield, this.cultivationSystem.shield + item.effect.shield);
      if (item.effect.lifespan) this.cultivationSystem.lifespanRemaining = Math.min(this.cultivationSystem.lifespanMax, this.cultivationSystem.lifespanRemaining + item.effect.lifespan);
      this.uiManager.hud.update();
    });

    eventBus.on('chat:send', (text: string) => {
      firebaseChat.sendMessage(this.playerName, text);
      this.networkClient.sendChatMessage(this.playerName, text);
    });

    eventBus.on('player:rename', (name: string) => {
      if (!name) return;
      this.playerName = name;
      localStorage.setItem('player_name', name);
      this.uiManager.hud.setPlayerName(name);
      try {
        const cached = localStorage.getItem('current_active_char');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed) {
            parsed.name = name;
            localStorage.setItem('current_active_char', JSON.stringify(parsed));
          }
        }
      } catch {}

      // Lưu cập nhật vào Firebase Firestore cho nhân vật đang chơi
      this.saveCurrentProgress(true);
      this.networkClient.sendRename(name);
      // Không tự spam tin nhắn vào kênh chat thế giới khi load nhân vật
    });

    eventBus.on('input:raycast_click', ({ raycaster }) => {
      const doorMeshes = DanDinhPalaceBuilder.getDoorMeshes();
      if (doorMeshes.length > 0) {
        const doorHits = raycaster.intersectObjects(doorMeshes, false);
        if (doorHits.length > 0 && doorHits[0].distance <= 28.0) {
          if (DanDinhPalaceBuilder.isNearDoor(this.player.pos, 16.0)) {
            eventBus.emit('palace:toggle_door');
          } else {
            this.uiManager.showBanner('🚪 Hãy lại gần cửa Tiên Cung hơn để đóng/mở!');
          }
          return;
        }
      }

      const tavernDoorMeshes = TavernShopBuilder.getDoorMeshes();
      if (tavernDoorMeshes.length > 0) {
        const tHits = raycaster.intersectObjects(tavernDoorMeshes, false);
        if (tHits.length > 0 && tHits[0].distance <= 24.0) {
          if (TavernShopBuilder.isNearDoor(this.player.pos, 14.0)) {
            eventBus.emit('tavern:toggle_door');
          } else {
            this.uiManager.showBanner('🚪 Hãy lại gần cửa Tửu Quán hơn để đóng/mở!');
          }
          return;
        }
      }

      for (const rootObj of [TeaPavilionBuilder.getInteractiveRoot(), HexPavilionBuilder.getInteractiveRoot()]) {
        if (!rootObj) continue;
        const chairHits = raycaster.intersectObject(rootObj, true);
        for (let i = 0; i < chairHits.length; i++) {
          const chairId = chairHits[i].object.userData?.chairId as string | undefined;
          if (chairId) {
            const seat = this.getChairProvider(chairId).getChairById(chairId);
            if (seat && Math.hypot(this.player.pos.x - seat.x, this.player.pos.z - seat.z) < 14.0) {
              if (this.player.isSitting) {
                this.beginStandFromChair();
                return;
              }
              this.beginSitOnChair(seat);
              return;
            }
          }
        }
      }

      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.player.pos.y);
      const hit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(plane, hit)) {
        let clickedNpc: NPCEntity | null = null;
        this.npcs.forEach(n => {
          if (Math.hypot(hit.x - n.def.x, hit.z - n.def.z) < 3.4) clickedNpc = n;
        });
        if (clickedNpc && Math.hypot(this.player.pos.x - clickedNpc.def.x, this.player.pos.z - clickedNpc.def.z) < 12) {
          eventBus.emit('ui:open_npc_dialog', clickedNpc.def);
          return;
        }

        if (this.chairSitSequence && this.chairSitSequence.phase !== 'standing_up' && this.chairSitSequence.phase !== 'stepping_aside') {
          this.chairSitSequence = null;
          TeaPavilionBuilder.releaseAllChairs();
        }
        this.targetSeatToSit = null;
        this.player.moveTarget = { x: hit.x, z: hit.z };
      }
    });

    eventBus.on('combat:damage_float', (data: { pos: THREE.Vector3; text: string; color?: string }) => {
      this.uiManager.worldOverlay.spawnFloatingDamage(data.pos, data.text, data.color || '#fde047', this.sceneManager.camera);
    });

    eventBus.on('ui:show_banner', (msg: string) => {
      this.uiManager.showBanner(msg);
    });
  }

  public start(): void {
    // Chỉ nạp thế giới 3D khi người chơi bước vào game (qua StartupFlow / game:entered_world)
    // để tránh chặn main thread lúc mở trang gây LCP cao và INP chậm.
    this.gameLoop.start(
      (dt, elapsed) => {
        this.elapsedTime = elapsed;
        if (this.isInWorld) {
          if (this.isWorldInitialized) {
            this.tick(dt, elapsed);
          } else {
            this.sceneManager.rendererManager.render(this.sceneManager.scene, this.sceneManager.camera);
          }
        }
      },
      (stats) => {
        GameStore.update({
          fps: stats.fps,
          pingMs: stats.pingEstimateMs,
          drawCalls: stats.drawCalls,
        });
      },
      this.sceneManager.renderer
    );
  }

  /**
   * Kéo ghế ra trước khi nhân vật từ bên hông bước vào ngồi:
   * 1. Di chuyển tới bên hông ghế (nếu chưa đứng cạnh)
   * 2. Kéo ghế ra hoàn toàn trước khi nhân vật bước vào ghế
   * 3. Nhân vật bước vào đúng vị trí ghế rồi mới ngồi xuống (StandToSit)
   */
  private getChairProvider(chairId: string) {
    return chairId.startsWith('hex_pav_') ? HexPavilionBuilder : TeaPavilionBuilder;
  }

  private releaseAllPavilionChairs(): void {
    TeaPavilionBuilder.releaseAllChairs();
    HexPavilionBuilder.releaseAllChairs();
  }

  private getNearestPavilionChair(wx: number, wz: number, maxDist = 7.5): PavilionChairSeat | null {
    const c1 = TeaPavilionBuilder.getNearestChair(wx, wz, maxDist);
    const c2 = HexPavilionBuilder.getNearestChair(wx, wz, maxDist);
    if (!c1) return c2;
    if (!c2) return c1;
    const d1 = Math.hypot(wx - c1.x, wz - c1.z);
    const d2 = Math.hypot(wx - c2.x, wz - c2.z);
    return d1 <= d2 ? c1 : c2;
  }

  private beginSitOnChair(seat: PavilionChairSeat): void {
    this.targetSeatToSit = null;
    const provider = this.getChairProvider(seat.chairId);
    const sidePos = provider.getChairSidePos(seat.chairId, this.player.pos.x, this.player.pos.z) ?? {
      x: seat.x,
      z: seat.z,
    };
    const distToSide = Math.hypot(this.player.pos.x - sidePos.x, this.player.pos.z - sidePos.z);

    if (distToSide > 0.55) {
      this.chairSitSequence = { phase: 'to_side', seat, sidePos };
      this.player.moveTarget = { x: sidePos.x, z: sidePos.z, threshold: 0.22 };
      eventBus.emit('ui:show_banner', `🍵 Đang tiến tới bên cạnh [${seat.tableName}]...`);
    } else {
      provider.pullChair(seat.chairId, true);
      this.player.moveTarget = null;
      this.chairSitSequence = { phase: 'pulling_chair', seat, sidePos, waitTimer: 0 };
      eventBus.emit('ui:show_banner', `🍵 Đang kéo [${seat.tableName}] ra...`);
    }
  }

  /**
   * Đứng dậy khỏi ghế theo đúng trình tự:
   * 1. Đứng lên trước tại chỗ (SitToStand) trong khi ghế vẫn đang kéo ra
   * 2. Kéo/dịch nhân vật bước sang một bên của ghế
   * 3. Chỉ đẩy ghế trở lại bàn sau khi nhân vật đã bước ra khỏi ghế
   */
  private beginStandFromChair(): void {
    this.player.standUp();
    if (this.activeSeatedChair) {
      const { seat, sidePos } = this.activeSeatedChair;
      this.chairSitSequence = { phase: 'standing_up', seat, sidePos };
    }
  }

  /**
   * Chuyển đổi bản đồ bất đồng bộ qua Cổng Dịch Chuyển (giải phóng tài nguyên map cũ, nạp map mới)
   */
  public async switchMap(mapId: string, spawnId?: string): Promise<void> {
    this.gameLoop.pause();
    eventBus.emit('player:set_automove', false);
    this.uiManager.closeAllModals();
    GameStore.update({
      isTransitioningMap: true,
      transitionProgress: 0,
      transitionMessage: 'Đang khai mở Truyền Tống Trận...',
    });
    this.uiManager.startMapTransitionVideo();

    try {
      this.entityManager.clearMapEntities();
      const spawn = await this.sceneManager.switchMap(mapId, spawnId, (pct, msg) => {
        GameStore.update({ transitionProgress: pct, transitionMessage: msg });
      });

      const currentMap = this.sceneManager.mapManager.currentMap;
      if (currentMap) {
        this.entityManager.spawnForMap(currentMap);
        this.botManager.rebuildBots(0);
      }

      this.player.pos.set(spawn.x, spawn.y, spawn.z);
      this.player.vel.set(0, 0, 0);
      this.player.yaw = spawn.yaw;
      this.player.moveTarget = null;
      this.player.isGrounded = true;
      this.player.trailNodes.forEach(n => n.copy(this.player.pos));
      this.sceneManager.cameraController.camYaw = spawn.yaw + Math.PI;

      if (this.networkClient.isConnected) {
        this.networkClient.switchMap(mapId, {
          x: this.player.pos.x,
          y: this.player.pos.y,
          z: this.player.pos.z,
          yaw: this.player.yaw,
          isFlying: this.player.isFlying,
        });
      }

      this.gameLoop.resume();
      await this.uiManager.finishMapTransitionVideo();

      const mapTitle = currentMap?.name || mapId;
      this.uiManager.showBanner(`✦ Đã đặt chân tới [${mapTitle}]!`);
      this.uiManager.chat.appendMessage('Truyền Tống Trận', `Đã dịch chuyển sang [${mapTitle}]!`, true);
    } catch (err) {
      await this.uiManager.finishMapTransitionVideo();
      throw err;
    } finally {
      GameStore.update({ isTransitioningMap: false, transitionProgress: 100 });
      this.gameLoop.resume();
    }
  }

  private tick(dt: number, elapsed: number): void {
    const inputVec = this.inputManager.getMoveVector();
    const isJumpingNow = this.isJumping || this.inputManager.keys['Space'];
    const isDescendingNow = this.isDescending || !!(this.inputManager.keys['KeyC'] || this.inputManager.keys['ControlLeft'] || this.inputManager.keys['ControlRight']);
    const isShift = !!(this.inputManager.keys['ShiftLeft'] || this.inputManager.keys['ShiftRight']);
    const isFirstPerson = this.sceneManager.cameraController.isFirstPerson();
    this.player.isFirstPerson = isFirstPerson;
    this.player.body.visible = !this.sceneManager.cameraController.shouldHidePlayer();
    this.player.update(dt, elapsed, inputVec, this.sceneManager.cameraController.camYaw, isJumpingNow, isShift, isDescendingNow);

    // Nếu người chơi tự bấm WASD để đứng dậy khỏi ghế Trà Đình, giữ ghế kéo ra cho tới khi bước sang bên
    if (this.player.isSitting && this.player.currentActionName === 'SitToStand' && this.activeSeatedChair && !this.chairSitSequence) {
      this.chairSitSequence = {
        phase: 'standing_up',
        seat: this.activeSeatedChair.seat,
        sidePos: this.activeSeatedChair.sidePos,
      };
    }

    // Trình tự tương tác ghế Trà Đình (kéo ghế -> bước vào ngồi; đứng lên -> bước sang bên -> đẩy ghế lại)
    if (this.chairSitSequence) {
      const seq = this.chairSitSequence;
      if (seq.phase === 'to_side') {
        if (inputVec.x !== 0 || inputVec.z !== 0 || isJumpingNow) {
          this.chairSitSequence = null;
        } else {
          const dSide = Math.hypot(this.player.pos.x - seq.sidePos.x, this.player.pos.z - seq.sidePos.z);
          if (dSide <= 0.42) {
            this.player.moveTarget = null;
            this.getChairProvider(seq.seat.chairId).pullChair(seq.seat.chairId, true);
            this.chairSitSequence = { phase: 'pulling_chair', seat: seq.seat, sidePos: seq.sidePos, waitTimer: 0 };
            eventBus.emit('ui:show_banner', `🍵 Đang kéo [${seq.seat.tableName}] ra...`);
          }
        }
      } else if (seq.phase === 'pulling_chair') {
        if (inputVec.x !== 0 || inputVec.z !== 0 || isJumpingNow) {
          this.chairSitSequence = null;
          this.releaseAllPavilionChairs();
        } else {
          seq.waitTimer += dt;
          // Xoay nhẹ hướng về phía ghế trong lúc chờ kéo ghế ra
          const lookYaw = Math.atan2(seq.seat.x - this.player.pos.x, seq.seat.z - this.player.pos.z);
          let diffYaw = lookYaw - this.player.yaw;
          while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
          while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
          this.player.yaw += diffYaw * Math.min(1, dt * 8.0);

          if (this.getChairProvider(seq.seat.chairId).isChairPulledReady(seq.seat.chairId) || seq.waitTimer >= 0.72) {
            this.player.moveTarget = { x: seq.seat.x, z: seq.seat.z, threshold: 0.12 };
            this.chairSitSequence = { phase: 'entering_seat', seat: seq.seat, sidePos: seq.sidePos, timer: 0 };
          }
        }
      } else if (seq.phase === 'entering_seat') {
        if (inputVec.x !== 0 || inputVec.z !== 0 || isJumpingNow) {
          this.chairSitSequence = null;
          this.releaseAllPavilionChairs();
        } else {
          seq.timer += dt;
          const dSeat = Math.hypot(this.player.pos.x - seq.seat.x, this.player.pos.z - seq.seat.z);
          if (dSeat <= 0.24 || seq.timer >= 1.6) {
            this.activeSeatedChair = { seat: seq.seat, sidePos: seq.sidePos };
            this.chairSitSequence = null;
            this.player.moveTarget = null;
            this.player.sitDown(seq.seat);
          }
        }
      } else if (seq.phase === 'standing_up') {
        // Giữ ghế kéo ra nguyên vị trí trong suốt động tác SitToStand
        if (!this.player.isSitting) {
          this.player.moveTarget = { x: seq.sidePos.x, z: seq.sidePos.z, threshold: 0.14 };
          this.chairSitSequence = { phase: 'stepping_aside', seat: seq.seat, sidePos: seq.sidePos, timer: 0 };
        }
      } else if (seq.phase === 'stepping_aside') {
        seq.timer += dt;
        const dSide = Math.hypot(this.player.pos.x - seq.sidePos.x, this.player.pos.z - seq.sidePos.z);
        const dSeat = Math.hypot(this.player.pos.x - seq.seat.x, this.player.pos.z - seq.seat.z);
        if (dSide <= 0.24 || dSeat >= 1.15 || seq.timer >= 1.45) {
          this.releaseAllPavilionChairs();
          this.player.moveTarget = null;
          this.chairSitSequence = null;
          this.activeSeatedChair = null;
        }
      }
    }

    // Cập nhật gợi ý ngồi ghế Trà Đình / Đình Lục Giác khi đứng ngay cạnh ghế (<= 1.8m)
    const nearChair = (!this.player.isSitting && !this.player.isFlying && !this.chairSitSequence)
      ? this.getNearestPavilionChair(this.player.pos.x, this.player.pos.z, 1.8)
      : null;
    const nearChairId = nearChair?.id ?? null;
    if (nearChairId !== this.lastNearbyChairId) {
      this.lastNearbyChairId = nearChairId;
      GameStore.update({ nearbyChair: nearChair });
    }

    const nearDanDinhDoor = DanDinhPalaceBuilder.isNearDoor(this.player.pos, 6.0);
    const doorOpen = DanDinhPalaceBuilder.getDoorOpenState();
    const nearTavernDoor = TavernShopBuilder.isNearDoor(this.player.pos, 4.5);
    const tavernOpen = TavernShopBuilder.getDoorOpenState();

    if (
      nearDanDinhDoor !== this.wasNearDanDinhDoor ||
      (nearDanDinhDoor && doorOpen !== this.lastDanDinhDoorOpen) ||
      nearTavernDoor !== this.wasNearTavernDoor ||
      (nearTavernDoor && tavernOpen !== this.lastTavernDoorOpen)
    ) {
      this.wasNearDanDinhDoor = nearDanDinhDoor;
      this.lastDanDinhDoorOpen = doorOpen;
      this.wasNearTavernDoor = nearTavernDoor;
      this.lastTavernDoorOpen = tavernOpen;
      if (nearDanDinhDoor) {
        GameStore.update({ nearbyDoor: { open: doorOpen, label: 'Tiên Cung', target: 'palace' } });
      } else if (nearTavernDoor) {
        GameStore.update({ nearbyDoor: { open: tavernOpen, label: 'Tửu Quán', target: 'tavern' } });
      } else {
        GameStore.update({ nearbyDoor: null });
      }
    }

    // Hiệu quả Tọa Đàm Uống Trà / Tĩnh Tọa: Tốc độ hồi phục Linh Lực & Khí Huyết tăng gấp bội + ngộ đạo
    if (this.player.isSitting) {
      this.cultivationSystem.mp = Math.min(this.cultivationSystem.maxMp, this.cultivationSystem.mp + 32 * dt);
      this.cultivationSystem.hp = Math.min(this.cultivationSystem.maxHp, this.cultivationSystem.hp + 22 * dt);
      this.teaCultivationTimer += dt;
      if (this.teaCultivationTimer >= 3.0) {
        this.teaCultivationTimer = 0;
        this.cultivationSystem.gainExp(18, 0.5);
        eventBus.emit('combat:damage_float', {
          pos: new THREE.Vector3(this.player.pos.x, this.player.pos.y + 2.3, this.player.pos.z),
          text: '+Linh Khí Tĩnh Tọa',
          color: '#67e8f9'
        });
        this.uiManager.hud.update();
      }
    }

    // Hồi phục trong Trận Pháp Hoàng Kim của bản đồ hiện tại
    let inArray = false;
    const goldenArrays = this.sceneManager.mapManager.currentMap?.goldenArrays ?? [];
    for (let i = 0; i < goldenArrays.length; i++) {
      const arr = goldenArrays[i];
      if (Math.hypot(this.player.pos.x - arr.x, this.player.pos.z - arr.z) <= arr.radius && Math.abs(this.player.pos.y - arr.y) < 4.0) {
        inArray = true;
        break;
      }
    }
    this.cultivationSystem.mp = Math.min(this.cultivationSystem.maxMp, this.cultivationSystem.mp + (inArray ? 45 : 9) * dt);
    this.cultivationSystem.hp = Math.min(this.cultivationSystem.maxHp, this.cultivationSystem.hp + (inArray ? 35 : 5) * dt);
    if (inArray) {
      this.cultivationSystem.gainExp(18 * dt, 0.5 * dt);
    }

    // Cập nhật Thực thể bản đồ (Rương báu, Quái vật, NPCs) đồng bộ theo maxViewDistance
    const curQ = this.questSystem.getCurrentQuest();
    this.entityManager.update(
      elapsed,
      this.player.pos,
      curQ?.targetNpcId ?? null,
      (ch) => {
        this.inventorySystem.spiritStones += 300;
        this.cultivationSystem.mp = this.cultivationSystem.maxMp;
        this.uiManager.showBanner('Khám Phá Rương Báu Cổ: +300 Linh Thạch!');
        this.uiManager.worldOverlay.spawnFloatingDamage(
          new THREE.Vector3(ch.def.x, ch.def.y + 1.6, ch.def.z),
          '+300 Linh Thạch',
          '#fde047',
          this.sceneManager.camera
        );
        this.uiManager.hud.update();
      },
      this.sceneManager.maxViewDistance
    );

    // Kiểm tra Cổng Dịch Chuyển trên bản đồ hiện tại
    this.sceneManager.mapManager.portalSystem.update(elapsed, {
      playerPos: this.player.pos,
      playerRealmIndex: this.cultivationSystem.realmIndex,
      onEnterPortal: (portal) => {
        this.switchMap(portal.targetMapId, portal.targetSpawnId);
      },
    });

    this.botManager.update(dt, elapsed);
    this.combatSystem.update(dt, this.monsters);

    // Bám theo cao độ thực tế của nhân vật (kể cả khi leo bậc thang Đại Điện hay lên cao)
    this.camTargetPos.copy(this.player.pos);

    // Render 3D Scene
    this.sceneManager.render(dt, elapsed, this.camTargetPos, this.player.vel);

    // Cập nhật HUD & Minimap & Overlay
    this.uiManager.miniMap.render(
      this.player.pos,
      this.player.yaw,
      this.botManager.bots,
      this.monsters,
      this.npcs
    );
    this.uiManager.skillBar.updateCooldowns(this.combatSystem.cooldowns);
    this.uiManager.hud.update();

    const activeBubble = performance.now() < this.uiManager.chat.activeBubbleUntil ? this.uiManager.chat.activeBubbleText : '';
    this.uiManager.worldOverlay.render(
      this.sceneManager.camera,
      this.player.pos,
      this.playerName,
      this.cultivationSystem.hp,
      this.cultivationSystem.maxHp,
      activeBubble,
      this.botManager.bots,
      this.monsters,
      this.npcs,
      this.questSystem,
      isFirstPerson
    );

    // Network Sync
    if (this.networkClient.isConnected) {
      this.networkClient.sendMovement({
        x: this.player.pos.x,
        y: this.player.pos.y,
        z: this.player.pos.z,
        yaw: this.player.yaw,
        isFlying: this.player.isFlying,
        hp: this.cultivationSystem.hp,
        maxHp: this.cultivationSystem.maxHp,
        skinTexture: this.player.selectedSkinTexture,
        action: this.player.currentActionName || 'Idle1',
      });
    }
  }
}
