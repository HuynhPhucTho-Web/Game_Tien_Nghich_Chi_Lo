import * as THREE from 'three';
import { StaticGeometryBatcher } from '../../gfx/ArchitectureBuilder.js';
import { Environment } from '../../gfx/Environment.js';
import { IslandBuilder } from '../../gfx/IslandBuilder.js';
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
  HUYEN_THIEN_BRIDGES,
  HUYEN_THIEN_ISLANDS,
  HuyenThienTerrainSampler,
} from './terrain.js';

const terrainSampler = new HuyenThienTerrainSampler();

export const MAP_02_PORTALS: PortalDef[] = [
  {
    id: 'portal_back_thien_ha',
    name: 'Truyền Tống Trận • Trở Về Thiên Hà Tông',
    subtitle: 'Quay lại Quảng Trường Tụ Linh (Map 1)',
    x: 0,
    y: 0.35,
    z: 18.0,
    radius: 2.6,
    targetMapId: 'map_01_thien_ha',
    targetSpawnId: 'from_huyen_thien',
    colorHex: 0x34d399,
    triggerMode: 'interact',
  },
];

export const Map02HuyenThien: IMapDefinition = {
  id: 'map_02_huyen_thien',
  name: 'Huyền Thiên Bí Cảnh',
  subtitle: 'Tinh Hà Thượng Cổ Đàn • Đột Phá Linh Mạch',
  defaultSpawnId: 'arrival_south',
  spawns: {
    arrival_south: { id: 'arrival_south', x: 0, y: 0.35, z: 12.5, yaw: Math.PI },
    star_pavilion: { id: 'star_pavilion', x: 0, y: 5.85, z: -56.0, yaw: Math.PI },
  },
  portals: MAP_02_PORTALS,
  goldenArrays: [
    { x: 0, y: 0.72, z: 0, radius: 7.2 },
    { x: 0, y: 5.85, z: -62, radius: 5.5 },
  ],
  teaSeats: [],
  monsters: [],
  chests: [],
  npcs: [],
  environment: {
    fogColor: 0x1e294b,
    cloudOpacity: 0.38,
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
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const eul = new THREE.Euler();

    const composeM = (
      x: number,
      y: number,
      z: number,
      rx: number,
      ry: number,
      rz: number,
      sx: number,
      sy: number,
      sz: number
    ) => {
      pos.set(x, y, z);
      eul.set(rx, ry, rz);
      quat.setFromEuler(eul);
      scl.set(sx, sy, sz);
      return m4.compose(pos, quat, scl).clone();
    };

    onProgress?.(35, 'Đang ngưng tụ Đảo Ngọc Huyền Thiên & Tinh Cầu...');

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
    const octGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);

    // Build each island as an independent chunk for LOD + Culling
    for (let i = 0; i < HUYEN_THIEN_ISLANDS.length; i++) {
      const isl = HUYEN_THIEN_ISLANDS[i];
      const grp = new THREE.Group();
      grp.name = `chunk_${isl.id}`;
      ctx.scene.add(grp);

      const batcher = new StaticGeometryBatcher();
      const { rockGeo, topGeo } = IslandBuilder.createOrganicFloatingIslandGeometries(isl);
      batcher.add(rockGeo, 'limestonePeak', composeM(isl.x, isl.y, isl.z, 0, 0, 0, 1, 1, 1), 1.4);
      batcher.add(
        topGeo,
        isl.paved ? 'stonePave' : 'grass',
        composeM(isl.x, isl.y, isl.z, 0, 0, 0, 1, 1, 1),
        isl.paved ? 4.0 : 0.8
      );
      rockGeo.dispose();
      topGeo.dispose();

      // Add landmark architecture per island
      if (isl.id === 'ht_main') {
        batcher.add(octGeo, 'stonePave', composeM(0, 0.52, 0, 0, 0, 0, 15.0, 0.4, 15.0), 1.0);
        batcher.add(octGeo, 'jadeGlow', composeM(0, 0.73, 0, 0, Math.PI / 8, 0, 7.6, 0.05, 7.6), 1.0);
      } else if (isl.id === 'ht_north') {
        batcher.add(octGeo, 'stonePave', composeM(0, 5.9, -62, 0, 0, 0, 11.0, 0.5, 11.0), 1.0);
        batcher.add(cylGeo, 'crimson', composeM(0, 8.8, -62, 0, 0, 0, 0.8, 5.2, 0.8), 1.0);
        batcher.add(octGeo, 'goldTrim', composeM(0, 11.8, -62, 0, 0, 0, 4.8, 1.0, 4.8), 1.0);
      }

      batcher.buildIntoScene(grp, ctx.materials);
      ctx.scope.trackObject(grp, true);

      chunks.push({
        id: isl.id,
        name: isl.name,
        center: new THREE.Vector3(isl.x, isl.y, isl.z),
        radius: isl.r + 14,
        group: grp,
      });

      await slicer.yieldIfNeeded();
    }

    boxGeo.dispose();
    cylGeo.dispose();
    octGeo.dispose();

    onProgress?.(60, 'Đang dựng Tinh Cầu & Trụ Tinh Thạch InstancedMesh...');

    // Build bridges into main chunk
    const bridgeBatcher = new StaticGeometryBatcher();
    const bridgeBox = new THREE.BoxGeometry(1, 1, 1);
    for (const b of HUYEN_THIEN_BRIDGES) {
      const steps = 28;
      const dx = b.x2 - b.x1;
      const dz = b.z2 - b.z1;
      const len = Math.hypot(dx, dz);
      const segLen = (len / steps) * 1.15;
      const yaw = Math.atan2(dx, dz);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = b.x1 + dx * t;
        const pz = b.z1 + dz * t;
        const py = b.y1 + (b.y2 - b.y1) * t + Math.sin(t * Math.PI) * b.archHeight;
        bridgeBatcher.add(
          bridgeBox,
          'ancientStoneRoad',
          composeM(px, py - 0.14, pz, 0, yaw, 0, b.halfWidth * 2, 0.28, segLen),
          1.0
        );
      }
    }
    bridgeBox.dispose();
    bridgeBatcher.buildIntoScene(chunks[0].group, ctx.materials);

    // InstancedMesh 1: 36 Jade Crystal Spires across islands (1 draw call!)
    const crystalTransforms: InstanceTransform[] = [];
    const pillarTransforms: InstanceTransform[] = [];
    for (const isl of HUYEN_THIEN_ISLANDS) {
      const count = 10;
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + (isl.seed || 0);
        const rad = isl.r * 0.78;
        const cx = isl.x + Math.cos(ang) * rad;
        const cz = isl.z + Math.sin(ang) * rad;
        crystalTransforms.push({
          position: new THREE.Vector3(cx, isl.y + 1.4, cz),
          rotation: new THREE.Euler((k % 3 - 1) * 0.14, ang, (k % 2 === 0 ? 1 : -1) * 0.1),
          scale: new THREE.Vector3(0.75 + (k % 3) * 0.25, 1.4 + (k % 4) * 0.5, 0.75 + (k % 3) * 0.25),
        });
      }
      if (isl.paved) {
        for (let p = 0; p < 6; p++) {
          const ang = (p / 6) * Math.PI * 2;
          const pr = isl.id === 'ht_main' ? 9.5 : 7.5;
          pillarTransforms.push({
            position: new THREE.Vector3(isl.x + Math.cos(ang) * pr, isl.y + 2.4, isl.z + Math.sin(ang) * pr),
            scale: new THREE.Vector3(0.55, 4.2, 0.55),
          });
        }
      }
    }

    const crystalGeo = new THREE.OctahedronGeometry(0.9, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.15,
    });
    const crystalsInst = InstancedBatcher.createInstancedMesh(crystalGeo, crystalMat, crystalTransforms, ctx.scope, {
      castShadow: true,
    });
    ctx.scene.add(crystalsInst);
    ctx.scope.trackObject(crystalsInst, true);

    const pillarGeo = new THREE.CylinderGeometry(0.5, 0.65, 1, 8);
    const pillarsInst = InstancedBatcher.createInstancedMesh(
      pillarGeo,
      ctx.materials.ancientBalustrade.mat,
      pillarTransforms,
      ctx.scope,
      { castShadow: true, receiveShadow: true }
    );
    ctx.scene.add(pillarsInst);
    ctx.scope.trackObject(pillarsInst, true);

    await slicer.yieldIfNeeded();

    onProgress?.(85, 'Đang tạo Biển Mây & Linh Khí Tinh Hà...');
    const seaTex = ctx.scope.trackTexture(ProceduralTextures.createCloudSeaTexture());
    const seaGeo = ctx.scope.trackGeometry(new THREE.PlaneGeometry(1400, 1400, 1, 1));
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = ctx.scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5f5,
        map: seaTex,
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.35,
        roughness: 0.9,
      })
    );
    const cloudSea = new THREE.Mesh(seaGeo, seaMat);
    cloudSea.position.set(0, -28, 0);
    ctx.scene.add(cloudSea);
    ctx.scope.trackObject(cloudSea, true);

    // Floating Jade Spirit Ring above Main Altar
    const spiritRing = new THREE.Group();
    spiritRing.position.set(0, 6.2, 0);
    const bladeGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(0.2, 2.0, 0.08));
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(bladeGeo, ctx.materials.jadeGlow.mat);
      const a = (i / 8) * Math.PI * 2;
      m.position.set(Math.cos(a) * 5.2, Math.sin(a * 2) * 0.4, Math.sin(a) * 5.2);
      spiritRing.add(m);
    }
    ctx.scene.add(spiritRing);
    ctx.scope.trackObject(spiritRing, true);

    // Hexagonal Stone Lanterns around Huyền Thiên Đàn & Tinh Thần Các
    const lanternSpots: StoneLanternPlacement[] = [
      { x: -4.2, y: 0.35, z: 16.5, rotY: Math.PI * 0.25, scale: 0.56 },
      { x: 4.2, y: 0.35, z: 16.5, rotY: -Math.PI * 0.25, scale: 0.56 },
      { x: -10.5, y: 0.35, z: -2.0, rotY: Math.PI * 0.5, scale: 0.52 },
      { x: 10.5, y: 0.35, z: -2.0, rotY: -Math.PI * 0.5, scale: 0.52 },
      { x: -6.5, y: 5.85, z: -56.0, rotY: Math.PI * 0.2, scale: 0.52 },
      { x: 6.5, y: 5.85, z: -56.0, rotY: -Math.PI * 0.2, scale: 0.52 },
    ];
    StoneLanternSystem.buildInstances(lanternSpots, ctx.scene, ctx.scope);

    return {
      chunks,
      colliders: [crystalsInst, pillarsInst],
      rotatingObjects: [{ object: spiritRing, speedY: 0.75 }],
      updaters: [
        (_dt, elapsed, _camPos, targetPos, _targetVel, maxViewDistance) => {
          seaTex.offset.x = (elapsed * 0.0014) % 1;
          seaTex.offset.y = (elapsed * 0.001) % 1;
          StoneLanternSystem.update(elapsed, Environment.currentNightFactor, targetPos, maxViewDistance);
        },
      ],
    };
  },
};
