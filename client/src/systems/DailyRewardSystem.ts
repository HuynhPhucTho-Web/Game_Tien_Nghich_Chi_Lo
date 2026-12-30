import { eventBus } from '../core/EventBus.js';
import { InventorySystem } from './InventorySystem.js';
import { CultivationSystem } from './CultivationSystem.js';

export interface DailyCheckinReward {
  day: number;
  label: string;
  stones?: number;
  exp?: number;
  items?: Array<{ id: string; count: number; name: string }>;
  titleUnlock?: string;
}

export interface DailyQuestDef {
  id: 'kill_3' | 'chest_1' | 'meditate_20';
  title: string;
  desc: string;
  goal: number;
  rewardStones: number;
  rewardExp: number;
  rewardItem?: { id: string; count: number; name: string };
}

export const CHECKIN_REWARDS: DailyCheckinReward[] = [
  { day: 1, label: '+100 Linh Thạch', stones: 100 },
  { day: 2, label: '+2 Ngưng Khí Đan', items: [{ id: 'ngung_khi_dan', count: 2, name: 'Ngưng Khí Đan' }] },
  { day: 3, label: '+200 LT & Hộ Thân Phù', stones: 200, items: [{ id: 'ho_than_phu', count: 1, name: 'Hộ Thân Phù' }] },
  { day: 4, label: '+300 EXP Tu Vi', exp: 300 },
  { day: 5, label: '+2 Vạn Năm Linh Thảo', items: [{ id: 'van_nam_linh_thao', count: 2, name: 'Vạn Năm Linh Thảo' }] },
  { day: 6, label: '+400 LT & 2 Đan', stones: 400, items: [{ id: 'ngung_khi_dan', count: 2, name: 'Ngưng Khí Đan' }] },
  { day: 7, label: '+800 LT & Danh Hiệu', stones: 800, titleUnlock: 'Đạo Tâm Kiên Định' },
];

export const DAILY_QUEST_DEFS: DailyQuestDef[] = [
  {
    id: 'kill_3',
    title: 'Hạ gục 3 Yêu Thú / Khôi Lỗi',
    desc: 'Chiến đấu tại bãi thí luyện hoặc Vườn Địa Đàng.',
    goal: 3,
    rewardStones: 120,
    rewardExp: 150,
  },
  {
    id: 'chest_1',
    title: 'Mở 1 Rương Báu',
    desc: 'Khám phá rương tín vật hoặc bảo rương trên bản đồ.',
    goal: 1,
    rewardStones: 100,
    rewardExp: 100,
    rewardItem: { id: 'ngung_khi_dan', count: 1, name: 'Ngưng Khí Đan' },
  },
  {
    id: 'meditate_20',
    title: 'Tọa thiền 20 giây',
    desc: 'Mở Hành Động → Ngồi Thiền hoặc thưởng trà thư giãn.',
    goal: 20,
    rewardStones: 80,
    rewardExp: 180,
  },
];

interface DailySaveState {
  checkinDay: number; // 0..7 claimed in current cycle
  lastCheckinDate: string;
  questDate: string;
  questProgress: Record<string, number>;
  questClaimed: Record<string, boolean>;
}

