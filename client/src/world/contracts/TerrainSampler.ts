import { BridgeDef, BuildingFootprint, IslandDef } from './MapTypes.js';

export interface ITerrainSampler {
  getWalkableHeight(x: number, z: number): number;
  getSmoothCameraHeight(x: number, z: number): number;
  getZoneName(x: number, z: number): string;
  getZones(): IslandDef[];
  getBridges(): BridgeDef[];
  getBuildingFootprints(): BuildingFootprint[];
  getZoneRadius?(zone: IslandDef, angle: number): number;
}

const DEFAULT_FALLBACK_SAMPLER: ITerrainSampler = {
  getWalkableHeight: () => -100,
  getSmoothCameraHeight: () => -100,
  getZoneName: () => 'Vô Định Tiên Vực',
  getZones: () => [],
  getBridges: () => [],
  getBuildingFootprints: () => [],
};

/**
 * Global active terrain sampler swapped dynamically by MapManager when switching maps.
 * Decouples entities, physics, and minimap from hardcoded single-map geometry data.
 */
export class TerrainService {
  private static activeSampler: ITerrainSampler = DEFAULT_FALLBACK_SAMPLER;

  public static setSampler(sampler: ITerrainSampler): void {
    this.activeSampler = sampler;
  }

  public static getSampler(): ITerrainSampler {
    return this.activeSampler;
  }

  public static getWalkableSurfaceHeight(x: number, z: number): number {
    return this.activeSampler.getWalkableHeight(x, z);
  }

  public static getSmoothCameraSurfaceHeight(x: number, z: number): number {
    return this.activeSampler.getSmoothCameraHeight(x, z);
  }

  public static getCurrentZoneName(x: number, z: number): string {
    return this.activeSampler.getZoneName(x, z);
  }
}
