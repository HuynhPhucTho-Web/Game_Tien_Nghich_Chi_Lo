import * as THREE from 'three';
import { MonsterEntity } from '../entities/MonsterEntity.js';
import { eventBus } from '../core/EventBus.js';
import { soundManager } from '../core/SoundManager.js';
import { spatialAudio } from '../core/SpatialAudioManager.js';
import type { QuarksVfxSystem } from '../core/QuarksVfxSystem.js';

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

export interface LightBeamProjectile {
  mesh: THREE.Group;
  trailMesh: THREE.Mesh;
  trailPos: THREE.BufferAttribute;
  trailCol: THREE.BufferAttribute;
  trailPts: THREE.Vector3[];
  dir: THREE.Vector3;
  speed: number;
  life: number;
  maxLife: number;
  baseDmg: number;
  critChance: number;
  charge: number;
  hitIds: Set<MonsterEntity>;
  headFlare: THREE.Sprite;
  wispTime: number;
}

export interface SoftSpark {
  mesh: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  life: number;
  baseScale: number;
}

export class CombatSystem {
  public activeVFX: ActiveVFX[] = [];
  public enemyProjectiles: EnemyProjectile[] = [];
  public lightBeams: LightBeamProjectile[] = [];
  public softSparks: SoftSpark[] = [];
  public cooldowns: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  public comboCount = 0;
  public comboTimer = 0;
  public readonly comboWindow = 4.0;
  private softGlowTex: THREE.CanvasTexture | null = null;
  private softRingTex: THREE.CanvasTexture | null = null;
  private quarksVfx: QuarksVfxSystem | null = null;

