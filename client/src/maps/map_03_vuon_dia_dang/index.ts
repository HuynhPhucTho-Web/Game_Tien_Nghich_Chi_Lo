import * as THREE from 'three';
import { StaticGeometryBatcher } from '../../gfx/ArchitectureBuilder.js';
import { Environment } from '../../gfx/Environment.js';
import { IslandBuilder } from '../../gfx/IslandBuilder.js';
import { createTree } from '../../gfx/NatureBuilder.js';
import { Grass } from '../../gfx/stylized-grass/index.js';
import { ProceduralTextures } from '../../gfx/ProceduralTextures.js';
import { StoneLanternPlacement, StoneLanternSystem } from '../../world/buildings/StoneLanternBuilder.js';
import { FrameBudgetSlicer } from '../../utils/asyncYield.js';
import {
  IMapDefinition,
  MapBuildContext,
  MapBuildResult,
  MapChunk,
  PortalDef,
} from '../../world/contracts/MapTypes.js';
import { InstancedBatcher, InstanceTransform } from '../../world/spatial/InstancedBatcher.js';
import {
  VUON_DIA_DANG_ISLANDS,
  VuonDiaDangTerrainSampler,
} from './terrain.js';

function distToSegment2D(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - x1, pz - z1);
  const t = THREE.MathUtils.clamp(((px - x1) * vx + (pz - z1) * vz) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * vx), pz - (z1 + t * vz));
}

function getEdenPathDist(x: number, z: number): number {
  // Winding footpaths from arrival/portal -> central fork -> 3 chest clearings
  const dMain = distToSegment2D(x, z, 0, 18, 0, -2);
  const dWest1 = distToSegment2D(x, z, 0, -2, -13, -9);
  const dWest2 = distToSegment2D(x, z, -13, -9, -24, -14);
  const dEast1 = distToSegment2D(x, z, 0, -2, 13, -11);
  const dEast2 = distToSegment2D(x, z, 13, -11, 24, -18);
  const dNorth1 = distToSegment2D(x, z, 0, -2, -2, -20);
  const dNorth2 = distToSegment2D(x, z, -2, -20, 0, -38);
  return Math.min(dMain, dWest1, dWest2, dEast1, dEast2, dNorth1, dNorth2);
}

function isInsideEdenClearingOrPath(x: number, z: number): number {
  const pathDist = getEdenPathDist(x, z);
  const pathWobble = Math.sin(x * 0.35 + z * 0.25) * 0.45;
  if (pathDist < 2.25 + pathWobble) return 0;

  // Keep spawn/portal & 3 chest clearings navigable
  if (Math.hypot(x, z - 15.5) < 4.5) return 0;
  if (Math.hypot(x + 24, z + 14) < 3.4) return 0;
  if (Math.hypot(x - 24, z + 18) < 3.4) return 0;
  if (Math.hypot(x, z + 38) < 3.4) return 0;
  return 1;
}

function sampleEdenCarpetCoverage(x: number, z: number): number {
  if (isInsideEdenClearingOrPath(x, z) === 0) return 0;
  // Organic random patchy field (leaves natural bare soil gaps, not 100% covered)
  const n1 = Math.sin(x * 0.16 + 0.7) * Math.cos(z * 0.16 - 0.4);
  const n2 = Math.sin((x + z) * 0.29) * 0.5 + Math.cos((x - z) * 0.23) * 0.5;
  const patch = n1 * 0.65 + n2 * 0.35;
  if (patch < -0.18) return 0;
  return THREE.MathUtils.smoothstep(patch, -0.18, 0.35);
}

function sampleEdenTallTuftCoverage(x: number, z: number): number {
  if (isInsideEdenClearingOrPath(x, z) === 0) return 0;
  // Tight, high-contrast clumps replacing the old round green sphere bushes
  const c1 = Math.sin(x * 0.52 + 1.3) * Math.cos(z * 0.52 + 0.8);
  const c2 = Math.sin(x * 0.91 - z * 0.73) * 0.5 + 0.5;
  const clump = c1 * 0.75 + c2 * 0.25;
  return clump > 0.48 ? THREE.MathUtils.smoothstep(clump, 0.48, 0.72) : 0;
}

const terrainSampler = new VuonDiaDangTerrainSampler();

