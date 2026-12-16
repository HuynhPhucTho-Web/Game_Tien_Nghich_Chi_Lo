import * as THREE from 'three';
import { REALM_CATALOG, INITIAL_TECHNIQUES, RealmDef, TechniqueDef } from '../data/cultivationData.js';
import { eventBus } from '../core/EventBus.js';

export class CultivationSystem {
  public realmIndex = 0;
  public tuViExp = 250;
  public comprehension = 10;
  public breakthroughReady = false;

  public baseHp = 690;
  public hp = 1380;
  public maxHp = 1380;
  public mp = 1000;
  public maxMp = 1000;
  public shield = 260;
  public maxShield = 600;

  public ancientGodStars = 1;
  public lifespanRemaining = 88;
  public lifespanMax = 100;
  public karmaScore = 10;

  public atk = 125;
  public matk = 155;
  public def = 45;
  public res = 40;
  public vit = 20;
  public agi = 18;
  public divineSenseRange = 85;

  public techniques: TechniqueDef[] = [...INITIAL_TECHNIQUES];
  private isBreakingThrough = false;

  constructor(private scene: THREE.Scene) {
    this.recalculateStats(true);
  }

  public recalculateStats(healFull = false): void {
    const r = REALM_CATALOG[this.realmIndex];
    const totalVit = this.vit + this.ancientGodStars * 12;
    // GDD Formula: MaxHP = BaseHP * RealmMultiplier * (1 + VIT * 0.05)
    const newMaxHp = Math.round(this.baseHp * r.mult * (1 + totalVit * 0.05));
    const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
    this.maxHp = newMaxHp;
    this.hp = healFull ? newMaxHp : Math.min(newMaxHp, Math.max(1, Math.round(newMaxHp * ratio)));

    this.lifespanMax = r.lifespan + this.ancientGodStars * 50;
    this.atk = Math.round(95 * r.mult + this.ancientGodStars * 35);
    this.matk = Math.round(120 * r.mult);
    this.def = Math.round(30 * r.mult + this.ancientGodStars * 25);
    this.res = Math.round(28 * r.mult + this.ancientGodStars * 15);
    this.divineSenseRange = Math.round(75 + this.realmIndex * 22);

    if (this.realmIndex < REALM_CATALOG.length - 1 && this.tuViExp >= r.expReq) {
      this.tuViExp = r.expReq;
      this.breakthroughReady = true;
    } else {
      this.breakthroughReady = false;
    }

    eventBus.emit('cultivation:stats_changed');
  }

  public takeDamage(rawDamage: number): { actualDmg: number; isDead: boolean } {
    const mitigated = Math.max(10, Math.round(rawDamage - this.def * 0.12));
    let remaining = mitigated;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      this.hp = Math.max(0, this.hp - remaining);
    }
    return { actualDmg: mitigated, isDead: this.hp <= 0 };
  }

  public gainExp(expDelta: number, compDelta = 0, playerPos?: THREE.Vector3): void {
    const r = REALM_CATALOG[this.realmIndex];
    this.tuViExp = Math.max(0, Math.min(r.expReq, this.tuViExp + expDelta));
    this.comprehension = Math.max(0, this.comprehension + compDelta);

    if (this.tuViExp >= r.expReq && this.realmIndex < REALM_CATALOG.length - 1) {
      if (!this.breakthroughReady) {
        this.breakthroughReady = true;
        eventBus.emit('ui:banner', '⚡ Tu Vi Viên Mãn! Nhấn [B] để Độ Kiếp Đột Phá!');
      }
    }

    if (playerPos && expDelta > 0) {
      eventBus.emit('combat:damage_float', {
        pos: playerPos.clone().add(new THREE.Vector3(0, 2.8, 0)),
        text: `+${Math.round(expDelta)} Tu Vi`,
        color: '#fde047'
      });
    }

    this.recalculateStats(false);
  }

  public attemptBreakthrough(playerPos: THREE.Vector3): { success: boolean; message: string } {
    if (this.isBreakingThrough) return { success: false, message: 'Đang tiến hành độ kiếp!' };
    if (this.realmIndex >= REALM_CATALOG.length - 1) {
      return { success: false, message: 'Đạo hữu đã đạt cảnh giới tối cao hiện tại!' };
    }

    const curRealm = REALM_CATALOG[this.realmIndex];
    if (this.tuViExp < curRealm.expReq) {
      return { success: false, message: `Chưa đủ Tu Vi (${Math.floor(this.tuViExp)}/${curRealm.expReq})!` };
    }
    if (this.comprehension < curRealm.compReq) {
      return { success: false, message: `Bình cảnh! Cần ${curRealm.compReq} Ngộ Đạo (Hiện có ${this.comprehension})!` };
    }

    this.isBreakingThrough = true;
    const nextRealm = REALM_CATALOG[this.realmIndex + 1];

    // Triệu hồi Thiên Lôi Kiếp Giáng Thế
    const boltGeo = new THREE.CylinderGeometry(0.45, 1.8, 45, 12);
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const boltMesh = new THREE.Mesh(boltGeo, boltMat);
    boltMesh.position.set(playerPos.x, playerPos.y + 22, playerPos.z);
    this.scene.add(boltMesh);

    const shock = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 3.2, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    shock.rotation.x = -Math.PI / 2;
    shock.position.set(playerPos.x, playerPos.y + 0.25, playerPos.z);
    this.scene.add(shock);

    setTimeout(() => {
      this.scene.remove(boltMesh);
      this.scene.remove(shock);
      boltGeo.dispose();
      boltMat.dispose();
      shock.geometry.dispose();
      (shock.material as THREE.Material).dispose();
      this.isBreakingThrough = false;
    }, 1200);

    this.realmIndex++;
    this.tuViExp = 0;
    this.breakthroughReady = false;
    this.lifespanRemaining = nextRealm.lifespan;
    this.shield = Math.min(this.maxShield, this.shield + 280);
    this.recalculateStats(true);

    eventBus.emit('combat:damage_float', {
      pos: playerPos.clone().add(new THREE.Vector3(0, 3.2, 0)),
      text: `ĐỘT PHÁ ${nextRealm.name.toUpperCase()}!`,
      color: '#38bdf8'
    });

    return {
      success: true,
      message: `⚡ ĐỘT PHÁ THÀNH CÔNG: ${nextRealm.name} — ${nextRealm.stage}! MaxHP x${nextRealm.mult}!`
    };
  }

  public trainAncientGod(): { success: boolean; message: string } {
    if (this.ancientGodStars >= 5) {
      return { success: false, message: 'Cổ Thần Chi Thể đã đạt 5 Tinh cực hạn!' };
    }
    this.ancientGodStars++;
    this.recalculateStats(true);
    return {
      success: true,
      message: `🔥 Cổ Thần Luyện Thể Đột Phá: Đồ Ti ${this.ancientGodStars} Tinh (+VIT, +MaxHP, +DEF)!`
    };
  }

  public getCurrentRealm(): RealmDef {
    return REALM_CATALOG[this.realmIndex];
  }
}
