import { Howl, Howler } from 'howler';
import { eventBus } from './EventBus.js';

export type BGMTrack = 'outside' | 'ingame';
export type SFXType =
  | 'water'
  | 'scroll'
  | 'sword'
  | 'attack_slash'
  | 'hit_impact'
  | 'monster_defeat'
  | 'skill_qi_blast'
  | 'skill_thunder'
  | 'divine_sense'
  | 'jump_light'
  | 'flight_whoosh'
  | 'sword_summon_flight'
  | 'sit_meditate'
  | 'breakthrough'
  | 'quest_complete'
  | 'item_use'
  | 'teleport_portal'
  | 'chest_open'
  | 'shop_coin'
  | 'footstep_grass'
  | 'footstep_stone'
  | 'fox_howl'
  | 'tea_sip'
  | 'tea_sip_1'
  | 'tea_sip_2'
  | 'tea_sip_3'
  | 'clap';

export interface SoundSettings {
  masterVolume: number; // 0.0 - 1.0
  bgmVolume: number;    // 0.0 - 1.0
  sfxVolume: number;    // 0.0 - 1.0
  isMuted: boolean;
  isBgmMuted: boolean;
  isSfxMuted: boolean;
}

const STORAGE_KEY = 'thienha_sound_settings';

const SFX_PATHS: Partial<Record<SFXType, string>> = {
  water: '/models/sound/click/water-drop-click.mp3',
  scroll: '/models/sound/click/book-pages-paper-scroll.mp3',
  sword: '/models/sound/click/sword-unsheathe-login.mp3',
  attack_slash: '/models/sound/sfx/attack-slash.wav',
  hit_impact: '/models/sound/sfx/hit-impact.wav',
  monster_defeat: '/models/sound/sfx/monster-defeat.wav',
  skill_qi_blast: '/models/sound/sfx/skill-qi-blast.wav',
  skill_thunder: '/models/sound/sfx/skill-thunder.wav',
  divine_sense: '/models/sound/sfx/divine-sense.wav',
  jump_light: '/models/sound/sfx/jump-light.wav',
  flight_whoosh: '/models/sound/sfx/flight-whoosh.wav',
  sword_summon_flight: '/models/sound/sfx/sword_summon_flight.mp3?v=3',
  sit_meditate: '/models/sound/sfx/sit-meditate.wav',
  breakthrough: '/models/sound/sfx/breakthrough.wav',
  quest_complete: '/models/sound/sfx/quest-complete.wav',
  item_use: '/models/sound/sfx/item-use.wav',
  teleport_portal: '/models/sound/sfx/teleport-portal.wav',
  tea_sip_1: '/models/sound/sfx/tea-sip-1.mp3',
  tea_sip_2: '/models/sound/sfx/tea-sip-2.mp3',
  tea_sip_3: '/models/sound/sfx/tea-sip-3.mp3',
  clap: '/models/sound/sfx/clap.mp3',
};

export class SoundManager {
  private static instance: SoundManager;

  public readonly BGM_OUTSIDE = encodeURI('/models/sound/OST Tiên Nghịch.mp3');
  public readonly BGM_INGAME = '/models/sound/nhac_nen_game.mp3';

  private bgmHowls: Partial<Record<BGMTrack, Howl>> = {};
  private bgmSoundIds: Partial<Record<BGMTrack, number>> = {};
  private bgmPlayQueued: Partial<Record<BGMTrack, boolean>> = {};
  private sfxHowls: Partial<Record<SFXType, Howl>> = {};
  private cachedProceduralBuffers: Partial<Record<'footstep_grass' | 'footstep_stone', AudioBuffer>> = {};
  public currentTrack: BGMTrack | null = null;
  private isBgmPaused = false;

  public settings: SoundSettings = {
    masterVolume: 0.9,
    bgmVolume: 0.42,
    sfxVolume: 1.0,
    isMuted: false,
    isBgmMuted: false,
    isSfxMuted: false,
  };

  private pendingBGM: BGMTrack | null = null;
  private userInteracted = false;
  private lastTeaSipIdx = -1;
  private listenerPosProvider: (() => { x: number; y: number; z: number } | null) | null = null;

