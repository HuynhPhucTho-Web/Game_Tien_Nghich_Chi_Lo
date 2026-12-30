import { SceneManager } from '../gfx/SceneManager.js';
import { CameraMode } from '../gfx/CameraController.js';
import { Environment } from '../gfx/Environment.js';
import { BotManager } from '../entities/BotManager.js';
import { soundManager } from '../core/SoundManager.js';
import { eventBus } from '../core/EventBus.js';
import { firebaseAuth } from '../services/firebaseAuthService.js';
import { firebaseCharacter, AVATAR_ICONS, DEFAULT_AVATAR_PATH, resolveCharacterAvatar } from '../services/firebaseCharacterService.js';
import { StartupFlowComponent } from './StartupFlowComponent.js';

export class GameSettingsModalComponent {
  private modal: HTMLElement | null = null;
  private currentTab: 'account' | 'audio' | 'graphics' = 'account';

  constructor(
    private sceneManager: SceneManager,
    private environment: Environment,
    private botManager: BotManager,
    private startupFlow: StartupFlowComponent
  ) {
    this.modal = document.getElementById('game-settings-modal');
    this.bindEvents();
    this.setupIsolatedSettingsTabs();
    this.bindAudioControls();
    this.bindGraphicsControls();
    this.syncAudioUI();
    this.syncGraphicsUI();
  }

