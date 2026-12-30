import {
  BridgeDef,
  BuildingFootprint,
  IslandDef,
} from '../../world/contracts/MapTypes.js';
import { getIslandOrganicRadius, getIslandSurfaceRelief } from '../../data/archipelagoData.js';
import { ITerrainSampler } from '../../world/contracts/TerrainSampler.js';

export const HUYET_MA_SON_ISLANDS: IslandDef[] = [
  {
    id: 'blood_mountain_main',
    name: 'Huyết Ma Sơn',
    desc: 'Núi lửa hắc thạch đầy ma khí, hang ổ Huyết Ma Khôi Lỗi Vương',
    x: 0,
    z: -10,
    r: 42.0,
    y: 0.0,
    depth: 18,
    paved: false,
    teleX: 0,
    teleZ: 16,
    seed: 31.4,
    asymX: 1.07,
    asymZ: 1.03,
    rot: 0.14,
  },
];

export const HUYET_MA_SON_BRIDGES: BridgeDef[] = [];

export class HuyetMaSonTerrainSampler implements ITerrainSampler {
  getWalkableHeight(x: number, z: number): number {
    const isl = HUYET_MA_SON_ISLANDS[0];
    return getIslandSurfaceRelief(isl, x, z);
  }

  getSmoothCameraHeight(x: number, z: number): number {
    const h = this.getWalkableHeight(x, z);
    return h > -50 ? h : 0;
  }

  getZoneName(x: number, z: number): string {
    if (Math.hypot(x, z + 30) < 12) return 'Đỉnh Huyết Ma • Hang Boss';
    if (Math.hypot(x + 16, z + 14) < 12) return 'Khe Dung Nham Tây';
    if (Math.hypot(x - 16, z + 14) < 12) return 'Vách Đá Đỏ Đông';
    return 'Huyết Ma Sơn (Bí Cảnh)';
  }

  getZones(): IslandDef[] {
    return HUYET_MA_SON_ISLANDS;
  }

  getBridges(): BridgeDef[] {
    return HUYET_MA_SON_BRIDGES;
  }

  getBuildingFootprints(): BuildingFootprint[] {
    return [{ x: 0, z: -12, w: 4, d: 4 }];
  }

  getZoneRadius(isl: IslandDef, angle: number): number {
    return getIslandOrganicRadius(isl, angle);
  }
}
