# KẾ HOẠCH KIẾN TRÚC & PHÂN CHIA MÃ NGUỒN GAME TU TIÊN (FIREBASE + THREE.JS)
> Dành cho Sinh Viên & Nhóm Phát Triển Dự Án MMORPG Web 3D

---

## 1. TỔNG QUAN VÀ MỤC TIÊU CẢI TỔ

### 1.1. Vấn đề của kiến trúc cũ (MongoDB Atlas + Monolith Frontend)
- **MongoDB Atlas rào cản kết nối**: Sinh viên dùng mạng KTX, mạng 4G hoặc quán cà phê thường xuyên bị chặn kết nối do cơ chế IP Whitelist của MongoDB Atlas, gây lỗi không vào được game hoặc server bị đứng khi kết nối DB timeout.
- **File giao diện quá tải**: `StartupFlowComponent.ts` dài hơn 1.200 dòng, nhồi nhét cả 4 bước (Tải tài nguyên, Đăng nhập, Đăng ký, OTP, Quên mật khẩu, Chọn nhân vật, Tạo nhân vật, Vào thế giới) khiến việc sửa giao diện, đổi logic hay gỡ lỗi trở nên cực kỳ khó khăn.
- **Phụ thuộc chặt vào Server Node.js**: Nếu server Node.js restart, người chơi bị mất kết nối và không thể test riêng giao diện client hay hệ thống chat/nhân vật.

### 1.2. Giải pháp mới: Firebase Spark Cloud + Kiến trúc phân tách Component
- **100% Miễn phí & Không cần cài DB**: Sử dụng gói **Firebase Spark (Free)** của Google, cung cấp sẵn:
  - **Firebase Authentication**: Quản lý tài khoản, mật khẩu, phiên đăng nhập an toàn, không lo lộ hash hay bảo mật kém.
  - **Cloud Firestore**: Cơ sở dữ liệu NoSQL Realtime dạng tài liệu (Document/Collection), có giao diện quản lý Firebase Console trực quan trên trình duyệt.
  - **Firestore onSnapshot**: Lắng nghe dữ liệu thời gian thực (Realtime Listener) tự động cập nhật mà không cần viết socket trung gian phức tạp.
- **Tách nhỏ Component**: Mỗi màn hình một file độc lập (`ResourceLoader`, `Login`, `Register`, `ForgotPassword`, `CharacterSelect`, `WorldEntering`), được điều phối bởi `StartupFlowComponent`.

---

## 2. PHÂN LOẠI: CÁI NÀO DÙNG FIREBASE REALTIME VS CÁI NÀO DÙNG SOCKET.IO?

Khi phát triển game MMORPG cho sinh viên, việc chọn công nghệ đúng chỗ là yếu tố quyết định giữa việc **"game mượt, miễn phí"** và **"bị nghẽn mạng, tốn tiền quota"**:

