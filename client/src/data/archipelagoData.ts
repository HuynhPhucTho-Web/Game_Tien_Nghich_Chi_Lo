import { TeaPavilionBuilder } from '../world/buildings/TeaPavilionBuilder.js';
import { DanDinhPalaceBuilder } from '../world/buildings/DanDinhPalaceBuilder.js';
import { TavernShopBuilder } from '../world/buildings/TavernShopBuilder.js';
import {
  getDanDinhMountainWalkableHeight,
  sampleDanDinhMountainMeshHeight,
  sampleEastPagodaMountainHeight,
  sampleNorthPalaceMountainHeight,
  DAN_DINH_GRASS_Y,
  EAST_PAGODA_GRASS_Y,
  NORTH_PALACE_GRASS_Y,
} from './danDinhMountain.js';

export interface IslandDef {
  id: string;
  name: string;
  desc: string;
  x: number;
  z: number;
  r: number;
  y: number;
  depth: number;
  paved: boolean;
  teleX?: number;
  teleZ?: number;
  seed?: number;
  asymX?: number;
  asymZ?: number;
  rot?: number;
  isSub?: boolean;
  isWild?: boolean;
  hasWildLake?: boolean;
}

export interface BridgeDef {
  x1: number;
  z1: number;
  y1: number;
  x2: number;
  z2: number;
  y2: number;
  halfWidth: number;
  archHeight: number;
  isStairs: boolean;
  hasTorii: boolean;
}

export interface PlatformDef {
  x: number;
  z: number;
  rx: number;
  rz: number;
  y: number;
}

export interface GoldenArrayDef {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface ChestDef {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  openedUntil: number;
}

export interface MonsterDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
}

