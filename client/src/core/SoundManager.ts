import { eventBus } from './EventBus.js';

export type BGMTrack = 'outside' | 'ingame';
export type SFXType = 'water' | 'scroll' | 'sword';

export interface SoundSettings {
  masterVolume: number; // 0.0 - 1.0
  bgmVolume: number;    // 0.0 - 1.0
  sfxVolume: number;    // 0.0 - 1.0
  isMuted: boolean;
  isBgmMuted: boolean;
  isSfxMuted: boolean;
}

const STORAGE_KEY = 'thienha_sound_settings';

export class SoundManager {
  private static instance: SoundManager;

  // Đường dẫn các file âm thanh
  public readonly BGM_OUTSIDE = encodeURI('/models/sound/OST Tiên Nghịch.mp3');
  public readonly BGM_INGAME = '/models/sound/nhac_nen_game.mp3';
  public readonly SFX_WATER = '/models/sound/click/water-drop-click.mp3';
  public readonly SFX_SCROLL = '/models/sound/click/book-pages-paper-scroll.mp3';
  public readonly SFX_SWORD = '/models/sound/click/sword-unsheathe-login.mp3';

  // 2 phần tử Audio luân phiên nhau để thực hiện hiệu ứng chuyển nhạc mượt mà (Crossfade)
  private bgmAudioA: HTMLAudioElement;
  private bgmAudioB: HTMLAudioElement;
  private activeBgmEl: HTMLAudioElement;
  public currentTrack: BGMTrack | null = null;
  private fadeTimer: any = null;

  // Pool âm thanh cho hiệu ứng click SFX để hỗ trợ click liên tục không bị ngắt quãng
  private sfxPools: Map<SFXType, HTMLAudioElement[]> = new Map();
  private readonly POOL_SIZE = 5;

  public settings: SoundSettings = {
    masterVolume: 0.8,
    bgmVolume: 0.65,
    sfxVolume: 0.85,
    isMuted: false,
    isBgmMuted: false,
    isSfxMuted: false
  };

  private pendingBGM: BGMTrack | null = null;
  private userInteracted = false;

  private constructor() {
    this.loadSettings();

    this.bgmAudioA = new Audio();
    this.bgmAudioA.loop = true;
    this.bgmAudioA.preload = 'metadata';

    this.bgmAudioB = new Audio();
    this.bgmAudioB.loop = true;
    this.bgmAudioB.preload = 'metadata';

    this.activeBgmEl = this.bgmAudioA;

    this.initSfxPools();
    this.initInteractionHandler();
    this.initGlobalClickSounds();
    this.bindEvents();
  }

  public static getInstance(): SoundManager {
    if (!SoundManager.instance) {
      SoundManager.instance = new SoundManager();
    }
    return SoundManager.instance;
  }