const STORAGE_KEY = 'thien_ha_daily_state_v1';

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export class DailyRewardSystem {
  public state: DailySaveState;

  constructor(private inventory: InventorySystem, private cultivation: CultivationSystem) {
    this.state = this.loadState();
    this.ensureTodayReset();
    this.bindEvents();
  }

  private loadState(): DailySaveState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DailySaveState>;
        return {
          checkinDay: Math.max(0, Math.min(7, Number(parsed.checkinDay ?? 0))),
          lastCheckinDate: parsed.lastCheckinDate || '',
          questDate: parsed.questDate || todayKey(),
          questProgress: parsed.questProgress || {},
          questClaimed: parsed.questClaimed || {},
        };
      }
    } catch {}
    return {
      checkinDay: 0,
      lastCheckinDate: '',
      questDate: todayKey(),
      questProgress: {},
      questClaimed: {},
    };
  }

  private saveState(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {}
    eventBus.emit('welfare:updated');
  }

  private ensureTodayReset(): void {
    const today = todayKey();
    if (this.state.questDate !== today) {
      this.state.questDate = today;
      this.state.questProgress = {};
      this.state.questClaimed = {};
      if (this.state.checkinDay >= 7 && this.state.lastCheckinDate !== today) {
        this.state.checkinDay = 0;
      }
      this.saveState();
    }
  }

  private bindEvents(): void {
    eventBus.on('combat:monster_killed', () => {
      this.addQuestProgress('kill_3', 1);
    });
    eventBus.on('chest:claim_loot', () => {
      this.addQuestProgress('chest_1', 1);
    });
  }

  public addMeditationTime(dt: number): void {
    if (dt <= 0) return;
    const prev = this.state.questProgress['meditate_20'] || 0;
    if (prev >= 20) return;
    const next = Math.min(20, prev + dt);
    this.state.questProgress['meditate_20'] = next;
    if (Math.floor(prev) !== Math.floor(next)) {
      this.saveState();
    }
  }

  public addQuestProgress(id: DailyQuestDef['id'], delta: number): void {
    this.ensureTodayReset();
    const def = DAILY_QUEST_DEFS.find((q) => q.id === id);
    if (!def) return;
    const prev = this.state.questProgress[id] || 0;
    if (prev >= def.goal) return;
    this.state.questProgress[id] = Math.min(def.goal, prev + delta);
    this.saveState();
  }

  public canCheckInToday(): boolean {
    this.ensureTodayReset();
    return this.state.lastCheckinDate !== todayKey();
  }

  public getNextCheckinDay(): number {
    return (this.state.checkinDay % 7) + 1;
  }

  public claimCheckin(): { success: boolean; message: string } {
    this.ensureTodayReset();
    if (!this.canCheckInToday()) {
      return { success: false, message: 'Đạo hữu đã điểm danh hôm nay rồi!' };
    }
    const day = this.getNextCheckinDay();
    const reward = CHECKIN_REWARDS[day - 1];
    this.state.checkinDay = day;
    this.state.lastCheckinDate = todayKey();

    if (reward.stones) this.inventory.spiritStones += reward.stones;
    if (reward.exp) this.cultivation.gainExp(reward.exp, 5);
    if (reward.items) {
      for (const it of reward.items) {
        this.inventory.addItem(it.id, it.count);
      }
    }
    if (reward.titleUnlock) {
      eventBus.emit('achievement:unlock_custom_title', reward.titleUnlock);
    }

    eventBus.emit('inventory:updated');
    this.saveState();
    return { success: true, message: `🎁 Điểm danh Ngày ${day} thành công: ${reward.label}!` };
  }

  public claimDailyQuest(id: DailyQuestDef['id']): { success: boolean; message: string } {
    this.ensureTodayReset();
    const def = DAILY_QUEST_DEFS.find((q) => q.id === id);
    if (!def) return { success: false, message: 'Không tìm thấy nhiệm vụ.' };
    if (this.state.questClaimed[id]) return { success: false, message: 'Đã nhận thưởng rồi.' };
    const prog = this.state.questProgress[id] || 0;
    if (prog < def.goal) return { success: false, message: 'Chưa hoàn thành nhiệm vụ.' };

    this.state.questClaimed[id] = true;
    this.inventory.spiritStones += def.rewardStones;
    this.cultivation.gainExp(def.rewardExp, 5);
    if (def.rewardItem) {
      this.inventory.addItem(def.rewardItem.id, def.rewardItem.count);
    }
    eventBus.emit('inventory:updated');
    this.saveState();
    return {
      success: true,
      message: `✦ Đã nhận thưởng [${def.title}]: +${def.rewardStones} LT, +${def.rewardExp} Tu Vi!`,
    };
  }

  public getUnclaimedCount(): number {
    this.ensureTodayReset();
    let count = this.canCheckInToday() ? 1 : 0;
    for (const def of DAILY_QUEST_DEFS) {
      if (!this.state.questClaimed[def.id] && (this.state.questProgress[def.id] || 0) >= def.goal) {
        count++;
      }
    }
    return count;
  }
}
