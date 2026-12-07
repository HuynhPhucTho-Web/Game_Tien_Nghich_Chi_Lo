type EventCallback<T = any> = (data: T) => void;

class EventBus {
  private events: Map<string, EventCallback[]> = new Map();

  public on<T = any>(event: string, callback: EventCallback<T>): () => void {
    if (!this.events.has(event)) {
      this.events.set(event, []);
    }
    this.events.get(event)!.push(callback);
    return () => this.off(event, callback);
  }

  public off<T = any>(event: string, callback: EventCallback<T>): void {
    const list = this.events.get(event);
    if (!list) return;
    this.events.set(event, list.filter(cb => cb !== callback));
  }

  public emit<T = any>(event: string, data?: T): void {
    const list = this.events.get(event);
    if (!list) return;
    list.forEach(cb => {
      try {
        cb(data);
      } catch (err) {
        console.error(`Error in event listener for [${event}]:`, err);
      }
    });
  }
}

export const eventBus = new EventBus();
