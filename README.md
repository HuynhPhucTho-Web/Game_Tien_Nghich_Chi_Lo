# 🌌 THIÊN HÀ TIÊN CẢNH - 3D MMORPG TU TIÊN HOÀN CHỈNH
### Kiến trúc tối ưu hóa hiệu năng cao: HTML/CSS + TypeScript + Three.js + Node.js (Socket.io)

Dự án đã được phân tách và tái cấu trúc toàn diện từ file đơn (monolithic HTML) thành một cấu trúc mã nguồn module hóa chuẩn công nghiệp:
- **Giao diện người dùng (HTML / Tailwind CSS)**: Thanh HP, MP, vát chéo Tiên hiệp, bản đồ mini, bản đồ lớn 9 đại khu vực, nhiệm vụ, túi đồ Càn Khôn 24 ô, chat thế giới, cụm phím kỹ năng, bảng hệ thống tu tiên Tiên Nghịch.
- **Logic game (TypeScript)**: Hệ thống nhân vật, quái vật, chiến đấu kiếm khí, nhiệm vụ 6 chương cốt truyện, 6 Đại NPC, hệ thống túi đồ và đan dược, hệ thống cảnh giới (Ngưng Khí đến Khuy Niết), thử thách đột phá kiếp lôi, nhánh tu luyện Cổ Thần.
- **Đồ họa 3D (Three.js)**: 18 quần đảo bay biên dạng hữu cơ, 7 cầu đá vòm & bậc thang cẩm thạch, 34 công trình kiến trúc cổ (Đại điện 3 tầng, tháp bát giác 5 tầng, đình lục giác, cổng tam quan), núi đá vôi phương Đông Karst, biển mây cụm nhiều tầng, hồ ngọc bích caustics (Custom GLSL), thác nước sôi bọt (Custom GLSL), ánh sáng thời khắc động (Bình Minh, Hoàng Hôn, Tinh Hà), camera 3/4 góc nhìn tối ưu 60FPS.
- **Mô hình 3D (Blender / GLB)**: Tích hợp sẵn `AssetLoader.ts` hỗ trợ tải mô hình GLB từ Blender và cơ chế fallback thủ tục thông minh không bao giờ gián đoạn trải nghiệm người chơi.
- **Backend (Node.js + Express + Socket.io + TypeScript)**: Quản lý tài khoản, lưu trữ tiến trình nhân vật vào cơ sở dữ liệu JSON, đồng bộ nhiều người chơi theo thời gian thực (Multiplayer Synchronization) với thuật toán Entity Interpolation từ 8Hz lên 60FPS mượt mà.

---

## 📁 Cấu Trúc Dự Án (`E:\game_tu_tien\Game_tu_tien`)

