import { ProceduralTerrainAdapter } from '../gfx/ProceduralTerrainAdapter.js';

export const DAN_DINH_ISLAND_CENTER = { x: -62.5, z: -32.5, y: 3.6 };
export const DAN_DINH_GRASS_Y = DAN_DINH_ISLAND_CENTER.y + 0.28; // 3.88

export interface RidgePoint {
  x: number;
  z: number;
  peakHeight: number; // height above DAN_DINH_GRASS_Y
  radius: number;
}

/**
 * Sống núi kéo dài ôm lấy rìa Tây - Tây Nam của đảo Đan Đỉnh Điện.
 * Đi từ đỉnh cao nhất ở Tây Bắc (-76.5, -25.0) uốn xuống sườn Nam (-59.5, -13.0).
 */
export const DAN_DINH_RIDGE_POINTS: RidgePoint[] = [
  { x: -76.5, z: -25.0, peakHeight: 13.8, radius: 9.8 },
  { x: -74.0, z: -17.0, peakHeight: 9.6, radius: 8.8 },
  { x: -67.5, z: -12.5, peakHeight: 6.2, radius: 7.8 },
  { x: -59.5, z: -13.0, peakHeight: 2.6, radius: 6.4 },
];

export interface TrailWaypoint {
  x: number;
  y: number;
  z: number;
}

/**
 * Tuyến đường mòn uốn lượn từ sân cỏ phía Nam Đan Đỉnh Điện leo lên tới đỉnh núi.
 * Độ dốc trung bình ~20° để nhân vật đi bộ mượt mà.
 */
export const DAN_DINH_TRAIL_WAYPOINTS: TrailWaypoint[] = [
  { x: -56.5, y: DAN_DINH_GRASS_Y, z: -15.5 }, // Chân đường mòn (mặt cỏ)
  { x: -62.5, y: 5.75, z: -15.0 },
  { x: -69.0, y: 8.10, z: -17.5 },
  { x: -70.5, y: 10.40, z: -23.5 },
  { x: -70.0, y: 12.25, z: -28.5 },
  { x: -73.0, y: 13.85, z: -31.5 },
  { x: -76.5, y: 14.85, z: -29.0 },
  { x: -76.5, y: 15.20, z: -25.0 }, // Đỉnh núi (sân bằng)
];

export const DAN_DINH_SUMMIT = {
  x: -76.5,
  y: 15.20,
  z: -25.0,
  radius: 2.5,
};

export const DAN_DINH_TRAIL_HALF_WIDTH = 1.65;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Bán kính biên dạng hữu cơ của đảo Đan Đỉnh Điện (khớp với getIslandOrganicRadius trong archipelagoData.ts)
 * để đảm bảo chân núi không bao giờ lè ra ngoài mép đảo.
 */
export function computeOrganicRadius(
  r: number,
  seed: number,
  asymX: number,
  asymZ: number,
  rot: number,
  angle: number
): number {
  const a = angle - rot;
  const ex = Math.cos(a) * asymX;
  const ez = Math.sin(a) * asymZ;
  const ellip = 1.0 / Math.hypot(ex, ez);
  const lobe = 1.0
    + 0.145 * Math.sin(a * 2.0 + seed)
    + 0.095 * Math.cos(a * 3.0 - seed * 1.7)
    + 0.060 * Math.sin(a * 5.0 + seed * 2.3)
    + 0.035 * Math.cos(a * 7.0 - seed * 3.1)
    + 0.018 * Math.sin(a * 11.0 + seed * 1.3);
  return r * ellip * lobe;
}

export function getWestAlchemyOrganicRadius(angle: number): number {
  return computeOrganicRadius(29.5, 4.9, 1.05, 0.95, -0.35, angle);
}

export function isInsideWestAlchemyRim(wx: number, wz: number, margin = 1.0): boolean {
  const dx = wx - DAN_DINH_ISLAND_CENTER.x;
  const dz = wz - DAN_DINH_ISLAND_CENTER.z;
  const dist = Math.hypot(dx, dz);
  const maxR = getWestAlchemyOrganicRadius(Math.atan2(dz, dx));
  return dist <= maxR - margin;
}

