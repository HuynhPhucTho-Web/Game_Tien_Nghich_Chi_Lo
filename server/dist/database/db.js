"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const mongoClient_js_1 = require("./mongoClient.js");
class HybridGameDatabase {
    localDbPath;
    localData;
    constructor() {
        const dataDir = path_1.default.resolve(process.cwd(), 'data');
        if (!fs_1.default.existsSync(dataDir)) {
            fs_1.default.mkdirSync(dataDir, { recursive: true });
        }
        this.localDbPath = path_1.default.join(dataDir, 'database.json');
        this.localData = this.loadLocal();
    }
    loadLocal() {
        if (fs_1.default.existsSync(this.localDbPath)) {
            try {
                const raw = fs_1.default.readFileSync(this.localDbPath, 'utf-8');
                return JSON.parse(raw);
            }
            catch (err) {
                console.error('Error reading database file, initializing clean database:', err);
            }
        }
        const initial = {
            users: {},
            characters: {}
        };
        this.saveLocal(initial);
        return initial;
    }
    saveLocal(dataToSave) {
        const toSave = dataToSave || this.localData;
        try {
            fs_1.default.writeFileSync(this.localDbPath, JSON.stringify(toSave, null, 2), 'utf-8');
        }
        catch (err) {
            console.error('Error saving local database file:', err);
        }
    }
    // =========================================================================
    // XỬ LÝ TÀI KHOẢN (ACCOUNTS / USERS)
    // =========================================================================
    async getUserByUsername(username) {
        const cleanUser = username.trim().toLowerCase();
        // 1. Thử lấy từ MongoDB
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.accountsCollection) {
            try {
                const doc = await mongoClient_js_1.accountsCollection.findOne({
                    username: { $regex: new RegExp(`^${cleanUser}$`, 'i') }
                });
                if (doc)
                    return doc;
            }
            catch (err) {
                console.warn('⚠️ Lỗi truy vấn account từ MongoDB, thử fallback local cache:', err);
            }
        }
        // 2. Fallback local cache
        return this.localData.users[cleanUser];
    }
    async getUserById(userId) {
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.accountsCollection) {
            try {
                const doc = await mongoClient_js_1.accountsCollection.findOne({ id: userId });
                if (doc)
                    return doc;
            }
            catch (err) {
                console.warn('⚠️ Lỗi truy vấn account by id từ MongoDB:', err);
            }
        }
        return Object.values(this.localData.users).find(u => u.id === userId);
    }
    async getUserByEmail(email) {
        const cleanEmail = email.trim().toLowerCase();
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.accountsCollection) {
            try {
                const doc = await mongoClient_js_1.accountsCollection.findOne({ email: cleanEmail });
                if (doc)
                    return doc;
            }
            catch (err) { }
        }
        return Object.values(this.localData.users).find(u => u.email?.toLowerCase() === cleanEmail);
    }
    async createUser(username, passwordHash, role = 'player', email) {
        const cleanUser = username.trim();
        const userId = 'usr_' + Math.random().toString(36).substring(2, 9);
        const user = {
            id: userId,
            username: cleanUser,
            email: email?.trim().toLowerCase(),
            passwordHash,
            role,
            status: 'active',
            createdAt: Date.now(),
            lastLoginAt: Date.now()
        };
        // 1. Lưu vào MongoDB
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.accountsCollection) {
            try {
                await mongoClient_js_1.accountsCollection.insertOne(user);
                console.log(`👤 [MongoDB] Tạo mới tài khoản: [${cleanUser}] (ID: ${userId})`);
            }
            catch (err) {
                console.error('🔴 [MongoDB] Lỗi khi tạo tài khoản trên MongoDB:', err);
            }
        }
        // 2. Lưu đồng bộ file cục bộ
        this.localData.users[cleanUser.toLowerCase()] = user;
        this.saveLocal();
        return user;
    }
    async updateLastLogin(userId) {
        const now = Date.now();
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.accountsCollection) {
            try {
                await mongoClient_js_1.accountsCollection.updateOne({ id: userId }, { $set: { lastLoginAt: now } });
            }
            catch (err) {
                console.error('🔴 [MongoDB] Lỗi update last login:', err);
            }
        }
    }
    // =========================================================================
    // XỬ LÝ DỮ LIỆU NHÂN VẬT & CỐT TRUYỆN (CHARACTERS & STORY PROGRESS)
    // =========================================================================
    async getCharacterByUserId(userId) {
        // 1. Kiểm tra RAM Cache (tối ưu sub-millisecond truy vấn cho game loop)
        if (mongoClient_js_1.activePlayersMap.has(userId)) {
            return mongoClient_js_1.activePlayersMap.get(userId);
        }
        // 2. Truy vấn MongoDB Atlas
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.playersCollection) {
            try {
                const doc = await mongoClient_js_1.playersCollection.findOne({
                    $or: [{ userId }, { accountId: userId }]
                });
                if (doc) {
                    mongoClient_js_1.activePlayersMap.set(userId, doc);
                    return doc;
                }
            }
            catch (err) {
                console.warn('⚠️ Lỗi lấy character từ MongoDB:', err);
            }
        }
        // 3. Fallback local cache
        const localChar = this.localData.characters[userId];
        if (localChar) {
            mongoClient_js_1.activePlayersMap.set(userId, localChar);
            return localChar;
        }
        return undefined;
    }
    createDefaultStoryProgress() {
        return {
            currentQuestId: 0,
            questIndex: 0,
            questProgress: 0,
            chapter: 'Nhất Bộ',
            completedQuests: [],
            npcDialogFlags: {
                situ_nan: { talked: false, talkCount: 0, lastInteractionAt: 0 },
                sect_master: { talked: false, talkCount: 0, lastInteractionAt: 0 },
                alchemist: { talked: false, talkCount: 0, lastInteractionAt: 0 },
                li_muwan: { talked: false, talkCount: 0, lastInteractionAt: 0 },
                ancient_god: { talked: false, talkCount: 0, lastInteractionAt: 0 }
            },
            storyFlags: {
                thien_nghich_chau_awakened: false,
                gia_nhap_tien_tong: false
            },
            domainRealm: {
                name: 'Chưa thức tỉnh',
                level: 0,
                comprehensionProgress: 0,
                intent: 'Hỗn Độn Sơ Khai'
            }
        };
    }
    async updatePassword(username, newPasswordHash) {
        const cleanUser = username.trim().toLowerCase();
        const user = await this.getUserByUsername(cleanUser);
        if (!user)
            return false;
        user.passwordHash = newPasswordHash;
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.accountsCollection) {
            try {
                await mongoClient_js_1.accountsCollection.updateOne({ id: user.id }, { $set: { passwordHash: newPasswordHash } });
            }
            catch (err) {
                console.error('🔴 [MongoDB] Lỗi cập nhật mật khẩu:', err);
            }
        }
        this.localData.users[cleanUser] = user;
        this.saveLocal();
        return true;
    }
    async getCharactersByUserId(userId) {
        const results = [];
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.playersCollection) {
            try {
                const list = await mongoClient_js_1.playersCollection.find({
                    $or: [{ userId }, { accountId: userId }]
                }).toArray();
                if (list && list.length > 0)
                    return list;
            }
            catch (err) {
                console.warn('⚠️ Lỗi getCharactersByUserId từ MongoDB:', err);
            }
        }
        // Local check
        for (const char of Object.values(this.localData.characters)) {
            if (char.userId === userId || char.accountId === userId) {
                results.push(char);
            }
        }
        return results;
    }
    async deleteCharacter(userId, characterId) {
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.playersCollection) {
            try {
                const filter = { $or: [{ userId }, { accountId: userId }] };
                if (characterId)
                    filter.id = characterId;
                await mongoClient_js_1.playersCollection.deleteOne(filter);
            }
            catch (err) {
                console.error('🔴 [MongoDB] Lỗi xóa nhân vật:', err);
            }
        }
        if (this.localData.characters[userId]) {
            delete this.localData.characters[userId];
            mongoClient_js_1.activePlayersMap.delete(userId);
            this.saveLocal();
            return true;
        }
        return false;
    }
    async createDefaultCharacter(userId, name, faction = 'Vô Cực Kiếm Tôn', spiritualRoot = 'Thiên Linh Căn (Thủy • Lôi)', serverId = 's1') {
        const charId = 'char_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        const character = {
            id: charId,
            userId,
            accountId: userId,
            name,
            title: 'Tân Thủ Đạo Hữu',
            faction,
            spiritualRoot,
            serverId,
            hp: 1380,
            maxHp: 1380,
            mp: 1000,
            maxMp: 1000,
            shield: 260,
            maxShield: 600,
            spiritStones: 300,
            celestialStones: 0,
            realmIndex: 0,
            tuViExp: 250,
            comprehension: 10,
            ancientGodStars: 1,
            lifespanRemaining: 88,
            lifespanMax: 100,
            questIndex: 0,
            questProgress: 0,
            cultivation: {
                realmId: 'qi_1',
                realmIndex: 0,
                realmName: 'Ngưng Khí',
                stage: 'Tầng 3 / 15',
                tuViExp: 250,
                expRequired: 1000,
                comprehension: 10,
                ancientGodStars: 1,
                lifespanRemaining: 88,
                lifespanMax: 100,
                breakthroughHistory: []
            },
            storyProgress: this.createDefaultStoryProgress(),
            inventory: [
                {
                    id: 'item_1',
                    itemId: 'ngung_khi_dan',
                    name: 'Ngưng Khí Đan',
                    count: 5,
                    type: 'pill',
                    quality: 'common',
                    description: 'Linh đan luyện từ Linh Thảo trăm năm, giúp tăng 450 Tu Vi & 12 Ngộ Đạo.'
                },
                {
                    id: 'item_2',
                    itemId: 'ho_than_phu',
                    name: 'Huyền Vũ Hộ Thân Phù',
                    count: 3,
                    type: 'artifact',
                    quality: 'rare',
                    description: 'Bùa chú hộ thân cấp bậc Hoàng cấp, tạo khiên 350 Shield bảo vệ thân thể.'
                },
                {
                    id: 'item_3',
                    itemId: 'thanh_phong_kiem',
                    name: 'Thanh Phong Kiếm',
                    count: 1,
                    type: 'equipment',
                    quality: 'common',
                    slot: 'weapon',
                    description: 'Hạ phẩm linh kiếm, tăng 35 Sát Thương Công Kích & tốc độ Ngự Kiếm.'
                },
                {
                    id: 'item_4',
                    itemId: 'van_nam_linh_thao',
                    name: 'Vạn Năm Linh Chi',
                    count: 2,
                    type: 'material',
                    quality: 'rare',
                    description: 'Dược liệu quý hiếm mọc trên vách đá Đan Đỉnh Điện, dùng để luyện Thần Đan.'
                }
            ],
            position: {
                x: 0,
                y: 0.0,
                z: 9.5,
                yaw: Math.PI,
                isFlying: false,
                currentMap: 'ThienHaTong'
            },
            lastSavedAt: Date.now(),
            lastLogin: new Date(),
            lastUpdated: new Date()
        };
        // Đưa vào RAM Cache
        mongoClient_js_1.activePlayersMap.set(userId, character);
        // Lưu ngay lập tức vào MongoDB
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.playersCollection) {
            try {
                await mongoClient_js_1.playersCollection.updateOne({ userId }, { $set: character }, { upsert: true });
                console.log(`🗡️ [MongoDB] Tạo nhân vật & cốt truyện khởi đầu cho [${name}] (${userId})`);
            }
            catch (err) {
                console.error('🔴 [MongoDB] Lỗi tạo nhân vật trên MongoDB:', err);
            }
        }
        // Mirror sang local
        this.localData.characters[userId] = character;
        this.saveLocal();
        return character;
    }
    async saveCharacter(character, isCritical = false) {
        character.lastSavedAt = Date.now();
        character.lastUpdated = new Date();
        // 1. Luôn cập nhật RAM Cache tức thì
        mongoClient_js_1.activePlayersMap.set(character.userId, character);
        // 2. Nếu là sự kiện quan trọng (đột phá cảnh giới, hoàn thành nhiệm vụ lớn) -> Write-Through xuống DB
        if (isCritical) {
            await (0, mongoClient_js_1.saveCriticalCharacterData)(character.userId, character, 'CRITICAL_SAVE');
        }
        // 3. Mirror local
        this.localData.characters[character.userId] = character;
        this.saveLocal();
    }
    async getAllCharacters() {
        if (mongoClient_js_1.isConnectedToMongo && mongoClient_js_1.playersCollection) {
            try {
                const list = await mongoClient_js_1.playersCollection.find({}).toArray();
                return list;
            }
            catch (err) {
                console.warn('⚠️ Lỗi getAllCharacters từ MongoDB:', err);
            }
        }
        return Object.values(this.localData.characters);
    }
}
exports.db = new HybridGameDatabase();
