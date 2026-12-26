import { firebaseAuth, UserProfile, validateUsername, validateEmailFormat, validatePassword } from '../../services/firebaseAuthService.js';

export class RegisterComponent {
  private msgBox: HTMLElement | null = null;
  private onRegisterSuccessCallback?: (user: UserProfile) => void;
  private onSwitchTabCallback?: (tab: 'login') => void;

  constructor(
    private parentContainer: HTMLElement,
    onSuccess?: (user: UserProfile) => void,
    onSwitchTab?: (tab: 'login') => void
  ) {
    this.onRegisterSuccessCallback = onSuccess;
    this.onSwitchTabCallback = onSwitchTab;
    this.render();
    this.bindEvents();
  }

  public render(): void {
    const html = `
      <div id="form-register-pane" class="space-y-3">
        <!-- Input: Tài Khoản Mới -->
        <div class="relative flex items-center h-12 px-4 rounded-full bg-white/15 border border-white/35 shadow-[0_8px_24px_rgba(255,255,255,0.08)] backdrop-blur-xl transition focus-within:bg-white/25 focus-within:border-white/80">
          <svg class="w-5 h-5 text-white/85 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          <span class="text-white/35 mx-3 select-none">|</span>
          <input id="reg-username" type="text" maxlength="20" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Tên đăng nhập (vd: nguyen2637, a-z & 0-9)..."
                 class="w-full bg-transparent text-white text-sm focus:outline-none placeholder-white/65" />
        </div>

        <!-- Input: Hòm Thư (Email) -->
        <div class="relative flex items-center h-12 px-4 rounded-full bg-white/15 border border-white/35 shadow-[0_8px_24px_rgba(255,255,255,0.08)] backdrop-blur-xl transition focus-within:bg-white/25 focus-within:border-white/80">
          <svg class="w-5 h-5 text-white/85 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <span class="text-white/35 mx-3 select-none">|</span>
          <input id="reg-email" type="email" placeholder="Nhập Gmail / email thật (vd: ten@gmail.com)..."
                 class="w-full bg-transparent text-white text-sm focus:outline-none placeholder-white/65" />
        </div>

        <!-- Input: Mật Khẩu -->
        <div class="relative flex items-center h-12 px-4 rounded-full bg-white/15 border border-white/35 shadow-[0_8px_24px_rgba(255,255,255,0.08)] backdrop-blur-xl transition focus-within:bg-white/25 focus-within:border-white/80">
          <svg class="w-5 h-5 text-white/85 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <span class="text-white/35 mx-3 select-none">|</span>
          <input id="reg-password" type="password" placeholder="Mật khẩu (tối thiểu 8 ký tự, chữ & số)..."
                 class="w-full bg-transparent text-white text-sm focus:outline-none placeholder-white/65" />
        </div>

        <!-- Input: Xác Nhận Mật Khẩu -->
        <div class="relative flex items-center h-12 px-4 rounded-full bg-white/15 border border-white/35 shadow-[0_8px_24px_rgba(255,255,255,0.08)] backdrop-blur-xl transition focus-within:bg-white/25 focus-within:border-white/80">
          <svg class="w-5 h-5 text-white/85 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <span class="text-white/35 mx-3 select-none">|</span>
          <input id="reg-repassword" type="password" placeholder="Nhập lại mật khẩu..."
                 class="w-full bg-transparent text-white text-sm focus:outline-none placeholder-white/65" />
        </div>

        <!-- Nút TẠO TÀI KHOẢN TIÊN MÔN -->
        <button id="btn-do-register" type="button" class="w-full h-12 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-sm tracking-wider uppercase shadow-[0_4px_25px_rgba(16,185,129,0.35)] hover:shadow-[0_4px_30px_rgba(16,185,129,0.55)] hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer">
          <span>✦ TẠO TÀI KHOẢN TIÊN MÔN ✦</span>
        </button>

        <div class="text-center pt-1">
          <button id="btn-reg-switch-login" type="button" class="text-xs text-amber-300 hover:text-amber-200 transition font-medium cursor-pointer">
            Đã có tài khoản? <span class="underline font-bold">Đăng nhập ngay</span>
          </button>
        </div>
      </div>
    `;

    this.parentContainer.insertAdjacentHTML('beforeend', html);
    this.msgBox = document.getElementById('step2-msg');
  }

