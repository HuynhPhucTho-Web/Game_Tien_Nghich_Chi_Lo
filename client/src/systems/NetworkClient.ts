import { io, Socket } from 'socket.io-client';
import { eventBus } from '../core/EventBus.js';

export class NetworkClient {
  private socket: Socket | null = null;
  public isConnected = false;
  public selfSocketId: string | null = null;
  public get selfId(): string {
    return this.selfSocketId || '';
  }
  private lastJoin: {
    name: string;
    pos: { x: number; y: number; z: number; yaw: number; isFlying: boolean; mapId?: string; skinTexture?: string; action?: string; userId?: string; characterId?: string };
  } | null = null;
  private serverUrl: string;
  private lastMoveSentAt = 0;
  private lastSentAction = '';
  private lastSentFlying = false;
  private hasShownConnectError = false;

  constructor(customUrl?: string) {
    this.serverUrl = customUrl || this.resolveServerUrl();
    // KHÔNG TỰ ĐỘNG KẾT NỐI KHI Ở MÀN HÌNH LOGIN
    // Chỉ kết nối khi người chơi bấm vào thế giới game
  }

  /**
   * Tự động xác định đúng cổng của Node.js Server (Port 3000) khi chạy Dev trên Vite (Port 5173)
   */
  private resolveServerUrl(): string {
    if (typeof window === 'undefined') return 'http://localhost:3000';
    if (window.location.port === '5173') {
      return `${window.location.protocol}//${window.location.hostname}:3000`;
    }
    return window.location.origin;
  }

  /**
   * Kết nối WebSocket có kiểm soát (chỉ gọi khi vào thế giới game)
   */
  public connect(): void {
    if (this.socket) {
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return;
    }

    try {
      this.socket = io(this.serverUrl, {
        reconnection: true,
        reconnectionAttempts: 3,
        reconnectionDelay: 3000,
        reconnectionDelayMax: 15000,
        timeout: 8000,
        transports: ['polling', 'websocket'],
        upgrade: true,
      });

      this.socket.on('connect', () => {
        this.isConnected = true;
        this.hasShownConnectError = false;
        this.selfSocketId = this.socket!.id || null;
        eventBus.emit('ui:banner', '✦ Đã kết nối với Tiên Môn Máy Chủ (Online Multiplayer)');
        eventBus.emit('network:status', true);
        if (this.lastJoin) {
          this.emitPlayerJoin(this.lastJoin.name, this.lastJoin.pos);
        }
      });

      this.socket.on('disconnect', () => {
        this.isConnected = false;
        this.selfSocketId = null;
        eventBus.emit('network:status', false);
      });

      this.socket.on('world:init', (data: any) => {
        if (data?.selfId) this.selfSocketId = data.selfId;
        eventBus.emit('network:world_init', data);
      });

      this.socket.on('world:sync_players', (players: any[]) => {
        eventBus.emit('network:sync_players', players);
      });

      this.socket.on('player:left', (playerId: string) => {
        eventBus.emit('network:player_left', playerId);
      });

      this.socket.on('chat:message', (packet: any) => {
        eventBus.emit('chat:received', packet);
      });

      this.socket.on('player:skill_casted', (packet: any) => {
        eventBus.emit('network:remote_skill', packet);
      });

      this.socket.on('player:sfx_played', (packet: any) => {
        eventBus.emit('network:remote_sfx', packet);
      });

      this.socket.on('monster:updated', (data: any) => {
        eventBus.emit('network:monster_updated', data);
      });

      this.socket.on('connect_error', (err: Error) => {
        this.isConnected = false;
        if (!this.hasShownConnectError) {
          this.hasShownConnectError = true;
          console.info('[NetworkClient] Máy chủ multiplayer chưa chạy (chế độ Offline/Firestore).', err?.message || err);
        }
      });
    } catch {
      // Bỏ qua lỗi khởi tạo socket
    }
  }