// 18 Hòn đảo bay: 9 Đại đảo có công trình + 4 Đảo phù không bí cảnh + 5 Đảo núi đá tự nhiên hoang sơ
export const ISLANDS: IslandDef[] = [
  // 1. Quảng Trường Tụ Linh (Trung tâm - Bán kính 24m chia đều 6 lối lục giác hoàn hảo 60 độ)
  { id: 'center', name: 'Quảng Trường Tụ Linh', desc: 'Trung tâm hội tụ linh khí, Lư Hương Đồng & Song Đình Nghênh Khách', x: 0, z: 0, r: 24.0, y: 0.0, depth: 26, paved: false, teleX: 0, teleZ: 8, seed: 1.1, asymX: 1.05, asymZ: 1.05, rot: 0.0 },
  // 2. Thiên Hà Đại Điện (Phía Bắc - Bắc 0° - r=41.0 để bờ đảo gọn gàng, tạo khoảng cách cầu dài & khớp lối đi)
  // 2. Thiên Hà Đại Điện (Phía Bắc - Bắc 0° - mở rộng đảo r=52 để dãy núi hùng vĩ ôm quanh phía Bắc & Đông thành)
  { id: 'northPalace', name: 'Thiên Hà Đại Điện', desc: 'Quần Thể Đại Điện Cổ 3 tầng nền, 4 Tháp Lầu Canh & Chính Điện', x: 0, z: -98.0, r: 52.0, y: 7.5, depth: 36, paved: false, teleX: 0, teleZ: -50, seed: 2.3, asymX: 1.08, asymZ: 1.0, rot: -0.15 },
  // 3. Tàng Kinh Các & Chung Cổ Lầu (Đông Bắc 60°)
  { id: 'eastPagoda', name: 'Tàng Kinh Các', desc: 'Bảo Tháp Bát Giác 5 tầng, Tháp Chuông, Tháp Trống & Thư Đình', x: 58.0, z: -34.0, r: 25.0, y: 4.5, depth: 28, paved: false, teleX: 46, teleZ: -26, seed: 3.7, asymX: 0.95, asymZ: 1.05, rot: 0.45 },
  // 4. Đan Đỉnh Điện & Linh Dược Viên (Tây Bắc 300° - mở rộng đảo chứa ngọn núi liền khối)
  { id: 'westAlchemy', name: 'Đan Đỉnh Điện', desc: 'Luyện Đan Các, Thần Đỉnh Linh Hỏa, Dược Khố & Ruộng Linh Thảo', x: -62.5, z: -32.5, r: 29.5, y: 3.6, depth: 30, paved: false, teleX: -52.0, teleZ: -26.5, seed: 4.9, asymX: 1.05, asymZ: 0.95, rot: -0.35 },
  // 5. Chú Kiếm Phong & Lôi Đài Tỷ Võ (Đông Nam 120°)
  { id: 'southEastSword', name: 'Chú Kiếm Phong', desc: 'Tàng Kiếm Các, Tượng Cự Kiếm Cổ Đại & Lôi Đài Bát Giác Tỷ Võ', x: 58.0, z: 34.0, r: 20.0, y: 1.8, depth: 28, paved: true, teleX: 46, teleZ: 26, seed: 6.1, asymX: 1.05, asymZ: 0.95, rot: 0.52 },
  // 6. Vọng Nguyệt Thủy Tạ & Đào Hoa Đảo (Tây Nam 240° - Nới xa trung tâm cho cầu thoải dài)
  { id: 'southWestPeach', name: 'Đào Hoa Thủy Tạ', desc: 'Vọng Nguyệt Lâu ven hồ ngọc, Cầu Gỗ chữ Z & Rừng Đào Hoa rơi', x: -60.5, z: 35.0, r: 21.0, y: -2.0, depth: 26, paved: false, teleX: -50, teleZ: 29, seed: 7.4, asymX: 0.94, asymZ: 1.05, rot: -0.4 },
  // 7. Trích Tinh Đài (Tây Bắc Phù Không trên cao vượt mây - nới xa để cầu thoải mượt)
  { id: 'northWestStar', name: 'Trích Tinh Đài', desc: 'Quan Tinh Lâu cao tầng trên mây, Lục Trụ Phù Văn & Tinh Tú Trận', x: -112.0, z: -90.0, r: 16.0, y: 13.8, depth: 26, paved: false, teleX: -107.0, teleZ: -85.0, seed: 8.8, asymX: 1.05, asymZ: 0.95, rot: 0.3 },
  // 8. Sơn Môn Nghịch Tiên Sơn Môn (Phía Nam 180° - Cổng chính vào Tiên Môn)
  { id: 'southGate', name: 'Nghịch Tiên Sơn Môn', desc: 'Cổ Đảo Vân Sơn • Tam Giới Chi Môn, Sân Thái Cực & Song Tuần Sơn Các', x: 0, z: 68.0, r: 20.0, y: -3.5, depth: 24, paved: true, teleX: 0, teleZ: 74, seed: 10.2, asymX: 1.10, asymZ: 0.90, rot: 0.08 }
];

// Hàm toán học tính bán kính biên dạng hữu cơ bất quy tắc (khai báo trước BRIDGES để khóa đầu cầu đúng mép đảo)
export function getIslandOrganicRadius(isl: IslandDef, angle: number): number {
  const s = isl.seed || 1.0;
  const rot = isl.rot || 0.0;
  const a = angle - rot;
  const ex = Math.cos(a) * (isl.asymX || 1.0);
  const ez = Math.sin(a) * (isl.asymZ || 1.0);
  const ellip = 1.0 / Math.hypot(ex, ez);
  const lobe = 1.0
    + 0.145 * Math.sin(a * 2.0 + s)
    + 0.095 * Math.cos(a * 3.0 - s * 1.7)
    + 0.060 * Math.sin(a * 5.0 + s * 2.3)
    + 0.035 * Math.cos(a * 7.0 - s * 3.1)
    + 0.018 * Math.sin(a * 11.0 + s * 1.3);
  let rad = isl.r * ellip * lobe;
  if (isl.id === 'center') {
    rad = Math.max(24.5, rad);
  }
  return rad;
}

