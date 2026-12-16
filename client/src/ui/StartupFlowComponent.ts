import { eventBus } from '../core/EventBus.js';
import { soundManager } from '../core/SoundManager.js';
import { CultivationSystem } from '../systems/CultivationSystem.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { firebaseAuth, UserProfile } from '../services/firebaseAuthService.js';
import { CharacterDef } from '../services/firebaseCharacterService.js';

import { ResourceLoaderComponent } from './startup/ResourceLoaderComponent.js';
import { LoginComponent } from './startup/LoginComponent.js';
import { RegisterComponent } from './startup/RegisterComponent.js';
import { ForgotPasswordComponent } from './startup/ForgotPasswordComponent.js';
import { CharacterSelectComponent } from './startup/CharacterSelectComponent.js';
import { WorldEnteringComponent } from './startup/WorldEnteringComponent.js';

export type { CharacterDef };

export interface GameServerDef {
  id: string;
  name: string;
  category: 'new' | 'active';
  status: 'recommended' | 'hot' | 'good' | 'maintenance';
  statusText: string;
  ping: number;
  onlineCount: number;
  description: string;
}

export class StartupFlowComponent {
  private container: HTMLElement | null = null;

  // Sub-components
  public resourceLoader!: ResourceLoaderComponent;
  public loginComponent!: LoginComponent;
  public registerComponent!: RegisterComponent;
  public forgotPasswordComponent!: ForgotPasswordComponent;
  public characterSelectComponent!: CharacterSelectComponent;
  public worldEnteringComponent!: WorldEnteringComponent;

  // State
  public currentUser: UserProfile | null = null;
  public selectedServer: GameServerDef = {
    id: 's1',
    name: 'S1 - Triệu Quốc',
    category: 'new',
    status: 'recommended',
    statusText: 'Đề xuất',
    ping: 18,
    onlineCount: 1420,
    description: 'Máy chủ đề xuất khởi đầu - Phong vân tái khởi'
  };

  // DUY NHẤT 1 ẢNH NỀN XUYÊN SUỐT TOÀN BỘ QUÁ TRÌNH KHỞI ĐỘNG
  private readonly bannerUrl = '/models/banner/banner_loading_game.png';
  private readonly loginBannerUrl = '/models/banner/banner_login_register.png';
  private readonly characterBannerUrl = '/models/banner/banner_character_select.png';
  private readonly worldBannerUrl = '/models/banner/banner_world_enter.png';
  private readonly loginVideoUrl = '/models/banner/banner_login_video.mp4';
  private readonly gameNameLogoUrl = '/models/banner/Name_game.webp';

  private onCompleteCallback?: (character: CharacterDef, server: GameServerDef) => void;

  constructor(
    _cultivation: CultivationSystem,
    _quest: QuestSystem,
    _inventory: InventorySystem,
    onComplete?: (character: CharacterDef, server: GameServerDef) => void,
    public engine?: any
  ) {
    this.onCompleteCallback = onComplete;
    this.initUI();
    this.determineInitialStep();
    this.syncStartupAudioIcon();
    eventBus.on('sound:settings_changed', () => this.syncStartupAudioIcon());
    // Bắt đầu phát OST Tiên Nghịch ngay khi vào trang load / đăng nhập
    soundManager.playBGM('outside', 400);
  }

