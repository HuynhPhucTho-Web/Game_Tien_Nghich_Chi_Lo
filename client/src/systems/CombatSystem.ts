import * as THREE from 'three';
import { MonsterEntity } from '../entities/MonsterEntity.js';
import { eventBus } from '../core/EventBus.js';

export interface ActiveVFX {
  type: 'slash' | 'wheel' | 'skysword';
  mesh: THREE.Object3D;
  shock?: THREE.Mesh;
  targetY?: number;
  dir?: THREE.Vector3;
  speed?: number;
  born: number;
  life: number;
  hitDone?: boolean;
  target?: THREE.Vector3;
}

export class CombatSystem {
  public activeVFX: ActiveVFX[] = [];
  public cooldowns: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

  constructor(private scene: THREE.Scene) {}

  public castBasicAttack(playerPos: THREE.Vector3, playerYaw: number, monsters: MonsterEntity[]): void {
    // Đã bỏ toàn bộ mesh hiệu ứng kỹ năng vòng sóng, tập trung vào võ thuật 3D chân thực & mượt mà
    const dir = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
    this.damageNearbyMonsters(playerPos.clone().addScaledVector(dir, 4.2), 5.5, 340, monsters);
  }

  public castSkill(
    slot: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    monsters: MonsterEntity[],
    currentMp: number,
    getWalkableY: (x: number, z: number) => number
  ): { costMp: number; casted: boolean; banner?: string; shieldAdded?: number; healHp?: number } {
    const now = performance.now();
    if (this.cooldowns[slot] > now) return { costMp: 0, casted: false };

    if (slot === 4) {
      this.cooldowns[4] = now + 1200;
      eventBus.emit('player:toggle_flight');
      return { costMp: 0, casted: true };
    }

    const mpCosts: Record<number, number> = { 1: 45, 2: 85, 3: 70 };
    const cost = mpCosts[slot] || 0;
    if (currentMp < cost) {
      return { costMp: 0, casted: false, banner: 'Linh lực (MP) không đủ, hãy tới Tụ Linh Trận hồi phục!' };
    }

    if (slot === 1) {
      // 1: Tuyệt Kỹ Cước Pháp: Huyền Nguyệt Cước (Inside Crescent Kick) - Đã bỏ hiệu ứng mesh gây lag
      this.cooldowns[1] = now + 3200;
      const dir = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
      this.damageNearbyMonsters(playerPos.clone().addScaledVector(dir, 5.2), 6.8, 620, monsters);
      return { costMp: cost, casted: true, banner: '✦ Cước Pháp: Huyền Nguyệt Cước (Crescent Kick)!' };
    } else if (slot === 2) {
      // 2: Vạn Kiếm Quy Tông - Đã bỏ mesh mưa kiếm và sóng xung kích rơi
      this.cooldowns[2] = now + 5500;
      const dir = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
      const target = playerPos.clone().addScaledVector(dir, 7.5);
      const gy = getWalkableY(target.x, target.z);
      target.y = gy > -50 ? gy : playerPos.y;
      this.damageNearbyMonsters(target, 9.5, 980, monsters);
      return { costMp: cost, casted: true, banner: 'Tuyệt Kỹ: Vạn Kiếm Quy Tông!' };
    } else if (slot === 3) {
      // 3: Tụ Linh Hộ Thể
      this.cooldowns[3] = now + 6500;
      this.damageNearbyMonsters(playerPos, 7.0, 480, monsters);
      return {
        costMp: cost,
        casted: true,
        shieldAdded: 280,
        healHp: 320,
        banner: 'Tụ Linh Hộ Thể — +280 Hộ Thân (Shield) & +320 HP!'
      };
    }

    return { costMp: 0, casted: false };
  }

  public damageNearbyMonsters(centerPos: THREE.Vector3, radius: number, baseDmg: number, monsters: MonsterEntity[]): void {
    monsters.forEach(m => {
      if (Math.hypot(m.x - centerPos.x, m.z - centerPos.z) <= radius) {
        const isCrit = Math.random() < 0.38;
        const dmg = Math.round(baseDmg * (isCrit ? 1.8 : (0.92 + Math.random() * 0.2)));
        m.hp = Math.max(0, m.hp - dmg);

        eventBus.emit('combat:damage_float', {
          pos: new THREE.Vector3(m.x, m.y + 2.5, m.z),
          text: isCrit ? `Bạo Kích -${dmg}!` : `-${dmg}`,
          color: isCrit ? '#fb7185' : '#fef08a'
        });

        if (m.hp <= 0) {
          eventBus.emit('combat:monster_killed', m);
          m.hp = m.maxHp;
        }
      }
    });
  }

  public update(dt: number, monsters: MonsterEntity[]): void {
    const now = performance.now();
    for (let i = this.activeVFX.length - 1; i >= 0; i--) {
      const v = this.activeVFX[i];
      const t = (now - v.born) / v.life;
      if (t >= 1) {
        this.scene.remove(v.mesh);
        if (v.shock) this.scene.remove(v.shock);
        this.activeVFX.splice(i, 1);
        continue;
      }
      if (v.type === 'slash') {
        v.mesh.position.addScaledVector(v.dir!, v.speed! * dt);
        (v.mesh as THREE.Mesh).scale.multiplyScalar(1 + dt * 0.9);
      } else if (v.type === 'wheel') {
        v.mesh.position.addScaledVector(v.dir!, v.speed! * dt);
        v.mesh.rotation.y += 15 * dt;
        v.mesh.scale.setScalar(1 + t * 0.95);
      } else if (v.type === 'skysword') {
        const dropT = Math.min(1, t * 2.6);
        v.mesh.position.y = THREE.MathUtils.lerp(v.targetY! + 18, v.targetY! + 1.2, dropT);
        if (dropT >= 1 && !v.hitDone) {
          v.hitDone = true;
          this.damageNearbyMonsters(v.target!, 9.5, 980, monsters);
        }
        if (v.shock) {
          v.shock.scale.setScalar(1 + t * 8.0);
          (v.shock.material as THREE.Material).opacity = (1 - t) * 0.95;
        }
      }
    }
  }
}