const islById = (id: string): IslandDef => ISLANDS.find(i => i.id === id)!;
const rimToward = (isl: IslandDef, tx: number, tz: number, inset = 0.06): [number, number] => {
  const ang = Math.atan2(tz - isl.z, tx - isl.x);
  const r = Math.max(4, getIslandOrganicRadius(isl, ang) - inset);
  return [
    Math.round((isl.x + Math.cos(ang) * r) * 100) / 100,
    Math.round((isl.z + Math.sin(ang) * r) * 100) / 100
  ];
};

const _c = islById('center');
const _np = islById('northPalace');
const _ep = islById('eastPagoda');
const _wa = islById('westAlchemy');
const _se = islById('southEastSword');
const _sw = islById('southWestPeach');
const _nw = islById('northWestStar');
const _sg = islById('southGate');

const [b1x1, b1z1] = rimToward(_c, _np.x, _np.z);
const [b1x2, b1z2] = rimToward(_np, _c.x, _c.z);

const npEastDz = -52.0 - _np.z;
let b2x1Est = 34.0;
for (let iter = 0; iter < 3; iter++) {
  const npEastR = getIslandOrganicRadius(_np, Math.atan2(npEastDz, b2x1Est)) - 0.10;
  b2x1Est = Math.sqrt(Math.max(100, npEastR * npEastR - npEastDz * npEastDz));
}
const b2x1 = Math.round(b2x1Est * 100) / 100;
const b2z1 = -52.0;
const [b2x2, b2z2] = rimToward(_ep, b2x1, b2z1);

const [b3x1, b3z1] = rimToward(_c, _se.x, _se.z);
const [b3x2, b3z2] = rimToward(_se, _c.x, _c.z);

const [b4x1, b4z1] = rimToward(_c, _sw.x, _sw.z);
const [b4x2, b4z2] = rimToward(_sw, _c.x, _c.z);

const [b5x1, b5z1] = rimToward(_c, _sg.x, _sg.z);
const b5x2 = 0;
const b5z2 = Math.round((_sg.z - 14.96) * 100) / 100;

const [b6x1, b6z1] = rimToward(_wa, _nw.x, _nw.z);
const [b6x2, b6z2] = rimToward(_nw, _wa.x, _wa.z);

// 7 Cầu đá vòm cổ kính: khóa đầu cầu đúng mép đảo theo biên dạng hữu cơ, độ vòm êm ái giúp camera không giật khi lên xuống
export const BRIDGES: BridgeDef[] = [
  // Cầu 1: Trung tâm <-> Thiên Hà Đại Điện (Bắc)
  { x1: b1x1, z1: b1z1, y1: 0.42, x2: b1x2, z2: b1z2, y2: 7.90, halfWidth: 3.4, archHeight: 1.15, isStairs: true, hasTorii: false },
  // Cầu 2: Thiên Hà Đại Điện <-> Tàng Kinh Các
  { x1: b2x1, z1: b2z1, y1: 7.90, x2: b2x2, z2: b2z2, y2: 4.90, halfWidth: 3.2, archHeight: 1.00, isStairs: true, hasTorii: false },
  // Cầu 3: Trung tâm <-> Chú Kiếm Phong (Đông Nam)
  { x1: b3x1, z1: b3z1, y1: 0.42, x2: b3x2, z2: b3z2, y2: 2.16, halfWidth: 3.4, archHeight: 1.25, isStairs: false, hasTorii: false },
  // Cầu 4: Trung tâm <-> Đào Hoa Thủy Tạ (Tây Nam)
  { x1: b4x1, z1: b4z1, y1: 0.42, x2: b4x2, z2: b4z2, y2: -1.60, halfWidth: 3.4, archHeight: 1.15, isStairs: false, hasTorii: false },
  // Cầu 5: Trung tâm <-> Nghịch Tiên Sơn Môn (Nam)
  { x1: b5x1, z1: b5z1, y1: 0.42, x2: b5x2, z2: b5z2, y2: -3.22, halfWidth: 3.4, archHeight: 1.25, isStairs: true, hasTorii: false },
  // Cầu 6: Đan Đỉnh Điện <-> Trích Tinh Đài
  { x1: b6x1, z1: b6z1, y1: 4.00, x2: b6x2, z2: b6z2, y2: 14.16, halfWidth: 2.6, archHeight: 1.00, isStairs: true, hasTorii: false }
];

