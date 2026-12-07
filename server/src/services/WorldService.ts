import { PlayerNetState } from '../models/types.js';

export const DEFAULT_MAP_ID = 'map_01_thien_ha';

export interface MonsterState {
  id: string;
  mapId: string;
  name: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  respawnTime: number;
}

/**
 * Manages active players and monsters partitioned by mapId so multiplayer instances,
 * skill VFX, and world sync scale cleanly across multiple maps.
 */
export class WorldService {
  private static players: Map<string, PlayerNetState> = new Map();
  private static monsters: MonsterState[] = [
    { id: 'mon_1', mapId: 'map_01_thien_ha', name: 'Hộ Điện Kiếm Khôi', x: -8.0, y: 7.5, z: -62.0, hp: 1800, maxHp: 1800, respawnTime: 0 },
    { id: 'mon_2', mapId: 'map_01_thien_ha', name: 'Hộ Điện Kiếm Khôi', x: 8.0, y: 7.5, z: -62.0, hp: 1800, maxHp: 1800, respawnTime: 0 },
    { id: 'mon_3', mapId: 'map_01_thien_ha', name: 'Huyền Thiết Kiếm Linh', x: 55.5, y: 2.95, z: 34.0, hp: 2400, maxHp: 2400, respawnTime: 0 },
    { id: 'mon_4', mapId: 'map_01_thien_ha', name: 'Thượng Cổ Kiếm Ma', x: 60.5, y: 2.95, z: 34.0, hp: 2600, maxHp: 2600, respawnTime: 0 },
    { id: 'ht_mon_1', mapId: 'map_02_huyen_thien', name: 'Huyền Thiên Hộ Vệ', x: 52.0, y: 2.55, z: -10.0, hp: 3200, maxHp: 3200, respawnTime: 0 },
    { id: 'ht_mon_2', mapId: 'map_02_huyen_thien', name: 'Cổ Thần Ma Ảnh', x: 60.0, y: 2.55, z: -14.0, hp: 3800, maxHp: 3800, respawnTime: 0 },
  ];

  public static addPlayer(socketId: string, state: PlayerNetState): void {
    state.mapId = state.mapId || DEFAULT_MAP_ID;
    this.players.set(socketId, state);
  }

  public static updatePlayer(socketId: string, state: Partial<PlayerNetState>): void {
    const existing = this.players.get(socketId);
    if (existing) {
      Object.assign(existing, state);
    }
  }

  public static getPlayer(socketId: string): PlayerNetState | undefined {
    return this.players.get(socketId);
  }

  public static switchPlayerMap(
    socketId: string,
    newMapId: string,
    pos: { x: number; y: number; z: number; yaw?: number; isFlying?: boolean }
  ): { previousMapId: string; player?: PlayerNetState } {
    const existing = this.players.get(socketId);
    const previousMapId = existing?.mapId || DEFAULT_MAP_ID;
    if (existing) {
      existing.mapId = newMapId;
      existing.x = pos.x;
      existing.y = pos.y;
      existing.z = pos.z;
      if (pos.yaw !== undefined) existing.yaw = pos.yaw;
      if (pos.isFlying !== undefined) existing.isFlying = pos.isFlying;
    }
    return { previousMapId, player: existing };
  }

  public static removePlayer(socketId: string): PlayerNetState | undefined {
    const p = this.players.get(socketId);
    this.players.delete(socketId);
    return p;
  }

  public static getAllPlayers(): PlayerNetState[] {
    return Array.from(this.players.values());
  }

  public static getPlayersInMap(mapId: string): PlayerNetState[] {
    const list: PlayerNetState[] = [];
    for (const p of this.players.values()) {
      if ((p.mapId || DEFAULT_MAP_ID) === mapId) {
        list.push(p);
      }
    }
    return list;
  }

  public static getActiveMapIds(): string[] {
    const ids = new Set<string>();
    for (const p of this.players.values()) {
      ids.add(p.mapId || DEFAULT_MAP_ID);
    }
    return Array.from(ids);
  }

  public static getMonsters(mapId?: string): MonsterState[] {
    if (!mapId) return this.monsters;
    return this.monsters.filter((m) => m.mapId === mapId);
  }

  public static damageMonster(
    monsterId: string,
    damage: number
  ): { monster?: MonsterState; killed: boolean } {
    const mon = this.monsters.find((m) => m.id === monsterId);
    if (!mon) return { killed: false };
    mon.hp = Math.max(0, mon.hp - damage);
    if (mon.hp <= 0) {
      mon.hp = mon.maxHp;
      return { monster: mon, killed: true };
    }
    return { monster: mon, killed: false };
  }
}
