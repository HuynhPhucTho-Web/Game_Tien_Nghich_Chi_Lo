import { 
  collection, 
  doc, 
  getDocs, 
  addDoc, 
  setDoc, 
  deleteDoc, 
  query, 
  where 
} from 'firebase/firestore';
import { db, auth } from '../firebase/firebaseConfig.js';

export const DEFAULT_AVATAR_PATH = '/models/icons_avatar/01.webp';

export const AVATAR_ICONS: string[] = Array.from({ length: 16 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0');
  return `/models/icons_avatar/${num}.webp`;
});

export function resolveCharacterAvatar(
  character?: { avatar?: string } | null,
  user?: { photoURL?: string } | null
): string {
  if (character?.avatar && character.avatar.trim()) {
    return character.avatar;
  }
  if (user?.photoURL && user.photoURL.trim()) {
    return user.photoURL;
  }
  return DEFAULT_AVATAR_PATH;
}

export interface CharacterDef {
  id?: string;
  userId: string;
  name: string;
  avatar?: string;
  title?: string;
  faction?: string;
  spiritualRoot?: string;
  modelId?: string;
  skinTexture?: string;
  realmIndex?: number;
  tuViExp?: number;
  comprehension?: number;
  ancientGodStars?: number;
  spiritStones?: number;
  lifespanRemaining?: number;
  lifespanMax?: number;
  questIndex?: number;
  questProgress?: number;
  position?: { x: number; y: number; z: number; yaw: number };
  cultivation?: any;
  storyProgress?: any;
  inventory?: any[];
  serverId?: string;
  updatedAt?: number;
}

export class FirebaseCharacterService {
  private static instance: FirebaseCharacterService;
  private serverSyncCooldownUntil = 0;

  public static getInstance(): FirebaseCharacterService {
    if (!FirebaseCharacterService.instance) {
      FirebaseCharacterService.instance = new FirebaseCharacterService();
    }
    return FirebaseCharacterService.instance;
  }

