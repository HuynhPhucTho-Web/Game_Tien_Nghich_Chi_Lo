import * as THREE from 'three';
import { MonsterDef } from '../world/contracts/MapTypes.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { AssetManager } from '../resources/AssetManager.js';
import { AssetTextureLibrary } from '../gfx/AssetTextureLibrary.js';
import { NineTailedFoxRig } from './NineTailedFoxRig.js';
import { eventBus } from '../core/EventBus.js';

export class MonsterEntity {
  private static sharedBodyMat: THREE.MeshStandardMaterial | null = null;
  public mesh = new THREE.Group();
  public hp: number;
  public maxHp: number;
  public id: string;
  public name: string;
  public x: number;
  public y: number;
  public z: number;
  public homeX: number;
  public homeZ: number;
  public attackCooldown = 0;
  public aggroRange = 11.5;
  public attackRange = 2.6;
  public moveSpeed = 3.2;
  public attackDamage: number;
  public isDead = false;
  public respawnTimer = 0;
  public isRangedFireball = false;
  public modelType: 'golem' | 'nine_tailed_fox';
  private foxRig: NineTailedFoxRig | null = null;
  private activeSkill: 'none' | 'skill1' | 'skill2' | 'skill3' = 'none';
  private skillTimer = 0;
  private skillNextTick = 0;
  private skillHitDone = false;
  private skillCycleIndex = 0;
  private patrolTargetX = 0;
  private patrolTargetZ = 0;
  private patrolPauseTimer = 0;
  private hasPatrolTarget = false;

  constructor(def: MonsterDef, scene: THREE.Scene) {
    this.id = def.id;
    this.name = def.name;
    this.x = def.x;
    this.homeX = def.x;
    const surfaceY = TerrainService.getWalkableSurfaceHeight(def.x, def.z);
    this.y = surfaceY > -500 ? surfaceY : def.y;
    this.z = def.z;
    this.homeZ = def.z;
    this.hp = def.hp;
    this.maxHp = def.maxHp;
    this.modelType = def.modelType ?? 'golem';
    this.isRangedFireball = this.id.startsWith('trial_golem_');
    if (this.modelType === 'nine_tailed_fox') {
      this.aggroRange = 14.5;
      this.attackRange = 9.5;
      this.moveSpeed = 4.6;
      this.attackDamage = Math.max(55, Math.round(this.maxHp * 0.32));
    } else {
      this.attackDamage = this.isRangedFireball ? 135 : Math.max(45, Math.round(this.maxHp * 0.45));
      if (this.isRangedFireball) {
        this.aggroRange = 15.0;
        this.attackRange = 13.0;
        this.moveSpeed = 2.0;
      }
    }

    this.buildMesh();
    scene.add(this.mesh);
  }

  private buildMesh(): void {
    this.mesh.position.set(this.x, this.y, this.z);

    if (this.modelType === 'nine_tailed_fox') {
      this.foxRig = new NineTailedFoxRig(0.78, 6);
      this.mesh.add(this.foxRig.modelRoot);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.02, 24),
        new THREE.MeshBasicMaterial({
          color: 0x38e8ff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      this.mesh.add(ring);
      return;
    }

    if (!MonsterEntity.sharedBodyMat) {
      const rockPair = AssetTextureLibrary.createDaCo();
      MonsterEntity.sharedBodyMat = new THREE.MeshStandardMaterial({
        color: 0x992b2b,
        map: rockPair.map,
        bumpMap: rockPair.bumpMap,
        bumpScale: 0.05,
        roughness: 0.85,
        metalness: 0.05,
        flatShading: true
      });
    }
    const bodyMat = MonsterEntity.sharedBodyMat;
    const jadePair = AssetTextureLibrary.createNgocBichPair();
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xf28b42,
      map: jadePair.map,
      bumpMap: jadePair.bumpMap,
      bumpScale: 0.025,
      emissive: 0xd95318,
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.08
    });

