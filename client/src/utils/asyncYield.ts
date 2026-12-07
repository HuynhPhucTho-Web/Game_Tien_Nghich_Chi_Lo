/**
 * Yields to the browser main thread if the current synchronous chunk of work
 * has exceeded the given frame budget (in milliseconds), keeping loading screens responsive.
 */
export class FrameBudgetSlicer {
  private sliceStart = performance.now();

  constructor(private budgetMs = 10) {}

  public reset(): void {
    this.sliceStart = performance.now();
  }

  public async yieldIfNeeded(): Promise<void> {
    if (performance.now() - this.sliceStart >= this.budgetMs) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      this.sliceStart = performance.now();
    }
  }
}
