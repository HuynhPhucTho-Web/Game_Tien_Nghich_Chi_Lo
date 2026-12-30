import { eventBus } from '../core/EventBus.js';
import { InventorySystem } from './InventorySystem.js';
import { CultivationSystem } from './CultivationSystem.js';

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  badgeTitle: string;
  goal: number;
  rewardStones: number;
  rewardExp: number;
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: 'first_quest',
    title: 'Sơ Nhập Tiên Đồ',
    desc: 'Hoàn thành nhiệm vụ đầu tiên với Trần Mặc.',
    badgeTitle: 'Tân Thủ Cầu Đạo',
    goal: 1,
    rewardStones: 50,
    rewardExp: 50,
  },
  {
    id: 'kill_5',
    title: 'Bách Chiến Khởi Đầu',
    desc: 'Hạ gục 5 quái vật hoặc khôi lỗi.',
    badgeTitle: 'Khởi Đạo Chiến Tu',
    goal: 5,
    rewardStones: 100,
    rewardExp: 100,
  },
  {
    id: 'kill_20',
    title: 'Thợ Săn Vườn Địa Đàng',
    desc: 'Hạ gục tổng cộng 20 quái vật.',
    badgeTitle: 'Thợ Săn Yêu Thú',
    goal: 20,
    rewardStones: 250,
    rewardExp: 250,
  },
  {
    id: 'chest_3',
    title: 'Kho Báu Sơn Hải',
    desc: 'Mở 3 rương báu.',
    badgeTitle: 'Tầm Bảo Đạo Nhân',
    goal: 3,
    rewardStones: 150,
    rewardExp: 120,
  },
  {
    id: 'fly_60',
    title: 'Ngự Kiếm Du Tiên',
    desc: 'Ngự kiếm phi hành tổng cộng 60 giây.',
    badgeTitle: 'Ngự Kiếm Du Tiên',
    goal: 60,
    rewardStones: 120,
    rewardExp: 180,
  },
  {
    id: 'combo_15',
    title: 'Liên Hoàn Xuất Kích',
    desc: 'Đạt chuỗi Combo 15 hit trở lên.',
    badgeTitle: 'Kiếm Ý Liên Miên',
    goal: 15,
    rewardStones: 150,
    rewardExp: 150,
  },
  {
    id: 'breakthrough_3',
    title: 'Lôi Kiếp Bất Tử',
    desc: 'Đột phá cảnh giới 3 lần.',
    badgeTitle: 'Lôi Kiếp Bất Tử',
    goal: 3,
    rewardStones: 220,
    rewardExp: 260,
  },
  {
    id: 'stones_1000',
    title: 'Phú Giáp Thiên Hà',
    desc: 'Sở hữu từ 1.000 Linh Thạch trở lên.',
    badgeTitle: 'Phú Giáp Thiên Hà',
    goal: 1000,
    rewardStones: 200,
    rewardExp: 150,
  },
];

interface AchievementState {
  progress: Record<string, number>;
  claimed: Record<string, boolean>;
  unlockedTitles: string[];
  equippedTitle: string;
}

const STORAGE_KEY = 'thien_ha_achievements_v1';

export class AchievementSystem {
  public state: AchievementState;

  constructor(private inventory: InventorySystem, private cultivation: CultivationSystem) {
    this.state = this.loadState();
    this.bindEvents();
  }

