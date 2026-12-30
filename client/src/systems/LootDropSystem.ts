import * as THREE from 'three';
import { ITEM_DATABASE } from '../data/itemData.js';
import { InventorySystem } from './InventorySystem.js';
import { eventBus } from '../core/EventBus.js';
import { soundManager } from '../core/SoundManager.js';

export interface GroundLootDrop {
  id: string;
  itemId: string; // item id in ITEM_DATABASE, or 'spirit_stones'
  name: string;
  icon: string;
  count: number;
  quality: 'common' | 'rare' | 'epic' | 'legendary';
  pos: THREE.Vector3;
  baseY: number;
  bobOffset: number;
  expiresAt: number; // performance.now() timestamp
  mesh: THREE.Group;
}

export interface NearbyLootItemView {
  id: string;
  itemId: string;
  name: string;
  icon: string;
  count: number;
  quality: 'common' | 'rare' | 'epic' | 'legendary';
  remainingSec: number;
  distance: number;
}

const PICKUP_RADIUS = 6.0;
const DESPAWN_MS = 60_000; // 1 phút không nhặt sẽ tự biến mất

export class LootDropSystem {
  public drops: GroundLootDrop[] = [];
  private nextId = 1;

  // Tái sử dụng geometry cho nhẹ trên Web & Mobile
  private orbGeo = new THREE.OctahedronGeometry(0.28, 0);
  private pillarGeo = new THREE.CylinderGeometry(0.05, 0.24, 1.9, 8, 1, true);
  private ringGeo = new THREE.RingGeometry(0.26, 0.42, 16);

  private lastSignature = '__init__';

  constructor(private scene: THREE.Scene, private inventory: InventorySystem) {}

  private getColorHex(itemId: string, quality: GroundLootDrop['quality']): number {
    if (itemId === 'spirit_stones') return 0x22d3ee; // Cyan
    if (quality === 'legendary') return 0xf97316;
    if (quality === 'epic') return 0xc084fc;
    if (quality === 'rare') return 0x38bdf8;
    return 0xfbbf24; // Amber default for hunting loot
  }

  public spawnItemDrop(pos: THREE.Vector3, itemId: string, count = 1, offsetAngle?: number): GroundLootDrop | null {
    let name = 'Linh Thạch';
    let icon = '💎';
    let quality: GroundLootDrop['quality'] = 'common';

    if (itemId !== 'spirit_stones') {
      const def = ITEM_DATABASE[itemId];
      if (!def) return null;
      name = def.name;
      icon = def.icon;
      quality = def.quality;
    }

    const angle = offsetAngle ?? Math.random() * Math.PI * 2;
    const radius = 0.7 + Math.random() * 1.1;
    const x = pos.x + Math.cos(angle) * radius;
    const z = pos.z + Math.sin(angle) * radius;
    const baseY = pos.y + 0.55;

    const colorHex = this.getColorHex(itemId, quality);
    const group = new THREE.Group();
    group.position.set(x, baseY, z);

    const orbMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
    });
    const orb = new THREE.Mesh(this.orbGeo, orbMat);
    group.add(orb);

    const pillarMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pillar = new THREE.Mesh(this.pillarGeo, pillarMat);
    pillar.position.y = 0.85;
    group.add(pillar);

    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.42;
    group.add(ring);

    this.scene.add(group);

    const drop: GroundLootDrop = {
      id: `loot_${this.nextId++}`,
      itemId,
      name,
      icon,
      count,
      quality,
      pos: new THREE.Vector3(x, baseY, z),
      baseY,
      bobOffset: Math.random() * Math.PI * 2,
      expiresAt: performance.now() + DESPAWN_MS,
      mesh: group,
    };

    this.drops.push(drop);
    this.lastSignature = '';
    return drop;
  }

  public pickup(dropId: string): boolean {
    const idx = this.drops.findIndex((d) => d.id === dropId);
    if (idx === -1) return false;
    const drop = this.drops[idx];

    if (drop.itemId === 'spirit_stones') {
      this.inventory.spiritStones += drop.count;
      eventBus.emit('inventory:updated');
    } else {
      const ok = this.inventory.addItem(drop.itemId, drop.count);
      if (!ok) {
        eventBus.emit('ui:banner', '⚠️ Túi đồ đã đầy, hãy bán hoặc dọn bớt vật phẩm!');
        return false;
      }
    }

    soundManager.playSFX('scroll', 0.85);
    eventBus.emit('combat:damage_float', {
      pos: drop.pos.clone().add(new THREE.Vector3(0, 1.0, 0)),
      text: `+${drop.count} ${drop.name}`,
      color: drop.itemId === 'spirit_stones' ? '#22d3ee' : '#fde047',
    });
    eventBus.emit('ui:banner', `✦ Đã nhặt: ${drop.icon} ${drop.name} ×${drop.count}`);

    this.disposeDropMesh(drop);
    this.drops.splice(idx, 1);
    this.lastSignature = '__dirty__';
    if (this.drops.length === 0) {
      this.lastSignature = '';
      eventBus.emit('loot:nearby_changed', []);
    }
    return true;
  }

  public pickupAllNearby(playerPos: THREE.Vector3): number {
    const nearbyIds = this.drops
      .filter((d) => Math.hypot(d.pos.x - playerPos.x, d.pos.z - playerPos.z) <= PICKUP_RADIUS)
      .map((d) => d.id);
    let picked = 0;
    for (const id of nearbyIds) {
      if (this.pickup(id)) picked++;
    }
    return picked;
  }

  public update(_dt: number, playerPos: THREE.Vector3, elapsedTime: number): void {
    const now = performance.now();
    const nearby: NearbyLootItemView[] = [];

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      const remMs = d.expiresAt - now;
      if (remMs <= 0) {
        this.disposeDropMesh(d);
        this.drops.splice(i, 1);
        this.lastSignature = '__dirty__';
        continue;
      }

      // Chuyển động nhấp nhô & xoay nhẹ
      d.mesh.position.y = d.baseY + Math.sin(elapsedTime * 2.8 + d.bobOffset) * 0.14;
      d.mesh.children[0].rotation.y = elapsedTime * 1.9 + d.bobOffset;

      const dist = Math.hypot(d.pos.x - playerPos.x, d.pos.z - playerPos.z);
      if (dist <= PICKUP_RADIUS) {
        nearby.push({
          id: d.id,
          itemId: d.itemId,
          name: d.name,
          icon: d.icon,
          count: d.count,
          quality: d.quality,
          remainingSec: Math.max(1, Math.ceil(remMs / 1000)),
          distance: dist,
        });
      }
    }

    nearby.sort((a, b) => a.distance - b.distance);
    const sig = nearby.map((n) => `${n.id}:${n.remainingSec}`).join('|');
    if (sig !== this.lastSignature) {
      this.lastSignature = sig;
      eventBus.emit('loot:nearby_changed', nearby);
    }
  }

  private disposeDropMesh(drop: GroundLootDrop): void {
    this.scene.remove(drop.mesh);
    drop.mesh.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) m.dispose();
      }
    });
  }

  public clearAll(): void {
    for (const d of this.drops) {
      this.disposeDropMesh(d);
    }
    this.drops = [];
    this.lastSignature = '';
    eventBus.emit('loot:nearby_changed', []);
  }
}