export const MAP_03_PORTALS: PortalDef[] = [
  {
    id: 'portal_back_from_eden',
    name: 'Truyền Tống Trận • Trở Về Thiên Hà Tông',
    subtitle: 'Quay lại Đảo Cổng Vườn Địa Đàng (Map Chính)',
    x: 0,
    y: 0.35,
    z: 18.0,
    radius: 2.8,
    targetMapId: 'map_01_thien_ha',
    targetSpawnId: 'from_vuon_dia_dang',
    colorHex: 0x34d399,
    triggerMode: 'interact',
  },
];

export const Map03VuonDiaDang: IMapDefinition = {
  id: 'map_03_vuon_dia_dang',
  name: 'Vườn Địa Đàng',
  subtitle: 'Linh Lâm Mật Địa • Khảo Nghiệm Ải 3',
  defaultSpawnId: 'arrival_south',
  spawns: {
    arrival_south: { id: 'arrival_south', x: 0, y: 0.35, z: 13.0, yaw: Math.PI },
  },
  portals: MAP_03_PORTALS,
  goldenArrays: [
    { x: 0, y: 0.36, z: 13.0, radius: 3.6 },
  ],
  teaSeats: [],
  // 6 Cửu Vĩ Hồ canh giữ 3 rương tín vật khảo nghiệm trong Vườn Địa Đàng
  monsters: [
    { id: 'eden_beast_1a', name: 'Cửu Vĩ Linh Hồ', x: -21.0, y: terrainSampler.getWalkableHeight(-21.0, -12.5), z: -12.5, hp: 520, maxHp: 520, modelType: 'nine_tailed_fox' },
    { id: 'eden_beast_1b', name: 'Băng Vĩ Yêu Hồ', x: -26.5, y: terrainSampler.getWalkableHeight(-26.5, -16.0), z: -16.0, hp: 520, maxHp: 520, modelType: 'nine_tailed_fox' },
    { id: 'eden_beast_2a', name: 'Huyền Băng Cửu Vĩ', x: 21.0, y: terrainSampler.getWalkableHeight(21.0, -16.5), z: -16.5, hp: 560, maxHp: 560, modelType: 'nine_tailed_fox' },
    { id: 'eden_beast_2b', name: 'Tuyết Vĩ Tiên Hồ', x: 26.5, y: terrainSampler.getWalkableHeight(26.5, -20.0), z: -20.0, hp: 560, maxHp: 560, modelType: 'nine_tailed_fox' },
    { id: 'eden_beast_3a', name: 'Thiên Hồ Thủ Hộ', x: -3.5, y: terrainSampler.getWalkableHeight(-3.5, -35.5), z: -35.5, hp: 620, maxHp: 620, modelType: 'nine_tailed_fox' },
    { id: 'eden_beast_3b', name: 'Cửu Vĩ Ma Hồ', x: 3.5, y: terrainSampler.getWalkableHeight(3.5, -36.0), z: -36.0, hp: 650, maxHp: 650, modelType: 'nine_tailed_fox' },
  ],
  // 3 Rương tín vật khảo nghiệm Ải 3
  chests: [
    { id: 'eden_trial_chest_1', x: -24.0, y: terrainSampler.getWalkableHeight(-24.0, -14.0), z: -14.0, rotY: 0.4, openedUntil: 0 },
    { id: 'eden_trial_chest_2', x: 24.0, y: terrainSampler.getWalkableHeight(24.0, -18.0), z: -18.0, rotY: -0.5, openedUntil: 0 },
    { id: 'eden_trial_chest_3', x: 0.0, y: terrainSampler.getWalkableHeight(0.0, -38.0), z: -38.0, rotY: Math.PI, openedUntil: 0 },
  ],
  npcs: [],
  environment: {
    fogColor: 0x1c3d36,
    fogNear: 9,
    fogFar: 38,
    cloudOpacity: 0.48,
    hasCloudSea: true,
  },
  terrainSampler,

  async build(
    ctx: MapBuildContext,
    onProgress?: (percent: number, msg: string) => void
  ): Promise<MapBuildResult> {
    const slicer = new FrameBudgetSlicer(10);
    slicer.reset();

    const chunks: MapChunk[] = [];
    const isl = VUON_DIA_DANG_ISLANDS[0];

    onProgress?.(35, 'Đang kiến tạo Vườn Địa Đàng & Rừng Cổ Thụ...');

    const grp = new THREE.Group();
    grp.name = 'chunk_eden_main';
    ctx.scene.add(grp);

    const batcher = new StaticGeometryBatcher();
    const { rockGeo, topGeo } = IslandBuilder.createOrganicFloatingIslandGeometries(isl);
    const idMat = new THREE.Matrix4().makeTranslation(isl.x, isl.y, isl.z);
    batcher.add(rockGeo, 'limestonePeak', idMat, 1.4);
    batcher.add(topGeo, 'grass', idMat, 1.0);

    // Giữ lại bản sao lưới mặt trên để rải thảm cỏ Stylized Grass & hoa dại
    const grassSampleGeo = ctx.scope.trackGeometry(topGeo.clone());
    grassSampleGeo.translate(isl.x, isl.y, isl.z);
    const grassSampleMesh = new THREE.Mesh(grassSampleGeo);
    grassSampleMesh.visible = false;
    grassSampleMesh.updateMatrixWorld(true);

    rockGeo.dispose();
    topGeo.dispose();
    batcher.buildIntoScene(grp, ctx.materials);
    ctx.scope.trackObject(grp, true);

    const edenGrass = new Grass({
      surface: grassSampleMesh,
      renderExternalSurface: false,
      coverage: {
        sample: (pt) => sampleEdenCarpetCoverage(pt.position.x, pt.position.z),
        threshold: 0.15,
      },
      grass: {
        density: 7.2,
        maxDistance: 54,
        blade: {
          minWidth: 0.045,
          maxWidth: 0.095,
          minHeight: 0.28,
          maxHeight: 0.62,
          segments: 2,
          lean: 0.09,
        },
        colors: {
          bottom: '#244a1c',
          top: '#68a63c',
          backlight: '#b6e65c',
          ground: '#2f5922',
        },
      },
      wildflowers: {
        enabled: true,
        density: 0.14,
        maxCount: 240,
      },
    });
    edenGrass.syncDirectionalLight(ctx.sunLight);
    ctx.scene.add(edenGrass);
    ctx.scope.trackObject(edenGrass, true);
    ctx.scope.addDisposer(() => edenGrass.dispose());

    // Tall clustered stylized grass tufts replacing the low-poly round green bushes
    const edenTallTufts = new Grass({
      surface: grassSampleMesh,
      renderExternalSurface: false,
      coverage: {
        sample: (pt) => sampleEdenTallTuftCoverage(pt.position.x, pt.position.z),
        threshold: 0.2,
      },
      grass: {
        density: 11.5,
        seed: 9127,
        maxDistance: 52,
        blade: {
          minWidth: 0.06,
          maxWidth: 0.125,
          minHeight: 0.78,
          maxHeight: 1.42,
          segments: 3,
          lean: 0.14,
        },
        colors: {
          bottom: '#1d4017',
          top: '#5ea134',
          backlight: '#b2e856',
          ground: '#2a521f',
        },
      },
      wildflowers: {
        enabled: false,
      },
    });
    edenTallTufts.syncDirectionalLight(ctx.sunLight);
    ctx.scene.add(edenTallTufts);
    ctx.scope.trackObject(edenTallTufts, true);
    ctx.scope.addDisposer(() => edenTallTufts.dispose());

    chunks.push({
      id: isl.id,
      name: isl.name,
      center: new THREE.Vector3(isl.x, isl.y, isl.z),
      radius: isl.r + 12,
      group: grp,
    });

    await slicer.yieldIfNeeded();
    onProgress?.(60, 'Đang gieo trồng rừng cây rậm rạp Vườn Địa Đàng...');

    // Dense forest trees throughout the Eden Garden (keeping spawn & chest clearings navigable)
    const treesGroup = new THREE.Group();
    treesGroup.name = 'eden_dense_forest';
    const treeSpots: Array<{ x: number; z: number; scale: number; isPeach?: boolean }> = [
      { x: -10, z: 12, scale: 1.05 },
      { x: 10, z: 12, scale: 1.0 },
      { x: -14, z: 2, scale: 1.15, isPeach: true },
      { x: 14, z: 2, scale: 1.12 },
      { x: -6, z: -6, scale: 0.95 },
      { x: 6, z: -8, scale: 1.05, isPeach: true },
      { x: -18, z: -4, scale: 1.2 },
      { x: 18, z: -5, scale: 1.18 },
      { x: -32, z: -8, scale: 1.25 },
      { x: -34, z: -20, scale: 1.15, isPeach: true },
      { x: -16, z: -24, scale: 1.1 },
      { x: -28, z: -26, scale: 1.22 },
      { x: 32, z: -10, scale: 1.22 },
      { x: 34, z: -22, scale: 1.15, isPeach: true },
      { x: 16, z: -26, scale: 1.08 },
      { x: 28, z: -30, scale: 1.2 },
      { x: -10, z: -20, scale: 1.12 },
      { x: 10, z: -22, scale: 1.1 },
      { x: -14, z: -36, scale: 1.2, isPeach: true },
      { x: 14, z: -36, scale: 1.18 },
      { x: -8, z: -46, scale: 1.25 },
      { x: 8, z: -46, scale: 1.22, isPeach: true },
      { x: -24, z: 6, scale: 1.1 },
      { x: 24, z: 5, scale: 1.12 },
      { x: 0, z: -20, scale: 1.05 },
      { x: -4, z: -28, scale: 0.98 },
    ];

    const treeColliders: THREE.Object3D[] = [];
    for (let i = 0; i < treeSpots.length; i++) {
      const sp = treeSpots[i];
      const gy = terrainSampler.getWalkableHeight(sp.x, sp.z);
      if (gy < -50) continue;
      const tree = createTree({
        seed: 5500 + i * 97,
        levels: 3,
        trunkLength: 5.4,
        trunkRadius: 0.38,
        leafSize: 2.0,
        leafCount: 24,
        isPeach: !!sp.isPeach,
      });
      tree.position.set(sp.x, gy - 0.1, sp.z);
      tree.rotation.y = (i * 1.37) % (Math.PI * 2);
      tree.scale.setScalar(sp.scale);
      treesGroup.add(tree);
      if (tree.children[0]) {
        treeColliders.push(tree.children[0]);
      }
    }
    ctx.scene.add(treesGroup);
    ctx.scope.trackObject(treesGroup, true);

    // Decorative mossy boulders & glowing spirit stones (1 draw call)
    const rockTransforms: InstanceTransform[] = [];
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const rad = 16 + (i % 3) * 9;
      const rx = Math.cos(ang) * rad;
      const rz = -12 + Math.sin(ang) * rad;
      const ry = terrainSampler.getWalkableHeight(rx, rz);
      if (ry > -50) {
        rockTransforms.push({
          position: new THREE.Vector3(rx, ry + 0.35, rz),
          rotation: new THREE.Euler(i * 0.4, ang, i * 0.2),
          scale: new THREE.Vector3(1.1 + (i % 3) * 0.4, 0.8 + (i % 2) * 0.4, 1.0 + (i % 3) * 0.35),
        });
      }
    }
    const boulderGeo = new THREE.DodecahedronGeometry(0.85, 0);
    const bouldersInst = InstancedBatcher.createInstancedMesh(
      boulderGeo,
      ctx.materials.rock.mat,
      rockTransforms,
      ctx.scope,
      { castShadow: true, receiveShadow: true }
    );
    ctx.scene.add(bouldersInst);
    ctx.scope.trackObject(bouldersInst, true);

    await slicer.yieldIfNeeded();
    onProgress?.(85, 'Đang ngưng tụ Linh Khí & Đèn Đá Cổ Lâm...');

    const seaTex = ctx.scope.trackTexture(ProceduralTextures.createCloudSeaTexture());
    const seaGeo = ctx.scope.trackGeometry(new THREE.PlaneGeometry(1200, 1200, 1, 1));
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = ctx.scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xa7f3d0,
        map: seaTex,
        emissive: 0x064e3b,
        emissiveIntensity: 0.3,
        roughness: 0.9,
      })
    );
    const cloudSea = new THREE.Mesh(seaGeo, seaMat);
    cloudSea.position.set(0, -28, 0);
    ctx.scene.add(cloudSea);
    ctx.scope.trackObject(cloudSea, true);

    // Drifting low-lying ground mist for eerie Vườn Địa Đàng atmosphere (visible on all graphics tiers)
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 128;
    mistCanvas.height = 128;
    const mCtx = mistCanvas.getContext('2d')!;
    const mGrad = mCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
    mGrad.addColorStop(0, 'rgba(134, 239, 212, 0.36)');
    mGrad.addColorStop(0.45, 'rgba(64, 138, 122, 0.18)');
    mGrad.addColorStop(1, 'rgba(28, 61, 54, 0.0)');
    mCtx.fillStyle = mGrad;
    mCtx.fillRect(0, 0, 128, 128);
    const mistTex = ctx.scope.trackTexture(new THREE.CanvasTexture(mistCanvas));

    const mistGeo = ctx.scope.trackGeometry(new THREE.PlaneGeometry(14, 14));
    mistGeo.rotateX(-Math.PI / 2);
    const mistMat = ctx.scope.trackMaterial(
      new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const mistPatches: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number }> = [];
    const mistGroup = new THREE.Group();
    mistGroup.name = 'eden_ground_mist';
    for (let i = 0; i < 28; i++) {
      const ang = (i * 2.39996) % (Math.PI * 2);
      const rad = 6 + ((i * 5.7) % 32);
      const mx = isl.x + Math.cos(ang) * rad;
      const mz = isl.z + Math.sin(ang) * rad;
      const my = terrainSampler.getWalkableHeight(mx, mz);
      if (my < -50) continue;
      const mMesh = new THREE.Mesh(mistGeo, mistMat);
      const scale = 0.85 + (i % 4) * 0.32;
      mMesh.scale.set(scale, 1, scale);
      mMesh.position.set(mx, my + 0.45 + (i % 3) * 0.42, mz);
      mistGroup.add(mMesh);
      mistPatches.push({ mesh: mMesh, baseX: mx, baseZ: mz, speed: 0.25 + (i % 3) * 0.12, phase: i * 0.9 });
    }
    ctx.scene.add(mistGroup);
    ctx.scope.trackObject(mistGroup, true);

    const lanternSpots: StoneLanternPlacement[] = [
      { x: -3.8, y: terrainSampler.getWalkableHeight(-3.8, 16), z: 16, rotY: Math.PI * 0.25, scale: 0.52 },
      { x: 3.8, y: terrainSampler.getWalkableHeight(3.8, 16), z: 16, rotY: -Math.PI * 0.25, scale: 0.52 },
      { x: -20.5, y: terrainSampler.getWalkableHeight(-20.5, -14), z: -14, rotY: 0, scale: 0.5 },
      { x: 20.5, y: terrainSampler.getWalkableHeight(20.5, -18), z: -18, rotY: Math.PI, scale: 0.5 },
      { x: 0, y: terrainSampler.getWalkableHeight(0, -34), z: -34, rotY: 0, scale: 0.52 },
    ];
    StoneLanternSystem.buildInstances(lanternSpots, ctx.scene, ctx.scope);

    return {
      chunks,
      colliders: [...treeColliders, bouldersInst],
      rotatingObjects: [],
      updaters: [
        (_dt, elapsed, _camPos, targetPos, _targetVel, maxViewDistance) => {
          seaTex.offset.x = (elapsed * 0.0012) % 1;
          seaTex.offset.y = (elapsed * 0.0009) % 1;
          edenGrass.syncDirectionalLight(ctx.sunLight);
          edenGrass.setPlayerPosition(targetPos);
          edenGrass.update(elapsed);
          edenTallTufts.syncDirectionalLight(ctx.sunLight);
          edenTallTufts.setPlayerPosition(targetPos);
          edenTallTufts.update(elapsed);
          for (let i = 0; i < mistPatches.length; i++) {
            const mp = mistPatches[i];
            mp.mesh.position.x = mp.baseX + Math.sin(elapsed * mp.speed + mp.phase) * 2.2;
            mp.mesh.position.z = mp.baseZ + Math.cos(elapsed * mp.speed * 0.8 + mp.phase) * 1.8;
          }
          StoneLanternSystem.update(elapsed, Environment.currentNightFactor, targetPos, maxViewDistance);
        },
      ],
    };
  },
};
