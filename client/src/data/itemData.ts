export interface ItemDef {
  id: string;
  name: string;
  type: 'pill' | 'equipment' | 'material' | 'artifact';
  icon: string;
  quality: 'common' | 'rare' | 'epic' | 'legendary';
  description: string;
  buyPrice?: number;
  sellPrice?: number;
  shopCategory?: 'weapon' | 'pill' | 'herb' | 'artifact';
  isSword?: boolean;
  isHuntingLoot?: boolean;
  modelPath?: string;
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
  hoi_khi_dan: {
    id: 'hoi_khi_dan',
    name: 'Hồi Khí Đan',
    type: 'pill',
    shopCategory: 'pill',
    icon: '🫧',
    quality: 'common',
    buyPrice: 60,
    sellPrice: 20,
    description: 'Đan dược nhập môn giúp bổ sung nhanh 400 Khí Huyết và 250 Linh Lực.',
    effect: { hp: 400, mp: 250 }
  },
  ngung_khi_dan: {
    id: 'ngung_khi_dan',
    name: 'Ngưng Khí Đan',
    type: 'pill',
    shopCategory: 'pill',
    icon: '💊',
    quality: 'common',
    buyPrice: 120,
    sellPrice: 40,
    description: 'Linh đan luyện từ Linh Thảo trăm năm, giúp đệ tử Ngưng Khí tăng tiến tu vi nhanh chóng.',
    effect: { tuVi: 450, comprehension: 12, mp: 300 }
  },
  truc_co_dan: {
    id: 'truc_co_dan',
    name: 'Trúc Cơ Linh Đan',
    type: 'pill',
    shopCategory: 'pill',
    icon: '✨',
    quality: 'rare',
    buyPrice: 450,
    sellPrice: 150,
    description: 'Đan dược quý giá dùng để phá vỡ bình cảnh Ngưng Khí viên mãn tiến vào Trúc Cơ Kỳ.',
    effect: { tuVi: 1200, comprehension: 35, hp: 500 }
  },
  tay_tuy_dan: {
    id: 'tay_tuy_dan',
    name: 'Cửu Chuyển Tẩy Tủy Đan',
    type: 'pill',
    shopCategory: 'pill',
    icon: '🧪',
    quality: 'epic',
    buyPrice: 700,
    sellPrice: 250,
    description: 'Tẩy kinh phạt tủy, gia tăng thọ nguyên và cường hóa căn cốt thân thể.',
    effect: { lifespan: 20, shield: 350, hp: 600 }
  },
  ket_dan_bao_dan: {
    id: 'ket_dan_bao_dan',
    name: 'Kết Đan Bảo Đan',
    type: 'pill',
    shopCategory: 'pill',
    icon: '🔮',
    quality: 'legendary',
    buyPrice: 1800,
    sellPrice: 650,
    description: 'Bảo đan thượng phẩm trợ lực Trúc Cơ hậu kỳ ngưng tụ Kim Đan, tăng đại lượng Tu Vi & Ngộ Đạo.',
    effect: { tuVi: 3600, comprehension: 90, hp: 1000, mp: 800 }
  },
  linh_thao_tram_nam: {
    id: 'linh_thao_tram_nam',
    name: 'Linh Thảo Trăm Năm',
    type: 'material',
    shopCategory: 'herb',
    icon: '🌿',
    quality: 'common',
    buyPrice: 45,
    sellPrice: 15,
    description: 'Dược liệu cơ bản hấp thụ linh khí nhật nguyệt, có thể ăn trực tiếp để hồi phục linh lực & tu vi nhẹ.',
    effect: { mp: 180, tuVi: 120 }
  },
  tu_tinh_thao: {
    id: 'tu_tinh_thao',
    name: 'Tử Tinh Thảo',
    type: 'material',
    shopCategory: 'herb',
    icon: '🪻',
    quality: 'rare',
    buyPrice: 110,
    sellPrice: 40,
    description: 'Linh thảo sắc tím sinh trưởng nơi linh mạch hội tụ, hỗ trợ dưỡng thần và tăng Ngộ Đạo.',
    effect: { tuVi: 320, comprehension: 15, hp: 220 }
  },
  bang_tam_lien: {
    id: 'bang_tam_lien',
    name: 'Băng Tâm Liên',
    type: 'material',
    shopCategory: 'herb',
    icon: '🪷',
    quality: 'epic',
    buyPrice: 260,
    sellPrice: 95,
    description: 'Thanh liên hàn ngọc giúp thanh tâm trừ tạp niệm, phục hồi mạnh Khí Huyết & Linh Lực.',
    effect: { hp: 650, mp: 550, comprehension: 22 }
  },
  thien_nien_ha_thu_o: {
    id: 'thien_nien_ha_thu_o',
    name: 'Thiên Niên Hà Thủ Ô',
    type: 'material',
    shopCategory: 'herb',
    icon: '🌱',
    quality: 'epic',
    buyPrice: 520,
    sellPrice: 180,
    description: 'Dược liệu ngàn năm cực hiếm, bồi bổ nguyên khí và kéo dài thọ nguyên cho tu sĩ.',
    effect: { lifespan: 12, hp: 800, tuVi: 700 }
  },
  ho_than_phu: {
    id: 'ho_than_phu',
    name: 'Huyền Vũ Hộ Thân Phù',
    type: 'artifact',
    shopCategory: 'artifact',
    icon: '🛡️',
    quality: 'rare',
    buyPrice: 90,
    sellPrice: 30,
    description: 'Bùa chú hộ mệnh khắc ấn Huyền Vũ Linh Văn, lập tức tạo ra khiên hộ thân 350 Shield.',
    effect: { shield: 350 }
  },
  loi_hoa_phu: {
    id: 'loi_hoa_phu',
    name: 'Cửu Tiêu Lôi Hỏa Phù',
    type: 'artifact',
    shopCategory: 'artifact',
    icon: '📜',
    quality: 'rare',
    buyPrice: 150,
    sellPrice: 55,
    description: 'Linh phù công kích tích tụ lôi hỏa chi lực, kích phát tăng mạnh hộ thể & sát thương.',
    effect: { shield: 500, mp: 200 }
  },
  tu_linh_tran_ban: {
    id: 'tu_linh_tran_ban',
    name: 'Tụ Linh Trận Bàn',
    type: 'artifact',
    shopCategory: 'artifact',
    icon: '🧭',
    quality: 'epic',
    buyPrice: 380,
    sellPrice: 140,
    description: 'Trận bàn mini dẫn tụ thiên địa linh khí, kích hoạt giúp tăng mạnh Tu Vi và Linh Lực.',
    effect: { tuVi: 950, mp: 600, comprehension: 25 }
  },
  dinh_hon_ngoc_boi: {
    id: 'dinh_hon_ngoc_boi',
    name: 'Định Hồn Ngọc Bội',
    type: 'artifact',
    shopCategory: 'artifact',
    icon: '🪬',
    quality: 'legendary',
    buyPrice: 650,
    sellPrice: 240,
    description: 'Ngọc bội cổ tu dưỡng thần hộ thể, gia tăng Ngộ Đạo, Thọ Nguyên và tạo khiên hộ thân.',
    effect: { shield: 700, comprehension: 40, lifespan: 10 }
  },
  thanh_phong_kiem: {
    id: 'thanh_phong_kiem',
    name: 'Thanh Phong Kiếm',
    type: 'equipment',
    shopCategory: 'weapon',
    icon: '⚔️',
    quality: 'common',
    buyPrice: 280,
    sellPrice: 120,
    isSword: true,
    modelPath: '/models/weapons/sword_thanh_phong.glb',
    description: 'Hạ phẩm linh kiếm đúc từ Huyền Thiết, điều kiện cần để tập luyện Ngự Kiếm Phi Hành.',
    effect: { atk: 35 }
  },
  huyen_thiet_kiem: {
    id: 'huyen_thiet_kiem',
    name: 'Huyền Thiết Trọng Kiếm',
    type: 'equipment',
    shopCategory: 'weapon',
    icon: '🗡️',
    quality: 'rare',
    buyPrice: 750,
    sellPrice: 300,
    isSword: true,
    modelPath: '/models/weapons/sword_huyen_thiet.glb',
    description: 'Trung phẩm linh kiếm sắc bén gia tăng mạnh công lực khi chiến đấu & ngự kiếm.',
    effect: { atk: 85 }
  },
  bach_ngoc_kiem: {
    id: 'bach_ngoc_kiem',
    name: 'Bạch Ngọc Tiên Kiếm',
    type: 'equipment',
    shopCategory: 'weapon',
    icon: '🤍',
    quality: 'epic',
    buyPrice: 1500,
    sellPrice: 550,
    isSword: true,
    modelPath: '/models/weapons/sword_bach_ngoc.glb',
    description: 'Thượng phẩm phi kiếm điêu khắc từ Bạch Ngọc cổ tuyền, linh khí thanh thuần, ngự kiếm cực nhanh.',
    effect: { atk: 165 }
  },
  hoang_kim_kiem: {
    id: 'hoang_kim_kiem',
    name: 'Hoàng Kim Thần Kiếm',
    type: 'equipment',
    shopCategory: 'weapon',
    icon: '👑',
    quality: 'legendary',
    buyPrice: 2600,
    sellPrice: 950,
    isSword: true,
    modelPath: '/models/weapons/sword_hoang_kim.glb',
    description: 'Cực phẩm thần kiếm rèn từ Hoàng Kim Thái Cổ, kiếm khí kim mang chói lòa, trấn áp bát hoang.',
    effect: { atk: 280 }
  },
  da_yeu_lang: {
    id: 'da_yeu_lang',
    name: 'Da Yêu Lang',
    type: 'material',
    icon: '🐺',
    quality: 'common',
    sellPrice: 65,
    isHuntingLoot: true,
    description: 'Da thú săn được trong Vườn Địa Đàng, có thể bán cho Chưởng Quầy ở trung tâm lấy Linh Thạch.',
    effect: {}
  },
  thit_linh_thu: {
    id: 'thit_linh_thu',
    name: 'Thịt Linh Thú',
    type: 'material',
    icon: '🥩',
    quality: 'common',
    sellPrice: 55,
    isHuntingLoot: true,
    description: 'Thịt thú rừng giàu linh khí săn tại Vườn Địa Đàng, bán lấy Linh Thạch hoặc dùng hồi 150 HP.',
    effect: { hp: 150 }
  },
  nanh_doc_giac: {
    id: 'nanh_doc_giac',
    name: 'Nanh Độc Giác Thú',
    type: 'material',
    icon: '🦴',
    quality: 'rare',
    sellPrice: 95,
    isHuntingLoot: true,
    description: 'Chiến lợi phẩm quý của thú dữ Vườn Địa Đàng, thương nhân thu mua giá cao.',
    effect: {}
  },
  yeu_dan_so_cap: {
    id: 'yeu_dan_so_cap',
    name: 'Yêu Đan Sơ Cấp',
    type: 'material',
    icon: '🔮',
    quality: 'rare',
    sellPrice: 140,
    isHuntingLoot: true,
    description: 'Nội đan kết tinh từ yêu thú Vườn Địa Đàng, giá trị cao tại Thương Điếm.',
    effect: {}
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
  },
  tin_vat_dia_dang: {
    id: 'tin_vat_dia_dang',
    name: 'Tín Vật Vườn Địa Đàng',
    type: 'material',
    icon: '📜',
    quality: 'rare',
    description: 'Tín vật cổ xưa lấy từ rương báu Vườn Địa Đàng. Cần thu thập đủ 3 cái mang về nộp cho Lâm Thanh Vũ.',
    effect: {}
  }
};
