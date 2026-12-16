import { TeaPavilionBuilder } from '../world/buildings/TeaPavilionBuilder.js';
import { DanDinhPalaceBuilder } from '../world/buildings/DanDinhPalaceBuilder.js';
import { TavernShopBuilder } from '../world/buildings/TavernShopBuilder.js';
import { HexPavilionBuilder } from '../world/buildings/HexPavilionBuilder.js';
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
  // 1. Quảng Trường Tụ Linh (Trung tâm - thu gọn vừa ôm quảng trường & Tửu Quán)
  { id: 'center', name: 'Quảng Trường Tụ Linh', desc: 'Trung tâm hội tụ linh khí, Lư Hương Đồng & Tửu Quán Cổ Trang', x: 0, z: 0, r: 22.0, y: 0.0, depth: 18, paved: false, teleX: 0, teleZ: 8, seed: 1.1, asymX: 1.05, asymZ: 1.05, rot: 0.0 },
  // 2. Thiên Hà Đại Điện (Phía Bắc - thu gọn r=39.0 vừa ôm 4 Tháp Canh & dãy núi sau điện)
  { id: 'northPalace', name: 'Thiên Hà Đại Điện', desc: 'Quần Thể Đại Điện Cổ 3 tầng nền, 4 Tháp Lầu Canh & Chính Điện', x: 0, z: -98.0, r: 39.0, y: 7.5, depth: 24, paved: false, teleX: 0, teleZ: -64, seed: 2.3, asymX: 1.08, asymZ: 1.0, rot: -0.15 },
  // 3. Tàng Kinh Các & Chung Cổ Lầu (Đông Bắc 60°)
  { id: 'eastPagoda', name: 'Tàng Kinh Các', desc: 'Bảo Tháp Bát Giác 5 tầng, Tháp Chuông, Tháp Trống & Thư Đình', x: 58.0, z: -34.0, r: 18.5, y: 4.5, depth: 20, paved: false, teleX: 49, teleZ: -28, seed: 3.7, asymX: 0.95, asymZ: 1.05, rot: 0.45 },
  // 4. Đan Đỉnh Điện & Linh Dược Viên (Tây Bắc 300° - vừa ôm Đan Đỉnh Điện & núi liền khối)
  { id: 'westAlchemy', name: 'Đan Đỉnh Điện', desc: 'Luyện Đan Các, Thần Đỉnh Linh Hỏa, Dược Khố & Ruộng Linh Thảo', x: -62.5, z: -32.5, r: 22.0, y: 3.6, depth: 20, paved: false, teleX: -54.0, teleZ: -27.5, seed: 4.9, asymX: 1.05, asymZ: 0.95, rot: -0.35 },
  // 5. Đảo Cổng Vườn Địa Đàng (Đông Nam 120° - chứa cổng dịch chuyển sang map riêng Vườn Địa Đàng)
  { id: 'southEastSword', name: 'Vườn Địa Đàng', desc: 'Cổng Dịch Chuyển dẫn vào Bí Cảnh Vườn Địa Đàng (Khảo Nghiệm Ải 3)', x: 58.0, z: 34.0, r: 14.5, y: 1.8, depth: 18, paved: false, teleX: 49, teleZ: 28, seed: 6.1, asymX: 1.05, asymZ: 0.95, rot: 0.52 },
  // 6. Vọng Nguyệt Thủy Tạ & Đào Hoa Đảo (Tây Nam 240° - vừa ôm Trà Đình Thủy Tạ & hồ ngọc)
  { id: 'southWestPeach', name: 'Đào Hoa Thủy Tạ', desc: 'Vọng Nguyệt Lâu ven hồ ngọc, Cầu Gỗ chữ Z & Rừng Đào Hoa rơi', x: -60.5, z: 35.0, r: 16.5, y: -2.0, depth: 18, paved: false, teleX: -52, teleZ: 30, seed: 7.4, asymX: 0.94, asymZ: 1.05, rot: -0.4 },
  // 7. Trích Tinh Đài (Tây Bắc Phù Không trên cao vượt mây - vừa ôm Tế Đàn Linh Thạch)
  { id: 'northWestStar', name: 'Trích Tinh Đài', desc: 'Quan Tinh Lâu cao tầng trên mây, Lục Trụ Phù Văn & Tinh Tú Trận', x: -112.0, z: -90.0, r: 11.5, y: 13.8, depth: 16, paved: false, teleX: -108.0, teleZ: -86.0, seed: 8.8, asymX: 1.05, asymZ: 0.95, rot: 0.3 },
  // 8. Sơn Môn Nghịch Tiên Sơn Môn (Phía Nam 180° - Cổng chính vào Tiên Môn)
  { id: 'southGate', name: 'Nghịch Tiên Sơn Môn', desc: 'Cổ Đảo Tu Tiên • Tiên Cảnh Môn Bát Quái, Tam Giới Bài Phường & Thang Đá Long Đầu', x: 0, z: 68.0, r: 10.6, y: -3.5, depth: 12, paved: true, teleX: 0, teleZ: 72, seed: 10.2, asymX: 1.0, asymZ: 1.0, rot: 0.0 }
];

