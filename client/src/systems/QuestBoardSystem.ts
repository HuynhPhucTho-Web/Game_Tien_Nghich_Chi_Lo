import * as THREE from 'three';
import { eventBus } from '../core/EventBus.js';
import { InventorySystem } from './InventorySystem.js';
import { CultivationSystem } from './CultivationSystem.js';
import { MonsterEntity } from '../entities/MonsterEntity.js';

export type BountyTier = 'pham' | 'linh' | 'huyen' | 'dia' | 'thien';

export interface BountyQuestDef {
  id: string;
  tier: BountyTier;
  tierLabel: string;
  title: string;
  desc: string;
  goal: number;
  durationSec: number; // Thời hạn nhiệm vụ (giây)
  kind: 'kill_any' | 'kill_ice' | 'kill_blood' | 'open_chest' | 'meditate_sec' | 'combo_hit' | 'gather_herb';
  rewardStones: number;
  rewardExp: number;
  rewardItem?: { id: string; count: number; name: string };
}

export const BOUNTY_QUESTS: BountyQuestDef[] = [
  {
    id: 'bounty_kill_3',
    tier: 'pham',
    tierLabel: 'Phàm',
    title: 'Tiêu Diệt Khôi Lỗi & Yêu Thú',
    desc: 'Hạ gục 3 quái vật hoặc yêu thú bất kỳ.',
    goal: 3,
    durationSec: 420,
    kind: 'kill_any',
    rewardStones: 90,
    rewardExp: 130,
  },
  {
    id: 'bounty_meditate_25',
    tier: 'pham',
    tierLabel: 'Phàm',
    title: 'Tĩnh Tâm Tọa Thiền',
    desc: 'Ngồi thiền hoặc thưởng trà tích lũy 25 giây.',
    goal: 25,
    durationSec: 300,
    kind: 'meditate_sec',
    rewardStones: 80,
    rewardExp: 160,
  },
  {
    id: 'bounty_herb_3',
    tier: 'linh',
    tierLabel: 'Linh',
    title: 'Hái Thảo Dược Linh Cốc',
    desc: 'Hái 3 bụi thảo dược phát sáng ở Vườn Địa Đàng, Hàn Băng Cốc hoặc Huyết Ma Sơn.',
    goal: 3,
    durationSec: 480,
    kind: 'gather_herb',
    rewardStones: 180,
    rewardExp: 180,
    rewardItem: { id: 'hoi_khi_dan', count: 2, name: 'Hồi Khí Đan' },
  },
  {
    id: 'bounty_chest_1',
    tier: 'linh',
    tierLabel: 'Linh',
    title: 'Tầm Bảo Bí Cảnh',
    desc: 'Mở 1 rương báu tại Vườn Địa Đàng, Hàn Băng Cốc hoặc Huyết Ma Sơn.',
    goal: 1,
    durationSec: 480,
    kind: 'open_chest',
    rewardStones: 160,
    rewardExp: 150,
    rewardItem: { id: 'ngung_khi_dan', count: 1, name: 'Ngưng Khí Đan' },
  },
  {
    id: 'bounty_ice_2',
    tier: 'huyen',
    tierLabel: 'Huyền',
    title: 'Săn Thú Hàn Băng Cốc',
    desc: 'Qua Trích Tinh Đài tới Hàn Băng Cốc, hạ 2 Băng Thú.',
    goal: 2,
    durationSec: 600,
    kind: 'kill_ice',
    rewardStones: 300,
    rewardExp: 320,
    rewardItem: { id: 'bang_tam_lien', count: 1, name: 'Băng Tâm Liên' },
  },
  {
    id: 'bounty_herb_5',
    tier: 'huyen',
    tierLabel: 'Huyền',
    title: 'Sưu Tập Dược Liệu Quý',
    desc: 'Thu thập tổng cộng 5 bụi thảo dược hiếm ở các bí cảnh.',
    goal: 5,
    durationSec: 600,
    kind: 'gather_herb',
    rewardStones: 340,
    rewardExp: 290,
    rewardItem: { id: 'tu_tinh_thao', count: 2, name: 'Tử Tinh Thảo' },
  },
  {
    id: 'bounty_combo_10',
    tier: 'dia',
    tierLabel: 'Địa',
    title: 'Liên Kích Vô Song',
    desc: 'Đạt chuỗi Combo 10 đòn liên tiếp trong chiến đấu.',
    goal: 10,
    durationSec: 360,
    kind: 'combo_hit',
    rewardStones: 450,
    rewardExp: 380,
    rewardItem: { id: 'truc_co_dan', count: 1, name: 'Trúc Cơ Linh Đan' },
  },
  {
    id: 'bounty_blood_3',
    tier: 'dia',
    tierLabel: 'Địa',
    title: 'Trừ Ma Huyết Ma Sơn',
    desc: 'Qua Trích Tinh Đài tới Huyết Ma Sơn, hạ 3 Ma Thú.',
    goal: 3,
    durationSec: 600,
    kind: 'kill_blood',
    rewardStones: 520,
    rewardExp: 480,
    rewardItem: { id: 'tay_tuy_dan', count: 1, name: 'Cửu Chuyển Tẩy Tủy Đan' },
  },
  {
    id: 'bounty_kill_8',
    tier: 'dia',
    tierLabel: 'Địa',
    title: 'Đại Chiến Quần Yêu',
    desc: 'Hạ gục 8 quái vật bất kỳ trên mọi bản đồ.',
    goal: 8,
    durationSec: 720,
    kind: 'kill_any',
    rewardStones: 560,
    rewardExp: 520,
    rewardItem: { id: 'ngung_khi_dan', count: 2, name: 'Ngưng Khí Đan' },
  },
  {
    id: 'bounty_blood_boss',
    tier: 'thien',
    tierLabel: 'Thiên',
    title: 'Trảm Diệt Huyết Ma Vương',
    desc: 'Hạ gục Boss Huyết Ma Khôi Lỗi Vương tại Huyết Ma Sơn.',
    goal: 1,
    durationSec: 900,
    kind: 'kill_blood',
    rewardStones: 880,
    rewardExp: 800,
    rewardItem: { id: 'ket_dan_bao_dan', count: 1, name: 'Kết Đan Bảo Đan' },
  },
];