    const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 0), bodyMat);
    torso.position.y = 1.45;
    torso.scale.set(0.95, 1.4, 0.95);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), coreMat);
    core.position.y = 1.5;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.2, 16),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;

    this.mesh.add(torso, core, ring);

    // GLB hook for custom monster models from Blender
    AssetManager.loadGLB(`/models/${this.id}.glb`).then((glb) => {
      if (glb && glb.children.length > 0 && !(glb instanceof THREE.Mesh)) {
        this.mesh.clear();
        this.mesh.add(glb);
      }
    });
  }

  public kill(respawnSeconds = 8.0): void {
    this.isDead = true;
    this.hp = 0;
    this.respawnTimer = respawnSeconds;
    this.mesh.visible = false;
  }

  public dispose(): void {
    this.foxRig?.dispose();
    this.foxRig = null;
  }

  public update(
    elapsed: number,
    idx: number,
    playerPos?: THREE.Vector3,
    maxViewDistance = 40,
    dt = 1 / 60,
    onAttackPlayer?: (damage: number, monster: MonsterEntity) => void,
    onFireballLaunch?: (origin: THREE.Vector3, targetPos: THREE.Vector3, damage: number, monster: MonsterEntity, colorHex?: number) => void
  ): void {
    if (this.isDead) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.isDead = false;
        this.hp = this.maxHp;
        this.x = this.homeX;
        this.z = this.homeZ;
        const surfaceY = TerrainService.getWalkableSurfaceHeight(this.x, this.z);
        if (surfaceY > -500) this.y = surfaceY;
        this.attackCooldown = 1.2;
        this.mesh.position.set(this.x, this.y, this.z);
        this.mesh.visible = true;
      }
      return;
    }

    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    }

    if (playerPos) {
      const dx = playerPos.x - this.x;
      const dz = playerPos.z - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxViewDistance + 6) {
        if (this.mesh.visible) this.mesh.visible = false;
        return;
      }
      if (!this.mesh.visible) this.mesh.visible = true;

      // Đuổi theo và đánh trả người chơi khi vào tầm aggro (giữ trong bán kính 11m quanh điểm gốc)
      const verticalOk = Math.abs(playerPos.y - this.y) < 4.5;
      if (dist <= this.aggroRange && verticalOk) {
        if (this.foxRig) {
          this.updateNineTailedFoxCombat(playerPos, dist, dx, dz, dt, onAttackPlayer, onFireballLaunch);
          return;
        }

        const stopDist = this.isRangedFireball ? 9.5 : this.attackRange * 0.85;
        if (dist > stopDist) {
          const step = Math.min(dist - stopDist * 0.9, this.moveSpeed * dt);
          const nx = this.x + (dx / dist) * step;
          const nz = this.z + (dz / dist) * step;
          const distHome = Math.hypot(nx - this.homeX, nz - this.homeZ);
          if (distHome <= 11.0) {
            const nextY = TerrainService.getWalkableSurfaceHeight(nx, nz);
            if (nextY > -500) {
              this.x = nx;
              this.z = nz;
              this.y = nextY;
            }
          }
        }

        this.mesh.position.set(this.x, this.y, this.z);
        this.mesh.rotation.y = Math.atan2(dx, dz);

        if (dist <= this.attackRange && this.attackCooldown <= 0) {
          if (this.isRangedFireball && onFireballLaunch) {
            this.attackCooldown = 2.1;
            onFireballLaunch(
              new THREE.Vector3(this.x, this.y + 1.55, this.z),
              playerPos.clone(),
              this.attackDamage,
              this
            );
          } else {
            this.attackCooldown = 1.65;
            onAttackPlayer?.(this.attackDamage, this);
          }
        }
        return;
      }
    }

    if (this.foxRig) {
      this.activeSkill = 'none';
      this.updateNineTailedFoxPatrol(idx, dt);
      return;
    }
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = elapsed * 1.3 + idx;
  }

  private updateNineTailedFoxPatrol(idx: number, dt: number): void {
    const fox = this.foxRig!;
    if (this.patrolPauseTimer > 0) {
      this.patrolPauseTimer -= dt;
      this.mesh.position.set(this.x, this.y, this.z);
      fox.setState('idle');
      fox.update(dt);
      return;
    }

    if (!this.hasPatrolTarget) {
      const angle = Math.random() * Math.PI * 2 + idx * 1.1;
      const radius = 2.0 + Math.random() * 2.2;
      this.patrolTargetX = this.homeX + Math.cos(angle) * radius;
      this.patrolTargetZ = this.homeZ + Math.sin(angle) * radius;
      this.hasPatrolTarget = true;
    }

    const dx = this.patrolTargetX - this.x;
    const dz = this.patrolTargetZ - this.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.35) {
      this.hasPatrolTarget = false;
      this.patrolPauseTimer = 1.2 + Math.random() * 1.6;
      this.mesh.position.set(this.x, this.y, this.z);
      fox.setState('idle');
      fox.update(dt);
      return;
    }

    const walkSpeed = 2.1;
    const step = Math.min(dist, walkSpeed * dt);
    const nx = this.x + (dx / dist) * step;
    const nz = this.z + (dz / dist) * step;
    const nextY = TerrainService.getWalkableSurfaceHeight(nx, nz);
    if (nextY > -500) {
      this.x = nx;
      this.z = nz;
      this.y = nextY;
    } else {
      this.hasPatrolTarget = false;
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = Math.atan2(dx, dz);
    fox.setState('trot');
    fox.update(dt);
  }

  private updateNineTailedFoxCombat(
    playerPos: THREE.Vector3,
    dist: number,
    dx: number,
    dz: number,
    dt: number,
    onAttackPlayer?: (damage: number, monster: MonsterEntity) => void,
    onFireballLaunch?: (origin: THREE.Vector3, targetPos: THREE.Vector3, damage: number, monster: MonsterEntity, colorHex?: number) => void
  ): void {
    const fox = this.foxRig!;

    // Continue executing active multi-stage skill
    if (this.activeSkill !== 'none') {
      this.skillTimer += dt;
      this.mesh.rotation.y = Math.atan2(dx, dz);

      if (this.activeSkill === 'skill1') {
        // Hồ Hỏa Liên Châu: fires 4 cyan spirit fireballs sequentially from tail tips
        if (this.skillNextTick < 4 && this.skillTimer >= 0.2 + this.skillNextTick * 0.25) {
          const tipPos = fox.getTailTipWorldPosition(this.skillNextTick * 2);
          onFireballLaunch?.(tipPos, playerPos.clone(), Math.round(this.attackDamage * 0.65), this, 0x38e8ff);
          this.skillNextTick++;
        }
        if (this.skillTimer >= 1.55) {
          this.activeSkill = 'none';
          this.attackCooldown = 2.2;
        }
      } else if (this.activeSkill === 'skill2') {
        // Cửu Vĩ Linh Trận: AoE shockwave after 0.9s levitation
        if (!this.skillHitDone && this.skillTimer >= 0.92) {
          this.skillHitDone = true;
          if (dist <= 6.8) {
            onAttackPlayer?.(Math.round(this.attackDamage * 1.45), this);
          }
        }
        if (this.skillTimer >= 2.15) {
          this.activeSkill = 'none';
          this.attackCooldown = 2.6;
        }
      } else if (this.activeSkill === 'skill3') {
        // Huyễn Ảnh Băng Phá: rapid dash toward player + burst impact
        if (dist > 1.8) {
          const dashStep = Math.min(dist - 1.5, this.moveSpeed * 2.1 * dt);
          const nx = this.x + (dx / dist) * dashStep;
          const nz = this.z + (dz / dist) * dashStep;
          if (Math.hypot(nx - this.homeX, nz - this.homeZ) <= 13.0) {
            const nextY = TerrainService.getWalkableSurfaceHeight(nx, nz);
            if (nextY > -500) {
              this.x = nx;
              this.z = nz;
              this.y = nextY;
            }
          }
        }
        if (!this.skillHitDone && this.skillTimer >= 0.45 && dist <= 3.6) {
          this.skillHitDone = true;
          onAttackPlayer?.(Math.round(this.attackDamage * 1.25), this);
        }
        if (this.skillTimer >= 1.15) {
          this.activeSkill = 'none';
          this.attackCooldown = 2.0;
        }
      }

      this.mesh.position.set(this.x, this.y, this.z);
      fox.update(dt);
      return;
    }

    // Move closer if outside preferred combat distance
    const stopDist = 3.0;
    let isMoving = false;
    if (dist > stopDist) {
      const step = Math.min(dist - stopDist * 0.85, this.moveSpeed * dt);
      const nx = this.x + (dx / dist) * step;
      const nz = this.z + (dz / dist) * step;
      if (Math.hypot(nx - this.homeX, nz - this.homeZ) <= 12.5) {
        const nextY = TerrainService.getWalkableSurfaceHeight(nx, nz);
        if (nextY > -500) {
          this.x = nx;
          this.z = nz;
          this.y = nextY;
          isMoving = true;
        }
      }
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = Math.atan2(dx, dz);

    // Trigger one of 3 skills based on range & rotation (allow running in before casting)
    if (dist <= this.attackRange && this.attackCooldown <= 0 && (!isMoving || dist <= 6.2)) {
      const skills: ('skill1' | 'skill2' | 'skill3')[] =
        dist > 5.5 ? ['skill1', 'skill3', 'skill1'] : ['skill2', 'skill1', 'skill3'];
      const chosen = skills[this.skillCycleIndex % skills.length];
      this.skillCycleIndex++;
      this.activeSkill = chosen;
      this.skillTimer = 0;
      this.skillNextTick = 0;
      this.skillHitDone = false;
      fox.setState(chosen);
      fox.update(dt);
      const sfxType = chosen === 'skill1' ? 'skill_qi_blast' : chosen === 'skill2' ? 'skill_thunder' : 'flight_whoosh';
      eventBus.emit('audio:play_3d', {
        type: sfxType,
        pos: new THREE.Vector3(this.x, this.y + 1.1, this.z),
      });
      return;
    }

    fox.setState(isMoving ? (dist > 4.5 ? 'gallop' : 'trot') : 'idle');
    fox.update(dt);
  }
}
