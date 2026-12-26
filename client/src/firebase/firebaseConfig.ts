import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Cấu hình Firebase cho dự án Tiên Nghịch - Thiên Hà Tiên Cảnh
export const firebaseConfig = {
  apiKey: "AIzaSyAa-x8X9kdZdItAsE0_bALbOGrNN3cjyXo",
  authDomain: "tiennghich-9a137.firebaseapp.com",
  projectId: "tiennghich-9a137",
  storageBucket: "tiennghich-9a137.firebasestorage.app",
  messagingSenderId: "698622664441",
  appId: "1:698622664441:web:b78ef154e2ca38bdc84c28",
  measurementId: "G-66FV8KN10D"
};

// Khởi tạo Firebase App
export const app = initializeApp(firebaseConfig);

// Khởi tạo Authentication
export const auth = getAuth(app);

// Khởi tạo Firestore Database
export const db = getFirestore(app);

// Khởi tạo Analytics bằng dynamic import để nếu trình duyệt/ad-blocker chặn firebase_analytics.js thì game vẫn vào bình thường
export let analytics: any = null;
if (typeof window !== 'undefined') {
  import('firebase/analytics')
    .then(async ({ getAnalytics, isSupported }) => {
      if (await isSupported()) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {});
}