  private initUI(): void {
    const existing = document.getElementById('startup-flow-container');
    if (existing) existing.remove();

    const html = `
      <div id="startup-flow-container" class="fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden select-none bg-slate-950 font-sans transition-opacity duration-700">
        <!-- ẢNH NỀN DUY NHẤT XUYÊN SUỐT MỌI BƯỚC (TOÀN MÀN HÌNH KHÔNG HEADER / FOOTER) -->
        <div id="startup-banner-bg" class="absolute inset-0 bg-cover bg-center bg-no-repeat" style="background-image: url('${this.bannerUrl}');"></div>
        <div class="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30 pointer-events-none"></div>

        <!-- NÚT CÀI ĐẶT ÂM THANH MÀN HÌNH KHỞI ĐỘNG -->
        <div class="absolute top-4 right-4 z-50 flex items-center gap-2">
          <button id="btn-startup-audio" class="px-3 py-1.5 rounded-full bg-black/50 hover:bg-black/70 border border-amber-400/40 text-amber-200 text-xs flex items-center gap-1.5 backdrop-blur-md cursor-pointer transition shadow-lg hover:border-amber-300" title="Cài Đặt Âm Thanh [Phím U]">
            <span id="startup-audio-icon">🔊</span>
            <span class="text-[11px] font-semibold hidden sm:inline">Âm Thanh</span>
          </button>
        </div>

        <!-- VIDEO NỀN ĐĂNG NHẬP (CÂM; KHÔNG PHÁT TIẾNG) -->
        <video id="startup-login-video" class="absolute inset-0 hidden h-full w-full object-cover object-center" src="${this.loginVideoUrl}" muted autoplay playsinline preload="auto" aria-hidden="true"></video>

        <!-- MAIN BODY CONTAINER (CHIẾM TRỌN MÀN HÌNH) -->
        <main id="startup-main-body" class="relative z-10 flex-1 w-full h-full p-4 sm:p-6 lg:p-10 flex items-center justify-center overflow-y-auto">
          
          <!-- BƯỚC 2: KHUNG ĐĂNG NHẬP / ĐĂNG KÝ CANH PHẢI - FLOATING THEO PHONG CÁCH TIÊN HIỆP HIỆN ĐẠI -->
          <div id="step-view-2-wrapper" class="w-full h-full flex items-center justify-center lg:justify-end pr-0 sm:pr-8 md:pr-16 lg:pr-24 hidden">
            <div id="step-view-2" class="max-w-sm sm:max-w-md w-full">
              
              <!-- Tab Switcher Viên Thuốc 2 nút: Đăng Nhập & Đăng Ký -->
              <div class="flex items-center justify-center mb-6">
                <div class="inline-flex p-1 rounded-full bg-[#0c1427]/80 border border-blue-400/30 backdrop-blur-md shadow-lg">
                  <button id="tab-btn-login" type="button" class="px-7 py-2 rounded-full text-xs font-bold transition-all duration-300 bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-[0_0_15px_rgba(251,191,36,0.5)] cursor-pointer">
                    ✦ Đăng Nhập
                  </button>
                  <button id="tab-btn-register" type="button" class="px-7 py-2 rounded-full text-xs font-semibold text-white/60 hover:text-white transition-all duration-300 cursor-pointer">
                    ✦ Đăng Ký
                  </button>
                </div>
              </div>

              <!-- SLIDER TRACK VỚI HIỆU ỨNG TRƯỢT TỪ PHẢI SANG TRÁI -->
              <div class="overflow-hidden w-full relative pb-2">
                <div id="step2-slider-track" class="flex w-[300%] transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]">
                  <!-- SLIDE 1: ĐĂNG NHẬP -->
                  <div id="slide-login-container" class="w-1/3 px-1.5 shrink-0"></div>

                  <!-- SLIDE 2: ĐĂNG KÝ -->
                  <div id="slide-register-container" class="w-1/3 px-1.5 shrink-0"></div>

                  <!-- SLIDE 3: QUÊN MẬT KHẨU -->
                  <div id="slide-forgot-container" class="w-1/3 px-1.5 shrink-0"></div>
                </div>
              </div>

              <!-- Thông báo phản hồi -->
              <div id="step2-msg" class="hidden mt-3 text-center text-xs py-2 px-3 rounded-full backdrop-blur-md border border-white/20"></div>

              <div class="mt-4 flex justify-between items-center text-[11px] px-3">
                <button id="btn-step2-back" class="text-white/40 hover:text-amber-200 cursor-pointer transition">⬅ Tải lại</button>
                <span class="text-emerald-400/90 flex items-center gap-1 font-mono text-[10px]">
                  <span>🔥</span><span>Firebase Connected</span>
                </span>
              </div>
            </div>
          </div>

        </main>

        <!-- TÊN GAME TRÊN ĐẦU, CHỒNG LÊN VIDEO/ẢNH NỀN -->
        <img id="startup-game-logo" class="absolute top-3 sm:top-5 left-1/2 z-40 hidden w-[72vw] sm:w-[520px] max-w-[720px] -translate-x-1/2 scale-95 opacity-0 pointer-events-none select-none drop-shadow-[0_8px_24px_rgba(0,0,0,0.85)] transition-all duration-1000 ease-out" src="${this.gameNameLogoUrl}" alt="Tiên Nghịch Thiên Chi Lộ">
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    this.container = document.getElementById('startup-flow-container');
    const mainBody = document.getElementById('startup-main-body')!;
    const slideLoginContainer = document.getElementById('slide-login-container')!;
    const slideRegisterContainer = document.getElementById('slide-register-container')!;
    const slideForgotContainer = document.getElementById('slide-forgot-container')!;

    // 1. Khởi tạo Component Bước 1: Load tài nguyên
    this.resourceLoader = new ResourceLoaderComponent(mainBody);

    // 2. Khởi tạo Component Bước 2: Đăng nhập, Đăng ký, Quên mật khẩu
    this.loginComponent = new LoginComponent(
      slideLoginContainer,
      (user) => {
        this.currentUser = user;
        this.goToStep(3);
      },
      (tab) => this.switchStep2Tab(tab)
    );

    this.registerComponent = new RegisterComponent(
      slideRegisterContainer,
      (user) => {
        this.currentUser = user;
        this.goToStep(3);
      },
      (tab) => this.switchStep2Tab(tab)
    );

    this.forgotPasswordComponent = new ForgotPasswordComponent(
      slideForgotContainer,
      (tab) => this.switchStep2Tab(tab)
    );

    // 3. Khởi tạo Component Bước 3: Chọn và tạo nhân vật
    this.characterSelectComponent = new CharacterSelectComponent(
      mainBody,
      () => {
        this.goToStep(4);
      },
      () => {
        this.currentUser = null;
        localStorage.removeItem('tien_canh_user');
        localStorage.removeItem('current_active_char');
        localStorage.setItem('game_current_screen', 'login');
        this.goToStep(2);
      }
    );

    // 4. Khởi tạo Component Bước 4: Vào thế giới
    this.worldEnteringComponent = new WorldEnteringComponent(mainBody);

    this.bindDOMEvents();
  }

  private bindDOMEvents(): void {
    // Tab switching in Step 2
    document.getElementById('tab-btn-login')?.addEventListener('click', () => this.switchStep2Tab('login'));
    document.getElementById('tab-btn-register')?.addEventListener('click', () => this.switchStep2Tab('register'));
    document.getElementById('btn-step2-back')?.addEventListener('click', () => this.goToStep(1));
    document.getElementById('btn-startup-audio')?.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      soundManager.toggleBgmMute();
      this.syncStartupAudioIcon();
    });
  }

  private switchStep2Tab(tab: 'login' | 'register' | 'forgot'): void {
    const bLogin = document.getElementById('tab-btn-login');
    const bReg = document.getElementById('tab-btn-register');
    const track = document.getElementById('step2-slider-track');

    const activeBtnCls = ['bg-gradient-to-r', 'from-amber-500', 'to-yellow-400', 'text-slate-950', 'font-bold', 'shadow-[0_0_15px_rgba(251,191,36,0.5)]'];
    const inactiveBtnCls = ['text-white/60'];

    if (tab === 'login') {
      if (track) track.style.transform = 'translateX(0%)';
      bLogin?.classList.add(...activeBtnCls);
      bLogin?.classList.remove(...inactiveBtnCls);
      bReg?.classList.remove(...activeBtnCls);
      bReg?.classList.add(...inactiveBtnCls);
    } else if (tab === 'register') {
      if (track) track.style.transform = 'translateX(-33.333333%)';
      bReg?.classList.add(...activeBtnCls);
      bReg?.classList.remove(...inactiveBtnCls);
      bLogin?.classList.remove(...activeBtnCls);
      bLogin?.classList.add(...inactiveBtnCls);
    } else {
      // Forgot Password slide
      if (track) track.style.transform = 'translateX(-66.666666%)';
      bLogin?.classList.remove(...activeBtnCls);
      bLogin?.classList.add(...inactiveBtnCls);
      bReg?.classList.remove(...activeBtnCls);
      bReg?.classList.add(...inactiveBtnCls);
    }

    const msgBox = document.getElementById('step2-msg');
    if (msgBox) msgBox.classList.add('hidden');
  }

  public goToStep(step: number): void {
    const step2Wrapper = document.getElementById('step-view-2-wrapper');

    // 1. Hide all steps
    this.resourceLoader.hide();
    if (step2Wrapper) step2Wrapper.classList.add('hidden');
    this.characterSelectComponent.hide();
    this.worldEnteringComponent.hide();

    // 2. Show active step (ẢNH NỀN DUY NHẤT TOÀN MÀN HÌNH KHÔNG HEADER / FOOTER)
    if (step === 1) {
      this.setStartupBanner(this.bannerUrl);
      this.resourceLoader.show();
    } else if (step === 2) {
      this.setStartupLoginVideo();
      localStorage.setItem('game_current_screen', 'login');
      if (step2Wrapper) step2Wrapper.classList.remove('hidden');
      this.switchStep2Tab('login');
    } else if (step === 3) {
      this.setStartupBanner(this.characterBannerUrl);
      localStorage.setItem('game_current_screen', 'character_select');
      this.characterSelectComponent.show();
      if (this.currentUser) {
        this.characterSelectComponent.loadCharacters(this.currentUser);
      }
    } else if (step === 4) {
      this.setStartupBanner(this.worldBannerUrl);
      this.worldEnteringComponent.show();
      const engine = this.engine || (window as any).gameEngine;
      if (engine && typeof engine.loadWorldAsync === 'function') {
        this.worldEnteringComponent.loadWithEngine(engine, () => {
          this.finalizeWorldEntering();
        });
      } else {
        this.worldEnteringComponent.startEntering(() => {
          this.finalizeWorldEntering();
        });
      }
    }
  }

  /**
   * Xác định chuẩn xác màn hình cần hiển thị khi mở hoặc F5/Reload trang
   * Đảm bảo: "Trang nào hiện trang đó", không nhấp nháy, không nhảy màn hình lung tung
   */
  private determineInitialStep(): void {
    const savedScreen = localStorage.getItem('game_current_screen');
    const savedUser = firebaseAuth.currentUser;
    const savedChar = localStorage.getItem('current_active_char');

    // 1. Trường hợp 1: Trước khi reload người chơi đang ở trong thế giới game (in_game)
    if (savedScreen === 'in_game' && savedUser && savedChar) {
      try {
        const charObj = JSON.parse(savedChar);
        if (charObj) {
          this.currentUser = savedUser;
          this.characterSelectComponent.selectedCharacter = charObj;
          // Vào thẳng Bước 4 (tiến nhập thế giới) mà không nháy màn hình login hay chọn nhân vật
          this.goToStep(4);
          return;
        }
      } catch {}
    }

    // Dữ liệu nhân vật bị thiếu/hỏng: không giữ trạng thái in_game, quay về đăng nhập
    if (savedScreen === 'in_game' && (!savedUser || !savedChar)) {
      localStorage.setItem('game_current_screen', 'login');
    }

    // 2. Trường hợp 2: Đang ở màn hình chọn nhân vật (character_select) hoặc đã đăng nhập tài khoản
    if ((savedScreen === 'character_select' || savedUser) && savedUser) {
      this.currentUser = savedUser;
      this.goToStep(3);
      return;
    }

    // 3. Trường hợp 3: Chưa đăng nhập hoặc đang ở màn hình đăng nhập -> Hiện thẳng Bước 2
    this.goToStep(2);
  }

  private finalizeWorldEntering(): void {
    const character = this.characterSelectComponent.selectedCharacter;
    if (!character) return;

    // Lưu trạng thái đang chơi game vào localStorage để khi F5 giữ nguyên trong game
    localStorage.setItem('game_current_screen', 'in_game');
    localStorage.setItem('current_active_char', JSON.stringify(character));

    // Hiệu ứng mờ dần (fade out) container startup flow
    if (this.container) {
      this.container.classList.add('opacity-0', 'pointer-events-none');
      setTimeout(() => {
        this.container?.classList.add('hidden');
      }, 700);
    }

    // Hiển thị HUD in-game sau khi world đã tải xong (xóa cả native hidden)
    const hudRoot = document.getElementById('in-game-hud-root');
    if (hudRoot) {
      hudRoot.removeAttribute('hidden');
      hudRoot.removeAttribute('style');
      hudRoot.classList.remove('hidden');
    }

    // Gọi callback và phát eventBus để vào thế giới 3D
    if (this.onCompleteCallback) {
      this.onCompleteCallback(character, this.selectedServer);
    }

    eventBus.emit('game:character_selected', character);
    eventBus.emit('game:server_selected', this.selectedServer);
    eventBus.emit('game:entered_world', { character, server: this.selectedServer });
    eventBus.emit('ui:banner', `✦ Chào mừng Đạo Hữu [${character.name}] tiến nhập Thiên Hà Tiên Cảnh!`);
  }

  public open(step: number = 1): void {
    // Đảm bảo ẩn toàn bộ HUD in-game khi mở lại màn hình đăng nhập / chọn nhân vật
    const hudRoot = document.getElementById('in-game-hud-root');
    if (hudRoot) {
      hudRoot.classList.add('hidden');
      hudRoot.setAttribute('hidden', '');
      hudRoot.setAttribute('style', 'display: none;');
    }
    // Khi rời thế giới trở về màn hình đăng nhập/chọn nhân vật, quay lại phát OST Tiên Nghịch
    soundManager.playBGM('outside');
    if (this.container) {
      this.container.classList.remove('hidden', 'opacity-0', 'pointer-events-none');
      this.goToStep(step);
    }
  }

  private setStartupBanner(url: string): void {
    const banner = document.getElementById('startup-banner-bg') as HTMLElement | null;
    const video = document.getElementById('startup-login-video') as HTMLVideoElement | null;
    const logo = document.getElementById('startup-game-logo') as HTMLElement | null;
    if (logo) logo.classList.add('hidden');
    if (video) {
      video.pause();
      video.classList.add('hidden');
    }
    if (banner) {
      banner.classList.remove('hidden');
      banner.style.backgroundImage = `url('${url}')`;
    }
  }

  private setStartupLoginVideo(): void {
    const banner = document.getElementById('startup-banner-bg') as HTMLElement | null;
    const video = document.getElementById('startup-login-video') as HTMLVideoElement | null;
    const logo = document.getElementById('startup-game-logo') as HTMLElement | null;

    if (logo) {
      logo.classList.add('hidden', 'scale-95', 'opacity-0');
      logo.classList.remove('scale-100', 'opacity-100');
    }

    if (banner) banner.classList.add('hidden');
    if (!video) return;

    video.classList.remove('hidden');
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
    video.currentTime = 0;
    video.loop = false;

    let logoShown = false;

    video.ontimeupdate = () => {
      if (logoShown) return;
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const remaining = duration > 0 ? duration - video.currentTime : Infinity;
      if (remaining <= 0.8 && video.currentTime > 0.1) {
        logoShown = true;
        this.showStartupGameLogo();
      }
    };

    video.onended = () => {
      if (!logoShown) this.showStartupGameLogo();
    };

    video.load();

    void video.play().catch(() => {
      // Autoplay bị chặn: dùng ảnh fallback và hiện logo hiệu ứng ngay.
      if (banner) {
        banner.classList.remove('hidden');
        banner.style.backgroundImage = `url('${this.loginBannerUrl}')`;
      }
      video.classList.add('hidden');
      this.showStartupGameLogo();
    });
  }

  private showStartupGameLogo(): void {
    const logo = document.getElementById('startup-game-logo') as HTMLElement | null;
    if (!logo) return;
    logo.classList.remove('hidden');
    void logo.offsetWidth;
    logo.classList.remove('scale-95', 'opacity-0');
    logo.classList.add('scale-100', 'opacity-100');
  }

  private syncStartupAudioIcon(): void {
    const icon = document.getElementById('startup-audio-icon');
    if (icon) {
      icon.textContent = (soundManager.settings.isMuted || soundManager.settings.isBgmMuted) ? '🔇' : '🔊';
    }
    const button = document.getElementById('btn-startup-audio');
    if (button) {
      button.title = (soundManager.settings.isMuted || soundManager.settings.isBgmMuted) ? 'Bật nhạc nền' : 'Tắt nhạc nền';
    }
  }
}
