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

export interface GameAnnouncement {
  id?: string;
  title: string;
  message: string;
  type: 'system' | 'event' | 'maintenance' | 'breakthrough';
  timestamp: number;
}

export class FirebaseNotificationService {
  private static instance: FirebaseNotificationService;
  private unsubscribeListener: Unsubscribe | null = null;

  public static getInstance(): FirebaseNotificationService {
    if (!FirebaseNotificationService.instance) {
      FirebaseNotificationService.instance = new FirebaseNotificationService();
    }
    return FirebaseNotificationService.instance;
  }

  /**
   * Lắng nghe thông báo hệ thống Realtime qua Firestore onSnapshot
   */
  public subscribeNotifications(onNotify?: (announcement: GameAnnouncement) => void): () => void {
    try {
      const q = query(
        collection(db, 'announcements'),
        orderBy('timestamp', 'desc'),
        limit(10)
      );

      let isInitial = true;
      this.unsubscribeListener = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data() as GameAnnouncement;
            data.id = change.doc.id;

            // Bỏ qua tin cũ hơn 1 tiếng khi mới load lại trang
            if (isInitial && Date.now() - (data.timestamp || 0) > 3600000) {
              return;
            }

            // Hiển thị banner giữa màn hình cho người chơi
            const icon = data.type === 'breakthrough' ? '⚡' : data.type === 'event' ? '🎁' : '📢';
            eventBus.emit('ui:banner', `${icon} [${data.title}]: ${data.message}`);

            if (onNotify) {
              onNotify(data);
            }
          }
        });
        isInitial = false;
      }, (err) => {
        // Bắt lỗi im lặng, tránh spam warning đỏ console
        console.debug('ℹ️ [Firebase Notifications]:', err.message);
      });
    } catch (e) {
      console.warn('⚠️ [Firebase Notifications] Không thể khởi động listener thông báo:', e);
    }

    return () => {
      if (this.unsubscribeListener) {
        this.unsubscribeListener();
        this.unsubscribeListener = null;
      }
    };
  }

  /**
   * Phát thông báo toàn máy chủ (Admin hoặc Sự kiện đột phá)
   */
  public async broadcast(
    title: string, 
    message: string, 
    type: 'system' | 'event' | 'maintenance' | 'breakthrough' = 'system'
  ): Promise<boolean> {
    try {
      await addDoc(collection(db, 'announcements'), {
        title,
        message,
        type,
        timestamp: Date.now()
      });
      return true;
    } catch {
      // Fallback
      eventBus.emit('ui:banner', `📢 [${title}]: ${message}`);
      return false;
    }
  }
}

export const firebaseNotification = FirebaseNotificationService.getInstance();
