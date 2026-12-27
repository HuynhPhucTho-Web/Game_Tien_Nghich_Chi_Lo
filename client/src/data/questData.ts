export interface QuestDef {
  id: number;
  chapter: string;
  title: string;
  desc: string;
  targetNpcId: string;
  targetPos: { x: number; y: number; z: number };
  type: 'talk' | 'kill' | 'explore' | 'chest' | 'hunt' | 'sell_loot' | 'buy_sword';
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
    desc: 'Tiến đến gặp Chấp sự <b class="text-amber-300">Trần Mặc</b> tại Nghênh Tiên Sơn Môn để xin nhập môn và nhận Lệnh Bài Khảo Nghiệm.',
    targetNpcId: 'tran_mac',
    targetPos: { x: -3.8, y: -3.22, z: 65.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 0,
    rewardComp: 0,
    rewardStones: 50,
    dialogText: '“Vị đạo hữu này, nơi đây là Nghênh Tiên Sơn Môn của Thiên Hà Tông. Ta là Chấp sự Trần Mặc, phụ trách tiếp dẫn và trắc linh. Muốn bước chân vào tiên môn, trước tiên phải trải qua khảo nghiệm. Cầm lấy Lệnh Bài Khảo Nghiệm này, sẵn sàng thì tiếp tục đối thoại với ta để đặt tay lên Trắc Linh Đài kiểm tra linh căn!”',
    rewardText: 'Nhận được Lệnh Bài Khảo Nghiệm • Mở khóa Tiên Đồ'
  },
  {
    id: 1,
    chapter: 'Chương 1',
    title: 'Khảo Nghiệm Linh Căn',
    desc: 'Tiếp tục gặp Chấp sự <b class="text-amber-300">Trần Mặc</b> tại Trắc Linh Đài, đặt tay lên Trắc Linh Thạch để kiểm tra căn cơ linh căn.',
    targetNpcId: 'tran_mac',
    targetPos: { x: -3.8, y: -3.22, z: 65.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 0,
    rewardComp: 0,
    rewardStones: 80,
    dialogText: '“Tu tiên trước hết phải có linh căn... Ồ?! Chỉ là Ngụy Linh Căn tạp nham, nhưng lại ẩn chứa luồng khí tức cổ quái! Muốn được nhận vào Thiên Hà Tông tu luyện, ngươi bắt buộc phải vượt qua 2 ải khảo nghiệm thực tế. Trước hết hãy đi bộ qua cầu lên bãi cỏ bên trái Thiên Hà Đại Điện, đánh bại 3 Khôi Lỗi Khảo Nghiệm!”',
    rewardText: 'Mở Ải 2: Võ Đạo Thí Luyện'
  },
  {
    id: 2,
    chapter: 'Chương 1',
    title: 'Ải 2: Võ Đạo Thí Luyện',
    desc: 'Ra bãi đất trống bên hông trái <b class="text-amber-300">Thiên Hà Đại Điện</b> (ngoài tường thành), né cầu lửa và hạ gục <b class="text-rose-300">3 Khôi Lỗi Khảo Nghiệm</b>.',
    targetNpcId: 'tran_mac',
    targetPos: { x: -25.5, y: 7.78, z: -80.0 },
    type: 'kill',
    goal: 3,
    rewardExp: 0,
    rewardComp: 0,
    rewardStones: 120,
    rewardText: 'Hoàn tất Ải 2 • Mở Ải 3: Bí Cảnh Vườn Địa Đàng'
  },
  {
    id: 3,
    chapter: 'Chương 1',
    title: 'Ải 3: Vườn Địa Đàng Thí Luyện',
    desc: 'Qua cầu tới đảo <b class="text-emerald-300">Vườn Địa Đàng</b> (Đông Nam), bước vào Cổng Dịch Chuyển sang bí cảnh riêng, vượt qua Quái Thú canh giữ và mở <b class="text-amber-300">3 Rương Tín Vật</b>.',
    targetNpcId: 'tran_mac',
    targetPos: { x: 58.0, y: 2.08, z: 34.0 },
    type: 'chest',
    goal: 3,
    rewardExp: 0,
    rewardComp: 0,
    rewardStones: 180,
    rewardText: 'Thu thập đủ 3 Tín Vật Vườn Địa Đàng!'
  },
  {
    id: 4,
    chapter: 'Chương 1',
    title: 'Khảo Hạch Nhập Môn',
    desc: 'Quay lại báo cáo cho Chấp sự <b class="text-amber-300">Trần Mặc</b> tại Nghênh Tiên Sơn Môn để nhận Ngoại Môn Đệ Tử Phục (chưa có kiếm & chưa học bay).',
    targetNpcId: 'tran_mac',
    targetPos: { x: -3.8, y: -3.22, z: 65.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 300,
    rewardComp: 15,
    rewardStones: 80,
    dialogText: '“Không ngờ ngươi lại vượt qua cả Khôi Lỗi lẫn đàn Quái Thú trong Vườn Địa Đàng! Từ hôm nay ngươi là đệ tử ngoại môn, nhưng tông môn không phát sẵn Linh Kiếm. Hãy vào Vườn Địa Đàng săn bắt thú rừng, mang về Cửa Hàng Trung Tâm bán lấy Linh Thạch tự mua kiếm rồi qua Tàng Kinh Các học Ngự Kiếm Quyết!”',
    rewardText: 'Trở thành Đệ Tử Ngoại Môn • Mở Cày Cuốc & Thương Điếm'
  },

  // --- CHƯƠNG 2: CÀY CUỐC SẮM KIẾM & HỌC NGỰ KIẾM ---
  {
    id: 5,
    chapter: 'Chương 2',
    title: 'Săn Thú Vườn Địa Đàng',
    desc: 'Vào bí cảnh <b class="text-emerald-300">Vườn Địa Đàng</b> săn bắt <b class="text-rose-300">4 Quái Thú Rừng</b> để thu thập Da Yêu Lang, Thịt Linh Thú & Yêu Đan.',
    targetNpcId: 'shop_keeper',
    targetPos: { x: 58.0, y: 2.08, z: 34.0 },
    type: 'hunt',
    goal: 4,
    rewardExp: 250,
    rewardComp: 15,
    rewardStones: 60,
    rewardText: 'Thu thập đủ chiến lợi phẩm thú rừng!'
  },
  {
    id: 6,
    chapter: 'Chương 2',
    title: 'Bán Thú Rừng Lấy Linh Thạch',
    desc: 'Về <b class="text-amber-300">Cửa Hàng Trung Tâm</b> (Quảng Trường Tụ Linh), gặp <b class="text-amber-300">Lão Bản Thương Điếm</b> sau quầy để bán chiến lợi phẩm thú rừng.',
    targetNpcId: 'shop_keeper',
    targetPos: { x: 14.8, y: 0.45, z: -7.8 },
    type: 'sell_loot',
    goal: 1,
    rewardExp: 250,
    rewardComp: 15,
    rewardStones: 50,
    rewardText: 'Tích lũy Linh Thạch mua Linh Kiếm'
  },
  {
    id: 7,
    chapter: 'Chương 2',
    title: 'Sắm Linh Kiếm Nhập Đạo',
    desc: 'Mở <b class="text-amber-300">Thương Điếm</b> tại Cửa Hàng Trung Tâm, dùng Linh Thạch mua <b class="text-cyan-300">Thanh Phong Kiếm</b> (280 Linh Thạch).',
    targetNpcId: 'shop_keeper',
    targetPos: { x: 14.8, y: 0.45, z: -7.8 },
    type: 'buy_sword',
    goal: 1,
    rewardExp: 300,
    rewardComp: 20,
    rewardStones: 0,
    rewardText: 'Đã sở hữu Thanh Phong Kiếm!'
  },
  {
    id: 8,
    chapter: 'Chương 2',
    title: 'Tầm Sư Học Ngự Kiếm',
    desc: 'Mang kiếm qua cầu lên <b class="text-indigo-300">Tàng Kinh Các</b> (Đông Bắc) gặp <b class="text-indigo-300">Huyền Đạo Tử</b> để truyền thụ Ngự Kiếm Quyết.',
    targetNpcId: 'huyen_dao_tu',
    targetPos: { x: 54.0, y: 4.82, z: -31.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 500,
    rewardComp: 30,
    rewardStones: 100,
    dialogText: '“Ngươi đã tự lực săn thú kiếm Linh Thạch sắm được Thanh Phong Kiếm, tâm tính rất khá! Nay ta truyền cho ngươi khẩu quyết Ngự Kiếm Phi Hành. Từ giờ trở đi, ngươi có thể đạp kiếm bay qua các đảo xa gặp Lý Mộ Uyển tại Đan Đỉnh Điện!”',
    rewardText: 'Mở khóa Ngự Kiếm Phi Hành [F]!'
  },

  // --- CHƯƠNG 3: BƯỚC CHÂN NGOẠI MÔN (Quảng Trường Tụ Linh) ---
  {
    id: 9,
    chapter: 'Chương 3',
    title: 'Đến Tụ Linh Quảng Trường',
    desc: 'Quay về Quảng Trường Tụ Linh trung tâm, tiến lại Đại Lư Hương Bát Quái gặp <b class="text-amber-300">Tư Đồ Nam</b>.',
    targetNpcId: 'situ_nan',
    targetPos: { x: 0.0, y: 0.28, z: -8.2 },
    type: 'talk',
    goal: 1,
    rewardExp: 450,
    rewardComp: 25,
    rewardStones: 150,
    dialogText: '“Ồ? Một tiểu tử ngoại môn lại dám bước tới tâm điểm hội tụ linh mạch của chín tầng mây Thiên Hà Tông! Khoan đã... luồng khí tức cổ quái trên người ngươi đang cộng hưởng với Đại Lư Hương này! Hãy tĩnh tâm để ta truyền thụ khẩu quyết Dẫn Khí Quyết cơ bản!”',
    rewardText: 'Mở khóa Tụ Linh Trận • Tiếp cận Bồ Đoàn'
  },
  {
    id: 10,
    chapter: 'Chương 3',
    title: 'Sơ Nhập Tu Đạo',
    desc: 'Thỉnh giáo <b class="text-amber-300">Tư Đồ Nam</b> về khẩu quyết Dẫn Khí Quyết, hấp thu linh khí thiên địa vào đan điền.',
    targetNpcId: 'situ_nan',
    targetPos: { x: 0.0, y: 0.28, z: -8.2 },
    type: 'talk',
    goal: 1,
    rewardExp: 600,
    rewardComp: 30,
    rewardStones: 200,
    dialogText: '“Vận khí từ huyệt Khí Hải, dẫn linh khí lưu thông qua mười hai kinh lạc... Khá lắm! Luồng khí tức u ám lạnh buốt trong cơ thể ngươi đang phát tán mạnh — chính là từ viên hạt châu bí ẩn trên người ngươi! Hãy tiếp tục đối thoại để ta giúp ngươi giải khai phong ấn Thiên Nghịch Châu!”',
    rewardText: 'Lĩnh ngộ Dẫn Khí Quyết • Thiên Nghịch Châu thức tỉnh'
  },
  {
    id: 11,
    chapter: 'Chương 3',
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

  // --- CHƯƠNG 4: THIÊN CƠ SƠ HIỆN (Thiên Hà Đại Điện) ---
  {
    id: 12,
    chapter: 'Chương 4',
    title: 'Triệu Kiến Đại Điện',
    desc: 'Lên thềm cẩm thạch bái kiến Chấp pháp trưởng lão <b class="text-amber-300">Mạc Thiên Hành</b> tại Thiên Hà Đại Điện.',
    targetNpcId: 'sect_master',
    targetPos: { x: 0, y: 11.32, z: -78.85 },
    type: 'talk',
    goal: 1,
    rewardExp: 1200,
    rewardComp: 45,
    rewardStones: 300,
    dialogText: '“Khí tức trên người ngươi quả nhiên bất đồng phàm tục. Trần Mặc đã bẩm báo dị tượng tại Trắc Linh Đài. Nay ngươi đã có kiếm và biết ngự kiếm, hãy ngự kiếm qua Đan Đỉnh Điện gặp Lý Mộ Uyển cầu đan Trúc Cơ!”',
    rewardText: 'Nhận Lệnh Tiến Cử Đan Đỉnh Điện'
  },

  // --- CHƯƠNG 5: DƯỢC HƯƠNG ĐAN PHÒNG (Đan Đỉnh Điện - đã có Ngự Kiếm) ---
  {
    id: 13,
    chapter: 'Chương 5',
    title: 'Tầm Đan Trúc Cơ',
    desc: 'Ngự kiếm bay qua Đan Đỉnh Điện gặp Đan sư <b class="text-amber-300">Lý Mộ Uyển</b> cầu Tụ Khí Đan & Trúc Cơ Linh Đan.',
    targetNpcId: 'ly_mo_uyen',
    targetPos: { x: -62.5, y: 4.0, z: -28.0 },
    type: 'talk',
    goal: 1,
    rewardExp: 2200,
    rewardComp: 65,
    rewardStones: 400,
    dialogText: '“Linh thảo vạn năm luyện thành một lò kim đan! Cầm lấy viên Trúc Cơ Linh Đan này. Có đan này trợ lực, kinh mạch sẽ vững chắc như bàn thạch.”',
    rewardText: 'Nhận Trúc Cơ Linh Đan • Đầy Thọ Nguyên'
  },
];
