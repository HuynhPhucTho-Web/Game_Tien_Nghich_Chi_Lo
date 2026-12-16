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
  public nearbyChest: ChestEntity | null = null;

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
      m.dispose();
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
    this.nearbyChest = null;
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
    onNearbyChestChanged?: (chest: ChestEntity | null) => void,
    maxViewDistance = 40,
    dt = 1 / 60,
    onMonsterAttackPlayer?: (damage: number, monster: MonsterEntity) => void,
    onFireballLaunch?: (origin: THREE.Vector3, targetPos: THREE.Vector3, damage: number, monster: MonsterEntity, colorHex?: number) => void
  ): void {
    const nowMs = performance.now();
    let closestChest: ChestEntity | null = null;
    let closestChestDist = Infinity;
    for (let i = 0; i < this.chests.length; i++) {
      const ch = this.chests[i];
      ch.update(playerPos, maxViewDistance);
      const isOpened = nowMs < ch.def.openedUntil;
      const distXZ = Math.hypot(playerPos.x - ch.def.x, playerPos.z - ch.def.z);
      if (
        !isOpened &&
        distXZ < 3.6 &&
        Math.abs(playerPos.y - ch.mesh.position.y) < 3.0 &&
        distXZ < closestChestDist
      ) {
        closestChest = ch;
        closestChestDist = distXZ;
      }
    }
    if (closestChest?.def.id !== this.nearbyChest?.def.id) {
      this.nearbyChest = closestChest;
      onNearbyChestChanged?.(closestChest);
    }

    for (let i = 0; i < this.monsters.length; i++) {
      this.monsters[i].update(elapsed, i, playerPos, maxViewDistance, dt, onMonsterAttackPlayer, onFireballLaunch);
    }

    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      npc.update(elapsed, i, playerPos, !!(targetQuestNpcId && targetQuestNpcId === npc.def.id), maxViewDistance);
    }
  }
}
