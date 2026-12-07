import { ITEM_DATABASE, ItemDef } from '../data/itemData.js';
import { eventBus } from '../core/EventBus.js';

export interface InventorySlot {
  slotIndex: number;
  item: ItemDef;
  count: number;
}

export class InventorySystem {
  public slots: (InventorySlot | null)[] = new Array(24).fill(null);
  public spiritStones = 300;

  constructor() {
    this.initDefaultInventory();
  }

  private initDefaultInventory(): void {
    this.addItem('ngung_khi_dan', 5);
    this.addItem('ho_than_phu', 3);
    this.addItem('thanh_phong_kiem', 1);
    this.addItem('van_nam_linh_thao', 2);
  }

  public addItem(itemId: string, count = 1): boolean {
    const def = ITEM_DATABASE[itemId];
    if (!def) return false;

    // Tìm slot có sẵn
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot && slot.item.id === itemId) {
        slot.count += count;
        eventBus.emit('inventory:updated');
        return true;
      }
    }

    // Tìm ô trống đầu tiên
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i]) {
        this.slots[i] = { slotIndex: i, item: def, count };
        eventBus.emit('inventory:updated');
        return true;
      }
    }
    return false;
  }

  public useItem(slotIndex: number): { success: boolean; message: string; effect?: any } {
    const slot = this.slots[slotIndex];
    if (!slot) return { success: false, message: 'Ô trống!' };

    const item = slot.item;
    slot.count--;
    if (slot.count <= 0) {
      this.slots[slotIndex] = null;
    }

    eventBus.emit('inventory:item_used', item);
    eventBus.emit('inventory:updated');

    return {
      success: true,
      message: `Đã sử dụng [${item.name}]!`,
      effect: item.effect
    };
  }
}