| Tính Năng Game | Công Nghệ Khuyên Dùng | Cơ Chế Hoạt Động | Lý Do Kỹ Thuật Cho Sinh Viên |
|---|---|---|---|
| **Đăng Ký & Đăng Nhập** | **Firebase Auth** | Email/Password, Token JWT | Bảo mật tiêu chuẩn Google, tự động nhớ phiên đăng nhập trên trình duyệt, không cần tự hash Bcrypt trên server. |
| **Realtime World Chat** | **Firebase Firestore** | Collection `world_chat` + `onSnapshot` | Tin nhắn lưu vĩnh viễn, người chơi ở 2 máy tính khác nhau mở web lên là chat được ngay mà không cần server trung gian. |
| **Thông Báo Hệ Thống** | **Firebase Firestore** | Collection `announcements` + `onSnapshot` | Admin phát thông báo từ Firebase Console hoặc trong game, toàn bộ người chơi nhận banner tức thì. |
| **Lưu Trữ Nhân Vật (Save Game)** | **Firebase Firestore** | Collection `characters` + Debounce Auto-save | Lưu tu vi, cảnh giới, trang bị, linh thạch. Chỉ ghi khi có thay đổi quan trọng (định kỳ 1.5s - 5s), hoàn toàn nằm trong hạn mức 20.000 lượt ghi/ngày của gói miễn phí. |
| **Tọa Độ Di Chuyển 3D (X, Y, Z, Yaw)** | **Socket.IO (In-Memory RAM)** | 10Hz - 20Hz loop trên RAM | **CỰC KỲ QUAN TRỌNG:** Tọa độ 3D gửi 10 lần/giây. Nếu ghi lên Firebase sẽ làm cạn kiệt quota miễn phí trong 10 phút và độ trễ HTTP/WebSocket của Firebase (~100-300ms) không bằng Socket.IO trực tiếp (~10-20ms). |
| **Đồng Bộ Hoạt Ảnh Kỹ Năng / Đánh Quái** | **Socket.IO (Broadcasting)** | Socket event `player:cast_skill` | Tốc độ tức thì (Low Latency), không cần lưu trữ vĩnh viễn. |

---

## 3. CẤU TRÚC THƯ MỤC CLIENT SAU KHI PHÂN CHIA (REFACTORING)

```text
client/src/
├── firebase/
│   └── firebaseConfig.ts         # Khởi tạo Firebase App, Auth, Firestore, Analytics
│
├── services/                     # Lớp dịch vụ kết nối Firebase độc lập
│   ├── firebaseAuthService.ts    # Xử lý Đăng nhập, Đăng ký, Quên mật khẩu, Map Username
│   ├── firebaseCharacterService.ts # Quản lý nhân vật, lưu tu vi, tạo/xóa nhân vật Firestore
│   ├── firebaseChatService.ts    # Realtime Chat (onSnapshot, sendMessage)
│   └── firebaseNotificationService.ts # Realtime Announcements & Thông báo hệ thống
│
├── ui/
│   ├── startup/                  # TÁCH RIÊNG CÁC COMPONENT KHỞI ĐỘNG (DỄ BẢO TRÌ)
│   │   ├── ResourceLoaderComponent.ts   # Bước 1: Thanh tải tài nguyên game 0-100%
│   │   ├── LoginComponent.ts            # Bước 2a: Form đăng nhập + Tài khoản kiểm thử nhanh
│   │   ├── RegisterComponent.ts         # Bước 2b: Form đăng ký tài khoản + Xác thực OTP
│   │   ├── ForgotPasswordComponent.ts   # Bước 2c: Khôi phục mật khẩu gửi qua email
│   │   ├── CharacterSelectComponent.ts  # Bước 3: Danh sách & Khởi tạo nhân vật (Kiếm Tu, Cổ Thần, Pháp Tu)
│   │   └── WorldEnteringComponent.ts    # Bước 4: Chuyển cảnh tiến nhập thế giới 3D
│   │
│   ├── StartupFlowComponent.ts   # Controller điều phối chung các bước trên (~250 dòng)
│   ├── ChatComponent.ts          # Giao diện khung chat, bong bóng chat trên đầu
│   ├── HUDComponent.ts           # Thanh máu, linh lực, tu vi, avatar, cảnh giới
│   ├── InventoryComponent.ts     # Túi đồ, trang bị nhân vật
│   ├── NPCDialogComponent.ts     # Hộp thoại NPC cốt truyện
│   └── UIManager.ts              # Quản lý tất cả các UI component
│
├── core/
│   ├── GameEngine.ts             # Vòng lặp Three.js, lắng nghe EventBus, gắn kết Firebase
│   └── EventBus.ts               # Hệ thống Pub/Sub nội bộ không phụ thuộc
└── systems/
    └── NetworkClient.ts          # Socket.IO client đồng bộ vị trí di chuyển và đánh quái
```

---

