"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StoryService = exports.SERVER_STORY_QUESTS = void 0;
const db_js_1 = require("../database/db.js");
const mongoClient_js_1 = require("../database/mongoClient.js");
exports.SERVER_STORY_QUESTS = [
    {
        id: 0,
        chapter: 'Nhất Bộ',
        title: 'Chương 1: Nghịch Thiên Khởi Đạo',
        desc: 'Tìm gặp Tư Đồ Nam bên Đại Lư Hương Quảng Trường Tụ Linh để khai mở Thiên Nghịch Châu.',
        targetNpcId: 'situ_nan',
        type: 'talk',
        goal: 1,
        rewardExp: 1000,
        rewardComp: 25,
        rewardStones: 150
    },
    {
        id: 1,
        chapter: 'Nhất Bộ',
        title: 'Chương 2: Sơ Lộ Phong Mang',
        desc: 'Lên bậc thang cẩm thạch bái kiến Huyền Đạo Tử tại Thiên Hà Đại Điện.',
        targetNpcId: 'sect_master',
        type: 'talk',
        goal: 1,
        rewardExp: 800,
        rewardComp: 25,
        rewardStones: 200
    },
    {
        id: 2,
        chapter: 'Nhất Bộ',
        title: 'Chương 3: Trấn Áp Kiếm Khôi',
        desc: 'Thi triển kiếm pháp tiêu diệt 2 Hộ Điện Kiếm Khôi tại sân Thiên Hà Đại Điện.',
        targetNpcId: 'sect_master',
        type: 'kill',
        goal: 2,
        rewardExp: 1800,
        rewardComp: 40,
        rewardStones: 300
    },
    {
        id: 3,
        chapter: 'Nhất Bộ',
        title: 'Chương 4: Tầm Đan Trúc Cơ',
        desc: 'Qua cầu đá phía Tây đến Đan Đỉnh Điện gặp Vân Dật Đan Sư cầu Trúc Cơ Linh Đan.',
        targetNpcId: 'alchemist',
        type: 'talk',
        goal: 1,
        rewardExp: 2200,
        rewardComp: 55,
        rewardStones: 250
    },
    {
        id: 4,
        chapter: 'Nhất Bộ',
        title: 'Chương 5: Đào Hoa Ngộ Sinh Tử',
        desc: 'Đến Đào Hoa Thủy Tạ (Tây Nam) trò chuyện cùng Lý Mộ Uyển để lĩnh ngộ Sinh Tử Ý Cảnh.',
        targetNpcId: 'li_muwan',
        type: 'talk',
        goal: 1,
        rewardExp: 3200,
        rewardComp: 75,
        rewardStones: 350
    },
    {
        id: 5,
        chapter: 'Chuyển Tiếp',
        title: 'Chương 6: Cổ Thần Truyền Thừa',
        desc: 'Ngự kiếm bay lên Trích Tinh Đài gặp Đồ Ti Truyền Nhân mở khóa Thể Phách Cổ Thần.',
        targetNpcId: 'ancient_god',
        type: 'talk',
        goal: 1,
        rewardExp: 5000,
        rewardComp: 120,
        rewardStones: 500
    }
];
class StoryService {
    /**
     * Lấy tiến trình cốt truyện chi tiết của người chơi
     */
    static async getStoryProgress(userId) {
        const char = await db_js_1.db.getCharacterByUserId(userId);
        if (!char) {
            return db_js_1.db.createDefaultStoryProgress();
        }
        if (!char.storyProgress) {
            char.storyProgress = db_js_1.db.createDefaultStoryProgress();
            char.storyProgress.questIndex = char.questIndex || 0;
            char.storyProgress.questProgress = char.questProgress || 0;
            char.storyProgress.currentQuestId = Math.min(char.questIndex || 0, exports.SERVER_STORY_QUESTS.length - 1);
        }
        return char.storyProgress;
    }
    /**
     * Cập nhật và lưu tiến trình khi người chơi hoàn thành một bước cốt truyện
     */
    static async progressQuest(userId, questId, actionType, targetParam) {
        const char = await db_js_1.db.getCharacterByUserId(userId);
        if (!char)
            return { success: false, error: 'Không tìm thấy nhân vật' };
        if (!char.storyProgress) {
            char.storyProgress = db_js_1.db.createDefaultStoryProgress();
        }
        const sp = char.storyProgress;
        const currentDef = exports.SERVER_STORY_QUESTS[sp.currentQuestId];
        if (!currentDef || currentDef.id !== questId) {
            return { success: false, error: 'Nhiệm vụ không khớp với tiến trình hiện tại' };
        }
        if (currentDef.type !== actionType) {
            return { success: false, error: 'Hành động không khớp loại nhiệm vụ' };
        }
        // Nếu là nói chuyện với NPC, kiểm tra đúng NPC
        if (actionType === 'talk' && targetParam && currentDef.targetNpcId !== targetParam) {
            return { success: false, error: 'NPC đối thoại không chính xác' };
        }
        sp.questProgress++;
        char.questProgress = sp.questProgress;
        // Kiểm tra xem đã hoàn thành mục tiêu nhiệm vụ chưa
        if (sp.questProgress >= currentDef.goal) {
            const record = {
                questId: currentDef.id,
                chapter: currentDef.chapter,
                title: currentDef.title,
                completedAt: Date.now(),
                rewardExp: currentDef.rewardExp,
                rewardComp: currentDef.rewardComp,
                rewardStones: currentDef.rewardStones
            };
            sp.completedQuests.push(record);
            // Trao thưởng Tu Vi, Ngộ Tính và Linh Thạch
            char.tuViExp += currentDef.rewardExp;
            char.comprehension += currentDef.rewardComp;
            char.spiritStones += currentDef.rewardStones;
            // Đánh dấu cờ đặc biệt theo cốt truyện
            if (currentDef.id === 0)
                sp.storyFlags.thien_nghich_chau_awakened = true;
            if (currentDef.id === 4) {
                sp.storyFlags.sinh_tu_y_canh_unlocked = true;
                sp.domainRealm = {
                    name: 'Sinh Tử Ý Cảnh',
                    level: 1,
                    comprehensionProgress: 35,
                    intent: 'Hoa đào tàn rồi lại nở, vạn vật chuyển hóa sinh tử tương sinh'
                };
            }
            if (currentDef.id === 5) {
                sp.storyFlags.co_than_the_phach = true;
                char.ancientGodStars = Math.max(char.ancientGodStars, 2);
            }
            // Sang nhiệm vụ kế tiếp
            sp.currentQuestId++;
            sp.questIndex = sp.currentQuestId;
            sp.questProgress = 0;
            char.questIndex = sp.questIndex;
            char.questProgress = 0;
            // Lưu tức thì Write-Through vì hoàn thành nhiệm vụ là mốc quan trọng
            await (0, mongoClient_js_1.saveCriticalCharacterData)(userId, char, `QUEST_COMPLETE_${currentDef.id}`);
            return {
                success: true,
                completed: true,
                rewards: {
                    exp: currentDef.rewardExp,
                    comprehension: currentDef.rewardComp,
                    spiritStones: currentDef.rewardStones
                },
                nextQuest: exports.SERVER_STORY_QUESTS[sp.currentQuestId] || null
            };
        }
        // Cập nhật tiến độ bình thường
        await (0, mongoClient_js_1.saveStoryProgress)(userId, sp);
        return {
            success: true,
            completed: false,
            nextQuest: currentDef
        };
    }
    /**
     * Ghi nhận tương tác đối thoại NPC và tự động kiểm tra nhiệm vụ cốt truyện
     */
    static async interactWithNpc(userId, npcId) {
        const char = await db_js_1.db.getCharacterByUserId(userId);
        if (!char)
            return { success: false };
        if (!char.storyProgress) {
            char.storyProgress = db_js_1.db.createDefaultStoryProgress();
        }
        const sp = char.storyProgress;
        if (!sp.npcDialogFlags[npcId]) {
            sp.npcDialogFlags[npcId] = { talked: false, talkCount: 0, lastInteractionAt: 0 };
        }
        sp.npcDialogFlags[npcId].talked = true;
        sp.npcDialogFlags[npcId].talkCount++;
        sp.npcDialogFlags[npcId].lastInteractionAt = Date.now();
        // Kiểm tra xem có kích hoạt hoàn thành nhiệm vụ talk không
        const currentQuest = exports.SERVER_STORY_QUESTS[sp.currentQuestId];
        if (currentQuest && currentQuest.type === 'talk' && currentQuest.targetNpcId === npcId) {
            const res = await this.progressQuest(userId, currentQuest.id, 'talk', npcId);
            return { success: true, dialogResult: res };
        }
        await (0, mongoClient_js_1.saveStoryProgress)(userId, sp);
        return { success: true };
    }
}
exports.StoryService = StoryService;