```
E:\game_tu_tien\Game_tu_tien\
├── client\                             # Frontend Game Client
│   ├── public\
│   │   └── models\                     # Thư mục chứa mô hình 3D Blender (.glb)
│   ├── src\
│   │   ├── core\                       # Lõi điều khiển game
│   │   │   ├── AssetLoader.ts          # Bộ nạp 3D GLB & procedural fallback
│   │   │   ├── EventBus.ts             # Hệ thống lắng nghe sự kiện decoupled
│   │   │   ├── GameEngine.ts           # Game loop chính, delta time, physics
│   │   │   └── InputManager.ts         # Quản lý phím, chuột kéo camera, raycasting
│   │   ├── data\                       # Cơ sở dữ liệu tĩnh
│   │   │   ├── archipelagoData.ts      # Tọa độ 18 đảo, 7 cầu, công trình, toán biên dạng
│   │   │   ├── cultivationData.ts      # Bảng cảnh giới Tiên Nghịch, công pháp
│   │   │   ├── itemData.ts             # Kho dữ liệu đan dược, linh bảo, vũ khí
│   │   │   ├── npcData.ts              # 6 Đại NPC cốt truyện & câu thoại
│   │   │   └── questData.ts            # Chuỗi 6 chương nhiệm vụ chính tuyến
│   │   ├── entities\                   # Thực thể 3D trong game
│   │   │   ├── BotManager.ts           # Quản lý Đạo hữu online / bots, nội suy chuyển động
│   │   │   ├── ChestEntity.ts          # Rương báu cổ, nắp mở, cooldown
│   │   │   ├── MonsterEntity.ts        # Quái Kiếm Khôi, Kiếm Linh, Kiếm Ma
│   │   │   ├── NPCEntity.ts            # 6 Đại NPC cốt truyện, pháp luân phát sáng
│   │   │   └── PlayerEntity.ts         # Nhân vật hiệp khách, tiên bào, ngự kiếm, vệt cầu vồng
│   │   ├── gfx\                        # Đồ họa 3D & Shaders
│   │   │   ├── ArchitectureBuilder.ts  # Gom cụm hàng nghìn chi tiết vào ~12 Draw Calls
│   │   │   ├── CameraController.ts     # Camera 3/4 Isometric mượt mà, zoom 18m-175m
│   │   │   ├── Environment.ts          # Bầu trời, thái dương, 3 tầng ánh sáng, sương mù
│   │   │   ├── IslandBuilder.ts        # Thuật toán sinh đảo bay hữu cơ & vách đá
│   │   │   ├── MountainBuilder.ts      # Rặng núi tiên hiệp nhiều đỉnh bất đối xứng
│   │   │   ├── NatureBuilder.ts        # Rừng trúc, rừng đào, cổ thụ & mây cụm đa tầng
│   │   │   ├── ProceduralTextures.ts   # Bộ sinh texture PBR độ phân giải cao bằng Canvas
│   │   │   ├── SceneManager.ts         # Quản lý tổng hợp cảnh Three.js
│   │   │   └── WaterAndEffects.ts      # Shaders GLSL mặt hồ ngọc bích & thác nước
│   │   ├── systems\                    # Logic gameplay
│   │   │   ├── CombatSystem.ts         # Kiếm trảm, Vạn Kiếm Quy Tông, Tụ Linh Hộ Thể
│   │   │   ├── CultivationSystem.ts    # Tu Vi, Ngộ Đạo, Độ Kiếp, Cổ Thần, Công Pháp
│   │   │   ├── InventorySystem.ts      # Túi đồ 24 ô, sử dụng linh đan, tăng chỉ số
│   │   │   ├── NetworkClient.ts        # Client Socket.io đồng bộ với máy chủ
│   │   │   └── QuestSystem.ts          # Tiến trình nhiệm vụ, tự tìm đường, đối thoại
│   │   ├── ui\                         # Các component giao diện người dùng
│   │   │   ├── ChatComponent.ts        # Khung chat thế giới, bong bóng đạo ngữ
│   │   │   ├── GDDModalComponent.ts    # Bảng Đạo Lộ Tu Tiên Tiên Nghịch [C]
│   │   │   ├── HUDComponent.ts         # Khung avatar, thanh HP/MP/Tu Vi vát chéo
│   │   │   ├── InventoryComponent.ts   # Cửa sổ Túi Càn Khôn 24 ô [I]
│   │   │   ├── MiniMapComponent.ts     # Minimap la bàn & Đại bản đồ truyền tống [Tab]
│   │   │   ├── NPCDialogComponent.ts   # Cửa sổ đối thoại NPC, lựa chọn nhân quả [E]
│   │   │   ├── PerfMenuComponent.ts    # Tùy chỉnh chất lượng đồ họa, mây, sương [M]
│   │   │   ├── QuestTrackerComponent.ts# Bảng nhiệm vụ góc trái, nút dẫn đường [G]
│   │   │   ├── SkillBarComponent.ts    # Cụm nút kỹ năng tròn phát sáng & cooldown
│   │   │   ├── UIManager.ts            # Điều phối thông báo banner và các modal
│   │   │   └── WorldOverlayComponent.ts# Nhãn tên 3D, thanh máu và số sát thương nổi
│   │   ├── main.ts                     # Điểm khởi động Client
│   │   └── style.css                   # Định kiểu CSS giao diện Tiên hiệp
│   ├── index.html                      # Cấu trúc HTML chính
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── server\                             # Backend Multiplayer & API
│   ├── src\
│   │   ├── database\                   # Lưu trữ cơ sở dữ liệu file JSON tự động
│   │   │   └── db.ts
│   │   ├── models\                     # Định nghĩa kiểu dữ liệu tài khoản, nhân vật
│   │   │   └── types.ts
│   │   ├── routes\                     # REST API (Đăng ký, đăng nhập, lưu tiến trình)
│   │   │   └── api.ts
│   │   ├── services\                   # Nghiệp vụ xác thực, thế giới online
│   │   │   ├── AuthService.ts
│   │   │   ├── CharacterService.ts
│   │   │   └── WorldService.ts
│   │   ├── socket\                     # Đồng bộ WebSocket thời gian thực
│   │   │   └── socketHandler.ts
│   │   └── server.ts                   # Điểm khởi động Express + Socket.io Server
│   ├── package.json
│   └── tsconfig.json
├── package.json                        # Script quản trị toàn bộ dự án
└── README.md
```

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Game

