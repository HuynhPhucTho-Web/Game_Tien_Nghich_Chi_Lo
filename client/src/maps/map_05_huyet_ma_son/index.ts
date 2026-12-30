import * as THREE from 'three';
import {
  IMapDefinition,
  MapBuildContext,
  MapBuildResult,
  MapChunk,
  PortalDef,
} from '../../world/contracts/MapTypes.js';
import { HUYET_MA_SON_ISLANDS, HuyetMaSonTerrainSampler } from './terrain.js';

const terrainSampler = new HuyetMaSonTerrainSampler();

export const MAP_05_PORTALS: PortalDef[] = [
  {
    id: 'portal_back_from_blood',
    name: 'Truyền Tống Trận • Trở Về Thiên Hà Tông',
    subtitle: 'Quay lại Trích Tinh Đài (Map Chính)',
    x: 0,
    y: 0.35,
    z: 18.0,
    radius: 3.0,
    targetMapId: 'map_01_thien_ha',
    targetSpawnId: 'from_huyen_thien',
    colorHex: 0xfb7185,
    triggerMode: 'interact',
  },
];

export const Map05HuyetMaSon: IMapDefinition = {
  id: 'map_05_huyet_ma_son',
  name: 'Huyết Ma Sơn',
  subtitle: 'Ma Vực Dung Nham • Săn Ma Thú & Huyết Ma Vương',
  defaultSpawnId: 'arrival_south',
  spawns: {
    arrival_south: { id: 'arrival_south', x: 0, y: 0.35, z: 12.5, yaw: Math.PI },
  },
  portals: MAP_05_PORTALS,
  goldenArrays: [{ x: 0, y: 0.36, z: 12.5, radius: 3.4 }],
  teaSeats: [],
  // 5 quái vật chiến đấu tại Huyết Ma Sơn (3 Xích Huyết Hồ + 1 Khôi Lỗi + 1 Boss Vương)
  monsters: [
    { id: 'blood_fox_1', name: 'Xích Huyết Yêu Hồ', x: -16.0, y: terrainSampler.getWalkableHeight(-16.0, -8.0), z: -8.0, hp: 640, maxHp: 640, modelType: 'nine_tailed_fox' },
    { id: 'blood_fox_2', name: 'Hỏa Ma Cửu Vĩ', x: 16.0, y: terrainSampler.getWalkableHeight(16.0, -10.0), z: -10.0, hp: 640, maxHp: 640, modelType: 'nine_tailed_fox' },
    { id: 'blood_fox_3', name: 'Liệt Diễm Linh Hồ', x: -15.5, y: terrainSampler.getWalkableHeight(-15.5, -22.0), z: -22.0, hp: 700, maxHp: 700, modelType: 'nine_tailed_fox' },
    { id: 'blood_golem_1', name: 'Hắc Thiết Ma Khôi', x: 15.5, y: terrainSampler.getWalkableHeight(15.5, -22.0), z: -22.0, hp: 780, maxHp: 780, modelType: 'golem' },
    { id: 'blood_golem_boss', name: 'Huyết Ma Khôi Lỗi Vương', x: 0.0, y: terrainSampler.getWalkableHeight(0.0, -30.0), z: -30.0, hp: 1250, maxHp: 1250, modelType: 'blood_demon' },
  ],
  chests: [
    { id: 'blood_chest_1', x: 0.0, y: terrainSampler.getWalkableHeight(0.0, -36.0), z: -36.0, rotY: 0, openedUntil: 0 },
  ],
  npcs: [],
  environment: {
    fogColor: 0x3b1d2a,
    fogNear: 12,
    fogFar: 46,
    cloudOpacity: 0.35,
    hasCloudSea: true,
  },
  terrainSampler,
  async build(ctx: MapBuildContext): Promise<MapBuildResult> {
    const isl = HUYET_MA_SON_ISLANDS[0];
    const rootGroup = new THREE.Group();
    rootGroup.name = 'huyet_ma_son_main_chunk';

    // Nền đá núi lửa đen đỏ (nhẹ cho mức low)
    const groundGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(isl.r, isl.r * 0.72, 12, 32));
    const groundMat = ctx.scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x2d1c22,
        roughness: 0.92,
        metalness: 0.08,
      })
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(isl.x, isl.y - 6.0, isl.z);
    ground.receiveShadow = true;
    ground.userData.isWalkableGround = true;
    rootGroup.add(ground);

    // Hồ dung nham phát sáng ở trung tâm
    const lavaGeo = ctx.scope.trackGeometry(new THREE.CircleGeometry(8.5, 24));
    lavaGeo.rotateX(-Math.PI / 2);
    const lavaMat = ctx.scope.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.85,
      })
    );
    const lava = new THREE.Mesh(lavaGeo, lavaMat);
    lava.position.set(0, 0.07, -12);
    rootGroup.add(lava);

    // Vòng đá núi lửa đỏ rực
    const spikeGeo = ctx.scope.trackGeometry(new THREE.ConeGeometry(1.3, 5.4, 5));
    const spikeMat = ctx.scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x1f1418,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.25,
        roughness: 0.85,
        metalness: 0.12,
      })
    );
    const spikeSpots: Array<[number, number, number, number]> = [
      [-26, -5, 1.35, 0.25],
      [26, -6, 1.25, -0.25],
      [-25, -26, 1.6, 0.35],
      [25, -26, 1.5, -0.3],
      [-11, -35, 1.7, 0.15],
      [11, -35, 1.65, -0.2],
      [-13, 8, 1.1, 0.15],
      [13, 8, 1.15, -0.1],
    ];
    for (const [sx, sz, sc, rz] of spikeSpots) {
      const sy = Math.max(0, terrainSampler.getWalkableHeight(sx, sz));
      const mesh = new THREE.Mesh(spikeGeo, spikeMat);
      mesh.position.set(sx, sy + 2.2 * sc, sz);
      mesh.scale.set(sc, sc * 1.15, sc);
      mesh.rotation.z = rz;
      rootGroup.add(mesh);
    }

    // Tro tàn đỏ bay lên nhẹ
    const emberCount = 180;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3 + 0] = (Math.random() - 0.5) * 64;
      emberPos[i * 3 + 1] = Math.random() * 18 + 0.5;
      emberPos[i * 3 + 2] = (Math.random() - 0.5) * 64 - 10;
    }
    const emberGeo = ctx.scope.trackGeometry(new THREE.BufferGeometry());
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = ctx.scope.trackMaterial(
      new THREE.PointsMaterial({
        color: 0xfb923c,
        size: 0.24,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      })
    );
    const embers = new THREE.Points(emberGeo, emberMat);
    ctx.scene.add(embers);
    ctx.scope.trackObject(embers, true);

    ctx.scene.add(rootGroup);
    ctx.scope.trackObject(rootGroup, true);

    const chunk: MapChunk = {
      id: 'huyet_ma_son_main',
      name: 'Huyết Ma Sơn',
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
        (dt, elapsed) => {
          lavaMat.opacity = 0.72 + Math.sin(elapsed * 2.2) * 0.14;
          const posAttr = emberGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < emberCount; i++) {
            arr[i * 3 + 1] += 1.6 * dt;
            if (arr[i * 3 + 1] > 18.5) arr[i * 3 + 1] = 0.5;
          }
          posAttr.needsUpdate = true;
        },
      ],
    };
  },
};