  public setQuarksVfx(sys: QuarksVfxSystem): void {
    this.quarksVfx = sys;
  }
  private softSpearTex: THREE.CanvasTexture | null = null;
  private crescentSlashTex: THREE.CanvasTexture | null = null;
  private readonly BEAM_TRAIL_SEGS = 24;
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
    soundManager.playSFX('sword', 0.9);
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
      this.cooldowns[4] = now + 3000;
      eventBus.emit('player:toggle_flight');
      return { costMp: 0, casted: true };
    }

    const mpCosts: Record<number, number> = { 1: 100, 2: 180, 3: 160 };
    const cost = mpCosts[slot] || 0;
    if (currentMp < cost) {
      return { costMp: 0, casted: false, banner: `Linh lực (MP) không đủ (cần ${cost} MP), hãy tới Tụ Linh Trận hồi phục!` };
    }

    if (slot === 1) {
      // 1: Tuyệt Kỹ Cước Pháp: Huyền Nguyệt Cước (Inside Crescent Kick)
      this.cooldowns[1] = now + 7000;
      soundManager.playSFX('skill_qi_blast', 0.95);
      const dir = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
      this.damageNearbyMonsters(playerPos.clone().addScaledVector(dir, 5.2), 6.8, 165, monsters);
      return { costMp: cost, casted: true, banner: `✦ Cước Pháp: Huyền Nguyệt Cước (Hao ${cost} MP)!` };
    } else if (slot === 2) {
      // 2: Vạn Kiếm Quy Tông
      this.cooldowns[2] = now + 12000;
      soundManager.playSFX('skill_thunder', 1.0);
      const dir = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
      const target = playerPos.clone().addScaledVector(dir, 7.5);
      const gy = getWalkableY(target.x, target.z);
      target.y = gy > -50 ? gy : playerPos.y;
      this.damageNearbyMonsters(target, 9.5, 240, monsters);
      return { costMp: cost, casted: true, banner: `Tuyệt Kỹ: Vạn Kiếm Quy Tông (Hao ${cost} MP)!` };
    } else if (slot === 3) {
      // 3: Tụ Linh Hộ Thể
      this.cooldowns[3] = now + 14000;
      soundManager.playSFX('divine_sense', 0.95);
      this.damageNearbyMonsters(playerPos, 7.0, 130, monsters);
      return {
        costMp: cost,
        casted: true,
        shieldAdded: 280,
        healHp: 320,
        banner: `Tụ Linh Hộ Thể — +280 Shield & +320 HP (Hao ${cost} MP)!`
      };
    }

    return { costMp: 0, casted: false };
  }

  public getComboBonusMultiplier(): number {
    if (this.comboCount >= 35) return 1.25;
    if (this.comboCount >= 20) return 1.18;
    if (this.comboCount >= 10) return 1.10;
    if (this.comboCount >= 5) return 1.05;
    return 1.0;
  }

  private registerComboHit(isCrit: boolean): number {
    this.comboCount++;
    this.comboTimer = this.comboWindow;
    const bonusPct = Math.round((this.getComboBonusMultiplier() - 1) * 100);
    eventBus.emit('combat:combo_updated', {
      combo: this.comboCount,
      timer: this.comboTimer,
      maxTimer: this.comboWindow,
      bonusPct,
      isCrit,
    });
    eventBus.emit('combat:hit_feedback', { isCrit, combo: this.comboCount });
    return this.getComboBonusMultiplier();
  }

  private getMonsterRespawnSeconds(m: MonsterEntity): number {
    if (m.id === 'blood_golem_boss') return 240.0;       // Boss Huyết Ma: 4 phút
    if (m.id.startsWith('blood_')) return 100.0;         // Ma thú: 1 phút 40 giây
    if (m.id === 'ice_golem_boss') return 180.0;         // Boss Hàn Băng: 3 phút
    if (m.id.startsWith('ice_')) return 90.0;            // Băng Hồ: 1 phút 30 giây
    if (m.modelType === 'nine_tailed_fox') return 180.0; // Boss: 3 phút
    if (m.id.startsWith('eden_beast_')) return 90.0;     // Thú rừng: 1 phút 30 giây
    return 60.0;                                         // Quái thường / Khôi lỗi: 1 phút
  }

  public damageNearbyMonsters(centerPos: THREE.Vector3, radius: number, baseDmg: number, monsters: MonsterEntity[]): void {
    monsters.forEach(m => {
      if (m.isDead) return;
      if (Math.hypot(m.x - centerPos.x, m.z - centerPos.z) <= radius) {
        const isCrit = Math.random() < 0.32;
        const comboMult = this.registerComboHit(isCrit);
        let dmg = Math.round(baseDmg * comboMult * (isCrit ? 1.65 : (0.92 + Math.random() * 0.18)));
        if (m.modelType === 'nine_tailed_fox') {
          // Cửu Vĩ Hồ có linh khí hộ thể: giảm sát thương nhận vào và giới hạn tối đa 25% HP mỗi đòn
          dmg = Math.max(15, Math.min(Math.round(dmg * 0.55), Math.round(m.maxHp * 0.25)));
        }
        m.hp = Math.max(0, m.hp - dmg);
        spatialAudio.playAt('hit_impact', new THREE.Vector3(m.x, m.y + 1.2, m.z));

        eventBus.emit('combat:damage_float', {
          pos: new THREE.Vector3(m.x, m.y + 2.5, m.z),
          text: isCrit ? `BẠO! -${dmg}` : `-${dmg}`,
          color: isCrit ? '#fbbf24' : '#ffffff'
        });

        if (m.hp <= 0) {
          m.kill(this.getMonsterRespawnSeconds(m));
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

  private ensureSoftTextures(): void {
    if (this.softGlowTex && this.softRingTex && this.softSpearTex) return;
    // Soft circular radial glow (zero hard edge)
    const gc = document.createElement('canvas');
    gc.width = 128; gc.height = 128;
    const gctx = gc.getContext('2d')!;
    const gg = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    gg.addColorStop(0.0, 'rgba(255,255,255,1)');
    gg.addColorStop(0.22, 'rgba(254,240,138,0.92)');
    gg.addColorStop(0.52, 'rgba(251,113,133,0.48)');
    gg.addColorStop(0.82, 'rgba(225,29,72,0.12)');
    gg.addColorStop(1.0, 'rgba(225,29,72,0)');
    gctx.fillStyle = gg;
    gctx.fillRect(0, 0, 128, 128);
    this.softGlowTex = new THREE.CanvasTexture(gc);

    // Feathered shockwave ring
    const rc = document.createElement('canvas');
    rc.width = 128; rc.height = 128;
    const rctx = rc.getContext('2d')!;
    const rg = rctx.createRadialGradient(64, 64, 26, 64, 64, 62);
    rg.addColorStop(0.0, 'rgba(251,113,133,0)');
    rg.addColorStop(0.45, 'rgba(254,240,138,0.18)');
    rg.addColorStop(0.68, 'rgba(255,241,242,0.92)');
    rg.addColorStop(0.82, 'rgba(251,113,133,0.55)');
    rg.addColorStop(1.0, 'rgba(225,29,72,0)');
    rctx.fillStyle = rg;
    rctx.fillRect(0, 0, 128, 128);
    this.softRingTex = new THREE.CanvasTexture(rc);

    // Tapered glowing spear/arrow sprite (horizontal length, soft feathered all around)
    const sc = document.createElement('canvas');
    sc.width = 256; sc.height = 64;
    const sctx = sc.getContext('2d')!;
    const sg = sctx.createLinearGradient(0, 32, 256, 32);
    sg.addColorStop(0.0, 'rgba(251,113,133,0)');
    sg.addColorStop(0.35, 'rgba(251,113,133,0.65)');
    sg.addColorStop(0.75, 'rgba(254,240,138,0.95)');
    sg.addColorStop(0.92, 'rgba(255,255,255,1)');
    sg.addColorStop(1.0, 'rgba(255,255,255,0)');
    sctx.fillStyle = sg;
    sctx.beginPath();
    sctx.moveTo(0, 32);
    sctx.quadraticCurveTo(170, 4, 256, 32);
    sctx.quadraticCurveTo(170, 60, 0, 32);
    sctx.closePath();
    sctx.fill();
    this.softSpearTex = new THREE.CanvasTexture(sc);

    // Lưỡi liềm kiếm khí cong sắc bén (mép ngoài trắng vàng chói, trong đỏ hồng loang mờ tự nhiên)
    const cc = document.createElement('canvas');
    cc.width = 256; cc.height = 256;
    const cctx = cc.getContext('2d')!;
    cctx.clearRect(0, 0, 256, 256);

    // Glow đỏ hồng rộng phía sau lưỡi liềm
    cctx.save();
    cctx.beginPath();
    cctx.arc(110, 128, 108, -Math.PI * 0.44, Math.PI * 0.44, false);
    cctx.arc(62, 128, 128, Math.PI * 0.36, -Math.PI * 0.36, true);
    cctx.closePath();
    const outerGrad = cctx.createRadialGradient(135, 128, 52, 120, 128, 118);
    outerGrad.addColorStop(0.0, 'rgba(225, 29, 72, 0.0)');
    outerGrad.addColorStop(0.45, 'rgba(251, 113, 133, 0.65)');
    outerGrad.addColorStop(0.82, 'rgba(254, 240, 138, 0.96)');
    outerGrad.addColorStop(0.95, 'rgba(255, 255, 255, 1.0)');
    outerGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    cctx.fillStyle = outerGrad;
    cctx.fill();
    cctx.restore();

    // Đường mép chém trắng vàng cực sắc ngay rìa ngoài lưỡi liềm
    cctx.save();
    cctx.beginPath();
    cctx.arc(110, 128, 106, -Math.PI * 0.42, Math.PI * 0.42, false);
    cctx.strokeStyle = 'rgba(255, 251, 235, 0.98)';
    cctx.lineWidth = 7;
    cctx.lineCap = 'round';
    cctx.shadowColor = '#fb7185';
    cctx.shadowBlur = 14;
    cctx.stroke();
    cctx.restore();

    this.crescentSlashTex = new THREE.CanvasTexture(cc);
  }

  private spawnSoftBurst(pos: THREE.Vector3, dir: THREE.Vector3, count: number, maxRadius: number, colorHex: number): void {
    this.ensureSoftTextures();
    const ringMat = new THREE.MeshBasicMaterial({
      map: this.softRingTex,
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(maxRadius, maxRadius), ringMat);
    ring.position.copy(pos);
    ring.lookAt(pos.clone().add(dir));
    this.scene.add(ring);
    this.activeVFX.push({
      type: 'slash',
      mesh: ring,
      dir: new THREE.Vector3(0, 0, 0),
      speed: 0,
      born: performance.now(),
      life: 360,
    });

    for (let i = 0; i < count; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.softGlowTex,
          color: i % 2 === 0 ? 0xfef08a : 0xfb7185,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sp.position.copy(pos);
      const baseScale = 0.16 + Math.random() * 0.24;
      sp.scale.setScalar(baseScale);
      this.scene.add(sp);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(3.5 + Math.random() * 6.5);
      this.softSparks.push({ mesh: sp, vel: v, age: 0, life: 0.35 + Math.random() * 0.28, baseScale });
    }
  }

  /**
   * Phóng tia phép đánh thường của Nữ Kiếm Khách (từ lòng bàn tay phải theo hướng nhân vật chỉ)
   */
  public spawnMagicAttackBolt(
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    _monsters: MonsterEntity[],
    baseDmg = 95
  ): void {
    this.ensureSoftTextures();
    const dir = forwardDir.clone().normalize();
    const grp = new THREE.Group();
    grp.position.copy(origin);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);

    const boltMat = new THREE.MeshBasicMaterial({
      map: this.softSpearTex,
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const b1 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), boltMat);
    b1.position.x = -0.45;
    const b2 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), boltMat);
    b2.rotation.x = Math.PI * 0.5;
    b2.position.x = -0.45;

    const headFlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.softGlowTex,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    headFlare.scale.set(0.75, 0.75, 1);
    headFlare.position.x = 0.22;

    grp.add(b1, b2, headFlare);
    this.scene.add(grp);

    // Dải lụa năng lượng 3D kéo dài phía sau tia phép (vertex colors)
    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(this.BEAM_TRAIL_SEGS * 2 * 3);
    const colArr = new Float32Array(this.BEAM_TRAIL_SEGS * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < this.BEAM_TRAIL_SEGS - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const trailPos = new THREE.BufferAttribute(posArr, 3);
    const trailCol = new THREE.BufferAttribute(colArr, 3);
    geo.setAttribute('position', trailPos);
    geo.setAttribute('color', trailCol);
    geo.setIndex(indices);
    const trailMesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    trailMesh.frustumCulled = false;
    this.scene.add(trailMesh);

    const trailPts = Array.from({ length: this.BEAM_TRAIL_SEGS }, () => origin.clone());
    this.spawnSoftBurst(origin, dir, 6, 1.35, 0x67e8f9);

    this.lightBeams.push({
      mesh: grp,
      trailMesh,
      trailPos,
      trailCol,
      trailPts,
      dir,
      speed: 28.0,
      life: 0.45,
      maxLife: 0.45,
      baseDmg,
      critChance: 0.18,
      charge: 0.25,
      hitIds: new Set<MonsterEntity>(),
      headFlare,
      wispTime: 0,
    });
  }

  /**
   * Phóng luồng ánh sáng phép thuật mềm mại "Xích Quang Tiễn" (Skill 1 riêng cho Nữ Kiếm Khách)
   * Gồm mũi tiễn quang mềm không viền + vệt lụa năng lượng 3D kéo dài tan biến dần + hạt sáng!
   */
  public spawnLightBeamProjectile(
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    monsters: MonsterEntity[],
    baseDmg = 215,
    charge = 0.5
  ): void {
    this.ensureSoftTextures();
    const c = THREE.MathUtils.clamp(charge, 0, 1);
    const beamScale = THREE.MathUtils.lerp(0.95, 1.85, c);
    const beamSpeed = THREE.MathUtils.lerp(38.0, 62.0, c);
    const critChance = THREE.MathUtils.lerp(0.28, 0.65, c);
    const dir = forwardDir.clone().normalize();
    // Bay THẲNG TUYỆT ĐỐI theo hướng từ đầu mũi tên -> điểm tâm ngắm (không bẻ hướng tự bám làm lệch khỏi tâm!)

    const grp = new THREE.Group();
    grp.position.copy(origin);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);

    // 2 mặt phẳng giao chữ thập tạo mũi tiễn ánh sáng 3D mềm mịn, không lộ cạnh cứng
    const spearMat = new THREE.MeshBasicMaterial({
      map: this.softSpearTex,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const planeH = new THREE.Mesh(new THREE.PlaneGeometry(3.2 * beamScale, 0.72 * beamScale), spearMat);
    planeH.position.x = -0.9 * beamScale;
    const planeV = new THREE.Mesh(new THREE.PlaneGeometry(3.2 * beamScale, 0.72 * beamScale), spearMat);
    planeV.rotation.x = Math.PI * 0.5;
    planeV.position.x = -0.9 * beamScale;

    const headFlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.softGlowTex,
        color: c >= 0.9 ? 0xfef08a : 0xfff7ed,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    headFlare.scale.set(1.15 * beamScale, 1.15 * beamScale, 1);
    headFlare.position.x = 0.25 * beamScale;

    grp.add(planeH, planeV, headFlare);
    this.scene.add(grp);

    // Dải lụa năng lượng 3D uốn mềm kéo dài phía sau mũi tiễn ánh sáng
    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(this.BEAM_TRAIL_SEGS * 2 * 3);
    const colArr = new Float32Array(this.BEAM_TRAIL_SEGS * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < this.BEAM_TRAIL_SEGS - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const trailPos = new THREE.BufferAttribute(posArr, 3);
    const trailCol = new THREE.BufferAttribute(colArr, 3);
    geo.setAttribute('position', trailPos);
    geo.setAttribute('color', trailCol);
    geo.setIndex(indices);
    const trailMesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    trailMesh.frustumCulled = false;
    this.scene.add(trailMesh);

    const trailPts = Array.from({ length: this.BEAM_TRAIL_SEGS }, () => origin.clone());

    // Hiệu ứng bung sáng mềm tại đầu mũi tên lúc rời tay (tỉ lệ theo lực tụ)
    this.spawnSoftBurst(origin, dir, Math.round(5 + c * 9), 0.95 + c * 1.1, c >= 0.9 ? 0xfde68a : 0xfda4af);

    this.lightBeams.push({
      mesh: grp,
      trailMesh,
      trailPos,
      trailCol,
      trailPts,
      dir,
      speed: beamSpeed,
      life: 0.85,
      maxLife: 0.85,
      baseDmg,
      critChance,
      charge: c,
      hitIds: new Set(),
      headFlare,
      wispTime: 0,
    });
  }

  /**
   * Phóng lưỡi liềm kiếm khí cong bay ra trước khi Nữ Kiếm Khách chém Kiếm Trảm Liên Hoàn (Skill 2)
   */
  public spawnSwordSlashWave(
    origin: THREE.Vector3,
    playerYaw: number,
    tiltRad = 0.25,
    scale = 1.0,
    baseDmg = 115,
    monsters: MonsterEntity[] = [],
    isFinisher = false
  ): void {
    this.ensureSoftTextures();
    const dir = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw)).normalize();
    const spawnPos = origin.clone().addScaledVector(dir, 0.85);

    const grp = new THREE.Group();
    grp.position.copy(spawnPos);
    grp.rotation.order = 'YXZ';
    // Đặt trục +Z của grp hướng thẳng theo hướng chém (dir), sau đó xoay roll quanh trục Z (hướng bay):
    // - tiltRad = 0      -> lưỡi liềm nằm NGANG PHẲNG (đường vàng)
    // - tiltRad = -0.58  -> lưỡi liềm chéo từ dưới-trái lên trên-phải (đường đỏ)
    grp.rotation.y = playerYaw;
    grp.rotation.z = tiltRad;

    const mainColor = isFinisher ? 0xfb7185 : 0xfef08a;
    const mainMat = new THREE.MeshBasicMaterial({
      map: this.crescentSlashTex,
      color: mainColor,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mainBlade = new THREE.Mesh(new THREE.PlaneGeometry(2.75 * scale, 2.55 * scale), mainMat);
    // Đặt texture lưỡi liềm nằm phẳng trong mặt XZ, mép cong sắc (+X texture) xoay về phía trước (+Z)
    mainBlade.rotation.order = 'YXZ';
    mainBlade.rotation.x = -Math.PI * 0.5;
    mainBlade.rotation.y = -Math.PI * 0.5;

    const subMat = new THREE.MeshBasicMaterial({
      map: this.crescentSlashTex,
      color: isFinisher ? 0xfef08a : 0xfff7ed,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const subBlade = new THREE.Mesh(new THREE.PlaneGeometry(3.05 * scale, 2.85 * scale), subMat);
    subBlade.rotation.order = 'YXZ';
    subBlade.rotation.x = -Math.PI * 0.5 + 0.08;
    subBlade.rotation.y = -Math.PI * 0.5;
    subBlade.position.y = -0.04;

    // Quầng sáng mềm bao quanh lưỡi liềm giúp kiếm khí hòa vào không gian (không cứng cạnh)
    const haloMat = new THREE.SpriteMaterial({
      map: this.softGlowTex,
      color: mainColor,
      transparent: true,
      opacity: isFinisher ? 0.52 : 0.40,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.set(3.4 * scale, 1.8 * scale, 1);
    halo.position.z = 0.2;

    grp.add(mainBlade, subBlade, halo);
    this.scene.add(grp);

    if (this.quarksVfx) {
      this.quarksVfx.spawnSlashArcBurst(spawnPos, dir, tiltRad, mainColor, isFinisher);
    }

    this.activeVFX.push({
      type: 'slash',
      mesh: grp,
      dir,
      speed: isFinisher ? 8.0 : 6.8,
      born: performance.now(),
      life: isFinisher ? 1550 : 1350,
    });

    soundManager.playSFX('sword', isFinisher ? 1.0 : 0.88);
    this.damageNearbyMonsters(origin.clone().addScaledVector(dir, 5.2), 5.6 * scale, baseDmg, monsters);
  }

  public clearEnemyProjectiles(): void {
    for (const p of this.enemyProjectiles) {
      this.scene.remove(p.mesh);
    }
    this.enemyProjectiles = [];
  }

  public update(dt: number, monsters: MonsterEntity[]): void {
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0 && this.comboCount > 0) {
        this.comboCount = 0;
        eventBus.emit('combat:combo_updated', {
          combo: 0,
          timer: 0,
          maxTimer: this.comboWindow,
          bonusPct: 0,
          isCrit: false,
        });
      } else {
        eventBus.emit('combat:combo_tick', {
          combo: this.comboCount,
          timer: this.comboTimer,
          maxTimer: this.comboWindow,
        });
      }
    }
    const now = performance.now();
    // Cập nhật hạt sáng bung nở mềm
    for (let i = this.softSparks.length - 1; i >= 0; i--) {
      const sp = this.softSparks[i];
      sp.age += dt;
      if (sp.age >= sp.life) {
        this.scene.remove(sp.mesh);
        this.softSparks.splice(i, 1);
        continue;
      }
      const f = 1 - sp.age / sp.life;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.vel.multiplyScalar(Math.exp(-4.5 * dt));
      sp.mesh.scale.setScalar(sp.baseScale * (0.4 + f * 0.9));
      (sp.mesh.material as THREE.SpriteMaterial).opacity = f * f;
    }

    // Cập nhật luồng ánh sáng phép thuật mềm mại (Xích Quang Tiễn) của Nữ Kiếm Khách
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = this.lightBeams.length - 1; i >= 0; i--) {
      const b = this.lightBeams[i];
      b.life -= dt;
      b.wispTime += dt;
      b.mesh.position.addScaledVector(b.dir, b.speed * dt);
      const lifeRatio = THREE.MathUtils.clamp(b.life / b.maxLife, 0, 1);
      b.headFlare.scale.setScalar(1.0 + Math.sin(b.wispTime * 36) * 0.16);

      // Cập nhật dải lụa năng lượng 3D uốn lượn mềm sau đuôi mũi tiễn
      for (let k = this.BEAM_TRAIL_SEGS - 1; k >= 1; k--) {
        b.trailPts[k].copy(b.trailPts[k - 1]);
      }
      b.trailPts[0].copy(b.mesh.position);
      const side = new THREE.Vector3().crossVectors(b.dir, up);
      if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
      else side.normalize();

      const pArr = b.trailPos.array as Float32Array;
      const cArr = b.trailCol.array as Float32Array;
      for (let k = 0; k < this.BEAM_TRAIL_SEGS; k++) {
        const pt = b.trailPts[k];
        const t = k / (this.BEAM_TRAIL_SEGS - 1);
        const w = (0.18 + b.charge * 0.20) * Math.pow(1 - t, 1.35) * Math.min(1, lifeRatio * 2.5);
        const wave = Math.sin(b.wispTime * 22 - k * 0.55) * 0.11 * Math.sin(t * Math.PI);
        const cx = pt.x + side.x * wave;
        const cy = pt.y + Math.cos(b.wispTime * 19 - k * 0.45) * 0.08 * Math.sin(t * Math.PI);
        const cz = pt.z + side.z * wave;
        const vi = k * 2 * 3;
        pArr[vi] = cx - side.x * w;     pArr[vi + 1] = cy - side.y * w;     pArr[vi + 2] = cz - side.z * w;
        pArr[vi + 3] = cx + side.x * w; pArr[vi + 4] = cy + side.y * w; pArr[vi + 5] = cz + side.z * w;
        const fade = Math.pow(1 - t, 1.75) * Math.min(1, lifeRatio * 2.0);
        const cr = (1.0 - t * 0.04) * fade;
        const cg = (0.94 - t * 0.55) * fade;
        const cb = (0.78 - t * 0.22) * fade;
        cArr[vi] = cr; cArr[vi + 1] = cg; cArr[vi + 2] = cb;
        cArr[vi + 3] = cr; cArr[vi + 4] = cg; cArr[vi + 5] = cb;
      }
      b.trailPos.needsUpdate = true;
      b.trailCol.needsUpdate = true;

      // Rơi vài hạt lấp lánh nhẹ dọc đường bay
      if (Math.random() < 0.65 && this.softGlowTex) {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.softGlowTex,
            color: Math.random() < 0.5 ? 0xfde68a : 0xfb7185,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        sp.position.copy(b.mesh.position);
        const sc = 0.14 + Math.random() * 0.16;
        sp.scale.setScalar(sc);
        this.scene.add(sp);
        this.softSparks.push({
          mesh: sp,
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.4),
          age: 0,
          life: 0.26 + Math.random() * 0.22,
          baseScale: sc,
        });
      }

      // Kiểm tra va chạm sát thương phép theo không gian 3D (hỗ trợ bắn từ trên không xuống!)
      for (const m of monsters) {
        if (m.isDead || !m.mesh.visible || b.hitIds.has(m)) continue;
        const dx = b.mesh.position.x - m.x;
        const dz = b.mesh.position.z - m.z;
        const dy = b.mesh.position.y - (m.y + 1.15);
        if (dx * dx + dz * dz <= (2.0 + b.charge * 0.9) ** 2 && Math.abs(dy) <= 2.6 + b.charge * 0.5) {
          b.hitIds.add(m);
          const isCrit = Math.random() < b.critChance;
          let dmg = Math.round(b.baseDmg * (isCrit ? 1.65 : 0.94 + Math.random() * 0.16));
          if (m.modelType === 'nine_tailed_fox') {
            dmg = Math.max(20, Math.min(Math.round(dmg * 0.6), Math.round(m.maxHp * 0.25)));
          }
          m.hp = Math.max(0, m.hp - dmg);
          const hitPos = new THREE.Vector3(m.x, m.y + 1.35, m.z);
          spatialAudio.playAt('hit_impact', hitPos);

          this.spawnSoftBurst(
            hitPos,
            b.dir.clone().negate(),
            Math.round(7 + b.charge * 10),
            (isCrit ? 2.1 : 1.55) + b.charge * 0.95,
            isCrit || b.charge >= 0.9 ? 0xfde68a : 0xfb7185
          );
          if (this.quarksVfx) {
            this.quarksVfx.spawnHitBurst(
              hitPos,
              b.dir.clone().negate(),
              isCrit || b.charge >= 0.9 ? 0xfde68a : 0x67e8f9
            );
          }

          this.registerComboHit(isCrit);
          eventBus.emit('combat:damage_float', {
            pos: new THREE.Vector3(m.x, m.y + 2.6, m.z),
            text: isCrit ? `Quang Bạo! -${dmg}` : `-${dmg}`,
            color: isCrit ? '#fde047' : '#fda4af',
          });

          if (m.hp <= 0) {
            m.kill(this.getMonsterRespawnSeconds(m));
            spatialAudio.playAt('monster_defeat', hitPos);
            eventBus.emit('combat:monster_killed', m);
          }
        }
      }

      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.scene.remove(b.trailMesh);
        this.lightBeams.splice(i, 1);
      }
    }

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
        const s = 1 + t * 0.42;
        v.mesh.scale.setScalar(s);
        v.mesh.traverse((child) => {
          const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
          if (mat && mat.transparent) {
            mat.opacity = Math.max(0, (1 - t) * (1 - t * 0.35));
          }
        });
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
