import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signInWithPopup,
  GoogleAuthProvider,
  signOut, 
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  collection, 
  query, 
  where 
} from 'firebase/firestore';
import { auth, db } from '../firebase/firebaseConfig.js';

export const USERNAME_REGEX = /^[a-z][a-z0-9]{3,19}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(raw: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = normalizeUsername(raw);
  if (!USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Tên đăng nhập phải dài 4–20 ký tự, bắt đầu bằng chữ cái, chỉ gồm chữ thường không dấu (a-z) và số (0-9). Ví dụ: nguyen2637'
    };
  }
  return { valid: true, normalized };
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  photoURL?: string;
  role: string;
  createdAt: number;
}

export class FirebaseAuthService {
  private static instance: FirebaseAuthService;
  public currentUser: UserProfile | null = null;
  public firebaseUser: User | null = null;

  private constructor() {
    this.restoreLocalUser();
    onAuthStateChanged(auth, async (user) => {
      this.firebaseUser = user;
      if (user) {
        await this.syncUserProfile(user);
      }
    });
  }

  public static getInstance(): FirebaseAuthService {
    if (!FirebaseAuthService.instance) {
      FirebaseAuthService.instance = new FirebaseAuthService();
    }
    return FirebaseAuthService.instance;
  }

  private restoreLocalUser(): void {
    const saved = localStorage.getItem('tien_canh_user');
    if (saved) {
      try {
        this.currentUser = JSON.parse(saved);
      } catch {
        this.currentUser = null;
      }
    }
  }

  /**
   * Chuyển đổi tên tài khoản (username) thành email hợp lệ với Firebase nếu người dùng chỉ nhập username
   */
  public resolveEmail(identifier: string): string {
    const trimmed = identifier.trim().toLowerCase();
    if (trimmed.includes('@')) {
      return trimmed;
    }
    // Tự động map định dạng sinh viên: <username>@tiencanh.vn
    return `${trimmed}@tiencanh.vn`;
  }

