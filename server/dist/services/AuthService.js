"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const db_js_1 = require("../database/db.js");
const MailService_js_1 = require("./MailService.js");
const USERNAME_REGEX = /^[a-z][a-z0-9]{3,19}$/;
class AuthService {
    static otpMap = new Map();
    static hashPassword(password) {
        const secret = process.env.JWT_SECRET || 'thien_ha_tien_canh_secret';
        return crypto_1.default.createHmac('sha256', secret).update(password).digest('hex');
    }
    /**
     * Phát sinh và gửi mã OTP xác thực về hòm thư điện tử qua Gmail OAuth2
     */
    static async sendOtp(email) {
        if (!email || !email.trim()) {
            return { success: false, mailSent: false, error: 'Vui lòng nhập địa chỉ email của đạo hữu' };
        }
        const cleanEmail = email.trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(cleanEmail)) {
            return { success: false, mailSent: false, error: 'Địa chỉ email không đúng định dạng (vd: daohuu@gmail.com)' };
        }
        // Kiểm tra giới hạn gửi lại (ít nhất 20 giây giữa các lần yêu cầu)
        const existing = this.otpMap.get(cleanEmail);
        if (existing && Date.now() < existing.expiresAt - (5 * 60 * 1000 - 20 * 1000)) {
            return { success: false, mailSent: false, error: 'Đạo hữu vui lòng chờ 20 giây trước khi yêu cầu mã OTP mới!' };
        }
        // Tạo mã OTP ngẫu nhiên 6 chữ số (dùng crypto.randomInt cho an toàn)
        const code = crypto_1.default.randomInt(100000, 1000000).toString();
        this.otpMap.set(cleanEmail, {
            code,
            expiresAt: Date.now() + 5 * 60 * 1000 // Có hiệu lực trong 5 phút
        });
        // Gửi email thật qua MailService (Gmail OAuth2 / App Password)
        const mailResult = await MailService_js_1.MailService.sendOtpEmail(cleanEmail, code);
        if (!mailResult.sent) {
            // Xóa OTP chưa gửi được để người dùng có thể thử lại ngay khi cấu hình xong
            this.otpMap.delete(cleanEmail);
            return {
                success: false,
                mailSent: false,
                error: mailResult.error || 'Không thể gửi email xác thực lúc này!'
            };
        }
        console.log(`📨 [Hòm Thư Tiên Môn] Đã gửi mã OTP về địa chỉ email [${cleanEmail}] (Hiệu lực 5 phút)`);
        return {
            success: true,
            mailSent: true,
            message: `Mã OTP 6 số đã được gửi về email [${cleanEmail}]. Vui lòng kiểm tra hòm thư (kể cả mục Spam)!`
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
        const cleanUser = (username || '').trim().toLowerCase();
        if (!USERNAME_REGEX.test(cleanUser)) {
            return { error: 'Tên đăng nhập phải dài 4–20 ký tự, bắt đầu bằng chữ cái, chỉ gồm chữ thường không dấu (a-z) và số (0-9). Ví dụ: nguyen2637' };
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
        const cleanUser = username.trim().toLowerCase();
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
        const cleanUser = username.trim().toLowerCase();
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
