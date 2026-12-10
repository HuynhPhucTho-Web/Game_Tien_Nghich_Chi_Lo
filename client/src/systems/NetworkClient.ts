import { io, Socket } from 'socket.io-client';
import { eventBus } from '../core/EventBus.js';

export class NetworkClient {
  private socket: Socket | null = null;
  public isConnected = false;
  public selfSocketId: string | null = null;
  public get selfId(): string {
    return this.selfSocketId || '';
  }
  private pendingJoin: {
    name: string;
    pos: { x: number; y: number; z: number; yaw: number; isFlying: boolean; mapId?: string; skinTexture?: string; action?: string; userId?: string; characterId?: string };
  } | null = null;
  private serverUrl: string;
  private hasAttempted = false;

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
    if (this.socket && (this.isConnected || this.socket.connected)) return;
    if (this.hasAttempted && !this.isConnected) return;

    try {
      this.hasAttempted = true;
      this.socket = io(this.serverUrl, {
        reconnection: false, // Không tự động spam retry liên tục nếu server Node.js không bật
        timeout: 3000,
        transports: ['websocket', 'polling']
      });

      this.socket.on('connect', () => {
        this.isConnected = true;
        this.selfSocketId = this.socket!.id || null;
        eventBus.emit('ui:banner', '✦ Đã kết nối với Tiên Môn Máy Chủ (Online Multiplayer)');
        eventBus.emit('network:status', true);
        if (this.pendingJoin) {
          const pj = this.pendingJoin;
          this.pendingJoin = null;
          this.joinWorld(pj.name, pj.pos);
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

      this.socket.on('monster:updated', (data: any) => {
        eventBus.emit('network:monster_updated', data);
      });

      this.socket.on('connect_error', () => {
        this.isConnected = false;
        // Chạy chế độ Standalone / Offline mượt mà khi Server Node.js chưa bật
      });
    } catch {
      // Bỏ qua lỗi kết nối máy chủ Node.js cục bộ
    }
  }

  public joinWorld(
    name: string,
    pos: { x: number; y: number; z: number; yaw: number; isFlying: boolean; mapId?: string; skinTexture?: string; action?: string; userId?: string; characterId?: string }
  ): void {
    // Kích hoạt kết nối máy chủ khi chính thức vào thế giới
    if (!this.socket) {
      this.connect();
    }

    if (!this.socket || !this.isConnected) {
      this.pendingJoin = { name, pos };
      return;
    }
    this.pendingJoin = null;
    this.socket.emit('player:join', {
      name,
      ...pos,
      hp: 1380,
      maxHp: 1380,
      realmIndex: 0
    });
  }

  public switchMap(
    mapId: string,
    pos: { x: number; y: number; z: number; yaw: number; isFlying: boolean }
  ): void {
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
    if (!this.socket || !this.isConnected) return;
    this.socket.emit('player:move', pos);
  }

  public sendSkillCast(skillId: number, position: { x: number; y: number; z: number }, yaw: number): void {
    if (!this.socket || !this.isConnected) return;
    this.socket.emit('player:cast_skill', { skillId, position, yaw });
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
    this.hasAttempted = false;
    this.selfSocketId = null;
    eventBus.emit('network:status', false);
  }
}
