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
}

export const STORY_NPCS: NPCDef[] = [
  {
    id: 'lam_thanh_vu',
    name: 'Lâm Thanh Vũ',
    role: 'Sư Huynh Tiếp Dẫn',
    avatar: '⚔️',
    x: 2.8,
    y: -3.22,
    z: 70.0,
    robeColor: 0x1e40af,
    haloColor: 0x38bdf8,
    greeting: '“Muốn gia nhập Thiên Hà Tông ta, phải vượt qua Tam Quan Khảo Nghiệm mới có tư cách bước lên tiên lộ!”',
  },
  {
    id: 'tran_mac',
    name: 'Trần Mặc',
    role: 'Chấp Sự Trắc Linh Đài',
    avatar: '🔮',
    x: -3.8,
    y: -3.22,
    z: 65.0,
    robeColor: 0x475569,
    haloColor: 0xa855f7,
    greeting: '“Đặt tay lên Trắc Linh Thạch, để xem căn cơ linh căn của ngươi có đủ tư chất cầu đạo hay không.”',
  },
  {
    id: 'to_uyen_nhi',
    name: 'Tô Uyển Nhi',
    role: 'Sư Tỷ Ngoại Môn',
    avatar: '🌸',
    x: 4.8,
    y: 0.28,
    z: -3.0,
    robeColor: 0xbe185d,
    haloColor: 0xf472b6,
    greeting: '“Hoan nghênh tiểu sư đệ tới Quảng Trường Tụ Linh! Hãy tĩnh tâm hấp thu linh khí thiên địa.”',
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
  },
  {
    id: 'sect_master',
    name: 'Mạc Thiên Hành',
    role: 'Chấp Pháp Trưởng Lão',
    avatar: '👑',
    x: 0.0,
    y: 9.10,
    z: -74.0,
    robeColor: 0x991b1b,
    haloColor: 0xfbbf24,
    greeting: '“Thiên Hà Đại Điện là nơi trang nghiêm, đệ tử nhập môn cần giữ vững đạo tâm.”',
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