  private loadSettings(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.settings = { ...this.settings, ...parsed };
      }
    } catch (e) {
      console.warn('[SoundManager] Lỗi đọc cài đặt âm thanh từ localStorage:', e);
    }
  }

  public saveSettings(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch (e) {
      console.warn('[SoundManager] Lỗi lưu cài đặt âm thanh:', e);
    }
    eventBus.emit('sound:settings_changed', this.settings);
  }

  private initSfxPools(): void {
    const sfxFiles: Record<SFXType, string> = {
      water: this.SFX_WATER,
      scroll: this.SFX_SCROLL,
      sword: this.SFX_SWORD
    };

    (Object.keys(sfxFiles) as SFXType[]).forEach((type) => {
      const pool: HTMLAudioElement[] = [];
      const src = sfxFiles[type];
      for (let i = 0; i < this.POOL_SIZE; i++) {
        const a = new Audio(src);
        a.preload = 'none';
        pool.push(a);
      }
      this.sfxPools.set(type, pool);
    });
  }

  private initInteractionHandler(): void {
    const unlockAudio = () => {
      if (this.userInteracted) return;
      this.userInteracted = true;

      // Xóa các listener tương tác đầu tiên
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);

      // Nếu có nhạc nền đang chờ phát do Autoplay Policy của trình duyệt
      if (this.pendingBGM) {
        const track = this.pendingBGM;
        this.pendingBGM = null;
        this.playBGM(track, 800);
      }
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('click', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
  }

  private bindEvents(): void {
    // Khi nhân vật vào thế giới game -> Chuyển sang nhạc nền thế giới (nhac_nen_game.mp3)
    eventBus.on('game:entered_world', () => {
      this.playBGM('ingame', 1400);
    });

    // Khi người chơi mở lại màn hình đăng nhập/chọn nhân vật -> Chuyển về OST Tiên Nghịch
    eventBus.on('game:left_world', () => {
      this.playBGM('outside', 1200);
    });

    eventBus.on('ui:open_startup_flow', () => {
      this.playBGM('outside', 1200);
    });

    // Các sự kiện phát hiệu ứng âm thanh cụ thể
    eventBus.on('sound:play_sfx', (type: SFXType) => {
      this.playSFX(type);
    });

    eventBus.on('player:breakthrough', () => {
      this.playSFX('sword', 1.1);
    });

    eventBus.on('player:cast_attack', () => {
      this.playSFX('sword', 0.9);
    });

    eventBus.on('player:cast_skill', () => {
      this.playSFX('sword', 1.0);
    });
  }

  /**
   * Tự động phát âm thanh click phù hợp khi người chơi click vào các phần tử giao diện
   */
  private initGlobalClickSounds(): void {
    document.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Không phát âm thanh click nếu click vào slider range (thanh kéo âm lượng/mây) hoặc input gõ chữ
      if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'range') return;
      if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'text') return;
      if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'password') return;
      if (target.tagName === 'TEXTAREA') return;

      // Tìm phần tử tương tác gần nhất
      const interactiveEl = target.closest<HTMLElement>(
        'button, .xx-btn, .xx-action-btn, .xx-sub-skill-btn, .xx-main-attack-btn, .xx-phap-bao-btn, .tab-btn, a, [data-sound]'
      );

      if (!interactiveEl) return;

      // Kiểm tra thuộc tính data-sound tùy biến nếu có
      const customSound = interactiveEl.dataset.sound;
      if (customSound === 'none') return;
      if (customSound === 'sword') {
        this.playSFX('sword');
        return;
      }
      if (customSound === 'scroll') {
        this.playSFX('scroll');
        return;
      }
      if (customSound === 'water') {
        this.playSFX('water');
        return;
      }

      const id = (interactiveEl.id || '').toLowerCase();
      const cls = (interactiveEl.className || '').toLowerCase();

      // 1. Âm thanh Tuốt Kiếm (Sword): Đăng nhập, Vào game, Đột phá, Xuất chiêu, Tạo nhân vật
      if (
        id.includes('login') ||
        id.includes('register') ||
        id.includes('enter') ||
        id.includes('breakthrough') ||
        id.includes('attack') ||
        id.includes('skill') ||
        id.includes('phap-bao') ||
        cls.includes('xx-main-attack-btn') ||
        cls.includes('xx-phap-bao-btn') ||
        cls.includes('btn-enter')
      ) {
        this.playSFX('sword');
        return;
      }

      // 2. Âm thanh Mở Cuộn Sách / Trang Giấy (Paper Scroll): Túi đồ, GDD Tu tiên, Bản đồ, Phúc lợi, Sự kiện, Cài đặt, Đối thoại
      if (
        id.includes('bag') ||
        id.includes('gdd') ||
        id.includes('zone') ||
        id.includes('welfare') ||
        id.includes('events') ||
        id.includes('perf') ||
        id.includes('audio') ||
        id.includes('account') ||
        id.includes('dialog') ||
        id.includes('quest')
      ) {
        this.playSFX('scroll');
        return;
      }

      // 3. Âm thanh Giọt Nước (Water Drop): Tất cả các nút bấm, tab, đóng modal thông thường
      this.playSFX('water');
    }, true);
  }

  public getEffectiveBgmVolume(): number {
    if (this.settings.isMuted || this.settings.isBgmMuted) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.bgmVolume));
  }

  public getEffectiveSfxVolume(): number {
    if (this.settings.isMuted || this.settings.isSfxMuted) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.sfxVolume));
  }

  /**
   * Phát nhạc nền với cơ chế Crossfade chuyển bài mượt mà
   */
  public playBGM(track: BGMTrack, fadeDuration = 1200): void {
    if (this.currentTrack === track && !this.activeBgmEl.paused) {
      return;
    }

    this.currentTrack = track;
    const targetUrl = track === 'outside' ? this.BGM_OUTSIDE : this.BGM_INGAME;
    const targetVolume = this.getEffectiveBgmVolume();

    // Đối tượng audio mới sẽ bắt đầu phát
    const nextBgmEl = this.activeBgmEl === this.bgmAudioA ? this.bgmAudioB : this.bgmAudioA;
    const prevBgmEl = this.activeBgmEl;

    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    nextBgmEl.src = targetUrl;
    nextBgmEl.currentTime = 0;
    nextBgmEl.volume = 0;

    const playPromise = nextBgmEl.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        // Trình duyệt chặn Autoplay do chưa có tương tác
        if (err.name === 'NotAllowedError') {
          this.pendingBGM = track;
        }
      });
    }

    this.activeBgmEl = nextBgmEl;

    // Crossfade: Giảm âm lượng bài trước và tăng âm lượng bài mới
    const startTime = performance.now();
    const prevInitialVol = prevBgmEl.volume;

    this.fadeTimer = setInterval(() => {
      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, elapsed / fadeDuration);

      // Easing mượt mà
      const ease = progress * progress * (3 - 2 * progress);

      nextBgmEl.volume = targetVolume * ease;
      if (!prevBgmEl.paused) {
        prevBgmEl.volume = Math.max(0, prevInitialVol * (1 - ease));
      }

      if (progress >= 1) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        prevBgmEl.pause();
        prevBgmEl.currentTime = 0;
        nextBgmEl.volume = targetVolume;
      }
    }, 50);

    eventBus.emit('sound:track_changed', { track, name: this.getCurrentTrackName() });
  }

  public getCurrentTrackName(): string {
    return this.currentTrack === 'outside'
      ? 'OST Tiên Nghịch (Mạc Vấn Quy Kỳ)'
      : 'Thiên Hà Tiên Cảnh (Tiên Nhạc Du Dương)';
  }

  /**
   * Phát hiệu ứng âm thanh SFX
   */
  public playSFX(type: SFXType, customVolMultiplier = 1.0): void {
    const vol = this.getEffectiveSfxVolume() * customVolMultiplier;
    if (vol <= 0.001) return;

    const pool = this.sfxPools.get(type);
    if (!pool || pool.length === 0) return;

    // Tìm một Audio đang rảnh hoặc có tiến độ phát xa nhất
    let chosen = pool[0];
    for (let i = 0; i < pool.length; i++) {
      const a = pool[i];
      if (a.paused || a.ended) {
        chosen = a;
        break;
      }
      if (a.currentTime > chosen.currentTime) {
        chosen = a;
      }
    }

    try {
      chosen.currentTime = 0;
      chosen.volume = Math.max(0, Math.min(1, vol));
      chosen.play().catch(() => {});
    } catch {}
  }

  public setMasterVolume(val: number): void {
    this.settings.masterVolume = Math.max(0, Math.min(1, val));
    this.applyVolumes();
    this.saveSettings();
  }

  public setBgmVolume(val: number): void {
    this.settings.bgmVolume = Math.max(0, Math.min(1, val));
    this.applyVolumes();
    this.saveSettings();
  }

  public setSfxVolume(val: number): void {
    this.settings.sfxVolume = Math.max(0, Math.min(1, val));
    this.applyVolumes();
    this.saveSettings();
  }

  public toggleMute(): boolean {
    this.settings.isMuted = !this.settings.isMuted;
    this.applyVolumes();
    this.saveSettings();
    return this.settings.isMuted;
  }

  public toggleBgmMute(): boolean {
    this.settings.isBgmMuted = !this.settings.isBgmMuted;
    this.applyVolumes();
    this.saveSettings();
    return this.settings.isBgmMuted;
  }

  public toggleSfxMute(): boolean {
    this.settings.isSfxMuted = !this.settings.isSfxMuted;
    this.applyVolumes();
    this.saveSettings();
    return this.settings.isSfxMuted;
  }

  public resetToDefaults(): void {
    this.settings = {
      masterVolume: 0.8,
      bgmVolume: 0.65,
      sfxVolume: 0.85,
      isMuted: false,
      isBgmMuted: false,
      isSfxMuted: false
    };
    this.applyVolumes();
    this.saveSettings();
  }

  private applyVolumes(): void {
    if (!this.fadeTimer) {
      this.activeBgmEl.volume = this.getEffectiveBgmVolume();
    }
  }

  /**
   * Tạm tắt nhạc nền mượt mà (ví dụ khi phát video dịch chuyển có âm thanh riêng).
   */
  public pauseBGM(fadeDuration = 400): void {
    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    const el = this.activeBgmEl;
    if (el.paused) return;

    const initialVol = el.volume;
    if (fadeDuration <= 0 || initialVol <= 0.001) {
      el.volume = 0;
      el.pause();
      return;
    }

    const startTime = performance.now();
    this.fadeTimer = setInterval(() => {
      const progress = Math.min(1, (performance.now() - startTime) / fadeDuration);
      const ease = progress * progress * (3 - 2 * progress);
      el.volume = Math.max(0, initialVol * (1 - ease));
      if (progress >= 1) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        el.volume = 0;
        el.pause();
      }
    }, 30);
  }

  /**
   * Phát lại nhạc nền mượt mà sau khi video kết thúc.
   */
  public resumeBGM(fadeDuration = 800): void {
    if (!this.currentTrack) return;
    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    const el = this.activeBgmEl;
    const targetVolume = this.getEffectiveBgmVolume();
    el.volume = 0;

    if (el.paused) {
      el.play().catch(() => {});
    }

    if (fadeDuration <= 0 || targetVolume <= 0.001) {
      el.volume = targetVolume;
      return;
    }

    const startTime = performance.now();
    this.fadeTimer = setInterval(() => {
      const progress = Math.min(1, (performance.now() - startTime) / fadeDuration);
      const ease = progress * progress * (3 - 2 * progress);
      el.volume = targetVolume * ease;
      if (progress >= 1) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        el.volume = targetVolume;
      }
    }, 30);
  }
}

export const soundManager = SoundManager.getInstance();