  /**
   * Đồng bộ nhân vật & tiến trình sang Backend/MongoDB (không chặn UI hoặc spam lỗi 500 nếu server tạm offline)
   */
  private async syncCharacterToServer(payload: Partial<CharacterDef> & { id?: string; userId?: string }): Promise<void> {
    if (!payload.userId) return;
    const now = Date.now();
    if (now < this.serverSyncCooldownUntil) return;
    try {
      const res = await fetch('/api/sync/character', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ character: payload })
      });
      if (!res.ok) {
        // Nếu server backend chưa chạy (Vite proxy trả 500/502/503/504), tạm dừng thử lại 60s để tránh spam console
        this.serverSyncCooldownUntil = now + 60_000;
      }
    } catch {
      this.serverSyncCooldownUntil = now + 60_000;
    }
  }

  /**
   * Lấy danh sách nhân vật của người chơi từ Firestore (fallback MongoDB/Server -> LocalStorage)
   */
  public async getCharacters(userId: string): Promise<CharacterDef[]> {
    if (!userId) return [];
    try {
      const q = query(collection(db, 'characters'), where('userId', '==', userId));
      const snap = await getDocs(q);
      const list: CharacterDef[] = [];
      snap.forEach(docSnap => {
        list.push({ id: docSnap.id, ...(docSnap.data() as CharacterDef) });
      });

      if (list.length > 0) {
        localStorage.setItem(`chars_${userId}`, JSON.stringify(list));
        // Đảm bảo dữ liệu nhân vật trên Firestore cũng được mirror sang MongoDB
        list.forEach(c => void this.syncCharacterToServer(c));
        return list;
      }
    } catch (err) {
      console.warn('⚠️ [Firestore] Không thể tải nhân vật từ Cloud, thử tải từ MongoDB/Server:', err);
    }

    // Fallback 1: Tải từ MongoDB / Server DB nếu Firestore trống hoặc offline
    try {
      const res = await fetch(`/api/character/list/${encodeURIComponent(userId)}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.characters) && data.characters.length > 0) {
          localStorage.setItem(`chars_${userId}`, JSON.stringify(data.characters));
          return data.characters;
        }
      }
    } catch {}

    // Fallback 2: LocalStorage cache
    const localCached = localStorage.getItem(`chars_${userId}`);
    if (localCached) {
      try {
        return JSON.parse(localCached);
      } catch {}
    }
    return [];
  }

  /**
   * Tạo nhân vật mới lưu vào Firestore
   */
  public async createCharacter(data: {
    userId: string;
    name: string;
    modelId?: string;
    faction: string;
    spiritualRoot: string;
    skinTexture?: string;
    avatar?: string;
    serverId?: string;
  }): Promise<{ success: boolean; character?: CharacterDef; error?: string }> {
    try {
      const newChar: CharacterDef = {
        userId: data.userId,
        name: data.name,
        modelId: data.modelId || 'nam_pham_nhan',
        avatar: data.avatar || '',
        title: 'Tán Tu Nhập Thế',
        faction: data.faction || 'Vô Cực Kiếm Tôn',
        spiritualRoot: data.spiritualRoot || 'Thiên Linh Căn (Thủy • Lôi)',
        skinTexture: data.skinTexture || 'robe_06_original_blue',
        realmIndex: 1, // Ngưng Khí Tầng 1
        tuViExp: 0,
        spiritStones: 500, // Quà tân thủ 500 linh thạch
        ancientGodStars: 0,
        lifespanRemaining: 100,
        lifespanMax: 100,
        questIndex: 0,
        questProgress: 0,
        serverId: data.serverId || 's1',
        inventory: [
          { id: 'wood_sword', name: 'Mộc Kiếm Tân Thủ', type: 'weapon', count: 1 },
          { id: 'ling_stone', name: 'Hạ Phẩm Linh Thạch', type: 'currency', count: 100 }
        ],
        updatedAt: Date.now()
      };

      try {
        const docRef = await addDoc(collection(db, 'characters'), newChar);
        newChar.id = docRef.id;
      } catch (fsErr) {
        // Fallback offline ID cho sinh viên
        newChar.id = 'char_' + Date.now();
        console.warn('⚠️ [Firestore] Offline fallback ID:', newChar.id);
      }

      // Cập nhật local storage cache
      const chars = await this.getCharacters(data.userId);
      chars.push(newChar);
      localStorage.setItem(`chars_${data.userId}`, JSON.stringify(chars));

      // Đồng bộ sang MongoDB / Server DB
      void this.syncCharacterToServer(newChar);

      return { success: true, character: newChar };
    } catch (err: any) {
      return { success: false, error: err.message || 'Không thể tạo nhân vật' };
    }
  }

  /**
   * Cập nhật bộ nhớ đệm máy khách (Local Cache) ngay lập tức
   */
  public updateLocalCache(characterId: string, updates: Partial<CharacterDef>): void {
    try {
      const savedCharStr = localStorage.getItem('current_active_char');
      if (savedCharStr) {
        const char = JSON.parse(savedCharStr);
        if (char && (!char.id || char.id === characterId)) {
          const merged = { ...char, ...updates, updatedAt: Date.now() };
          localStorage.setItem('current_active_char', JSON.stringify(merged));
          if (merged.userId) {
            const listStr = localStorage.getItem(`chars_${merged.userId}`);
            if (listStr) {
              const list: CharacterDef[] = JSON.parse(listStr);
              const idx = list.findIndex(c => c.id === characterId);
              if (idx !== -1) {
                list[idx] = merged;
                localStorage.setItem(`chars_${merged.userId}`, JSON.stringify(list));
              }
            }
          }
        }
      }
    } catch {}
  }

  /**
   * Tự động lưu tiến trình tu luyện (Tu vi, Linh thạch, Túi đồ, Nhiệm vụ) lên Firestore
   */
  private saveTimeout: any = null;
  public saveProgressDebounced(characterId: string, updates: Partial<CharacterDef>): void {
    this.updateLocalCache(characterId, updates);
    if (this.saveTimeout) clearTimeout(this.saveTimeout);
    this.saveTimeout = setTimeout(async () => {
      await this.saveProgressImmediate(characterId, updates);
    }, 1500);
  }

  /**
   * Lưu tức thời lên Firestore (dùng khi hoàn thành nhiệm vụ, đột phá, hoặc trước khi thoát trang)
   */
  public async saveProgressImmediate(characterId: string, updates: Partial<CharacterDef>): Promise<void> {
    this.updateLocalCache(characterId, updates);
    if (!characterId) return;

    // Chỉ thực hiện ghi lên Firestore Cloud nếu người dùng ĐÃ ĐĂNG NHẬP Firebase Auth
    // và UID trùng khớp với tài khoản
    if (!auth.currentUser) {
      return;
    }

    if (updates.userId && updates.userId !== auth.currentUser.uid) {
      return;
    }

    try {
      const ref = doc(db, 'characters', characterId);
      await setDoc(ref, { ...updates, updatedAt: Date.now() }, { merge: true });
      console.log(`💾 [Firebase] Đã đồng bộ tiến trình nhân vật [${characterId}] lên Firestore Cloud!`);
    } catch (e: any) {
      if (e?.code !== 'permission-denied') {
        console.warn('⚠️ [Firebase] Lưu tiến trình nhân vật (đã lưu cache nội bộ):', e?.message || e);
      }
    }

    // Đồng bộ tức thời sang Backend / MongoDB
    const resolvedUserId = updates.userId || auth.currentUser?.uid;
    if (resolvedUserId) {
      void this.syncCharacterToServer({ id: characterId, userId: resolvedUserId, ...updates });
    }
  }

  /**
   * Xóa nhân vật (đồng bộ cả Firestore và MongoDB)
   */
  public async deleteCharacter(characterId: string, userId: string): Promise<boolean> {
    try {
      await deleteDoc(doc(db, 'characters', characterId));
    } catch {}
    try {
      await fetch('/api/character/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, characterId })
      });
    } catch {}
    try {
      const chars = await this.getCharacters(userId);
      const filtered = chars.filter(c => c.id !== characterId);
      localStorage.setItem(`chars_${userId}`, JSON.stringify(filtered));
      return true;
    } catch {
      return false;
    }
  }
}

export const firebaseCharacter = FirebaseCharacterService.getInstance();
