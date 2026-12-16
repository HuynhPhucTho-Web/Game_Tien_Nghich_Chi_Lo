import {
  BridgeDef,
  BuildingFootprint,
  IslandDef,
} from '../../world/contracts/MapTypes.js';
import { getIslandOrganicRadius, getIslandSurfaceRelief } from '../../data/archipelagoData.js';
import { ITerrainSampler } from '../../world/contracts/TerrainSampler.js';

export const VUON_DIA_DANG_ISLANDS: IslandDef[] = [
  {
    id: 'eden_main',
    name: 'Vườn Địa Đàng • Cổng Vào',
    desc: 'Khu rừng linh thảo rậm rạp, nơi thử thách tâm tính & cơ duyên Ải 3',
    x: 0,
    z: -12,
    r: 44.0,
    y: 0.0,
    depth: 18,
    paved: false,
    teleX: 0,
    teleZ: 12,
    seed: 14.3,
    asymX: 1.08,
    asymZ: 1.05,
    rot: 0.12,
  },
];

export const VUON_DIA_DANG_BRIDGES: BridgeDef[] = [];

export class VuonDiaDangTerrainSampler implements ITerrainSampler {
  getWalkableHeight(x: number, z: number): number {
    const isl = VUON_DIA_DANG_ISLANDS[0];
    return getIslandSurfaceRelief(isl, x, z);
  }

  getSmoothCameraHeight(x: number, z: number): number {
    const h = this.getWalkableHeight(x, z);
    return h > -50 ? h : 0;
  }

  getZoneName(x: number, z: number): string {
    if (Math.hypot(x + 24, z + 14) < 12) return 'Khu Rừng Tây • Rương Ấn I';
    if (Math.hypot(x - 24, z + 18) < 12) return 'Khu Rừng Đông • Rương Ấn II';
    if (Math.hypot(x, z + 38) < 12) return 'Linh Lâm Bắc • Rương Ấn III';
    return 'Vườn Địa Đàng (Bí Cảnh)';
  }

  getZones(): IslandDef[] {
    return VUON_DIA_DANG_ISLANDS;
  }

  getBridges(): BridgeDef[] {
    return VUON_DIA_DANG_BRIDGES;
  }

  getBuildingFootprints(): BuildingFootprint[] {
    return [
      { x: -24, z: -14, w: 3, d: 3 },
      { x: 24, z: -18, w: 3, d: 3 },
      { x: 0, z: -38, w: 3, d: 3 },
    ];
  }

  getZoneRadius(isl: IslandDef, angle: number): number {
    return getIslandOrganicRadius(isl, angle);
  }
}
