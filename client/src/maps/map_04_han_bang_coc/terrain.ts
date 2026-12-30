import {
  BridgeDef,
  BuildingFootprint,
  IslandDef,
} from '../../world/contracts/MapTypes.js';
import { getIslandOrganicRadius, getIslandSurfaceRelief } from '../../data/archipelagoData.js';
import { ITerrainSampler } from '../../world/contracts/TerrainSampler.js';

export const HAN_BANG_COC_ISLANDS: IslandDef[] = [
  {
    id: 'ice_valley_main',
    name: 'Hàn Băng Cốc',
    desc: 'Thung lũng băng tuyết vạn năm, nơi cư trú của Băng Hồ & Băng Giáp Khôi Lỗi',
    x: 0,
    z: -10,
    r: 40.0,
    y: 0.0,
    depth: 18,
    paved: false,
    teleX: 0,
    teleZ: 16,
    seed: 21.7,
    asymX: 1.06,
    asymZ: 1.04,
    rot: -0.08,
  },
];

export const HAN_BANG_COC_BRIDGES: BridgeDef[] = [];

export class HanBangCocTerrainSampler implements ITerrainSampler {
  getWalkableHeight(x: number, z: number): number {
    const isl = HAN_BANG_COC_ISLANDS[0];
    return getIslandSurfaceRelief(isl, x, z);
  }

  getSmoothCameraHeight(x: number, z: number): number {
    const h = this.getWalkableHeight(x, z);
    return h > -50 ? h : 0;
  }

  getZoneName(x: number, z: number): string {
    if (Math.hypot(x + 18, z + 18) < 12) return 'Hồ Băng Tây • Tinh Thể I';
    if (Math.hypot(x - 18, z + 18) < 12) return 'Sườn Tuyết Đông • Tinh Thể II';
    if (Math.hypot(x, z + 32) < 12) return 'Đỉnh Hàn Băng • Hang Yêu Hồ';
    return 'Hàn Băng Cốc (Bí Cảnh)';
  }

  getZones(): IslandDef[] {
    return HAN_BANG_COC_ISLANDS;
  }

  getBridges(): BridgeDef[] {
    return HAN_BANG_COC_BRIDGES;
  }

  getBuildingFootprints(): BuildingFootprint[] {
    return [
      { x: -18, z: -18, w: 3, d: 3 },
      { x: 18, z: -18, w: 3, d: 3 },
    ];
  }

  getZoneRadius(isl: IslandDef, angle: number): number {
    return getIslandOrganicRadius(isl, angle);
  }
}
