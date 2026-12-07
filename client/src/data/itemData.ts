export interface ItemDef {
  id: string;
  name: string;
  type: 'pill' | 'equipment' | 'material' | 'artifact';
  icon: string;
  quality: 'common' | 'rare' | 'epic' | 'legendary';
  description: string;
  effect: {
    hp?: number;
    mp?: number;
    shield?: number;
    tuVi?: number;
    comprehension?: number;
    lifespan?: number;
    atk?: number;
    def?: number;
  };
}

export const ITEM_DATABASE: Record<string, ItemDef> = {
  ngung_khi_dan: {
    id: 'ngung_khi_dan',
    name: 'Ngưng Khí Đan',
    type: 'pill',
    icon: '💊',
    quality: 'common',
    description: 'Linh đan luyện từ Linh Thảo trăm năm, giúp đệ tử Ngưng Khí tăng tiến tu vi nhanh chóng.',
    effect: { tuVi: 450, comprehension: 12, mp: 300 }
  },
  truc_co_dan: {
    id: 'truc_co_dan',
    name: 'Trúc Cơ Linh Đan',
    type: 'pill',
    icon: '✨',
    quality: 'rare',
    description: 'Đan dược quý giá dùng để phá vỡ bình cảnh Ngưng Khí viên mãn tiến vào Trúc Cơ Kỳ.',
    effect: { tuVi: 1200, comprehension: 35, hp: 500 }
  },
  tay_tuy_dan: {
    id: 'tay_tuy_dan',
    name: 'Cửu Chuyển Tẩy Tủy Đan',
    type: 'pill',
    icon: '🧪',
    quality: 'epic',
    description: 'Tẩy kinh phạt tủy, gia tăng thọ nguyên và cường hóa căn cốt thân thể.',
    effect: { lifespan: 20, shield: 350, hp: 600 }
  },
  ho_than_phu: {
    id: 'ho_than_phu',
    name: 'Huyền Vũ Hộ Thân Phù',
    type: 'artifact',
    icon: '🛡️',
    quality: 'rare',
    description: 'Bùa chú hộ mệnh khắc ấn Huyền Vũ Linh Văn, lập tức tạo ra khiên hộ thân 350 Shield.',
    effect: { shield: 350 }
  },
  thanh_phong_kiem: {
    id: 'thanh_phong_kiem',
    name: 'Thanh Phong Kiếm',
    type: 'equipment',
    icon: '⚔️',
    quality: 'common',
    description: 'Hạ phẩm linh kiếm đúc từ Huyền Thiết ngàn năm, sắc bén vô cùng.',
    effect: { atk: 35 }
  },
  thien_nghich_chau: {
    id: 'thien_nghich_chau',
    name: 'Thiên Nghịch Châu (Bảo Vật)',
    type: 'artifact',
    icon: '🔮',
    quality: 'legendary',
    description: 'Chí bảo Nghịch Thiên đoạt tạo hóa, bên trong có tàn hồn Tư Đồ Nam ẩn ngụ, gia trì toàn bộ chỉ số.',
    effect: { atk: 80, def: 50, comprehension: 50, tuVi: 2000 }
  },
  van_nam_linh_thao: {
    id: 'van_nam_linh_thao',
    name: 'Vạn Năm Linh Chi',
    type: 'material',
    icon: '🍄',
    quality: 'rare',
    description: 'Dược liệu quý hiếm mọc trên vách đá Đan Đỉnh Điện, dùng để luyện chế Thần Đan.',
    effect: { hp: 400, mp: 400 }
  }
};