export const PLATFORMS: PlatformDef[] = [];

export const GOLDEN_ARRAYS: GoldenArrayDef[] = [
  { x: 0, y: 0.24, z: 0, radius: 7.6 },
  { x: -60.5, y: -1.85, z: 37.0, radius: 5.5 },
  { x: -112.0, y: 13.95, z: -90.0, radius: 5.5 }
];

export const CHESTS_CONFIG: ChestDef[] = [];

export const MONSTERS_CONFIG: MonsterDef[] = [];

// =============================================================================
// CẤU HÌNH BÀN TRÀ TIÊN HIỆP & GHẾ ĐÔN (TEA TABLES & CHAIRS)
// =============================================================================
export interface TeaSeatDef {
  id: string;
  tableName: string;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
}

export interface TeaTableDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  seats: TeaSeatDef[];
}

// Đã bỏ toàn bộ đình có bàn trà theo yêu cầu người chơi
export const TEA_TABLES: TeaTableDef[] = [];

export const ALL_TEA_SEATS: TeaSeatDef[] = TEA_TABLES.flatMap(t => t.seats);

export function getNearestTeaSeat(x: number, z: number, maxDist = 5.2): TeaSeatDef | null {
  let nearest: TeaSeatDef | null = null;
  let minDist = maxDist;
  for (let i = 0; i < ALL_TEA_SEATS.length; i++) {
    const s = ALL_TEA_SEATS[i];
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < minDist) {
      minDist = d;
      nearest = s;
    }
  }
  return nearest;
}

export function getNearestTeaTable(x: number, z: number, maxDist = 6.0): TeaTableDef | null {
  let nearest: TeaTableDef | null = null;
  let minDist = maxDist;
  for (let i = 0; i < TEA_TABLES.length; i++) {
    const t = TEA_TABLES[i];
    const d = Math.hypot(x - t.x, z - t.z);
    if (d < minDist) {
      minDist = d;
      nearest = t;
    }
  }
  return nearest;
}

// (getIslandOrganicRadius đã được khai báo ở trên trước BRIDGES)

