import * as THREE from 'three';
import { REALM_CATALOG, ANCIENT_GOD_REALMS, INITIAL_TECHNIQUES, RealmDef, TechniqueDef } from '../data/cultivationData.js';
import { eventBus } from '../core/EventBus.js';

export class CultivationSystem {
  public realmIndex = 0;
  public tuViExp = 250;
  public comprehension = 10;
  public breakthroughReady = false;
  public meditateBreakthroughProgress = 0;
  public meditateBreakthroughCompleted = false;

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
    this.realmIndex = Math.max(0, Math.min(REALM_CATALOG.length - 1, this.realmIndex));
    const r = REALM_CATALOG[this.realmIndex];
    const godDef = ANCIENT_GOD_REALMS[Math.max(0, Math.min(ANCIENT_GOD_REALMS.length - 1, this.ancientGodStars - 1))];
    const totalVit = this.vit + (godDef?.vitBonus ?? this.ancientGodStars * 12);
    // GDD Formula: MaxHP = BaseHP * RealmMultiplier * (1 + VIT * 0.05)
    const newMaxHp = Math.round(this.baseHp * r.mult * (1 + totalVit * 0.05));
    const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
    this.maxHp = newMaxHp;
    this.hp = healFull ? newMaxHp : Math.min(newMaxHp, Math.max(1, Math.round(newMaxHp * ratio)));

    this.lifespanMax = r.lifespan + (godDef?.lifespanBonus ?? this.ancientGodStars * 50);
    this.atk = Math.round(95 * r.mult + this.ancientGodStars * 35);
    this.matk = Math.round(120 * r.mult);
    this.def = Math.round(30 * r.mult + (godDef?.defBonus ?? this.ancientGodStars * 25));
    this.res = Math.round(28 * r.mult + this.ancientGodStars * 15);
    this.divineSenseRange = Math.round(75 + this.realmIndex * 6);

    if (this.realmIndex < REALM_CATALOG.length - 1 && this.tuViExp >= r.expReq) {
      this.tuViExp = r.expReq;
      this.breakthroughReady = true;
    } else {
      this.breakthroughReady = false;
      this.meditateBreakthroughProgress = 0;
      this.meditateBreakthroughCompleted = false;
    }

    eventBus.emit('cultivation:stats_changed');
  }

  public getRequiredMeditationSeconds(): number {
    return this.getCurrentRealm().meditateBreakthroughSec;
  }

  public getNextRealm(): RealmDef | null {
    return this.realmIndex < REALM_CATALOG.length - 1 ? REALM_CATALOG[this.realmIndex + 1] : null;
  }

  /**
   * Advances breakthrough meditation progress while the player sits in ground meditation
   * with full Tu Vi (100%). Progress is preserved if interrupted.
   */
  public updateMeditationBreakthrough(dt: number, isSittingOnGround: boolean): void {
    if (!this.breakthroughReady || this.meditateBreakthroughCompleted) return;
    if (!isSittingOnGround) return;

    const req = Math.max(1, this.getRequiredMeditationSeconds());
    this.meditateBreakthroughProgress = Math.min(req, this.meditateBreakthroughProgress + dt);
    if (this.meditateBreakthroughProgress >= req) {
      this.meditateBreakthroughCompleted = true;
      const next = this.getNextRealm();
      eventBus.emit(
        'ui:banner',
        next
          ? `⚡ Tụ Khí Viên Mãn! Nhấn ĐỘT PHÁ CẢNH GIỚI TIẾP THEO (${next.name} • ${next.stage}) [Phím B]!`
          : '⚡ Tụ Khí Viên Mãn! Sẵn sàng đột phá!'
      );
      eventBus.emit('cultivation:breakthrough_unlocked');
    }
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
        this.meditateBreakthroughProgress = 0;
        this.meditateBreakthroughCompleted = false;
        eventBus.emit(
          'ui:banner',
          `⚡ ${r.energyType} Viên Mãn! Mở Hành Động → Ngồi Thiền (${r.meditateBreakthroughSec}s) để mở khóa đột phá!`
        );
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
      return { success: false, message: `Chưa đủ ${curRealm.energyType} (${Math.floor(this.tuViExp)}/${curRealm.expReq})!` };
    }
    if (!this.meditateBreakthroughCompleted) {
      const rem = Math.max(0, Math.ceil(curRealm.meditateBreakthroughSec - this.meditateBreakthroughProgress));
      return {
        success: false,
        message: `🧘 Cần mở Hành Động → Ngồi Thiền thêm ${rem}s để ngưng tụ đột phá cảnh giới tiếp theo!`,
      };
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
    this.meditateBreakthroughProgress = 0;
    this.meditateBreakthroughCompleted = false;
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
    if (this.ancientGodStars >= ANCIENT_GOD_REALMS.length) {
      return { success: false, message: 'Cổ Thần Chi Thể đã đạt Cửu Tinh Cổ Thần Vương cực hạn!' };
    }
    this.ancientGodStars++;
    const g = ANCIENT_GOD_REALMS[this.ancientGodStars - 1];
    this.recalculateStats(true);
    return {
      success: true,
      message: `🔥 Cổ Thần Luyện Thể Đột Phá: ${g.name} (+VIT, +DEF, +Thọ Nguyên)!`
    };
  }

  public getCurrentRealm(): RealmDef {
    return REALM_CATALOG[this.realmIndex];
  }
}
