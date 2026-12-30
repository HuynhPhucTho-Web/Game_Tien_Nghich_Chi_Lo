import * as THREE from 'three';
import {
  IMapDefinition,
  MapBuildContext,
  MapBuildResult,
  MapChunk,
  PortalDef,
} from '../../world/contracts/MapTypes.js';
import { HAN_BANG_COC_ISLANDS, HanBangCocTerrainSampler } from './terrain.js';

const terrainSampler = new HanBangCocTerrainSampler();

export const MAP_04_PORTALS: PortalDef[] = [
  {
    id: 'portal_back_from_ice',
    name: 'Truyền Tống Trận • Trở Về Thiên Hà Tông',
    subtitle: 'Quay lại Quảng Trường Tụ Linh (Map Chính)',
    x: 0,
    y: 0.35,
    z: 18.0,
    radius: 3.0,
    targetMapId: 'map_01_thien_ha',
    targetSpawnId: 'from_han_bang_coc',
    colorHex: 0x38bdf8,
    triggerMode: 'interact',
  },
];

export const Map04HanBangCoc: IMapDefinition = {
  id: 'map_04_han_bang_coc',
  name: 'Hàn Băng Cốc',
  subtitle: 'Băng Tuyết Mật Địa • Săn Băng Thú & Băng Tâm Liên',
  defaultSpawnId: 'arrival_south',
  spawns: {
    arrival_south: { id: 'arrival_south', x: 0, y: 0.35, z: 12.5, yaw: Math.PI },
  },
  portals: MAP_04_PORTALS,
  goldenArrays: [{ x: 0, y: 0.36, z: 12.5, radius: 3.4 }],
  teaSeats: [],
  // 5 quái vật chiến đấu tại Hàn Băng Cốc (4 Băng Hồ + 1 Băng Giáp Khôi Lỗi)
  monsters: [
    { id: 'ice_fox_1', name: 'Băng Nguyên Yêu Hồ', x: -15.5, y: terrainSampler.getWalkableHeight(-15.5, -8.5), z: -8.5, hp: 540, maxHp: 540, modelType: 'nine_tailed_fox' },
    { id: 'ice_fox_2', name: 'Tuyết Ảnh Linh Hồ', x: 15.5, y: terrainSampler.getWalkableHeight(15.5, -10.0), z: -10.0, hp: 540, maxHp: 540, modelType: 'nine_tailed_fox' },
    { id: 'ice_fox_3', name: 'Hàn Sương Cửu Vĩ', x: -17.5, y: terrainSampler.getWalkableHeight(-17.5, -20.5), z: -20.5, hp: 620, maxHp: 620, modelType: 'nine_tailed_fox' },
    { id: 'ice_fox_4', name: 'Bạch Băng Tiên Hồ', x: 17.5, y: terrainSampler.getWalkableHeight(17.5, -20.5), z: -20.5, hp: 620, maxHp: 620, modelType: 'nine_tailed_fox' },
    { id: 'ice_golem_boss', name: 'Hàn Băng Khôi Lỗi Vương', x: 0.0, y: terrainSampler.getWalkableHeight(0.0, -29.0), z: -29.0, hp: 920, maxHp: 920, modelType: 'frost_colossus' },
  ],
  chests: [
    { id: 'ice_chest_1', x: -18.5, y: terrainSampler.getWalkableHeight(-18.5, -18.0), z: -18.0, rotY: 0.5, openedUntil: 0 },
    { id: 'ice_chest_2', x: 18.5, y: terrainSampler.getWalkableHeight(18.5, -18.0), z: -18.0, rotY: -0.4, openedUntil: 0 },
  ],
  npcs: [],
  environment: {
    fogColor: 0xcbe6f5,
    fogNear: 12,
    fogFar: 46,
    cloudOpacity: 0.45,
    hasCloudSea: true,
  },
  terrainSampler,
  async build(ctx: MapBuildContext): Promise<MapBuildResult> {
    const isl = HAN_BANG_COC_ISLANDS[0];
    const rootGroup = new THREE.Group();
    rootGroup.name = 'han_bang_coc_main_chunk';

    // Mặt đất tuyết phủ trắng xanh (nhẹ cho mức đồ họa low)
    const groundGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(isl.r, isl.r * 0.72, 12, 32));
    const groundMat = ctx.scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xe6f4fb,
        roughness: 0.85,
        metalness: 0.06,
      })
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(isl.x, isl.y - 6.0, isl.z);
    ground.receiveShadow = true;
    ground.userData.isWalkableGround = true;
    rootGroup.add(ground);

    // Hồ băng phản quang ở trung tâm thung lũng
    const lakeGeo = ctx.scope.trackGeometry(new THREE.CircleGeometry(10.5, 28));
    lakeGeo.rotateX(-Math.PI / 2);
    const lakeMat = ctx.scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.25,
        roughness: 0.18,
        metalness: 0.35,
      })
    );
    const lake = new THREE.Mesh(lakeGeo, lakeMat);
    lake.position.set(0, 0.06, -12);
    rootGroup.add(lake);

    // Các cụm tinh thể băng xanh xung quanh bản đồ
    const crystalGeo = ctx.scope.trackGeometry(new THREE.ConeGeometry(1.1, 4.8, 6));
    const crystalMat = ctx.scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.32,
        roughness: 0.22,
        metalness: 0.25,
        transparent: true,
        opacity: 0.88,
      })
    );
    const crystalPositions: Array<[number, number, number, number]> = [
      [-26, -6, 1.3, 0.2],
      [26, -8, 1.2, -0.3],
      [-24, -26, 1.5, 0.4],
      [24, -26, 1.4, -0.25],
      [-10, -34, 1.6, 0.15],
      [10, -34, 1.5, -0.2],
      [-12, 8, 1.0, 0.1],
      [12, 8, 1.1, -0.15],
    ];
    for (const [cx, cz, sc, rz] of crystalPositions) {
      const cy = Math.max(0, terrainSampler.getWalkableHeight(cx, cz));
      const cMesh = new THREE.Mesh(crystalGeo, crystalMat);
      cMesh.position.set(cx, cy + 2.0 * sc, cz);
      cMesh.scale.set(sc, sc * 1.15, sc);
      cMesh.rotation.z = rz;
      rootGroup.add(cMesh);
    }

    // Tuyết rơi nhẹ (Points siêu nhẹ cho Web & Mobile)
    const snowCount = 220;
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3 + 0] = (Math.random() - 0.5) * 68;
      snowPos[i * 3 + 1] = Math.random() * 22 + 1;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 68 - 10;
    }
    const snowGeo = ctx.scope.trackGeometry(new THREE.BufferGeometry());
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowMat = ctx.scope.trackMaterial(
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.24,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    ctx.scene.add(snowPoints);
    ctx.scope.trackObject(snowPoints, true);

    ctx.scene.add(rootGroup);
    ctx.scope.trackObject(rootGroup, true);

    const chunk: MapChunk = {
      id: 'han_bang_coc_main',
      name: 'Hàn Băng Cốc',
      center: new THREE.Vector3(isl.x, isl.y, isl.z),
      radius: isl.r + 8,
      group: rootGroup,
      colliders: [ground],
    };

    return {
      chunks: [chunk],
      colliders: [ground],
      rotatingObjects: [],
      updaters: [
        (dt) => {
          const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < snowCount; i++) {
            arr[i * 3 + 1] -= 2.2 * dt;
            if (arr[i * 3 + 1] < 0.2) {
              arr[i * 3 + 1] = 22.0;
            }
          }
          posAttr.needsUpdate = true;
        },
      ],
    };
  },
};
