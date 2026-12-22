export type EnergyType = 'Linh Khí' | 'Tiên Lực' | 'Nguyên Lực' | 'Bổn Nguyên';

export type BreakthroughTrialType =
  | 'minor'
  | 'direct_pill'
  | 'qte'
  | 'tribulation_3'
  | 'heart_demon'
  | 'tribulation_6'
  | 'tribulation_9'
  | 'boss_guard'
  | 'five_decays'
  | 'nine_mysterious'
  | 'supreme';

export interface RealmDef {
  realmId: number; // 1..87 (theo nguyên tác Tiên Nghịch)
  id: string;
  step: string;
  name: string;
  stage: string;
  mult: number;
  expReq: number;
  compReq: number;
  lifespan: number;
  energyType: EnergyType;
  isMajorBreakthrough: boolean;
  /** Thời gian ngồi thiền tĩnh tọa bắt buộc (giây) sau khi đủ 100% Tu Vi để mở đột phá */
  meditateBreakthroughSec: number;
  breakthroughTrial: BreakthroughTrialType;
  requiredItem?: string;
  trialLabel?: string;
}

export interface AncientGodRealmDef {
  stars: number; // 1..9
  name: string;
  equivalent: string;
  vitBonus: number;
  defBonus: number;
  lifespanBonus: number;
}

export interface TechniqueDef {
  id: string;
  name: string;
  type: string;
  level: number;
  mastery: string;
  desc: string;
}

const STAGES_4 = ['Sơ kỳ', 'Trung kỳ', 'Hậu kỳ', 'Đỉnh phong (Đại Viên Mãn)'] as const;

