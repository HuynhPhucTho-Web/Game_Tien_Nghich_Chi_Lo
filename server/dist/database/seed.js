"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runDatabaseSeed = runDatabaseSeed;
const crypto_1 = __importDefault(require("crypto"));
const mongoClient_js_1 = require("./mongoClient.js");
const db_js_1 = require("./db.js");
const StoryService_js_1 = require("../services/StoryService.js");
function hashPassword(password) {
    const secret = process.env.JWT_SECRET || 'thien_ha_tien_canh_secret';
    return crypto_1.default.createHmac('sha256', secret).update(password).digest('hex');
}
async function runDatabaseSeed() {
    console.log('✦ Đang kiểm tra kết nối CSDL để khởi tạo dữ liệu mẫu...');
    const ok = await (0, mongoClient_js_1.connectGameDatabase)();
    if (!ok) {
        console.warn('⚠️ Không thể kết nối MongoDB Atlas, chuyển sang nạp dữ liệu mẫu vào Local Database (database.json)...');
    }
    else {
        console.log('✦ Đang đồng bộ danh mục nhiệm vụ cốt truyện (quests collection)...');
        for (const q of StoryService_js_1.SERVER_STORY_QUESTS) {
            await mongoClient_js_1.questsCollection.updateOne({ id: q.id }, { $set: { ...q, updatedAt: new Date() } }, { upsert: true });
        }
        console.log(`✅ Đã nạp ${StoryService_js_1.SERVER_STORY_QUESTS.length} chương cốt truyện vào CSDL.`);
    }
    // Danh sách tài khoản mẫu
    const sampleAccounts = [
        {
            username: 'admin',
            password: '123',
            role: 'admin',
            character: {
                name: 'Tiên Đế Tiêu Dao',
                title: 'Chí Tôn Vấn Đỉnh - Vạn Tiên Chi Tổ',
                hp: 9800,
                maxHp: 9800,
                mp: 8500,
                maxMp: 8500,
                shield: 3500,
                maxShield: 3500,
                spiritStones: 999999,
                celestialStones: 50000,
                realmIndex: 7, // Vấn Đỉnh Đại Viên Mãn
                tuViExp: 16000,
                comprehension: 500,
                ancientGodStars: 4,
                lifespanRemaining: 7850,
                lifespanMax: 8000,
                questIndex: 6,
                questProgress: 0,
                cultivation: {
                    realmId: 'completion',
                    realmIndex: 7,
                    realmName: 'Vấn Đỉnh',
                    stage: 'Đại Viên Mãn',
                    tuViExp: 16000,
                    expRequired: 16000,
                    comprehension: 500,
                    ancientGodStars: 4,
                    lifespanRemaining: 7850,
                    lifespanMax: 8000,
                    breakthroughHistory: [
                        { fromRealm: 'Ngưng Khí', toRealm: 'Trúc Cơ', timestamp: Date.now() - 500000, success: true },
                        { fromRealm: 'Trúc Cơ', toRealm: 'Kết Đan', timestamp: Date.now() - 400000, success: true },
                        { fromRealm: 'Kết Đan', toRealm: 'Nguyên Anh', timestamp: Date.now() - 300000, success: true },
                        { fromRealm: 'Nguyên Anh', toRealm: 'Hóa Thần', timestamp: Date.now() - 200000, success: true },
                        { fromRealm: 'Hóa Thần', toRealm: 'Anh Biến', timestamp: Date.now() - 100000, success: true },
                        { fromRealm: 'Anh Biến', toRealm: 'Vấn Đỉnh', timestamp: Date.now() - 50000, success: true }
                    ]
                },
                storyProgress: {
                    currentQuestId: 6,
                    questIndex: 6,
                    questProgress: 0,
                    chapter: 'Hoàn Tất Nhất Bộ',
                    completedQuests: StoryService_js_1.SERVER_STORY_QUESTS.map(q => ({
                        questId: q.id,
                        chapter: q.chapter,
                        title: q.title,
                        completedAt: Date.now() - 100000,
                        rewardExp: q.rewardExp,
                        rewardComp: q.rewardComp,
                        rewardStones: q.rewardStones
                    })),
                    npcDialogFlags: {
                        situ_nan: { talked: true, talkCount: 15, lastInteractionAt: Date.now() },
                        sect_master: { talked: true, talkCount: 12, lastInteractionAt: Date.now() },
                        alchemist: { talked: true, talkCount: 8, lastInteractionAt: Date.now() },
                        li_muwan: { talked: true, talkCount: 20, lastInteractionAt: Date.now() },
                        ancient_god: { talked: true, talkCount: 10, lastInteractionAt: Date.now() }
                    },
                    storyFlags: {
                        thien_nghich_chau_awakened: true,
                        gia_nhap_tien_tong: true,
                        sinh_tu_y_canh_unlocked: true,
                        co_than_the_phach: true
                    },
                    domainRealm: {
                        name: 'Sinh Tử & Lục Đạo Luân Hồi',
                        level: 5,
                        comprehensionProgress: 100,
                        intent: 'Chưởng khống thiên địa quy tắc, một ý niệm sinh, một ý niệm diệt'
                    }
                },
                inventory: [
                    {
                        id: 'item_admin_1',
                        itemId: 'thien_nghich_chau',
                        name: 'Thiên Nghịch Châu (Bảo Vật)',
                        count: 1,
                        type: 'artifact',
                        quality: 'legendary',
                        slot: 'artifact',
                        equipped: true,
                        description: 'Chí bảo Nghịch Thiên đoạt tạo hóa, gia trì toàn bộ chỉ số tu tiên.'
                    },
                    {
                        id: 'item_admin_2',
                        itemId: 'tay_tuy_dan',
                        name: 'Cửu Chuyển Tẩy Tủy Đan',
                        count: 20,
                        type: 'pill',
                        quality: 'epic',
                        description: 'Tẩy kinh phạt tủy, gia tăng thọ nguyên và cường hóa căn cốt.'
                    },
                    {
                        id: 'item_admin_3',
                        itemId: 'truc_co_dan',
                        name: 'Trúc Cơ Linh Đan',
                        count: 50,
                        type: 'pill',
                        quality: 'rare',
                        description: 'Đan dược quý giá dùng để phá vỡ bình cảnh tu luyện.'
                    },
                    {
                        id: 'item_admin_4',
                        itemId: 'thanh_phong_kiem',
                        name: 'Thanh Phong Kiếm',
                        count: 1,
                        type: 'equipment',
                        quality: 'common',
                        slot: 'weapon',
                        equipped: true,
                        description: 'Hạ phẩm linh kiếm, tăng 35 Sát Thương Công Kích.'
                    }
                ],
                position: { x: 0, y: 11.5, z: -85.0, yaw: 0, isFlying: true }
            }
        },
        {
            username: 'tieuthuan',
            password: '123',
            role: 'player',
            character: {
                name: 'Bạch Tiểu Thuần',
                title: 'Đan Đạo Thiên Tài - Bất Tử Trúc Cơ',
                hp: 3100,
                maxHp: 3100,
                mp: 2200,
                maxMp: 2200,
                shield: 1200,
                maxShield: 1200,
                spiritStones: 5600,
                celestialStones: 120,
                realmIndex: 2, // Trúc Cơ Viên Mãn
                tuViExp: 2500,
                comprehension: 95,
                ancientGodStars: 2,
                lifespanRemaining: 195,
                lifespanMax: 200,
                questIndex: 4, // Đang làm Chương 5: Đào Hoa Ngộ Sinh Tử
                questProgress: 0,
                cultivation: {
                    realmId: 'foundation',
                    realmIndex: 2,
                    realmName: 'Trúc Cơ',
                    stage: 'Viên Mãn',
                    tuViExp: 2500,
                    expRequired: 2500,
                    comprehension: 95,
                    ancientGodStars: 2,
                    lifespanRemaining: 195,
                    lifespanMax: 200
                },
                storyProgress: {
                    currentQuestId: 4,
                    questIndex: 4,
                    questProgress: 0,
                    chapter: 'Nhất Bộ',
                    completedQuests: StoryService_js_1.SERVER_STORY_QUESTS.slice(0, 4).map(q => ({
                        questId: q.id,
                        chapter: q.chapter,
                        title: q.title,
                        completedAt: Date.now() - 80000,
                        rewardExp: q.rewardExp,
                        rewardComp: q.rewardComp,
                        rewardStones: q.rewardStones
                    })),
                    npcDialogFlags: {
                        situ_nan: { talked: true, talkCount: 3, lastInteractionAt: Date.now() },
                        sect_master: { talked: true, talkCount: 4, lastInteractionAt: Date.now() },
                        alchemist: { talked: true, talkCount: 6, lastInteractionAt: Date.now() },
                        li_muwan: { talked: false, talkCount: 0, lastInteractionAt: 0 },
                        ancient_god: { talked: false, talkCount: 0, lastInteractionAt: 0 }
                    },
                    storyFlags: {
                        thien_nghich_chau_awakened: true,
                        gia_nhap_tien_tong: true
                    },
                    domainRealm: {
                        name: 'Bất Tử Trường Sinh Ý Cảnh',
                        level: 1,
                        comprehensionProgress: 45,
                        intent: 'Trường sinh bất tử, nhục thân bất diệt'
                    }
                },
                inventory: [
                    {
                        id: 'item_tt_1',
                        itemId: 'truc_co_dan',
                        name: 'Trúc Cơ Linh Đan',
                        count: 3,
                        type: 'pill',
                        quality: 'rare',
                        description: 'Đan dược quý giá phá vỡ bình cảnh tu luyện.'
                    },
                    {
                        id: 'item_tt_2',
                        itemId: 'van_nam_linh_thao',
                        name: 'Vạn Năm Linh Chi',
                        count: 8,
                        type: 'material',
                        quality: 'rare',
                        description: 'Dược liệu quý hiếm dùng để luyện Thần Đan.'
                    },
                    {
                        id: 'item_tt_3',
                        itemId: 'ho_than_phu',
                        name: 'Huyền Vũ Hộ Thân Phù',
                        count: 5,
                        type: 'artifact',
                        quality: 'rare',
                        description: 'Bùa chú hộ mệnh tạo khiên 350 Shield.'
                    }
                ],
                position: { x: -67.55, y: 3.6, z: -39.0, yaw: 1.2, isFlying: false }
            }
        },
        {
            username: 'nguyenduy',
            password: '123',
            role: 'player',
            character: {
                name: 'Vương Lâm (Sát Lục)',
                title: 'Thiên Nghịch Chi Chủ - Thần Ma Đạo Nhân',
                hp: 6800,
                maxHp: 6800,
                mp: 5400,
                maxMp: 5400,
                shield: 2800,
                maxShield: 2800,
                spiritStones: 88888,
                celestialStones: 3500,
                realmIndex: 5, // Hóa Thần Viên Mãn
                tuViExp: 8000,
                comprehension: 280,
                ancientGodStars: 3,
                lifespanRemaining: 1980,
                lifespanMax: 2000,
                questIndex: 5,
                questProgress: 1,
                cultivation: {
                    realmId: 'spirit',
                    realmIndex: 5,
                    realmName: 'Hóa Thần',
                    stage: 'Viên Mãn',
                    tuViExp: 8000,
                    expRequired: 8000,
                    comprehension: 280,
                    ancientGodStars: 3,
                    lifespanRemaining: 1980,
                    lifespanMax: 2000
                },
                storyProgress: {
                    currentQuestId: 5,
                    questIndex: 5,
                    questProgress: 1,
                    chapter: 'Chuyển Tiếp',
                    completedQuests: StoryService_js_1.SERVER_STORY_QUESTS.slice(0, 5).map(q => ({
                        questId: q.id,
                        chapter: q.chapter,
                        title: q.title,
                        completedAt: Date.now() - 50000,
                        rewardExp: q.rewardExp,
                        rewardComp: q.rewardComp,
                        rewardStones: q.rewardStones
                    })),
                    npcDialogFlags: {
                        situ_nan: { talked: true, talkCount: 9, lastInteractionAt: Date.now() },
                        sect_master: { talked: true, talkCount: 5, lastInteractionAt: Date.now() },
                        alchemist: { talked: true, talkCount: 4, lastInteractionAt: Date.now() },
                        li_muwan: { talked: true, talkCount: 14, lastInteractionAt: Date.now() },
                        ancient_god: { talked: true, talkCount: 2, lastInteractionAt: Date.now() }
                    },
                    storyFlags: {
                        thien_nghich_chau_awakened: true,
                        sinh_tu_y_canh_unlocked: true,
                        co_than_the_phach: true
                    },
                    domainRealm: {
                        name: 'Sinh Tử Ý Cảnh',
                        level: 3,
                        comprehensionProgress: 88,
                        intent: 'Sinh tử vô thường, hồng trần như mộng'
                    }
                },
                inventory: [
                    {
                        id: 'item_vl_1',
                        itemId: 'thien_nghich_chau',
                        name: 'Thiên Nghịch Châu (Bảo Vật)',
                        count: 1,
                        type: 'artifact',
                        quality: 'legendary',
                        slot: 'artifact',
                        equipped: true,
                        description: 'Chí bảo nghịch thiên cải mệnh.'
                    },
                    {
                        id: 'item_vl_2',
                        itemId: 'thanh_phong_kiem',
                        name: 'Thanh Phong Kiếm',
                        count: 1,
                        type: 'equipment',
                        quality: 'common',
                        slot: 'weapon',
                        equipped: true,
                        description: 'Kiếm khí tung hoành.'
                    }
                ],
                position: { x: -108.0, y: 19.5, z: -82.0, yaw: -0.5, isFlying: true }
            }
        },
        {
            username: 'daohuuxuantu',
            password: '123',
            role: 'player',
            character: {
                name: 'Tán Tu Xuân Tự',
                title: 'Ngoại Môn Đệ Tử',
                hp: 1380,
                maxHp: 1380,
                mp: 1000,
                maxMp: 1000,
                shield: 260,
                maxShield: 600,
                spiritStones: 350,
                celestialStones: 0,
                realmIndex: 0, // Ngưng Khí Tầng 3
                tuViExp: 250,
                comprehension: 10,
                ancientGodStars: 1,
                lifespanRemaining: 88,
                lifespanMax: 100,
                questIndex: 0, // Đang làm Chương 1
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
                    lifespanMax: 100
                },
                storyProgress: {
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
                    }
                },
                inventory: [
                    {
                        id: 'item_dx_1',
                        itemId: 'ngung_khi_dan',
                        name: 'Ngưng Khí Đan',
                        count: 5,
                        type: 'pill',
                        quality: 'common',
                        description: 'Linh đan tăng 450 Tu Vi & 12 Ngộ Đạo.'
                    },
                    {
                        id: 'item_dx_2',
                        itemId: 'ho_than_phu',
                        name: 'Huyền Vũ Hộ Thân Phù',
                        count: 3,
                        type: 'artifact',
                        quality: 'rare',
                        description: 'Bùa chú tạo khiên 350 Shield.'
                    },
                    {
                        id: 'item_dx_3',
                        itemId: 'thanh_phong_kiem',
                        name: 'Thanh Phong Kiếm',
                        count: 1,
                        type: 'equipment',
                        quality: 'common',
                        slot: 'weapon',
                        equipped: true,
                        description: 'Hạ phẩm linh kiếm.'
                    }
                ],
                position: { x: 0, y: 0.0, z: 9.5, yaw: Math.PI, isFlying: false }
            }
        }
    ];
    console.log('✦ Đang khởi tạo các tài khoản đăng nhập và nhân vật mẫu...');
    for (const item of sampleAccounts) {
        if (ok && mongoClient_js_1.accountsCollection) {
            const existing = await mongoClient_js_1.accountsCollection.findOne({ username: item.username });
            let userId = existing?.id;
            if (!existing) {
                userId = 'usr_' + item.username;
                const newAcc = {
                    id: userId,
                    username: item.username,
                    passwordHash: hashPassword(item.password),
                    role: item.role,
                    status: 'active',
                    createdAt: Date.now(),
                    lastLoginAt: Date.now()
                };
                await mongoClient_js_1.accountsCollection.insertOne(newAcc);
                console.log(`👤 Đã tạo tài khoản trên MongoDB: [${item.username}] (Mật khẩu: ${item.password})`);
            }
            else {
                console.log(`👤 Tài khoản [${item.username}] đã tồn tại trên MongoDB, cập nhật mật khẩu...`);
                await mongoClient_js_1.accountsCollection.updateOne({ username: item.username }, { $set: { passwordHash: hashPassword(item.password), status: 'active' } });
            }
            const fullCharData = {
                userId: userId,
                accountId: userId,
                ...item.character,
                lastSavedAt: Date.now(),
                lastLogin: new Date(),
                lastUpdated: new Date()
            };
            await mongoClient_js_1.playersCollection.updateOne({ userId }, { $set: fullCharData }, { upsert: true });
            console.log(`🗡️ Đã nạp nhân vật [${item.character.name}] vào MongoDB.`);
        }
        // Luôn lưu vào Local DB (database.json) để đảm bảo offline & local luôn hoạt động hoàn hảo
        const localUserId = 'usr_' + item.username;
        db_js_1.db.localData.users[item.username.toLowerCase()] = {
            id: localUserId,
            username: item.username,
            passwordHash: hashPassword(item.password),
            role: item.role,
            status: 'active',
            createdAt: Date.now(),
            lastLoginAt: Date.now()
        };
        db_js_1.db.localData.characters[localUserId] = {
            userId: localUserId,
            accountId: localUserId,
            ...item.character,
            lastSavedAt: Date.now(),
            lastLogin: new Date(),
            lastUpdated: new Date()
        };
        db_js_1.db.saveLocal();
        console.log(`💾 Đã nạp tài khoản [${item.username}] và nhân vật [${item.character.name}] vào Local Database.`);
    }
    console.log('\n======================================================');
    console.log('🎉 KHỞI TẠO DỮ LIỆU MONGODB THÀNH CÔNG RỰC RỠ!');
    console.log('Danh sách tài khoản test đăng nhập:');
    console.log('1. admin          | Mật khẩu: 123  (Vấn Đỉnh - Tiên Đế Tiêu Dao)');
    console.log('2. nguyenduy       | Mật khẩu: 123  (Hóa Thần - Vương Lâm Sát Lục)');
    console.log('3. tieuthuan       | Mật khẩu: 123  (Trúc Cơ - Bạch Tiểu Thuần)');
    console.log('4. daohuuxuantu    | Mật khẩu: 123  (Ngưng Khí - Tán Tu Xuân Tự)');
    console.log('======================================================\n');
}
// Chạy trực tiếp nếu gọi từ CLI
if (process.argv[1] && process.argv[1].endsWith('seed.ts')) {
    runDatabaseSeed().then(() => {
        mongoClient_js_1.mongoClient.close();
        process.exit(0);
    });
}