  /**
   * Đăng ký tài khoản mới bằng Firebase Auth & lưu hồ sơ vào Firestore
   */
  public async register(
    username: string, 
    emailInput: string, 
    password: string
  ): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
    try {
      const check = validateUsername(username);
      if (!check.valid) {
        return { success: false, error: check.error };
      }
      const normalizedUsername = check.normalized;
      const email = emailInput.trim() ? emailInput.trim().toLowerCase() : this.resolveEmail(normalizedUsername);

      // 0. Kiểm tra trùng tên đăng nhập trên Firestore
      try {
        const q = query(collection(db, 'users'), where('username', '==', normalizedUsername));
        const snap = await getDocs(q);
        if (!snap.empty) {
          return { success: false, error: `Tên đăng nhập [${normalizedUsername}] đã có người sử dụng!` };
        }
      } catch {
        // Bỏ qua nếu offline hoặc rules chưa cho phép đọc trước khi auth
      }
      
      // 1. Tạo tài khoản trên Firebase Authentication
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const user = cred.user;

      // 2. Cập nhật display name (đồng nhất chữ thường không dấu)
      await updateProfile(user, { displayName: normalizedUsername });

      // 3. Tạo hồ sơ người chơi trong Firestore
      const userProfile: UserProfile = {
        id: user.uid,
        username: normalizedUsername,
        email: email,
        role: normalizedUsername === 'admin' ? 'admin' : 'player',
        createdAt: Date.now()
      };

      try {
        await setDoc(doc(db, 'users', user.uid), userProfile);
      } catch (fsErr) {
        console.warn('⚠️ [Firestore] Chưa lưu được profile lên Firestore (sử dụng local state):', fsErr);
      }

      this.currentUser = userProfile;
      localStorage.setItem('tien_canh_user', JSON.stringify(userProfile));
      localStorage.setItem('tien_canh_token', await user.getIdToken());
      void this.syncUserToServer(userProfile, 'firebase');

      return { success: true, user: userProfile };
    } catch (err: any) {
      let message = err.message || 'Đăng ký thất bại';
      if (err.code === 'auth/email-already-in-use') {
        message = 'Tên tài khoản hoặc email này đã tồn tại trong Tiên Môn!';
      } else if (err.code === 'auth/weak-password') {
        message = 'Mật khẩu quá ngắn, vui lòng nhập ít nhất 6 ký tự!';
      } else if (err.code === 'auth/invalid-email') {
        message = 'Địa chỉ email không hợp lệ!';
      }
      return { success: false, error: message };
    }
  }

  /**
   * Đăng nhập tài khoản bằng Firebase Auth
   */
  public async login(
    identifier: string, 
    password: string
  ): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
    try {
      let email = this.resolveEmail(identifier);

      // Nếu người dùng nhập username, kiểm tra xem có email thật trong Firestore không
      if (!identifier.includes('@')) {
        const normalizedId = normalizeUsername(identifier);
        try {
          const q = query(collection(db, 'users'), where('username', '==', normalizedId));
          const snap = await getDocs(q);
          if (!snap.empty) {
            const data = snap.docs[0].data();
            if (data.email) email = data.email;
          }
        } catch {
          // Bỏ qua nếu offline, tiếp tục với email chuẩn hóa
        }
      }

      // 1. Đăng nhập Firebase Auth
      let cred;
      try {
        cred = await signInWithEmailAndPassword(auth, email, password);
      } catch (authErr: any) {
        // Hỗ trợ tài khoản demo cho sinh viên trải nghiệm nhanh
        const isDemo = ['admin', 'nguyenduy', 'tieuthuan', 'daohuuxuantu'].includes(identifier.toLowerCase());
        if (isDemo && (authErr.code === 'auth/user-not-found' || authErr.code === 'auth/invalid-credential')) {
          console.log(`⚡ [Firebase] Tự động tạo tài khoản kiểm thử [${identifier}]...`);
          return await this.register(identifier, `${identifier}@tiencanh.vn`, password);
        }
        throw authErr;
      }

      const user = cred.user;
      const profile = await this.syncUserProfile(user, identifier);

      return { success: true, user: profile };
    } catch (err: any) {
      let message = err.message || 'Đăng nhập thất bại';
      if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
        message = 'Tài khoản hoặc mật khẩu không chính xác!';
      } else if (err.code === 'auth/too-many-requests') {
        message = 'Đăng nhập sai quá nhiều lần, vui lòng thử lại sau ít phút!';
      }
      return { success: false, error: message };
    }
  }

  /**
   * Đăng nhập nhanh bằng tài khoản Google (Google Sign-In Pop-up)
   */
  public async loginWithGoogle(): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;

      const profile = await this.syncUserProfile(user, user.displayName || 'Đạo Hữu Google');
      return { success: true, user: profile };
    } catch (err: any) {
      let message = err.message || 'Đăng nhập Google thất bại';
      if (err.code === 'auth/popup-closed-by-user') {
        message = 'Đạo hữu đã đóng cửa sổ đăng nhập Google!';
      } else if (err.code === 'auth/cancelled-popup-request') {
        message = 'Yêu cầu đăng nhập Google đã bị hủy.';
      } else if (err.code === 'auth/popup-blocked') {
        message = 'Trình duyệt đã chặn Pop-up. Vui lòng cho phép Pop-up để đăng nhập!';
      }
      return { success: false, error: message };
    }
  }

  /**
   * Đồng bộ tài khoản Firebase sang Backend/MongoDB (không chặn luồng đăng nhập nếu server tạm offline)
   */
  private async syncUserToServer(profile: UserProfile, authProvider: 'firebase' | 'google' = 'firebase'): Promise<void> {
    try {
      await fetch('/api/sync/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: profile.id,
          username: profile.username,
          email: profile.email,
          photoURL: profile.photoURL,
          authProvider,
          role: profile.role,
          createdAt: profile.createdAt
        })
      });
    } catch {
      // Bỏ qua nếu server tạm chưa bật
    }
  }

  /**
   * Đồng bộ thông tin người dùng từ Firestore hoặc tạo profile mới
   */
  private async syncUserProfile(user: User, fallbackUsername?: string): Promise<UserProfile> {
    let profile: UserProfile = {
      id: user.uid,
      username: user.displayName || fallbackUsername || user.email?.split('@')[0] || 'Đạo Hữu',
      email: user.email || '',
      photoURL: user.photoURL || '',
      role: (user.displayName || fallbackUsername || '').toLowerCase() === 'admin' ? 'admin' : 'player',
      createdAt: Date.now()
    };

    try {
      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        profile = { ...profile, ...(snap.data() as UserProfile) };
        if (user.photoURL && !profile.photoURL) {
          profile.photoURL = user.photoURL;
        }
      } else {
        await setDoc(userRef, profile);
      }
    } catch (e) {
      console.warn('⚠️ [Firestore] Không thể đọc profile Firestore, dùng dữ liệu Firebase Auth');
    }

    this.currentUser = profile;
    localStorage.setItem('tien_canh_user', JSON.stringify(profile));
    try {
      const token = await user.getIdToken();
      localStorage.setItem('tien_canh_token', token);
    } catch {}

    const isGoogle = user.providerData?.some(p => p.providerId === 'google.com');
    void this.syncUserToServer(profile, isGoogle ? 'google' : 'firebase');

    return profile;
  }

  /**
   * Khôi phục mật khẩu gửi link về email qua Firebase
   */
  public async resetPassword(identifier: string): Promise<{ success: boolean; message: string; error?: string }> {
    try {
      const email = this.resolveEmail(identifier);
      await sendPasswordResetEmail(auth, email);
      return { 
        success: true, 
        message: `Mật thư khôi phục mật khẩu đã được gửi đến [${email}]. Đạo hữu hãy kiểm tra hòm thư!` 
      };
    } catch (err: any) {
      return { success: false, message: '', error: err.message || 'Không thể gửi email khôi phục mật khẩu' };
    }
  }

  /**
   * Đăng xuất
   */
  public async logout(): Promise<void> {
    try {
      await signOut(auth);
    } catch {}
    this.currentUser = null;
    this.firebaseUser = null;
    localStorage.removeItem('tien_canh_user');
    localStorage.removeItem('tien_canh_token');
  }
}

export const firebaseAuth = FirebaseAuthService.getInstance();
