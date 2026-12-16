import * as THREE from 'three';
import { MonsterEntity } from '../entities/MonsterEntity.js';
import { eventBus } from '../core/EventBus.js';
import { soundManager } from '../core/SoundManager.js';
import { spatialAudio } from '../core/SpatialAudioManager.js';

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

export interface EnemyProjectile {
  mesh: THREE.Group;
  vel: THREE.Vector3;
  damage: number;
  life: number;
}

export class CombatSystem {
  public activeVFX: ActiveVFX[] = [];
  public enemyProjectiles: EnemyProjectile[] = [];
  public cooldowns: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  private fireballGeo = new THREE.SphereGeometry(0.32, 10, 10);
  private fireballMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
  private fireballHaloGeo = new THREE.SphereGeometry(0.52, 10, 10);
  private fireballHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  constructor(private scene: THREE.Scene) {}

  public castBasicAttack(playerPos: THREE.Vector3, playerYaw: number, monsters: MonsterEntity[]): void {
    soundManager.playSFX('attack_slash', 0.9);
    const dir = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
    this.damageNearbyMonsters(playerPos.clone().addScaledVector(dir, 4.2), 5.5, 90, monsters);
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
      // 1: Tuyệt Kỹ Cước Pháp: Huyền Nguyệt Cước (Inside Crescent Kick)
      this.cooldowns[1] = now + 3200;
      soundManager.playSFX('skill_qi_blast', 0.95);
      const dir = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
      this.damageNearbyMonsters(playerPos.clone().addScaledVector(dir, 5.2), 6.8, 165, monsters);
      return { costMp: cost, casted: true, banner: '✦ Cước Pháp: Huyền Nguyệt Cước (Crescent Kick)!' };
    } else if (slot === 2) {
      // 2: Vạn Kiếm Quy Tông
      this.cooldowns[2] = now + 5500;
      soundManager.playSFX('skill_thunder', 1.0);
      const dir = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
      const target = playerPos.clone().addScaledVector(dir, 7.5);
      const gy = getWalkableY(target.x, target.z);
      target.y = gy > -50 ? gy : playerPos.y;
      this.damageNearbyMonsters(target, 9.5, 240, monsters);
      return { costMp: cost, casted: true, banner: 'Tuyệt Kỹ: Vạn Kiếm Quy Tông!' };
    } else if (slot === 3) {
      // 3: Tụ Linh Hộ Thể
      this.cooldowns[3] = now + 6500;
      soundManager.playSFX('divine_sense', 0.95);
      this.damageNearbyMonsters(playerPos, 7.0, 130, monsters);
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
      if (m.isDead) return;
      if (Math.hypot(m.x - centerPos.x, m.z - centerPos.z) <= radius) {
        const isCrit = Math.random() < 0.32;
        let dmg = Math.round(baseDmg * (isCrit ? 1.55 : (0.92 + Math.random() * 0.18)));
        if (m.modelType === 'nine_tailed_fox') {
          // Cửu Vĩ Hồ có linh khí hộ thể: giảm sát thương nhận vào và giới hạn tối đa 25% HP mỗi đòn
          dmg = Math.max(15, Math.min(Math.round(dmg * 0.55), Math.round(m.maxHp * 0.25)));
        }
        m.hp = Math.max(0, m.hp - dmg);
        spatialAudio.playAt('hit_impact', new THREE.Vector3(m.x, m.y + 1.2, m.z));

        eventBus.emit('combat:damage_float', {
          pos: new THREE.Vector3(m.x, m.y + 2.5, m.z),
          text: isCrit ? `Bạo Kích -${dmg}!` : `-${dmg}`,
          color: isCrit ? '#fb7185' : '#fef08a'
        });

        if (m.hp <= 0) {
          m.kill(8.0);
          spatialAudio.playAt('monster_defeat', new THREE.Vector3(m.x, m.y + 1.2, m.z));
          eventBus.emit('combat:monster_killed', m);
        }
      }
    });
  }

  public spawnEnemyFireball(origin: THREE.Vector3, targetPos: THREE.Vector3, damage: number, colorHex?: number): void {
    const grp = new THREE.Group();
    const coreMat = colorHex
      ? new THREE.MeshBasicMaterial({ color: colorHex })
      : this.fireballMat;
    const haloMat = colorHex
      ? new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending })
      : this.fireballHaloMat;
    const core = new THREE.Mesh(this.fireballGeo, coreMat);
    const halo = new THREE.Mesh(this.fireballHaloGeo, haloMat);
    grp.add(core, halo);
    grp.position.copy(origin);
    this.scene.add(grp);

    const aimTarget = new THREE.Vector3(targetPos.x, targetPos.y + 1.0, targetPos.z);
    const dir = aimTarget.sub(origin).normalize();
    this.enemyProjectiles.push({
      mesh: grp,
      vel: dir.multiplyScalar(11.5),
      damage,
      life: 2.3,
    });
  }

  public updateEnemyProjectiles(
    dt: number,
    playerPos: THREE.Vector3,
    onPlayerHit: (damage: number) => void
  ): void {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this.enemyProjectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.y += 8 * dt;

      const hitXZ = Math.hypot(p.mesh.position.x - playerPos.x, p.mesh.position.z - playerPos.z);
      const hitY = Math.abs(p.mesh.position.y - (playerPos.y + 1.0));
      if (hitXZ < 1.05 && hitY < 1.35) {
        this.scene.remove(p.mesh);
        this.enemyProjectiles.splice(i, 1);
        onPlayerHit(p.damage);
        continue;
      }

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  public clearEnemyProjectiles(): void {
    for (const p of this.enemyProjectiles) {
      this.scene.remove(p.mesh);
    }
    this.enemyProjectiles = [];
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
