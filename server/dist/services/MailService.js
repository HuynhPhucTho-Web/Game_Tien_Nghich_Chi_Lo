"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MailService = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
// Load server/.env regardless of whether process starts from repo root or /server
const envCandidates = [
    path_1.default.resolve(__dirname, '../../.env'),
    path_1.default.resolve(process.cwd(), 'server/.env'),
    path_1.default.resolve(process.cwd(), '.env')
];
const envPath = envCandidates.find(p => fs_1.default.existsSync(p));
if (envPath) {
    dotenv_1.default.config({ path: envPath });
}
else {
    dotenv_1.default.config();
}
class MailService {
    static createTransporter() {
        const user = process.env.GMAIL_USER?.trim();
        const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
        const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
        const refreshToken = process.env.GOOGLE_REFRESH_TOKEN?.trim();
        const appPassword = process.env.GMAIL_APP_PASSWORD?.trim();
        // Option 1: Gmail App Password (if explicitly provided)
        if (user && appPassword) {
            return {
                transporter: nodemailer_1.default.createTransport({
                    service: 'gmail',
                    auth: { user, pass: appPassword }
                })
            };
        }
        // Option 2: Gmail OAuth2 (Google Cloud Web Client credentials)
        const missing = [];
        if (!user)
            missing.push('GMAIL_USER');
        if (!clientId)
            missing.push('GOOGLE_CLIENT_ID');
        if (!clientSecret)
            missing.push('GOOGLE_CLIENT_SECRET');
        if (!refreshToken)
            missing.push('GOOGLE_REFRESH_TOKEN');
        if (missing.length > 0) {
            return { missingConfig: missing };
        }
        return {
            transporter: nodemailer_1.default.createTransport({
                service: 'gmail',
                auth: {
                    type: 'OAuth2',
                    user,
                    clientId,
                    clientSecret,
                    refreshToken
                }
            })
        };
    }
    static async sendOtpEmail(toEmail, otpCode) {
        const { transporter, missingConfig } = this.createTransporter();
        if (!transporter) {
            return {
                sent: false,
                missingConfig,
                error: `Thiếu cấu hình gửi email trong server/.env: ${missingConfig?.join(', ')}`
            };
        }
        const fromAddress = process.env.GMAIL_USER.trim();
        const subject = '✦ [Thiên Hà Tiên Cảnh] Mã OTP xác thực tài khoản Tiên Môn';
        const text = `Mã OTP xác thực đăng ký tài khoản Thiên Hà Tiên Cảnh của đạo hữu là: ${otpCode}\n\nMã có hiệu lực trong 5 phút. Vui lòng không chia sẻ mã này với bất kỳ ai.`;
        const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #0f172a; color: #f8fafc; border-radius: 16px; border: 1px solid #f59e0b55; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #1e293b, #0f172a); padding: 24px; text-align: center; border-bottom: 1px solid #f59e0b33;">
          <h1 style="margin: 0; color: #fbbf24; font-size: 22px; letter-spacing: 1px;">✦ THIÊN HÀ TIÊN CẢNH ✦</h1>
          <p style="margin: 6px 0 0; color: #cbd5e1; font-size: 13px;">Mật thư xác thực tài khoản Tiên Môn</p>
        </div>
        <div style="padding: 28px 24px; text-align: center;">
          <p style="margin: 0 0 16px; color: #e2e8f0; font-size: 14px; line-height: 1.6;">
            Chào đạo hữu, đây là mã <strong>OTP xác thực</strong> để hoàn tất đăng ký tài khoản của bạn:
          </p>
          <div style="display: inline-block; padding: 14px 28px; background: #1e293b; border: 1px solid #f59e0b; border-radius: 12px; font-size: 30px; font-weight: 800; letter-spacing: 8px; color: #fde68a; font-family: monospace;">
            ${otpCode}
          </div>
          <p style="margin: 18px 0 0; color: #94a3b8; font-size: 12px; line-height: 1.5;">
            Mã có hiệu lực trong <strong>5 phút</strong>.<br />
            Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.
          </p>
        </div>
      </div>
    `;
        try {
            await transporter.sendMail({
                from: `"Thiên Hà Tiên Cảnh" <${fromAddress}>`,
                to: toEmail,
                subject,
                text,
                html
            });
            console.log(`✅ [MailService] Đã gửi OTP thật qua Gmail OAuth2 tới [${toEmail}]`);
            return { sent: true };
        }
        catch (err) {
            console.error(`🔴 [MailService] Lỗi gửi email tới [${toEmail}]:`, err?.message || err);
            return {
                sent: false,
                error: `Không thể gửi email xác thực: ${err?.message || 'Lỗi kết nối Gmail OAuth2'}`
            };
        }
    }
}
exports.MailService = MailService;
