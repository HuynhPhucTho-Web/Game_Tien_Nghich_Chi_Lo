import { firebaseAuth, UserProfile, validateLoginIdentifier, validatePassword } from '../../services/firebaseAuthService.js';

export class LoginComponent {
  private msgBox: HTMLElement | null = null;
  private onLoginSuccessCallback?: (user: UserProfile) => void;
  private onSwitchTabCallback?: (tab: 'register' | 'forgot') => void;
  private onGoogleNeedsPasswordCallback?: (user: UserProfile) => void;

  constructor(
    private parentContainer: HTMLElement,
    onSuccess?: (user: UserProfile) => void,
    onSwitchTab?: (tab: 'register' | 'forgot') => void,
    onGoogleNeedsPassword?: (user: UserProfile) => void
  ) {
    this.onLoginSuccessCallback = onSuccess;
    this.onSwitchTabCallback = onSwitchTab;
    this.onGoogleNeedsPasswordCallback = onGoogleNeedsPassword;
    this.render();
    this.bindEvents();
  }

  public render(): void {
    const html = `
      <div id="form-login-pane" class="space-y-3.5">
        <!-- Input 1: Tài khoản hoặc Email (White Glass Capsule) -->
        <div class="relative flex items-center h-12 px-4 rounded-full bg-white/15 border border-white/35 shadow-[0_8px_24px_rgba(255,255,255,0.08)] backdrop-blur-xl transition focus-within:bg-white/25 focus-within:border-white/80 focus-within:shadow-[0_0_22px_rgba(255,255,255,0.28)]">
          <!-- Icon Envelope -->
          <svg class="w-5 h-5 text-white/85 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <span class="text-white/35 mx-3 select-none">|</span>
          <input id="login-username" type="text" placeholder="Nhập tài khoản hoặc email..."
                 class="w-full bg-transparent text-white text-sm focus:outline-none placeholder-white/65" />
        </div>

        <!-- Input 2: Mật khẩu (White Glass Capsule) -->
        <div class="relative flex items-center h-12 px-4 rounded-full bg-white/15 border border-white/35 shadow-[0_8px_24px_rgba(255,255,255,0.08)] backdrop-blur-xl transition focus-within:bg-white/25 focus-within:border-white/80 focus-within:shadow-[0_0_22px_rgba(255,255,255,0.28)]">
          <!-- Icon Lock -->
          <svg class="w-5 h-5 text-white/85 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <span class="text-white/35 mx-3 select-none">|</span>
          <input id="login-password" type="password" placeholder="Nhập mật khẩu..."
                 class="w-full bg-transparent text-white text-sm focus:outline-none placeholder-white/65" />
        </div>

        <!-- Hàng Ghi nhớ & Quên mật khẩu nhỏ nằm dưới login -->
        <div class="flex items-center justify-between px-2 pt-0.5 text-xs">
          <label class="flex items-center gap-2 cursor-pointer select-none">
            <input id="login-remember" type="checkbox" checked class="accent-amber-400 w-4 h-4 rounded cursor-pointer" />
            <span class="text-white/90 font-medium text-[11.5px]">Ghi nhớ</span>
          </label>
          <button id="btn-switch-forgot" type="button" class="text-amber-300 hover:text-amber-200 font-semibold text-[11.5px] cursor-pointer transition">
            Quên mật khẩu?
          </button>
        </div>

        <!-- Nút ĐĂNG NHẬP TIẾN MÔN (Vàng kim bóng bẩy chuẩn ảnh) -->
        <button id="btn-do-login" type="button" class="w-full h-12 rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm tracking-wider uppercase shadow-[0_4px_25px_rgba(245,158,11,0.45)] hover:shadow-[0_4px_30px_rgba(245,158,11,0.65)] hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer">
          <svg class="w-5 h-5 shrink-0 stroke-[2.5]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
          </svg>
          <span>ĐĂNG NHẬP TIÊN MÔN</span>
        </button>

        <!-- Dải phân cách HOẶC -->
        <div class="relative flex py-1 items-center">
          <div class="flex-grow border-t border-white/15"></div>
          <span class="flex-shrink mx-4 text-[11px] text-white/50 font-bold tracking-widest uppercase">HOẶC</span>
          <div class="flex-grow border-t border-white/15"></div>
        </div>

        <!-- Nút Tiếp tục với Google (White Glass) -->
        <button id="btn-login-google" type="button" class="w-full h-12 px-4 rounded-full bg-white/15 hover:bg-white/25 border border-white/35 hover:border-white/70 shadow-[0_8px_24px_rgba(255,255,255,0.08)] backdrop-blur-xl flex items-center justify-center gap-3 transition active:scale-[0.99] cursor-pointer group">
          <svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          <span class="text-white/20 select-none">|</span>
          <span class="text-white/90 text-sm font-medium group-hover:text-white transition">Tiếp tục với Google</span>
        </button>
      </div>
    `;

    this.parentContainer.insertAdjacentHTML('beforeend', html);
    this.msgBox = document.getElementById('step2-msg');
  }

  private bindEvents(): void {
    const btnLogin = document.getElementById('btn-do-login');
    const inputPass = document.getElementById('login-password') as HTMLInputElement;

    btnLogin?.addEventListener('click', () => this.handleLogin());
    document.getElementById('btn-login-google')?.addEventListener('click', () => this.handleGoogleLogin());

    // Enter to login
    inputPass?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.handleLogin();
    });

    // Switch to forgot
    document.getElementById('btn-switch-forgot')?.addEventListener('click', () => {
      if (this.onSwitchTabCallback) {
        this.onSwitchTabCallback('forgot');
      }
    });
  }

  public async handleLogin(): Promise<void> {
    const rawUserVal = (document.getElementById('login-username') as HTMLInputElement)?.value || '';
    const passVal = (document.getElementById('login-password') as HTMLInputElement)?.value || '';

    const idCheck = validateLoginIdentifier(rawUserVal);
    if (!idCheck.valid) {
      this.showMessage(idCheck.error || 'Vui lòng nhập đúng tên đăng nhập hoặc email!', 'error');
      return;
    }

    const passCheck = validatePassword(passVal, false);
    if (!passCheck.valid) {
      this.showMessage(passCheck.error || 'Mật khẩu phải có ít nhất 8 ký tự!', 'error');
      return;
    }

    this.showMessage('Đang tiến nhập Tiên Môn...', 'info');

    const result = await firebaseAuth.login(idCheck.normalized, passVal);
    if (!result.success || !result.user) {
      this.showMessage(result.error || 'Đăng nhập thất bại!', 'error');
      return;
    }

    this.showMessage('Đăng nhập thành công! Đang chuyển cảnh...', 'success');
    if (this.onLoginSuccessCallback) {
      this.onLoginSuccessCallback(result.user);
    }
  }

  public async handleGoogleLogin(): Promise<void> {
    this.showMessage('Đang kết nối tài khoản Google...', 'info');
    const result = await firebaseAuth.loginWithGoogle();
    if (!result.success || !result.user) {
      this.showMessage(result.error || 'Đăng nhập Google thất bại!', 'error');
      return;
    }

    if (result.needsPasswordSetup && this.onGoogleNeedsPasswordCallback) {
      this.showMessage('Đăng nhập Google thành công! Vui lòng đặt mật khẩu cho tài khoản.', 'info');
      this.onGoogleNeedsPasswordCallback(result.user);
      return;
    }

    this.showMessage('Đăng nhập Google thành công!', 'success');
    if (this.onLoginSuccessCallback) {
      this.onLoginSuccessCallback(result.user);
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