  private bindEvents(): void {
    // Nút đóng modal
    document.getElementById('btn-close-settings-modal')?.addEventListener('click', () => {
      this.close();
    });

    // Bấm ra ngoài backdrop để đóng
    this.modal?.addEventListener('click', (e) => {
      if (e.target === this.modal) {
        this.close();
      }
    });

    // Chuyển Tabs được quản lý bởi setupIsolatedSettingsTabs()

    // Các nút mở modal Cài Đặt (Top-Right HUD)
    const openSettingsHandler = () => this.toggle();
    document.getElementById('btn-top-settings')?.addEventListener('click', openSettingsHandler);

    // Mở / Đóng qua EventBus
    eventBus.on('ui:open_settings_modal', (tab?: 'account' | 'audio' | 'graphics') => {
      this.open(tab);
    });

    eventBus.on('ui:toggle_settings_modal', (tab?: 'account' | 'audio' | 'graphics') => {
      this.toggle(tab);
    });

    eventBus.on('ui:open_audio_settings', () => {
      this.open('audio');
    });

    eventBus.on('ui:toggle_audio_settings', () => {
      if (this.modal && !this.modal.classList.contains('hidden') && this.currentTab === 'audio') {
        this.close();
      } else {
        this.open('audio');
      }
    });

    // Cập nhật thông tin khi vào thế giới
    eventBus.on('game:entered_world', (data?: any) => {
      this.syncAccountInfo(data?.character);
    });

    // Cập nhật tên khi đổi Đạo Hiệu
    eventBus.on('player:rename', (name: string) => {
      const el = document.getElementById('settings-player-name');
      if (el) el.textContent = name;
    });

    // ==========================================
    // CÁC HÀNH ĐỘNG TÀI KHOẢN & THOÁT GAME
    // ==========================================

    // 1. Đổi Đạo Hiệu
    document.getElementById('btn-settings-rename')?.addEventListener('click', () => {
      eventBus.emit('ui:open_rename_modal');
    });

    // 1b. Đổi Avatar trong Cài Đặt
    document.getElementById('btn-settings-change-avatar')?.addEventListener('click', () => {
      const picker = document.getElementById('settings-avatar-picker');
      if (!picker) return;
      const willOpen = picker.classList.contains('hidden');
      if (willOpen) {
        this.renderSettingsAvatarPicker();
        picker.classList.remove('hidden');
      } else {
        picker.classList.add('hidden');
      }
    });
    document.getElementById('btn-close-settings-avatar-picker')?.addEventListener('click', () => {
      document.getElementById('settings-avatar-picker')?.classList.add('hidden');
    });

    // 2. Chuyển Nhân Vật Khác
    document.getElementById('btn-settings-switch-char')?.addEventListener('click', () => {
      eventBus.emit('game:left_world');
      this.close();
      eventBus.emit('ui:close_all_modals');
      document.getElementById('in-game-hud-root')?.classList.add('hidden');
      localStorage.setItem('game_current_screen', '3');
      this.startupFlow.open(3);
      eventBus.emit('ui:banner', '✦ Đang trở về màn hình Chọn Nhân Vật...');
    });

    // 3. Mở Modal Xác Nhận Thoát Game (từ nút Thoát góc phải, hoặc nút Đăng Xuất trong Cài Đặt)
    const promptExitModal = () => {
      const exitModal = document.getElementById('exit-confirm-modal');
      exitModal?.classList.remove('hidden');
    };

    document.getElementById('btn-top-exit')?.addEventListener('click', promptExitModal);
    document.getElementById('btn-settings-logout')?.addEventListener('click', promptExitModal);

    // Hủy thoát game
    document.getElementById('btn-cancel-exit')?.addEventListener('click', () => {
      document.getElementById('exit-confirm-modal')?.classList.add('hidden');
    });

    // Xác nhận Thoát Game & Đăng Xuất
    document.getElementById('btn-confirm-exit')?.addEventListener('click', async () => {
      document.getElementById('exit-confirm-modal')?.classList.add('hidden');
      await this.executeLogout();
    });

    // 4. Đổi mật khẩu trong Cài Đặt Tài Khoản
    document.getElementById('btn-toggle-password-form')?.addEventListener('click', () => {
      const form = document.getElementById('settings-password-form');
      const toggleBtn = document.getElementById('btn-toggle-password-form');
      const msgEl = document.getElementById('settings-password-msg');
      if (!form) return;
      const isHidden = form.classList.toggle('hidden');
      if (toggleBtn) toggleBtn.textContent = isHidden ? 'Mở form' : 'Thu gọn';
      if (msgEl && isHidden) msgEl.classList.add('hidden');
      if (!isHidden) this.syncPasswordFormUI();
    });

    document.getElementById('btn-settings-save-password')?.addEventListener('click', () => {
      void this.handleChangePassword();
    });

    document.getElementById('settings-confirm-password')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void this.handleChangePassword();
    });
  }

  private syncPasswordFormUI(): void {
    const needsLink = firebaseAuth.needsPasswordLink();
    const titleEl = document.getElementById('settings-password-title');
    const hintEl = document.getElementById('settings-password-hint');
    const currentWrap = document.getElementById('settings-current-password-wrap');

    if (needsLink) {
      if (titleEl) titleEl.innerHTML = '<span>🔐</span><span>Thiết Lập Mật Khẩu Cho Tài Khoản Google</span>';
      if (hintEl) hintEl.textContent = 'Tài khoản Google này chưa có mật khẩu. Đặt mật khẩu (tối thiểu 8 ký tự gồm chữ & số) để đăng nhập bằng Gmail.';
      currentWrap?.classList.add('hidden');
    } else {
      if (titleEl) titleEl.innerHTML = '<span>🔐</span><span>Đổi Mật Khẩu Tài Khoản</span>';
      if (hintEl) hintEl.textContent = 'Mật khẩu mới tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.';
      currentWrap?.classList.remove('hidden');
    }
  }

  private showPasswordMessage(msg: string, type: 'info' | 'error' | 'success'): void {
    const msgEl = document.getElementById('settings-password-msg');
    if (!msgEl) return;
    msgEl.classList.remove(
      'hidden', 'bg-red-950/80', 'text-red-300', 'border-red-500/50',
      'bg-emerald-950/80', 'text-emerald-300', 'border-emerald-500/50',
      'bg-sky-950/80', 'text-sky-300', 'border-sky-500/50'
    );
    if (type === 'error') {
      msgEl.classList.add('bg-red-950/80', 'text-red-300', 'border-red-500/50');
    } else if (type === 'success') {
      msgEl.classList.add('bg-emerald-950/80', 'text-emerald-300', 'border-emerald-500/50');
    } else {
      msgEl.classList.add('bg-sky-950/80', 'text-sky-300', 'border-sky-500/50');
    }
    msgEl.textContent = msg;
  }

  public async handleChangePassword(): Promise<void> {
    const currentInput = document.getElementById('settings-current-password') as HTMLInputElement | null;
    const newInput = document.getElementById('settings-new-password') as HTMLInputElement | null;
    const confirmInput = document.getElementById('settings-confirm-password') as HTMLInputElement | null;
    const saveBtn = document.getElementById('btn-settings-save-password') as HTMLButtonElement | null;

    const currentPassword = currentInput?.value || '';
    const newPassword = newInput?.value || '';
    const confirmPassword = confirmInput?.value || '';
    const needsLink = firebaseAuth.needsPasswordLink();

    if (!needsLink && !currentPassword) {
      this.showPasswordMessage('Vui lòng nhập mật khẩu hiện tại!', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      this.showPasswordMessage('Mật khẩu xác nhận không khớp!', 'error');
      return;
    }

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'ĐANG CẬP NHẬT...';
    }
    this.showPasswordMessage('Đang cập nhật mật khẩu...', 'info');

    const result = await firebaseAuth.changePassword(currentPassword, newPassword);

    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'CẬP NHẬT MẬT KHẨU';
    }

    if (!result.success) {
      this.showPasswordMessage(result.error || 'Không thể cập nhật mật khẩu!', 'error');
      return;
    }

    if (currentInput) currentInput.value = '';
    if (newInput) newInput.value = '';
    if (confirmInput) confirmInput.value = '';
    this.syncPasswordFormUI();
    this.showPasswordMessage('✦ Cập nhật mật khẩu thành công!', 'success');
    eventBus.emit('ui:banner', '✦ Đã cập nhật mật khẩu tài khoản thành công!');
  }

  public async executeLogout(): Promise<void> {
    try {
      await firebaseAuth.logout();
    } catch {}

    // Xóa các trạng thái phiên đăng nhập
    localStorage.removeItem('game_current_screen');
    localStorage.removeItem('current_active_char');

    eventBus.emit('game:left_world');
    this.close();
    eventBus.emit('ui:close_all_modals');
    document.getElementById('exit-confirm-modal')?.classList.add('hidden');
    document.getElementById('in-game-hud-root')?.classList.add('hidden');

    // Mở màn hình Đăng nhập (Step 2)
    this.startupFlow.open(2);
    eventBus.emit('ui:banner', '✦ Đã đăng xuất khỏi Tiên Môn thành công!');
  }

  public open(tab?: 'account' | 'audio' | 'graphics'): void {
    if (!this.modal) this.modal = document.getElementById('game-settings-modal');
    if (tab) {
      this.switchTab(tab);
    }
    this.syncAccountInfo();
    this.syncAudioUI();
    this.syncGraphicsUI();
    this.modal?.classList.remove('hidden');
  }

  public close(): void {
    if (!this.modal) this.modal = document.getElementById('game-settings-modal');
    this.modal?.classList.add('hidden');
  }

  public toggle(tab?: 'account' | 'audio' | 'graphics'): void {
    if (!this.modal) this.modal = document.getElementById('game-settings-modal');
    if (this.modal?.classList.contains('hidden')) {
      this.open(tab);
    } else {
      if (tab && this.currentTab !== tab) {
        this.switchTab(tab);
      } else {
        this.close();
      }
    }
  }

  public switchTab(tab: 'account' | 'audio' | 'graphics'): void {
    this.currentTab = tab;

    // Cập nhật tab buttons
    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
      const el = btn as HTMLElement;
      const isSelected = el.dataset.tab === tab;
      el.classList.toggle('active', isSelected);
      el.classList.toggle('border-amber-400', isSelected);
      el.classList.toggle('text-amber-300', isSelected);
      el.classList.toggle('font-bold', isSelected);
      el.classList.toggle('border-transparent', !isSelected);
      el.classList.toggle('text-slate-400', !isSelected);
      el.classList.toggle('font-semibold', !isSelected);
    });

    // Cập nhật tab contents
    const panels: Record<'account' | 'audio' | 'graphics', HTMLElement | null> = {
      account: document.getElementById('tab-content-settings-account'),
      audio: document.getElementById('tab-content-settings-audio'),
      graphics: document.getElementById('tab-content-settings-graphics'),
    };

    Object.entries(panels).forEach(([key, panel]) => {
      if (!panel) return;
      const isActive = key === tab;
      panel.classList.toggle('hidden', !isActive);
      panel.classList.toggle('is-active', isActive);
      panel.classList.remove('slide-from-right');
      if (!isActive) panel.setAttribute('hidden', '');
      else panel.removeAttribute('hidden');
    });

    const contentContainer = document.getElementById('settings-tab-content');
    if (contentContainer) contentContainer.scrollTop = 0;

    const activePanel = panels[tab];
    if (activePanel) {
      void activePanel.offsetWidth;
      activePanel.classList.add('slide-from-right');
    }

    if (tab === 'account') this.syncAccountInfo();
    if (tab === 'audio') this.syncAudioUI();
    if (tab === 'graphics') this.syncGraphicsUI();
  }

  public syncAccountInfo(char?: any): void {
    // 1. Tên người chơi
    const nameEl = document.getElementById('settings-player-name');
    const hudName = document.getElementById('hud-player-name')?.textContent?.trim();
    if (nameEl) {
      nameEl.textContent = char?.name || hudName || 'Vương Lâm';
    }

    // 2. Cảnh giới
    const realmEl = document.getElementById('settings-player-realm');
    const hudRealm = document.getElementById('hud-realm-badge')?.textContent?.trim();
    if (realmEl) {
      realmEl.textContent = hudRealm || 'Ngưng Khí · Tầng 15 Đỉnh Phong';
    }

    // 3. Email hoặc tên tài khoản
    const emailEl = document.getElementById('settings-account-email');
    const user = firebaseAuth.currentUser;
    let usernameOrEmail = 'Đạo Hữu Vô Danh';
    if (user?.email) {
      usernameOrEmail = user.email;
    } else if (user?.username) {
      usernameOrEmail = user.username;
    } else {
      const saved = localStorage.getItem('tien_canh_user');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          usernameOrEmail = parsed.email || parsed.username || parsed.name || 'daohuu@tiencanh.vn';
        } catch {}
      }
    }
    if (emailEl) {
      emailEl.textContent = usernameOrEmail;
    }

    this.syncPasswordFormUI();

    // 4. Server
    const serverEl = document.getElementById('settings-server-name');
    if (serverEl) {
      serverEl.textContent = 'S1 - Triệu Quốc (Bình Thường)';
    }

    // 5. Avatar
    const avatarEl = document.getElementById('settings-avatar-img') as HTMLImageElement | null;
    if (avatarEl) {
      let activeChar = char;
      if (!activeChar) {
        try {
          const cached = localStorage.getItem('current_active_char');
          if (cached) activeChar = JSON.parse(cached);
        } catch {}
      }
      avatarEl.src = resolveCharacterAvatar(activeChar, user);
    }
  }

  private renderSettingsAvatarPicker(): void {
    const grid = document.getElementById('settings-avatar-grid');
    if (!grid) return;
    const user = firebaseAuth.currentUser;
    let activeChar: any = null;
    try {
      const cached = localStorage.getItem('current_active_char');
      if (cached) activeChar = JSON.parse(cached);
    } catch {}
    const currentAvatar = resolveCharacterAvatar(activeChar, user);

    const options: Array<{ src: string; label: string }> = [];
    if (user?.photoURL) {
      options.push({ src: user.photoURL, label: 'Google' });
    }
    AVATAR_ICONS.forEach((src, i) => {
      options.push({ src, label: `${i + 1}` });
    });

    grid.innerHTML = options.map((opt) => {
      const isSelected = currentAvatar === opt.src;
      return `
        <button type="button" data-avatar="${opt.src}"
                class="settings-avatar-opt p-1 rounded-lg ${isSelected ? 'border-2 border-amber-400 bg-amber-950/50' : 'border border-slate-700 bg-slate-900/80 hover:border-amber-300'} transition cursor-pointer flex flex-col items-center">
          <img src="${opt.src}" alt="${opt.label}" onerror="this.onerror=null;this.src='${DEFAULT_AVATAR_PATH}';" class="w-10 h-10 rounded-md object-cover" />
          ${opt.label === 'Google' ? '<span class="text-[8px] text-cyan-300 font-semibold mt-0.5">Google</span>' : ''}
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.settings-avatar-opt').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const chosen = (btn as HTMLElement).dataset.avatar || DEFAULT_AVATAR_PATH;
        const avatarEl = document.getElementById('settings-avatar-img') as HTMLImageElement | null;
        if (avatarEl) avatarEl.src = chosen;
        eventBus.emit('player:avatar_changed', chosen);
        localStorage.setItem('player_avatar', chosen);

        try {
          const cached = localStorage.getItem('current_active_char');
          if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed) {
              parsed.avatar = chosen;
              localStorage.setItem('current_active_char', JSON.stringify(parsed));
              if (parsed.id) {
                await firebaseCharacter.saveProgressImmediate(parsed.id, { avatar: chosen });
              }
            }
          }
        } catch {}

        document.getElementById('settings-avatar-picker')?.classList.add('hidden');
        eventBus.emit('ui:banner', '✦ Đã cập nhật Ảnh Đại Diện mới!');
      });
    });
  }

  // ==========================================
  // ÂM THANH (AUDIO CONTROLS)
  // ==========================================
  private bindAudioControls(): void {
    // Cập nhật khi track nhạc đổi
    eventBus.on('sound:track_changed', (data: { track: string; name: string }) => {
      const lbl = document.getElementById('audio-current-track-name');
      if (lbl) lbl.textContent = data.name;
    });

    eventBus.on('sound:settings_changed', () => {
      this.syncAudioUI();
    });

    // Slider Master Volume
    const sliderMaster = document.getElementById('slider-master-vol') as HTMLInputElement | null;
    sliderMaster?.addEventListener('input', (e) => {
      const val = parseFloat((e.target as HTMLInputElement).value) / 100;
      soundManager.setMasterVolume(val);
      this.updateAudioLabels();
    });

    // Slider BGM Volume
    const sliderBgm = document.getElementById('slider-bgm-vol') as HTMLInputElement | null;
    sliderBgm?.addEventListener('input', (e) => {
      const val = parseFloat((e.target as HTMLInputElement).value) / 100;
      soundManager.setBgmVolume(val);
      this.updateAudioLabels();
    });

    // Slider SFX Volume
    const sliderSfx = document.getElementById('slider-sfx-vol') as HTMLInputElement | null;
    sliderSfx?.addEventListener('input', (e) => {
      const val = parseFloat((e.target as HTMLInputElement).value) / 100;
      soundManager.setSfxVolume(val);
      this.updateAudioLabels();
    });

    // Test SFX
    document.getElementById('btn-test-sfx-water')?.addEventListener('click', () => {
      soundManager.playSFX('water');
    });

    document.getElementById('btn-test-sfx-scroll')?.addEventListener('click', () => {
      soundManager.playSFX('scroll');
    });

    document.getElementById('btn-test-sfx-sword')?.addEventListener('click', () => {
      soundManager.playSFX('sword');
    });

    // Tắt / Bật nhanh BGM
    document.getElementById('btn-toggle-bgm-mute')?.addEventListener('click', () => {
      soundManager.toggleBgmMute();
      this.syncAudioUI();
    });

    // Tắt / Bật nhanh SFX
    document.getElementById('btn-toggle-sfx-mute')?.addEventListener('click', () => {
      soundManager.toggleSfxMute();
      this.syncAudioUI();
    });

    // Tắt / Bật toàn bộ âm thanh
    document.getElementById('btn-toggle-all-mute')?.addEventListener('click', () => {
      soundManager.toggleMute();
      this.syncAudioUI();
    });

    // Khôi phục mặc định
    document.getElementById('btn-reset-audio-defaults')?.addEventListener('click', () => {
      soundManager.resetToDefaults();
      this.syncAudioUI();
      eventBus.emit('ui:banner', '✦ Đã khôi phục cài đặt âm thanh mặc định!');
    });
  }

  public syncAudioUI(): void {
    const s = soundManager.settings;

    const sliderMaster = document.getElementById('slider-master-vol') as HTMLInputElement | null;
    const sliderBgm = document.getElementById('slider-bgm-vol') as HTMLInputElement | null;
    const sliderSfx = document.getElementById('slider-sfx-vol') as HTMLInputElement | null;

    if (sliderMaster) sliderMaster.value = Math.round(s.masterVolume * 100).toString();
    if (sliderBgm) sliderBgm.value = Math.round(s.bgmVolume * 100).toString();
    if (sliderSfx) sliderSfx.value = Math.round(s.sfxVolume * 100).toString();

    this.updateAudioLabels();

    // Nút BGM Mute
    const btnBgmMute = document.getElementById('btn-toggle-bgm-mute');
    if (btnBgmMute) {
      btnBgmMute.textContent = s.isBgmMuted ? 'BẬT' : 'TẮT';
      btnBgmMute.className = s.isBgmMuted
        ? 'text-[10px] px-2 py-0.5 rounded bg-rose-800 text-rose-200 font-bold cursor-pointer'
        : 'text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer';
    }

    // Nút SFX Mute
    const btnSfxMute = document.getElementById('btn-toggle-sfx-mute');
    if (btnSfxMute) {
      btnSfxMute.textContent = s.isSfxMuted ? 'BẬT' : 'TẮT';
      btnSfxMute.className = s.isSfxMuted
        ? 'text-[10px] px-2 py-0.5 rounded bg-rose-800 text-rose-200 font-bold cursor-pointer'
        : 'text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer';
    }

    // Nút Tắt Toàn Bộ
    const lblMuteAllText = document.getElementById('lbl-mute-all-text');
    const lblMuteAllIcon = document.getElementById('lbl-mute-all-icon');
    if (lblMuteAllText) {
      lblMuteAllText.textContent = s.isMuted ? 'Bật Lại Âm Thanh' : 'Tắt Toàn Bộ Âm Thanh';
    }
    if (lblMuteAllIcon) {
      lblMuteAllIcon.textContent = s.isMuted ? '🔊' : '🔇';
    }
  }

  private updateAudioLabels(): void {
    const s = soundManager.settings;
    const lblMaster = document.getElementById('lbl-master-vol');
    const lblBgm = document.getElementById('lbl-bgm-vol');
    const lblSfx = document.getElementById('lbl-sfx-vol');

    if (lblMaster) lblMaster.textContent = `${Math.round(s.masterVolume * 100)}%`;
    if (lblBgm) lblBgm.textContent = `${Math.round(s.bgmVolume * 100)}%`;
    if (lblSfx) lblSfx.textContent = `${Math.round(s.sfxVolume * 100)}%`;
  }

  // ==========================================
  // ĐỒ HỌA & HIỆU ỨNG (GRAPHICS CONTROLS)
  // ==========================================
  public syncGraphicsUI(): void {
    const tier = this.sceneManager.rendererManager.currentTier;
    const lbl = document.getElementById('lbl-gfx-tier');
    if (lbl) {
      lbl.textContent =
        tier === 'ultra'
          ? 'Ultra PBR + Bloom'
          : tier === 'high'
            ? 'High PBR'
            : tier === 'perf'
              ? 'Performance 60FPS'
              : 'Thấp Nhất (Siêu Nhẹ)';
    }
    document.querySelectorAll('.gfx-preset-btn').forEach((b) => {
      const btnEl = b as HTMLElement;
      const isActive = btnEl.dataset.gfx === tier;
      b.className = isActive
        ? 'gfx-preset-btn min-w-0 min-h-9 px-1 py-1.5 rounded-lg bg-cyan-600/50 border border-cyan-300 font-bold text-[11px] sm:text-xs cursor-pointer whitespace-nowrap'
        : 'gfx-preset-btn min-w-0 min-h-9 px-1 py-1.5 rounded-lg bg-slate-800 border border-slate-600 hover:border-cyan-300 text-[11px] sm:text-xs cursor-pointer whitespace-nowrap';
    });

    const viewDistInput = document.getElementById('gfx-view-dist') as HTMLInputElement | null;
    const viewDistLbl = document.getElementById('lbl-view-dist');
    const dist = Math.round(this.sceneManager.maxViewDistance);
    if (viewDistInput) viewDistInput.value = String(dist);
    if (viewDistLbl) viewDistLbl.textContent = `${dist}m`;
  }

  private bindGraphicsControls(): void {
    // Đồng bộ giao diện khi hệ thống đổi chất lượng đồ họa
    eventBus.on('graphics:tier_changed', () => {
      this.syncGraphicsUI();
    });

    // Graphics Tier presets
    document.querySelectorAll('.gfx-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tier = (btn as HTMLElement).dataset.gfx as 'ultra' | 'high' | 'perf' | 'low';
        this.sceneManager.setQualityTier(tier);
        localStorage.setItem('gfx-quality-tier', tier);
        this.syncGraphicsUI();
      });
    });

    // Thời khắc ngày/đêm hiện do Environment tự động luân chuyển (không cho phép chỉnh tay)

    // Bot presets
    document.querySelectorAll('.bot-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const count = parseInt((btn as HTMLElement).dataset.bots || '6', 10);
        this.botManager.rebuildBots(count);
        const lbl = document.getElementById('lbl-bot-count');
        if (lbl) lbl.textContent = count.toString();
        document.querySelectorAll('.bot-preset-btn').forEach(b => {
          b.className = b === btn
            ? 'bot-preset-btn py-1 rounded bg-amber-600/50 border border-amber-300 font-mono font-bold cursor-pointer'
            : 'bot-preset-btn py-1 rounded bg-slate-800 border border-slate-600 hover:border-amber-300 font-mono cursor-pointer';
        });
      });
    });

    // Interpolation Toggle
    document.getElementById('btn-toggle-interp')?.addEventListener('click', (e) => {
      this.botManager.useInterpolation = !this.botManager.useInterpolation;
      const target = e.currentTarget as HTMLElement;
      target.textContent = this.botManager.useInterpolation ? 'BẬT' : 'TẮT';
      target.className = this.botManager.useInterpolation
        ? 'px-3 py-1 rounded bg-emerald-600 text-white font-bold text-[10px] cursor-pointer'
        : 'px-3 py-1 rounded bg-rose-700 text-white font-bold text-[10px] cursor-pointer';

      const lbl = document.getElementById('lbl-interp-state');
      if (lbl) {
        lbl.textContent = this.botManager.useInterpolation
          ? 'Làm mượt 8Hz → 60FPS'
          : 'TẮT: Giật theo nhịp mạng 8Hz';
      }
    });

    // Reset Camera
    document.getElementById('btn-reset-cam')?.addEventListener('click', () => {
      eventBus.emit('camera:reset');
      eventBus.emit('ui:banner', '📷 Đã khôi phục góc nhìn Camera chuẩn');
    });

    // Camera Perspective Mode (moved from HUD toolbar into Graphics Settings)
    const syncCameraModeUI = (mode: CameraMode, label?: string) => {
      const lbl = document.getElementById('lbl-camera-mode');
      const labels: Record<CameraMode, string> = {
        classic_rpg: 'Tiêu chuẩn',
        action_shoulder: 'Hành động',
        first_person: 'Góc nhìn 1',
        panoramic: 'Toàn cảnh',
        scenic_stream: 'Suối Tiên',
      };
      if (lbl) lbl.textContent = label || labels[mode] || 'Tiêu chuẩn';
      document.querySelectorAll('.cam-mode-btn').forEach((b) => {
        const isActive = (b as HTMLElement).dataset.camMode === mode;
        b.className = isActive
          ? 'cam-mode-btn min-w-0 min-h-8 px-2 py-1 rounded-lg bg-amber-600/50 border border-amber-300 font-bold text-[11px] cursor-pointer whitespace-nowrap'
          : 'cam-mode-btn min-w-0 min-h-8 px-2 py-1 rounded-lg bg-slate-800 border border-slate-600 hover:border-amber-300 text-[11px] cursor-pointer whitespace-nowrap';
      });
    };

    document.querySelectorAll('.cam-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = (btn as HTMLElement).dataset.camMode as CameraMode;
        if (!mode) return;
        this.sceneManager.cameraController.setMode(mode, true);
      });
    });

    eventBus.on('camera:mode_changed', (payload: { mode: CameraMode; preset?: { label: string } }) => {
      syncCameraModeUI(payload.mode, payload.preset?.label);
    });
    syncCameraModeUI(this.sceneManager.cameraController.currentMode);

    // Sliders
    const s = this.environment.settings;
    const bindRange = (id: string, lblId: string, transform: (val: number) => number, updateVal: (v: number) => void) => {
      const input = document.getElementById(id) as HTMLInputElement;
      const lbl = document.getElementById(lblId);
      if (!input || !lbl) return;

      input.addEventListener('input', () => {
        const val = transform(Number(input.value));
        updateVal(val);
        lbl.textContent = `${Math.round(Number(input.value))}%`;
        this.environment.applyEnvironmentSettings();
      });
    };

    bindRange('gfx-cloud-density', 'lbl-cloud-density', v => v / 100, v => s.cloudDensity = v);
    bindRange('gfx-cloud-opacity', 'lbl-cloud-opacity', v => v / 100, v => s.cloudOpacity = v);
    bindRange('gfx-cloud-scale', 'lbl-cloud-scale', v => v / 100, v => s.cloudScale = v);
    bindRange('gfx-cloud-speed', 'lbl-cloud-speed', v => v / 100, v => s.cloudSpeed = v);
    bindRange('gfx-fog-density', 'lbl-fog-density', v => (v / 100) * 0.007, v => s.fogDensity = v);
    bindRange('gfx-exposure', 'lbl-exposure', v => v / 100, v => s.exposure = v);

    const viewDistInput = document.getElementById('gfx-view-dist') as HTMLInputElement;
    const viewDistLbl = document.getElementById('lbl-view-dist');
    if (viewDistInput && viewDistLbl) {
      viewDistInput.addEventListener('input', () => {
        const val = Number(viewDistInput.value);
        this.sceneManager.maxViewDistance = val;
        viewDistLbl.textContent = `${val}m`;
      });
    }

    document.getElementById('btn-reset-environment')?.addEventListener('click', () => {
      this.environment.settings = {
        cloudDensity: 0.68,
        cloudOpacity: 0.52,
        cloudScale: 0.90,
        cloudSpeed: 0.65,
        fogDensity: 0.0042,
        exposure: 1.02
      };
      this.sceneManager.maxViewDistance = 60;
      this.environment.applyEnvironmentSettings();

      const cd = document.getElementById('gfx-cloud-density') as HTMLInputElement;
      const co = document.getElementById('gfx-cloud-opacity') as HTMLInputElement;
      const cs = document.getElementById('gfx-cloud-scale') as HTMLInputElement;
      const csp = document.getElementById('gfx-cloud-speed') as HTMLInputElement;
      const fd = document.getElementById('gfx-fog-density') as HTMLInputElement;
      const exp = document.getElementById('gfx-exposure') as HTMLInputElement;
      const vd = document.getElementById('gfx-view-dist') as HTMLInputElement;

      if (cd) cd.value = '68';
      if (co) co.value = '52';
      if (cs) cs.value = '90';
      if (csp) csp.value = '65';
      if (fd) fd.value = '70';
      if (exp) exp.value = '102';
      if (vd) vd.value = '60';

      const lcd = document.getElementById('lbl-cloud-density');
      const lco = document.getElementById('lbl-cloud-opacity');
      const lcs = document.getElementById('lbl-cloud-scale');
      const lcsp = document.getElementById('lbl-cloud-speed');
      const lfd = document.getElementById('lbl-fog-density');
      const lexp = document.getElementById('lbl-exposure');
      const lvd = document.getElementById('lbl-view-dist');

      if (lcd) lcd.textContent = '68%';
      if (lco) lco.textContent = '52%';
      if (lcs) lcs.textContent = '90%';
      if (lcsp) lcsp.textContent = '65%';
      if (lfd) lfd.textContent = '70%';
      if (lexp) lexp.textContent = '102%';
      if (lvd) lvd.textContent = '60m';

      eventBus.emit('ui:banner', '✦ Đã khôi phục cài đặt cảnh quan mặc định');
    });
  }

  private setupIsolatedSettingsTabs(): void {
    const nav = document.getElementById('settings-tabs-nav');
    const contentContainer = document.getElementById('settings-tab-content');
    if (!nav || !contentContainer) return;

    const tabButtons = Array.from(nav.querySelectorAll<HTMLButtonElement>('.settings-tab-btn'));
    const panelMap: Record<'account' | 'audio' | 'graphics', HTMLElement | null> = {
      account: document.getElementById('tab-content-settings-account'),
      audio: document.getElementById('tab-content-settings-audio'),
      graphics: document.getElementById('tab-content-settings-graphics'),
    };

    const switchSettingsTab = (targetKey: 'account' | 'audio' | 'graphics') => {
      const activePanel = panelMap[targetKey];
      if (!activePanel) return;

      tabButtons.forEach((btn) => {
        const isSelected = btn.dataset.tab === targetKey;
        btn.classList.toggle('active', isSelected);
        btn.classList.toggle('border-amber-400', isSelected);
        btn.classList.toggle('text-amber-300', isSelected);
        btn.classList.toggle('font-bold', isSelected);
        btn.classList.toggle('border-transparent', !isSelected);
        btn.classList.toggle('text-slate-400', !isSelected);
        btn.classList.toggle('font-semibold', !isSelected);
      });

      Object.entries(panelMap).forEach(([key, panel]) => {
        if (!panel) return;
        if (key !== targetKey) {
          panel.classList.remove('is-active', 'slide-from-right');
          panel.classList.add('hidden');
          panel.setAttribute('hidden', '');
        }
      });

      activePanel.removeAttribute('hidden');
      activePanel.classList.remove('hidden', 'slide-from-right');
      activePanel.classList.add('is-active');
      contentContainer.scrollTop = 0;

      void activePanel.offsetWidth;
      activePanel.classList.add('slide-from-right');
      this.switchTab(targetKey);
    };

    tabButtons.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const targetKey = btn.dataset.tab as 'account' | 'audio' | 'graphics' | undefined;
        if (targetKey) switchSettingsTab(targetKey);
      }, true);
    });

    switchSettingsTab('account');
  }
}
