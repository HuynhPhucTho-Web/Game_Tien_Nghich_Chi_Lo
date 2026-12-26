import { Howl } from 'howler';
import { soundManager } from './SoundManager.js';

/**
 * Phát âm thanh thật cho chiêu "Xích Quang Tiễn" (Cung Linh Quang):
 * - bow_draw.mp3: âm thanh đầu khi nhấn giữ chiêu kéo cung
 * - bow_release.mp3: âm thanh thứ hai khi buông thả nút bắn
 */
class BowSoundFXManager {
  private drawAudio: HTMLAudioElement | null = null;
  private releaseAudio: HTMLAudioElement | null = null;
  private shieldOpenAudio: HTMLAudioElement | null = null;
  private hitReactAudios: HTMLAudioElement[] = [];
  private hitReactMaleAudios: HTMLAudioElement[] = [];
  private actionEffortMaleHowl: Howl | null = null;
  private actionEffortFemaleHowl: Howl | null = null;
  private punchHowl: Howl | null = null;
  private lastHitReactMs = 0;
  private lastActionEffortMs = 0;
  private ctx: AudioContext | null = null;
  private fullChimePlayed = false;

  private ensureAudio(): void {
    if (typeof window === 'undefined') return;
    if (!this.drawAudio) {
      this.drawAudio = new Audio('/models/sound/sfx/bow_draw.mp3');
      this.drawAudio.preload = 'auto';
      this.drawAudio.volume = 0.85;
    }
    if (!this.releaseAudio) {
      this.releaseAudio = new Audio('/models/sound/sfx/bow_release.mp3');
      this.releaseAudio.preload = 'auto';
      this.releaseAudio.volume = 0.95;
    }
    if (!this.shieldOpenAudio) {
      this.shieldOpenAudio = new Audio('/models/sound/sfx/shield_open.mp3');
      this.shieldOpenAudio.preload = 'auto';
      this.shieldOpenAudio.volume = 0.9;
    }
    if (this.hitReactAudios.length === 0) {
      this.hitReactAudios = [
        new Audio('/models/sound/sfx/hit_react_1.mp3'),
        new Audio('/models/sound/sfx/hit_react_2.mp3'),
      ];
      for (const a of this.hitReactAudios) {
        a.preload = 'auto';
        a.volume = 0.88;
      }
    }
    if (this.hitReactMaleAudios.length === 0) {
      this.hitReactMaleAudios = [
        new Audio('/models/sound/sfx/hit_react_male_1.mp3'),
        new Audio('/models/sound/sfx/hit_react_male_2.mp3'),
      ];
      for (const a of this.hitReactMaleAudios) {
        a.preload = 'auto';
        a.volume = 0.90;
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public startCharge(): void {
    this.ensureAudio();
    this.fullChimePlayed = false;
    if (this.drawAudio) {
      try {
        this.drawAudio.pause();
        this.drawAudio.currentTime = 0;
        this.drawAudio.playbackRate = 1.0;
        this.drawAudio.volume = 0.85;
        void this.drawAudio.play().catch(() => {});
      } catch {}
    }
  }

  public updateCharge(charge: number): void {
    const c = Math.max(0, Math.min(1, charge));
    if (c >= 0.99 && !this.fullChimePlayed) {
      this.fullChimePlayed = true;
      this.playFullChargeChime();
    }
  }

  public stopCharge(): void {
    if (this.drawAudio) {
      try {
        this.drawAudio.pause();
        this.drawAudio.currentTime = 0;
      } catch {}
    }
  }

  private playFullChargeChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [1174.66, 1760.0];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.075, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    }
  }

  public playRelease(charge: number): void {
    this.stopCharge();
    this.ensureAudio();
    const c = Math.max(0, Math.min(1, charge));
    if (this.releaseAudio) {
      try {
        const sfx = this.releaseAudio.cloneNode(true) as HTMLAudioElement;
        sfx.volume = Math.min(1.0, 0.78 + c * 0.22);
        sfx.playbackRate = 1.04 - c * 0.16;
        void sfx.play().catch(() => {});
      } catch {}
    }
    // Phối thêm lớp nổ sub-bass stereo để tiếng bắn Xích Quang Tiễn có lực mạnh hơn theo độ tụ!
    const baseVol = soundManager.getEffectiveSfxVolume();
    if (baseVol > 0.001) {
      if (!this.punchHowl) {
        this.punchHowl = new Howl({
          src: ['/models/sound/sfx/magic_atk_release.wav'],
          volume: 0.9,
          preload: true,
        });
      }
      const id = this.punchHowl.play();
      this.punchHowl.rate(1.02 - c * 0.16, id);
      this.punchHowl.volume(Math.min(1, baseVol * (0.58 + c * 0.42)), id);
    }
  }

  public playShieldOpen(): void {
    this.ensureAudio();
    if (this.shieldOpenAudio) {
      try {
        const sfx = this.shieldOpenAudio.cloneNode(true) as HTMLAudioElement;
        sfx.volume = 0.92;
        void sfx.play().catch(() => {});
      } catch {}
    }
  }

  public playHitReactRandom(isFemale = true): void {
    const now = performance.now();
    if (now - this.lastHitReactMs < 380) return;
    this.lastHitReactMs = now;
    this.ensureAudio();
    const pool = isFemale ? this.hitReactAudios : this.hitReactMaleAudios;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    try {
      const sfx = pick.cloneNode(true) as HTMLAudioElement;
      sfx.volume = isFemale ? 0.88 : 0.90;
      sfx.playbackRate = 0.96 + Math.random() * 0.09;
      void sfx.play().catch(() => {});
    } catch {}
  }

  public playActionEffort(isFemale = false): void {
    const now = performance.now();
    if (now - this.lastActionEffortMs < 260) return;
    this.lastActionEffortMs = now;
    const baseVol = soundManager.getEffectiveSfxVolume();
    if (baseVol <= 0.001) return;
    if (isFemale) {
      if (!this.actionEffortFemaleHowl) {
        this.actionEffortFemaleHowl = new Howl({
          src: ['/models/sound/sfx/action_effort_female.mp3'],
          volume: 0.9,
          preload: true,
        });
      }
      const id = this.actionEffortFemaleHowl.play();
      this.actionEffortFemaleHowl.rate(0.97 + Math.random() * 0.07, id);
      this.actionEffortFemaleHowl.volume(Math.min(1, baseVol * 0.92), id);
    } else {
      if (!this.actionEffortMaleHowl) {
        this.actionEffortMaleHowl = new Howl({
          src: ['/models/sound/sfx/action_effort_male.mp3'],
          volume: 0.9,
          preload: true,
        });
      }
      const id = this.actionEffortMaleHowl.play();
      this.actionEffortMaleHowl.rate(0.97 + Math.random() * 0.07, id);
      this.actionEffortMaleHowl.volume(Math.min(1, baseVol * 0.92), id);
    }
  }
}

export const bowSoundFX = new BowSoundFXManager();
