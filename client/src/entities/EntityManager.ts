import * as THREE from 'three';
import { ChestEntity } from './ChestEntity.js';
import { MonsterEntity } from './MonsterEntity.js';
import { NPCEntity } from './NPCEntity.js';
import { IMapDefinition } from '../world/contracts/MapTypes.js';

export interface CircleObstacle {
  x: number;
  y?: number;
  z: number;
  r: number;
}

/**
 * Manages active NPCs, Monsters, and Chests for the currently loaded map,
 * handling clean spawn/despawn across map transitions and distance-based updates.
 */
export class EntityManager {
  public monsters: MonsterEntity[] = [];
  public npcs: NPCEntity[] = [];
  public chests: ChestEntity[] = [];

  constructor(private scene: THREE.Scene) {}

  public spawnForMap(mapDef: IMapDefinition): void {
    this.clearMapEntities();

    for (const m of mapDef.monsters) {
      this.monsters.push(new MonsterEntity(m, this.scene));
    }
    for (const n of mapDef.npcs) {
      this.npcs.push(new NPCEntity(n, this.scene));
    }
    for (const c of mapDef.chests) {
      this.chests.push(new ChestEntity({ ...c, openedUntil: 0 }, this.scene));
    }
  }

  public clearMapEntities(): void {
    for (const m of this.monsters) {
      this.scene.remove(m.mesh);
    }
    this.monsters = [];

    for (const n of this.npcs) {
      this.scene.remove(n.mesh);
    }
    this.npcs = [];

    for (const c of this.chests) {
      this.scene.remove(c.mesh);
    }
    this.chests = [];
  }

  public getObstacleCircles(): CircleObstacle[] {
    const obstacles: CircleObstacle[] = [];
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      obstacles.push({ x: npc.def.x, y: npc.baseY, z: npc.def.z, r: 0.75 });
    }
    for (let i = 0; i < this.chests.length; i++) {
      const ch = this.chests[i];
      obstacles.push({ x: ch.def.x, y: ch.mesh.position.y, z: ch.def.z, r: 0.7 });
    }
    return obstacles;
  }

  public update(
    elapsed: number,
    playerPos: THREE.Vector3,
    targetQuestNpcId?: string | null,
    onChestOpened?: (chest: ChestEntity) => void,
    maxViewDistance = 40
  ): void {
    const nowMs = performance.now();
    for (let i = 0; i < this.chests.length; i++) {
      const ch = this.chests[i];
      ch.update(playerPos, maxViewDistance);
      const isOpened = nowMs < ch.def.openedUntil;
      if (
        !isOpened &&
        Math.hypot(playerPos.x - ch.def.x, playerPos.z - ch.def.z) < 2.9 &&
        Math.abs(playerPos.y - ch.mesh.position.y) < 3.0
      ) {
        ch.def.openedUntil = nowMs + 30000;
        onChestOpened?.(ch);
      }
    }

    for (let i = 0; i < this.monsters.length; i++) {
      this.monsters[i].update(elapsed, i, playerPos, maxViewDistance);
    }

    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      npc.update(elapsed, i, playerPos, !!(targetQuestNpcId && targetQuestNpcId === npc.def.id), maxViewDistance);
    }
  }
}