// =============================================================================
// NÚI ĐẢO TÀNG KINH CÁC (eastPagoda) - LIỀN KHỐI TRÊN ĐẢO
// =============================================================================
export const EAST_PAGODA_CENTER = { x: 58.0, z: -34.0, y: 4.5 };
export const EAST_PAGODA_GRASS_Y = EAST_PAGODA_CENTER.y + 0.28; // 4.78

export const EAST_PAGODA_RIDGE_POINTS: RidgePoint[] = [
  { x: 68.5, z: -43.0, peakHeight: 9.2, radius: 7.8 },
  { x: 71.5, z: -34.5, peakHeight: 14.5, radius: 9.0 },
  { x: 67.5, z: -26.0, peakHeight: 6.8, radius: 7.2 },
];

export function getEastPagodaOrganicRadius(angle: number): number {
  return computeOrganicRadius(25.0, 3.7, 0.95, 1.05, 0.45, angle);
}

export function isInsideEastPagodaRim(wx: number, wz: number, margin = 1.0): boolean {
  const dx = wx - EAST_PAGODA_CENTER.x;
  const dz = wz - EAST_PAGODA_CENTER.z;
  const dist = Math.hypot(dx, dz);
  const maxR = getEastPagodaOrganicRadius(Math.atan2(dz, dx));
  return dist <= maxR - margin;
}

export function sampleEastPagodaMountainHeight(wx: number, wz: number): number {
  const dxRim = wx - EAST_PAGODA_CENTER.x;
  const dzRim = wz - EAST_PAGODA_CENTER.z;
  const distRim = Math.hypot(dxRim, dzRim);
  const maxR = getEastPagodaOrganicRadius(Math.atan2(dzRim, dxRim));
  const rimFade = 1.0 - smoothstep(maxR - 4.8, maxR - 1.2, distRim);
  if (rimFade <= 0.001) return EAST_PAGODA_GRASS_Y;

  // Giữ khoảng trống quanh Bảo Tháp Bát Giác (58, -34)
  const pagodaFade = smoothstep(9.2, 12.0, distRim);
  if (pagodaFade <= 0.001) return EAST_PAGODA_GRASS_Y;

  let maxAdd = 0;
  for (let i = 0; i < EAST_PAGODA_RIDGE_POINTS.length - 1; i++) {
    const a = EAST_PAGODA_RIDGE_POINTS[i];
    const b = EAST_PAGODA_RIDGE_POINTS[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const u = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((wx - a.x) * dx + (wz - a.z) * dz) / lenSq)) : 0;
    const px = a.x + dx * u;
    const pz = a.z + dz * u;
    const d = Math.hypot(wx - px, wz - pz);

    const localR = a.radius + (b.radius - a.radius) * u;
    const localH = a.peakHeight + (b.peakHeight - a.peakHeight) * u;
    if (d < localR) {
      const norm = d / localR;
      const profile = Math.pow(Math.max(0, 1 - norm * norm), 1.35);
      const crag1 = ProceduralTerrainAdapter.vnoise3(wx * 0.22 + 5.7, 0.45, wz * 0.22 + 1.3);
      const crag2 = ProceduralTerrainAdapter.vnoise3(wx * 0.55 - 2.1, 0.85, wz * 0.55 - 3.4);
      const ridgeNoise = 0.78 + 0.30 * crag1 + 0.14 * crag2;
      const add = localH * profile * ridgeNoise;
      if (add > maxAdd) maxAdd = add;
    }
  }

  return EAST_PAGODA_GRASS_Y + maxAdd * rimFade * pagodaFade;
}

export function isInsideEastPagodaMountain(wx: number, wz: number, padding = 1.2): boolean {
  return sampleEastPagodaMountainHeight(wx, wz) > EAST_PAGODA_GRASS_Y + 0.15 - padding * 0.05;
}

// =============================================================================
// NÚI ĐẢO THIÊN HÀ ĐẠI ĐIỆN (northPalace) - DÃY NÚI HÙNG VĨ ÔM QUANH THÀNH
// =============================================================================
export const NORTH_PALACE_CENTER = { x: 0, z: -98.0, y: 7.5 };
export const NORTH_PALACE_GRASS_Y = NORTH_PALACE_CENTER.y + 0.28; // 7.78

