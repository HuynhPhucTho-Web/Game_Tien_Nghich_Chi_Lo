export interface QuestDef {
  id: number;
  chapter: string;
  title: string;
  desc: string;
  targetNpcId: string;
  targetPos: { x: number; y: number; z: number };
  type: 'talk' | 'kill' | 'explore';
  goal: number;
  rewardExp: number;
  rewardComp: number;
  rewardStones: number;
  dialogText?: string;
  rewardText?: string;
}

export const STORY_QUESTS: QuestDef[] = [
  // --- CHƯƠNG 1: CẦU TIÊN NHẬP MÔN (Nghênh Tiên Sơn Môn) ---
  {
    id: 0,
    chapter: 'Chương 1',
    title: 'Người Cầu Đạo',
    desc: 'Tiến đến gặp sư huynh <b class="text-amber-300">Lâm Thanh Vũ</b> tại Nghênh Tiên Sơn Môn để xin nhập môn và nhận Lệnh Bài Khảo Nghiệm.',
    targetNpcId: 'lam_thanh_vu',
    targetPos: { x: 2.8, y: -3.22, z: 70.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 100,
    rewardComp: 10,
    rewardStones: 50,
    dialogText: '“Vị đạo hữu này, nơi đây là Nghênh Tiên Sơn Môn của Thiên Hà Tông. Muốn bước chân vào tiên môn, trước tiên phải trải qua khảo nghiệm. Người phàm không thể chỉ dựa vào một lòng thành kính mà bước lên tiên lộ. Cầm lấy Lệnh Bài Khảo Nghiệm này, hãy sang Trắc Linh Đài gặp Chấp sự Trần Mặc để kiểm tra tư chất linh căn!”',
    rewardText: 'Nhận được Lệnh Bài Khảo Nghiệm • Mở khóa Tiên Đồ'
  },
  {
    id: 1,
    chapter: 'Chương 1',
    title: 'Khảo Nghiệm Linh Căn',
    desc: 'Đến Trắc Linh Đài gặp Chấp sự <b class="text-amber-300">Trần Mặc</b>, đặt tay lên Trắc Linh Thạch để kiểm tra căn cơ linh căn.',
    targetNpcId: 'tran_mac',
    targetPos: { x: -3.8, y: -3.22, z: 65.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 200,
    rewardComp: 15,
    rewardStones: 80,
    dialogText: '“Tu tiên trước hết phải có linh căn. Có người khổ tu mười năm không bằng người khác ngồi thiền một ngày. Đặt tay lên Trắc Linh Thạch đi... Ồ?! Trắc Linh Thạch phát sáng kỳ dị, luồng khí tức viễn cổ này là... Kỳ lạ! Linh căn của ngươi có chút bất thường. Chuyện hôm nay không được tùy tiện nói với ai. Mau về gặp Lâm Thanh Vũ để nhận đệ tử phục!”',
    rewardText: 'Trắc Linh Thạch xuất hiện dị tượng • Khai thông kinh mạch'
  },
  {
    id: 2,
    chapter: 'Chương 1',
    title: 'Khảo Hạch Nhập Môn',
    desc: 'Quay lại báo cáo cho <b class="text-amber-300">Lâm Thanh Vũ</b> để chính thức nhận Ngoại Môn Đệ Tử Phục & Lệnh Bài Ngoại Môn.',
    targetNpcId: 'lam_thanh_vu',
    targetPos: { x: 2.8, y: -3.22, z: 70.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 350,
    rewardComp: 20,
    rewardStones: 120,
    dialogText: '“Tốt lắm! Tu tiên không chỉ dựa vào thiên phú mà còn cần tâm đạo kiên định. Từ hôm nay, ngươi chính thức là đệ tử ngoại môn của Thiên Hà Tông ta. Hãy bước qua cầu kiều Nam môn tiến vào Quảng Trường Tụ Linh, gặp Sư tỷ Tô Uyển Nhi để học cách vận chuyển chu thiên!”',
    rewardText: 'Nhận Ngoại Môn Đệ Tử Phục • Lệnh Bài Ngoại Môn'
  },

  // --- CHƯƠNG 2: BƯỚC CHÂN NGOẠI MÔN (Quảng Trường Tụ Linh) ---
  {
    id: 3,
    chapter: 'Chương 2',
    title: 'Đến Tụ Linh Quảng Trường',
    desc: 'Bước qua vòm kiều Hướng Nam tiến vào Quảng Trường Tụ Linh trung tâm, gặp Sư tỷ ngoại môn <b class="text-pink-300">Tô Uyển Nhi</b>.',
    targetNpcId: 'to_uyen_nhi',
    targetPos: { x: 4.8, y: 0.0, z: -3.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 450,
    rewardComp: 25,
    rewardStones: 150,
    dialogText: '“Tiểu sư đệ, hoan nghênh ngươi đến Tụ Linh Quảng Trường. Đây là tâm điểm hội tụ linh mạch của chín tầng mây Thiên Hà Tông. Ngồi xuống bồ đoàn bên cạnh ta, ta sẽ truyền thụ khẩu quyết Dẫn Khí Quyết cơ bản cho ngươi!”',
    rewardText: 'Mở khóa Tụ Linh Trận • Tiếp cận Bồ Đoàn'
  },
  {
    id: 4,
    chapter: 'Chương 2',
    title: 'Sơ Nhập Tu Đạo',
    desc: 'Thỉnh giáo <b class="text-pink-300">Tô Uyển Nhi</b> về khẩu quyết Dẫn Khí Quyết, hấp thu linh khí thiên địa vào đan điền.',
    targetNpcId: 'to_uyen_nhi',
    targetPos: { x: 4.8, y: 0.0, z: -3.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 600,
    rewardComp: 30,
    rewardStones: 200,
    dialogText: '“Vận khí từ huyệt Khí Hải, dẫn linh khí lưu thông qua mười hai kinh lạc... Ngươi làm rất tốt! Khoan đã, luồng khí tức u ám lạnh buốt trong cơ thể ngươi đang phát tán ra... Hình như đến từ viên hạt châu bí ẩn trên người ngươi! Nó đang cộng hưởng với Đại Lư Hương ở trung tâm quảng trường, hãy mau qua đó kiểm tra!”',
    rewardText: 'Lĩnh ngộ Dẫn Khí Quyết • Thiên Nghịch Châu thức tỉnh'
  },
  {
    id: 5,
    chapter: 'Chương 2',
    title: 'Khai Mở Thiên Nghịch Châu',
    desc: 'Thiên Nghịch Châu phát sáng rung chuyển! Đến Đại Lư Hương Bát Quái gặp tàn hồn <b class="text-amber-300">Tư Đồ Nam</b> để thức tỉnh phong ấn.',
    targetNpcId: 'situ_nan',
    targetPos: { x: 0, y: 0, z: -8.2 },
    type: 'talk',
    goal: 1,
    rewardExp: 1000,
    rewardComp: 40,
    rewardStones: 250,
    dialogText: '“Hahaha! Tiểu tử, sau vạn năm phong ấn, Thiên Nghịch Châu rốt cuộc cũng thức tỉnh trong tay ngươi! Thuận thiên vi phàm, nghịch thiên vi tiên! Cầm lấy viên hạt châu này, con đường tu tiên chân chính của ngươi từ nay chính thức khai mở!”',
    rewardText: 'Thức tỉnh Thiên Nghịch Châu • Mở khóa Tinh Thần Nghịch Thiên'
  },

  // --- CHƯƠNG 3: THIÊN CƠ SƠ HIỆN (Thiên Hà Đại Điện) ---
  {
    id: 6,
    chapter: 'Chương 3',
    title: 'Triệu Kiến Đại Điện',
    desc: 'Lên thềm cẩm thạch bái kiến Chấp pháp trưởng lão <b class="text-amber-300">Mạc Thiên Hành</b> tại Thiên Hà Đại Điện.',
    targetNpcId: 'sect_master',
    targetPos: { x: 0, y: 9.10, z: -74.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 1200,
    rewardComp: 45,
    rewardStones: 300,
    dialogText: '“Khí tức trên người ngươi quả nhiên bất đồng phàm tục. Trần Mặc đã bẩm báo dị tượng tại Trắc Linh Đài. Thiên Hà Tông trọng thực lực, muốn chứng minh bản thân xứng đáng làm đệ tử chân truyền, hãy đánh bại 2 Hộ Điện Kiếm Khôi trước sân điện!”',
    rewardText: 'Nhận Thí Luyện Trưởng Lão'
  },
  {
    id: 7,
    chapter: 'Chương 3',
    title: 'Trấn Áp Kiếm Khôi',
    desc: 'Thi triển sở học quyền cước và kiếm thuật đánh bại <b class="text-rose-300">2 Hộ Điện Kiếm Khôi</b> tại sân Thiên Hà Đại Điện.',
    targetNpcId: 'sect_master',
    targetPos: { x: 0, y: 7.78, z: -62.0 },
    type: 'kill',
    goal: 2,
    rewardExp: 1800,
    rewardComp: 55,
    rewardStones: 350,
    dialogText: '“Xuất sắc! Kiếm pháp quyết đoán, sát phạt dứt khoát. Đây là phần thưởng xứng đáng của ngươi. Hãy qua Đan Đỉnh Điện gặp Diệp Vân để cầu linh đan chuẩn bị Trúc Cơ!”',
    rewardText: 'Đánh bại Kiếm Khôi • Nhận Chân Truyền Đệ Tử Lệnh'
  },

  // --- CHƯƠNG 4: DƯỢC HƯƠNG ĐAN PHÒNG (Đan Đỉnh Điện) ---
  {
    id: 8,
    chapter: 'Chương 4',
    title: 'Tầm Đan Trúc Cơ',
    desc: 'Qua cầu Tây Bắc đến Đan Đỉnh Điện gặp Đan sư <b class="text-amber-300">Diệp Vân</b> cầu Tụ Khí Đan & Trúc Cơ Linh Đan.',
    targetNpcId: 'alchemist',
    targetPos: { x: -62.5, y: 3.6, z: -32.5 },
    type: 'talk',
    goal: 1,
    rewardExp: 2200,
    rewardComp: 65,
    rewardStones: 400,
    dialogText: '“Linh thảo vạn năm luyện thành một lò kim đan! Cầm lấy viên Trúc Cơ Linh Đan này. Có đan này trợ lực, kinh mạch sẽ vững chắc như bàn thạch. Sau đó hãy qua Đào Hoa Thủy Tạ tìm hiểu bí cảnh hồ ngọc!”',
    rewardText: 'Nhận Trúc Cơ Linh Đan • Đầy Thọ Nguyên'
  },

  // --- CHƯƠNG 5: DỊ BIẾN ĐÀO HOA THỦY TẠ ---
  {
    id: 9,
    chapter: 'Chương 5',
    title: 'Đào Hoa Ngộ Sinh Tử',
    desc: 'Đến Đào Hoa Thủy Tạ (Tây Nam) gặp <b class="text-pink-300">Bạch Y Tiên Tử</b> để lĩnh ngộ Sinh Tử Ý Cảnh bên hồ Vọng Nguyệt.',
    targetNpcId: 'li_muwan',
    targetPos: { x: -61.8, y: -0.01, z: 38.9 },
    type: 'talk',
    goal: 1,
    rewardExp: 3000,
    rewardComp: 80,
    rewardStones: 450,
    dialogText: '“Hoa đào nở rồi lại tàn... Sinh tử chỉ trong một ý niệm. Ngươi mang theo khí tức của Thiên Nghịch Châu, ắt có liên quan đến vị tiền bối ngàn năm trước. Hãy đến Chú Kiếm Phong tìm Lý Kiếm Tâm, ma kiếm nơi đó đang rục rịch động đậy!”',
    rewardText: 'Lĩnh ngộ Sinh Tử Ý Cảnh • Mở khóa Nhánh Ngộ Đạo'
  },

  // --- CHƯƠNG 6: CHÚ KIẾM PHONG (Ma Kiếm Xuất Thế) ---
  {
    id: 10,
    chapter: 'Chương 6',
    title: 'Kiếm Ý Sơ Thành',
    desc: 'Đến Chú Kiếm Phong (Đông Nam) gặp Kiếm tu <b class="text-cyan-300">Lý Kiếm Tâm</b> bái nhập kiếm đạo và tôi luyện kiếm ý.',
    targetNpcId: 'sword_lord',
    targetPos: { x: 58.0, y: 2.95, z: 34.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 3800,
    rewardComp: 100,
    rewardStones: 500,
    dialogText: '“Kiếm tu lấy sát lục ngưng tụ kiếm khí, nhưng lấy bản tâm bất động làm vỏ kiếm! Rất tốt, kiếm tâm của ngươi đã thành. Ngự kiếm bay lên Trích Tinh Đài bái kiến Thiên Cơ Tử để vén mở bí mật tối thượng!”',
    rewardText: 'Lĩnh ngộ Sát Lục Kiếm Ý • Tặng Cổ Kiếm Khí'
  },

  // --- CHƯƠNG 7: TRÍCH TINH ĐÀI (Thiên Cơ Hiện Thế) ---
  {
    id: 11,
    chapter: 'Chương 7',
    title: 'Giải Mã Thiên Nghịch',
    desc: 'Ngự kiếm bay lên Trích Tinh Đài bái kiến Đại trưởng lão <b class="text-purple-300">Thiên Cơ Tử</b> giải mã nguồn gốc Thiên Nghịch Châu & Cổ Thần.',
    targetNpcId: 'ancient_god',
    targetPos: { x: -112.0, y: 14.90, z: -90.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 5000,
    rewardComp: 150,
    rewardStones: 1000,
    dialogText: '“Thiên Nghịch Châu hợp nhất cùng Cổ Thần Nhất Mạch! Trận đại chiến vạn năm trước rốt cuộc đã có người kế thừa. Từ nay tiên đồ rộng mở, nghịch thiên cải mệnh, danh chấn cửu thiên!”',
    rewardText: 'Đại Viên Mãn Cốt Truyện • Mở khóa Tự Do Tu Tiên & Cổ Thần 7 Tinh'
  }
];
