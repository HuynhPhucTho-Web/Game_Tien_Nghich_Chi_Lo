export interface UserAccount {
  id: string;
  username: string;
  passwordHash: string;
  email?: string;
  photoURL?: string;
  authProvider?: 'firebase' | 'google' | 'local';
  role?: 'player' | 'admin' | 'gm';
  status?: 'active' | 'banned';
  createdAt: number;
  lastLoginAt: number;
  characterId?: string;
}

export interface CharacterItem {
  id: string;
  itemId: string;
  name: string;
  count: number;
  type: 'pill' | 'equipment' | 'material' | 'artifact';
  quality?: 'common' | 'rare' | 'epic' | 'legendary';
  description: string;
  slot?: 'weapon' | 'robe' | 'artifact' | 'flyingSword';
  equipped?: boolean;
}

export interface CompletedQuestRecord {
  questId: number;
  chapter: string;
  title: string;
  completedAt: number;
  rewardExp: number;
  rewardComp: number;
  rewardStones: number;
}

export interface StoryQuestState {
  currentQuestId: number;
  questIndex: number;
  questProgress: number;
  chapter: string;
  completedQuests: CompletedQuestRecord[];
  npcDialogFlags: Record<string, {
    talked: boolean;
    talkCount: number;
    lastInteractionAt: number;
  }>;
  storyFlags: Record<string, boolean>;
  domainRealm?: {
    name: string;
    level: number;
    comprehensionProgress: number;
    intent: string;
  };
}

export interface CultivationRealmData {
  realmId: string;
  realmIndex: number;
  realmName: string;
  stage: string;
  tuViExp: number;
  expRequired: number;
  comprehension: number;
  ancientGodStars: number;
  lifespanRemaining: number;
  lifespanMax: number;
  breakthroughHistory?: Array<{
    fromRealm: string;
    toRealm: string;
    timestamp: number;
    success: boolean;
  }>;
}

export interface CharacterProgress {
  id?: string;
  userId: string;
  accountId?: string;
  name: string;
  avatar?: string;
  modelId?: string;
  skinTexture?: string;
  title?: string;
  faction?: string;
  spiritualRoot?: string;
  serverId?: string;

  // Thuộc tính cơ bản (Backward compatible với game client)
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  shield: number;
  maxShield: number;
  spiritStones: number;
  celestialStones?: number;
  realmIndex: number;
  tuViExp: number;
  comprehension: number;
  ancientGodStars: number;
  lifespanRemaining: number;
  lifespanMax: number;
  questIndex: number;
  questProgress: number;

  // Dữ liệu chi tiết có cấu trúc
  cultivation?: CultivationRealmData;
  storyProgress?: StoryQuestState;
  inventory: CharacterItem[];

  position: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    isFlying: boolean;
    currentMap?: string;
  };

  lastSavedAt: number;
  lastLogin?: Date;
  lastUpdated?: Date;
}

export interface PlayerNetState {
  id: string;
  userId?: string;
  characterId?: string;
  accountId?: string;
  mapId?: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isFlying: boolean;
  hp: number;
  maxHp: number;
  realmIndex: number;
  skinTexture?: string;
  action?: string;
}

export interface ChatMessagePacket {
  id: string;
  senderId?: string;
  sender: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface SkillCastPacket {
  playerId: string;
  skillId: number;
  position: { x: number; y: number; z: number };
  targetPos?: { x: number; y: number; z: number };
  yaw: number;
}
