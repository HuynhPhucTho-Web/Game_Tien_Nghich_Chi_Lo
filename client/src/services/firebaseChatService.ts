import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  limit, 
  onSnapshot, 
  Unsubscribe 
} from 'firebase/firestore';
import { db } from '../firebase/firebaseConfig.js';
import { eventBus } from '../core/EventBus.js';

export interface ChatMessage {
  id?: string;
  sender: string;
  text: string;
  timestamp: number;
  channel?: 'world' | 'guild' | 'system' | 'team';
  isSystem?: boolean;
}

export class FirebaseChatService {
  private static instance: FirebaseChatService;
  private unsubscribeListener: Unsubscribe | null = null;
  private isSubscribed = false;

  public static getInstance(): FirebaseChatService {
    if (!FirebaseChatService.instance) {
      FirebaseChatService.instance = new FirebaseChatService();
    }
    return FirebaseChatService.instance;
  }

  /**
   * Gửi tin nhắn lên kênh thế giới (lưu trữ Firestore & realtime tới toàn bộ người chơi)
   */
  public async sendMessage(sender: string, text: string, isSystem = false): Promise<boolean> {
    const trimmed = text.trim();
    if (!trimmed) return false;

    const packet: ChatMessage = {
      sender: sender || 'Đạo Hữu',
      text: trimmed,
      timestamp: Date.now(),
      channel: 'world',
      isSystem: isSystem
    };

    try {
      await addDoc(collection(db, 'world_chat'), packet);
      return true;
    } catch (err) {
      console.warn('⚠️ [Firebase Chat] Lỗi gửi tin Firestore, phát qua EventBus nội bộ:', err);
      // Fallback cục bộ khi offline
      eventBus.emit('chat:received', {
        sender: packet.sender,
        text: packet.text,
        isSystem: packet.isSystem
      });
      return false;
    }
  }

  /**
   * Đăng ký lắng nghe tin nhắn Realtime qua Firestore onSnapshot
   */
  public subscribeChat(onMessageReceived?: (msg: ChatMessage) => void): () => void {
    if (this.isSubscribed && this.unsubscribeListener) {
      return () => this.unsubscribe();
    }

    try {
      const q = query(
        collection(db, 'world_chat'),
        orderBy('timestamp', 'asc'),
        limit(40)
      );

      this.unsubscribeListener = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data() as ChatMessage;
            data.id = change.doc.id;

            // Chuyển tiếp tới EventBus để ChatComponent hiển thị
            eventBus.emit('chat:received', {
              sender: data.sender,
              text: data.text,
              isSystem: data.isSystem
            });

            if (onMessageReceived) {
              onMessageReceived(data);
            }
          }
        });
      }, (error) => {
        // Bắt lỗi im lặng, tránh spam warning đỏ console
        console.debug('ℹ️ [Firebase Chat Listener]:', error.message);
      });

      this.isSubscribed = true;
    } catch (err) {
      console.warn('⚠️ [Firebase Chat] Không thể mở kết nối realtime chat:', err);
    }

    return () => this.unsubscribe();
  }

  /**
   * Ngắt lắng nghe chat
   */
  public unsubscribe(): void {
    if (this.unsubscribeListener) {
      this.unsubscribeListener();
      this.unsubscribeListener = null;
      this.isSubscribed = false;
    }
  }
}

export const firebaseChat = FirebaseChatService.getInstance();