  private emitPlayerJoin(
    name: string,
    pos: { x: number; y: number; z: number; yaw: number; isFlying: boolean; mapId?: string; skinTexture?: string; action?: string; userId?: string; characterId?: string }
  ): void {
    if (!this.socket || !this.isConnected) return;
    this.socket.emit('player:join', {
      name,
      ...pos,
      hp: 1380,
      maxHp: 1380,
      realmIndex: 0
    });
  }

  public joinWorld(
    name: string,
    pos: { x: number; y: number; z: number; yaw: number; isFlying: boolean; mapId?: string; skinTexture?: string; action?: string; userId?: string; characterId?: string }
  ): void {
    this.lastJoin = { name, pos: { ...pos } };

    // Kích hoạt kết nối máy chủ khi chính thức vào thế giới
    if (!this.socket) {
      this.connect();
    } else if (!this.socket.connected) {
      this.socket.connect();
    }

    if (!this.socket || !this.isConnected) {
      return;
    }
    this.emitPlayerJoin(name, pos);
  }

  public switchMap(
    mapId: string,
    pos: { x: number; y: number; z: number; yaw: number; isFlying: boolean }
  ): void {
    if (this.lastJoin) {
      this.lastJoin.pos = { ...this.lastJoin.pos, ...pos, mapId };
    }
    if (!this.socket || !this.isConnected) return;
    this.socket.emit('player:switch_map', { mapId, ...pos });
  }

  public sendMovement(pos: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    isFlying: boolean;
    hp: number;
    maxHp: number;
    skinTexture?: string;
    action?: string;
  }): void {
    if (this.lastJoin) {
      this.lastJoin.pos.x = pos.x;
      this.lastJoin.pos.y = pos.y;
      this.lastJoin.pos.z = pos.z;
      this.lastJoin.pos.yaw = pos.yaw;
      this.lastJoin.pos.isFlying = pos.isFlying;
      if (pos.skinTexture) this.lastJoin.pos.skinTexture = pos.skinTexture;
      if (pos.action) this.lastJoin.pos.action = pos.action;
    }
    if (!this.socket || !this.isConnected) return;

    const now = performance.now();
    const stateChanged =
      pos.isFlying !== this.lastSentFlying ||
      (pos.action || '') !== this.lastSentAction;
    if (!stateChanged && now - this.lastMoveSentAt < 90) {
      return;
    }
    this.lastMoveSentAt = now;
    this.lastSentFlying = pos.isFlying;
    this.lastSentAction = pos.action || '';
    this.socket.emit('player:move', pos);
  }

  public sendSkillCast(skillId: number, position: { x: number; y: number; z: number }, yaw: number): void {
    if (!this.socket || !this.isConnected) return;
    this.socket.emit('player:cast_skill', { skillId, position, yaw });
  }

  public sendSpatialSFX(
    sfx: string,
    pos: { x: number; y: number; z: number },
    maxDistance = 24,
    volume = 1.0
  ): void {
    if (!this.socket || !this.isConnected) return;
    this.socket.emit('player:play_sfx', {
      sfx,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      maxDistance,
      volume,
    });
  }

  public sendChatMessage(sender: string, text: string): void {
    if (!this.socket || !this.isConnected) {
      return;
    }
    this.socket.emit('chat:send', { sender, text });
  }

  public sendMonsterDamage(monsterId: string, damage: number): void {
    if (!this.socket || !this.isConnected) return;
    this.socket.emit('monster:damage', { monsterId, damage });
  }

  public sendRename(name: string): void {
    if (this.lastJoin) {
      this.lastJoin.name = name;
    }
    if (!this.socket || !this.isConnected) return;
    this.socket.emit('player:rename', { name });
  }

  /**
   * Ngắt kết nối socket máy chủ khi đăng xuất hoặc thoát thế giới
   */
  public disconnect(): void {
    if (this.socket) {
      try {
        this.socket.disconnect();
      } catch {}
      this.socket = null;
    }
    this.isConnected = false;
    this.lastJoin = null;
    this.hasShownConnectError = false;
    this.selfSocketId = null;
    eventBus.emit('network:status', false);
  }
}
