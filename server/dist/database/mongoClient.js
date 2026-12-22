"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.activePlayersMap = exports.isConnectedToMongo = exports.auditLogsCollection = exports.questsCollection = exports.playersCollection = exports.accountsCollection = exports.db = exports.mongoClient = void 0;
exports.connectGameDatabase = connectGameDatabase;
exports.batchSavePlayerStates = batchSavePlayerStates;
exports.saveCriticalCharacterData = saveCriticalCharacterData;
exports.saveStoryProgress = saveStoryProgress;
exports.startBatchSaveScheduler = startBatchSaveScheduler;
exports.flushAndClose = flushAndClose;
const mongodb_1 = require("mongodb");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const uri = process.env.MONGODB_URI ||
    process.env.MONGO_URI ||
    "mongodb+srv://thokey190704_db_user:vEGStkfWUStsXpa3@admintienton.0sxlijo.mongodb.net/ThienHaTienCanhDB?retryWrites=true&w=majority&maxPoolSize=5&minPoolSize=1&maxIdleTimeMS=30000";
const dbName = process.env.DB_NAME || "ThienHaTienCanhDB";
exports.mongoClient = new mongodb_1.MongoClient(uri, {
    serverApi: {
        version: mongodb_1.ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    },
    connectTimeoutMS: 8000,
    socketTimeoutMS: 30000,
    maxPoolSize: 5,
    minPoolSize: 1,
    maxIdleTimeMS: 30000,
});
exports.isConnectedToMongo = false;
// RAM Cache giữ dữ liệu người chơi đang hoạt động (Game Loop Optimization)
exports.activePlayersMap = new Map();
let batchTimer = null;
/**
 * Khởi tạo kết nối MongoDB và thiết lập các Indexes tối ưu
 */
async function connectGameDatabase() {
    try {
        await exports.mongoClient.connect();
        exports.db = exports.mongoClient.db(dbName);
        exports.accountsCollection = exports.db.collection('accounts');
        exports.playersCollection = exports.db.collection('players');
        exports.questsCollection = exports.db.collection('quests');
        exports.auditLogsCollection = exports.db.collection('audit_logs');
        // 1. TẠO INDEXES CHO ACCOUNTS
        await exports.accountsCollection.createIndex({ id: 1 }, { unique: true });
        await exports.accountsCollection.createIndex({ username: 1 }, { unique: true });
        // 2. TẠO INDEXES TỐI ƯU TRUY VẤN CHO PLAYERS (Sub-millisecond)
        // Hỗ trợ 1 tài khoản nhiều nhân vật (không unique trên userId/accountId)
        await exports.playersCollection.createIndex({ id: 1 }, { unique: true, sparse: true });
        await exports.playersCollection.createIndex({ userId: 1 });
        await exports.playersCollection.createIndex({ accountId: 1 }, { sparse: true });
        await exports.playersCollection.createIndex({ realmIndex: 1 });
        await exports.playersCollection.createIndex({ tuViExp: -1 });
        await exports.playersCollection.createIndex({ "cultivation.realmId": 1 });
        await exports.playersCollection.createIndex({ "storyProgress.currentQuestId": 1 });
        await exports.playersCollection.createIndex({ lastSavedAt: -1 });
        await exports.playersCollection.createIndex({ lastLogin: -1 });
        exports.isConnectedToMongo = true;
        console.log(`🟢 [MongoDB] Kết nối thành công Cơ sở dữ liệu [${dbName}] & Đã tạo Indexes tối ưu!`);
        // Bắt đầu chu kỳ định kỳ Batch Save
        startBatchSaveScheduler();
        return true;
    }
    catch (error) {
        console.error("🔴 [MongoDB] Lỗi kết nối cơ sở dữ liệu MongoDB Atlas:", error);
        exports.isConnectedToMongo = false;
        return false;
    }
}
/**
 * 1. CHIẾN LƯỢC BULK WRITE / BATCH SAVE (Chống nghẽn I/O đĩa cứng & network)
 * Định kỳ mỗi 3-5 phút hoặc khi tắt server, gom các thay đổi từ RAM và batch write
 */