function buildRealmCatalog(): RealmDef[] {
  const list: RealmDef[] = [];
  let realmId = 1;

  const push = (
    id: string,
    step: string,
    name: string,
    stage: string,
    mult: number,
    expReq: number,
    compReq: number,
    lifespan: number,
    energyType: EnergyType,
    isMajorBreakthrough: boolean,
    meditateBreakthroughSec: number,
    breakthroughTrial: BreakthroughTrialType,
    requiredItem?: string,
    trialLabel?: string
  ) => {
    list.push({
      realmId: realmId++,
      id,
      step,
      name,
      stage,
      mult: Number(mult.toFixed(2)),
      expReq: Math.round(expReq),
      compReq: Math.round(compReq),
      lifespan: Math.round(lifespan),
      energyType,
      isMajorBreakthrough,
      meditateBreakthroughSec,
      breakthroughTrial,
      requiredItem,
      trialLabel,
    });
  };

  // =========================================================================
  // 1. NHẤT BỘ TUNG HOÀNH (Tổng: 41 bậc — realmId 1..41)
  // =========================================================================
  const STEP_1 = 'Nhất Bộ – Tung Hoành';

  // Ngưng Khí Kỳ: Tầng 1 → 15 (15 bậc)
  for (let floor = 1; floor <= 15; floor++) {
    const isPeak = floor === 15;
    push(
      `qi_${floor}`,
      STEP_1,
      'Ngưng Khí Kỳ',
      isPeak ? 'Tầng 15 (Đỉnh phong / Đại Viên Mãn)' : `Tầng ${floor}`,
      1.0 + (floor - 1) * 0.035,
      600 + (floor - 1) * 140,
      isPeak ? 10 : 0,
      100 + floor * 2,
      'Linh Khí',
      isPeak,
      12 + (floor - 1) * 2, // 12s -> 40s
      isPeak ? 'direct_pill' : 'minor',
      isPeak ? '1x Trúc Cơ Đan' : undefined,
      isPeak ? 'Đột phá trực tiếp (tăng tỷ lệ với Trúc Cơ Đan)' : undefined
    );
  }

  // Trúc Cơ Kỳ: 4 bậc
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(
      `foundation_${i + 1}`,
      STEP_1,
      'Trúc Cơ Kỳ',
      stage,
      1.6 + i * 0.18,
      2800 + i * 600,
      20 + i * 10,
      200 + i * 25,
      'Linh Khí',
      isPeak,
      48 + i * 12, // 48s -> 84s
      isPeak ? 'qte' : 'minor',
      isPeak ? '1x Kết Đan Đan + Linh Thạch' : undefined,
      isPeak ? 'Thanh QTE tụ đan' : undefined
    );
  });

  // Kết Đan Kỳ: 4 bậc
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(
      `core_${i + 1}`,
      STEP_1,
      'Kết Đan Kỳ',
      stage,
      2.4 + i * 0.28,
      5400 + i * 1000,
      60 + i * 15,
      450 + i * 50,
      'Linh Khí',
      isPeak,
      96 + i * 20, // 96s -> 156s
      isPeak ? 'tribulation_3' : 'minor',
      isPeak ? '1x Hóa Anh Đan' : undefined,
      isPeak ? 'Tiểu Lôi Kiếp (3 đợt sét)' : undefined
    );
  });

  // Nguyên Anh Kỳ: 4 bậc
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(
      `nascent_${i + 1}`,
      STEP_1,
      'Nguyên Anh Kỳ',
      stage,
      3.6 + i * 0.45,
      9800 + i * 1800,
      120 + i * 25,
      900 + i * 100,
      'Linh Khí',
      isPeak,
      180 + i * 30, // 180s -> 270s
      isPeak ? 'heart_demon' : 'minor',
      isPeak ? 'Hoàn thành nhiệm vụ Hóa Phàm (Ý Cảnh 100%)' : undefined,
      isPeak ? 'Tâm Ma Kiếp' : undefined
    );
  });

  // Hóa Thần Kỳ: 4 bậc
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(
      `spirit_${i + 1}`,
      STEP_1,
      'Hóa Thần Kỳ',
      stage,
      5.5 + i * 0.75,
      17500 + i * 3000,
      220 + i * 35,
      1800 + i * 200,
      'Linh Khí',
      isPeak,
      300 + i * 45, // 300s -> 435s
      isPeak ? 'tribulation_6' : 'minor',
      isPeak ? 'Tiên Khí (từ Bí Cảnh / Boss)' : undefined,
      isPeak ? 'Trung Lôi Kiếp (6 đợt sét)' : undefined
    );
  });

  // Anh Biến Kỳ: 4 bậc (chuyển sang Tiên Lực)
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(
      `ascendant_${i + 1}`,
      STEP_1,
      'Anh Biến Kỳ',
      stage,
      8.8 + i * 1.1,
      30000 + i * 5000,
      360 + i * 50,
      3600 + i * 400,
      'Tiên Lực',
      isPeak,
      460 + i * 60, // 460s -> 640s
      isPeak ? 'tribulation_9' : 'minor',
      isPeak ? '1x Vấn Đỉnh Chi Tinh + Đan dược' : undefined,
      isPeak ? 'Đại Lôi Kiếp (9 đợt sét)' : undefined
    );
  });

  // Vấn Đỉnh Kỳ: 4 bậc
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(
      `completion_${i + 1}`,
      STEP_1,
      'Vấn Đỉnh Kỳ',
      stage,
      13.5 + i * 1.8,
      52000 + i * 8500,
      560 + i * 70,
      7000 + i * 800,
      'Tiên Lực',
      isPeak,
      680 + i * 80, // 680s -> 920s
      isPeak ? 'boss_guard' : 'minor',
      isPeak ? 'Thần Thông dung hợp' : undefined,
      isPeak ? 'Quá độ Âm Hư → Dương Thực' : undefined
    );
  });

  // Quá độ lên Nhị Bộ: Âm Hư → Dương Thực (2 bậc)
  push('yin_xu', STEP_1, 'Quá độ Nhị Bộ', 'Âm Hư Cảnh', 22.0, 90000, 860, 12000, 'Tiên Lực', false, 1020, 'minor');
  push(
    'yang_shi',
    STEP_1,
    'Quá độ Nhị Bộ',
    'Dương Thực Cảnh',
    26.0,
    115000,
    980,
    15000,
    'Tiên Lực',
    true,
    1140,
    'boss_guard',
    'Xóa bỏ tạp chất Nhất Bộ',
    'Dung hợp Thần Thông + Đánh Boss thủ hộ'
  );

  // =========================================================================
  // 2. NHỊ BỘ PHI THĂNG (Tổng: 17 bậc — realmId 42..58)
  // =========================================================================
  const STEP_2 = 'Nhị Bộ – Phi Thăng';

  // Khuy Niết Cảnh: 4 bậc (Nguyên Lực)
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(`nirvana_peep_${i + 1}`, STEP_2, 'Khuy Niết Cảnh', stage, 32 + i * 4, 150000 + i * 24000, 1100 + i * 100, 18000 + i * 2000, 'Nguyên Lực', isPeak, 1260 + i * 90, 'minor');
  });

  // Tịnh Niết Cảnh: 4 bậc
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(`nirvana_cleanse_${i + 1}`, STEP_2, 'Tịnh Niết Cảnh', stage, 50 + i * 6, 260000 + i * 40000, 1500 + i * 130, 28000 + i * 3000, 'Nguyên Lực', isPeak, 1620 + i * 110, 'minor');
  });

  // Toái Niết Cảnh: 4 bậc
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(
      `nirvana_shatter_${i + 1}`,
      STEP_2,
      'Toái Niết Cảnh',
      stage,
      78 + i * 9,
      440000 + i * 65000,
      2000 + i * 160,
      45000 + i * 5000,
      'Nguyên Lực',
      isPeak,
      2100 + i * 150,
      isPeak ? 'five_decays' : 'minor',
      isPeak ? 'Đủ Bổn Nguyên (Thủy, Hỏa, Lôi, Sát Lục...)' : undefined,
      isPeak ? 'Vượt 5 ải Thiên Nhân Ngũ Suy' : undefined
    );
  });

  // Thiên Nhân Ngũ Suy: 5 bậc
  ['Đệ Nhất Suy', 'Đệ Nhị Suy', 'Đệ Tam Suy', 'Đệ Tứ Suy', 'Đệ Ngũ Suy'].forEach((stage, i) => {
    const isPeak = i === 4;
    push(
      `five_decay_${i + 1}`,
      STEP_2,
      'Thiên Nhân Ngũ Suy',
      stage,
      120 + i * 18,
      750000 + i * 120000,
      2700 + i * 240,
      70000 + i * 8000,
      'Nguyên Lực',
      isPeak,
      2700 + i * 180,
      isPeak ? 'five_decays' : 'minor',
      isPeak ? 'Phá vỡ Không Môn' : undefined,
      isPeak ? 'Ngũ Suy Sinh Tử Kiếp' : undefined
    );
  });

  // =========================================================================
  // 3. TAM BỘ VÔ BIÊN – ĐẠI NĂNG (Tổng: 19 bậc — realmId 59..77)
  // =========================================================================
  const STEP_3 = 'Tam Bộ – Vô Biên Đại Năng';

  // Không Niết Cảnh: 4 bậc (Bổn Nguyên)
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(`void_nirvana_${i + 1}`, STEP_3, 'Không Niết Cảnh', stage, 220 + i * 30, 1400000 + i * 220000, 4000 + i * 350, 120000 + i * 15000, 'Bổn Nguyên', isPeak, 3600 + i * 240, 'minor');
  });

  // Không Linh Cảnh: 4 bậc
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(`void_spirit_${i + 1}`, STEP_3, 'Không Linh Cảnh', stage, 360 + i * 48, 2500000 + i * 400000, 5500 + i * 450, 200000 + i * 25000, 'Bổn Nguyên', isPeak, 4600 + i * 300, 'minor');
  });

  // Không Huyền Cảnh: 4 bậc
  STAGES_4.forEach((stage, i) => {
    const isPeak = i === 3;
    push(
      `void_mystic_${i + 1}`,
      STEP_3,
      'Không Huyền Cảnh',
      stage,
      580 + i * 75,
      4400000 + i * 700000,
      7400 + i * 600,
      320000 + i * 40000,
      'Bổn Nguyên',
      isPeak,
      5800 + i * 360,
      isPeak ? 'nine_mysterious' : 'minor',
      isPeak ? 'Pháp Bảo cấp Đại Năng + Đan dược' : undefined,
      isPeak ? 'Cửu Huyền Kiếp (Ngoại – Nội – Hồn)' : undefined
    );
  });

  // Không Kiếp Cảnh (Đại Tôn): 5 bậc
  [
    'Sơ kỳ',
    'Trung kỳ',
    'Hậu kỳ',
    'Hậu kỳ Đỉnh phong (Kim Tôn)',
    'Đại Viên Mãn (Thiên Tôn)',
  ].forEach((stage, i) => {
    const isPeak = i === 4;
    push(
      `void_tribulation_${i + 1}`,
      STEP_3,
      'Không Kiếp Cảnh (Đại Tôn)',
      stage,
      920 + i * 140,
      7600000 + i * 1300000,
      10000 + i * 900,
      550000 + i * 80000,
      'Bổn Nguyên',
      isPeak,
      7200 + i * 480,
      isPeak ? 'boss_guard' : 'minor',
      isPeak ? 'Dung hợp 100 đạo Thần Thông' : undefined,
      isPeak ? 'Tiến vào Dược Thiên Tôn' : undefined
    );
  });

  // Quá độ lên Tứ Bộ: 2 bậc
  push('leaping_heaven_sovereign', STEP_3, 'Quá độ Tứ Bộ', 'Dược Thiên Tôn', 1750, 15000000, 15000, 1200000, 'Bổn Nguyên', false, 9600, 'minor');
  push(
    'grand_heaven_sovereign',
    STEP_3,
    'Quá độ Tứ Bộ',
    'Đại Thiên Tôn',
    2200,
    21000000,
    18000,
    2000000,
    'Bổn Nguyên',
    true,
    10800,
    'supreme',
    'Thiên Tôn Chi Dương',
    'Bước lên Đạp Thiên Đệ Nhất Kiều'
  );

  // =========================================================================
  // 4. TỨ BỘ ĐẠP THIÊN – SIÊU THOÁT (Tổng: 10 bậc — realmId 78..87)
  // =========================================================================
  const STEP_4 = 'Tứ Bộ – Đạp Thiên Siêu Thoát';
  const BRIDGES_9 = [
    'Đệ Nhất Kiều',
    'Đệ Nhị Kiều',
    'Đệ Tam Kiều',
    'Đệ Tứ Kiều',
    'Đệ Ngũ Kiều',
    'Đệ Lục Kiều',
    'Đệ Thất Kiều',
    'Đệ Bát Kiều',
    'Đệ Cửu Kiều (Đỉnh phong)',
  ];
  BRIDGES_9.forEach((stage, i) => {
    const isPeak = i === 8;
    push(
      `heaven_bridge_${i + 1}`,
      STEP_4,
      'Bán Bộ Đạp Thiên',
      stage,
      2800 + i * 500,
      30000000 + i * 6500000,
      22000 + i * 2500,
      5000000 + i * 1000000,
      'Bổn Nguyên',
      isPeak,
      12000 + i * 900,
      isPeak ? 'supreme' : 'minor',
      isPeak ? 'Chín cây Đạp Thiên Kiều viên mãn' : undefined,
      isPeak ? 'Siêu thoát Thiên Đạo' : undefined
    );
  });

  push(
    'heaven_trampling',
    STEP_4,
    'Đạp Thiên Cảnh',
    'Đạp Thiên (Chí Cao)',
    9999,
    999999999,
    99999,
    999999999,
    'Bổn Nguyên',
    false,
    0,
    'supreme'
  );

  return list;
}