  private loadState(): AchievementState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<AchievementState>;
        return {
          progress: p.progress || {},
          claimed: p.claimed || {},
          unlockedTitles: Array.isArray(p.unlockedTitles) ? p.unlockedTitles : [],
          equippedTitle: typeof p.equippedTitle === 'string' ? p.equippedTitle : '',
        };
      }
    } catch {}
    return {
      progress: {},
      claimed: {},
      unlockedTitles: [],
      equippedTitle: '',
    };
  }

  private saveState(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {}
    eventBus.emit('welfare:updated');
    eventBus.emit('player:title_changed', this.state.equippedTitle);
  }

  private bindEvents(): void {
    eventBus.on('quest:completed', () => {
      this.addProgress('first_quest', 1);
    });
    eventBus.on('combat:monster_killed', () => {
      this.addProgress('kill_5', 1);
      this.addProgress('kill_20', 1);
    });
    eventBus.on('chest:claim_loot', () => {
      this.addProgress('chest_3', 1);
    });
    eventBus.on('combat:combo_updated', (p: { combo: number }) => {
      this.setMaxProgress('combo_15', p.combo);
    });
    eventBus.on('cultivation:breakthrough_triggered', () => {
      this.addProgress('breakthrough_3', 1);
    });
    eventBus.on('inventory:updated', () => {
      this.setMaxProgress('stones_1000', this.inventory.spiritStones);
    });
    eventBus.on('achievement:unlock_custom_title', (title: string) => {
      if (title && !this.state.unlockedTitles.includes(title)) {
        this.state.unlockedTitles.push(title);
        this.saveState();
      }
    });
  }

  public addFlightTime(dt: number): void {
    if (dt <= 0) return;
    const prev = this.state.progress['fly_60'] || 0;
    if (prev >= 60) return;
    const next = Math.min(60, prev + dt);
    this.state.progress['fly_60'] = next;
    if (Math.floor(prev) !== Math.floor(next)) {
      this.saveState();
    }
  }

  private addProgress(id: string, delta: number): void {
    const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
    if (!def) return;
    const prev = this.state.progress[id] || 0;
    const next = Math.min(def.goal, prev + delta);
    if (next === prev) return;
    this.state.progress[id] = next;
    if (prev < def.goal && next >= def.goal) {
      eventBus.emit('ui:banner', `🏆 Thành tựu mới: [${def.title}] — Mở Phúc Lợi để nhận thưởng!`);
    }
    this.saveState();
  }

  private setMaxProgress(id: string, val: number): void {
    const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
    if (!def) return;
    const prev = this.state.progress[id] || 0;
    const next = Math.min(def.goal, Math.max(prev, val));
    if (next === prev) return;
    this.state.progress[id] = next;
    if (prev < def.goal && next >= def.goal) {
      eventBus.emit('ui:banner', `🏆 Thành tựu mới: [${def.title}] — Mở Phúc Lợi để nhận thưởng!`);
    }
    this.saveState();
  }

  public claim(id: string): { success: boolean; message: string } {
    const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
    if (!def) return { success: false, message: 'Không tìm thấy thành tựu.' };
    if (this.state.claimed[id]) return { success: false, message: 'Đã nhận thưởng.' };
    if ((this.state.progress[id] || 0) < def.goal) return { success: false, message: 'Chưa đủ điều kiện.' };

    this.state.claimed[id] = true;
    this.inventory.spiritStones += def.rewardStones;
    this.cultivation.gainExp(def.rewardExp, 10);
    if (!this.state.unlockedTitles.includes(def.badgeTitle)) {
      this.state.unlockedTitles.push(def.badgeTitle);
    }
    if (!this.state.equippedTitle) {
      this.state.equippedTitle = def.badgeTitle;
    }
    eventBus.emit('inventory:updated');
    this.saveState();
    return {
      success: true,
      message: `🏆 Nhận [${def.title}]: +${def.rewardStones} LT, +${def.rewardExp} Tu Vi & Danh hiệu [${def.badgeTitle}]!`,
    };
  }

  public equipTitle(title: string): void {
    if (title !== '' && !this.state.unlockedTitles.includes(title)) return;
    this.state.equippedTitle = title;
    this.saveState();
  }

  public getUnclaimedCount(): number {
    let n = 0;
    for (const def of ACHIEVEMENT_DEFS) {
      if (!this.state.claimed[def.id] && (this.state.progress[def.id] || 0) >= def.goal) n++;
    }
    return n;
  }
}
