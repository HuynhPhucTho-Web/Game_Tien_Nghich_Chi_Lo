"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupSocketHandlers = setupSocketHandlers;
const WorldService_js_1 = require("../services/WorldService.js");
const mongoClient_js_1 = require("../database/mongoClient.js");
const mapRoom = (mapId) => `map:${mapId}`;
function setupSocketHandlers(io) {
    // Đồng bộ vị trí thời gian thực 10Hz theo từng phòng bản đồ (mapId room)
    setInterval(() => {
        const activeMaps = WorldService_js_1.WorldService.getActiveMapIds();
        for (let i = 0; i < activeMaps.length; i++) {
            const mId = activeMaps[i];
            const players = WorldService_js_1.WorldService.getPlayersInMap(mId);
            if (players.length > 0) {
                io.to(mapRoom(mId)).emit('world:sync_players', players);
            }
        }
    }, 100);
    io.on('connection', (socket) => {
        // 1. Người chơi tham gia thế giới (vào đúng phòng bản đồ)
        socket.on('player:join', async (playerData) => {
            playerData.id = socket.id;
            const targetMapId = playerData.mapId || WorldService_js_1.DEFAULT_MAP_ID;
            playerData.mapId = targetMapId;
            // Đảm bảo mỗi tài khoản / nhân vật chỉ có duy nhất 1 phiên hoạt động trong thế giới
            if (playerData.userId || playerData.characterId) {
                const existingForUser = WorldService_js_1.WorldService.getAllPlayers().filter((p) => p.id !== socket.id &&
                    ((playerData.userId && p.userId === playerData.userId) ||
                        (playerData.characterId && p.characterId === playerData.characterId)));
                for (const oldPlayer of existingForUser) {
                    WorldService_js_1.WorldService.removePlayer(oldPlayer.id);
                    const oldMapId = oldPlayer.mapId || WorldService_js_1.DEFAULT_MAP_ID;
                    io.to(mapRoom(oldMapId)).emit('player:left', oldPlayer.id);
                    io.sockets.sockets.get(oldPlayer.id)?.disconnect(true);
                }
            }
            const targetUserId = playerData.userId || socket.id;
            WorldService_js_1.WorldService.addPlayer(socket.id, playerData);
            socket.join(mapRoom(targetMapId));
            let cached = mongoClient_js_1.activePlayersMap.get(targetUserId);
            if (!cached && mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.playersCollection) {
                try {
                    const doc = await mongoClient_js_1.playersCollection.findOne({
                        $or: [{ userId: targetUserId }, { accountId: targetUserId }],
                    });
                    if (doc) {
                        cached = doc;
                        mongoClient_js_1.activePlayersMap.set(targetUserId, doc);
                    }
                }
                catch {
                    // Ignore
                }
            }
            if (cached) {
                cached.position = {
                    x: playerData.x,
                    y: playerData.y,
                    z: playerData.z,
                    yaw: playerData.yaw,
                    isFlying: playerData.isFlying,
                    currentMap: targetMapId,
                };
                cached.lastLogin = new Date();
            }
            socket.emit('world:init', {
                selfId: socket.id,
                mapId: targetMapId,
                players: WorldService_js_1.WorldService.getPlayersInMap(targetMapId),
                monsters: WorldService_js_1.WorldService.getMonsters(targetMapId),
            });
            socket.to(mapRoom(targetMapId)).emit('player:joined', playerData);
            io.emit('chat:message', {
                id: 'sys_' + Date.now(),
                sender: 'Thiên Đạo Hồng Chung',
                text: `Đạo hữu [${playerData.name}] đã ngự kiếm tiến vào Thiên Hà Tiên Cảnh!`,
                timestamp: Date.now(),
                isSystem: true,
            });
        });
        // 2. Chuyển đổi bản đồ qua Cổng Dịch Chuyển
        socket.on('player:switch_map', (data) => {
            const newMapId = data.mapId || WorldService_js_1.DEFAULT_MAP_ID;
            const { previousMapId, player } = WorldService_js_1.WorldService.switchPlayerMap(socket.id, newMapId, data);
            if (previousMapId !== newMapId) {
                socket.leave(mapRoom(previousMapId));
                socket.to(mapRoom(previousMapId)).emit('player:left', socket.id);
            }
            socket.join(mapRoom(newMapId));
            socket.emit('world:init', {
                selfId: socket.id,
                mapId: newMapId,
                players: WorldService_js_1.WorldService.getPlayersInMap(newMapId),
                monsters: WorldService_js_1.WorldService.getMonsters(newMapId),
            });
            if (player) {
                socket.to(mapRoom(newMapId)).emit('player:joined', player);
            }
        });
        // 3. Di chuyển / Vị trí thời gian thực -> LƯU TẠM TRÊN RAM
        socket.on('player:move', (data) => {
            WorldService_js_1.WorldService.updatePlayer(socket.id, data);
            const current = WorldService_js_1.WorldService.getPlayer(socket.id);
            const currentMapId = current?.mapId || WorldService_js_1.DEFAULT_MAP_ID;
            const uid = data.userId || socket.id;
            const cached = mongoClient_js_1.activePlayersMap.get(uid);
            if (cached && data.x !== undefined && data.y !== undefined && data.z !== undefined) {
                cached.position = {
                    x: data.x,
                    y: data.y,
                    z: data.z,
                    yaw: data.yaw ?? cached.position.yaw,
                    isFlying: data.isFlying ?? cached.position.isFlying,
                    currentMap: currentMapId,
                };
                if (data.hp !== undefined)
                    cached.hp = data.hp;
                if (data.maxHp !== undefined)
                    cached.maxHp = data.maxHp;
            }
        });
        // 4. Thi triển kỹ năng (broadcast trong cùng map)
        socket.on('player:cast_skill', (packet) => {
            packet.playerId = socket.id;
            const currentMapId = WorldService_js_1.WorldService.getPlayer(socket.id)?.mapId || WorldService_js_1.DEFAULT_MAP_ID;
            socket.to(mapRoom(currentMapId)).emit('player:skill_casted', packet);
        });
        // 4b. Đổi Đạo Hiệu thời gian thực
        socket.on('player:rename', (data) => {
            const nextName = data?.name?.trim();
            if (nextName) {
                WorldService_js_1.WorldService.updatePlayer(socket.id, { name: nextName });
            }
        });
        // 5. Lưu tức thời khi có sự kiện quan trọng
        socket.on('player:critical_save', async (data) => {
            if (data && data.character) {
                await (0, mongoClient_js_1.saveCriticalCharacterData)(data.userId, data.character, data.reason || 'SOCKET_CRITICAL');
            }
        });
        // 6. Chat thế giới
        socket.on('chat:send', (msg) => {
            const packet = {
                id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
                senderId: socket.id,
                sender: msg.sender || 'Đạo Hữu',
                text: msg.text,
                timestamp: Date.now(),
            };
            io.emit('chat:message', packet);
        });
        // 7. Tấn công quái vật đồng bộ theo map
        socket.on('monster:damage', (data) => {
            const result = WorldService_js_1.WorldService.damageMonster(data.monsterId, data.damage);
            if (result.monster) {
                io.to(mapRoom(result.monster.mapId)).emit('monster:updated', {
                    id: result.monster.id,
                    hp: result.monster.hp,
                    killed: result.killed,
                });
            }
        });
        // 8. Ngắt kết nối
        socket.on('disconnect', async () => {
            const removed = WorldService_js_1.WorldService.removePlayer(socket.id);
            if (removed) {
                const currentMapId = removed.mapId || WorldService_js_1.DEFAULT_MAP_ID;
                socket.to(mapRoom(currentMapId)).emit('player:left', socket.id);
                io.emit('chat:message', {
                    id: 'sys_' + Date.now(),
                    sender: 'Thiên Hà Tiên Cảnh',
                    text: `Đạo hữu [${removed.name}] đã rời khỏi Tiên Môn, tạm thời bế quan.`,
                    timestamp: Date.now(),
                    isSystem: true,
                });
                const cached = mongoClient_js_1.activePlayersMap.get(socket.id) ||
                    Array.from(mongoClient_js_1.activePlayersMap.values()).find((p) => p.name === removed.name);
                if (cached) {
                    cached.position = {
                        x: removed.x,
                        y: removed.y,
                        z: removed.z,
                        yaw: removed.yaw,
                        isFlying: removed.isFlying,
                        currentMap: currentMapId,
                    };
                    await (0, mongoClient_js_1.saveCriticalCharacterData)(cached.userId, cached, 'PLAYER_DISCONNECT');
                }
            }
        });
    });
}