export const REALM_CATALOG: RealmDef[] = buildRealmCatalog();

export const ANCIENT_GOD_REALMS: AncientGodRealmDef[] = [
  { stars: 1, name: 'Nhất Tinh Cổ Thần', equivalent: 'Kết Đan – Nguyên Anh', vitBonus: 12, defBonus: 25, lifespanBonus: 50 },
  { stars: 2, name: 'Nhị Tinh Cổ Thần', equivalent: 'Hóa Thần', vitBonus: 24, defBonus: 50, lifespanBonus: 120 },
  { stars: 3, name: 'Tam Tinh Cổ Thần', equivalent: 'Anh Biến – Vấn Đỉnh', vitBonus: 42, defBonus: 85, lifespanBonus: 260 },
  { stars: 4, name: 'Tứ Tinh Cổ Thần', equivalent: 'Âm Hư – Dương Thực', vitBonus: 70, defBonus: 140, lifespanBonus: 520 },
  { stars: 5, name: 'Ngũ Tinh Cổ Thần', equivalent: 'Khuy Niết', vitBonus: 110, defBonus: 220, lifespanBonus: 1000 },
  { stars: 6, name: 'Lục Tinh Cổ Thần', equivalent: 'Tịnh Niết – Toái Niết', vitBonus: 165, defBonus: 340, lifespanBonus: 2000 },
  { stars: 7, name: 'Thất Tinh Cổ Thần', equivalent: 'Không Niết – Không Linh', vitBonus: 250, defBonus: 520, lifespanBonus: 4500 },
  { stars: 8, name: 'Bát Tinh Cổ Thần (Hoàng Tộc)', equivalent: 'Không Huyền – Không Kiếp', vitBonus: 380, defBonus: 800, lifespanBonus: 10000 },
  { stars: 9, name: 'Cửu Tinh Cổ Thần (Cổ Thần Vương)', equivalent: 'Bán Bộ Đạp Thiên', vitBonus: 600, defBonus: 1250, lifespanBonus: 25000 },
];

export const INITIAL_TECHNIQUES: TechniqueDef[] = [
  { id: 'tech_1', name: 'Thái Hư Ngưng Khí Quyết (Chủ Tu)', type: 'Công pháp tu luyện', level: 3, mastery: '240/300', desc: '+35% tốc độ hấp thu linh khí tại Tụ Linh Trận' },
  { id: 'tech_2', name: 'Thanh Liên Kiếm Điển (Công Kích)', type: 'Công pháp tấn công', level: 2, mastery: '180/250', desc: '+28% sát thương Kiếm Khí & Vạn Kiếm Quy Tông' },
  { id: 'tech_3', name: 'Huyền Vũ Hộ Thân Thuật (Phòng Thủ)', type: 'Công pháp hộ thân', level: 2, mastery: '150/200', desc: 'Tạo lớp Shield hấp thụ sát thương trước khi trừ HP' },
  { id: 'tech_4', name: 'Cổ Thần Luyện Thể Thuật (Thân Thể)', type: 'Công pháp luyện thể', level: 1, mastery: '95/150', desc: '+20 VIT, +35 DEF & kháng suy kiếp' },
];
