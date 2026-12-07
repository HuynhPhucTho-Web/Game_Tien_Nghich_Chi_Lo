export class ResourceLoaderComponent {
  private element: HTMLElement | null = null;
  private progressBar: HTMLElement | null = null;
  private progressText: HTMLElement | null = null;
  private continueHint: HTMLElement | null = null;
  private isLoaded = false;
  private onCompleteCallback?: () => void;

  constructor(private container: HTMLElement) {
    this.render();
  }

  public render(): void {
    const html = `
      <div id="step-view-1" class="step-view-panel absolute inset-0 z-20 flex items-end justify-center p-5 pb-8 sm:p-10 sm:pb-12">
        <div id="startup-loading-ui" class="w-full max-w-3xl text-center select-none cursor-pointer">
          <div class="w-full h-2 sm:h-3 rounded-full bg-black/50 border border-white/30 shadow-lg overflow-hidden backdrop-blur-sm">
            <div id="startup-progress-bar" class="h-full bg-gradient-to-r from-amber-700 via-yellow-400 to-amber-200 transition-all duration-300 shadow-[0_0_18px_rgba(251,191,36,.9)]" style="width: 15%;"></div>
          </div>
          <div class="mt-2 min-h-5 text-[11px] sm:text-xs font-medium text-white/90 drop-shadow-[0_1px_3px_rgba(0,0,0,1)] flex items-center justify-center gap-2">
            <span id="startup-progress-text" class="tabular-nums font-mono">15%</span>
            <span class="text-amber-300/80">• Đang nạp tài nguyên 3D & Thiên Hà Tiên Giới...</span>
            <span id="startup-continue-hint" class="hidden uppercase tracking-[0.18em] text-amber-200 font-bold animate-pulse">✦ Bấm bất kỳ đâu để tiếp tục ✦</span>
          </div>
        </div>
      </div>
    `;

    this.container.insertAdjacentHTML('beforeend', html);
    this.element = document.getElementById('step-view-1');
    this.progressBar = document.getElementById('startup-progress-bar');
    this.progressText = document.getElementById('startup-progress-text');
    this.continueHint = document.getElementById('startup-continue-hint');

    // Sự kiện click để tiếp tục khi load 100%
    const ui = document.getElementById('startup-loading-ui');
    ui?.addEventListener('click', () => {
      if (this.isLoaded && this.onCompleteCallback) {
        this.onCompleteCallback();
      }
    });
  }

  public startLoading(onComplete: () => void): void {
    this.onCompleteCallback = onComplete;
    this.isLoaded = false;
    let progress = 15;

    if (this.progressBar) this.progressBar.style.width = '15%';
    if (this.progressText) this.progressText.textContent = '15%';
    this.continueHint?.classList.add('hidden');

    const interval = setInterval(() => {
      progress += Math.floor(Math.random() * 20) + 15;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        this.isLoaded = true;

        if (this.progressBar) this.progressBar.style.width = '100%';
        if (this.progressText) this.progressText.textContent = '100%';
        this.continueHint?.classList.remove('hidden');

        // Tự động chuyển sau 350ms nếu người chơi không click
        setTimeout(() => {
          if (this.isLoaded && this.onCompleteCallback) {
            this.onCompleteCallback();
          }
        }, 350);
      } else {
        if (this.progressBar) this.progressBar.style.width = `${progress}%`;
        if (this.progressText) this.progressText.textContent = `${progress}%`;
      }
    }, 45);
  }

  public show(): void {
    this.element?.classList.remove('hidden');
  }

  public hide(): void {
    this.element?.classList.add('hidden');
  }
}
