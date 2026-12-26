import { Howl } from 'howler';
import { soundManager } from './SoundManager.js';

/**
 * Âm thanh gió ngự kiếm bay động theo tốc độ (áp dụng cho TẤT CẢ nhân vật):
 * - Bay lơ lửng chậm: gió rì rào êm nhẹ (rate ~0.72, volume thấp).
 * - Bay bình thường: tiếng gió lướt mượt qua tai.
 * - Tăng tốc (Shift): tiếng gió rít mạnh, trầm dày & cao độ nâng lên (rate ~1.38).
 * Dùng Howler.js + vòng lặp stereo seamless flight_wind_loop.wav.
 */
class FlightWindSoundFXManager {
  private windHowl: Howl | null = null;
  private soundId: number | null = null;
  private curVol = 0;
  private curRate = 0.85;
  private isPlaying = false;

  private ensureHowl(): void {
    if (this.windHowl) return;
    this.windHowl = new Howl({
      src: ['/models/sound/sfx/flight_wind_loop.wav'],
      loop: true,
      volume: 0,
      preload: true,
    });
  }

  public update(dt: number, isFlying: boolean, speed: number, isBoosting: boolean): void {
    const baseVol = soundManager.getEffectiveSfxVolume();
    const shouldPlay = isFlying && baseVol > 0.001;

    if (shouldPlay && !this.isPlaying) {
      this.ensureHowl();
      if (this.windHowl) {
        this.soundId = this.windHowl.play();
        this.isPlaying = true;
      }
    }

    const spdNorm = Math.max(0, Math.min(1, speed / 18.0));
    const targetVol = shouldPlay
      ? Math.min(1, baseVol * (0.14 + spdNorm * 0.36 + (isBoosting ? 0.24 : 0)))
      : 0;
    const targetRate = 0.72 + spdNorm * 0.42 + (isBoosting ? 0.24 : 0);

    const k = 1 - Math.exp(-Math.max(0.016, dt) * (shouldPlay ? 5.5 : 4.2));
    this.curVol += (targetVol - this.curVol) * k;
    this.curRate += (targetRate - this.curRate) * k;

    if (this.windHowl && this.soundId !== null && this.isPlaying) {
      this.windHowl.volume(this.curVol, this.soundId);
      this.windHowl.rate(this.curRate, this.soundId);
      if (!shouldPlay && this.curVol < 0.006) {
        this.windHowl.stop(this.soundId);
        this.soundId = null;
        this.isPlaying = false;
        this.curVol = 0;
      }
    }
  }
}

export const flightWindSoundFX = new FlightWindSoundFXManager();