async function batchSavePlayerStates(playersMap = exports.activePlayersMap) {
    if (!exports.isConnectedToMongo || playersMap.size === 0)
        return 0;
    const bulkOps = [];
    const now = new Date();
    playersMap.forEach((playerData, key) => {
        const filter = playerData.id
            ? { id: playerData.id }
            : playerData.accountId
                ? { $or: [{ accountId: playerData.accountId }, { userId: playerData.userId }] }
                : { userId: playerData.userId || key };
        bulkOps.push({
            updateOne: {
                filter,
                update: {
                    $set: {
                        id: playerData.id,
                        userId: playerData.userId,
                        accountId: playerData.accountId || playerData.userId,
                        name: playerData.name,
                        avatar: playerData.avatar,
                        modelId: playerData.modelId,
                        skinTexture: playerData.skinTexture,
                        title: playerData.title,
                        faction: playerData.faction,
                        spiritualRoot: playerData.spiritualRoot,
                        serverId: playerData.serverId,
                        hp: playerData.hp,
                        maxHp: playerData.maxHp,
                        mp: playerData.mp,
                        maxMp: playerData.maxMp,
                        shield: playerData.shield,
                        maxShield: playerData.maxShield,
                        spiritStones: playerData.spiritStones,
                        celestialStones: playerData.celestialStones || 0,
                        realmIndex: playerData.realmIndex,
                        tuViExp: playerData.tuViExp,
                        comprehension: playerData.comprehension,
                        ancientGodStars: playerData.ancientGodStars,
                        lifespanRemaining: playerData.lifespanRemaining,
                        lifespanMax: playerData.lifespanMax,
                        questIndex: playerData.questIndex,
                        questProgress: playerData.questProgress,
                        cultivation: playerData.cultivation,
                        storyProgress: playerData.storyProgress,
                        inventory: playerData.inventory,
                        position: playerData.position,
                        lastSavedAt: Date.now(),
                        lastUpdated: now
                    }
                },
                upsert: true
            }
        });
    });
    if (bulkOps.length === 0)
        return 0;
    try {
        const result = await exports.playersCollection.bulkWrite(bulkOps, { ordered: false });
        const count = (result.modifiedCount || 0) + (result.upsertedCount || 0);
        console.log(`💾 [MongoDB Batch Save] Đã đồng bộ ${count} trạng thái nhân vật xuống MongoDB thành công.`);
        return count;
    }
    catch (error) {
        console.error("🔴 [MongoDB] Lỗi khi thực hiện Batch Save:", error);
        return 0;
    }
}
/**
 * 2. GHI DỮ LIỆU TỨC THỜI CHO CÁC SỰ KIỆN QUAN TRỌNG (Write-Through)
 * Đột phá cảnh giới, nhận bảo vật hiếm (Thiên Nghịch Châu, Trúc Cơ Đan), hoàn thành cốt truyện lớn
 */
async function saveCriticalCharacterData(accountIdOrUserId, characterData, reason = 'CRITICAL_EVENT') {
    // Cập nhật RAM Cache ngay lập tức
    exports.activePlayersMap.set(characterData.userId, characterData);
    if (!exports.isConnectedToMongo)
        return false;
    try {
        const filter = characterData.id
            ? { id: characterData.id }
            : characterData.accountId
                ? { $or: [{ accountId: characterData.accountId }, { userId: accountIdOrUserId }] }
                : { userId: accountIdOrUserId };
        characterData.lastSavedAt = Date.now();
        characterData.lastUpdated = new Date();
        await exports.playersCollection.updateOne(filter, {
            $set: {
                ...characterData,
                lastUpdated: new Date()
            }
        }, { upsert: true });
        // Ghi nhật ký sự kiện quan trọng (Audit log)
        await exports.auditLogsCollection.insertOne({
            accountId: characterData.accountId,
            userId: characterData.userId,
            reason,
            realmIndex: characterData.realmIndex,
            tuViExp: characterData.tuViExp,
            timestamp: new Date()
        });
        console.log(`⚡ [MongoDB Critical] Lưu tức thì [${reason}] cho nhân vật: [${characterData.name}] (${accountIdOrUserId})`);
        return true;
    }
    catch (error) {
        console.error(`🔴 [MongoDB Critical] Lỗi lưu dữ liệu quan trọng (${reason}):`, error);
        return false;
    }
}
/**
 * Lưu tiến trình cốt truyện chi tiết
 */
async function saveStoryProgress(userId, storyProgress) {
    const cached = exports.activePlayersMap.get(userId);
    if (cached) {
        cached.storyProgress = storyProgress;
        cached.questIndex = storyProgress.questIndex;
        cached.questProgress = storyProgress.questProgress;
    }
    if (!exports.isConnectedToMongo)
        return false;
    try {
        await exports.playersCollection.updateOne({ userId }, {
            $set: {
                storyProgress,
                questIndex: storyProgress.questIndex,
                questProgress: storyProgress.questProgress,
                lastUpdated: new Date()
            }
        }, { upsert: false });
        return true;
    }
    catch (error) {
        console.error(`🔴 [MongoDB] Lỗi lưu tiến trình cốt truyện của ${userId}:`, error);
        return false;
    }
}
/**
 * Khởi động lịch trình tự động Batch Save mỗi 3 phút
 */
function startBatchSaveScheduler(intervalMs = 180000) {
    if (batchTimer)
        clearInterval(batchTimer);
    const interval = Number(process.env.BATCH_SAVE_INTERVAL_MS) || intervalMs;
    batchTimer = setInterval(async () => {
        if (exports.activePlayersMap.size > 0) {
            console.log(`⏰ [Auto Scheduler] Bắt đầu đồng bộ định kỳ (${exports.activePlayersMap.size} nhân vật đang online)...`);
            await batchSavePlayerStates(exports.activePlayersMap);
        }
    }, interval);
    console.log(`⏱️ [Scheduler] Lịch trình Batch Save tự động kích hoạt (Chu kỳ: ${interval / 1000}s).`);
}
/**
 * Dọn dẹp và flush toàn bộ dữ liệu trước khi shutdown server
 */
async function flushAndClose() {
    console.log('🛑 [Shutdown] Đang đồng bộ toàn bộ dữ liệu người chơi trước khi ngắt kết nối...');
    if (batchTimer)
        clearInterval(batchTimer);
    await batchSavePlayerStates(exports.activePlayersMap);
    if (exports.mongoClient) {
        await exports.mongoClient.close();
        console.log('🟢 [MongoDB] Đã đóng kết nối an toàn.');
    }
}
