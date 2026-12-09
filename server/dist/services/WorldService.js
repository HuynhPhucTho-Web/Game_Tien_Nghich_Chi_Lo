"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorldService = exports.DEFAULT_MAP_ID = void 0;
exports.DEFAULT_MAP_ID = 'map_01_thien_ha';
/**
 * Manages active players and monsters partitioned by mapId so multiplayer instances,
 * skill VFX, and world sync scale cleanly across multiple maps.
 */
class WorldService {
    static players = new Map();
    static monsters = [
        { id: 'mon_1', mapId: 'map_01_thien_ha', name: 'Hộ Điện Kiếm Khôi', x: -8.0, y: 7.5, z: -62.0, hp: 1800, maxHp: 1800, respawnTime: 0 },
        { id: 'mon_2', mapId: 'map_01_thien_ha', name: 'Hộ Điện Kiếm Khôi', x: 8.0, y: 7.5, z: -62.0, hp: 1800, maxHp: 1800, respawnTime: 0 },
        { id: 'mon_3', mapId: 'map_01_thien_ha', name: 'Huyền Thiết Kiếm Linh', x: 55.5, y: 2.95, z: 34.0, hp: 2400, maxHp: 2400, respawnTime: 0 },
        { id: 'mon_4', mapId: 'map_01_thien_ha', name: 'Thượng Cổ Kiếm Ma', x: 60.5, y: 2.95, z: 34.0, hp: 2600, maxHp: 2600, respawnTime: 0 },
        { id: 'ht_mon_1', mapId: 'map_02_huyen_thien', name: 'Huyền Thiên Hộ Vệ', x: 52.0, y: 2.55, z: -10.0, hp: 3200, maxHp: 3200, respawnTime: 0 },
        { id: 'ht_mon_2', mapId: 'map_02_huyen_thien', name: 'Cổ Thần Ma Ảnh', x: 60.0, y: 2.55, z: -14.0, hp: 3800, maxHp: 3800, respawnTime: 0 },
    ];
    static addPlayer(socketId, state) {
        state.mapId = state.mapId || exports.DEFAULT_MAP_ID;
        this.players.set(socketId, state);
    }
    static updatePlayer(socketId, state) {
        const existing = this.players.get(socketId);
        if (existing) {
            Object.assign(existing, state);
        }
    }
    static getPlayer(socketId) {
        return this.players.get(socketId);
    }
    static switchPlayerMap(socketId, newMapId, pos) {
        const existing = this.players.get(socketId);
        const previousMapId = existing?.mapId || exports.DEFAULT_MAP_ID;
        if (existing) {
            existing.mapId = newMapId;
            existing.x = pos.x;
            existing.y = pos.y;
            existing.z = pos.z;
            if (pos.yaw !== undefined)
                existing.yaw = pos.yaw;
            if (pos.isFlying !== undefined)
                existing.isFlying = pos.isFlying;
        }
        return { previousMapId, player: existing };
    }
    static removePlayer(socketId) {
        const p = this.players.get(socketId);
        this.players.delete(socketId);
        return p;
    }
    static getAllPlayers() {
        return Array.from(this.players.values());
    }
    static getPlayersInMap(mapId) {
        const list = [];
        for (const p of this.players.values()) {
            if ((p.mapId || exports.DEFAULT_MAP_ID) === mapId) {
                list.push(p);
            }
        }
        return list;
    }
    static getActiveMapIds() {
        const ids = new Set();
        for (const p of this.players.values()) {
            ids.add(p.mapId || exports.DEFAULT_MAP_ID);
        }
        return Array.from(ids);
    }
    static getMonsters(mapId) {
        if (!mapId)
            return this.monsters;
        return this.monsters.filter((m) => m.mapId === mapId);
    }
    static damageMonster(monsterId, damage) {
        const mon = this.monsters.find((m) => m.id === monsterId);
        if (!mon)
            return { killed: false };
        mon.hp = Math.max(0, mon.hp - damage);
        if (mon.hp <= 0) {
            mon.hp = mon.maxHp;
            return { monster: mon, killed: true };
        }
        return { monster: mon, killed: false };
    }
}
exports.WorldService = WorldService;
