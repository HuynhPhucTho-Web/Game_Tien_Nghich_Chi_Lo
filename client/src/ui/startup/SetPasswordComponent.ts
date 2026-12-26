import { firebaseAuth, UserProfile, validatePassword } from '../../services/firebaseAuthService.js';

export class SetPasswordComponent {
  private msgBox: HTMLElement | null = null;
  private activeUser: UserProfile | null = null;
  private onCompleteCallback?: (user: UserProfile) => void;
  private onSkipCallback?: (user: UserProfile) => void;

  constructor(
    private parentContainer: HTMLElement,
    onComplete?: (user: UserProfile) => void,
    onSkip?: (user: UserProfile) => void
  ) {
    this.onCompleteCallback = onComplete;
    this.onSkipCallback = onSkip;
    this.render();
    this.bindEvents();
  }

  public setUser(user: UserProfile): void {
    this.activeUser = user;
    const emailLabel = document.getElementById('setpass-email-display');
    if (emailLabel) {
      emailLabel.textContent = user.email || user.username;
    }
    const passInput = document.getElementById('setpass-password') as HTMLInputElement | null;
    const repassInput = document.getElementById('setpass-repassword') as HTMLInputElement | null;
    if (passInput) passInput.value = '';
    if (repassInput) repassInput.value = '';
    // Chờ CSS slide transition hoàn tất rồi mới focus để tránh trình duyệt tự cuộn lệch viewport
    window.setTimeout(() => {
      passInput?.focus({ preventScroll: true });
    }, 520);
  }

  public render(): void {
    const html = `
      <div id="form-setpass-pane" class="space-y-3.5">
        <div class="text-left px-1">
          <h3 class="font-bold text-amber-200 text-sm mb-1">Thiết Lập Mật Khẩu Đăng Nhập</h3>
          <p class="text-xs text-white/70 leading-relaxed">
            Bạn vừa đăng nhập bằng Google. Hãy đặt mật khẩu (tối thiểu 8 ký tự gồm chữ & số) để lần sau có thể đăng nhập bằng email:
          </p>
          <div id="setpass-email-display" class="mt-2 inline-block px-3 py-1 rounded-full bg-white/15 border border-amber-300/40 text-amber-200 text-xs font-mono">
            user@gmail.com
          </div>
        </div>

        <!-- Input: Mật khẩu mới -->
        <div class="relative flex items-center h-12 px-4 rounded-full bg-white/15 border border-white/35 shadow-[0_8px_24px_rgba(255,255,255,0.08)] backdrop-blur-xl transition focus-within:bg-white/25 focus-within:border-white/80">
          <svg class="w-5 h-5 text-white/85 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <span class="text-white/35 mx-3 select-none">|</span>
          <input id="setpass-password" type="password" placeholder="Mật khẩu mới (tối thiểu 8 ký tự, chữ & số)..."
                 class="w-full bg-transparent text-white text-sm focus:outline-none placeholder-white/65" />
        </div>

        <!-- Input: Xác nhận mật khẩu mới -->
        <div class="relative flex items-center h-12 px-4 rounded-full bg-white/15 border border-white/35 shadow-[0_8px_24px_rgba(255,255,255,0.08)] backdrop-blur-xl transition focus-within:bg-white/25 focus-within:border-white/80">
          <svg class="w-5 h-5 text-white/85 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <span class="text-white/35 mx-3 select-none">|</span>
          <input id="setpass-repassword" type="password" placeholder="Nhập lại mật khẩu mới..."
                 class="w-full bg-transparent text-white text-sm focus:outline-none placeholder-white/65" />
        </div>

        <button id="btn-save-google-pass" type="button" class="w-full h-12 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-sm tracking-wider uppercase shadow-[0_4px_25px_rgba(16,185,129,0.35)] hover:shadow-[0_4px_30px_rgba(16,185,129,0.55)] hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer">
          <span>✦ LƯU MẬT KHẨU & TIẾP TỤC ✦</span>
        </button>

        <div class="text-center pt-1">
          <button id="btn-skip-google-pass" type="button" class="text-xs text-white/60 hover:text-amber-200 transition font-medium cursor-pointer underline">
            Để sau, vào chọn nhân vật
          </button>
        </div>
      </div>
    `;

    this.parentContainer.insertAdjacentHTML('beforeend', html);
    this.msgBox = document.getElementById('step2-msg');
  }

  private bindEvents(): void {
    document.getElementById('btn-save-google-pass')?.addEventListener('click', () => this.handleSave());
    document.getElementById('setpass-repassword')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.handleSave();
    });
    document.getElementById('btn-skip-google-pass')?.addEventListener('click', () => {
      if (this.activeUser && this.onSkipCallback) {
        this.onSkipCallback(this.activeUser);
      }
    });
  }

  public async handleSave(): Promise<void> {
    const pass = (document.getElementById('setpass-password') as HTMLInputElement)?.value || '';
    const repass = (document.getElementById('setpass-repassword') as HTMLInputElement)?.value || '';

    const passCheck = validatePassword(pass, true);
    if (!passCheck.valid) {
      this.showMessage(passCheck.error || 'Mật khẩu không hợp lệ!', 'error');
      return;
    }
    if (pass !== repass) {
      this.showMessage('Mật khẩu xác nhận không khớp!', 'error');
      return;
    }

    this.showMessage('Đang liên kết mật khẩu cho tài khoản Google...', 'info');
    const result = await firebaseAuth.setPasswordForGoogleAccount(pass);
    if (!result.success) {
      this.showMessage(result.error || 'Không thể cập nhật mật khẩu!', 'error');
      return;
    }

    this.showMessage('Đã thiết lập mật khẩu thành công! Đang chuyển cảnh...', 'success');
    if (this.activeUser && this.onCompleteCallback) {
      this.onCompleteCallback(this.activeUser);
    }
  }

  private showMessage(msg: string, type: 'info' | 'error' | 'success'): void {
    if (!this.msgBox) this.msgBox = document.getElementById('step2-msg');
    if (!this.msgBox) return;

    this.msgBox.classList.remove(
      'hidden', 'bg-red-950/80', 'text-red-300', 'border-red-500/50',
      'bg-emerald-950/80', 'text-emerald-300', 'border-emerald-500/50',
      'bg-sky-950/80', 'text-sky-300', 'border-sky-500/50'
    );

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
