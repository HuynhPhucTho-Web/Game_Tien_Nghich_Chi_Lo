"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const db_js_1 = require("../database/db.js");
class AuthService {
    static otpMap = new Map();
    static hashPassword(password) {
        const secret = process.env.JWT_SECRET || 'thien_ha_tien_canh_secret';
        return crypto_1.default.createHmac('sha256', secret).update(password).digest('hex');
    }
    /**
     * Phát sinh và gửi mã OTP xác thực về hòm thư điện tử
     */
    static async sendOtp(email) {
        if (!email || !email.trim()) {
            return { success: false, error: 'Vui lòng nhập địa chỉ email của đạo hữu' };
        }
        const cleanEmail = email.trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(cleanEmail)) {
            return { success: false, error: 'Địa chỉ email không đúng định dạng (vd: daohuu@tiencanh.vn)' };
        }
        // Kiểm tra giới hạn gửi lại (ít nhất 20 giây giữa các lần yêu cầu)
        const existing = this.otpMap.get(cleanEmail);
        if (existing && Date.now() < existing.expiresAt - (5 * 60 * 1000 - 20 * 1000)) {
            return { success: false, error: 'Đạo hữu vui lòng chờ 20 giây trước khi yêu cầu mã OTP mới!' };
        }
        // Tạo mã OTP ngẫu nhiên 6 chữ số
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        this.otpMap.set(cleanEmail, {
            code,
            expiresAt: Date.now() + 5 * 60 * 1000 // Có hiệu lực trong 5 phút
        });
        console.log(`📨 [Hòm Thư Tiên Môn] Đã gửi mã OTP [${code}] về địa chỉ email [${cleanEmail}] (Hiệu lực 5 phút)`);
        return {
            success: true,
            message: `Mã OTP đã được gửi về email [${cleanEmail}]. Vui lòng kiểm tra hòm thư!`,
            otpDemo: code
        };
    }
    /**
     * Kiểm tra tính hợp lệ của mã OTP
     */
    static verifyOtp(email, otp) {
        const cleanEmail = email.trim().toLowerCase();
        const cleanOtp = otp.trim();
        const entry = this.otpMap.get(cleanEmail);
        if (!entry)
            return false;
        if (Date.now() > entry.expiresAt) {
            this.otpMap.delete(cleanEmail);
            return false;
        }
        if (entry.code !== cleanOtp) {
            return false;
        }
        // Sử dụng thành công, xóa khỏi bộ nhớ tạm
        this.otpMap.delete(cleanEmail);
        return true;
    }
    static async register(username, password, email, otp) {
        if (!username || username.trim().length < 3) {
            return { error: 'Tên tài khoản phải có ít nhất 3 ký tự' };
        }
        if (!password || password.length < 4) {
            return { error: 'Mật khẩu phải có ít nhất 4 ký tự' };
        }
        if (!email || !email.trim()) {
            return { error: 'Vui lòng điền thông tin email để nhận mã OTP xác thực' };
        }
        if (!otp || !otp.trim()) {
            return { error: 'Vui lòng nhập mã xác thực OTP 6 số đã gửi về email' };
        }
        const cleanEmail = email.trim().toLowerCase();
        const isOtpValid = this.verifyOtp(cleanEmail, otp);
        if (!isOtpValid) {
            return { error: 'Mã OTP không chính xác hoặc đã hết hạn (5 phút). Vui lòng bấm gửi lại mã mới!' };
        }
        const cleanUser = username.trim();
        const existing = await db_js_1.db.getUserByUsername(cleanUser);
        if (existing) {
            return { error: 'Tên tài khoản đã tồn tại trên Thiên Hà Tiên Cảnh' };
        }
        const existingEmail = await db_js_1.db.getUserByEmail(cleanEmail);
        if (existingEmail) {
            return { error: 'Địa chỉ email này đã được liên kết với một tài khoản khác' };
        }
        const hash = this.hashPassword(password);
        const user = await db_js_1.db.createUser(cleanUser, hash, 'player', cleanEmail);
        // Khởi tạo nhân vật mặc định và tiến trình cốt truyện khởi đầu trên MongoDB
        const character = await db_js_1.db.createDefaultCharacter(user.id, cleanUser);
        return { user, character };
    }
    static async login(username, password) {
        if (!username || !password) {
            return { error: 'Vui lòng nhập tên tài khoản và mật khẩu' };
        }
        const cleanUser = username.trim();
        const user = await db_js_1.db.getUserByUsername(cleanUser);
        if (!user) {
            return { error: 'Tài khoản không tồn tại trên Tiên Môn' };
        }
        const hash = this.hashPassword(password);
        if (user.passwordHash !== hash) {
            // Hỗ trợ kiểm tra SHA-256 thô cũ để tương thích ngược nếu có tài khoản cũ
            const legacyHash = crypto_1.default.createHash('sha256').update(password).digest('hex');
            if (user.passwordHash !== legacyHash) {
                return { error: 'Mật khẩu đạo hữu nhập không chính xác' };
            }
        }
        await db_js_1.db.updateLastLogin(user.id);
        const character = await db_js_1.db.getCharacterByUserId(user.id) || await db_js_1.db.createDefaultCharacter(user.id, user.username);
        const tokenPayload = `${user.id}:${user.username}:${Date.now()}`;
        const token = Buffer.from(tokenPayload).toString('base64');
        return { user, token, character };
    }
    static async forgotPassword(username, newPassword) {
        if (!username || !newPassword) {
            return { success: false, error: 'Vui lòng cung cấp tài khoản và mật khẩu mới' };
        }
        if (newPassword.length < 4) {
            return { success: false, error: 'Mật khẩu mới phải có ít nhất 4 ký tự' };
        }
        const cleanUser = username.trim();
        const user = await db_js_1.db.getUserByUsername(cleanUser);
        if (!user) {
            return { success: false, error: 'Không tìm thấy tài khoản đạo hữu' };
        }
        const newHash = this.hashPassword(newPassword);
        const ok = await db_js_1.db.updatePassword(cleanUser, newHash);
        return { success: ok };
    }
}
exports.AuthService = AuthService;