export interface ActiveBountyView {
  id: string;
  title: string;
  tierLabel: string;
  tier: BountyTier;
  prog: number;
  goal: number;
  done: boolean;
  remainingSec: number;
}

interface QuestBoardSaveState {
  date: string;
  accepted: string[];
  expiresAt: Record<string, number>;
  progress: Record<string, number>;
  claimed: Record<string, boolean>;
}

const STORAGE_KEY = 'thien_ha_quest_board_v2';
export const MAX_ACTIVE_BOUNTIES = 3;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export class QuestBoardSystem {
  public state: QuestBoardSaveState;
  public readonly boardPos = new THREE.Vector3(-5.8, 0.0, 9.6);
  public isNearBoard = false;

  /** Danh sách nhiệm vụ đang bị người chơi khác nhận (tranh nhau khi chơi nhiều người) */
  public takenByOthers: Record<string, { name: string; until: number }> = {};
  private lastTickEmit = 0;

  constructor(private inventory: InventorySystem, private cultivation: CultivationSystem) {
    this.state = this.loadState();
    this.ensureToday();
    this.seedSimulatedContestedQuests();
    this.bindEvents();
  }

  private loadState(): QuestBoardSaveState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<QuestBoardSaveState>;
        return {
          date: p.date || todayKey(),
          accepted: Array.isArray(p.accepted) ? p.accepted : [],
          expiresAt: p.expiresAt || {},
          progress: p.progress || {},
          claimed: p.claimed || {},
        };
      }
    } catch {}
    return { date: todayKey(), accepted: [], expiresAt: {}, progress: {}, claimed: {} };
  }

  private saveState(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {}
    eventBus.emit('questboard:updated');
  }

  private ensureToday(): void {
    const today = todayKey();
    if (this.state.date !== today) {
      this.state = { date: today, accepted: [], expiresAt: {}, progress: {}, claimed: {} };
      this.saveState();
    }
  }

  private seedSimulatedContestedQuests(): void {
    const rivalNames = ['LangThien', 'Sakura', 'KiemVoSong', 'Luna', 'MinhKhang99', 'TuyetAnh'];
    const pool = BOUNTY_QUESTS.filter((q) => !this.state.accepted.includes(q.id));
    if (pool.length === 0) return;
    const now = Date.now();
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 2);
    for (const q of shuffled) {
      this.takenByOthers[q.id] = {
        name: rivalNames[Math.floor(Math.random() * rivalNames.length)],
        until: now + (180 + Math.floor(Math.random() * 120)) * 1000,
      };
    }
  }

  private bindEvents(): void {
    eventBus.on('combat:monster_killed', (m: MonsterEntity) => {
      this.ensureToday();
      this.advanceByKind('kill_any', 1);
      if (m.id.startsWith('ice_')) this.advanceByKind('kill_ice', 1);
      if (m.id.startsWith('blood_')) this.advanceByKind('kill_blood', 1);
    });

    eventBus.on('chest:claim_loot', () => {
      this.ensureToday();
      this.advanceByKind('open_chest', 1);
    });

    eventBus.on('herb:gathered', () => {
      this.ensureToday();
      this.advanceByKind('gather_herb', 1);
    });

    eventBus.on('combat:combo_updated', (p: { combo: number }) => {
      this.ensureToday();
      for (const q of BOUNTY_QUESTS) {
        if (q.kind !== 'combo_hit') continue;
        if (!this.state.accepted.includes(q.id) || this.state.claimed[q.id]) continue;
        const prev = this.state.progress[q.id] || 0;
        const next = Math.min(q.goal, Math.max(prev, p.combo));
        if (next !== prev) {
          this.state.progress[q.id] = next;
          if (prev < q.goal && next >= q.goal) {
            eventBus.emit('ui:banner', `📜 Hoàn thành [${q.title}]! Về Bảng Nhiệm Vụ trả thưởng.`);
          }
          this.saveState();
        }
      }
    });

    eventBus.on('questboard:sync_taken', (payload: Record<string, { name: string; until: number }>) => {
      this.takenByOthers = { ...payload };
      eventBus.emit('questboard:updated');
    });
  }

  public updateTimers(): void {
    const now = Date.now();
    let changed = false;

    for (let i = this.state.accepted.length - 1; i >= 0; i--) {
      const id = this.state.accepted[i];
      if (this.state.claimed[id]) continue;
      const exp = this.state.expiresAt[id];
      if (exp && now >= exp) {
        const def = BOUNTY_QUESTS.find((q) => q.id === id);
        this.state.accepted.splice(i, 1);
        delete this.state.expiresAt[id];
        delete this.state.progress[id];
        changed = true;
        if (def) eventBus.emit('ui:banner', `⏰ Nhiệm vụ [${def.title}] đã hết hạn!`);
      }
    }

    for (const [id, info] of Object.entries(this.takenByOthers)) {
      if (now >= info.until) {
        delete this.takenByOthers[id];
        changed = true;
      }
    }

    if (changed) {
      this.saveState();
      return;
    }

    if (now - this.lastTickEmit >= 1000) {
      this.lastTickEmit = now;
      if (this.getActiveBounties().length > 0 || Object.keys(this.takenByOthers).length > 0) {
        eventBus.emit('questboard:tick');
      }
    }
  }

  public addMeditationTime(dt: number): void {
    if (dt <= 0) return;
    this.ensureToday();
    let changed = false;
    for (const q of BOUNTY_QUESTS) {
      if (q.kind !== 'meditate_sec') continue;
      if (!this.state.accepted.includes(q.id) || this.state.claimed[q.id]) continue;
      const prev = this.state.progress[q.id] || 0;
      if (prev >= q.goal) continue;
      const next = Math.min(q.goal, prev + dt);
      this.state.progress[q.id] = next;
      if (prev < q.goal && next >= q.goal) {
        eventBus.emit('ui:banner', `📜 Hoàn thành [${q.title}]! Về Bảng Nhiệm Vụ trả thưởng.`);
        changed = true;
      } else if (Math.floor(prev) !== Math.floor(next)) {
        changed = true;
      }
    }
    if (changed) this.saveState();
  }

  private advanceByKind(kind: BountyQuestDef['kind'], delta: number): void {
    let changed = false;
    for (const q of BOUNTY_QUESTS) {
      if (q.kind !== kind) continue;
      if (!this.state.accepted.includes(q.id) || this.state.claimed[q.id]) continue;
      const prev = this.state.progress[q.id] || 0;
      if (prev >= q.goal) continue;
      const next = Math.min(q.goal, prev + delta);
      this.state.progress[q.id] = next;
      if (prev < q.goal && next >= q.goal) {
        eventBus.emit('ui:banner', `📜 Hoàn thành [${q.title}]! Về Bảng Nhiệm Vụ trả thưởng.`);
      }
      changed = true;
    }
    if (changed) this.saveState();
  }

  public accept(id: string): { success: boolean; message: string } {
    this.ensureToday();
    const def = BOUNTY_QUESTS.find((q) => q.id === id);
    if (!def) return { success: false, message: 'Không tìm thấy nhiệm vụ.' };
    if (this.state.claimed[id]) return { success: false, message: 'Nhiệm vụ này đã hoàn tất hôm nay.' };
    if (this.state.accepted.includes(id)) return { success: false, message: 'Đã nhận nhiệm vụ này rồi.' };

    const taker = this.takenByOthers[id];
    if (taker && Date.now() < taker.until) {
      return { success: false, message: `🔒 Nhiệm vụ này đang có [${taker.name}] nhận làm!` };
    }

    const activeCount = this.state.accepted.filter((qid) => !this.state.claimed[qid]).length;
    if (activeCount >= MAX_ACTIVE_BOUNTIES) {
      return { success: false, message: `Chỉ có thể nhận tối đa ${MAX_ACTIVE_BOUNTIES} nhiệm vụ cùng lúc!` };
    }

    this.state.accepted.push(id);
    this.state.expiresAt[id] = Date.now() + def.durationSec * 1000;
    this.saveState();
    eventBus.emit('questboard:accepted_local', { questId: id, durationSec: def.durationSec });
    return { success: true, message: `📜 Đã nhận [${def.title}] (Hạn ${Math.round(def.durationSec / 60)} phút)!` };
  }

  public abandon(id: string): void {
    const idx = this.state.accepted.indexOf(id);
    if (idx === -1) return;
    this.state.accepted.splice(idx, 1);
    delete this.state.expiresAt[id];
    delete this.state.progress[id];
    this.saveState();
    eventBus.emit('ui:banner', 'Đã hủy nhiệm vụ treo thưởng.');
  }

  public claim(id: string): { success: boolean; message: string } {
    this.ensureToday();
    const def = BOUNTY_QUESTS.find((q) => q.id === id);
    if (!def) return { success: false, message: 'Không tìm thấy nhiệm vụ.' };
    if (!this.state.accepted.includes(id)) return { success: false, message: 'Hãy nhận nhiệm vụ trước.' };
    if (this.state.claimed[id]) return { success: false, message: 'Đã nhận thưởng rồi.' };
    const prog = this.state.progress[id] || 0;
    if (prog < def.goal) return { success: false, message: 'Chưa hoàn thành yêu cầu nhiệm vụ.' };

    this.state.claimed[id] = true;
    delete this.state.expiresAt[id];
    this.inventory.spiritStones += def.rewardStones;
    this.cultivation.gainExp(def.rewardExp, 8);
    if (def.rewardItem) {
      this.inventory.addItem(def.rewardItem.id, def.rewardItem.count);
    }
    eventBus.emit('inventory:updated');
    this.saveState();
    return {
      success: true,
      message: `🎁 Trả thưởng [${def.title}]: +${def.rewardStones} LT, +${def.rewardExp} Tu Vi${def.rewardItem ? `, +${def.rewardItem.count} ${def.rewardItem.name}` : ''}!`,
    };
  }

  public getActiveBounties(): ActiveBountyView[] {
    const now = Date.now();
    const out: ActiveBountyView[] = [];
    for (const id of this.state.accepted) {
      if (this.state.claimed[id]) continue;
      const def = BOUNTY_QUESTS.find((q) => q.id === id);
      if (!def) continue;
      const prog = Math.floor(this.state.progress[id] || 0);
      const exp = this.state.expiresAt[id] || now;
      out.push({
        id: def.id,
        title: def.title,
        tier: def.tier,
        tierLabel: def.tierLabel,
        prog,
        goal: def.goal,
        done: prog >= def.goal,
        remainingSec: Math.max(0, Math.ceil((exp - now) / 1000)),
      });
    }
    return out;
  }

  public getReadyToClaimCount(): number {
    return this.getActiveBounties().filter((b) => b.done).length;
  }

  public static buildBoardMesh(): THREE.Group {
    const g = new THREE.Group();
    g.name = 'central_quest_board';

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5b3a29, roughness: 0.85, metalness: 0.05 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd4a94e, roughness: 0.45, metalness: 0.55 });
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9, metalness: 0.0 });

    const postGeo = new THREE.BoxGeometry(0.14, 2.05, 0.14);
    const leftPost = new THREE.Mesh(postGeo, woodMat);
    leftPost.position.set(-0.98, 1.025, 0);
    const rightPost = new THREE.Mesh(postGeo, woodMat);
    rightPost.position.set(0.98, 1.025, 0);
    g.add(leftPost, rightPost);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 0.1), woodMat);
    panel.position.set(0, 1.42, 0);
    g.add(panel);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.38, 0.06), trimMat);
    frame.position.set(0, 1.42, 0);
    g.add(frame);

    const noteOffsets = [
      [-0.56, 1.66],
      [0.05, 1.64],
      [0.6, 1.58],
      [-0.22, 1.15],
    ];
    for (const [nx, ny] of noteOffsets) {
      const note = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.46), paperMat);
      note.position.set(nx, ny, 0.065);
      note.rotation.z = (Math.random() - 0.5) * 0.1;
      g.add(note);
      const backNote = note.clone();
      backNote.position.z = -0.065;
      backNote.rotation.y = Math.PI;
      g.add(backNote);
    }

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    beacon.name = 'quest_board_beacon';
    beacon.position.set(0, 2.55, 0);
    g.add(beacon);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.35, 1.56, 28),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);

    return g;
  }
}
