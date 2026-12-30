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
import { bowSoundFX } from './BowSoundFX.js';
import { magicAttackSoundFX } from './MagicAttackSoundFX.js';
import { flightWindSoundFX } from './FlightWindSoundFX.js';
import { QuarksVfxSystem } from './QuarksVfxSystem.js';
import { IslandDef, PortalDef } from '../world/contracts/MapTypes.js';

import { CombatSystem } from '../systems/CombatSystem.js';
import { CultivationSystem } from '../systems/CultivationSystem.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { InventorySystem, InventorySlot } from '../systems/InventorySystem.js';
import { DailyRewardSystem } from '../systems/DailyRewardSystem.js';
import { AchievementSystem } from '../systems/AchievementSystem.js';
import { LootDropSystem } from '../systems/LootDropSystem.js';
import { LootListComponent } from '../ui/LootListComponent.js';
import { QuestBoardSystem } from '../systems/QuestBoardSystem.js';
import { QuestBoardModalComponent } from '../ui/QuestBoardModalComponent.js';
import { HerbGatherSystem } from '../systems/HerbGatherSystem.js';
import { TribulationEffect } from '../gfx/TribulationEffect.js';
import { NetworkClient } from '../systems/NetworkClient.js';
import { SoundManager, type SFXType } from './SoundManager.js';

