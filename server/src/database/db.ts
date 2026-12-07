import fs from 'fs';
import path from 'path';
import { UserAccount, CharacterProgress, StoryQuestState } from '../models/types.js';
import { 
  accountsCollection, 
  playersCollection, 
  activePlayersMap, 
  isConnectedToMongo,
  saveCriticalCharacterData
} from './mongoClient.js';

interface DatabaseSchema {
  users: Record<string, UserAccount>; // key: username
  characters: Record<string, CharacterProgress>; // key: userId
}

class HybridGameDatabase {
  private localDbPath: string;
  private localData: DatabaseSchema;

  constructor() {
    const dataDir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.localDbPath = path.join(dataDir, 'database.json');
    this.localData = this.loadLocal();
  }

  private loadLocal(): DatabaseSchema {
    if (fs.existsSync(this.localDbPath)) {
      try {
        const raw = fs.readFileSync(this.localDbPath, 'utf-8');
        return JSON.parse(raw);
      } catch (err) {
        console.error('Error reading database file, initializing clean database:', err);
      }
    }
    const initial: DatabaseSchema = {
      users: {},
      characters: {}
    };
    this.saveLocal(initial);
    return initial;
  }

  private saveLocal(dataToSave?: DatabaseSchema) {
    const toSave = dataToSave || this.localData;
    try {
      fs.writeFileSync(this.localDbPath, JSON.stringify(toSave, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving local database file:', err);
    }
  }

  // =========================================================================
  // XỬ LÝ TÀI KHOẢN (ACCOUNTS / USERS)
  // =========================================================================

  public async getUserByUsername(username: string): Promise<UserAccount | undefined> {
    const cleanUser = username.trim().toLowerCase();

    // 1. Thử lấy từ MongoDB
    if (isConnectedToMongo && accountsCollection) {
      try {
        const doc = await accountsCollection.findOne({ 
          username: { $regex: new RegExp(`^${cleanUser}$`, 'i') } 
        });
        if (doc) return doc;
      } catch (err) {
        console.warn('⚠️ Lỗi truy vấn account từ MongoDB, thử fallback local cache:', err);
      }
    }

    // 2. Fallback local cache
    return this.localData.users[cleanUser];
  }

  public async getUserById(userId: string): Promise<UserAccount | undefined> {
    if (isConnectedToMongo && accountsCollection) {
      try {
        const doc = await accountsCollection.findOne({ id: userId });
        if (doc) return doc;
      } catch (err) {
        console.warn('⚠️ Lỗi truy vấn account by id từ MongoDB:', err);
      }
    }

    return Object.values(this.localData.users).find(u => u.id === userId);
  }

  public async getUserByEmail(email: string): Promise<UserAccount | undefined> {
    const cleanEmail = email.trim().toLowerCase();
    if (isConnectedToMongo && accountsCollection) {
      try {
        const doc = await accountsCollection.findOne({ email: cleanEmail });
        if (doc) return doc;
      } catch (err) {}
    }
    return Object.values(this.localData.users).find(u => u.email?.toLowerCase() === cleanEmail);
  }

  public async createUser(
    username: string, 
    passwordHash: string, 
    role: 'player' | 'admin' = 'player',
    email?: string
  ): Promise<UserAccount> {
    const cleanUser = username.trim();
    const userId = 'usr_' + Math.random().toString(36).substring(2, 9);
    
    const user: UserAccount = {
      id: userId,
      username: cleanUser,
      email: email?.trim().toLowerCase(),
      passwordHash,
      role,
      status: 'active',
      createdAt: Date.now(),
      lastLoginAt: Date.now()
    };

    // 1. Lưu vào MongoDB
    if (isConnectedToMongo && accountsCollection) {
      try {
        await accountsCollection.insertOne(user);
        console.log(`👤 [MongoDB] Tạo mới tài khoản: [${cleanUser}] (ID: ${userId})`);
      } catch (err) {
        console.error('🔴 [MongoDB] Lỗi khi tạo tài khoản trên MongoDB:', err);
      }
    }

    // 2. Lưu đồng bộ file cục bộ
    this.localData.users[cleanUser.toLowerCase()] = user;
    this.saveLocal();

    return user;
  }

  public async updateLastLogin(userId: string): Promise<void> {
    const now = Date.now();
    if (isConnectedToMongo && accountsCollection) {
      try {
        await accountsCollection.updateOne({ id: userId }, { $set: { lastLoginAt: now } });
      } catch (err) {
        console.error('🔴 [MongoDB] Lỗi update last login:', err);
      }
    }
  }

  // =========================================================================
  // XỬ LÝ DỮ LIỆU NHÂN VẬT & CỐT TRUYỆN (CHARACTERS & STORY PROGRESS)
  // =========================================================================

  public async getCharacterByUserId(userId: string): Promise<CharacterProgress | undefined> {
    // 1. Kiểm tra RAM Cache (tối ưu sub-millisecond truy vấn cho game loop)
    if (activePlayersMap.has(userId)) {
      return activePlayersMap.get(userId);
    }

    // 2. Truy vấn MongoDB Atlas
    if (isConnectedToMongo && playersCollection) {
      try {
        const doc = await playersCollection.findOne({ 
          $or: [{ userId }, { accountId: userId }] 
        });
        if (doc) {
          activePlayersMap.set(userId, doc);
          return doc;
        }
      } catch (err) {
        console.warn('⚠️ Lỗi lấy character từ MongoDB:', err);
      }
    }

    // 3. Fallback local cache
    const localChar = this.localData.characters[userId];
    if (localChar) {
      activePlayersMap.set(userId, localChar);
      return localChar;
    }

    return undefined;
  }

  public createDefaultStoryProgress(): StoryQuestState {
    return {
      currentQuestId: 0,
      questIndex: 0,
      questProgress: 0,
      chapter: 'Nhất Bộ',
      completedQuests: [],
      npcDialogFlags: {
        situ_nan: { talked: false, talkCount: 0, lastInteractionAt: 0 },
        sect_master: { talked: false, talkCount: 0, lastInteractionAt: 0 },
        alchemist: { talked: false, talkCount: 0, lastInteractionAt: 0 },
        li_muwan: { talked: false, talkCount: 0, lastInteractionAt: 0 },
        ancient_god: { talked: false, talkCount: 0, lastInteractionAt: 0 }
      },
      storyFlags: {
        thien_nghich_chau_awakened: false,
        gia_nhap_tien_tong: false
      },
      domainRealm: {
        name: 'Chưa thức tỉnh',
        level: 0,
        comprehensionProgress: 0,
        intent: 'Hỗn Độn Sơ Khai'
      }
    };
  }

  public async updatePassword(username: string, newPasswordHash: string): Promise<boolean> {
    const cleanUser = username.trim().toLowerCase();
    const user = await this.getUserByUsername(cleanUser);
    if (!user) return false;

    user.passwordHash = newPasswordHash;
    if (isConnectedToMongo && accountsCollection) {
      try {
        await accountsCollection.updateOne({ id: user.id }, { $set: { passwordHash: newPasswordHash } });
      } catch (err) {
        console.error('🔴 [MongoDB] Lỗi cập nhật mật khẩu:', err);
      }
    }
    this.localData.users[cleanUser] = user;
    this.saveLocal();
    return true;
  }

  public async getCharactersByUserId(userId: string): Promise<CharacterProgress[]> {
    const results: CharacterProgress[] = [];
    if (isConnectedToMongo && playersCollection) {
      try {
        const list = await playersCollection.find({
          $or: [{ userId }, { accountId: userId }]
        }).toArray();
        if (list && list.length > 0) return list;
      } catch (err) {
        console.warn('⚠️ Lỗi getCharactersByUserId từ MongoDB:', err);
      }
    }

    // Local check
    for (const char of Object.values(this.localData.characters)) {
      if (char.userId === userId || char.accountId === userId) {
        results.push(char);
      }
    }
    return results;
  }

  public async deleteCharacter(userId: string, characterId?: string): Promise<boolean> {
    if (isConnectedToMongo && playersCollection) {
      try {
        const filter: any = { $or: [{ userId }, { accountId: userId }] };
        if (characterId) filter.id = characterId;
        await playersCollection.deleteOne(filter);
      } catch (err) {
        console.error('🔴 [MongoDB] Lỗi xóa nhân vật:', err);
      }
    }

    if (this.localData.characters[userId]) {
      delete this.localData.characters[userId];
      activePlayersMap.delete(userId);
      this.saveLocal();
      return true;
    }
    return false;
  }

  public async createDefaultCharacter(
    userId: string, 
    name: string,
    faction = 'Vô Cực Kiếm Tôn',
    spiritualRoot = 'Thiên Linh Căn (Thủy • Lôi)',
    serverId = 's1'
  ): Promise<CharacterProgress> {
    const charId = 'char_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    const character: CharacterProgress = {
      id: charId,
      userId,
      accountId: userId,
      name,
      title: 'Tân Thủ Đạo Hữu',
      faction,
      spiritualRoot,
      serverId,
      hp: 1380,
      maxHp: 1380,
      mp: 1000,
      maxMp: 1000,
      shield: 260,
      maxShield: 600,
      spiritStones: 300,
      celestialStones: 0,
      realmIndex: 0,
      tuViExp: 250,
      comprehension: 10,
      ancientGodStars: 1,
      lifespanRemaining: 88,
      lifespanMax: 100,
      questIndex: 0,
      questProgress: 0,
      cultivation: {
        realmId: 'qi_1',
        realmIndex: 0,
        realmName: 'Ngưng Khí',
        stage: 'Tầng 3 / 15',
        tuViExp: 250,
        expRequired: 1000,
        comprehension: 10,
        ancientGodStars: 1,
        lifespanRemaining: 88,
        lifespanMax: 100,
        breakthroughHistory: []
      },
      storyProgress: this.createDefaultStoryProgress(),
      inventory: [
        {
          id: 'item_1',
          itemId: 'ngung_khi_dan',
          name: 'Ngưng Khí Đan',
          count: 5,
          type: 'pill',
          quality: 'common',
          description: 'Linh đan luyện từ Linh Thảo trăm năm, giúp tăng 450 Tu Vi & 12 Ngộ Đạo.'
        },
        {
          id: 'item_2',
          itemId: 'ho_than_phu',
          name: 'Huyền Vũ Hộ Thân Phù',
          count: 3,
          type: 'artifact',
          quality: 'rare',
          description: 'Bùa chú hộ thân cấp bậc Hoàng cấp, tạo khiên 350 Shield bảo vệ thân thể.'
        },
        {
          id: 'item_3',
          itemId: 'thanh_phong_kiem',
          name: 'Thanh Phong Kiếm',
          count: 1,
          type: 'equipment',
          quality: 'common',
          slot: 'weapon',
          description: 'Hạ phẩm linh kiếm, tăng 35 Sát Thương Công Kích & tốc độ Ngự Kiếm.'
        },
        {
          id: 'item_4',
          itemId: 'van_nam_linh_thao',
          name: 'Vạn Năm Linh Chi',
          count: 2,
          type: 'material',
          quality: 'rare',
          description: 'Dược liệu quý hiếm mọc trên vách đá Đan Đỉnh Điện, dùng để luyện Thần Đan.'
        }
      ],
      position: {
        x: 0,
        y: 0.0,
        z: 9.5,
        yaw: Math.PI,
        isFlying: false,
        currentMap: 'ThienHaTong'
      },
      lastSavedAt: Date.now(),
      lastLogin: new Date(),
      lastUpdated: new Date()
    };

    // Đưa vào RAM Cache
    activePlayersMap.set(userId, character);

    // Lưu ngay lập tức vào MongoDB
    if (isConnectedToMongo && playersCollection) {
      try {
        await playersCollection.updateOne(
          { userId },
          { $set: character },
          { upsert: true }
        );
        console.log(`🗡️ [MongoDB] Tạo nhân vật & cốt truyện khởi đầu cho [${name}] (${userId})`);
      } catch (err) {
        console.error('🔴 [MongoDB] Lỗi tạo nhân vật trên MongoDB:', err);
      }
    }

    // Mirror sang local
    this.localData.characters[userId] = character;
    this.saveLocal();

    return character;
  }

  public async saveCharacter(character: CharacterProgress, isCritical = false): Promise<void> {
    character.lastSavedAt = Date.now();
    character.lastUpdated = new Date();

    // 1. Luôn cập nhật RAM Cache tức thì
    activePlayersMap.set(character.userId, character);

    // 2. Nếu là sự kiện quan trọng (đột phá cảnh giới, hoàn thành nhiệm vụ lớn) -> Write-Through xuống DB
    if (isCritical) {
      await saveCriticalCharacterData(character.userId, character, 'CRITICAL_SAVE');
    }

    // 3. Mirror local
    this.localData.characters[character.userId] = character;
    this.saveLocal();
  }

  public async getAllCharacters(): Promise<CharacterProgress[]> {
    if (isConnectedToMongo && playersCollection) {
      try {
        const list = await playersCollection.find({}).toArray();
        return list;
      } catch (err) {
        console.warn('⚠️ Lỗi getAllCharacters từ MongoDB:', err);
      }
    }
    return Object.values(this.localData.characters);
  }
}

export const db = new HybridGameDatabase();
