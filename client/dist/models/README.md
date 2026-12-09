# HƯỚNG DẪN TÍCH HỢP MÔ HÌNH 3D BLENDER (.GLB) VÀO GAME

Hệ thống đã xây dựng sẵn `AssetLoader.ts` hỗ trợ tải và đồng bộ mô hình 3D chuẩn `.glb` / `.gltf` từ Blender, đồng thời có cơ chế tự động chuyển sang mô hình thủ tục chất lượng cao (procedural fallback) nếu chưa có file.

## 1. Quy ước đặt tên file mô hình:
- **Nhân vật người chơi**: Đặt tên file là `player.glb` (sẽ tự động thay thế ngoại bào, phát quan, tóc và thân thể).
- **Quái vật**:
  - `mon_1.glb` / `mon_2.glb`: Hộ Điện Kiếm Khôi
  - `mon_3.glb`: Huyền Thiết Kiếm Linh
  - `mon_4.glb`: Thượng Cổ Kiếm Ma
- **NPC Cốt Truyện**:
  - `situ_nan.glb`: Tư Đồ Nam
  - `sect_master.glb`: Huyền Đạo Tử
  - `alchemist.glb`: Vân Dật Đan Sư
  - `li_muwan.glb`: Lý Mộ Uyển
  - `sword_lord.glb`: Lăng Thiên Kiếm Tôn
  - `ancient_god.glb`: Đồ Ti Truyền Nhân
- **Vũ khí / Pháp bảo**: `sword.glb`, `gourd.glb`

## 2. Thiết lập tối ưu khi xuất file từ Blender sang GLB:
1. Đặt gốc tọa độ (Origin) tại chân nhân vật (`0, 0, 0`).
2. Chọn đơn vị: Metric, Scale = 1.0 (chiều cao nhân vật xấp xỉ 1.8m - 2.0m).
3. Trong menu Export GLTF 2.0:
   - **Format**: `glTF Binary (.glb)`
   - **Include**: Selected Objects, Custom Properties
   - **Transform**: `+Y Up`
   - **Geometry**: Apply Modifiers, Tangents, Normals
   - **Materials**: Export PBR Materials
   - **Compression**: Bật DRACO Compression nếu file mô hình nặng > 5MB để tối ưu tốc độ tải qua mạng web.