export const NORTH_PALACE_RIDGE_POINTS: RidgePoint[] = [
  { x: -16.0, z: -136.5, peakHeight: 19.5, radius: 10.5 },
  { x: 2.0, z: -138.0, peakHeight: 27.5, radius: 12.5 },
  { x: 24.0, z: -135.0, peakHeight: 25.0, radius: 12.0 },
  { x: 39.5, z: -122.0, peakHeight: 23.0, radius: 11.5 },
  { x: 42.5, z: -104.0, peakHeight: 20.5, radius: 11.0 },
  { x: 40.5, z: -87.0, peakHeight: 16.5, radius: 10.0 },
  { x: 36.5, z: -74.0, peakHeight: 10.5, radius: 8.5 },
];

export function getNorthPalaceOrganicRadius(angle: number): number {
  return computeOrganicRadius(52.0, 2.3, 1.08, 1.0, -0.15, angle);
}

export function isInsideNorthPalaceRim(wx: number, wz: number, margin = 1.0): boolean {
  const dx = wx - NORTH_PALACE_CENTER.x;
  const dz = wz - NORTH_PALACE_CENTER.z;
  const dist = Math.hypot(dx, dz);
  const maxR = getNorthPalaceOrganicRadius(Math.atan2(dz, dx));
  return dist <= maxR - margin;
}

export function sampleNorthPalaceMountainHeight(wx: number, wz: number): number {
  const dxRim = wx - NORTH_PALACE_CENTER.x;
  const dzRim = wz - NORTH_PALACE_CENTER.z;
  const distRim = Math.hypot(dxRim, dzRim);
  const maxR = getNorthPalaceOrganicRadius(Math.atan2(dzRim, dxRim));
  const rimFade = 1.0 - smoothstep(maxR - 5.5, maxR - 1.4, distRim);
  if (rimFade <= 0.001) return NORTH_PALACE_GRASS_Y;

  // Giữ khoảng trống sạch xung quanh toàn bộ tường thành Thiên Hà Đại Điện (|x| < 27.8, z: -125.5 .. -66.5)
  const dxPalace = Math.max(0, 28.2 - Math.abs(wx));
  const dzPalace = wz < -126.0 ? (-126.0 - wz) : wz > -66.5 ? (wz - (-66.5)) : 0;
  const palaceClearance = dzPalace > 0 && Math.abs(wx) < 28.2
    ? dzPalace
    : Math.max(0, Math.abs(wx) - 28.2);
  const palaceFade = Math.abs(wx) < 28.2 && wz >= -126.0 && wz <= -66.5
    ? 0
    : smoothstep(0.0, 3.2, palaceClearance + (dzPalace > 0 ? 0 : 0));
  if (palaceFade <= 0.001) return NORTH_PALACE_GRASS_Y;

  let maxAdd = 0;
  for (let i = 0; i < NORTH_PALACE_RIDGE_POINTS.length - 1; i++) {
    const a = NORTH_PALACE_RIDGE_POINTS[i];
    const b = NORTH_PALACE_RIDGE_POINTS[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const u = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((wx - a.x) * dx + (wz - a.z) * dz) / lenSq)) : 0;
    const px = a.x + dx * u;
    const pz = a.z + dz * u;
    const d = Math.hypot(wx - px, wz - pz);

    const localR = a.radius + (b.radius - a.radius) * u;
    const localH = a.peakHeight + (b.peakHeight - a.peakHeight) * u;
    if (d < localR) {
      const norm = d / localR;
      const profile = Math.pow(Math.max(0, 1 - norm * norm), 1.32);
      const crag1 = ProceduralTerrainAdapter.vnoise3(wx * 0.18 - 4.1, 0.45, wz * 0.18 + 2.8);
      const crag2 = ProceduralTerrainAdapter.vnoise3(wx * 0.45 + 1.9, 0.85, wz * 0.45 - 1.2);
      const ridgeNoise = 0.78 + 0.30 * crag1 + 0.14 * crag2;
      const add = localH * profile * ridgeNoise;
      if (add > maxAdd) maxAdd = add;
    }
  }

  return NORTH_PALACE_GRASS_Y + maxAdd * rimFade * palaceFade;
}

