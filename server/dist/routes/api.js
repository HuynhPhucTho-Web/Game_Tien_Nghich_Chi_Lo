"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.apiRouter = void 0;
const express_1 = require("express");
const promises_1 = __importDefault(require("dns/promises"));
const AuthService_js_1 = require("../services/AuthService.js");
const CharacterService_js_1 = require("../services/CharacterService.js");
const StoryService_js_1 = require("../services/StoryService.js");
const db_js_1 = require("../database/db.js");
const mongoClient_js_1 = require("../database/mongoClient.js");
exports.apiRouter = (0, express_1.Router)();
// ============================================================================
// 1. AUTHENTICATION & LOGIN DATA
// ============================================================================
const DISPOSABLE_EMAIL_DOMAINS = new Set([
    'mailinator.com', 'yopmail.com', 'tempmail.com', 'temp-mail.org',
    '10minutemail.com', 'guerrillamail.com', 'guerrillamailblock.com',
    'sharklasers.com', 'trashmail.com', 'getnada.com', 'fakeinbox.com',
    'dispostable.com', 'maildrop.cc', 'throwawaymail.com', 'tempmailo.com',
    'mohmal.com', 'emailondeck.com', 'mintemail.com', 'spamgourmet.com'
]);
const DOMAIN_TYPO_SUGGESTIONS = {
    'gmai.com': 'gmail.com',
    'gmial.com': 'gmail.com',
    'gamil.com': 'gmail.com',
    'gnail.com': 'gmail.com',
    'gmal.com': 'gmail.com',
    'gmail.con': 'gmail.com',
    'gmail.co': 'gmail.com',
    'gmail.vn': 'gmail.com',
    'hotmial.com': 'hotmail.com',
    'yaho.com': 'yahoo.com',
    'yahoo.con': 'yahoo.com',
    'outlok.com': 'outlook.com'
};
// Kiểm tra email thật (định dạng + lỗi chính tả + chặn mail ảo + tra cứu DNS MX) — không cần gửi OTP
exports.apiRouter.post('/auth/validate-email', async (req, res) => {
    try {
        const rawEmail = String(req.body?.email ?? '').trim().toLowerCase();
        const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
        if (!rawEmail || !emailRegex.test(rawEmail)) {
            return res.status(400).json({
                success: false,
                valid: false,
                error: 'Địa chỉ email không đúng định dạng (vd: tenban@gmail.com)!'
            });
        }
        const [localPart, domain] = rawEmail.split('@');
        if (!localPart || localPart.length < 3 || localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
            return res.status(400).json({
                success: false,
                valid: false,
                error: 'Tên email không hợp lệ!'
            });
        }
        // 1. Gợi ý sửa lỗi chính tả tên miền phổ biến
        const suggestedDomain = DOMAIN_TYPO_SUGGESTIONS[domain];
        if (suggestedDomain) {
            return res.status(400).json({
                success: false,
                valid: false,
                error: `Có phải bạn định nhập ${localPart}@${suggestedDomain}? Vui lòng kiểm tra lại email!`
            });
        }
        // 2. Chặn dịch vụ email tạm / mail rác dùng một lần
        if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
            return res.status(400).json({
                success: false,
                valid: false,
                error: 'Không chấp nhận email tạm/mail rác. Vui lòng sử dụng Gmail hoặc email thật!'
            });
        }
        // 3. Kiểm tra DNS MX để chắc chắn tên miền có máy chủ nhận email thật
        try {
            const mxPromise = promises_1.default.resolveMx(domain);
            const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('DNS_TIMEOUT')), 4000));
            const mxRecords = await Promise.race([mxPromise, timeoutPromise]);
            if (!mxRecords || mxRecords.length === 0) {
                return res.status(400).json({
                    success: false,
                    valid: false,
                    error: `Tên miền "${domain}" không có máy chủ email (MX). Vui lòng dùng email thật!`
                });
            }
            return res.json({ success: true, valid: true, normalizedEmail: rawEmail, mxCount: mxRecords.length });
        }
        catch (dnsErr) {
            if (dnsErr?.code === 'ENOTFOUND' || dnsErr?.code === 'ENODATA' || dnsErr?.code === 'ESERVFAIL') {
                return res.status(400).json({
                    success: false,
                    valid: false,
                    error: `Tên miền "${domain}" không tồn tại hoặc không thể nhận email. Vui lòng kiểm tra lại!`
                });
            }
            // Nếu mạng DNS tạm timeout thì không chặn người dùng hợp lệ
            return res.json({ success: true, valid: true, normalizedEmail: rawEmail, mxSkipped: true });
        }
    }
    catch (err) {
        return res.status(500).json({ success: false, valid: false, error: err.message });
    }
});
// Gửi mã OTP xác thực email qua Gmail OAuth2
exports.apiRouter.post('/auth/send-otp', async (req, res) => {
    try {
        const { email } = req.body;
        const result = await AuthService_js_1.AuthService.sendOtp(email);
        if (!result.success) {
            return res.status(400).json({ success: false, mailSent: false, error: result.error });
        }
        return res.json({
            success: true,
            mailSent: result.mailSent ?? true,
            message: result.message
        });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Kiểm tra mã OTP xác thực email (dùng trước khi hoàn tất đăng ký Firebase Auth)
exports.apiRouter.post('/auth/verify-otp', (req, res) => {
    try {
        const { email, otp } = req.body;
        if (!email || !String(email).trim()) {
            return res.status(400).json({ success: false, error: 'Thiếu địa chỉ email xác thực' });
        }
        if (!otp || !/^\d{6}$/.test(String(otp).trim())) {
            return res.status(400).json({ success: false, error: 'Mã OTP phải gồm đúng 6 chữ số' });
        }
        const valid = AuthService_js_1.AuthService.verifyOtp(String(email), String(otp));
        if (!valid) {
            return res.status(400).json({
                success: false,
                error: 'Mã OTP không chính xác hoặc đã hết hạn (5 phút). Vui lòng bấm gửi lại mã mới!'
            });
        }
        return res.json({ success: true, verified: true });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Đăng ký tài khoản mới (Yêu cầu tài khoản, mật khẩu, email và mã OTP)
exports.apiRouter.post('/auth/register', async (req, res) => {
    try {
        const { username, password, email, otp } = req.body;
        const result = await AuthService_js_1.AuthService.register(username, password, email, otp);
        if (result.error) {
            return res.status(400).json({ success: false, error: result.error });
        }
        return res.json({
            success: true,
            user: { id: result.user.id, username: result.user.username, email: result.user.email },
            character: result.character
        });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Đăng nhập tài khoản
exports.apiRouter.post('/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const result = await AuthService_js_1.AuthService.login(username, password);
        if (result.error) {
            return res.status(401).json({ success: false, error: result.error });
        }
        return res.json({
            success: true,
            token: result.token,
            user: { id: result.user.id, username: result.user.username, role: result.user.role },
            character: result.character
        });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Quên / Khôi phục mật khẩu
exports.apiRouter.post('/auth/forgot-password', async (req, res) => {
    try {
        const { username, newPassword } = req.body;
        const result = await AuthService_js_1.AuthService.forgotPassword(username, newPassword);
        if (!result.success) {
            return res.status(400).json({ success: false, error: result.error || 'Khôi phục mật khẩu thất bại' });
        }
        return res.json({ success: true, message: 'Đổi mật khẩu thành công! Hãy đăng nhập lại.' });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Danh sách máy chủ (Server list)
exports.apiRouter.get('/servers', (_req, res) => {
    const servers = [
        {
            id: 's1',
            name: 'S1 - Triệu Quốc',
            category: 'new',
            status: 'recommended',
            statusText: 'Đề xuất',
            ping: 18,
            onlineCount: 1420,
            description: 'Máy chủ đề xuất khởi đầu - Phong vân tái khởi'
        },
        {
            id: 's2',
            name: 'S2 - Tu Ma Hải',
            category: 'new',
            status: 'hot',
            statusText: 'Cực Đông',
            ping: 24,
            onlineCount: 2350,
            description: 'Chiến trường Ma Đạo khốc liệt - Huyết Vũ Tinh Phong'
        },
        {
            id: 's3',
            name: 'S3 - Chu Tước Tinh',
            category: 'new',
            status: 'good',
            statusText: 'Mượt',
            ping: 20,
            onlineCount: 980,
            description: 'Miền đất Chu Tước truyền thừa nguyên anh'
        },
        {
            id: 's4',
            name: 'S4 - Cổ Thần Chi Địa',
            category: 'active',
            status: 'crowded',
            statusText: 'Đông đúc',
            ping: 25,
            onlineCount: 1850,
            description: 'Nơi các đại năng tranh đoạt truyền thừa Đồ Ti'
        },
        {
            id: 's5',
            name: 'S5 - Vũ Thần Điện',
            category: 'active',
            status: 'good',
            statusText: 'Mượt',
            ping: 32,
            onlineCount: 820,
            description: 'Tiên môn chính đạo hương hỏa hưng thịnh'
        },
        {
            id: 's6',
            name: 'S6 - Yêu Linh Chi Địa',
            category: 'active',
            status: 'maintenance',
            statusText: 'Bảo trì',
            ping: 999,
            onlineCount: 0,
            description: 'Đang bảo trì định kỳ nâng cấp máy chủ'
        }
    ];
    return res.json({ success: true, servers });
});
// ============================================================================
// 1B. ĐỒNG BỘ DỮ LIỆU FIREBASE ↔ MONGODB
// ============================================================================
// Đồng bộ tài khoản Firebase Auth / Google Sign-In sang MongoDB (kèm backup local)
exports.apiRouter.post('/sync/user', async (req, res) => {
    try {
        const { id, username, email, photoURL, authProvider, role, createdAt } = req.body || {};
        if (!id || !username) {
            return res.status(400).json({ success: false, error: 'Thiếu id hoặc username để đồng bộ' });
        }
        const user = await db_js_1.db.upsertExternalUser({
            id: String(id),
            username: String(username),
            email: email ? String(email) : undefined,
            photoURL: photoURL ? String(photoURL) : undefined,
            authProvider,
            role,
            createdAt: typeof createdAt === 'number' ? createdAt : undefined
        });
        return res.json({
            success: true,
            storage: mongoClient_js_1.isConnectedToMongo ? 'mongodb' : 'local_fallback',
            user: { id: user.id, username: user.username, email: user.email, role: user.role }
        });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Đồng bộ nhân vật & tiến trình tu tiên từ Firestore sang MongoDB (kèm RAM cache + backup local)
exports.apiRouter.post('/sync/character', async (req, res) => {
    try {
        const payload = req.body?.character || req.body;
        if (!payload || !payload.userId) {
            return res.status(400).json({ success: false, error: 'Thiếu userId để đồng bộ nhân vật' });
        }
        const character = await db_js_1.db.upsertExternalCharacter(payload);
        return res.json({
            success: true,
            storage: mongoClient_js_1.isConnectedToMongo ? 'mongodb' : 'local_fallback',
            character
        });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// ============================================================================
// 2. DỮ LIỆU NHÂN VẬT & TU TIÊN
// ============================================================================
// Lấy danh sách nhân vật của tài khoản
exports.apiRouter.get('/character/list/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const list = await CharacterService_js_1.CharacterService.getCharacterList(userId);
        return res.json({ success: true, characters: list });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Tạo nhân vật mới
exports.apiRouter.post('/character/create', async (req, res) => {
    try {
        const { userId, name, faction, spiritualRoot, serverId } = req.body;
        if (!userId || !name || !name.trim()) {
            return res.status(400).json({ success: false, error: 'Thiếu thông tin đạo hiệu nhân vật' });
        }
        const character = await CharacterService_js_1.CharacterService.createCharacter(userId, name.trim(), faction || 'Vô Cực Kiếm Tôn', spiritualRoot || 'Thiên Linh Căn (Thủy • Lôi)', serverId || 's1');
        return res.json({ success: true, character });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Xóa nhân vật
exports.apiRouter.post('/character/delete', async (req, res) => {
    try {
        const { userId, characterId } = req.body;
        if (!userId) {
            return res.status(400).json({ success: false, error: 'Thiếu userId' });
        }
        const ok = await CharacterService_js_1.CharacterService.deleteCharacter(userId, characterId);
        return res.json({ success: ok });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Tải tiến trình nhân vật
exports.apiRouter.get('/character/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const character = await CharacterService_js_1.CharacterService.getCharacter(userId);
        return res.json({ success: true, character });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Lưu tiến trình tu tiên (Ghi vào RAM Cache, định kỳ batch save)
exports.apiRouter.post('/character/save', async (req, res) => {
    try {
        const { character, isCritical } = req.body;
        if (!character) {
            return res.status(400).json({ success: false, error: 'Thiếu dữ liệu nhân vật' });
        }
        const ok = await CharacterService_js_1.CharacterService.saveProgress(character, isCritical === true);
        return res.json({ success: ok });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Lưu tức thời sự kiện đột phá cảnh giới (Write-Through)
exports.apiRouter.post('/character/breakthrough', async (req, res) => {
    try {
        const { userId, newRealmIndex, newRealmName } = req.body;
        if (!userId || newRealmIndex === undefined) {
            return res.status(400).json({ success: false, error: 'Thiếu thông tin đột phá' });
        }
        const ok = await CharacterService_js_1.CharacterService.recordBreakthrough(userId, newRealmIndex, newRealmName || `Realm_${newRealmIndex}`);
        return res.json({ success: ok });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// ============================================================================
// 3. DỮ LIỆU CỐT TRUYỆN & NHIỆM VỤ CHI TIẾT
// ============================================================================
// Lấy tiến trình cốt truyện chi tiết
exports.apiRouter.get('/story/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const story = await StoryService_js_1.StoryService.getStoryProgress(userId);
        return res.json({ success: true, story });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Cập nhật tiến độ nhiệm vụ cốt truyện (Tiêu diệt quái / Khám phá)
exports.apiRouter.post('/story/progress', async (req, res) => {
    try {
        const { userId, questId, actionType, targetParam } = req.body;
        if (!userId || questId === undefined || !actionType) {
            return res.status(400).json({ success: false, error: 'Thiếu thông tin tiến trình cốt truyện' });
        }
        const result = await StoryService_js_1.StoryService.progressQuest(userId, questId, actionType, targetParam);
        return res.json(result);
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Đối thoại NPC và kích hoạt nhánh cốt truyện
exports.apiRouter.post('/story/npc-talk', async (req, res) => {
    try {
        const { userId, npcId } = req.body;
        if (!userId || !npcId) {
            return res.status(400).json({ success: false, error: 'Thiếu userId hoặc npcId' });
        }
        const result = await StoryService_js_1.StoryService.interactWithNpc(userId, npcId);
        return res.json(result);
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// ============================================================================
// 4. TIÊN BẢNG (LEADERBOARD) & HỆ THỐNG TRẠNG THÁI
// ============================================================================
// Bảng xếp hạng Tiên Bảng
exports.apiRouter.get('/leaderboard', async (_req, res) => {
    try {
        const board = await CharacterService_js_1.CharacterService.getLeaderboard();
        return res.json({ success: true, leaderboard: board });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
// Kiểm tra trạng thái kết nối MongoDB và bộ nhớ đệm
exports.apiRouter.get('/status/db', async (_req, res) => {
    return res.json({
        mongoConnected: mongoClient_js_1.isConnectedToMongo,
        activeInMemoryPlayers: mongoClient_js_1.activePlayersMap.size,
        timestamp: new Date().toISOString()
    });
});
// Kích hoạt Batch Save thủ công (cho admin hoặc kiểm thử)
exports.apiRouter.post('/admin/batch-save-now', async (_req, res) => {
    try {
        const saved = await (0, mongoClient_js_1.batchSavePlayerStates)();
        return res.json({ success: true, count: saved });
    }
    catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});
