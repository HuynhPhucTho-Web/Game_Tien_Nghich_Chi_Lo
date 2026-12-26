export class WorldEnteringComponent {
  private element: HTMLElement | null = null;
  private progressBar: HTMLElement | null = null;
  private progressText: HTMLElement | null = null;
  private statusText: HTMLElement | null = null;

  constructor(private parentContainer: HTMLElement) {
    this.render();
  }

  public render(): void {
    const html = `
      <div id="step-view-4" class="step-view-panel hidden max-w-lg w-full mmorpg-dark-box gold-rim rounded-2xl p-6 sm:p-8 text-center text-amber-100 shadow-2xl backdrop-blur-md">
        <div class="w-16 h-16 mx-auto mb-4 rounded-full gold-rim bg-gradient-to-br from-amber-500 via-teal-700 to-slate-900 flex items-center justify-center text-2xl animate-spin-slow">
          ☯️
        </div>
        <h2 class="font-xianxia text-xl sm:text-2xl font-bold text-amber-200 mb-2">
          Đang Mở Cánh Cổng Tiên Giới...
        </h2>
        <p class="text-xs text-amber-200/80 mb-5">
          Đang khởi tạo linh lực, kết nối máy chủ thế giới và đồng bộ dữ liệu nhân vật.
        </p>
        <div class="w-full h-3 rounded-full bg-black/60 border border-amber-400/30 overflow-hidden shadow-inner mb-2">
          <div id="world-enter-progress-bar" class="h-full bg-gradient-to-r from-teal-500 via-amber-400 to-yellow-300 transition-all duration-300" style="width: 10%;"></div>
        </div>
        <div class="text-xs font-mono text-amber-300 flex justify-between px-1">
          <span id="world-enter-status-text">Đang chuẩn bị nhập thế...</span>
          <span id="world-enter-progress-text">10%</span>
        </div>
      </div>
    `;

    this.parentContainer.insertAdjacentHTML('beforeend', html);
    this.element = document.getElementById('step-view-4');
    this.progressBar = document.getElementById('world-enter-progress-bar');
    this.progressText = document.getElementById('world-enter-progress-text');
    this.statusText = document.getElementById('world-enter-status-text');
  }

  public setProgress(percent: number, status?: string): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (this.progressBar) this.progressBar.style.width = `${clamped}%`;
    if (this.progressText) this.progressText.textContent = `${clamped}%`;
    if (status && this.statusText) this.statusText.textContent = status;
  }

  public async loadWithEngine(engine: any, onComplete: () => void): Promise<void> {
    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      onComplete();
    };

    const timeoutId = window.setTimeout(() => {
      if (finished) return;
      console.warn('Nạp thế giới quá thời gian; chuyển sang chế độ khôi phục để không kẹt màn hình tải.');
      this.setProgress(100, 'Đã khôi phục và mở thế giới!');
      finishOnce();
    }, 18000);

    try {
      this.setProgress(5, 'Đang chuẩn bị nhập thế tu chân...');
      await engine.loadWorldAsync((percent: number, text: string) => {
        this.setProgress(percent, text);
      });
      window.clearTimeout(timeoutId);
      this.setProgress(100, 'Đã mở Cánh Cổng Tiên Giới!');
      // Chờ 1 nhịp vẽ trình duyệt để toàn bộ HUD & canvas 3D sẵn sàng trước khi mờ màn hình tải
      requestAnimationFrame(() => {
        window.setTimeout(finishOnce, 280);
      });
    } catch (err) {
      window.clearTimeout(timeoutId);
      console.error('Lỗi khi nạp thế giới:', err);
      finishOnce();
    }
  }

  public startEntering(onComplete: () => void): void {
    let progress = 10;
    const interval = setInterval(() => {
      progress += Math.floor(Math.random() * 15) + 12;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        this.setProgress(100, 'Nhập thế tu chân thành công!');
        setTimeout(() => {
          onComplete();
        }, 400);
      } else {
        this.setProgress(progress);
      }
    }, 80);
  }

  public show(): void {
    this.element?.classList.remove('hidden');
  }

  public hide(): void {
    this.element?.classList.add('hidden');
  }
}
