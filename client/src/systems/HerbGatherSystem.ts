import * as THREE from 'three';
import { ITEM_DATABASE } from '../data/itemData.js';
import { InventorySystem } from './InventorySystem.js';
import { eventBus } from '../core/EventBus.js';
import { soundManager } from '../core/SoundManager.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';

export interface HerbNode {
  id: string;
  itemId: string;
  name: string;
  icon: string;
  pos: THREE.Vector3;
  respawnAt: number; // performance.now()
  mesh: THREE.Group;
}

const HERB_CONFIG_BY_MAP: Record<string, Array<{ itemId: string; x: number; z: number; color: number }>> = {
  map_03_vuon_dia_dang: [
    { itemId: 'linh_thao_tram_nam', x: -8.5, z: 2.0, color: 0x34d399 },
    { itemId: 'linh_thao_tram_nam', x: 9.0, z: -2.0, color: 0x34d399 },
    { itemId: 'tu_tinh_thao', x: -16.0, z: -20.0, color: 0xc084fc },
    { itemId: 'tu_tinh_thao', x: 14.0, z: -24.0, color: 0xc084fc },
  ],
  map_04_han_bang_coc: [
    { itemId: 'bang_tam_lien', x: -11.0, z: -4.0, color: 0x7dd3fc },
    { itemId: 'bang_tam_lien', x: 11.0, z: -4.0, color: 0x7dd3fc },
    { itemId: 'tu_tinh_thao', x: -10.5, z: -23.0, color: 0xc084fc },
    { itemId: 'bang_tam_lien', x: 10.5, z: -23.0, color: 0x7dd3fc },
  ],
  map_05_huyet_ma_son: [
    { itemId: 'tu_tinh_thao', x: -12.0, z: -2.0, color: 0xfb7185 },
    { itemId: 'van_nam_linh_thao', x: 12.0, z: -4.0, color: 0xf97316 },
    { itemId: 'tu_tinh_thao', x: -14.0, z: -22.0, color: 0xfb7185 },
    { itemId: 'van_nam_linh_thao', x: 14.0, z: -22.0, color: 0xf97316 },
  ],
};

const HERB_RESPAWN_MS = 120_000; // 2 phút mọc lại tránh spam
const GATHER_RADIUS = 3.8;

export class HerbGatherSystem {
  public nodes: HerbNode[] = [];
  public nearbyNode: HerbNode | null = null;
  private promptBtn: HTMLButtonElement;

  private stemGeo = new THREE.CylinderGeometry(0.05, 0.09, 0.55, 6);
  private blossomGeo = new THREE.OctahedronGeometry(0.24, 0);
  private ringGeo = new THREE.RingGeometry(0.35, 0.52, 16);

  constructor(private scene: THREE.Scene, private inventory: InventorySystem) {
    const hudRoot = document.getElementById('in-game-hud-root') || document.body;
    this.promptBtn = document.createElement('button');
    this.promptBtn.id = 'herb-gather-prompt';
    this.promptBtn.type = 'button';
    this.promptBtn.className =
      'hidden fixed bottom-24 sm:bottom-32 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-slate-900/92 border border-emerald-400/75 text-emerald-200 font-semibold text-xs sm:text-sm shadow-lg hover:bg-emerald-950/90 transition cursor-pointer flex items-center gap-2 whitespace-nowrap';
    this.promptBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.tryGatherNearby();
    });
    hudRoot.appendChild(this.promptBtn);
  }

  public spawnForMap(mapId: string): void {
    this.clear();
    const list = HERB_CONFIG_BY_MAP[mapId];
    if (!list) return;

    list.forEach((cfg, idx) => {
      const def = ITEM_DATABASE[cfg.itemId];
      if (!def) return;
      const gy = TerrainService.getWalkableSurfaceHeight(cfg.x, cfg.z);
      const y = gy > -50 ? gy : 0;

      const group = new THREE.Group();
      group.position.set(cfg.x, y, cfg.z);

      const stem = new THREE.Mesh(
        this.stemGeo,
        new THREE.MeshBasicMaterial({ color: 0x10b981 })
      );
      stem.position.y = 0.28;
      group.add(stem);

      const blossom = new THREE.Mesh(
        this.blossomGeo,
        new THREE.MeshBasicMaterial({ color: cfg.color })
      );
      blossom.position.y = 0.65;
      group.add(blossom);

      const ring = new THREE.Mesh(
        this.ringGeo,
        new THREE.MeshBasicMaterial({
          color: cfg.color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      group.add(ring);

      this.scene.add(group);
      this.nodes.push({
        id: `herb_${mapId}_${idx}`,
        itemId: cfg.itemId,
        name: def.name,
        icon: def.icon,
        pos: new THREE.Vector3(cfg.x, y, cfg.z),
        respawnAt: 0,
        mesh: group,
      });
    });
  }

  public tryGatherNearby(): boolean {
    if (!this.nearbyNode) return false;
    const node = this.nearbyNode;
    if (performance.now() < node.respawnAt) return false;

    if (!this.inventory.addItem(node.itemId, 1)) {
      eventBus.emit('ui:banner', '⚠️ Túi đồ đã đầy, không thể hái thêm thảo dược!');
      return false;
    }

    node.respawnAt = performance.now() + HERB_RESPAWN_MS;
    node.mesh.visible = false;
    this.nearbyNode = null;
    this.promptBtn.classList.add('hidden');

    soundManager.playSFX('scroll', 0.9);
    eventBus.emit('combat:damage_float', {
      pos: node.pos.clone().add(new THREE.Vector3(0, 1.2, 0)),
      text: `+1 ${node.name}`,
      color: '#34d399',
    });
    eventBus.emit('ui:banner', `🌿 Đã hái: ${node.icon} ${node.name} ×1`);
    eventBus.emit('herb:gathered', { itemId: node.itemId, name: node.name });
    return true;
  }

  public update(playerPos: THREE.Vector3, elapsed: number): void {
    const now = performance.now();
    let best: HerbNode | null = null;
    let bestDist = Infinity;

    for (const node of this.nodes) {
      const ready = now >= node.respawnAt;
      node.mesh.visible = ready;
      if (!ready) continue;

      const blossom = node.mesh.children[1];
      if (blossom) {
        blossom.rotation.y = elapsed * 1.6;
        blossom.position.y = 0.65 + Math.sin(elapsed * 2.5 + node.pos.x) * 0.08;
      }

      const d = Math.hypot(node.pos.x - playerPos.x, node.pos.z - playerPos.z);
      if (d <= GATHER_RADIUS && d < bestDist) {
        best = node;
        bestDist = d;
      }
    }

    if (best !== this.nearbyNode) {
      this.nearbyNode = best;
      if (best) {
        this.promptBtn.textContent = `🌿 [E] Hái ${best.name}`;
        this.promptBtn.classList.remove('hidden');
      } else {
        this.promptBtn.classList.add('hidden');
      }
    }
  }

  public clear(): void {
    for (const n of this.nodes) {
      this.scene.remove(n.mesh);
      n.mesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) m.dispose();
        }
      });
    }
    this.nodes = [];
    this.nearbyNode = null;
    this.promptBtn.classList.add('hidden');
  }
}