### Cách 1: Chạy đồng thời từ thư mục gốc
Tại thư mục `E:\game_tu_tien\Game_tu_tien`:

```bash
# 1. Cài đặt toàn bộ thư viện cho cả Client và Server
npm run install:all

# 2. Khởi động Backend Server (Port 3001) trong Terminal 1:
npm run dev:server

# 3. Khởi động Frontend Client (Port 5173) trong Terminal 2:
npm run dev:client
```

Mở trình duyệt web truy cập: `http://localhost:5173`

---

## 🎮 Bảng Phím Điều Khiển

| Phím / Thao tác | Chức năng trong game |
| :--- | :--- |
| **W, A, S, D** hoặc **Mũi tên** | Di chuyển hiệp khách theo 4 hướng |
| **Chuột trái (Kéo)** | Xoay góc nhìn camera 3/4 quanh nhân vật |
| **Chuột trái (Click vào mặt đất)** | Tự động chạy tới vị trí click (Raycasting) |
| **Lăn con lăn chuột** | Thu phóng khoảng cách camera (18m đến 175m) |
| **F** | Chuyển đổi giữa chế độ **Bộ Hành** và **Ngự Kiếm Phi Hành** |
| **Space** | Nhảy khinh công / Bay lên cao khi đang Ngự Kiếm |
| **J** | Đánh thường: **Trảm Kiếm Quang** hình trăng khuyết |
| **Phím 1** | Kỹ năng 1: **Kiếm Khí Trảm** xoay vòng xuyên phá |
| **Phím 2** | Kỹ năng 2: **Vạn Kiếm Quy Tông** (Mưa linh kiếm giáng thế) |
| **Phím 3** | Kỹ năng 3: **Tụ Linh Hộ Thể** (+Shield và hồi máu) |
| **Phím 4** | Kỹ năng 4: Kích hoạt Ngự Kiếm lướt nhanh |
| **Phím Q** | Bật / Thu hồi **Pháp Bảo Kim Hồ Lô & Tứ Đại Phi Kiếm** |
| **Phím I** | Mở **Túi Đồ Càn Khôn 24 ô** (Dùng đan dược, trang bị) |
| **Phím Tab** | Mở **Đại Bản Đồ Thế Giới & Truyền Tống Trận** 9 đại khu vực |
| **Phím C** | Mở bảng **Đạo Lộ Tu Tiên Tiên Nghịch** (Cảnh giới, Cổ Thần, Công pháp) |
| **Phím B** | Thực hiện thử thách **Thiên Lôi Kiếp Đột Phá Cảnh Giới** |
| **Phím E** | Trò chuyện với **NPC gần nhất** (Tư Đồ Nam, Huyền Đạo Tử, Lý Mộ Uyển...) |
| **Phím G** | **Tự động dẫn đường** / Truyền tống tới mục tiêu nhiệm vụ hiện tại |
| **Phím R** | Phóng **Thần Thức** quét tìm NPC, rương báu và cơ duyên xung quanh |
| **Nút M (Dưới Avatar)** | Mở menu **Cài đặt Đồ họa, Mây, Sương, Ánh sáng và Tối ưu hóa 60FPS** |

---

## 🌟 Các Tính Năng Đã Được Tối Ưu Hóa Vượt Bậc
1. **Static Geometry Batcher**: Tự động gom hàng chục nghìn đỉnh hình học của 34 tòa cung điện, tháp cổ và đảo bay vào chỉ ~12 Mesh duy nhất, giảm Draw Calls từ hàng ngàn xuống dưới 30, duy trì ổn định 60FPS trên mọi thiết bị.
2. **Entity Interpolation (Nội suy thực thể mạng)**: Làm mịn các gói tin vị trí từ nhịp mạng 8Hz-10Hz thành chuyển động mượt mà 60FPS.
3. **Bộ Shaders GLSL Tùy Biến**: Mặt nước hồ ngọc bích caustics và thác nước cuồn cuộn có bọt tung trắng xóa được xử lý trực tiếp trên GPU.
4. **Hệ Thống Lưu Tiến Trình Thông Minh**: Tự động đồng bộ máu, linh lực, cảnh giới, ngộ đạo, túi đồ và vị trí với Server Node.js qua REST API & Socket.io.
