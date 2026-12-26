/**
 * Hiệu ứng UI "chớp chớp mắt" (mí mắt trên & dưới khép mở mờ nhẹ)
 * khi người chơi vừa tải xong và tỉnh dậy tiến nhập vào thế giới 3D.
 */
export class EyelidBlinkOverlay {
  private static rootEl: HTMLElement | null = null;
  private static topLid: HTMLElement | null = null;
  private static botLid: HTMLElement | null = null;
  private static veilEl: HTMLElement | null = null;
  private static rafId: number | null = null;
  private static active = false;

  private static ensureDOM(): void {
    if (this.rootEl && document.body.contains(this.rootEl)) return;

    const existing = document.getElementById('eyelid-blink-overlay');
    if (existing) existing.remove();

    const styleId = 'eyelid-blink-overlay-style';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        #eyelid-blink-overlay {
          position: fixed;
          inset: 0;
          z-index: 120;
          pointer-events: none;
          overflow: hidden;
          display: none;
        }
        #eyelid-blink-overlay.is-active {
          display: block;
        }
        .eyelid-lid-top,
        .eyelid-lid-bot {
          position: absolute;
          left: -14%;
          width: 128%;
          height: 62vh;
          height: 62dvh;
          will-change: transform;
          pointer-events: none;
        }
        .eyelid-lid-top {
          top: 0;
          background: linear-gradient(
            to bottom,
            #020306 0%,
            #020306 68%,
            rgba(2, 3, 6, 0.95) 82%,
            rgba(2, 3, 6, 0.58) 92%,
            rgba(2, 3, 6, 0) 100%
          );
          border-bottom-left-radius: 50% 34%;
          border-bottom-right-radius: 50% 34%;
          transform: translateY(0%);
        }
        .eyelid-lid-bot {
          bottom: 0;
          background: linear-gradient(
            to top,
            #020306 0%,
            #020306 68%,
            rgba(2, 3, 6, 0.95) 82%,
            rgba(2, 3, 6, 0.58) 92%,
            rgba(2, 3, 6, 0) 100%
          );
          border-top-left-radius: 50% 34%;
          border-top-right-radius: 50% 34%;
          transform: translateY(0%);
        }
        .eyelid-veil {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: radial-gradient(
            circle at center,
            rgba(0, 0, 0, 0) 24%,
            rgba(2, 3, 6, 0.38) 52%,
            rgba(2, 3, 6, 0.82) 76%,
            rgba(2, 3, 6, 0.98) 100%
          );
          opacity: 1;
          will-change: opacity, backdrop-filter;
        }
      `;
      document.head.appendChild(style);
    }

    const html = `
      <div id="eyelid-blink-overlay" aria-hidden="true">
        <div class="eyelid-veil"></div>
        <div class="eyelid-lid-top"></div>
        <div class="eyelid-lid-bot"></div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', html);

    this.rootEl = document.getElementById('eyelid-blink-overlay');
    this.topLid = this.rootEl?.querySelector('.eyelid-lid-top') as HTMLElement | null;
    this.botLid = this.rootEl?.querySelector('.eyelid-lid-bot') as HTMLElement | null;
    this.veilEl = this.rootEl?.querySelector('.eyelid-veil') as HTMLElement | null;
  }

  private static easeInOutSine(t: number): number {
    const c = Math.max(0, Math.min(1, t));
    return -(Math.cos(Math.PI * c) - 1) / 2;
  }

  /**
   * Trả về độ khép mí mắt [0..1] (1 = nhắm kín đen, 0 = mở hoàn toàn)
   * và độ mờ tối xung quanh [0..1] cho 3 lần chớp mắt tỉnh dậy tự nhiên.
   */
  private static sampleBlinkCurve(t: number): { close: number; veil: number; holePct: number } {
    // Tổng thời lượng chậm rãi ~4.4s (3 lần chớp mắt mơ màng + viền tròn đen mờ mở rộng dần)
    const keys: Array<[number, number, number, number]> = [
      [0.00, 1.00, 1.00, 14], // Vừa vào game: tối kín mắt
      [0.42, 1.00, 0.98, 18],
      [1.08, 0.42, 0.92, 26], // Hé mở chậm nhìn lờ mờ qua viền tròn đen
      [1.42, 0.92, 0.96, 20], // Chớp mắt lần 1 (chậm)
      [2.12, 0.24, 0.80, 34], // Mở rộng dần
      [2.44, 0.88, 0.88, 24], // Chớp mắt lần 2
      [3.18, 0.08, 0.60, 44], // Gần tỉnh hẳn, viền tròn mờ vẫn ôm nhẹ xung quanh
      [3.48, 0.72, 0.68, 32], // Chớp mắt lần 3 nhẹ nhàng
      [4.12, 0.00, 0.34, 58], // Mở hoàn toàn, viền tròn đen mờ tan dần
      [4.60, 0.00, 0.00, 82], // Trong veo hoàn toàn
    ];

    if (t <= keys[0][0]) return { close: keys[0][1], veil: keys[0][2], holePct: keys[0][3] };
    const last = keys[keys.length - 1];
    if (t >= last[0]) return { close: 0, veil: 0, holePct: 82 };

    for (let i = 0; i < keys.length - 1; i++) {
      const [t0, c0, v0, h0] = keys[i];
      const [t1, c1, v1, h1] = keys[i + 1];
      if (t >= t0 && t <= t1) {
        const k = this.easeInOutSine((t - t0) / Math.max(0.0001, t1 - t0));
        return {
          close: c0 + (c1 - c0) * k,
          veil: v0 + (v1 - v0) * k,
          holePct: h0 + (h1 - h0) * k,
        };
      }
    }
    return { close: 0, veil: 0, holePct: 82 };
  }

  public static play(onStart?: () => void): void {
    this.ensureDOM();
    if (!this.rootEl || !this.topLid || !this.botLid || !this.veilEl) return;

    this.cancel();
    this.active = true;
    this.rootEl.classList.add('is-active');

    // Khởi tạo ngay ở trạng thái mắt nhắm kín đen
    this.topLid.style.transform = 'translateY(0%)';
    this.botLid.style.transform = 'translateY(0%)';
    this.veilEl.style.opacity = '1';

    if (onStart) onStart();

    const startMs = performance.now();
    const totalSec = 4.6;

    const step = (nowMs: number) => {
      if (!this.active || !this.rootEl || !this.topLid || !this.botLid || !this.veilEl) return;
      const elapsed = (nowMs - startMs) / 1000;
      const { close, veil, holePct } = this.sampleBlinkCurve(elapsed);

      // Khi close = 1 -> translateY(0%) (khép kín chồng nhẹ giữa màn hình)
      // Khi close = 0 -> translateY(-102%) / translateY(102%) (mở hoàn toàn khỏi khung hình)
      const openOffset = (1 - close) * 102;
      this.topLid.style.transform = `translateY(-${openOffset.toFixed(2)}%)`;
      this.botLid.style.transform = `translateY(${openOffset.toFixed(2)}%)`;
      this.veilEl.style.opacity = veil.toFixed(3);

      // Viền tròn màu đen mờ xung quanh mở rộng dần theo nhịp tỉnh dậy (tương thích cả màn hình dọc mobile & ngang PC)
      const isPortrait = window.innerHeight > window.innerWidth;
      const shape = isPortrait ? 'ellipse 95% 68% at center' : 'circle at center';
      const midPct = Math.min(100, holePct + 24);
      const outerPct = Math.min(100, holePct + 48);
      this.veilEl.style.background = `radial-gradient(${shape}, rgba(0, 0, 0, 0) ${holePct.toFixed(1)}%, rgba(2, 3, 6, 0.45) ${midPct.toFixed(1)}%, rgba(2, 3, 6, 0.90) ${outerPct.toFixed(1)}%, rgba(2, 3, 6, 0.99) 100%)`;

      // Hiệu ứng hơi mờ lúc mới mở mắt rồi rõ nét dần
      const blurPx = close > 0.08 ? (close * 5.0).toFixed(1) : '0';
      this.veilEl.style.backdropFilter = blurPx !== '0' ? `blur(${blurPx}px)` : 'none';

      if (elapsed >= totalSec) {
        this.cancel();
        return;
      }
      this.rafId = requestAnimationFrame(step);
    };

    this.rafId = requestAnimationFrame(step);
  }

  public static cancel(): void {
    this.active = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.rootEl) {
      this.rootEl.classList.remove('is-active');
    }
    if (this.veilEl) {
      this.veilEl.style.backdropFilter = 'none';
      this.veilEl.style.opacity = '0';
    }
  }
}
