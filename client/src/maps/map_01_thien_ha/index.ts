import * as THREE from 'three';
import {
  BRIDGES,
  CHESTS_CONFIG,
  GOLDEN_ARRAYS,
  MONSTERS_CONFIG,
  ALL_TEA_SEATS,
  getWalkableSurfaceHeight,
} from '../../data/archipelagoData.js';
import { STORY_NPCS } from '../../data/npcData.js';
import { ArchitectureBuilder } from '../../gfx/ArchitectureBuilder.js';
import { NatureBuilder } from '../../gfx/NatureBuilder.js';
import { NghichTienGateBuilder } from '../../gfx/NghichTienGateBuilder.js';
import { ScenicStreamSystem } from '../../gfx/ScenicStreamSystem.js';
import { WaterAndEffects } from '../../gfx/WaterAndEffects.js';
import { Environment } from '../../gfx/Environment.js';
import { StoneLanternSystem } from '../../world/buildings/StoneLanternBuilder.js';
import { DAO_HOA_PAVILION_CFG, TeaPavilionBuilder } from '../../world/buildings/TeaPavilionBuilder.js';
import { TangKinhPagodaBuilder } from '../../world/buildings/TangKinhPagodaBuilder.js';
import { DAN_DINH_PALACE_CFG, DanDinhPalaceBuilder } from '../../world/buildings/DanDinhPalaceBuilder.js';
import { TAVERN_SHOP_CFG, TavernShopBuilder } from '../../world/buildings/TavernShopBuilder.js';
import { HexPavilionBuilder, HexPavilionPlacement } from '../../world/buildings/HexPavilionBuilder.js';
import { ThienHaPalaceBuilder } from '../../gfx/ThienHaPalaceBuilder.js';
import { FrameBudgetSlicer } from '../../utils/asyncYield.js';
import {
  IMapDefinition,
  MapBuildContext,
  MapBuildResult,
  PortalDef,
} from '../../world/contracts/MapTypes.js';
import { ThienHaTerrainSampler } from './terrain.js';

const terrainSampler = new ThienHaTerrainSampler();

const TRICH_TINH_PORTAL_Y = Math.max(14.08, getWalkableSurfaceHeight(-112.0, -90.0));
const TRICH_TINH_BRIDGE = BRIDGES[5];
const TRICH_TINH_ROT_Y = TRICH_TINH_BRIDGE
  ? Math.atan2(TRICH_TINH_BRIDGE.x2 - -112.0, TRICH_TINH_BRIDGE.z2 - -90.0)
  : 0;

const VUON_DIA_DANG_PORTAL_Y = Math.max(1.9, getWalkableSurfaceHeight(58.0, 34.0));
const VUON_DIA_DANG_BRIDGE = BRIDGES[2];
const VUON_DIA_DANG_ROT_Y = VUON_DIA_DANG_BRIDGE
  ? Math.atan2(VUON_DIA_DANG_BRIDGE.x1 - 58.0, VUON_DIA_DANG_BRIDGE.z1 - 34.0)
  : 0;

export const MAP_01_PORTALS: PortalDef[] = [
  {
    id: 'portal_to_huyen_thien',
    name: 'Tế Đàn Linh Thạch • Truyền Tống Đa Giới',
    subtitle: 'Chọn điểm đến: Huyền Thiên Bí Cảnh • Hàn Băng Cốc',
    x: -112.0,
    y: TRICH_TINH_PORTAL_Y,
    z: -90.0,
    radius: 6.2,
    targetMapId: 'map_02_huyen_thien',
    targetSpawnId: 'arrival_south',
    colorHex: 0x38bdf8,
    triggerMode: 'interact',
    style: 'spirit_altar',
    rotY: TRICH_TINH_ROT_Y,
  },
  {
    id: 'portal_to_vuon_dia_dang',
    name: 'Cổng Truyền Tống • Vườn Địa Đàng',
    subtitle: 'Dịch chuyển sang Bí Cảnh Vườn Địa Đàng (Khảo Nghiệm Ải 3)',
    x: 58.0,
    y: VUON_DIA_DANG_PORTAL_Y,
    z: 34.0,
    radius: 5.5,
    targetMapId: 'map_03_vuon_dia_dang',
    targetSpawnId: 'arrival_south',
    colorHex: 0x34d399,
    triggerMode: 'interact',
    style: 'spirit_altar',
    rotY: VUON_DIA_DANG_ROT_Y,
  },
];

