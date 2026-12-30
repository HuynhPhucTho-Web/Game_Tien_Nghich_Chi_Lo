import { IMapDefinition } from '../world/contracts/MapTypes.js';
import { Map01ThienHa } from './map_01_thien_ha/index.js';
import { Map02HuyenThien } from './map_02_huyen_thien/index.js';
import { Map03VuonDiaDang } from './map_03_vuon_dia_dang/index.js';
import { Map04HanBangCoc } from './map_04_han_bang_coc/index.js';
import { Map05HuyetMaSon } from './map_05_huyet_ma_son/index.js';

export const DEFAULT_MAP_ID = 'map_01_thien_ha';

/**
 * Central registry of all available maps. Adding a new map only requires
 * creating its folder under maps/ and registering it here.
 */
export class MapRegistry {
  private static maps = new Map<string, IMapDefinition>([
    [Map01ThienHa.id, Map01ThienHa],
    [Map02HuyenThien.id, Map02HuyenThien],
    [Map03VuonDiaDang.id, Map03VuonDiaDang],
    [Map04HanBangCoc.id, Map04HanBangCoc],
    [Map05HuyetMaSon.id, Map05HuyetMaSon],
  ]);

  public static register(mapDef: IMapDefinition): void {
    this.maps.set(mapDef.id, mapDef);
  }

  public static get(mapId: string): IMapDefinition | undefined {
    return this.maps.get(mapId);
  }

  public static getOrDefault(mapId?: string): IMapDefinition {
    if (mapId && this.maps.has(mapId)) {
      return this.maps.get(mapId)!;
    }
    return this.maps.get(DEFAULT_MAP_ID)!;
  }

  public static listAll(): IMapDefinition[] {
    return Array.from(this.maps.values());
  }
}