export function isInsideNorthPalaceMountain(wx: number, wz: number): boolean {
  return sampleNorthPalaceMountainHeight(wx, wz) > NORTH_PALACE_GRASS_Y + 0.15;
}

/**
 * Lấy mẫu đường cong Catmull-Rom mượt cho tuyến đường mòn để không bị gấp khúc ở các waypoint.
 */
function evalCatmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function buildSampledTrail(samplesPerSeg = 14): TrailWaypoint[] {
  const pts = DAN_DINH_TRAIL_WAYPOINTS;
  const result: TrailWaypoint[] = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? samplesPerSeg : samplesPerSeg;
    for (let s = 0; s < steps; s++) {
      const t = s / samplesPerSeg;
      result.push({
        x: evalCatmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: evalCatmullRom(p0.y, p1.y, p2.y, p3.y, t),
        z: evalCatmullRom(p0.z, p1.z, p2.z, p3.z, t),
      });
    }
  }
  result.push(pts[n - 1]);
  return result;
}

export const SAMPLED_DAN_DINH_TRAIL: TrailWaypoint[] = buildSampledTrail(14);

export interface TrailSampleInfo {
  dist: number;
  y: number;
  t: number; // 0..1 along entire trail
}

/**
 * Tìm điểm gần nhất trên tuyến đường mòn 2D và cao độ tương ứng.
 */
export function sampleDanDinhTrail(wx: number, wz: number): TrailSampleInfo {
  const pts = SAMPLED_DAN_DINH_TRAIL;
  let bestDistSq = Infinity;
  let bestY = DAN_DINH_GRASS_Y;
  let bestT = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const u = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((wx - a.x) * dx + (wz - a.z) * dz) / lenSq)) : 0;
    const px = a.x + dx * u;
    const pz = a.z + dz * u;
    const dSq = (wx - px) * (wx - px) + (wz - pz) * (wz - pz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestY = a.y + (b.y - a.y) * u;
      bestT = (i + u) / (pts.length - 1);
    }
  }

  return {
    dist: Math.sqrt(bestDistSq),
    y: bestY,
    t: bestT,
  };
}

/**
 * Tính cao độ tự nhiên của dãy núi kéo dài (chưa khắc đường mòn).
 */
export function sampleDanDinhRawRidgeHeight(wx: number, wz: number): number {
  const dxRim = wx - DAN_DINH_ISLAND_CENTER.x;
  const dzRim = wz - DAN_DINH_ISLAND_CENTER.z;
  const distRim = Math.hypot(dxRim, dzRim);
  const maxR = getWestAlchemyOrganicRadius(Math.atan2(dzRim, dxRim));
  // Thu gọn chân núi hoàn toàn vào bên trong mép đảo (chừa lề tối thiểu 1.2m)
  const rimFade = 1.0 - smoothstep(maxR - 5.2, maxR - 1.2, distRim);
  if (rimFade <= 0.001) return DAN_DINH_GRASS_Y;

  let maxAdd = 0;

  // Nội suy dọc các đoạn sống núi để tạo dãy núi liền mạch
  for (let i = 0; i < DAN_DINH_RIDGE_POINTS.length - 1; i++) {
    const a = DAN_DINH_RIDGE_POINTS[i];
    const b = DAN_DINH_RIDGE_POINTS[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const u = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((wx - a.x) * dx + (wz - a.z) * dz) / lenSq)) : 0;
    const px = a.x + dx * u;
    const pz = a.z + dz * u;
    const d = Math.hypot(wx - px, wz - pz);

    const localR = a.radius + (b.radius - a.radius) * u;
    const localH = a.peakHeight + (b.peakHeight - a.peakHeight) * u;
    if (d < localR) {
      const norm = d / localR;
      const profile = Math.pow(Math.max(0, 1 - norm * norm), 1.35);
      // Thêm nhiễu đá vôi Tiên Hiệp
      const crag1 = ProceduralTerrainAdapter.vnoise3(wx * 0.22 + 3.1, 0.45, wz * 0.22 - 1.7);
      const crag2 = ProceduralTerrainAdapter.vnoise3(wx * 0.55 - 1.4, 0.85, wz * 0.55 + 2.3);
      const ridgeNoise = 0.78 + 0.30 * crag1 + 0.14 * crag2;
      const add = localH * profile * ridgeNoise;
      if (add > maxAdd) maxAdd = add;
    }
  }

  // Thêm đỉnh phụ nhấp nhô nhẹ ở phía Tây Bắc để dáng núi hùng vĩ hơn
  const subDist = Math.hypot(wx - (-78.2), wz - (-28.8));
  if (subDist < 6.5) {
    const p = Math.pow(Math.max(0, 1 - (subDist / 6.5) ** 2), 1.4);
    maxAdd = Math.max(maxAdd, 11.2 * p);
  }

  return DAN_DINH_GRASS_Y + maxAdd * rimFade;
}

