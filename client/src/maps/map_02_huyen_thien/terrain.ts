import {
  BridgeDef,
  BuildingFootprint,
  IslandDef,
} from '../../world/contracts/MapTypes.js';
import { ITerrainSampler } from '../../world/contracts/TerrainSampler.js';

export const HUYEN_THIEN_ISLANDS: IslandDef[] = [
  {
    id: 'ht_main',
    name: 'Huyền Thiên Đàn',
    desc: 'Bí cảnh thượng cổ trôi nổi giữa Tinh Hà, linh khí đậm đặc gấp bội',
    x: 0,
    z: 0,
    r: 15.5,
    y: 0,
    depth: 18,
    paved: true,
    teleX: 0,
    teleZ: 7,
    seed: 31.4,
    asymX: 1.04,
    asymZ: 1.04,
    rot: 0,
  },
  {
    id: 'ht_north',
    name: 'Tinh Thần Các',
    desc: 'Đài quan sát tinh tú và trận pháp ngộ đạo thượng thừa',
    x: 0,
    z: -62,
    r: 12.5,
    y: 5.5,
    depth: 16,
    paved: true,
    teleX: 0,
    teleZ: -55,
    seed: 42.1,
    asymX: 1.08,
    asymZ: 0.94,
    rot: 0.15,
  },
  {
    id: 'ht_east',
    name: 'U Minh Ngọc Uyên',
    desc: 'Vùng tinh thạch ngọc bích nơi Huyền Thiên Hộ Vệ trấn giữ',
    x: 56,
    z: -12,
    r: 11.5,
    y: 2.2,
    depth: 15,
    paved: false,
    teleX: 50,
    teleZ: -12,
    seed: 55.7,
    asymX: 0.95,
    asymZ: 1.06,
    rot: -0.25,
  },
];

export function getHuyenThienOrganicRadius(isl: IslandDef, angle: number): number {
  const s = isl.seed || 1.0;
  const a = angle - (isl.rot || 0);
  const ex = Math.cos(a) * (isl.asymX || 1.0);
  const ez = Math.sin(a) * (isl.asymZ || 1.0);
  const ellip = 1.0 / Math.hypot(ex, ez);
  const lobe =
    1.0 +
    0.1 * Math.sin(a * 2.0 + s) +
    0.06 * Math.cos(a * 3.0 - s * 1.4) +
    0.03 * Math.sin(a * 5.0 + s * 2.1);
  return isl.r * ellip * lobe;
}

export const HUYEN_THIEN_BRIDGES: BridgeDef[] = [
  {
    x1: 0,
    z1: -14.0,
    y1: 0.35,
    x2: 0,
    z2: -50.5,
    y2: 5.85,
    halfWidth: 2.4,
    archHeight: 1.0,
    isStairs: true,
    hasTorii: false,
  },
  {
    x1: 14.0,
    z1: -2.8,
    y1: 0.35,
    x2: 45.5,
    z2: -9.8,
    y2: 2.55,
    halfWidth: 2.25,
    archHeight: 0.9,
    isStairs: false,
    hasTorii: false,
  },
];

export const HUYEN_THIEN_FOOTPRINTS: BuildingFootprint[] = [
  { x: 0, z: 0, w: 9.0, d: 9.0, label: 'Huyền Thiên Trận Đàn' },
  { x: 0, z: -64, w: 10.0, d: 10.0, label: 'Tinh Thần Cổ Các' },
  { x: 56, z: -12, w: 8.0, d: 8.0, label: 'Ngọc Tinh Trụ' },
];

export class HuyenThienTerrainSampler implements ITerrainSampler {
  public getWalkableHeight(x: number, z: number): number {
    let bestY = -999;

    // Central raised altar platform
    const rCenter = Math.hypot(x, z);
    if (rCenter <= 5.6) {
      bestY = Math.max(bestY, 0.72);
    }

    // Bridges
    for (let i = 0; i < HUYEN_THIEN_BRIDGES.length; i++) {
      const b = HUYEN_THIEN_BRIDGES[i];
      const dx = b.x2 - b.x1;
      const dz = b.z2 - b.z1;
      const lenSq = dx * dx + dz * dz;
      const t = ((x - b.x1) * dx + (z - b.z1) * dz) / lenSq;
      if (t >= -0.1 && t <= 1.1) {
        const tc = Math.max(0, Math.min(1, t));
        const px = b.x1 + dx * tc;
        const pz = b.z1 + dz * tc;
        if (Math.hypot(x - px, z - pz) <= b.halfWidth + 0.9) {
          const baseH = b.y1 + (b.y2 - b.y1) * tc;
          const arch = Math.sin(tc * Math.PI) * b.archHeight;
          bestY = Math.max(bestY, baseH + arch + 0.05);
        }
      }
    }

    // Islands
    for (let i = 0; i < HUYEN_THIEN_ISLANDS.length; i++) {
      const isl = HUYEN_THIEN_ISLANDS[i];
      const dx = x - isl.x;
      const dz = z - isl.z;
      const dist = Math.hypot(dx, dz);
      const maxR = getHuyenThienOrganicRadius(isl, Math.atan2(dz, dx));
      if (dist <= maxR) {
        if (isl.paved) {
          bestY = Math.max(bestY, isl.y + 0.35);
        } else {
          const hill = Math.sin(dx * 0.16) * Math.cos(dz * 0.16) * 0.25;
          bestY = Math.max(bestY, isl.y + 0.35 + hill);
        }
      }
    }

    return bestY;
  }

  public getSmoothCameraHeight(x: number, z: number): number {
    return this.getWalkableHeight(x, z);
  }

  public getZoneName(x: number, z: number): string {
    let closest = HUYEN_THIEN_ISLANDS[0];
    let minD = Infinity;
    for (const isl of HUYEN_THIEN_ISLANDS) {
      const d = Math.hypot(x - isl.x, z - isl.z) - isl.r;
      if (d < minD) {
        minD = d;
        closest = isl;
      }
    }
    return minD < 16 ? closest.name : 'Huyền Thiên Tinh Hải';
  }

  public getZones(): IslandDef[] {
    return HUYEN_THIEN_ISLANDS;
  }

  public getBridges(): BridgeDef[] {
    return HUYEN_THIEN_BRIDGES;
  }

  public getBuildingFootprints(): BuildingFootprint[] {
    return HUYEN_THIEN_FOOTPRINTS;
  }

  public getZoneRadius(zone: IslandDef, angle: number): number {
    return getHuyenThienOrganicRadius(zone, angle);
  }
}
