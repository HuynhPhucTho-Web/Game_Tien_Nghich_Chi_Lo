"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CharacterService = void 0;
const db_js_1 = require("../database/db.js");
const mongoClient_js_1 = require("../database/mongoClient.js");
class CharacterService {
    /**
     * Lấy dữ liệu nhân vật, ưu tiên RAM Cache rồi đến MongoDB
     */
    static async getCharacter(userId, defaultName) {
        let char = await db_js_1.db.getCharacterByUserId(userId);
        if (!char) {
            char = await db_js_1.db.createDefaultCharacter(userId, defaultName || 'Đạo Hữu');
        }
        return char;
    }
    static async getCharacterList(userId) {
        const chars = await db_js_1.db.getCharactersByUserId(userId);
        return chars;
    }
    static async createCharacter(userId, name, faction, spiritualRoot, serverId) {
        const char = await db_js_1.db.createDefaultCharacter(userId, name, faction, spiritualRoot, serverId);
        return char;
    }
    static async deleteCharacter(userId, characterId) {
        return await db_js_1.db.deleteCharacter(userId, characterId);
    }
    /**
     * Lưu tiến trình nhân vật.
     * isCritical = true -> Write-Through tức thì xuống MongoDB (đột phá, nhặt đồ hiếm, trả quest)
     * isCritical = false -> Ghi vào RAM Cache, đợi chu kỳ Batch Save (bulkWrite) mỗi 3 phút
     */
    static async saveProgress(characterData, isCritical = false) {
        if (!characterData || !characterData.userId)
            return false;
        await db_js_1.db.saveCharacter(characterData, isCritical);
        return true;
    }
    /**
     * Đột phá cảnh giới - Sự kiện cực kỳ quan trọng cần lưu tức thời vào DB
     */
    static async recordBreakthrough(userId, newRealmIndex, newRealmName) {
        const char = await db_js_1.db.getCharacterByUserId(userId);
        if (!char)
            return false;
        const oldRealmIndex = char.realmIndex;
        char.realmIndex = newRealmIndex;
        if (char.cultivation) {
            char.cultivation.realmIndex = newRealmIndex;
            char.cultivation.realmName = newRealmName;
            if (!char.cultivation.breakthroughHistory)
                char.cultivation.breakthroughHistory = [];
            char.cultivation.breakthroughHistory.push({
                fromRealm: `Realm_${oldRealmIndex}`,
                toRealm: newRealmName,
                timestamp: Date.now(),
                success: true
            });
        }
        return await (0, mongoClient_js_1.saveCriticalCharacterData)(userId, char, `BREAKTHROUGH_${newRealmName}`);
    }
    /**
     * Bảng xếp hạng Tiên Bảng - Tối ưu bằng MongoDB Index { realmIndex: -1, tuViExp: -1 }
     */
    static async getLeaderboard() {
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.playersCollection) {
            try {
                const topPlayers = await mongoClient_js_1.playersCollection
                    .find({})
                    .sort({ realmIndex: -1, tuViExp: -1 })
                    .limit(10)
                    .toArray();
                return topPlayers.map(c => ({
                    name: c.name,
                    realmIndex: c.realmIndex,
                    ancientGodStars: c.ancientGodStars,
                    spiritStones: c.spiritStones,
                    title: c.title || 'Tu Tiên Giả'
                }));
            }
            catch (err) {
                console.warn('⚠️ Lỗi truy vấn Leaderboard từ MongoDB:', err);
            }
        }
        const all = await db_js_1.db.getAllCharacters();
        return all
            .sort((a, b) => (b.realmIndex * 100000 + b.tuViExp) - (a.realmIndex * 100000 + a.tuViExp))
            .slice(0, 10)
            .map(c => ({
            name: c.name,
            realmIndex: c.realmIndex,
            ancientGodStars: c.ancientGodStars,
            spiritStones: c.spiritStones,
            title: c.title || 'Tu Tiên Giả'
        }));
    }
}
exports.CharacterService = CharacterService;