function smoothstepRange(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function pointToSegDist2D(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
  return Math.hypot(px - (x1 + dx * t), pz - (z1 + dz * t));
}

// Hàm tính độ cao bề mặt đảo (Luôn tính toán độ cao liên tục mượt mà kèm đồi cỏ nhấp nhô tự nhiên)
export function getIslandSurfaceRelief(isl: IslandDef, wx: number, wz: number): number {
  const dx = wx - isl.x;
  const dz = wz - isl.z;
  const dist = Math.hypot(dx, dz);
  const angle = Math.atan2(dz, dx);
  const maxR = getIslandOrganicRadius(isl, angle);

  const normD = Math.min(1.0, dist / Math.max(0.1, maxR));
  const s = isl.seed || 1.0;
  if (isl.isWild) {
    const valley = isl.hasWildLake ? -Math.max(0, 1.0 - Math.pow(normD / 0.48, 2)) * 0.75 : 0;
    const hills = (Math.sin(dx * 0.18 + s) * Math.cos(dz * 0.18 - s) * 1.35 + Math.sin(dx * 0.35 - dz * 0.25) * 0.55) * Math.pow(normD, 0.85);
    return isl.y + valley + Math.max(-0.4, hills);
  }
  if (isl.paved) return isl.y + 0.28;

  // Giữ phẳng quanh công trình, trục đường đá, đình trà, rương báu & suối nước; chỉ nhấp nhô ở các thảm cỏ mở
  let mask = 1.0 - smoothstepRange(0.84, 1.0, normD);

  if (isl.id === 'center') {
    // Khớp ranh giới quảng trường 3D trung tâm (r = 12.2m) và 4 nhánh đường đá nối tới đúng đầu cầu mép đảo
    mask *= smoothstepRange(13.2, 16.2, dist);
    const arms: [number, number][] = [
      [b1x1, b1z1], [b5x1, b5z1], [b3x1, b3z1], [b4x1, b4z1]
    ];
    for (let i = 0; i < arms.length; i++) {
      const dArm = pointToSegDist2D(wx, wz, 0, 0, arms[i][0], arms[i][1]);
      mask *= smoothstepRange(4.1, 6.6, dArm);
    }
    mask *= smoothstepRange(2.4, 4.8, Math.hypot(wx - 11.5, wz - 14.5));

    const hill =
      Math.sin(wx * 0.16 + 0.8) * Math.cos(wz * 0.15 - 0.5) * 0.24 +
      Math.sin((wx - wz) * 0.22 + 1.2) * 0.08 +
      0.08;
    return isl.y + 0.28 + hill * mask;
  }

  // Các đảo cỏ khác (Đan Đỉnh, Tàng Kinh Các, Đào Hoa Thủy Tạ, Bí Cảnh)
  if (!isl.isSub) {
    mask *= smoothstepRange(6.8, 11.0, dist);
  }
  if (isl.id === 'southWestPeach') {
    mask *= smoothstepRange(12.5, 16.5, Math.hypot(wx - (-66.0), wz - 38.4));
  }
  // Giữ phẳng dọc theo các tuyến đường đá trên đảo để đồi cỏ không chồm lên mặt đường
  for (let r = 0; r < 8 && r < WALKABLE_ROADS.length; r++) {
    const road = WALKABLE_ROADS[r];
    const dRoad = pointToSegDist2D(wx, wz, road.x1, road.z1, road.x2, road.z2);
    mask *= smoothstepRange(road.w * 0.5 + 1.8, road.w * 0.5 + 4.8, dRoad);
  }
  for (let i = 0; i < TEA_TABLES.length; i++) {
    const t = TEA_TABLES[i];
    if (Math.hypot(t.x - isl.x, t.z - isl.z) < isl.r * 1.2) {
      mask *= smoothstepRange(3.6, 5.8, Math.hypot(wx - t.x, wz - t.z));
    }
  }
  for (let i = 0; i < CHESTS_CONFIG.length; i++) {
    const c = CHESTS_CONFIG[i];
    if (Math.hypot(c.x - isl.x, c.z - isl.z) < isl.r * 1.2) {
      mask *= smoothstepRange(2.0, 4.2, Math.hypot(wx - c.x, wz - c.z));
    }
  }

  const hill =
    Math.sin(dx * 0.15 + s) * Math.cos(dz * 0.14 - s * 1.1) * 0.28 +
    Math.sin((dx + dz) * 0.22 + s * 0.7) * 0.09 +
    0.06;
  return isl.y + 0.28 + hill * mask;
}

// Tuyến đường đá cổ và thềm đá kết nối giữa các đầu cầu thang và các đảo
export interface WalkableRoadDef {
  x1: number;
  z1: number;
  y1: number;
  x2: number;
  z2: number;
  y2: number;
  w: number;
}

export const WALKABLE_ROADS: WalkableRoadDef[] = [
  // 1. Đại lộ Hoàng Cung Thiên Hà Điện + giao lộ vuông góc ra cầu Tàng Kinh Các (dời ra trước z = -52.0)
  { x1: 0, z1: b1z2, y1: 7.90, x2: 0, z2: -62.0, y2: 7.90, w: 6.8 },
  { x1: 0, z1: -52.0, y1: 7.90, x2: b2x1, z2: b2z1, y2: 7.90, w: 6.2 },
  // 2. Đại Bài Phường Nghênh Tiên Sơn Môn
  { x1: 0, z1: b5z2, y1: -3.22, x2: 0, z2: 76.0, y2: -3.22, w: 7.2 },
  // 3. Tàng Kinh Các (đường đón cầu từ Thiên Hà Đại Điện)
  { x1: b2x2, z1: b2z2, y1: 4.90, x2: 58.0, z2: -34.0, y2: 4.90, w: 6.2 },
  // 4. Đan Đỉnh Điện (đường từ Thần Đỉnh tới cầu Trích Tinh Đài)
  { x1: -60.0, z1: -30.5, y1: 4.00, x2: b6x1, z2: b6z1, y2: 4.00, w: 5.2 },
  // 5. Chú Kiếm Phong
  { x1: b3x2, z1: b3z2, y1: 2.16, x2: 55.5, z2: 32.5, y2: 2.95, w: 6.4 },
  // 6. Đào Hoa Thủy Tạ: lối đi dừng gọn ngay chân cầu thang Trà Đình Thủy Tạ (-60.2, 34.9)
  { x1: b4x2, z1: b4z2, y1: -1.60, x2: -60.2, z2: 34.9, y2: -1.72, w: 5.4 },
  // 7. Trích Tinh Đài
  { x1: b6x2, z1: b6z2, y1: 14.16, x2: -112.0, z2: -90.0, y2: 14.30, w: 5.2 },
  // 8. 4 nhánh đường đá 3D nối Quảng Trường Tụ Linh ra đúng 4 đầu cầu mép đảo
  { x1: 0, z1: -12.0, y1: 0.42, x2: b1x1, z2: b1z1, y2: 0.42, w: 6.44 },
  { x1: 0, z1: 12.0,  y1: 0.42, x2: b5x1, z2: b5z1, y2: 0.42, w: 6.44 },
  { x1: 10.4, z1: 6.0,  y1: 0.42, x2: b3x1, z2: b3z1, y2: 0.42, w: 6.44 },
  { x1: -10.4, z1: 6.0, y1: 0.42, x2: b4x1, z2: b4z1, y2: 0.42, w: 6.44 },
];

// Hàm nội bộ tính cao độ đi bộ (rời rạc cho chân trên bậc thang) hoặc đường cong liên tục (cho camera không giật)
function computeSurfaceHeight(x: number, z: number): number {
  let bestY = -999;
  // Quảng Trường Tụ Linh phẳng sạch (chờ dựng kiến trúc mới)
  const centerR = Math.hypot(x, z);
  if (centerR <= 12.35) {
    bestY = Math.max(bestY, 0.460);
  }
  // Giao lộ đá trung tâm phía Bắc (0, -52)
  if (Math.abs(x) <= 4.6 && Math.abs(z - (-52.0)) <= 4.6) {
    bestY = Math.max(bestY, 7.90);
  }
  // Trà Đình Thủy Tạ (bậc thang, sàn đá & sàn gỗ nội thất)
  const teaPavilionY = TeaPavilionBuilder.getWalkableHeight(x, z);
  if (teaPavilionY > -500) {
    bestY = Math.max(bestY, teaPavilionY);
  }
  // Tiên Cung Cổ Kính trên đảo Đan Đỉnh Điện
  const danDinhY = DanDinhPalaceBuilder.getWalkableHeight(x, z);
  if (danDinhY > -500) {
    bestY = Math.max(bestY, danDinhY);
  }
  // Đường mòn & đỉnh núi trên đảo Đan Đỉnh Điện
  const danDinhMountainY = getDanDinhMountainWalkableHeight(x, z);
  if (danDinhMountainY > -500) {
    bestY = Math.max(bestY, danDinhMountainY);
  } else {
    // Khối thân núi (không cho đi xuyên qua vách núi từ bất kỳ góc nào)
    const mtnY = sampleDanDinhMountainMeshHeight(x, z);
    if (mtnY > DAN_DINH_GRASS_Y + 0.12) {
      bestY = Math.max(bestY, mtnY);
    }
    const eastMtnY = sampleEastPagodaMountainHeight(x, z);
    if (eastMtnY > EAST_PAGODA_GRASS_Y + 0.12) {
      bestY = Math.max(bestY, eastMtnY);
    }
    const northMtnY = sampleNorthPalaceMountainHeight(x, z);
    if (northMtnY > NORTH_PALACE_GRASS_Y + 0.12) {
      bestY = Math.max(bestY, northMtnY);
    }
  }
  // Tửu Quán Cổ Trang trên đảo Trung Tâm
  const tavernY = TavernShopBuilder.getWalkableHeight(x, z);
  if (tavernY > -500) {
    bestY = Math.max(bestY, tavernY);
  }
  for (let i = 0; i < BRIDGES.length; i++) {
    const b = BRIDGES[i];
    const dx = b.x2 - b.x1;
    const dz = b.z2 - b.z1;
    const lenSq = dx * dx + dz * dz;
    const t = ((x - b.x1) * dx + (z - b.z1) * dz) / lenSq;
    if (t >= -0.02 && t <= 1.02) {
      const tc = Math.max(0, Math.min(1, t));
      const projX = b.x1 + dx * tc;
      const projZ = b.z1 + dz * tc;
      if (Math.hypot(x - projX, z - projZ) <= b.halfWidth + 0.95) {
        const baseH = b.y1 + (b.y2 - b.y1) * tc;
        const arch = Math.sin(tc * Math.PI) * b.archHeight;
        bestY = Math.max(bestY, baseH + arch);
      }
    }
  }
  // Tuyến đường đá cổ & thềm đá kết nối đầu cầu vào các đảo (chống rơi xuống vực khi bước xuống cầu)
  for (let r = 0; r < WALKABLE_ROADS.length; r++) {
    const road = WALKABLE_ROADS[r];
    const rdx = road.x2 - road.x1;
    const rdz = road.z2 - road.z1;
    const rlenSq = rdx * rdx + rdz * rdz;
    const rt = ((x - road.x1) * rdx + (z - road.z1) * rdz) / rlenSq;
    if (rt >= -0.01 && rt <= 1.01) {
      const rtc = Math.max(0, Math.min(1, rt));
      const projX = road.x1 + rdx * rtc;
      const projZ = road.z1 + rdz * rtc;
      if (Math.hypot(x - projX, z - projZ) <= road.w * 0.5 + 0.75) {
        const y = road.y1 + (road.y2 - road.y1) * rtc;
        bestY = Math.max(bestY, y);
      }
    }
  }
  for (let i = 0; i < ISLANDS.length; i++) {
    const isl = ISLANDS[i];
    const dx = x - isl.x;
    const dz = z - isl.z;
    const dist = Math.hypot(dx, dz);
    const angle = Math.atan2(dz, dx);
    const maxR = getIslandOrganicRadius(isl, angle);
    if (dist <= maxR) {
      const reliefY = getIslandSurfaceRelief(isl, x, z);
      bestY = Math.max(bestY, reliefY);
    }
  }

  return bestY;
}

/** Cao độ đi bộ chính xác (bậc thang rời rạc khớp từng hộp bậc đá dưới chân nhân vật). */
export function getWalkableSurfaceHeight(x: number, z: number): number {
  return computeSurfaceHeight(x, z);
}

/** Cao độ đường cong liên tục dùng riêng cho trục Y của camera khi đi bộ trên cầu thang, triệt tiêu rung giật từng bậc. */
export function getSmoothCameraSurfaceHeight(x: number, z: number): number {
  return computeSurfaceHeight(x, z);
}

export function getCurrentZoneName(x: number, z: number): string {
  let closest = ISLANDS[0];
  let minDist = Infinity;
  for (let i = 0; i < ISLANDS.length; i++) {
    const isl = ISLANDS[i];
    const angle = Math.atan2(z - isl.z, x - isl.x);
    const d = Math.hypot(x - isl.x, z - isl.z) - getIslandOrganicRadius(isl, angle);
    if (d < minDist) {
      minDist = d;
      closest = isl;
    }
  }
  return minDist < 18 ? closest.name : 'Thiên Hà Vân Hải';
}
