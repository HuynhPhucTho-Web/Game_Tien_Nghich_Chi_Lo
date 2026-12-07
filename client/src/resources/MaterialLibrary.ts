import * as THREE from 'three';
import { ProceduralTextures } from '../gfx/ProceduralTextures.js';
import { AssetTextureLibrary } from '../gfx/AssetTextureLibrary.js';
import { ProceduralTerrainAdapter } from '../gfx/ProceduralTerrainAdapter.js';
import { AssetManager } from './AssetManager.js';
import { ResourceScope } from './ResourceScope.js';

export interface MaterialSlot {
  mat: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export type MaterialPack = Record<string, MaterialSlot>;

/**
 * Builds and caches PBR material sets for world chunks, registering materials in a ResourceScope
 * so map-specific materials can be cleanly disposed on map unload.
 */
export class MaterialLibrary {
  private static createSeawornMaterial(
    color: THREE.Color,
    _aoIntensity: number,
    _normalScale: number,
    textures: {
      diff: THREE.Texture;
    },
    scope: ResourceScope
  ): MaterialSlot {
    const mat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color,
        map: textures.diff,
        roughness: 0.88,
        metalness: 0.08,
      })
    );
    return { mat, receiveShadow: true, castShadow: true };
  }

  public static createXianxiaMaterialPack(
    renderer: THREE.WebGLRenderer,
    lanternMatRef: THREE.MeshStandardMaterial,
    scope: ResourceScope
  ): MaterialPack {
    const roofTextures = ProceduralTextures.createGlazedRoofTextures();
    const woodTextures = ProceduralTextures.createCrimsonWoodAndLatticeTextures();
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy() || 4);

    const seaworn = {
      diff: AssetManager.loadTexture('/textures/stone/seaworn_stone_tiles_diff_1k.jpg', {
        colorSpace: THREE.SRGBColorSpace,
        anisotropy: maxAniso,
        persistent: true,
      }),
    };

    const assets = AssetTextureLibrary.buildTerrainPack();

    lanternMatRef.map = assets.denLong.map;
    lanternMatRef.bumpMap = assets.denLong.bumpMap;
    lanternMatRef.bumpScale = 0.025;
    lanternMatRef.needsUpdate = true;

    const track = <T extends THREE.Material>(mat: T): T => scope.trackMaterial(mat);

    return {
      rock: {
        mat: track(
          ProceduralTerrainAdapter.enhanceLivingTerrainMaterial(
            new THREE.MeshStandardMaterial({
              color: 0xc8ccd4,
              map: assets.daLon.map,
              bumpMap: assets.daLon.bumpMap,
              roughnessMap: assets.daLon.roughnessMap,
              bumpScale: 0.06,
              roughness: 0.92,
              metalness: 0.02,
            }),
            'mountainPeak'
          )
        ),
        receiveShadow: true,
        castShadow: true,
      },
      limestonePeak: {
        mat: track(
          ProceduralTerrainAdapter.enhanceLivingTerrainMaterial(
            new THREE.MeshStandardMaterial({
              color: 0xd0d4dc,
              map: assets.daCo.map,
              bumpMap: assets.daCo.bumpMap,
              bumpScale: 0.055,
              roughness: 0.9,
              metalness: 0.02,
            }),
            'limestonePeak'
          )
        ),
        receiveShadow: true,
        castShadow: true,
      },
      mossVine: {
        mat: track(
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: assets.reuLeo.map,
            bumpMap: assets.reuLeo.bumpMap,
            bumpScale: 0.04,
            roughness: 0.94,
            metalness: 0.01,
          })
        ),
        castShadow: true,
      },
      grass: {
        mat: track(
          new THREE.MeshStandardMaterial({
            color: 0xe6efe2,
            map: assets.coXanh.map,
            bumpMap: assets.coXanh.bumpMap,
            bumpScale: 0.018,
            roughness: 0.94,
            metalness: 0.01,
          })
        ),
        receiveShadow: true,
      },
      stonePave: this.createSeawornMaterial(new THREE.Color(1, 1, 1), 1.0, 1.1, seaworn, scope),
      ancientStoneRoad: this.createSeawornMaterial(new THREE.Color(0.92, 0.93, 0.95), 1.0, 1.1, seaworn, scope),
      ancientBalustrade: this.createSeawornMaterial(new THREE.Color(0.84, 0.86, 0.88), 1.15, 1.0, seaworn, scope),
      stoneStairs: this.createSeawornMaterial(new THREE.Color(0.9, 0.91, 0.93), 1.05, 1.1, seaworn, scope),
      whiteWall: {
        mat: track(
          new THREE.MeshStandardMaterial({
            color: 0xf0ece2,
            map: assets.tuongVoi.map,
            roughness: 0.9,
            metalness: 0.01,
          })
        ),
        castShadow: true,
        receiveShadow: true,
      },
      crimson: {
        mat: track(
          new THREE.MeshStandardMaterial({
            color: 0xf4e8e4,
            map: woodTextures.crimsonMap,
            roughness: 0.68,
            metalness: 0.03,
          })
        ),
        castShadow: true,
        receiveShadow: true,
      },
      darkWood: {
        mat: track(
          new THREE.MeshStandardMaterial({
            color: 0xe6d4be,
            map: assets.goCo.map,
            roughness: 0.72,
            metalness: 0.03,
          })
        ),
        castShadow: true,
        receiveShadow: true,
      },
      latticeWindow: {
        mat: track(
          new THREE.MeshStandardMaterial({
            color: 0xe6d4be,
            map: assets.goCo.map,
            emissive: 0xb46212,
            emissiveMap: woodTextures.latticeMap,
            emissiveIntensity: 0.28,
            roughness: 0.76,
            metalness: 0.02,
          })
        ),
        castShadow: true,
      },
      roofTile: {
        mat: track(
          new THREE.MeshStandardMaterial({
            color: 0xd8e2e2,
            map: roofTextures.map,
            roughness: 0.56,
            metalness: 0.04,
          })
        ),
        castShadow: true,
        receiveShadow: true,
      },
      goldTrim: {
        mat: track(
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: assets.vangCo.map,
            emissive: 0x5c3a0a,
            emissiveIntensity: 0.08,
            roughness: 0.36,
            metalness: 0.84,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        ),
        castShadow: true,
      },
      bronze: {
        mat: track(
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: assets.dongCo.map,
            roughness: 0.44,
            metalness: 0.78,
          })
        ),
        castShadow: true,
      },
      lantern: {
        mat: lanternMatRef,
      },
      jadeGlow: {
        mat: track(
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: assets.ngocBich.map,
            emissive: 0x0d5c38,
            emissiveIntensity: 0.72,
            roughness: 0.24,
            metalness: 0.04,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        ),
      },
    };
  }
}
