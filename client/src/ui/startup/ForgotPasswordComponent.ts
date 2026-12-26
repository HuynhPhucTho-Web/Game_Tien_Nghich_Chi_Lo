import { firebaseAuth, validateLoginIdentifier } from '../../services/firebaseAuthService.js';

export class ForgotPasswordComponent {
  private msgBox: HTMLElement | null = null;
  private onSwitchTabCallback?: (tab: 'login') => void;

  constructor(
    private parentContainer: HTMLElement,
    onSwitchTab?: (tab: 'login') => void
  ) {
    this.onSwitchTabCallback = onSwitchTab;
    this.render();
    this.bindEvents();
  }

  public render(): void {
    const html = `
      <div id="form-forgot-pane" class="space-y-4">
        <div class="text-left px-1">
          <h3 class="font-bold text-amber-200 text-sm mb-1">Khôi Phục Mật Khẩu Tiên Môn</h3>
          <p class="text-xs text-white/70 leading-relaxed">Nhập Gmail đã đăng ký hoặc tên tài khoản để Firebase gửi liên kết đặt lại mật khẩu:</p>
        </div>

        <!-- Input: Tài Khoản / Email (White Glass Capsule) -->
        <div class="relative flex items-center h-12 px-4 rounded-full bg-white/15 border border-white/35 shadow-[0_8px_24px_rgba(255,255,255,0.08)] backdrop-blur-xl transition focus-within:bg-white/25 focus-within:border-white/80">
          <svg class="w-5 h-5 text-white/85 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <span class="text-white/35 mx-3 select-none">|</span>
          <input id="forgot-username" type="text" placeholder="Nhập Gmail hoặc tên đăng nhập..."
                 class="w-full bg-transparent text-white text-sm focus:outline-none placeholder-white/65" />
        </div>

        <!-- Submit Button -->
        <button id="btn-do-forgot" type="button" class="w-full h-12 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-white font-black text-sm tracking-wider uppercase shadow-[0_4px_25px_rgba(244,63,94,0.35)] hover:shadow-[0_4px_30px_rgba(244,63,94,0.55)] hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer">
          <span>GỬI LIÊN KẾT KHÔI PHỤC</span>
        </button>

        <div class="text-center pt-1">
          <button id="btn-forgot-switch-login" type="button" class="text-xs text-amber-300 hover:text-amber-200 transition font-medium cursor-pointer">
            ← <span class="underline font-bold">Quay lại Đăng Nhập</span>
          </button>
        </div>
      </div>
    `;

    this.parentContainer.insertAdjacentHTML('beforeend', html);
    this.msgBox = document.getElementById('step2-msg');
  }

  private bindEvents(): void {
    document.getElementById('btn-do-forgot')?.addEventListener('click', () => void this.handleReset());
    document.getElementById('forgot-username')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void this.handleReset();
    });
    document.getElementById('btn-forgot-switch-login')?.addEventListener('click', () => {
      if (this.onSwitchTabCallback) {
        this.onSwitchTabCallback('login');
      }
    });
  }

  public async handleReset(): Promise<void> {
    const input = (document.getElementById('forgot-username') as HTMLInputElement)?.value || '';
    const check = validateLoginIdentifier(input);
    if (!check.valid) {
      this.showMessage(check.error || 'Vui lòng nhập đúng Gmail hoặc tên đăng nhập!', 'error');
      return;
    }

    const btn = document.getElementById('btn-do-forgot') as HTMLButtonElement | null;
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'ĐANG GỬI MẬT THƯ...';
    }

    this.showMessage('Đang gửi liên kết khôi phục mật khẩu...', 'info');
    const result = await firebaseAuth.resetPassword(check.normalized);

    if (btn) {
      btn.disabled = false;
      btn.textContent = 'GỬI LIÊN KẾT KHÔI PHỤC';
    }

    if (result.success) {
      this.showMessage(result.message, 'success');
    } else {
      this.showMessage(result.error || 'Khôi phục mật khẩu thất bại', 'error');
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
