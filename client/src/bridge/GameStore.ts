import { PortalDef } from '../world/contracts/MapTypes.js';
import { PavilionChairSeat } from '../world/buildings/TeaPavilionBuilder.js';
import { DEFAULT_MAP_ID } from '../maps/MapRegistry.js';
import { eventBus } from '../core/EventBus.js';

export interface GameUIStateSnapshot {
  mapId: string;
  mapName: string;
  zoneName: string;
  timePhaseLabel: string;
  nearbyPortal: PortalDef | null;
  nearbyChest: { id: string; label: string } | null;
  nearbyNpc: { id: string; name: string } | null;
  nearbyChair: PavilionChairSeat | null;
  nearbyDoor: { open: boolean; label: string; target: 'palace' | 'tavern' } | null;
  nearbyShopKeeper: { name: string; role: string; greeting: string } | null;
  isTransitioningMap: boolean;
  transitionProgress: number;
  transitionMessage: string;
  fps: number;
  pingMs: number;
  drawCalls: number;
}

type StateListener = (state: GameUIStateSnapshot) => void;

/**
 * UI-agnostic state store separating Three.js engine internals from HUD/React views.
 */
export class GameStore {
  private static state: GameUIStateSnapshot = {
    mapId: DEFAULT_MAP_ID,
    mapName: 'Thiên Hà Tiên Cảnh',
    zoneName: 'Quảng Trường Tụ Linh',
    timePhaseLabel: '🌅 Bình Minh',
    nearbyPortal: null,
    nearbyChest: null,
    nearbyNpc: null,
    nearbyChair: null,
    nearbyDoor: null,
    nearbyShopKeeper: null,
    isTransitioningMap: false,
    transitionProgress: 0,
    transitionMessage: '',
    fps: 60,
    pingMs: 24,
    drawCalls: 0,
  };

  private static listeners = new Set<StateListener>();

  public static getState(): Readonly<GameUIStateSnapshot> {
    return this.state;
  }

  public static update(partial: Partial<GameUIStateSnapshot>): void {
    this.state = { ...this.state, ...partial };
    this.listeners.forEach((fn) => fn(this.state));
  }

  public static subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

// Keep GameStore synchronized with engine events automatically
eventBus.on('portal:nearby_changed', (portal: PortalDef | null) => {
  GameStore.update({ nearbyPortal: portal });
});

eventBus.on('map:loaded', (payload: { mapId: string; mapName: string }) => {
  GameStore.update({
    mapId: payload.mapId,
    mapName: payload.mapName,
    isTransitioningMap: false,
    transitionProgress: 100,
  });
});
