import { ITEM_DATABASE, ItemDef } from '../data/itemData.js';
import { eventBus } from '../core/EventBus.js';

export interface InventorySlot {
  slotIndex: number;
  item: ItemDef;
  count: number;
}

export class InventorySystem {
  public slots: (InventorySlot | null)[] = new Array(24).fill(null);
  public spiritStones = 50;
  public learnedFlight = localStorage.getItem('player_learned_flight') === '1';
  public equippedSwordId: string | null = localStorage.getItem('player_equipped_sword') || null;

  constructor() {
    this.initDefaultInventory();
  }

  private initDefaultInventory(): void {
    this.addItem('ngung_khi_dan', 2);
    this.addItem('ho_than_phu', 2);
    this.addItem('van_nam_linh_thao', 1);
  }

  public setLearnedFlight(learned: boolean): void {
    this.learnedFlight = learned;
    localStorage.setItem('player_learned_flight', learned ? '1' : '0');
    eventBus.emit('inventory:updated');
  }

  public hasSword(): boolean {
    return this.slots.some((s) => s !== null && s.item.isSword === true && s.count > 0);
  }

  public getActiveSword(): ItemDef | null {
    if (this.equippedSwordId && this.getItemCount(this.equippedSwordId) > 0) {
      const def = ITEM_DATABASE[this.equippedSwordId];
      if (def?.isSword) return def;
    }
    const found = this.slots.find((s) => s !== null && s.item.isSword === true && s.count > 0);
    if (found) {
      this.equippedSwordId = found.item.id;
      localStorage.setItem('player_equipped_sword', found.item.id);
      return found.item;
    }
    return null;
  }

  public equipSword(itemId: string): boolean {
    const def = ITEM_DATABASE[itemId];
    if (!def?.isSword || this.getItemCount(itemId) <= 0) return false;
    this.equippedSwordId = itemId;
    localStorage.setItem('player_equipped_sword', itemId);
    eventBus.emit('player:equipped_sword_change', def);
    eventBus.emit('inventory:updated');
    return true;
  }

  public getItemCount(itemId: string): number {
    let total = 0;
    for (const slot of this.slots) {
      if (slot && slot.item.id === itemId) {
        total += slot.count;
      }
    }
    return total;
  }

  public consumeItem(itemId: string, count = 1): boolean {
    if (this.getItemCount(itemId) < count) return false;
    let remaining = count;
    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      const slot = this.slots[i];
      if (slot && slot.item.id === itemId) {
        const take = Math.min(slot.count, remaining);
        slot.count -= take;
        remaining -= take;
        if (slot.count <= 0) {
          this.slots[i] = null;
        }
      }
    }
    eventBus.emit('inventory:updated');
    return true;
  }

  public getHuntingLootValue(): { count: number; totalValue: number } {
    let count = 0;
    let totalValue = 0;
    for (const slot of this.slots) {
      if (slot && slot.item.isHuntingLoot && slot.item.sellPrice) {
        count += slot.count;
        totalValue += slot.count * slot.item.sellPrice;
      }
    }
    return { count, totalValue };
  }

  public buyItem(itemId: string): { success: boolean; message: string } {
    const def = ITEM_DATABASE[itemId];
    if (!def || !def.buyPrice) {
      return { success: false, message: 'Vật phẩm này không được bày bán!' };
    }
    if (this.spiritStones < def.buyPrice) {
      return { success: false, message: `Không đủ Linh Thạch (cần ${def.buyPrice})!` };
    }
    if (!this.addItem(itemId, 1)) {
      return { success: false, message: 'Túi Càn Khôn đã đầy!' };
    }
    this.spiritStones -= def.buyPrice;
    if (def.isSword) {
      this.equippedSwordId = def.id;
      localStorage.setItem('player_equipped_sword', def.id);
      eventBus.emit('player:equipped_sword_change', def);
      eventBus.emit('shop:bought_sword', def);
    }
    eventBus.emit('inventory:updated');
    return { success: true, message: `Đã mua [${def.name}] (-${def.buyPrice} Linh Thạch)!` };
  }

  public sellSlot(slotIndex: number, sellCount = 1): { success: boolean; earned: number; message: string } {
    const slot = this.slots[slotIndex];
    if (!slot || !slot.item.sellPrice) {
      return { success: false, earned: 0, message: 'Vật phẩm này không thể bán!' };
    }
    const qty = Math.min(sellCount, slot.count);
    const earned = qty * slot.item.sellPrice;
    const isLoot = !!slot.item.isHuntingLoot;
    const name = slot.item.name;
    slot.count -= qty;
    if (slot.count <= 0) {
      this.slots[slotIndex] = null;
    }
    this.spiritStones += earned;
    eventBus.emit('inventory:updated');
    if (isLoot) {
      eventBus.emit('shop:sold_loot', earned);
    }
    return { success: true, earned, message: `Đã bán ${qty}x [${name}] (+${earned} Linh Thạch)!` };
  }

  public sellAllHuntingLoot(): { count: number; earned: number } {
    let count = 0;
    let earned = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot && slot.item.isHuntingLoot && slot.item.sellPrice) {
        count += slot.count;
        earned += slot.count * slot.item.sellPrice;
        this.slots[i] = null;
      }
    }
    if (earned > 0) {
      this.spiritStones += earned;
      eventBus.emit('inventory:updated');
      eventBus.emit('shop:sold_loot', earned);
    }
    return { count, earned };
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
    // Trang bị / Phi kiếm: KHÔNG tiêu hao khỏi túi đồ!
    if (item.isSword || item.type === 'equipment') {
      if (item.isSword) {
        this.equipSword(item.id);
      }
      return {
        success: true,
        message: `Đã trang bị [${item.name}]!`,
        effect: item.effect
      };
    }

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