  private bindEvents(): void {
    const btnRegister = document.getElementById('btn-do-register');
    const usernameInput = document.getElementById('reg-username') as HTMLInputElement | null;
    const repassInput = document.getElementById('reg-repassword') as HTMLInputElement | null;

    // Tự động chuyển chữ thường và loại bỏ khoảng trắng để tên đăng nhập luôn đồng nhất
    usernameInput?.addEventListener('input', () => {
      const cleaned = usernameInput.value.toLowerCase().replace(/\s+/g, '');
      if (usernameInput.value !== cleaned) {
        usernameInput.value = cleaned;
      }
    });

    btnRegister?.addEventListener('click', () => this.handleRegister());
    repassInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.handleRegister();
    });

    document.getElementById('btn-reg-switch-login')?.addEventListener('click', () => {
      if (this.onSwitchTabCallback) {
        this.onSwitchTabCallback('login');
      }
    });
  }

  public async handleRegister(): Promise<void> {
    const rawUsername = (document.getElementById('reg-username') as HTMLInputElement)?.value || '';
    const usernameCheck = validateUsername(rawUsername);
    const username = usernameCheck.normalized;
    const rawEmail = (document.getElementById('reg-email') as HTMLInputElement)?.value || '';
    const emailCheck = validateEmailFormat(rawEmail);
    const email = emailCheck.normalized;
    const pass = (document.getElementById('reg-password') as HTMLInputElement)?.value || '';
    const repass = (document.getElementById('reg-repassword') as HTMLInputElement)?.value || '';

    if (!usernameCheck.valid) {
      this.showMessage(usernameCheck.error || 'Tên đăng nhập không hợp lệ!', 'error');
      return;
    }
    if (!emailCheck.valid) {
      this.showMessage(emailCheck.error || 'Vui lòng nhập đúng định dạng email (vd: tenban@gmail.com)!', 'error');
      return;
    }
    const passCheck = validatePassword(pass, true);
    if (!passCheck.valid) {
      this.showMessage(passCheck.error || 'Mật khẩu phải có ít nhất 8 ký tự gồm chữ và số!', 'error');
      return;
    }
    if (pass !== repass) {
      this.showMessage('Mật khẩu xác nhận không khớp!', 'error');
      return;
    }

    // 1. Kiểm tra email thật (định dạng, lỗi chính tả, chặn mail tạm/ảo, tra cứu DNS MX)
    this.showMessage('Đang kiểm tra email...', 'info');
    try {
      const checkRes = await fetch('/api/auth/validate-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const checkData = await checkRes.json();
      if (!checkRes.ok || !checkData.valid) {
        this.showMessage(checkData.error || 'Email không hợp lệ hoặc không thể nhận thư!', 'error');
        return;
      }
    } catch {
      // Nếu server tạm không phản hồi kiểm tra DNS, vẫn tiếp tục tạo qua Firebase Auth
    }

    // 2. Tạo tài khoản Tiên Môn trên Firebase Auth
    this.showMessage('Đang tạo tài khoản Tiên Môn...', 'info');

    const result = await firebaseAuth.register(username, email, pass);
    if (!result.success || !result.user) {
      this.showMessage(result.error || 'Đăng ký thất bại!', 'error');
      return;
    }

    // Xóa mật khẩu trên form sau khi tạo xong
    const passEl = document.getElementById('reg-password') as HTMLInputElement | null;
    const repassEl = document.getElementById('reg-repassword') as HTMLInputElement | null;
    if (passEl) passEl.value = '';
    if (repassEl) repassEl.value = '';

    this.showMessage('Đăng ký tài khoản thành công! Vui lòng đăng nhập...', 'success');
    if (this.onRegisterSuccessCallback) {
      this.onRegisterSuccessCallback(result.user);
    }
  }

  private showMessage(msg: string, type: 'info' | 'error' | 'success'): void {
    if (!this.msgBox) this.msgBox = document.getElementById('step2-msg');
    if (!this.msgBox) return;

    this.msgBox.classList.remove('hidden', 'bg-red-950/80', 'text-red-300', 'border-red-500/50', 
                                'bg-emerald-950/80', 'text-emerald-300', 'border-emerald-500/50',
                                'bg-sky-950/80', 'text-sky-300', 'border-sky-500/50');
    
    if (type === 'error') {
      this.msgBox.classList.add('bg-red-950/80', 'text-red-300', 'border', 'border-red-500/50');
    } else if (type === 'success') {
      this.msgBox.classList.add('bg-emerald-950/80', 'text-emerald-300', 'border', 'border-emerald-500/50');
    } else {
      this.msgBox.classList.add('bg-sky-950/80', 'text-sky-300', 'border', 'border-sky-500/50');
    }
    this.msgBox.textContent = msg;
  }
}
