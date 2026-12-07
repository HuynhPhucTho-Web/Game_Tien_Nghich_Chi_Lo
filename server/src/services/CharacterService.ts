import { db } from '../database/db.js';
import { CharacterProgress } from '../models/types.js';
import { isConnectedToMongo, playersCollection, saveCriticalCharacterData } from '../database/mongoClient.js';

export class CharacterService {
  /**
   * Lấy dữ liệu nhân vật, ưu tiên RAM Cache rồi đến MongoDB
   */
  public static async getCharacter(userId: string, defaultName?: string): Promise<CharacterProgress> {
    let char = await db.getCharacterByUserId(userId);
    if (!char) {
      char = await db.createDefaultCharacter(userId, defaultName || 'Đạo Hữu');
    }
    return char;
  }

  public static async getCharacterList(userId: string): Promise<CharacterProgress[]> {
    const chars = await db.getCharactersByUserId(userId);
    return chars;
  }

  public static async createCharacter(
    userId: string,
    name: string,
    faction?: string,
    spiritualRoot?: string,
    serverId?: string
  ): Promise<CharacterProgress> {
    const char = await db.createDefaultCharacter(userId, name, faction, spiritualRoot, serverId);
    return char;
  }

  public static async deleteCharacter(userId: string, characterId?: string): Promise<boolean> {
    return await db.deleteCharacter(userId, characterId);
  }

  /**
   * Lưu tiến trình nhân vật. 
   * isCritical = true -> Write-Through tức thì xuống MongoDB (đột phá, nhặt đồ hiếm, trả quest)
   * isCritical = false -> Ghi vào RAM Cache, đợi chu kỳ Batch Save (bulkWrite) mỗi 3 phút
   */
  public static async saveProgress(characterData: CharacterProgress, isCritical = false): Promise<boolean> {
    if (!characterData || !characterData.userId) return false;
    await db.saveCharacter(characterData, isCritical);
    return true;
  }

  /**
   * Đột phá cảnh giới - Sự kiện cực kỳ quan trọng cần lưu tức thời vào DB
   */
  public static async recordBreakthrough(
    userId: string, 
    newRealmIndex: number, 
    newRealmName: string
  ): Promise<boolean> {
    const char = await db.getCharacterByUserId(userId);
    if (!char) return false;

    const oldRealmIndex = char.realmIndex;
    char.realmIndex = newRealmIndex;
    if (char.cultivation) {
      char.cultivation.realmIndex = newRealmIndex;
      char.cultivation.realmName = newRealmName;
      if (!char.cultivation.breakthroughHistory) char.cultivation.breakthroughHistory = [];
      char.cultivation.breakthroughHistory.push({
        fromRealm: `Realm_${oldRealmIndex}`,
        toRealm: newRealmName,
        timestamp: Date.now(),
        success: true
      });
    }

    return await saveCriticalCharacterData(userId, char, `BREAKTHROUGH_${newRealmName}`);
  }

  /**
   * Bảng xếp hạng Tiên Bảng - Tối ưu bằng MongoDB Index { realmIndex: -1, tuViExp: -1 }
   */
  public static async getLeaderboard(): Promise<Array<{
    name: string;
    realmIndex: number;
    ancientGodStars: number;
    spiritStones: number;
    title?: string;
  }>> {
    if (isConnectedToMongo && playersCollection) {
      try {
        const topPlayers = await playersCollection
          .find({})
          .sort({ realmIndex: -1, tuViExp: -1 })
          .limit(10)
          .toArray();

        return topPlayers.map(c => ({
          name: c.name,
          realmIndex: c.realmIndex,
          ancientGodStars: c.ancientGodStars,
          spiritStones: c.spiritStones,
          title: c.title || 'Tu Tiên Giả'
        }));
      } catch (err) {
        console.warn('⚠️ Lỗi truy vấn Leaderboard từ MongoDB:', err);
      }
    }

    const all = await db.getAllCharacters();
    return all
      .sort((a, b) => (b.realmIndex * 100000 + b.tuViExp) - (a.realmIndex * 100000 + a.tuViExp))
      .slice(0, 10)
      .map(c => ({
        name: c.name,
        realmIndex: c.realmIndex,
        ancientGodStars: c.ancientGodStars,
        spiritStones: c.spiritStones,
        title: c.title || 'Tu Tiên Giả'
      }));
  }
}