/**
 * Tính cao độ cuối cùng của dãy núi Đan Đỉnh Điện (đã khắc phẳng mặt đường mòn và sân đỉnh).
 */
export function sampleDanDinhMountainMeshHeight(wx: number, wz: number): number {
  const rawY = sampleDanDinhRawRidgeHeight(wx, wz);
  const trail = sampleDanDinhTrail(wx, wz);
  const summitDist = Math.hypot(wx - DAN_DINH_SUMMIT.x, wz - DAN_DINH_SUMMIT.z);

  let y = rawY;

  // Khắc đường mòn đất đi bộ trực tiếp vào địa hình núi
  const trailBlend = 1.0 - smoothstep(DAN_DINH_TRAIL_HALF_WIDTH, DAN_DINH_TRAIL_HALF_WIDTH + 2.2, trail.dist);
  if (trailBlend > 0) {
    // Đảm bảo mặt đường không bị chìm dưới mặt cỏ
    const targetTrailY = Math.max(DAN_DINH_GRASS_Y, trail.y);
    y = y * (1 - trailBlend) + targetTrailY * trailBlend;
  }

  // San phẳng nhẹ khu vực đỉnh núi để đứng ngắm cảnh
  const summitBlend = 1.0 - smoothstep(DAN_DINH_SUMMIT.radius, DAN_DINH_SUMMIT.radius + 1.8, summitDist);
  if (summitBlend > 0) {
    y = y * (1 - summitBlend) + DAN_DINH_SUMMIT.y * summitBlend;
  }

  return y;
}

/**
 * Cao độ đi bộ trên đường mòn & đỉnh núi Đan Đỉnh Điện (dùng cho computeSurfaceHeight).
 * Trả về -999 nếu vị trí nằm ngoài hành lang đường mòn/đỉnh núi.
 */
export function getDanDinhMountainWalkableHeight(wx: number, wz: number): number {
  const trail = sampleDanDinhTrail(wx, wz);
  if (trail.dist <= DAN_DINH_TRAIL_HALF_WIDTH + 0.45) {
    return Math.max(DAN_DINH_GRASS_Y, trail.y + 0.04);
  }
  const summitDist = Math.hypot(wx - DAN_DINH_SUMMIT.x, wz - DAN_DINH_SUMMIT.z);
  if (summitDist <= DAN_DINH_SUMMIT.radius + 0.35) {
    return DAN_DINH_SUMMIT.y + 0.04;
  }
  return -999;
}

/**
 * Kiểm tra điểm (wx, wz) có nằm trong phạm vi dãy núi hoặc đường mòn Đan Đỉnh Điện không (để tránh mọc cây chắn lối).
 */
export function isInsideDanDinhMountainOrTrail(wx: number, wz: number, padding = 1.4): boolean {
  const trail = sampleDanDinhTrail(wx, wz);
  if (trail.dist < DAN_DINH_TRAIL_HALF_WIDTH + padding) return true;
  if (Math.hypot(wx - DAN_DINH_SUMMIT.x, wz - DAN_DINH_SUMMIT.z) < DAN_DINH_SUMMIT.radius + padding) return true;
  for (let i = 0; i < DAN_DINH_RIDGE_POINTS.length; i++) {
    const p = DAN_DINH_RIDGE_POINTS[i];
    if (Math.hypot(wx - p.x, wz - p.z) < p.radius + padding * 0.5) return true;
  }
  return false;
}