// Hàm toán học tính bán kính biên dạng hữu cơ bất quy tắc (khai báo trước BRIDGES để khóa đầu cầu đúng mép đảo)
export function getIslandOrganicRadius(isl: IslandDef, angle: number): number {
  if (isl.id === 'southGate') {
    const octAngle = ((((angle % (Math.PI / 4)) + Math.PI / 4) % (Math.PI / 4)) - Math.PI / 8);
    return (isl.r * Math.cos(Math.PI / 8)) / Math.cos(octAngle);
  }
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
    rad = Math.max(22.0, rad);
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

const npEastDz = -63.0 - _np.z;
let b2x1Est = 24.0;
for (let iter = 0; iter < 3; iter++) {
  const npEastR = getIslandOrganicRadius(_np, Math.atan2(npEastDz, b2x1Est)) - 0.10;
  b2x1Est = Math.sqrt(Math.max(64, npEastR * npEastR - npEastDz * npEastDz));
}
const b2x1 = Math.round(b2x1Est * 100) / 100;
const b2z1 = -63.0;
const [b2x2, b2z2] = rimToward(_ep, b2x1, b2z1);

const [b3x1, b3z1] = rimToward(_c, _se.x, _se.z);
const [b3x2, b3z2] = rimToward(_se, _c.x, _c.z);

const [b4x1, b4z1] = rimToward(_c, _sw.x, _sw.z);
const [b4x2, b4z2] = rimToward(_sw, _c.x, _c.z);

const [b5x1, b5z1] = rimToward(_c, _sg.x, _sg.z);
const [b5x2, b5z2] = rimToward(_sg, _c.x, _c.z);

const [b6x1, b6z1] = rimToward(_wa, _nw.x, _nw.z);
const [b6x2, b6z2] = rimToward(_nw, _wa.x, _wa.z);

// 7 Cầu đá vòm cổ kính: khóa đầu cầu đúng mép đảo theo biên dạng hữu cơ, độ vòm êm ái giúp camera không giật khi lên xuống
export const BRIDGES: BridgeDef[] = [
  // Cầu 1: Trung tâm <-> Thiên Hà Đại Điện (Bắc)
  { x1: b1x1, z1: b1z1, y1: 0.42, x2: b1x2, z2: b1z2, y2: 7.90, halfWidth: 2.55, archHeight: 1.0, isStairs: true, hasTorii: false },
  // Cầu 2: Thiên Hà Đại Điện <-> Tàng Kinh Các
  { x1: b2x1, z1: b2z1, y1: 7.90, x2: b2x2, z2: b2z2, y2: 4.90, halfWidth: 2.40, archHeight: 0.9, isStairs: true, hasTorii: false },
  // Cầu 3: Trung tâm <-> Chú Kiếm Phong (Đông Nam)
  { x1: b3x1, z1: b3z1, y1: 0.42, x2: b3x2, z2: b3z2, y2: 2.16, halfWidth: 2.55, archHeight: 1.05, isStairs: false, hasTorii: false },
  // Cầu 4: Trung tâm <-> Đào Hoa Thủy Tạ (Tây Nam)
  { x1: b4x1, z1: b4z1, y1: 0.42, x2: b4x2, z2: b4z2, y2: -1.60, halfWidth: 2.55, archHeight: 1.0, isStairs: false, hasTorii: false },
  // Cầu 5: Trung tâm <-> Nghịch Tiên Sơn Môn (Nam)
  { x1: b5x1, z1: b5z1, y1: 0.42, x2: b5x2, z2: b5z2, y2: -3.22, halfWidth: 2.55, archHeight: 1.05, isStairs: true, hasTorii: false },
  // Cầu 6: Đan Đỉnh Điện <-> Trích Tinh Đài
  { x1: b6x1, z1: b6z1, y1: 4.00, x2: b6x2, z2: b6z2, y2: 14.16, halfWidth: 1.95, archHeight: 0.9, isStairs: true, hasTorii: false }
];

export const PLATFORMS: PlatformDef[] = [];

export const GOLDEN_ARRAYS: GoldenArrayDef[] = [
  { x: 0, y: 0.24, z: 0, radius: 5.7 },
  { x: -60.5, y: -1.85, z: 37.0, radius: 4.1 },
  { x: -112.0, y: 13.95, z: -90.0, radius: 4.1 }
];

export const CHESTS_CONFIG: ChestDef[] = [];

export const MONSTERS_CONFIG: MonsterDef[] = [
  { id: 'trial_golem_1', name: 'Khôi Lỗi Khảo Nghiệm I', x: -25.5, y: 7.78, z: -80.0, hp: 650, maxHp: 650 },
  { id: 'trial_golem_2', name: 'Khôi Lỗi Khảo Nghiệm II', x: -29.5, y: 7.78, z: -88.0, hp: 650, maxHp: 650 },
  { id: 'trial_golem_3', name: 'Khôi Lỗi Khảo Nghiệm III', x: -26.0, y: 7.78, z: -96.0, hp: 800, maxHp: 800 },
];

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
    // Khớp ranh giới quảng trường 3D trung tâm (r = 9.2m) và 4 nhánh đường đá nối tới đúng đầu cầu mép đảo
    mask *= smoothstepRange(10.0, 12.6, dist);
    const arms: [number, number][] = [
      [b1x1, b1z1], [b5x1, b5z1], [b3x1, b3z1], [b4x1, b4z1]
    ];
    for (let i = 0; i < arms.length; i++) {
      const dArm = pointToSegDist2D(wx, wz, 0, 0, arms[i][0], arms[i][1]);
      mask *= smoothstepRange(3.1, 5.0, dArm);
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

const epDx = 58.0 - b2x2;
const epDz = -34.0 - b2z2;
const epLen = Math.hypot(epDx, epDz);
const epStop = Math.max(0.2, (epLen - 4.6) / Math.max(0.1, epLen));
const epRoadEndX = Math.round((b2x2 + epDx * epStop) * 100) / 100;
const epRoadEndZ = Math.round((b2z2 + epDz * epStop) * 100) / 100;

const nwDx = -112.0 - b6x2;
const nwDz = -90.0 - b6z2;
const nwLen = Math.hypot(nwDx, nwDz);
const nwStop = Math.max(0.2, (nwLen - 4.2) / Math.max(0.1, nwLen));
const nwRoadEndX = Math.round((b6x2 + nwDx * nwStop) * 100) / 100;
const nwRoadEndZ = Math.round((b6z2 + nwDz * nwStop) * 100) / 100;

export const WALKABLE_ROADS: WalkableRoadDef[] = [
  // 1. Đại lộ Hoàng Cung Thiên Hà Điện + giao lộ vuông góc ra cầu Tàng Kinh Các
  { x1: 0, z1: b1z2, y1: 7.90, x2: 0, z2: -76.0, y2: 7.90, w: 5.1 },
  { x1: 2.64, z1: -63.0, y1: 7.90, x2: b2x1, z2: b2z1, y2: 7.90, w: 4.65 },
  // 2. Đại Bài Phường Nghênh Tiên Sơn Môn
  { x1: 0, z1: b5z2, y1: -3.22, x2: 0, z2: 75.5, y2: -3.22, w: 5.4 },
  // 3. Tàng Kinh Các (đường đón cầu từ Thiên Hà Đại Điện, dừng trước chân bậc thang tháp)
  { x1: b2x2, z1: b2z2, y1: 4.90, x2: epRoadEndX, z2: epRoadEndZ, y2: 4.90, w: 4.65 },
  // 4. Đan Đỉnh Điện (đường từ sân Đan Đỉnh tới cầu Trích Tinh Đài)
  { x1: -61.5, z1: -33.5, y1: 4.00, x2: b6x1, z2: b6z1, y2: 4.00, w: 3.9 },
  // 5. Chú Kiếm Phong / Đảo Cổng Vườn Địa Đàng: đi trực tiếp trên mặt cỏ tự nhiên của đảo
  // 6. Đào Hoa Thủy Tạ: lối đi dừng gọn ngay chân cầu thang Trà Đình Thủy Tạ (-60.2, 34.9)
  { x1: b4x2, z1: b4z2, y1: -1.60, x2: -60.2, z2: 34.9, y2: -1.72, w: 4.05 },
  // 7. Trích Tinh Đài (dừng trước chân bậc thang Tế Đàn Linh Thạch, khớp mặt nền 14.08)
  { x1: b6x2, z1: b6z2, y1: 14.16, x2: nwRoadEndX, z2: nwRoadEndZ, y2: 14.10, w: 3.9 },
  // 8. 4 nhánh đường đá 3D nối Quảng Trường Tụ Linh ra đúng 4 đầu cầu mép đảo
  { x1: 0, z1: -9.0, y1: 0.42, x2: b1x1, z2: b1z1, y2: 0.42, w: 4.84 },
  { x1: 0, z1: 9.0,  y1: 0.42, x2: b5x1, z2: b5z1, y2: 0.42, w: 4.84 },
  { x1: 7.8, z1: 4.5,  y1: 0.42, x2: b3x1, z2: b3z1, y2: 0.42, w: 4.84 },
  { x1: -7.8, z1: 4.5, y1: 0.42, x2: b4x1, z2: b4z1, y2: 0.42, w: 4.84 },
];

// Hàm nội bộ tính cao độ đi bộ (rời rạc cho chân trên bậc thang) hoặc đường cong liên tục (cho camera không giật)
function computeSurfaceHeight(x: number, z: number): number {
  let bestY = -999;
  // Quảng Trường Tụ Linh phẳng sạch
  const centerR = Math.hypot(x, z);
  if (centerR <= 9.3) {
    bestY = Math.max(bestY, 0.460);
  }
  // Giao lộ đá trung tâm phía Bắc (0, -63)
  if (Math.abs(x) <= 3.5 && Math.abs(z - (-63.0)) <= 3.5) {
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
  // Các Đình Lục Giác Cổ trên Quảng Trường, Tàng Kinh Các và Thiên Hà Đại Điện
  const hexPavY = HexPavilionBuilder.getWalkableHeight(x, z);
  if (hexPavY > -500) {
    bestY = Math.max(bestY, hexPavY);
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
