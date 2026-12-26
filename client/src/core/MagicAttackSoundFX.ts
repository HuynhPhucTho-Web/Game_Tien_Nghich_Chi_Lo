import { Howl } from 'howler';
import { soundManager } from './SoundManager.js';

/**
 * Hiệu ứng âm thanh 3 giai đoạn cho đòn đánh thường tia phép của Nữ Kiếm Khách
 * sử dụng thư viện Howler.js với 2 file stereo 44.1kHz giàu lực:
 * - magic_atk_charge.wav (0.62s): tụ khí hút gió + sub-bass nâng dần.
 * - magic_atk_release.wav (0.88s): cú đấm sub-bass 165→34Hz + tiếng nổ năng lượng + đuôi gió rộng.
 */
class MagicAttackSoundFXManager {
  private chargeHowl: Howl | null = null;
  private releaseHowl: Howl | null = null;
  private slamHowl: Howl | null = null;
  private activeChargeId: number | null = null;

  private ensureHowls(): void {
    if (!this.chargeHowl) {
      this.chargeHowl = new Howl({
        src: ['/models/sound/sfx/magic_atk_charge.wav'],
        volume: 0.72,
        preload: true,
      });
    }
    if (!this.releaseHowl) {
      this.releaseHowl = new Howl({
        src: ['/models/sound/sfx/magic_atk_release.wav'],
        volume: 0.92,
        preload: true,
      });
    }
    if (!this.slamHowl) {
      this.slamHowl = new Howl({
        src: ['/models/sound/sfx/sword_slam_impact.wav'],
        volume: 0.95,
        preload: true,
      });
    }
  }

  public playCharge(): void {
    const baseVol = soundManager.getEffectiveSfxVolume();
    if (baseVol <= 0.001) return;
    this.ensureHowls();
    this.stopCharge();
    if (!this.chargeHowl) return;

    const id = this.chargeHowl.play();
    this.activeChargeId = id;
    this.chargeHowl.rate(0.96 + Math.random() * 0.08, id);
    this.chargeHowl.volume(Math.min(1, baseVol * 0.72), id);
  }

  public stopCharge(): void {
    if (this.chargeHowl && this.activeChargeId !== null) {
      const id = this.activeChargeId;
      this.activeChargeId = null;
      this.chargeHowl.stop(id);
    }
  }

  public playRelease(): void {
    const baseVol = soundManager.getEffectiveSfxVolume();
    this.stopCharge();
    if (baseVol <= 0.001) return;
    this.ensureHowls();
    if (!this.releaseHowl) return;

    const id = this.releaseHowl.play();
    this.releaseHowl.rate(0.95 + Math.random() * 0.11, id);
    this.releaseHowl.volume(Math.min(1, baseVol * 0.95), id);
  }

  /**
   * 2 lớp âm thanh đồng bộ cho cú đập trọng kiếm (Thiên Kiếm Trảm Địa):
   * - sword_slam_impact.wav: tiếng kim loại/đá đập đất + đuôi rung chấn trầm 1.65s
   * - magic_atk_release.wav: tiếng bùng nổ năng lượng phép thuật
   */
  public playSwordSlam(): void {
    const baseVol = soundManager.getEffectiveSfxVolume();
    this.stopCharge();
    if (baseVol <= 0.001) return;
    this.ensureHowls();
    if (this.slamHowl) {
      const id = this.slamHowl.play();
      this.slamHowl.rate(0.96 + Math.random() * 0.08, id);
      this.slamHowl.volume(Math.min(1, baseVol * 0.98), id);
    }
    if (this.releaseHowl) {
      const id = this.releaseHowl.play();
      this.releaseHowl.rate(0.88 + Math.random() * 0.08, id);
      this.releaseHowl.volume(Math.min(1, baseVol * 0.78), id);
    }
  }
}

export const magicAttackSoundFX = new MagicAttackSoundFXManager();