export const Map01ThienHa: IMapDefinition = {
  id: 'map_01_thien_ha',
  name: 'Thiên Hà Tiên Cảnh',
  subtitle: 'Quần đảo phù không Thiên Hà Tông',
  defaultSpawnId: 'south_gate',
  spawns: {
    south_gate: { id: 'south_gate', x: 0, y: -3.22, z: 74.0, yaw: Math.PI },
    center_square: { id: 'center_square', x: 0, y: 0.5, z: 8.0, yaw: 0 },
    from_huyen_thien: {
      id: 'from_huyen_thien',
      x: -112.0,
      y: TRICH_TINH_PORTAL_Y + 1.32,
      z: -90.0,
      yaw: TRICH_TINH_ROT_Y,
    },
    from_vuon_dia_dang: {
      id: 'from_vuon_dia_dang',
      x: 52.0,
      y: Math.max(1.9, getWalkableSurfaceHeight(52.0, 30.5)),
      z: 30.5,
      yaw: VUON_DIA_DANG_ROT_Y,
    },
    from_han_bang_coc: {
      id: 'from_han_bang_coc',
      x: -112.0,
      y: TRICH_TINH_PORTAL_Y + 1.32,
      z: -90.0,
      yaw: TRICH_TINH_ROT_Y,
    },
  },
  portals: MAP_01_PORTALS,
  goldenArrays: GOLDEN_ARRAYS,
  teaSeats: ALL_TEA_SEATS.map((s) => ({
    id: s.id,
    x: s.x,
    y: s.y,
    z: s.z,
    rotY: s.facingYaw,
  })),
  monsters: MONSTERS_CONFIG,
  chests: CHESTS_CONFIG,
  npcs: STORY_NPCS,
  environment: {
    fogColor: 0x9ec5db,
    cloudOpacity: 0.52,
    hasCloudSea: true,
  },
  terrainSampler,

  async build(
    ctx: MapBuildContext,
    onProgress?: (percent: number, msg: string) => void
  ): Promise<MapBuildResult> {
    const slicer = new FrameBudgetSlicer(10);
    slicer.reset();

    onProgress?.(30, 'Đang dựng Quần đảo Thiên Hà & Kiến trúc Cổ Phong...');
    const archResult = ArchitectureBuilder.buildWorldArchitecture(ctx.scene, ctx.materials);
    for (const chunk of archResult.chunks) {
      ctx.scope.trackObject(chunk.group, true);
    }
    ctx.scope.trackObject(archResult.rotatingSwordRing, true);
    await slicer.yieldIfNeeded();

    onProgress?.(35, 'Đang dựng Trà Đình Thủy Tạ...');
    const teaPavilionGroup = TeaPavilionBuilder.build(ctx.scene, ctx.scope, DAO_HOA_PAVILION_CFG);
    archResult.chunks.push({
      id: 'tea_pavilion_sw',
      name: 'Trà Đình Thủy Tạ',
      center: new THREE.Vector3(DAO_HOA_PAVILION_CFG.x, DAO_HOA_PAVILION_CFG.y, DAO_HOA_PAVILION_CFG.z),
      radius: 18,
      group: teaPavilionGroup,
    });
    await slicer.yieldIfNeeded();

    onProgress?.(44, 'Đang dựng Thiên Hà Đại Điện...');
    const thienHaPalaceGroup = ThienHaPalaceBuilder.build(ctx.scene);
    ctx.scope.trackObject(thienHaPalaceGroup, true);
    archResult.chunks.push({
      id: 'thien_ha_dai_dien',
      name: 'Thiên Hà Đại Điện',
      center: new THREE.Vector3(0, 7.5, -96.5),
      radius: 48,
      group: thienHaPalaceGroup,
    });
    await slicer.yieldIfNeeded();

    onProgress?.(52, 'Đang dựng Tàng Kinh Các...');
    const bridgeToPagoda = BRIDGES[1];
    const pagodaRotY = bridgeToPagoda
      ? Math.atan2(bridgeToPagoda.x2 - 58.0, bridgeToPagoda.z2 - -34.0)
      : 0;
    const tangKinhPagodaGroup = TangKinhPagodaBuilder.build(
      ctx.scene,
      ctx.scope,
      { x: 58.0, y: 4.82, z: -34.0 },
      pagodaRotY,
      1.08
    );
    archResult.chunks.push({
      id: 'tang_kinh_cac_pagoda',
      name: 'Tàng Kinh Các · Cổ Tháp Bát Giác',
      center: new THREE.Vector3(58.0, 4.82, -34.0),
      radius: 22,
      group: tangKinhPagodaGroup,
    });
    await slicer.yieldIfNeeded();

    onProgress?.(60, 'Đang dựng Đan Đỉnh Điện & Tửu Quán...');
    const danDinhPalaceGroup = DanDinhPalaceBuilder.build(ctx.scene, ctx.scope, DAN_DINH_PALACE_CFG);
    archResult.chunks.push({
      id: 'dan_dinh_tien_cung',
      name: 'Đan Đỉnh Điện · Tiên Cung Cổ Kính',
      center: new THREE.Vector3(DAN_DINH_PALACE_CFG.x, DAN_DINH_PALACE_CFG.y, DAN_DINH_PALACE_CFG.z),
      radius: 18,
      group: danDinhPalaceGroup,
    });
    await slicer.yieldIfNeeded();

    const tavernShopGroup = TavernShopBuilder.build(ctx.scene, ctx.scope, TAVERN_SHOP_CFG);
    archResult.chunks.push({
      id: 'center_tavern_shop',
      name: 'Quảng Trường · Tửu Quán Cổ Trang',
      center: new THREE.Vector3(TAVERN_SHOP_CFG.x, TAVERN_SHOP_CFG.y, TAVERN_SHOP_CFG.z),
      radius: 13,
      group: tavernShopGroup,
    });
    await slicer.yieldIfNeeded();

    onProgress?.(68, 'Đang dựng Đình Lục Giác & Đèn Đá Cổ...');
    const hexPavilionPlacements: HexPavilionPlacement[] = [
      // Quảng Trường Tụ Linh (2 đình ở khoảng đất trống Tây Bắc & Đông Nam)
      { x: -14.5, y: 0.28, z: -7.5, rotY: Math.atan2(14.5, 7.5), scale: 0.85 },
      { x: 9.2, y: 0.28, z: 15.0, rotY: Math.atan2(-9.2, -15.0), scale: 0.82 },
      // Tàng Kinh Các (2 đình ở khoảng trống Tây Nam & Bắc quanh cổ tháp, tách hẳn khỏi dãy núi phía Đông)
      { x: 51.0, y: 4.82, z: -24.0, rotY: Math.atan2(58.0 - 51.0, -34.0 - -24.0), scale: 0.82 },
      { x: 55.0, y: 4.82, z: -46.5, rotY: Math.atan2(58.0 - 55.0, -34.0 - -46.5), scale: 0.82 },
    ];
    hexPavilionPlacements.forEach((hp) => {
      const sc = hp.scale ?? 0.58;
      ArchitectureBuilder.buildingFootprints.push({ x: hp.x, z: hp.z, w: 4.5 * sc, d: 4.5 * sc });
    });
    const hexPavilionsGroup = HexPavilionBuilder.buildAll(hexPavilionPlacements, ctx.scene, ctx.scope);
    archResult.chunks.push({
      id: 'hex_ancient_pavilions',
      name: 'Đình Lục Giác Cổ',
      center: new THREE.Vector3(18, 3, -38),
      radius: 95,
      group: hexPavilionsGroup,
    });
    StoneLanternSystem.buildInstances(ArchitectureBuilder.stoneLanternSpots, ctx.scene, ctx.scope);
    await slicer.yieldIfNeeded();

    onProgress?.(76, 'Đang tạo Biển Mây & Rừng Cây...');
    NatureBuilder.buildNature(ctx.scene, ctx.cloudOpacity);
    ctx.scope.trackObject(NatureBuilder.treesRootGroup, true);
    if (NatureBuilder.cloudSeaMesh) ctx.scope.trackObject(NatureBuilder.cloudSeaMesh, true);
    if (NatureBuilder.cloudsInstanced) ctx.scope.trackObject(NatureBuilder.cloudsInstanced, true);
    await slicer.yieldIfNeeded();

    onProgress?.(85, 'Đang khởi tạo Hệ thống Suối Tiên Phong Cảnh...');
    const scenicStream = ScenicStreamSystem.getInstance();
    scenicStream.init(ctx.scene, ctx.camera, ctx.renderer.domElement);
    scenicStream.syncDirectionalLight(ctx.sunLight);
    ctx.scope.trackObject(scenicStream.rootGroup, true);

    ctx.scope.addDisposer(() => {
      scenicStream.dispose();
      WaterAndEffects.smokePetsInstanced = null;
      WaterAndEffects.goldenArrayMeshes = [];
      WaterAndEffects.auraPillarMeshes = [];
      NatureBuilder.cloudsInstanced = null;
      NatureBuilder.cloudSeaMesh = null;
      NatureBuilder.cloudItems = [];
      NatureBuilder.treesRootGroup.clear();
      ArchitectureBuilder.buildingFootprints = [];
    });

    return {
      chunks: archResult.chunks,
      rotatingObjects: [],
      updaters: [
        (dt, elapsed, cameraPos, targetPos, targetVel, maxViewDistance) => {
          NghichTienGateBuilder.update(dt, elapsed, Environment.currentNightFactor);
          ThienHaPalaceBuilder.update(Environment.currentNightFactor);
          TangKinhPagodaBuilder.update(Environment.currentNightFactor);
          DanDinhPalaceBuilder.update(dt, elapsed, targetPos, Environment.currentNightFactor);
          TavernShopBuilder.update(dt, elapsed, targetPos, Environment.currentNightFactor);
          HexPavilionBuilder.update(dt, elapsed, Environment.currentNightFactor);
          StoneLanternSystem.update(elapsed, Environment.currentNightFactor, targetPos, maxViewDistance);
          TeaPavilionBuilder.update(dt, elapsed, Environment.currentNightFactor, targetPos);
          scenicStream.syncDirectionalLight(ctx.sunLight);
          scenicStream.update(dt, elapsed, cameraPos, targetPos, targetVel);
        },
      ],
    };
  },
};
