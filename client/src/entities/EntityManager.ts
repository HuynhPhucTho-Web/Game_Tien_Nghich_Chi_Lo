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
  public nearbyNpc: NPCEntity | null = null;

  constructor(private scene: THREE.Scene) {}

  public spawnForMap(mapDef: IMapDefinition): void {
    this.clearMapEntities();

    // Thu thập danh sách mesh đi được & cập nhật matrixWorld đúng 1 lần duy nhất cho toàn bộ NPC
    let walkableMeshes: THREE.Object3D[] | undefined;
    if (mapDef.npcs.length > 0) {
      walkableMeshes = [];
      this.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && obj.visible && (obj.userData.isWalkable === true || obj.userData.isStairRamp === true)) {
          walkableMeshes!.push(obj);
        }
      });
      if (walkableMeshes.length > 0) {
        this.scene.updateMatrixWorld(true);
      }
    }

    for (const m of mapDef.monsters) {
      this.monsters.push(new MonsterEntity(m, this.scene));
    }
    for (const n of mapDef.npcs) {
      this.npcs.push(new NPCEntity(n, this.scene, walkableMeshes));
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
      n.dispose();
      this.scene.remove(n.mesh);
    }
    this.npcs = [];

    for (const c of this.chests) {
      this.scene.remove(c.mesh);
    }
    this.chests = [];
    this.nearbyChest = null;
    this.nearbyNpc = null;
  }

  public getObstacleCircles(): CircleObstacle[] {
    const obstacles: CircleObstacle[] = [];
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      obstacles.push({ x: npc.mesh.position.x, y: npc.baseY, z: npc.mesh.position.z, r: 0.75 });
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
    onFireballLaunch?: (origin: THREE.Vector3, targetPos: THREE.Vector3, damage: number, monster: MonsterEntity, colorHex?: number) => void,
    onNearbyNpcChanged?: (npc: NPCEntity | null) => void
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

    let closestNpc: NPCEntity | null = null;
    let closestNpcDist = Infinity;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      npc.update(elapsed, i, playerPos, !!(targetQuestNpcId && targetQuestNpcId === npc.def.id), maxViewDistance, dt);
      const distXZ = Math.hypot(playerPos.x - npc.mesh.position.x, playerPos.z - npc.mesh.position.z);
      if (
        distXZ <= 5.5 &&
        Math.abs(playerPos.y - npc.baseY) <= 3.5 &&
        distXZ < closestNpcDist
      ) {
        closestNpc = npc;
        closestNpcDist = distXZ;
      }
    }
    if (closestNpc?.def.id !== this.nearbyNpc?.def.id) {
      this.nearbyNpc = closestNpc;
      onNearbyNpcChanged?.(closestNpc);
    }
  }
}