## 4. THIẾT KẾ CƠ SỞ DỮ LIỆU FIRESTORE ĐƠN GIẢN CHO SINH VIÊN

Sinh viên có thể mở trực tiếp [Firebase Console](https://console.firebase.google.com/) để xem, thêm, sửa, xóa dữ liệu:

### 4.1. Collection `users`
Mỗi tài khoản là 1 document có ID trùng với `user.uid` của Firebase Auth:
```json
{
  "id": "u_firebase_uid_123",
  "username": "nguyenduy",
  "email": "nguyenduy@tiencanh.vn",
  "role": "player",
  "createdAt": 1732520000000
}
```

### 4.2. Collection `characters`
Mỗi nhân vật là 1 document độc lập:
```json
{
  "userId": "u_firebase_uid_123",
  "name": "Vương Lâm",
  "title": "Tán Tu Nhập Thế",
  "faction": "Vô Cực Kiếm Tôn",
  "spiritualRoot": "Thiên Linh Căn (Thủy • Lôi)",
  "realmIndex": 1,
  "tuViExp": 120,
  "spiritStones": 500,
  "lifespanRemaining": 100,
  "lifespanMax": 100,
  "questIndex": 0,
  "questProgress": 0,
  "inventory": [
    { "id": "wood_sword", "name": "Mộc Kiếm Tân Thủ", "type": "weapon", "count": 1 },
    { "id": "ling_stone", "name": "Hạ Phẩm Linh Thạch", "type": "currency", "count": 500 }
  ],
  "serverId": "s1",
  "updatedAt": 1732521000000
}
```

### 4.3. Collection `world_chat`
Lưu tin nhắn thế giới:
```json
{
  "sender": "Vương Lâm",
  "text": "Đạo hữu nào cùng ta đi săn Yêu Thú ở Cổ Thần Chi Địa không?",
  "timestamp": 1732521500000,
  "channel": "world",
  "isSystem": false
}
```

### 4.4. Collection `announcements`
Lưu thông báo hệ thống / thông báo đột phá:
```json
{
  "title": "Đột Phá Tiên Thiên",
  "message": "Chúc mừng đạo hữu [Vương Lâm] đã đột phá Hóa Thần Kỳ thành công!",
  "type": "breakthrough",
  "timestamp": 1732522000000
}
```

---

## 5. HƯỚNG DẪN CẤU HÌNH FIRESTORE SECURITY RULES (CHO SINH VIÊN BẢO VỆ ĐỒ ÁN)

Để sinh viên chạy thử nghiệm và kiểm thử trơn tru mà không bị chặn quyền đọc/ghi trên Firebase, vào tab **Firestore Database -> Rules** trên Firebase Console và cấu hình:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Cho phép đọc/ghi tài khoản và nhân vật cho người dùng đã đăng nhập hoặc kiểm thử
    match /users/{userId} {
      allow read, write: if true;
    }
    match /characters/{charId} {
      allow read, write: if true;
    }
    // Cho phép mọi người đọc và gửi tin nhắn chat thế giới
    match /world_chat/{msgId} {
      allow read, create: if true;
    }
    // Cho phép đọc thông báo hệ thống
    match /announcements/{annId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
  }
}
```

---

## 6. HƯỚNG DẪN CHẠY GAME

### Khởi động môi trường phát triển (Dev Client):
```bash
npm --prefix client run dev
```
Trình duyệt sẽ mở tại: `http://localhost:5173`. Bạn có thể đăng nhập ngay bằng nút chọn nhanh tài khoản kiểm thử (`admin`, `nguyenduy`, `tieuthuan`) hoặc tạo tài khoản mới. Toàn bộ tài khoản và nhân vật sẽ được lưu trực tiếp trên Firebase Cloud!

### Chạy kèm Game Server Node.js (Nếu cần đồng bộ di chuyển nhiều người chơi):
```bash
npm --prefix server run dev
```
Server chạy tại: `http://localhost:3000`.
