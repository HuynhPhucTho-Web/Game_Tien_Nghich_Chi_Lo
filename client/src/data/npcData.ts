export interface NPCDef {
  id: string;
  name: string;
  role: string;
  avatar: string;
  x: number;
  y: number;
  z: number;
  exactY?: boolean;
  rotY?: number;
  robeColor: number;
  haloColor: number;
  greeting: string;
  modelPath?: string;
  modelScale?: number;
  talkingAnimPath?: string;
  walkingAnimPath?: string;
  patrolRadius?: number;
  patrolBounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export const STORY_NPCS: NPCDef[] = [
  {
    id: 'tran_mac',
    name: 'Trần Mặc',
    role: 'Chấp Sự Tiếp Dẫn & Trắc Linh Đài',
    avatar: '🔮',
    x: -3.8,
    y: -3.22,
    z: 65.0,
    robeColor: 0x475569,
    haloColor: 0xa855f7,
    greeting: '“Muốn gia nhập Thiên Hà Tông ta, trước tiên hãy đặt tay lên Trắc Linh Đài kiểm tra linh căn và vượt qua khảo nghiệm!”',
    modelPath: '/models/npc/NPC_tran_mac.glb',
    modelScale: 0.83,
    talkingAnimPath: '/models/npc/NPC_tran_mac_talking.glb',
    walkingAnimPath: '/models/npc/NPC_tran_mac_walking.glb',
    patrolRadius: 2.6,
  },
  {
    id: 'situ_nan',
    name: 'Tư Đồ Nam',
    role: 'Thiên Nghịch Tàn Hồn',
    avatar: '☯️',
    x: 0.0,
    y: 0.28,
    z: -8.2,
    robeColor: 0x7c2d12,
    haloColor: 0xf59e0b,
    greeting: '“Thuận thiên vi phàm, nghịch thiên vi tiên! Tiểu tử, cơ duyên của ngươi đã tới!”',
    modelPath: '/models/npc/NPC_tu_do_nam.glb',
    modelScale: 1.0,
    talkingAnimPath: '/models/npc/NPC_tu_do_nam_talking.glb',
    walkingAnimPath: '/models/npc/NPC_tu_do_nam_walking.glb',
    patrolRadius: 3.2,
  },
  {
    id: 'sect_master',
    name: 'Mạc Thiên Hành',
    role: 'Chấp Pháp Trưởng Lão',
    avatar: '👑',
    x: 0.0,
    y: 11.32,
    z: -78.85,
    exactY: true,
    robeColor: 0x991b1b,
    haloColor: 0xfbbf24,
    greeting: '“Thiên Hà Đại Điện là nơi trang nghiêm, đệ tử nhập môn cần giữ vững đạo tâm.”',
    modelPath: '/models/npc/NPC_mac_thien_hanh.glb',
    modelScale: 0.82,
    talkingAnimPath: '/models/npc/NPC_mac_thien_hanh_talking.glb',
    walkingAnimPath: '/models/npc/NPC_mac_thien_hanh_walking.glb',
    patrolRadius: 12.0,
    patrolBounds: { minX: -12.0, maxX: 12.0, minZ: -79.85, maxZ: -77.85 },
  },
  {
    id: 'ly_mo_uyen',
    name: 'Lý Mộ Uyển',
    role: 'Đan Đỉnh Dược Sư',
    avatar: '🌿',
    x: -62.5,
    y: 4.0,
    z: -28.0,
    robeColor: 0x065f46,
    haloColor: 0x34d399,
    greeting: '“Luyện đan chú trọng hỏa hầu và tâm tĩnh, đừng để tạp niệm quấy nhiễu.”',
  },
  {
    id: 'huyen_dao_tu',
    name: 'Huyền Đạo Tử',
    role: 'Tàng Kinh Các Chủ',
    avatar: '📜',
    x: 54.0,
    y: 4.82,
    z: -31.0,
    robeColor: 0x312e81,
    haloColor: 0x818cf8,
    greeting: '“Vạn quyển tiên pháp đều nằm trong Tàng Kinh Các, hữu duyên tất ngộ.”',
  },
  {
    id: 'shop_keeper',
    name: 'Lão Bản Thương Điếm',
    role: 'Chưởng Quầy Cửa Hàng',
    avatar: '🏪',
    x: 16.28,
    y: 1.00,
    z: -6.60,
    exactY: true,
    rotY: Math.atan2(-14.5, 7.5),
    robeColor: 0x92400e,
    haloColor: 0xfbbf24,
    greeting: '“Khách quan muốn bán chiến lợi phẩm săn thú từ Vườn Địa Đàng hay sắm linh kiếm, đan dược? Ta đều thu mua giá hậu hĩnh!”',
  },
];

export const DAOIST_NAMES: string[] = [
  'Thanh Phong Đạo Nhân',
  'Mộc Thanh Tuyết',
  'Huyền Minh Tử',
  'Lục Tuyết Kỳ',
  'Tiêu Viêm Đạo Hữu',
  'Vân Vận Tiên Tử',
  'Hàn Lập Tán Tu',
  'Nam Cung Uyển',
  'Tô Minh Cổ Tu',
  'Bạch Tiểu Thuần',
  'Diệp Phàm',
  'Cơ Tử Nguyệt'
];