  private constructor() {
    this.loadSettings();
    Howler.autoUnlock = true;
    Howler.html5PoolSize = 20;
    this.initSfxHowls();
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
        this.settings = { ...this.settings, ...JSON.parse(raw) };
      }
    } catch (e) {
      console.warn('[SoundManager] Lỗi đọc cài đặt âm thanh:', e);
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

  private initSfxHowls(): void {
    (Object.entries(SFX_PATHS) as [SFXType, string][]).forEach(([key, src]) => {
      const isCoreClick = key === 'water' || key === 'scroll' || key === 'sword' || key === 'sword_summon_flight';
      this.sfxHowls[key] = new Howl({
        src: [src],
        preload: isCoreClick,
        volume: this.getEffectiveSfxVolume(),
      });
    });

    // Load combat/movement SFX in idle time after initial paint so LCP stays fast & first-hit never drops
    window.setTimeout(() => {
      (Object.keys(SFX_PATHS) as SFXType[]).forEach((key) => {
        const h = this.sfxHowls[key];
        if (h && h.state() === 'unloaded') {
          h.load();
        }
      });
    }, 1200);
  }

  private pendingFadeDuration: number | null = null;
  private interactionCleanup: (() => void) | null = null;

  private getOrCreateBgmHowl(track: BGMTrack): Howl {
    let howl = this.bgmHowls[track];
    if (!howl) {
      const src = track === 'outside' ? this.BGM_OUTSIDE : this.BGM_INGAME;
      howl = new Howl({
        src: [src],
        html5: true, // Stream long BGM tracks cleanly without blocking memory
        loop: true,
        volume: 0,
        onplay: () => {
          this.bgmPlayQueued[track] = false;
          if (this.currentTrack !== track || this.isBgmPaused) return;
          this.userInteracted = true;
          if (this.pendingBGM === track) {
            this.pendingBGM = null;
          }
          this.interactionCleanup?.();
          const targetVol = this.getEffectiveBgmVolume();
          const fadeMs = this.pendingFadeDuration ?? 400;
          this.pendingFadeDuration = null;
          const sid = this.bgmSoundIds[track];
          if (fadeMs <= 0) {
            howl?.volume(targetVol, sid);
          } else {
            howl?.volume(0, sid);
            howl?.fade(0, targetVol, fadeMs, sid);
          }
        },
        onplayerror: () => {
          this.bgmPlayQueued[track] = false;
          // Trình duyệt chặn autoplay trước khi có tương tác: giữ pendingBGM để phát lại khi người dùng click/nhấn phím
          if (this.currentTrack === track && !this.isBgmPaused) {
            this.pendingBGM = track;
            this.userInteracted = false;
          }
        },
      });
      this.bgmHowls[track] = howl;
    }
    return howl;
  }

  private initInteractionHandler(): void {
    const unlockEvents: (keyof WindowEventMap)[] = ['click', 'keydown', 'touchend'];

    const cleanup = () => {
      unlockEvents.forEach((evt) => {
        window.removeEventListener(evt, unlockAudio, true);
      });
      this.interactionCleanup = null;
    };
    this.interactionCleanup = cleanup;

    const unlockAudio = () => {
      if (this.userInteracted) {
        cleanup();
        return;
      }

      if (Howler.ctx && Howler.ctx.state === 'suspended') {
        Howler.ctx.resume().catch(() => {});
      }

      const trackToPlay =
        this.pendingBGM ??
        (this.currentTrack && !this.isBgmPaused && !this.bgmHowls[this.currentTrack]?.playing()
          ? this.currentTrack
          : null);

      if (trackToPlay) {
        const howl = this.bgmHowls[trackToPlay];
        // Nếu nhạc đang loading và đã gọi play() rồi thì không gọi play() chồng thêm nữa
        if (!(howl && howl.state() === 'loading' && this.bgmPlayQueued[trackToPlay])) {
          this.playBGM(trackToPlay, 500);
        }
        return;
      }

      this.userInteracted = true;
      this.pendingBGM = null;
      cleanup();
    };

    unlockEvents.forEach((evt) => {
      window.addEventListener(evt, unlockAudio, { capture: true, passive: true });
    });
  }

  private bindEvents(): void {
    eventBus.on('game:entered_world', () => this.playBGM('ingame', 1400));
    eventBus.on('game:left_world', () => this.playBGM('outside', 1200));
    eventBus.on('ui:open_startup_flow', () => this.playBGM('outside', 1200));

    eventBus.on('sound:play_sfx', (type: SFXType) => this.playSFX(type));
    eventBus.on(
      'sound:play_spatial_sfx',
      (payload: { type: SFXType; pos: { x: number; y: number; z: number }; maxDistance?: number; volume?: number }) => {
        if (!payload?.type || !payload?.pos) return;
        this.playSFXAtPosition(payload.type, payload.pos, payload.maxDistance ?? 24, payload.volume ?? 1.0);
      }
    );
    eventBus.on('player:breakthrough', () => this.playSFX('breakthrough', 1.0));
    eventBus.on('quest:completed', () => this.playSFX('quest_complete', 0.95));
    eventBus.on('ui:open_chest_modal', () => this.playSFX('chest_open', 0.9));
    eventBus.on('chest:claim_loot', () => this.playSFX('item_use', 0.95));
    eventBus.on('shop:bought_sword', () => this.playSFX('shop_coin', 1.0));
    eventBus.on('shop:sold_loot', () => this.playSFX('shop_coin', 0.95));
    eventBus.on('map:request_switch', () => this.playSFX('teleport_portal', 0.95));
  }

  private initGlobalClickSounds(): void {
    document.addEventListener(
      'click',
      (e) => {
        const target = e.target as HTMLElement | null;
        if (!target) return;
        if (target.tagName === 'INPUT' && ['range', 'text', 'password'].includes((target as HTMLInputElement).type)) {
          return;
        }
        if (target.tagName === 'TEXTAREA') return;

        const interactiveEl = target.closest<HTMLElement>(
          'button, .xx-btn, .xx-action-btn, .xx-sub-skill-btn, .xx-main-attack-btn, .xx-phap-bao-btn, .tab-btn, a, [data-sound]'
        );
        if (!interactiveEl) return;

        const customSound = interactiveEl.dataset.sound;
        if (customSound === 'none') return;
        if (customSound === 'sword' || customSound === 'scroll' || customSound === 'water') {
          this.playSFX(customSound);
          return;
        }

        const id = (interactiveEl.id || '').toLowerCase();
        const cls = (interactiveEl.className || '').toLowerCase();

        // Các nút đánh thường / kỹ năng / đột phá dùng âm thanh chiêu thức riêng, không phát chồng tiếng click cũ
        if (
          id.includes('attack') ||
          id.includes('skill') ||
          id.includes('phap-bao') ||
          id.includes('breakthrough') ||
          cls.includes('xx-main-attack-btn') ||
          cls.includes('xx-sub-skill-btn') ||
          cls.includes('xx-phap-bao-btn')
        ) {
          return;
        }

        if (
          id.includes('login') ||
          id.includes('register') ||
          id.includes('enter') ||
          cls.includes('btn-enter')
        ) {
          this.playSFX('sword');
          return;
        }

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

        this.playSFX('water');
      },
      true
    );
  }

  public setListenerPositionProvider(fn: () => { x: number; y: number; z: number } | null): void {
    this.listenerPosProvider = fn;
  }

  /**
   * Phát hiệu ứng âm thanh theo khoảng cách 3D so với người chơi hiện tại.
   * Càng xa âm thanh càng nhỏ dần mượt mà; ngoài maxDistance thì không phát.
   */
  public playSFXAtPosition(
    type: SFXType,
    sourcePos: { x: number; y: number; z: number },
    maxDistance = 24,
    customVolMultiplier = 1.0
  ): void {
    const listener = this.listenerPosProvider ? this.listenerPosProvider() : null;
    if (!listener) {
      this.playSFX(type, customVolMultiplier);
      return;
    }
    const dx = sourcePos.x - listener.x;
    const dy = (sourcePos.y ?? 0) - (listener.y ?? 0);
    const dz = sourcePos.z - listener.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist >= maxDistance) return;
    const falloff = Math.pow(Math.max(0, 1 - dist / maxDistance), 1.6);
    if (falloff <= 0.02) return;
    this.playSFX(type, customVolMultiplier * falloff);
  }

  public getEffectiveBgmVolume(): number {
    if (this.currentTrack === 'outside') return 1.0;
    if (this.settings.isMuted || this.settings.isBgmMuted) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.bgmVolume * 0.65));
  }

  public getEffectiveSfxVolume(): number {
    if (this.settings.isMuted || this.settings.isSfxMuted) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.sfxVolume * 1.35));
  }

  public playBGM(track: BGMTrack, fadeDuration = 1200): void {
    const existing = this.currentTrack ? this.bgmHowls[this.currentTrack] : null;
    if (this.currentTrack === track && existing?.playing() && !this.isBgmPaused) {
      return;
    }

    const prevTrack = this.currentTrack;
    this.currentTrack = track;
    this.isBgmPaused = false;

    if (!this.userInteracted) {
      this.pendingBGM = track;
    }

    if (prevTrack && prevTrack !== track) {
      const prevHowl = this.bgmHowls[prevTrack];
      if (prevHowl && prevHowl.playing()) {
        const curVol = prevHowl.volume();
        prevHowl.fade(curVol, 0, Math.max(200, fadeDuration * 0.7));
        window.setTimeout(() => {
          if (this.currentTrack !== prevTrack) prevHowl.stop();
        }, Math.max(220, fadeDuration * 0.75));
      }
    }

    const nextHowl = this.getOrCreateBgmHowl(track);
    const targetVol = this.getEffectiveBgmVolume();
    const existingSid = this.bgmSoundIds[track];
    if (!nextHowl.playing()) {
      this.pendingFadeDuration = fadeDuration;
      if (nextHowl.state() === 'loading' && this.bgmPlayQueued[track]) {
        // Đã xếp hàng phát khi tải xong, tránh gọi play() thêm làm cạn HTML5 Audio pool
        return;
      }
      this.bgmPlayQueued[track] = true;
      nextHowl.volume(fadeDuration <= 0 ? targetVol : 0, existingSid);
      // Tái sử dụng soundId cũ nếu có để tránh tạo thêm node trong HTML5 Audio pool
      const sid = existingSid !== undefined ? nextHowl.play(existingSid) : nextHowl.play();
      this.bgmSoundIds[track] = sid;
    } else if (fadeDuration <= 0) {
      nextHowl.volume(targetVol, existingSid);
    } else {
      nextHowl.fade(nextHowl.volume() as number, targetVol, fadeDuration, existingSid);
    }

    eventBus.emit('sound:track_changed', { track, name: this.getCurrentTrackName() });
  }

  public getCurrentTrackName(): string {
    return this.currentTrack === 'outside'
      ? 'OST Tiên Nghịch (Mạc Vấn Quy Kỳ)'
      : 'Thiên Hà Tiên Cảnh (Tiên Nhạc Du Dương)';
  }

  public playSFX(type: SFXType, customVolMultiplier = 1.0): void {
    const vol = Math.max(0, Math.min(1, this.getEffectiveSfxVolume() * customVolMultiplier));
    if (vol <= 0.001) return;

    if (type === 'tea_sip') {
      const variants: SFXType[] = ['tea_sip_1', 'tea_sip_2', 'tea_sip_3'];
      // Dừng tiếng uống trà cũ trước khi phát tiếng mới để không chồng/lệch nhịp
      for (const v of variants) {
        const h = this.sfxHowls[v];
        if (h && h.playing()) h.stop();
      }
      let idx = Math.floor(Math.random() * variants.length);
      if (this.lastTeaSipIdx === idx && variants.length > 1) {
        idx = (idx + 1) % variants.length;
      }
      this.lastTeaSipIdx = idx;
      const chosen = variants[idx];
      const howl = this.sfxHowls[chosen];
      if (howl) {
        const id = howl.play();
        howl.rate(1.0, id);
        howl.volume(vol, id);
        // tea-sip-2 dài ~5s: tự fade gọn ở 2.1s để đúng nhịp hành động uống trà
        if (chosen === 'tea_sip_2') {
          window.setTimeout(() => {
            if (howl.playing(id)) {
              howl.fade(vol, 0, 350, id);
              window.setTimeout(() => howl.stop(id), 380);
            }
          }, 1800);
        }
      }
      return;
    }

    const howl = this.sfxHowls[type];
    if (howl) {
      const id = howl.play();
      if (type === 'clap') {
        howl.rate(0.82, id);
      }
      howl.volume(vol, id);
      return;
    }

    // Procedural Web Audio synthesis for extra SFX (chest, shop, footsteps, fox howl)
    this.playProceduralSFX(type, vol);
  }

  private getOrCreateFootstepBuffer(ctx: AudioContext, type: 'footstep_grass' | 'footstep_stone'): AudioBuffer {
    const existing = this.cachedProceduralBuffers[type];
    if (existing) return existing;

    const dur = type === 'footstep_grass' ? 0.11 : 0.075;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const env =
        type === 'footstep_grass'
          ? Math.sin((i / data.length) * Math.PI) * Math.exp(-i / (data.length * 0.55))
          : Math.exp(-i / (data.length * 0.25));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    this.cachedProceduralBuffers[type] = buf;
    return buf;
  }

  private playProceduralSFX(type: SFXType, vol: number): void {
    const ctx = Howler.ctx;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    if (type === 'footstep_grass' || type === 'footstep_stone') {
      const buf = this.getOrCreateFootstepBuffer(ctx, type);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = type === 'footstep_grass' ? 1350 + Math.random() * 350 : 520 + Math.random() * 140;
      filter.Q.value = type === 'footstep_grass' ? 1.1 : 2.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol * (type === 'footstep_grass' ? 0.45 : 0.55), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + buf.duration);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);

      if (type === 'footstep_stone') {
        const thud = ctx.createOscillator();
        const thudGain = ctx.createGain();
        thud.type = 'triangle';
        thud.frequency.setValueAtTime(145 + Math.random() * 25, now);
        thud.frequency.exponentialRampToValueAtTime(65, now + 0.055);
        thudGain.gain.setValueAtTime(vol * 0.22, now);
        thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        thud.connect(thudGain).connect(ctx.destination);
        thud.start(now);
        thud.stop(now + 0.065);
      }
      return;
    }

    if (type === 'chest_open') {
      [330, 440, 554.37, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        gain.gain.setValueAtTime(vol * 0.42, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.26);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.28);
      });
      return;
    }

    if (type === 'shop_coin') {
      [1318.5, 1760].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.07);
        gain.gain.setValueAtTime(vol * 0.4, now + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.22);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.07);
        osc.stop(now + idx * 0.07 + 0.24);
      });
      return;
    }

    if (type === 'fox_howl') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(460, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.55);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.36, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    }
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
      isSfxMuted: false,
    };
    this.applyVolumes();
    this.saveSettings();
  }

  private applyVolumes(): void {
    if (this.currentTrack && !this.isBgmPaused) {
      const activeHowl = this.bgmHowls[this.currentTrack];
      activeHowl?.volume(this.getEffectiveBgmVolume());
    }
  }

  public pauseBGM(fadeDuration = 400): void {
    this.isBgmPaused = true;
    if (!this.currentTrack) return;
    const howl = this.bgmHowls[this.currentTrack];
    if (!howl || !howl.playing()) return;

    const curVol = howl.volume();
    if (fadeDuration <= 0 || curVol <= 0.001) {
      howl.pause();
      return;
    }
    howl.fade(curVol, 0, fadeDuration);
    window.setTimeout(() => {
      if (this.isBgmPaused) howl.pause();
    }, fadeDuration + 20);
  }

  public resumeBGM(fadeDuration = 800): void {
    this.isBgmPaused = false;
    if (!this.currentTrack) return;
    const howl = this.bgmHowls[this.currentTrack];
    if (!howl) return;

    const targetVol = this.getEffectiveBgmVolume();
    const sid = this.bgmSoundIds[this.currentTrack];
    if (!howl.playing()) {
      this.pendingFadeDuration = fadeDuration;
      howl.volume(0, sid);
      const nextSid = sid !== undefined ? howl.play(sid) : howl.play();
      this.bgmSoundIds[this.currentTrack] = nextSid;
    } else {
      howl.fade(howl.volume() as number, targetVol, fadeDuration, sid);
    }
  }
}

export const soundManager = SoundManager.getInstance();
