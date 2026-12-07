import {
  BRIDGES,
  ISLANDS,
  getCurrentZoneName,
  getIslandOrganicRadius,
  getSmoothCameraSurfaceHeight,
  getWalkableSurfaceHeight,
} from '../../data/archipelagoData.js';
import { ArchitectureBuilder } from '../../gfx/ArchitectureBuilder.js';
import { BridgeDef, BuildingFootprint, IslandDef } from '../../world/contracts/MapTypes.js';
import { ITerrainSampler } from '../../world/contracts/TerrainSampler.js';

/**
 * Terrain sampler for Map 01 (Thiên Hà Tiên Cảnh), adapting archipelagoData geometry
 * into the map-agnostic ITerrainSampler interface.
 */
export class ThienHaTerrainSampler implements ITerrainSampler {
  public getWalkableHeight(x: number, z: number): number {
    return getWalkableSurfaceHeight(x, z);
  }

  public getSmoothCameraHeight(x: number, z: number): number {
    return getSmoothCameraSurfaceHeight(x, z);
  }

  public getZoneName(x: number, z: number): string {
    return getCurrentZoneName(x, z);
  }

  public getZones(): IslandDef[] {
    return ISLANDS;
  }

  public getBridges(): BridgeDef[] {
    return BRIDGES;
  }

  public getBuildingFootprints(): BuildingFootprint[] {
    return ArchitectureBuilder.buildingFootprints;
  }

  public getZoneRadius(zone: IslandDef, angle: number): number {
    return getIslandOrganicRadius(zone, angle);
  }
}