import { UIManager } from '../ui/UIManager.js';
import { BRIDGES, ISLANDS, WALKABLE_ROADS, TeaSeatDef } from '../data/archipelagoData.js';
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
import { EyelidBlinkOverlay } from '../ui/startup/EyelidBlinkOverlay.js';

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
  private quarksVfx: QuarksVfxSystem;
  public questSystem: QuestSystem;
  public inventorySystem: InventorySystem;
  public dailyRewardSystem: DailyRewardSystem;
  public achievementSystem: AchievementSystem;
  public lootDropSystem: LootDropSystem;
  public lootListComponent: LootListComponent;
  public questBoardSystem: QuestBoardSystem;
  public questBoardModal: QuestBoardModalComponent;
  public herbGatherSystem: HerbGatherSystem;
  private questBoardMesh: THREE.Group | null = null;
  private wasNearQuestBoard = false;
  private tribulationEffect: TribulationEffect;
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
  private wasNearShopKeeper = false;
  private teaCultivationTimer = 0;
  private isRespawning = false;
  private readonly camTargetPos = new THREE.Vector3();
  private readonly fpEyePosTmp = new THREE.Vector3();
  private readonly crosshairRay = new THREE.Raycaster();
  private readonly crosshairNdc = new THREE.Vector2(0, 0);
  private readonly crosshairAimPoint = new THREE.Vector3();

  private computeCrosshairAimPoint(maxDist = 60): THREE.Vector3 {
    const cam = this.sceneManager.camera;
    this.crosshairRay.setFromCamera(this.crosshairNdc, cam);
    const aliveMeshes = this.monsters.filter((m) => !m.isDead && m.mesh.visible).map((m) => m.mesh);
    const hits = aliveMeshes.length > 0 ? this.crosshairRay.intersectObjects(aliveMeshes, true) : [];
    if (hits.length > 0 && hits[0].distance <= maxDist) {
      this.crosshairAimPoint.copy(hits[0].point);
    } else {
      this.crosshairAimPoint.copy(this.crosshairRay.ray.origin).addScaledVector(this.crosshairRay.ray.direction, maxDist);
    }
    return this.crosshairAimPoint;
  }

  private async handlePlayerDeath(customReason?: string): Promise<void> {
    if (this.isRespawning) return;
    this.isRespawning = true;
    try {
      // Ngừng bay/di chuyển/khiên và chạy động tác gục ngã trước khi hồi sinh
      if (this.player.isFlying) {
        this.player.toggleFlight(false);
      }
      this.player.moveTarget = null;
      this.player.moveQueue = [];
      this.player.vel.set(0, 0, 0);

      if (!customReason) {
        const dyingMs = this.player.playDying();
        if (dyingMs > 0) {
          this.uiManager.showBanner('💀 Trọng thương! Đang gục ngã...');
          await new Promise((resolve) => setTimeout(resolve, dyingMs));
        }
      }

      // Giữ nguyên toàn bộ tu vi, ngộ đạo, túi đồ, nhiệm vụ & thành tựu; chỉ hồi phục sinh lực & đưa về Cổng Tiên Môn
      this.cultivationSystem.hp = this.cultivationSystem.maxHp;
      this.cultivationSystem.mp = this.cultivationSystem.maxMp;
      this.player.resetFromDeath();

      if (this.sceneManager.mapManager.getCurrentMapId() !== 'map_01_thien_ha') {
        await this.switchMap('map_01_thien_ha', 'south_gate');
      } else {
        this.player.pos.set(0, -3.22, 74.0);
        this.player.yaw = Math.PI;
        this.player.isGrounded = true;
        this.sceneManager.cameraController.camYaw = 0;
      }

      this.uiManager.hud.update();
      this.uiManager.showBanner(
        customReason || '💀 Trọng thương! Đã hồi sinh tại Nghênh Tiên Sơn Môn (giữ nguyên toàn bộ thành tựu & tu vi).'
      );
      this.uiManager.chat.appendMessage(
        'Thiên Đạo',
        customReason || 'Bạn đã trọng thương và được đưa về Nghênh Tiên Sơn Môn tĩnh dưỡng.',
        true
      );
    } finally {
      this.isRespawning = false;
    }
  }

  constructor(container: HTMLElement) {
    this.sceneManager = new SceneManager(container);
    this.inputManager = new InputManager(this.sceneManager.renderer.domElement, this.sceneManager.camera);

    this.player = new PlayerEntity(this.sceneManager.scene);
    this.entityManager = new EntityManager(this.sceneManager.scene);
    this.player.setObstacleProvider(() => this.entityManager.getObstacleCircles());
    this.player.setWorldObstacleProvider(() => this.sceneManager.getNearbyPlayerObstacles(this.player.pos, 16));
    this.player.canFlyProvider = () => this.canPlayerFly().allowed;
    this.botManager = new BotManager(this.sceneManager.scene, 60);

    // Systems
    this.combatSystem = new CombatSystem(this.sceneManager.scene);
    this.cultivationSystem = new CultivationSystem(this.sceneManager.scene);
    this.quarksVfx = new QuarksVfxSystem(this.sceneManager.scene);
    this.player.setQuarksVfx(this.quarksVfx);
    this.combatSystem.setQuarksVfx(this.quarksVfx);
    this.questSystem = new QuestSystem();
    this.inventorySystem = new InventorySystem();
    this.dailyRewardSystem = new DailyRewardSystem(this.inventorySystem, this.cultivationSystem);
    this.achievementSystem = new AchievementSystem(this.inventorySystem, this.cultivationSystem);
    this.lootDropSystem = new LootDropSystem(this.sceneManager.scene, this.inventorySystem);
    this.lootListComponent = new LootListComponent(this.lootDropSystem, () => this.player.pos);
    this.questBoardSystem = new QuestBoardSystem(this.inventorySystem, this.cultivationSystem);
    this.questBoardModal = new QuestBoardModalComponent(this.questBoardSystem);
    this.herbGatherSystem = new HerbGatherSystem(this.sceneManager.scene, this.inventorySystem);
    this.questBoardMesh = QuestBoardSystem.buildBoardMesh();
    this.questBoardMesh.position.copy(this.questBoardSystem.boardPos);
    this.questBoardMesh.rotation.y = Math.PI * 0.82;
    this.sceneManager.scene.add(this.questBoardMesh);
    this.tribulationEffect = new TribulationEffect(this.sceneManager.scene);
    this.networkClient = new NetworkClient();
    SoundManager.getInstance().setListenerPositionProvider(() => this.player.pos);

    eventBus.on(
      'network:remote_sfx',
      (packet: { playerId?: string; sfx: SFXType; x: number; y: number; z: number; maxDistance?: number; volume?: number }) => {
        if (!packet?.sfx) return;
        if (packet.playerId && packet.playerId === this.networkClient.selfSocketId) return;
        SoundManager.getInstance().playSFXAtPosition(
          packet.sfx,
          { x: packet.x, y: packet.y, z: packet.z },
          packet.maxDistance ?? 24,
          packet.volume ?? 1.0
        );
      }
    );

    // UI
    this.uiManager = new UIManager(
      this.cultivationSystem,
      this.questSystem,
      this.inventorySystem,
      this.sceneManager,
      this.botManager,
      this,
      this.dailyRewardSystem,
      this.achievementSystem
    );

    eventBus.on('cultivation:breakthrough_triggered', (payload: { pos: THREE.Vector3; isMajor: boolean }) => {
      this.tribulationEffect.trigger(payload.pos, payload.isMajor ? 3 : 1);
    });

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
      eventBus.emit('player:sword_owned_change', this.inventorySystem.hasSword());
      void this.player.setEquippedSword(this.inventorySystem.getActiveSword()?.modelPath ?? null);

      // Luôn vào game ở góc nhìn thứ nhất, hiện hiệu ứng chớp mắt tỉnh dậy và chạy góc nhìn nhập thế ban đầu
      // (ngẩng lên nhìn trời -> nhìn phải -> cúi nhìn bàn tay -> nhìn trái -> chính diện)
      const entryCamYaw = this.player.yaw - Math.PI;
      this.player.isFirstPerson = true;
      EyelidBlinkOverlay.play(() => {
        this.player.playAwakeningIntro();
        this.sceneManager.cameraController.startAwakeningIntro(entryCamYaw, false);
        this.sceneManager.cameraController.setAwakeningHeadOffset(null);
        this.sceneManager.cameraController.update(0.016, this.player.pos, []);
      });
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

    eventBus.on('camera:awakening_cancelled', (data?: { stopAnimation?: boolean }) => {
      EyelidBlinkOverlay.cancel();
      if (data?.stopAnimation !== false) {
        this.player.stopAwakeningIntro();
      }
    });

    // Ẩn/hiện đúng tách trà trên bàn tương ứng với ghế người chơi đang cầm lên uống
    eventBus.on('player:tea_cup_visibility', (payload?: { chairId?: string; visible?: boolean }) => {
      if (!payload?.chairId) return;
      const visible = payload.visible !== false;
      this.getChairProvider(payload.chairId).setCupVisibleForChair(payload.chairId, visible);
    });
  }

  /**
   * Khôi phục toàn bộ tiến trình nhân vật vào GameEngine và các hệ thống
   */
  public applyCharacter(char: any): void {
    if (!char) return;
    this.currentCharacterId = char.id || this.currentCharacterId || null;
    this.currentUserId = char.userId || firebaseAuth.currentUser?.id || this.currentUserId;
    void this.player.setCharacterModel(char.modelId, char.skinTexture || undefined);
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
    // [TEMP TEST] Tạm mở khóa ngự kiếm để kiểm tra hoạt ảnh Jumping_ride.glb
    return { allowed: true, reason: '' };
    /*
    if (!this.inventorySystem.hasSword()) {
      return {
        allowed: false,
        reason: 'Chưa có Linh Kiếm! Hãy săn thú Vườn Địa Đàng bán lấy Linh Thạch mua Thanh Phong Kiếm tại Cửa Hàng Trung Tâm.'
      };
    }
    if (!this.inventorySystem.learnedFlight) {
      return {
        allowed: false,
        reason: 'Chưa học Ngự Kiếm Quyết! Hãy mang kiếm qua cầu tới Tàng Kinh Các gặp Huyền Đạo Tử để học Ngự Kiếm.'
      };
    }
    return { allowed: true, reason: '' };
    */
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
          const curMap = this.sceneManager.mapManager.currentMap;
          this.entityManager.spawnForMap(curMap);
          this.herbGatherSystem.spawnForMap(curMap.id);
          const botCount = curMap.id === 'map_01_thien_ha' ? 6 : (1 + Math.floor(Math.random() * 3));
          this.botManager.rebuildBots(botCount, curMap.id);
        }

        // Chờ phông chữ giao diện sẵn sàng (tối đa 1.2s để không treo nếu mạng chậm)
        onProgress(94, 'Đang hoàn tất giao diện & phông chữ Tiên Giới...');
        if (document.fonts && document.fonts.ready) {
          await Promise.race([
            document.fonts.ready,
            new Promise<void>((resolve) => setTimeout(resolve, 1200))
          ]);
        }

        // Dựng trước khung hình đầu tiên ở góc nhìn thứ nhất để tránh giật/nháy khi mở màn
        onProgress(97, 'Đang dựng khung hình đầu tiên...');
        this.player.isFirstPerson = true;
        this.sceneManager.cameraController.setMode('first_person', true, true);
        this.sceneManager.cameraController.camYaw = this.player.yaw - Math.PI;
        this.sceneManager.cameraController.update(0.016, this.player.pos, []);
        this.sceneManager.rendererManager.render(this.sceneManager.scene, this.sceneManager.camera);
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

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

  private basicAttackQueued = false;

  private executeBasicAttack(): void {
    if (this.player.selectedModelId === 'nu_kiem_khach') {
      const MAGIC_ATK_MP_COST = 25;
      if (this.cultivationSystem.mp < MAGIC_ATK_MP_COST) {
        this.uiManager.showBanner(`Linh lực (MP) không đủ để tung tia phép! (Cần ${MAGIC_ATK_MP_COST} MP)`);
        return;
      }

      // Xoay nhân vật hướng thẳng về điểm tâm ngắm trong tầm đánh (~16m)
      const initAim = this.computeCrosshairAimPoint(16);
      const dx0 = initAim.x - this.player.pos.x;
      const dz0 = initAim.z - this.player.pos.z;
      if (dx0 * dx0 + dz0 * dz0 > 0.01) {
        this.player.yaw = Math.atan2(dx0, dz0);
      }

      const started = this.player.playAttack((handPos, fallbackDir) => {
        // Trừ năng lượng khi tung chiêu & bắn tia phép thẳng qua tâm ngắm
        this.cultivationSystem.mp = Math.max(0, this.cultivationSystem.mp - MAGIC_ATK_MP_COST);
        this.uiManager.hud.update();
        const releaseAim = this.computeCrosshairAimPoint(16);
        const finalDir = releaseAim.clone().sub(handPos);
        if (finalDir.lengthSq() > 0.001) {
          finalDir.normalize();
        } else {
          finalDir.copy(fallbackDir);
        }
        this.sceneManager.cameraController.triggerShake(0.11, 0.14);
        magicAttackSoundFX.playRelease();
        this.combatSystem.spawnMagicAttackBolt(handPos, finalDir, this.monsters, 95);
        this.networkClient.sendSkillCast(0, this.player.pos, this.player.yaw);
      });
      if (!started) return;
      magicAttackSoundFX.playCharge();
      this.player.lastSlashTime = this.elapsedTime;
      return;
    }
    if (!this.player.playAttack()) return;
    this.player.lastSlashTime = this.elapsedTime;
    this.combatSystem.castBasicAttack(this.player.pos, this.player.yaw, this.monsters);
    this.networkClient.sendSkillCast(0, this.player.pos, this.player.yaw);
  }

  private bindEvents(): void {
    eventBus.on('player:cast_attack', () => {
      if (this.player.isSitting || this.player.isTransitioningSit) {
        this.uiManager.showBanner('🍵 Đang tọa đàm thưởng trà! Hãy nhấn [X] hoặc di chuyển để đứng dậy.');
        return;
      }
      if (this.player.isActionBusy()) {
        // Vẫn cho bấm nút liên tục nhưng chỉ xếp hàng 1 đòn chờ chiêu hiện tại kết thúc
        this.basicAttackQueued = true;
        return;
      }
      this.basicAttackQueued = false;
      this.executeBasicAttack();
    });

    // Nhấn giữ nút/phím 1 để KÉO CUNG TỤ LỰC (chưa bắn!)
    eventBus.on('player:skill1_aim_start', () => {
      if (this.player.selectedModelId !== 'nu_kiem_khach') return;
      if (this.player.isSitting || this.player.isTransitioningSit) return;
      const now = performance.now();
      if (this.combatSystem.cooldowns[1] > now) return;
      if (this.cultivationSystem.mp < 70) {
        this.uiManager.showBanner('Linh lực (MP) không đủ để giương cung! (Cần 70 MP)');
        return;
      }
      if (this.player.beginFemaleLightBeamHold()) {
        this.player.setBowAimTarget(this.computeCrosshairAimPoint(60));
        this.sceneManager.cameraController.setBowAimActive(true);
        bowSoundFX.startCharge();
      }
    });

    // Thả nút/phím 1 -> BẮN Xích Quang Tiễn xuyên đúng tâm ngắm (sát thương & độ lớn theo lực tụ!)
    eventBus.on('player:skill1_aim_end', () => {
      if (this.player.selectedModelId !== 'nu_kiem_khach') {
        eventBus.emit('player:cast_skill', 1);
        return;
      }
      if (!this.player.isHoldingBow) return;
      const res = this.player.releaseFemaleLightBeamHold((origin, _dir, charge) => {
        // Bắn CHÍNH XÁC từ đầu mũi tên -> điểm tâm ngắm (0, 0) trên màn hình!
        const aimPoint = this.computeCrosshairAimPoint(60);
        const finalDir = aimPoint.clone().sub(origin);
        if (finalDir.lengthSq() < 0.01) {
          this.sceneManager.camera.getWorldDirection(finalDir);
        } else {
          finalDir.normalize();
        }

        // Tụ lực càng lâu: sát thương càng mạnh (155 -> 420), tia càng lớn & nhanh, rung camera & nổ hạt three.quarks!
        const dmg = Math.round(155 + charge * 265);
        this.sceneManager.cameraController.triggerShake(0.14 + charge * 0.18, 0.18 + charge * 0.08);
        this.quarksVfx.spawnReleaseBurst(
          origin,
          finalDir,
          charge >= 0.85 ? 0xfde047 : 0xfb7185,
          1.15 + charge * 0.72
        );
        this.combatSystem.spawnLightBeamProjectile(origin, finalDir, this.monsters, dmg, charge);
        bowSoundFX.playRelease(charge);
      });
      this.player.setBowAimTarget(null);
      this.sceneManager.cameraController.setBowAimActive(false);
      if (res.released) {
        const mpCost = Math.round(70 + res.charge * 80);
        this.cultivationSystem.mp = Math.max(0, this.cultivationSystem.mp - mpCost);
        this.combatSystem.cooldowns[1] = performance.now() + Math.round(4500 + res.charge * 3000);
        if (res.charge >= 0.95) {
          this.uiManager.showBanner(`✦ Xích Quang Tiễn [TỐI ĐA 100%] — Hao ${mpCost} MP!`);
        } else {
          this.uiManager.showBanner(`✦ Xích Quang Tiễn [${Math.round(res.charge * 100)}%] — Hao ${mpCost} MP`);
        }
        this.uiManager.hud.update();
        this.networkClient.sendSkillCast(1, this.player.pos, this.player.yaw);
      }
    });

    eventBus.on('player:bow_charge_update', (charge: number) => {
      bowSoundFX.updateCharge(charge);
      if (this.player.isHoldingBow) {
        this.player.setBowAimTarget(this.computeCrosshairAimPoint(60));
        // Tụ lực tốn dần thể lực/linh lực (giữ trên không lâu sẽ hao thêm energy bay nhẹ)
        if (charge > 0.15) {
          this.player.flightEnergy = Math.max(0, this.player.flightEnergy - 0.12);
        }
      }
    });

    eventBus.on('player:cast_skill', (slot: number) => {
      if (slot !== 4) {
        if (this.player.isSitting || this.player.isTransitioningSit) {
          this.uiManager.showBanner('🍵 Đang tọa đàm thưởng trà! Hãy nhấn [X] hoặc di chuyển để đứng dậy.');
          return;
        }
      }

      // Skill 1 riêng cho Nữ Kiếm Khách (Xích Quang Tiễn — bắn thẳng xuyên tâm ngắm, dùng được cả khi đang bay!)
      if (slot === 1 && this.player.selectedModelId === 'nu_kiem_khach') {
        const now = performance.now();
        if (this.combatSystem.cooldowns[1] > now) return;
        const cost = 95;
        if (this.cultivationSystem.mp < cost) {
          this.uiManager.showBanner(`Linh lực (MP) không đủ (cần ${cost} MP), hãy tới Tụ Linh Trận hồi phục!`);
          return;
        }
        // Xoay nhẹ nhân vật theo đúng hướng tâm ngắm camera ngay khi thả chiêu
        const camDirNow = new THREE.Vector3();
        this.sceneManager.camera.getWorldDirection(camDirNow);
        if (camDirNow.x * camDirNow.x + camDirNow.z * camDirNow.z > 0.001) {
          this.player.yaw = Math.atan2(camDirNow.x, camDirNow.z);
        }

        const ok = this.player.triggerFemaleLightBeamSkill((origin, _dir) => {
          // Bắn chính xác qua điểm tâm ngắm (crosshair 0,0 NDC) trên màn hình!
          const cam = this.sceneManager.camera;
          const ray = new THREE.Raycaster();
          ray.setFromCamera(new THREE.Vector2(0, 0), cam);

          let aimPoint = new THREE.Vector3();
          const aliveMeshes = this.monsters.filter((m) => !m.isDead && m.mesh.visible).map((m) => m.mesh);
          const hits = aliveMeshes.length > 0 ? ray.intersectObjects(aliveMeshes, true) : [];
          if (hits.length > 0 && hits[0].distance <= 48) {
            aimPoint.copy(hits[0].point);
          } else {
            aimPoint.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 32);
          }

          const finalDir = aimPoint.sub(origin);
          if (finalDir.lengthSq() < 0.01) {
            cam.getWorldDirection(finalDir);
          } else {
            finalDir.normalize();
          }
          this.combatSystem.spawnLightBeamProjectile(origin, finalDir, this.monsters, 215);
          eventBus.emit('sound:play_sfx', 'skill_qi_blast');
        });
        if (ok) {
          this.combatSystem.cooldowns[1] = now + 6000;
          this.cultivationSystem.mp -= cost;
          this.uiManager.showBanner('✦ Xích Quang Tiễn — Nhấn giữ để lia tâm, thả tay để phóng!');
          this.uiManager.hud.update();
          this.networkClient.sendSkillCast(1, this.player.pos, this.player.yaw);
        }
        return;
      }

      // Khi đang bay, chặn các skill mặt đất (2, 3)
      if (this.player.isFlying && slot !== 4) {
        this.uiManager.showBanner('✦ Hãy hạ phi kiếm để thi triển chiêu thức mặt đất!');
        return;
      }

      // Skill 1 riêng cho Nhân Vật Nam: Great_Sword_Casting (tụ khí trên cao -> trảm địa bùng sóng xung kích!)
      if (slot === 1 && this.player.selectedModelId !== 'nu_kiem_khach') {
        const now = performance.now();
        if (this.combatSystem.cooldowns[1] > now) return;
        const costMp = 110;
        if (this.cultivationSystem.mp < costMp) {
          this.uiManager.showBanner(`Linh lực (MP) không đủ! (Cần ${costMp} MP)`);
          return;
        }
        const ok = this.player.startMaleSwordCastSkill((impactPos) => {
          this.sceneManager.cameraController.triggerShake(0.32, 0.26);
          magicAttackSoundFX.playSwordSlam();
          this.combatSystem.damageNearbyMonsters(impactPos, 7.5, 320, this.monsters);
        });
        if (!ok) return;
        magicAttackSoundFX.playCharge();
        this.combatSystem.cooldowns[1] = now + 8500;
        this.cultivationSystem.mp -= costMp;
        this.uiManager.hud.update();
        this.uiManager.showBanner('⚔️ Thiên Kiếm Trảm Địa!');
        this.networkClient.sendSkillCast(1, this.player.pos, this.player.yaw);
        return;
      }

      // Skill 2 riêng cho Nữ Kiếm Khách: Kiếm Trảm Liên Hoàn (PHẢI rút kiếm ra mới dùng được, phóng 3 lưỡi liềm chuẩn theo nhịp vung kiếm!)
      if (slot === 2 && this.player.selectedModelId === 'nu_kiem_khach') {
        if (!this.player.isSwordDrawn) {
          this.uiManager.showBanner('⚔ Hãy rút kiếm ra trước khi thi triển Kiếm Trảm Liên Hoàn!');
          return;
        }
        const now = performance.now();
        if (this.combatSystem.cooldowns[2] > now) return;
        const cost = 140;
        if (this.cultivationSystem.mp < cost) {
          this.uiManager.showBanner(`Linh lực (MP) không đủ để thi triển Kiếm Trảm Liên Hoàn! (Cần ${cost} MP)`);
          return;
        }
        this.combatSystem.cooldowns[2] = now + 9000;
        this.cultivationSystem.mp -= cost;
        this.uiManager.showBanner('✦ Kiếm Trảm Liên Hoàn!');
        this.uiManager.hud.update();
        this.networkClient.sendSkillCast(2, this.player.pos, this.player.yaw);

        const slashes = [
          // Nhát 1 (đường vàng): nằm ngang phẳng 0°, sắc vàng kim
          { tilt: 0.0, scale: 1.08, dmg: 145, finisher: false },
          // Nhát 2 (đường đỏ): chéo từ dưới-trái lên trên-phải (~33°), sắc đỏ huyết quang
          { tilt: -0.58, scale: 1.38, dmg: 205, finisher: true },
        ];
        this.player.startFemaleSwordCombo((idx, origin) => {
          const sl = slashes[idx];
          if (!sl) return;
          this.sceneManager.cameraController.triggerShake(
            sl.finisher ? 0.17 : 0.10,
            sl.finisher ? 0.18 : 0.12
          );
          this.combatSystem.spawnSwordSlashWave(
            origin,
            this.player.yaw,
            sl.tilt,
            sl.scale,
            sl.dmg,
            this.monsters,
            sl.finisher
          );
        });
        return;
      }

      // Skill 3 riêng cho Nữ Kiếm Khách: Kiếm Thuẫn Đỡ Đòn (dùng được cả khi không cầm kiếm, tốn 35 MP)
      if (slot === 3 && this.player.selectedModelId === 'nu_kiem_khach') {
        eventBus.emit('player:toggle_sword_crouch');
        return;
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

      const wasFlying = this.player.isFlying || this.player.takeOffTimer > 0;
      const wasDismounting = this.player.dismountTimer > 0;
      this.player.toggleFlight();
      if (!wasFlying && !wasDismounting && this.player.takeOffTimer > 0) {
        this.networkClient.sendSpatialSFX('sword_summon_flight', this.player.pos, 35, 0.95);
      } else if (wasFlying) {
        eventBus.emit('sound:play_sfx', 'flight_whoosh');
        this.networkClient.sendSpatialSFX('flight_whoosh', this.player.pos, 35, 0.9);
      }
      this.uiManager.hud.updateFlightPill(this.player.isFlying, this.player.isSitting, true);
    });

    eventBus.on('player:dismount_jump', () => {
      if (!this.player.isFlying) return;
      this.player.toggleFlight(false);
      eventBus.emit('sound:play_sfx', 'flight_whoosh');
      this.networkClient.sendSpatialSFX('flight_whoosh', this.player.pos, 30, 0.8);
      this.uiManager.hud.updateFlightPill(false, this.player.isSitting, this.canPlayerFly().allowed);
    });

    let lastDodgeRollMs = 0;
    eventBus.on('player:dodge_roll', () => {
      const now = performance.now();
      if (now - lastDodgeRollMs < 3000) return;
      const mpCost = 40;
      if (this.cultivationSystem.mp < mpCost) {
        this.uiManager.showBanner(`Linh lực (MP) không đủ để lộn tránh! (Cần ${mpCost} MP)`);
        return;
      }
      if (this.player.triggerDiveRoll()) {
        lastDodgeRollMs = now;
        this.cultivationSystem.mp = Math.max(0, this.cultivationSystem.mp - mpCost);
        this.uiManager.hud.update();
        eventBus.emit('sound:play_sfx', 'jump_light');
        bowSoundFX.playActionEffort(this.player.selectedModelId === 'nu_kiem_khach');
      }
    });

    let lastDodgeRightMs = 0;
    eventBus.on('player:dodge_right', () => {
      const now = performance.now();
      if (now - lastDodgeRightMs < 2500) return;
      const mpCost = 30;
      if (this.cultivationSystem.mp < mpCost) {
        this.uiManager.showBanner(`Linh lực (MP) không đủ để né! (Cần ${mpCost} MP)`);
        return;
      }
      if (this.player.triggerDodgeRight()) {
        lastDodgeRightMs = now;
        this.cultivationSystem.mp = Math.max(0, this.cultivationSystem.mp - mpCost);
        this.uiManager.hud.update();
        eventBus.emit('sound:play_sfx', 'jump_light');
        bowSoundFX.playActionEffort(this.player.selectedModelId === 'nu_kiem_khach');
      }
    });

    let lastDodgeLeftMs = 0;
    eventBus.on('player:dodge_left', () => {
      const now = performance.now();
      if (now - lastDodgeLeftMs < 2500) return;
      const mpCost = 30;
      if (this.cultivationSystem.mp < mpCost) {
        this.uiManager.showBanner(`Linh lực (MP) không đủ để né! (Cần ${mpCost} MP)`);
        return;
      }
      if (this.player.triggerDodgeLeft()) {
        lastDodgeLeftMs = now;
        this.cultivationSystem.mp = Math.max(0, this.cultivationSystem.mp - mpCost);
        this.uiManager.hud.update();
        eventBus.emit('sound:play_sfx', 'jump_light');
        bowSoundFX.playActionEffort(this.player.selectedModelId === 'nu_kiem_khach');
      }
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
          eventBus.emit('sound:play_sfx', 'sit_meditate');
          this.networkClient.sendSpatialSFX('sit_meditate', this.player.pos, 18, 0.85);
        }
      }
      const isActivelySitting = this.player.isSitting && this.player.currentActionName !== 'SitToStand';
      this.uiManager.hud.updateFlightPill(this.player.isFlying, isActivelySitting, this.canPlayerFly().allowed);
    });

    eventBus.on('player:sit_state_change', (isSitting: boolean) => {
      this.uiManager.hud.updateFlightPill(this.player.isFlying, isSitting, this.canPlayerFly().allowed);
    });

    eventBus.on('player:tea_action', (action: 'drink' | 'pour' | 'thumbs_up' | 'clap' | 'toggle_auto' | 'stand') => {
      if (action === 'stand') {
        if (this.player.isSitting) this.beginStandFromChair();
        return;
      }
      if (!this.player.isSitting || !this.player.currentSeat) return;
      const prevAction = this.player.teaAction;
      this.player.triggerTeaAction(action);
      if (action === 'clap' && prevAction !== 'clap') {
        window.setTimeout(() => {
          if (this.player.isSitting && this.player.teaAction === 'clap') {
            eventBus.emit('sound:play_sfx', 'clap');
            this.networkClient.sendSpatialSFX('clap', this.player.pos, 26, 1.0);
          }
        }, 550);
      }
    });

    eventBus.on('player:tea_sip_reward', (payload: { pos: THREE.Vector3; bonus?: number; tableName?: string }) => {
      const mult = payload?.bonus ?? 1.0;
      const mpGain = Math.round(180 * mult);
      const hpGain = Math.round(120 * mult);
      const expGain = Math.round(45 * mult);
      const compGain = Math.round(2 * mult * 10) / 10;

      this.cultivationSystem.mp = Math.min(this.cultivationSystem.maxMp, this.cultivationSystem.mp + mpGain);
      this.cultivationSystem.hp = Math.min(this.cultivationSystem.maxHp, this.cultivationSystem.hp + hpGain);
      this.cultivationSystem.gainExp(expGain, compGain);
      eventBus.emit('sound:play_sfx', 'tea_sip');
      this.networkClient.sendSpatialSFX('tea_sip', this.player.pos, 22, 1.0);
      eventBus.emit('combat:damage_float', {
        pos: new THREE.Vector3(this.player.pos.x, this.player.pos.y + 2.35, this.player.pos.z),
        text: `+Thưởng Trà (+${expGain} Tu Vi • +${compGain} Ngộ Đạo)`,
        color: '#fde68a'
      });
      this.uiManager.hud.update();
    });

    eventBus.on('player:tea_pour_reward', () => {
      this.cultivationSystem.mp = Math.min(this.cultivationSystem.maxMp, this.cultivationSystem.mp + 80);
      eventBus.emit('combat:damage_float', {
        pos: new THREE.Vector3(this.player.pos.x, this.player.pos.y + 2.25, this.player.pos.z),
        text: '🫖 Rót Trà Linh Tuyền (Ngụm kế +50%)',
        color: '#67e8f9'
      });
      this.uiManager.showBanner('🫖 Đã rót thêm trà thơm — ngụm trà tiếp theo tăng +50% hiệu quả!');
      this.uiManager.hud.update();
    });

    eventBus.on('player:toggle_phap_bao', () => {
      this.player.phapBaoActive = !this.player.phapBaoActive;
      this.uiManager.showBanner(this.player.phapBaoActive ? 'Tế xuất Pháp Bảo Phi Kiếm Hộ Thể!' : 'Đã thu hồi Pháp Bảo');
    });

    eventBus.on('player:jump_start', () => {
      this.isJumping = true;
      if (!this.player.isFlying && this.player.takeOffTimer <= 0 && this.player.isGrounded && !this.player.isSitting && !this.player.isTransitioningSit) {
        this.player.triggerGroundJump();
        eventBus.emit('sound:play_sfx', 'jump_light');
        bowSoundFX.playActionEffort(this.player.selectedModelId === 'nu_kiem_khach');
        this.networkClient.sendSpatialSFX('jump_light', this.player.pos, 18, 0.85);
      }
    });

    eventBus.on('player:footstep', (pos: { x: number; z: number }) => {
      const onStone = this.isStandingOnStone(pos.x, pos.z);
      const sfx = onStone ? 'footstep_stone' : 'footstep_grass';
      eventBus.emit('sound:play_sfx', sfx);
      this.networkClient.sendSpatialSFX(sfx, { x: pos.x, y: this.player.pos.y, z: pos.z }, 14, 0.75);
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
          if (portal.id === 'portal_to_huyen_thien') {
            eventBus.emit('ui:open_teleport_list');
            return;
          }
          this.switchMap(portal.targetMapId, portal.targetSpawnId);
        }
      );
      if (activatedPortal) return;

      // Kiểm tra nếu đang đứng gần Bảng Nhiệm Vụ Trung Tâm
      if (this.questBoardSystem.isNearBoard && this.sceneManager.mapManager.getCurrentMapId() === 'map_01_thien_ha') {
        eventBus.emit('ui:open_quest_board');
        return;
      }

      // Kiểm tra nếu đang đứng gần bụi thảo dược phát sáng
      if (this.herbGatherSystem.tryGatherNearby()) return;

      // Kiểm tra nếu đang đứng gần Rương Báu Cổ chưa mở
      if (this.entityManager.nearbyChest) {
        eventBus.emit('ui:open_chest_modal', {
          chestId: this.entityManager.nearbyChest.def.id,
          label: 'Rương Tín Vật Vườn Địa Đàng',
        });
        return;
      }

      // Tìm NPC gần nhất trong bản đồ hiện tại
      let nearestNpc: NPCEntity | null = null;
      let nearestDist = Infinity;
      for (const npc of this.npcs) {
        const d = Math.hypot(npc.mesh.position.x - this.player.pos.x, npc.mesh.position.z - this.player.pos.z);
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

    eventBus.on('chest:request_open', () => {
      if (this.entityManager.nearbyChest) {
        eventBus.emit('ui:open_chest_modal', {
          chestId: this.entityManager.nearbyChest.def.id,
          label: 'Rương Tín Vật Vườn Địa Đàng',
        });
      }
    });

    eventBus.on('chest:claim_loot', (chestId: string) => {
      const ch = this.chests.find((c) => c.def.id === chestId);
      if (!ch) return;
      const nowMs = performance.now();
      if (nowMs < ch.def.openedUntil) {
        const remSec = Math.max(1, Math.ceil((ch.def.openedUntil - nowMs) / 1000));
        const mins = Math.floor(remSec / 60);
        const secs = remSec % 60;
        const label = mins > 0 ? `${mins}p ${secs}s` : `${secs}s`;
        this.uiManager.showBanner(`⚠️ Rương báu đang làm mới (còn ${label})!`);
        return;
      }
      if (Math.hypot(this.player.pos.x - ch.def.x, this.player.pos.z - ch.def.z) > 4.8) {
        this.uiManager.showBanner('⚠️ Hãy tiến lại gần rương để lấy vật phẩm!');
        return;
      }
      if (!this.inventorySystem.addItem('tin_vat_dia_dang', 1)) {
        this.uiManager.showBanner('⚠️ Túi Càn Khôn đã đầy, hãy dọn bớt ô trống!');
        return;
      }

      ch.def.openedUntil = nowMs + 300_000; // 5 phút mới làm mới rương tránh spam
      if (this.entityManager.nearbyChest?.def.id === ch.def.id) {
        this.entityManager.nearbyChest = null;
        GameStore.update({ nearbyChest: null });
      }
      this.inventorySystem.spiritStones += 300;
      this.cultivationSystem.mp = this.cultivationSystem.maxMp;
      this.questSystem.checkChestOpenQuest();
      this.uiManager.showBanner('📜 Đã lấy [Tín Vật Vườn Địa Đàng] x1 & +300 Linh Thạch!');
      this.uiManager.worldOverlay.spawnFloatingDamage(
        new THREE.Vector3(ch.def.x, ch.def.y + 1.6, ch.def.z),
        '+1 Tín Vật • +300 Linh Thạch',
        '#fde047',
        this.sceneManager.camera
      );
      this.uiManager.hud.update();
      this.uiManager.questTracker.update();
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

      const curMapId = this.sceneManager.mapManager.getCurrentMapId();
      let targetX = q.targetPos.x;
      let targetZ = q.targetPos.z + (q.type === 'talk' ? 1.8 : 0);
      let targetLabel = q.title;

      if (q.type === 'kill' || (q.type === 'hunt' && curMapId === 'map_03_vuon_dia_dang')) {
        let bestDist = Infinity;
        let bestMonster: MonsterEntity | null = null;
        for (const m of this.monsters) {
          if (m.hp <= 0) continue;
          const d = Math.hypot(m.x - this.player.pos.x, m.z - this.player.pos.z);
          if (d < bestDist) {
            bestDist = d;
            bestMonster = m;
          }
        }
        if (bestMonster) {
          targetX = bestMonster.x;
          targetZ = bestMonster.z + 1.6;
          targetLabel = bestMonster.name;
        }
      } else if (q.type === 'hunt') {
        targetX = 58.0;
        targetZ = 34.0;
        targetLabel = 'Cổng Vườn Địa Đàng';
      } else if (q.type === 'chest') {
        if (curMapId === 'map_03_vuon_dia_dang') {
          const nowMs = performance.now();
          let bestDist = Infinity;
          let bestChest: ChestEntity | null = null;
          for (const ch of this.chests) {
            if (nowMs < ch.def.openedUntil) continue;
            const d = Math.hypot(ch.def.x - this.player.pos.x, ch.def.z - this.player.pos.z);
            if (d < bestDist) {
              bestDist = d;
              bestChest = ch;
            }
          }
          if (bestChest) {
            targetX = bestChest.def.x;
            targetZ = bestChest.def.z;
            targetLabel = 'Rương Tín Vật';
          } else {
            targetX = 0;
            targetZ = 18.0;
            targetLabel = 'Cổng Trở Về';
          }
        } else {
          targetX = 58.0;
          targetZ = 34.0;
          targetLabel = 'Cổng Vườn Địa Đàng';
        }
      } else {
        const targetNpc = STORY_NPCS.find((n) => n.id === q.targetNpcId);
        if (targetNpc) targetLabel = targetNpc.name;
      }

      const pathResult = this.buildQuestWalkPath(curMapId, this.player.pos.x, this.player.pos.z, targetX, targetZ);
      const needsFlight = pathResult.requiresFlight || q.targetNpcId === 'ly_mo_uyen';

      if (needsFlight) {
        if (!this.inventorySystem.hasSword()) {
          this.player.moveTarget = null;
          this.player.moveQueue = [];
          const msg = '🚫 Chưa có Linh Kiếm! Không thể tự dẫn đường bay qua Lý Mộ Uyển. Hãy săn thú Vườn Địa Đàng bán lấy Linh Thạch mua kiếm tại Cửa Hàng Trung Tâm trước!';
          this.uiManager.showBanner(msg);
          this.uiManager.chat.appendMessage('Hệ Thống', msg, true);
          return;
        }
        if (!this.inventorySystem.learnedFlight) {
          this.player.moveTarget = null;
          this.player.moveQueue = [];
          const msg = '🚫 Chưa học Ngự Kiếm Quyết! Không thể tự dẫn đường bay qua Lý Mộ Uyển. Bắt buộc phải tới Tàng Kinh Các gặp Huyền Đạo Tử học Ngự Kiếm trước!';
          this.uiManager.showBanner(msg);
          this.uiManager.chat.appendMessage('Hệ Thống', msg, true);
          return;
        }
        if (!this.player.isFlying) {
          if (this.player.isSitting || this.player.isTransitioningSit) {
            this.uiManager.showBanner('🚫 Đang tọa thiền, hãy nhấn [X] đứng dậy trước khi Ngự Kiếm bay qua Lý Mộ Uyển!');
            return;
          }
          this.player.toggleFlight(true);
          this.uiManager.hud.updateFlightPill(this.player.isFlying, this.player.isSitting, true);
        }
      }

      const waypoints = pathResult.waypoints;
      if (waypoints.length === 0) return;

      const first = waypoints[0];
      const dist = Math.hypot(targetX - this.player.pos.x, targetZ - this.player.pos.z);
      const targetAngle = Math.atan2(first.x - this.player.pos.x, first.z - this.player.pos.z);
      this.player.yaw = targetAngle;
      this.sceneManager.cameraController.camYaw = targetAngle + Math.PI;

      this.player.moveTarget = first;
      this.player.moveQueue = waypoints.slice(1);
      this.uiManager.showBanner(`🧭 Đang dẫn đường tới [${targetLabel}] (${Math.round(dist)}m)...`);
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

    eventBus.on('player:fell_into_abyss', () => {
      this.handlePlayerDeath('💀 Bạn đã rơi xuống vực sâu vì chưa biết Ngự Kiếm! Đã hồi sinh tại Nghênh Tiên Sơn Môn.');
    });

    eventBus.on('shop:sold_loot', () => {
      this.questSystem.checkSellLootQuest();
      this.uiManager.questTracker.update();
    });

    eventBus.on('player:equipped_sword_change', (swordDef: { modelPath?: string } | null) => {
      void this.player.setEquippedSword(swordDef?.modelPath ?? null);
    });

    eventBus.on('shop:bought_sword', (swordDef?: { modelPath?: string }) => {
      this.questSystem.checkBuySwordQuest();
      this.uiManager.questTracker.update();
      eventBus.emit('player:sword_owned_change', this.inventorySystem.hasSword());
      this.uiManager.hud.updateFlightPill(this.player.isFlying, this.player.isSitting, this.canPlayerFly().allowed);
      const modelPath = swordDef?.modelPath ?? this.inventorySystem.getActiveSword()?.modelPath ?? null;
      void this.player.setEquippedSword(modelPath);
      // Tự động rút kiếm khi vừa mua kiếm xong!
      if (this.player.playWithdrawSword()) {
        window.setTimeout(() => {
          if (this.player.isSwordDrawn) {
            eventBus.emit('sound:play_sfx', 'sword');
            this.networkClient.sendSpatialSFX('sword', this.player.pos, 24, 1.0);
          }
        }, 680);
      }
    });

    eventBus.on('player:withdraw_sword', () => {
      if (!this.inventorySystem.hasSword()) {
        this.uiManager.showBanner('⚠ Bạn chưa mua kiếm! Hãy mua phi kiếm trước để rút kiếm.');
        return;
      }
      void this.player.setEquippedSword(this.inventorySystem.getActiveSword()?.modelPath ?? null);
      if (this.player.playWithdrawSword()) {
        this.uiManager.showBanner('⚔️ Rút kiếm xuất vỏ!');
        window.setTimeout(() => {
          if (this.player.isSwordDrawn) {
            eventBus.emit('sound:play_sfx', 'sword');
            this.networkClient.sendSpatialSFX('sword', this.player.pos, 24, 1.0);
          }
        }, 680);
      }
    });

    eventBus.on('player:sheathe_sword', () => {
      if (this.player.sheatheSword()) {
        eventBus.emit('sound:play_sfx', 'sword');
        this.networkClient.sendSpatialSFX('sword', this.player.pos, 20, 0.8);
        this.uiManager.showBanner('✦ Đã cất kiếm vào vỏ.');
      }
    });

    eventBus.on('player:toggle_sword_crouch', () => {
      if (!this.player.isSwordCrouching) {
        const now = performance.now();
        if (this.combatSystem.cooldowns[3] > now) {
          const rem = ((this.combatSystem.cooldowns[3] - now) / 1000).toFixed(1);
          this.uiManager.showBanner(`🛡️ Khiên đang hồi chiêu (${rem}s)...`);
          return;
        }
        const mpCost = 95;
        if (this.cultivationSystem.mp < mpCost) {
          this.uiManager.showBanner(`Linh lực (MP) không đủ để mở khiên (cần ${mpCost} MP)!`);
          return;
        }
        if (this.player.toggleSwordCrouch()) {
          this.cultivationSystem.mp -= mpCost;
          bowSoundFX.playShieldOpen();
          this.uiManager.hud.update();
          this.uiManager.showBanner(
            `🛡️ Mở khiên thành công (-${mpCost} MP) — Độ bền: ${this.player.swordGuardDurability}/${this.player.swordGuardMaxDurability}`
          );
        }
        return;
      }
      if (this.player.toggleSwordCrouch()) {
        this.combatSystem.cooldowns[3] = performance.now() + 4000;
        this.uiManager.showBanner('⚔️ Đã thu khiên chắn! (Hồi chiêu 4s)');
      }
    });

    eventBus.on('player:shield_broken', () => {
      this.combatSystem.cooldowns[3] = performance.now() + 10000;
      this.uiManager.showBanner('💥 Khiên đã vỡ! Hồi chiêu 10 giây...');
    });

    eventBus.on('combat:monster_killed', (m: MonsterEntity) => {
      const hasJoinedSect = this.questSystem.questIndex >= 5;
      const dropOrigin = new THREE.Vector3(m.x, m.y, m.z);
      if (m.id.startsWith('eden_beast_')) {
        const lootPool = ['da_yeu_lang', 'thit_linh_thu', 'nanh_doc_giac', 'yeu_dan_so_cap'];
        const dropCount = Math.random() < 0.45 ? 2 : 1;
        for (let i = 0; i < dropCount; i++) {
          const pickedId = lootPool[Math.floor(Math.random() * lootPool.length)];
          this.lootDropSystem.spawnItemDrop(dropOrigin, pickedId, 1, (i * Math.PI * 2) / Math.max(1, dropCount));
        }
        const stoneAmt = 25 + Math.floor(Math.random() * 25);
        this.lootDropSystem.spawnItemDrop(dropOrigin, 'spirit_stones', stoneAmt, Math.PI * 0.5);
        this.questSystem.checkHuntQuest();
      } else if (m.id.startsWith('ice_')) {
        const isBoss = m.id === 'ice_golem_boss';
        this.lootDropSystem.spawnItemDrop(dropOrigin, 'spirit_stones', isBoss ? 180 : 75, 0);
        const icePool = isBoss
          ? ['bang_tam_lien', 'truc_co_dan', 'yeu_dan_so_cap']
          : ['bang_tam_lien', 'ngung_khi_dan', 'yeu_dan_so_cap'];
        const picked = icePool[Math.floor(Math.random() * icePool.length)];
        this.lootDropSystem.spawnItemDrop(dropOrigin, picked, 1, Math.PI * 0.8);
      } else if (m.id.startsWith('blood_')) {
        const isBoss = m.id === 'blood_golem_boss';
        this.lootDropSystem.spawnItemDrop(dropOrigin, 'spirit_stones', isBoss ? 320 : 120, 0);
        const bloodPool = isBoss
          ? ['ket_dan_bao_dan', 'tay_tuy_dan', 'van_nam_linh_thao']
          : ['tu_tinh_thao', 'tay_tuy_dan', 'yeu_dan_so_cap'];
        const picked = bloodPool[Math.floor(Math.random() * bloodPool.length)];
        this.lootDropSystem.spawnItemDrop(dropOrigin, picked, 1, Math.PI * 0.8);
      } else {
        this.lootDropSystem.spawnItemDrop(dropOrigin, 'spirit_stones', 60, 0);
        if (Math.random() < 0.35) {
          const bonusId = Math.random() < 0.5 ? 'ngung_khi_dan' : 'ho_than_phu';
          this.lootDropSystem.spawnItemDrop(dropOrigin, bonusId, 1, Math.PI);
        }
      }
      if (hasJoinedSect) {
        this.cultivationSystem.gainExp(260, 8, this.player.pos);
      }

      const prevIdx = this.questSystem.questIndex;
      const prevTitle = this.questSystem.getCurrentQuest()?.title;
      const prevGoal = this.questSystem.getCurrentQuest()?.goal ?? 0;
      this.questSystem.checkMonsterKillQuest();

      const curQ = this.questSystem.getCurrentQuest();
      if (this.questSystem.questIndex > prevIdx) {
        this.uiManager.showBanner(`✅ Hoàn thành [${prevTitle}] (${prevGoal}/${prevGoal})! Hãy làm bước tiếp theo.`);
      } else if (curQ && (curQ.type === 'kill' || curQ.type === 'hunt')) {
        this.uiManager.showBanner(`⚔️ Đã hạ [${m.name}] — Tiến độ: ${this.questSystem.questProgress}/${curQ.goal}`);
      }

      this.uiManager.chat.appendMessage(
        'Hệ thống',
        m.id.startsWith('eden_beast_')
          ? `Đạo hữu [${this.playerName}] săn được chiến lợi phẩm từ ${m.name}!`
          : hasJoinedSect
            ? `Đạo hữu [${this.playerName}] trấn áp ${m.name}, nhận +260 Tu Vi & +60 Linh Thạch!`
            : `Đạo hữu [${this.playerName}] đã hạ ${m.name}, nhận +60 Linh Thạch!`,
        true
      );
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

    eventBus.on('chat:received', (packet: { senderId?: string; sender: string; text: string; isSystem?: boolean }) => {
      if (!packet || packet.isSystem) return;
      if (packet.senderId && packet.senderId === this.networkClient.selfSocketId) return;
      if (!packet.senderId && packet.sender === this.playerName) return;
      this.botManager.setRemoteChatBubble(packet.senderId, packet.sender, packet.text, 5500);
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
        if (clickedNpc && Math.hypot(this.player.pos.x - clickedNpc.mesh.position.x, this.player.pos.z - clickedNpc.mesh.position.z) < 12) {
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
    await this.uiManager.startMapTransitionVideo();

    try {
      this.entityManager.clearMapEntities();
    GameStore.update({ nearbyChest: null, nearbyNpc: null });
      this.combatSystem.clearEnemyProjectiles();
      this.lootDropSystem.clearAll();
      const spawn = await this.sceneManager.switchMap(mapId, spawnId, (pct, msg) => {
        GameStore.update({ transitionProgress: pct, transitionMessage: msg });
      });

      const currentMap = this.sceneManager.mapManager.currentMap;
      if (currentMap) {
        this.entityManager.spawnForMap(currentMap);
        this.herbGatherSystem.spawnForMap(currentMap.id);
        const botCount = currentMap.id === 'map_01_thien_ha' ? 6 : (1 + Math.floor(Math.random() * 3));
        this.botManager.rebuildBots(botCount, currentMap.id);
      }

      this.player.pos.set(spawn.x, spawn.y, spawn.z);
      this.player.vel.set(0, 0, 0);
      // Giữ nguyên góc nhìn camera & hướng nhân vật từ map trước cho liền mạch
      this.player.moveTarget = null;
      this.player.moveQueue = [];
      this.player.isGrounded = true;
      this.player.trailNodes.forEach(n => n.copy(this.player.pos));
      this.sceneManager.cameraController.update(0, this.player.pos, []);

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

  /**
   * Tạo chuỗi điểm dẫn đường đi bộ qua các đảo & cầu nối (không tự ý dịch chuyển)
   */
  private buildQuestWalkPath(
    mapId: string,
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number
  ): { waypoints: Array<{ x: number; z: number; threshold?: number }>; requiresFlight: boolean } {
    if (mapId !== 'map_01_thien_ha' || this.player.isFlying) {
      return { waypoints: [{ x: toX, z: toZ, threshold: 0.9 }], requiresFlight: false };
    }

    const nearestIsland = (px: number, pz: number): number => {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < ISLANDS.length; i++) {
        const d = Math.hypot(px - ISLANDS[i].x, pz - ISLANDS[i].z);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    const startIsl = nearestIsland(fromX, fromZ);
    const endIsl = nearestIsland(toX, toZ);
    if (startIsl === endIsl) {
      return { waypoints: [{ x: toX, z: toZ, threshold: 0.9 }], requiresFlight: false };
    }

    type Edge = { to: number; entryX: number; entryZ: number; exitX: number; exitZ: number };
    const adj = new Map<number, Edge[]>();
    for (const b of BRIDGES) {
      const i1 = nearestIsland(b.x1, b.z1);
      const i2 = nearestIsland(b.x2, b.z2);
      if (i1 === i2) continue;
      if (!adj.has(i1)) adj.set(i1, []);
      if (!adj.has(i2)) adj.set(i2, []);
      adj.get(i1)!.push({ to: i2, entryX: b.x1, entryZ: b.z1, exitX: b.x2, exitZ: b.z2 });
      adj.get(i2)!.push({ to: i1, entryX: b.x2, entryZ: b.z2, exitX: b.x1, exitZ: b.z1 });
    }

    const queue: number[] = [startIsl];
    const parent = new Map<number, { prev: number; edge: Edge }>();
    const visited = new Set<number>([startIsl]);
    let found = false;

    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur === endIsl) {
        found = true;
        break;
      }
      for (const edge of adj.get(cur) || []) {
        if (!visited.has(edge.to)) {
          visited.add(edge.to);
          parent.set(edge.to, { prev: cur, edge });
          queue.push(edge.to);
        }
      }
    }

    if (!found) {
      return { waypoints: [{ x: toX, z: toZ, threshold: 0.9 }], requiresFlight: true };
    }

    const edges: Edge[] = [];
    let walk = endIsl;
    while (walk !== startIsl) {
      const p = parent.get(walk)!;
      edges.unshift(p.edge);
      walk = p.prev;
    }

    const waypoints: Array<{ x: number; z: number; threshold?: number }> = [];
    for (const e of edges) {
      waypoints.push({ x: e.entryX, z: e.entryZ, threshold: 1.1 });
      waypoints.push({ x: e.exitX, z: e.exitZ, threshold: 1.1 });
    }
    waypoints.push({ x: toX, z: toZ, threshold: 0.9 });
    return { waypoints, requiresFlight: false };
  }

  private isStandingOnStone(x: number, z: number): boolean {
    const mapId = this.sceneManager.mapManager.getCurrentMapId();
    if (mapId === 'map_03_vuon_dia_dang') {
      // Vườn Địa Đàng: chỉ vùng cổng đá dịch chuyển phía Nam là nền đá, còn lại là cỏ
      return Math.hypot(x, z - 18.0) <= 3.6;
    }
    if (mapId === 'map_02_huyen_thien') {
      return true;
    }
    // Map chính: Quảng Trường Tụ Linh, Nghênh Tiên Sơn Môn, Thiên Hà Điện, các cầu & đường đá
    if (Math.hypot(x, z) <= 10.6) return true;
    if (Math.abs(x) <= 8.5 && z >= 58.0) return true;
    if (Math.abs(x) <= 22.0 && z <= -70.0 && z >= -122.0) return true;
    if (Math.hypot(x - 58.0, z - 34.0) <= 4.0) return true;
    if (Math.hypot(x + 112.0, z + 90.0) <= 7.0) return true;
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      const dx = b.x2 - b.x1;
      const dz = b.z2 - b.z1;
      const lenSq = dx * dx + dz * dz;
      if (lenSq < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((x - b.x1) * dx + (z - b.z1) * dz) / lenSq));
      if (Math.hypot(x - (b.x1 + dx * t), z - (b.z1 + dz * t)) <= b.halfWidth + 0.4) return true;
    }
    for (let i = 0; i < WALKABLE_ROADS.length; i++) {
      const r = WALKABLE_ROADS[i];
      const dx = r.x2 - r.x1;
      const dz = r.z2 - r.z1;
      const lenSq = dx * dx + dz * dz;
      if (lenSq < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((x - r.x1) * dx + (z - r.z1) * dz) / lenSq));
      if (Math.hypot(x - (r.x1 + dx * t), z - (r.z1 + dz * t)) <= r.w * 0.5 + 0.4) return true;
    }
    return false;
  }

  private tick(dt: number, elapsed: number): void {
    const inputVec = this.inputManager.getMoveVector();
    const isJumpingNow = this.isJumping || this.inputManager.keys['Space'];
    const isDescendingNow = this.isDescending || !!(this.inputManager.keys['KeyC'] || this.inputManager.keys['ControlLeft'] || this.inputManager.keys['ControlRight']);
    const isShift = !!(
      this.inputManager.keys['ShiftLeft'] ||
      this.inputManager.keys['ShiftRight'] ||
      this.inputManager.autoMove ||
      this.inputManager.virtualSprint
    );
    const isFirstPerson = this.sceneManager.cameraController.isFirstPerson();
    const isMovingInput = Math.abs(inputVec.x) > 0.01 || Math.abs(inputVec.z) > 0.01 || isJumpingNow;
    if (isMovingInput && this.sceneManager.cameraController.isAwakeningIntroActive()) {
      EyelidBlinkOverlay.cancel();
      this.sceneManager.cameraController.cancelAwakeningIntro();
      this.player.stopAwakeningIntro();
    }
    this.player.isFirstPerson = isFirstPerson;
    this.player.introHandBlend = isFirstPerson && !this.player.isPlayingAwakening
      ? this.sceneManager.cameraController.getIntroHandBlend()
      : 0;
    this.player.body.visible = !this.sceneManager.cameraController.shouldHidePlayer();
    this.player.update(dt, elapsed, inputVec, this.sceneManager.cameraController.camYaw, isJumpingNow, isShift, isDescendingNow);

    // Luôn gắn camera góc nhìn thứ nhất theo đúng vị trí xương Head thực tế
    const fpEye = isFirstPerson ? this.player.getFirstPersonEyeWorldPos(this.fpEyePosTmp) : null;
    this.sceneManager.cameraController.setFirstPersonEyePos(fpEye);

    // Dùng quỹ đạo góc nhìn nhập thế chuẩn ban đầu (không bám ngược theo quaternion xương Head)
    this.sceneManager.cameraController.setAwakeningHeadOffset(null);

    // Khi đang tự di chuyển dẫn đường nhiệm vụ (và người chơi không kéo xoay camera tay), xoay góc nhìn êm theo hướng chạy
    if (
      this.player.moveTarget &&
      !this.inputManager.isDraggingCam &&
      !this.sceneManager.cameraController.isAwakeningIntroActive() &&
      Math.hypot(this.player.vel.x, this.player.vel.z) > 0.6
    ) {
      const targetCamYaw = this.player.yaw + Math.PI;
      const curCamYaw = this.sceneManager.cameraController.camYaw;
      const diff = Math.atan2(Math.sin(targetCamYaw - curCamYaw), Math.cos(targetCamYaw - curCamYaw));
      this.sceneManager.cameraController.camYaw = curCamYaw + diff * (1 - Math.exp(-2.8 * dt));
    }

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

    // Cửa tự động đóng mở nên không hiện nút đóng/mở cửa; kiểm tra lại gần Chủ Cửa Hàng để hiện khung chào
    if (this.wasNearDanDinhDoor || this.wasNearTavernDoor) {
      this.wasNearDanDinhDoor = false;
      this.wasNearTavernDoor = false;
      GameStore.update({ nearbyDoor: null });
    }

    const shopKeeperNpc = this.sceneManager.mapManager.getCurrentMapId() === 'map_01_thien_ha'
      ? STORY_NPCS.find((n) => n.id === 'shop_keeper')
      : undefined;
    const nearShopKeeper = Boolean(
      shopKeeperNpc &&
      Math.hypot(shopKeeperNpc.x - this.player.pos.x, shopKeeperNpc.z - this.player.pos.z) <= 2.85 &&
      Math.abs(this.player.pos.y - shopKeeperNpc.y) <= 2.0
    );
    if (nearShopKeeper !== this.wasNearShopKeeper) {
      this.wasNearShopKeeper = nearShopKeeper;
      GameStore.update({
        nearbyShopKeeper: nearShopKeeper && shopKeeperNpc
          ? { name: shopKeeperNpc.name, role: shopKeeperNpc.role, greeting: shopKeeperNpc.greeting }
          : null,
      });
    }

    // Thực thi đòn đánh thường đã xếp hàng ngay khi chiêu thức / đòn trước kết thúc
    if (this.basicAttackQueued && !this.player.isActionBusy()) {
      this.basicAttackQueued = false;
      if (!this.player.isSitting && !this.player.isFlying && this.player.takeOffTimer <= 0) {
        this.executeBasicAttack();
      }
    }

    // Hiệu quả Tọa Đàm Uống Trà / Tĩnh Tọa: Tốc độ hồi phục Linh Lực & Khí Huyết tăng gấp bội + ngộ đạo
    const isSittingOnGround = this.player.isSitting && !this.player.currentSeat;
    this.cultivationSystem.updateMeditationBreakthrough(dt, isSittingOnGround);
    this.uiManager.hud.updateMeditationBreakthroughBar(isSittingOnGround);

    if (this.player.isFlying) {
      this.achievementSystem.addFlightTime(dt);
    }
    this.lootDropSystem.update(dt, this.player.pos, this.elapsedTime);
    this.herbGatherSystem.update(this.player.pos, elapsed);
    this.questBoardSystem.updateTimers();
    if (this.questBoardMesh) {
      const isMainMap = this.sceneManager.mapManager.getCurrentMapId() === 'map_01_thien_ha';
      this.questBoardMesh.visible = isMainMap;
      const beacon = this.questBoardMesh.getObjectByName('quest_board_beacon');
      if (beacon) {
        beacon.rotation.y = elapsed * 2.1;
        beacon.position.y = 2.55 + Math.sin(elapsed * 2.6) * 0.12;
      }
      const nearBoard =
        isMainMap &&
        Math.hypot(
          this.player.pos.x - this.questBoardSystem.boardPos.x,
          this.player.pos.z - this.questBoardSystem.boardPos.z
        ) < 4.2;
      if (nearBoard !== this.wasNearQuestBoard) {
        this.wasNearQuestBoard = nearBoard;
        eventBus.emit('questboard:near_changed', nearBoard);
      }
    }

    if (this.player.isSitting) {
      this.dailyRewardSystem.addMeditationTime(dt);
      this.questBoardSystem.addMeditationTime(dt);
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
        GameStore.update({
          nearbyChest: ch ? { id: ch.def.id, label: 'Rương Tín Vật' } : null,
        });
      },
      this.sceneManager.maxViewDistance,
      dt,
      (dmg, _monster) => {
        if (this.isRespawning) return;
        bowSoundFX.playHitReactRandom(this.player.selectedModelId === 'nu_kiem_khach');
        this.player.playHitReactBlock();
        const guard = this.player.isSwordCrouching
          ? this.player.absorbDamageWithGuard(dmg)
          : { hpDmg: dmg, blocked: 0, broke: false };
        if (guard.hpDmg > 0) {
          const { actualDmg, isDead } = this.cultivationSystem.takeDamage(guard.hpDmg);
          this.uiManager.worldOverlay.spawnFloatingDamage(
            new THREE.Vector3(this.player.pos.x, this.player.pos.y + 2.2, this.player.pos.z),
            guard.broke ? `💥 Vỡ khiên! -${actualDmg}` : `-${actualDmg}`,
            guard.broke ? '#fb923c' : '#ef4444',
            this.sceneManager.camera
          );
          this.uiManager.hud.update();
          if (isDead) {
            this.handlePlayerDeath();
          }
        } else {
          this.uiManager.worldOverlay.spawnFloatingDamage(
            new THREE.Vector3(this.player.pos.x, this.player.pos.y + 2.2, this.player.pos.z),
            `🛡️ Đỡ -${guard.blocked} (${this.player.swordGuardDurability}/${this.player.swordGuardMaxDurability})`,
            '#7dd3fc',
            this.sceneManager.camera
          );
        }
      },
      (origin, targetPos, dmg, _monster, colorHex) => {
        this.combatSystem.spawnEnemyFireball(origin, targetPos, dmg, colorHex);
      },
      (npc) => {
        GameStore.update({
          nearbyNpc: npc ? { id: npc.def.id, name: npc.def.name } : null,
        });
      }
    );

    // Kiểm tra Cổng Dịch Chuyển trên bản đồ hiện tại
    this.sceneManager.mapManager.portalSystem.update(elapsed, {
      playerPos: this.player.pos,
      playerRealmIndex: this.cultivationSystem.realmIndex,
      onEnterPortal: (portal) => {
        this.switchMap(portal.targetMapId, portal.targetSpawnId);
      },
    });

    this.botManager.update(dt, elapsed, this.player.pos);
    this.combatSystem.update(dt, this.monsters);
    this.quarksVfx.update(dt);
    const flightSpd = Math.hypot(this.player.vel.x, this.player.vel.y * 0.6, this.player.vel.z);
    flightWindSoundFX.update(
      dt,
      this.player.isFlying || this.player.takeOffTimer > 0,
      flightSpd,
      this.player.isFlightBoosting
    );
    this.combatSystem.updateEnemyProjectiles(dt, this.player.pos, (dmg) => {
      if (this.isRespawning) return;
      bowSoundFX.playHitReactRandom(this.player.selectedModelId === 'nu_kiem_khach');
      this.player.playHitReactBlock();
      const guard = this.player.isSwordCrouching
        ? this.player.absorbDamageWithGuard(dmg)
        : { hpDmg: dmg, blocked: 0, broke: false };
      if (guard.hpDmg > 0) {
        const { actualDmg, isDead } = this.cultivationSystem.takeDamage(guard.hpDmg);
        this.uiManager.worldOverlay.spawnFloatingDamage(
          new THREE.Vector3(this.player.pos.x, this.player.pos.y + 2.2, this.player.pos.z),
          guard.broke ? `💥 Vỡ khiên! -${actualDmg}` : `-${actualDmg}`,
          guard.broke ? '#fb923c' : '#ef4444',
          this.sceneManager.camera
        );
        this.uiManager.hud.update();
        if (isDead) {
          this.handlePlayerDeath();
        }
      } else {
        this.uiManager.worldOverlay.spawnFloatingDamage(
          new THREE.Vector3(this.player.pos.x, this.player.pos.y + 2.2, this.player.pos.z),
          `🛡️ Đỡ -${guard.blocked} (${this.player.swordGuardDurability}/${this.player.swordGuardMaxDurability})`,
          '#7dd3fc',
          this.sceneManager.camera
        );
      }
    });

    // Bám theo cao độ thực tế của nhân vật (kể cả khi leo bậc thang Đại Điện hay lên cao)
    this.camTargetPos.copy(this.player.pos);

    // Render 3D Scene
    this.sceneManager.render(dt, elapsed, this.camTargetPos, this.player.vel);

    // Cập nhật HUD & Minimap & Overlay (throttle DOM updates to ~12-15Hz)
    this.uiManager.miniMap.render(
      this.player.pos,
      this.player.yaw,
      this.botManager.bots,
      this.monsters,
      this.npcs
    );
    const uiNowMs = performance.now();
    if (uiNowMs - (this as unknown as { _lastUiTickMs?: number })._lastUiTickMs! >= 75 || !(this as unknown as { _lastUiTickMs?: number })._lastUiTickMs) {
      (this as unknown as { _lastUiTickMs: number })._lastUiTickMs = uiNowMs;
      this.uiManager.skillBar.updateCooldowns(this.combatSystem.cooldowns);
      this.uiManager.hud.update();
    }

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
      isFirstPerson,
      {
        energy: this.player.flightEnergy,
        maxEnergy: this.player.maxFlightEnergy,
        isFlying: this.player.isFlying,
        isBoosting: this.player.isFlightBoosting,
        isExhausted: this.player.isFlightBoostExhausted,
      }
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
