import * as THREE from 'three';
import { markNoMergeSubtree, mergeStaticMeshesByMaterial } from '../spatial/StaticMeshBatcher.js';
import { ResourceScope } from '../../resources/ResourceScope.js';
import { PavilionChairSeat } from './TeaPavilionBuilder.js';
import { createRoofTileTexture } from './TavernShopBuilder.js';
import {
  createLanternGlowMaterials,
  createLanternHaloGeometry,
  updateLanternGlowMaterials,
} from './StoneLanternBuilder.js';

interface HexInteractiveChair {
  id: string;
  label: string;
  group: THREE.Group;
  pavilionCfg: HexPavilionPlacement;
  pavilionRotY: number;
  pavilionScale: number;
  restPos: THREE.Vector3;
  pulledPos: THREE.Vector3;
  restRotY: number;
  pulledRotY: number;
  isPulled: boolean;
  progress: number;
}

export interface HexPavilionPlacement {
  x: number;
  y: number;
  z: number;
  rotY?: number;
  scale?: number;
}

const ROOF = {
  yApex: 6.88,
  yEaveMid: 4.18,
  rEave: 4.72,
  flareHeight: 0.56,
  slopePower: 1.88,
};

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function paintBlotches(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  minR: number,
  maxR: number,
  colorFn: (rand: () => number) => { inner: string; mid: string },
  rand: () => number
): void {
  for (let i = 0; i < count; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const r = minR + rand() * (maxR - minR);
    const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    const col = colorFn(rand);
    grad.addColorStop(0, col.inner);
    grad.addColorStop(0.6, col.mid);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function createWeatheredWoodPBR(seed = 101, dampBottom = true) {
  const w = 256, h = 256;
  const rand = seededRandom(seed);
  const cAlb = document.createElement('canvas'); cAlb.width = w; cAlb.height = h;
  const cBmp = document.createElement('canvas'); cBmp.width = w; cBmp.height = h;
  const cRgh = document.createElement('canvas'); cRgh.width = w; cRgh.height = h;
  const ctx = cAlb.getContext('2d')!;
  const bctx = cBmp.getContext('2d')!;
  const rctx = cRgh.getContext('2d')!;

  ctx.fillStyle = '#5c2d21';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  rctx.fillStyle = 'rgb(198,198,198)';
  rctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const bw = 1 + rand() * 3.5;
    const p = rand();
    if (p > 0.72) {
      ctx.fillStyle = `rgba(128, 78, 58, ${0.14 + rand() * 0.16})`;
      rctx.fillStyle = 'rgba(218,218,218,0.4)';
    } else if (p > 0.35) {
      ctx.fillStyle = `rgba(98, 48, 34, ${0.18 + rand() * 0.22})`;
      rctx.fillStyle = 'rgba(190,190,190,0.35)';
    } else {
      ctx.fillStyle = `rgba(36, 17, 12, ${0.22 + rand() * 0.30})`;
      rctx.fillStyle = 'rgba(215,215,215,0.4)';
    }
    ctx.fillRect(x, 0, bw, h);
    rctx.fillRect(x, 0, bw, h);

    const bv = p > 0.5 ? 165 : 92;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.4)`;
    bctx.fillRect(x, 0, bw, h);
  }

  if (dampBottom) {
    const damp = ctx.createLinearGradient(0, h * 0.72, 0, h);
    damp.addColorStop(0, 'rgba(24, 24, 16, 0)');
    damp.addColorStop(0.65, 'rgba(28, 28, 18, 0.38)');
    damp.addColorStop(1, 'rgba(24, 34, 18, 0.62)');
    ctx.fillStyle = damp;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  }

  const map = new THREE.CanvasTexture(cAlb);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBmp);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(cRgh);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

function createMossyFlagstonePBR() {
  const size = 256;
  const rand = seededRandom(202);
  const cAlb = document.createElement('canvas'); cAlb.width = size; cAlb.height = size;
  const cBmp = document.createElement('canvas'); cBmp.width = size; cBmp.height = size;
  const cRgh = document.createElement('canvas'); cRgh.width = size; cRgh.height = size;
  const ctx = cAlb.getContext('2d')!;
  const bctx = cBmp.getContext('2d')!;
  const rctx = cRgh.getContext('2d')!;

  ctx.fillStyle = '#38422c';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#262626';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = 'rgb(242,242,242)';
  rctx.fillRect(0, 0, size, size);

  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 3 + (r % 2);
    const colW = size / cols;
    const offsetX = (r % 2) * (colW * 0.44);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offsetX + 2;
      const y = r * rowH + 2;
      const w = colW - 4;
      const h = rowH - 4;

      const base = 104 + Math.floor(rand() * 30);
      const warm = Math.floor(rand() * 8) - 3;
      ctx.fillStyle = `rgb(${base + warm}, ${base + 2}, ${base - 3})`;
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = 'rgba(34, 34, 28, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      const bv = 165 + Math.floor(rand() * 52);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + 1, y + 1, w - 2, h - 2);

      const rv = 208 + Math.floor(rand() * 36);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x, y, w, h);
    }
  }

  paintBlotches(ctx, size, size, 36, 8, 22, (rnd) => {
    const a = 0.28 + rnd() * 0.34;
    return { inner: `rgba(68, 88, 46, ${a})`, mid: `rgba(52, 68, 36, ${a * 0.45})` };
  }, rand);

  const map = new THREE.CanvasTexture(cAlb);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.0, 3.0);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBmp);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.0, 3.0);
  const roughnessMap = new THREE.CanvasTexture(cRgh);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3.0, 3.0);
  return { map, bumpMap, roughnessMap };
}

function createWeatheredStoneBlockPBR() {
  const size = 256;
  const rand = seededRandom(303);
  const cAlb = document.createElement('canvas'); cAlb.width = size; cAlb.height = size;
  const cBmp = document.createElement('canvas'); cBmp.width = size; cBmp.height = size;
  const cRgh = document.createElement('canvas'); cRgh.width = size; cRgh.height = size;
  const ctx = cAlb.getContext('2d')!;
  const bctx = cBmp.getContext('2d')!;
  const rctx = cRgh.getContext('2d')!;

  ctx.fillStyle = '#9b9990';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#868686';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = 'rgb(220,220,220)';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 700; i++) {
    const x = rand() * size, y = rand() * size, r = 1 + rand() * 3;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(66,62,52,0.16)' : 'rgba(205,202,192,0.12)';
    ctx.fillRect(x, y, r, r);
    const bv = rand() > 0.5 ? 162 : 96;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bctx.fillRect(x, y, r, r);
  }

  paintBlotches(ctx, size, size, 28, 8, 24, (rnd) => {
    const a = 0.28 + rnd() * 0.34;
    return { inner: `rgba(68, 88, 46, ${a})`, mid: `rgba(52, 68, 36, ${a * 0.45})` };
  }, rand);

  const map = new THREE.CanvasTexture(cAlb);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBmp);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(cRgh);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

function createAntiqueLanternTexture(): THREE.CanvasTexture {
  const w = 128, h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#7c2012');
  grad.addColorStop(0.25, '#b8401a');
  grad.addColorStop(0.5, '#e0722c');
  grad.addColorStop(0.75, '#b43e18');
  grad.addColorStop(1.0, '#721e10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const ribs = 10;
  for (let i = 1; i < ribs; i++) {
    const y = (i / ribs) * h;
    ctx.strokeStyle = 'rgba(64, 18, 8, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function createRusticCeramicTexture(): THREE.CanvasTexture {
  const w = 128, h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c4c7be';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#3f5168';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 24); ctx.lineTo(w, 24);
  ctx.moveTo(0, h - 22); ctx.lineTo(w, h - 22);
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function getRoofCorner(i: number): THREE.Vector2 {
  const angle = (i % 6) * (Math.PI / 3);
  return new THREE.Vector2(Math.cos(angle) * ROOF.rEave, Math.sin(angle) * ROOF.rEave);
}

function evalRoofPoint(faceIdx: number, u: number, v: number, target = new THREE.Vector3()): THREE.Vector3 {
  const c0 = getRoofCorner(faceIdx);
  const c1 = getRoofCorner(faceIdx + 1);
  const t = v + 0.5;
  const x = u * (c0.x + (c1.x - c0.x) * t);
  const z = u * (c0.y + (c1.y - c0.y) * t);
  const yBase = ROOF.yEaveMid + (ROOF.yApex - ROOF.yEaveMid) * Math.pow(Math.max(0, 1 - u), ROOF.slopePower);
  const flare = ROOF.flareHeight * Math.pow(u, 2.85) * Math.pow(2 * Math.abs(v), 2.1);
  target.set(x, yBase + flare, z);
  return target;
}

function evalRoofNormal(faceIdx: number, u: number, v: number): THREE.Vector3 {
  const eps = 0.005;
  const u0 = Math.max(0.002, u - eps);
  const u1 = Math.min(0.998, u + eps);
  const v0 = Math.max(-0.498, v - eps);
  const v1 = Math.min(0.498, v + eps);
  const du = evalRoofPoint(faceIdx, u1, v).sub(evalRoofPoint(faceIdx, u0, v));
  const dv = evalRoofPoint(faceIdx, u, v1).sub(evalRoofPoint(faceIdx, u, v0));
  const n = new THREE.Vector3().crossVectors(dv, du).normalize();
  if (n.y < 0) n.negate();
  return n;
}

function createRoofFaceGeo(faceIdx: number, uSegs: number, vSegs: number, normalOffset: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pt = new THREE.Vector3();

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) - 0.5;
      evalRoofPoint(faceIdx, u, v, pt);
      if (normalOffset !== 0) {
        pt.addScaledVector(evalRoofNormal(faceIdx, Math.max(0.02, u), v), normalOffset);
      }
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(v * u * 1.15, (1 - u) * 1.9);
    }
  }
  const stride = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const c = (iu + 1) * stride + (iv + 1);
      const d = iu * stride + (iv + 1);
      indices.push(a, d, b, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class HexPavilionBuilder {
  private static rootGroup: THREE.Group | null = null;
  private static activePlacements: HexPavilionPlacement[] = [];
  private static interactiveChairs: HexInteractiveChair[] = [];
  private static chairCups = new Map<string, THREE.Object3D>();

  public static setCupVisibleForChair(chairId: string, visible: boolean): void {
    const cup = this.chairCups.get(chairId);
    if (cup) cup.visible = visible;
  }
  private static lanternPivots: THREE.Group[] = [];
  private static lanternMatRef: THREE.MeshStandardMaterial | null = null;
  private static lanternHaloMatRef: THREE.MeshBasicMaterial | null = null;

  private static localToWorld(cfg: HexPavilionPlacement, rotY: number, scale: number, lx: number, lz: number): { wx: number; wz: number } {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    return {
      wx: cfg.x + (lx * cos + lz * sin) * scale,
      wz: cfg.z + (-lx * sin + lz * cos) * scale,
    };
  }

  private static buildSeatTarget(c: HexInteractiveChair): PavilionChairSeat {
    const pos = c.pulledPos;
    const world = this.localToWorld(c.pavilionCfg, c.pavilionRotY, c.pavilionScale, pos.x, pos.z);
    // Offset root forward toward the table (+0.38m) because StandToSit places feet at origin and hips behind
    const toTableX = c.pavilionCfg.x - world.wx;
    const toTableZ = c.pavilionCfg.z - world.wz;
    const toTableLen = Math.hypot(toTableX, toTableZ) || 1;
    const forwardShift = 0.38;
    const seatX = world.wx + (toTableX / toTableLen) * forwardShift;
    const seatZ = world.wz + (toTableZ / toTableLen) * forwardShift;
    const wy = c.pavilionCfg.y + 0.448 * c.pavilionScale;
    return {
      id: c.id,
      chairId: c.id,
      tableName: c.label,
      x: seatX,
      y: wy,
      z: seatZ,
      facingYaw: Math.atan2(toTableX, toTableZ),
    };
  }

  public static getInteractiveRoot(): THREE.Group | null {
    return this.rootGroup;
  }

  public static isChairPulledReady(chairId: string): boolean {
    const c = this.interactiveChairs.find((item) => item.id === chairId);
    return !!(c && c.isPulled && c.progress >= 0.98);
  }

  public static getChairById(chairId: string): PavilionChairSeat | null {
    for (let i = 0; i < this.interactiveChairs.length; i++) {
      if (this.interactiveChairs[i].id === chairId) {
        return this.buildSeatTarget(this.interactiveChairs[i]);
      }
    }
    return null;
  }

  public static getAllChairSeats(): PavilionChairSeat[] {
    if (!this.rootGroup || this.interactiveChairs.length === 0) return [];
    const out: PavilionChairSeat[] = [];
    for (let i = 0; i < this.interactiveChairs.length; i++) {
      out.push(this.buildSeatTarget(this.interactiveChairs[i]));
    }
    return out;
  }

  public static getNearestChair(wx: number, wz: number, maxDist = 7.5): PavilionChairSeat | null {
    if (!this.rootGroup || this.interactiveChairs.length === 0) return null;
    let best: PavilionChairSeat | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.interactiveChairs.length; i++) {
      const seat = this.buildSeatTarget(this.interactiveChairs[i]);
      const d = Math.hypot(wx - seat.x, wz - seat.z);
      if (d < bestDist) {
        bestDist = d;
        best = seat;
      }
    }
    return best;
  }

  public static getChairSidePos(chairId: string, playerWx: number, playerWz: number): { x: number; z: number } | null {
    const c = this.interactiveChairs.find((item) => item.id === chairId);
    if (!c) return null;
    const dx = c.pulledPos.x;
    const dz = c.pulledPos.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = -dz / len;
    const tz = dx / len;
    const sideDist = 0.88;
    const cands = [-sideDist, sideDist].map((s) => {
      const lx = dx + tx * s;
      const lz = dz + tz * s;
      const w = this.localToWorld(c.pavilionCfg, c.pavilionRotY, c.pavilionScale, lx, lz);
      return { x: w.wx, z: w.wz };
    });
    const d0 = Math.hypot(playerWx - cands[0].x, playerWz - cands[0].z);
    const d1 = Math.hypot(playerWx - cands[1].x, playerWz - cands[1].z);
    return d0 <= d1 ? cands[0] : cands[1];
  }

  public static pullChair(chairId: string, pulled: boolean): void {
    for (let i = 0; i < this.interactiveChairs.length; i++) {
      const c = this.interactiveChairs[i];
      if (c.id === chairId) {
        c.isPulled = pulled;
      } else if (pulled) {
        c.isPulled = false;
      }
    }
  }

  public static releaseAllChairs(): void {
    for (let i = 0; i < this.interactiveChairs.length; i++) {
      this.interactiveChairs[i].isPulled = false;
    }
  }

  public static buildAll(
    placements: HexPavilionPlacement[],
    scene: THREE.Scene,
    scope: ResourceScope
  ): THREE.Group {
    const rootAll = new THREE.Group();
    rootAll.name = 'hex_ancient_pavilions';
    this.rootGroup = rootAll;
    this.activePlacements = placements;
    this.interactiveChairs = [];
    this.lanternPivots = [];
    this.lanternMatRef = null;
    this.lanternHaloMatRef = null;

    if (placements.length === 0) {
      scene.add(rootAll);
      return rootAll;
    }

    const woodColPBR = createWeatheredWoodPBR(101, true);
    const woodFurnPBR = createWeatheredWoodPBR(145, false);
    const floorPBR = createMossyFlagstonePBR();
    const stoneBlockPBR = createWeatheredStoneBlockPBR();
    const lanternTex = createAntiqueLanternTexture();
    const ceramicTex = createRusticCeramicTexture();

    const { haloMat: lanternHaloMat } = createLanternGlowMaterials(scope);
    const lanternHaloGeo = scope.trackGeometry(createLanternHaloGeometry(0.95));
    this.lanternHaloMatRef = lanternHaloMat;

    const lanternBodyMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        map: lanternTex,
        emissive: new THREE.Color(0xe65c1c),
        emissiveMap: lanternTex,
        emissiveIntensity: 0,
        roughness: 0.80,
        metalness: 0.0,
      })
    );
    this.lanternMatRef = lanternBodyMat;

    const mat = {
      woodColumn: scope.trackMaterial(new THREE.MeshStandardMaterial({
        map: woodColPBR.map,
        bumpMap: woodColPBR.bumpMap,
        bumpScale: 0.04,
        roughnessMap: woodColPBR.roughnessMap,
        roughness: 0.80,
        metalness: 0.02,
      })),
      woodBeam: scope.trackMaterial(new THREE.MeshStandardMaterial({
        color: 0x876a5a,
        map: woodFurnPBR.map,
        bumpMap: woodFurnPBR.bumpMap,
        bumpScale: 0.032,
        roughnessMap: woodFurnPBR.roughnessMap,
        roughness: 0.85,
        metalness: 0.02,
      })),
      woodFurniture: scope.trackMaterial(new THREE.MeshStandardMaterial({
        color: 0x9c7b68,
        map: woodFurnPBR.map,
        bumpMap: woodFurnPBR.bumpMap,
        bumpScale: 0.028,
        roughnessMap: woodFurnPBR.roughnessMap,
        roughness: 0.72,
        metalness: 0.02,
      })),
      woodSeatWorn: scope.trackMaterial(new THREE.MeshStandardMaterial({
        color: 0xa68570,
        map: woodFurnPBR.map,
        bumpMap: woodFurnPBR.bumpMap,
        bumpScale: 0.018,
        roughness: 0.56,
        metalness: 0.02,
      })),
      stoneBlock: scope.trackMaterial(new THREE.MeshStandardMaterial({
        map: stoneBlockPBR.map,
        bumpMap: stoneBlockPBR.bumpMap,
        bumpScale: 0.038,
        roughnessMap: stoneBlockPBR.roughnessMap,
        roughness: 0.90,
        metalness: 0.02,
      })),
      stoneFloor: scope.trackMaterial(new THREE.MeshStandardMaterial({
        map: floorPBR.map,
        bumpMap: floorPBR.bumpMap,
        bumpScale: 0.044,
        roughnessMap: floorPBR.roughnessMap,
        roughness: 0.92,
        metalness: 0.02,
      })),
      agedRidge: scope.trackMaterial(new THREE.MeshStandardMaterial({
        color: 0x5d5a4e,
        map: stoneBlockPBR.map,
        bumpMap: stoneBlockPBR.bumpMap,
        bumpScale: 0.03,
        roughness: 0.82,
        metalness: 0.08,
      })),
      agedFinial: scope.trackMaterial(new THREE.MeshStandardMaterial({
        color: 0x5c5342,
        map: stoneBlockPBR.map,
        bumpMap: stoneBlockPBR.bumpMap,
        bumpScale: 0.026,
        roughness: 0.68,
        metalness: 0.35,
      })),
      darkIron: scope.trackMaterial(new THREE.MeshStandardMaterial({
        color: 0x352c26,
        roughness: 0.78,
        metalness: 0.45,
      })),
      tileBase: scope.trackMaterial(new THREE.MeshStandardMaterial({
        map: createRoofTileTexture(),
        roughness: 0.72,
        metalness: 0.14,
        side: THREE.DoubleSide,
      })),
      roofUnder: scope.trackMaterial(new THREE.MeshStandardMaterial({
        color: 0x3a231b,
        roughness: 0.90,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })),
      ceramic: scope.trackMaterial(new THREE.MeshStandardMaterial({
        map: ceramicTex,
        roughness: 0.36,
        metalness: 0.04,
      })),
      ceramicPlain: scope.trackMaterial(new THREE.MeshStandardMaterial({
        color: 0xc2c5bc,
        roughness: 0.38,
        metalness: 0.04,
      })),
      tasselRed: scope.trackMaterial(new THREE.MeshStandardMaterial({
        color: 0x7e251c,
        roughness: 0.88,
        metalness: 0.0,
      })),
      invisibleCollider: scope.trackMaterial(new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      })),
    };

    // Shared geometries
    const lowerCoreGeo = scope.trackGeometry(new THREE.CylinderGeometry(4.06, 4.12, 0.218, 6));
    const upperCoreGeo = scope.trackGeometry(new THREE.CylinderGeometry(3.56, 3.60, 0.216, 6));
    const pavingGeo = scope.trackGeometry(new THREE.CylinderGeometry(3.52, 3.53, 0.012, 6));
    const drumPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.285, 0.0),
      new THREE.Vector2(0.295, 0.05),
      new THREE.Vector2(0.275, 0.13),
      new THREE.Vector2(0.235, 0.185),
      new THREE.Vector2(0.245, 0.205),
      new THREE.Vector2(0.215, 0.235),
      new THREE.Vector2(0.0, 0.235),
    ];
    const drumGeo = scope.trackGeometry(new THREE.LatheGeometry(drumPts, 16));
    const plinthGeo = scope.trackGeometry(new THREE.BoxGeometry(0.62, 0.11, 0.62));
    const colGeo = scope.trackGeometry(new THREE.CylinderGeometry(0.192, 0.205, 3.38, 16));
    const padGeo = scope.trackGeometry(new THREE.BoxGeometry(0.46, 0.12, 0.46));

    const lathePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const y = (t - 0.5) * 0.68;
      const rib = Math.sin(t * Math.PI * 10) * 0.008;
      const r = Math.max(0.11, 0.33 * Math.pow(Math.sin(t * Math.PI), 0.62) + rib);
      lathePts.push(new THREE.Vector2(r, y));
    }
    const lanternBodyGeo = scope.trackGeometry(new THREE.LatheGeometry(lathePts, 14));

    const roofFacesTop = Array.from({ length: 6 }, (_, f) => scope.trackGeometry(createRoofFaceGeo(f, 12, 12, 0.0)));
    const roofFacesUnder = Array.from({ length: 6 }, (_, f) => scope.trackGeometry(createRoofFaceGeo(f, 12, 12, -0.075)));

    const finialPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.30, 0.0),
      new THREE.Vector2(0.28, 0.10),
      new THREE.Vector2(0.20, 0.14),
      new THREE.Vector2(0.22, 0.22),
      new THREE.Vector2(0.15, 0.27),
      new THREE.Vector2(0.23, 0.42),
      new THREE.Vector2(0.18, 0.58),
      new THREE.Vector2(0.07, 0.72),
      new THREE.Vector2(0.0, 0.80),
    ];
    const finialGeo = scope.trackGeometry(new THREE.LatheGeometry(finialPts, 12));

    for (let idx = 0; idx < placements.length; idx++) {
      const cfg = placements[idx];
      const pavilion = new THREE.Group();
      pavilion.position.set(cfg.x, cfg.y, cfg.z);
      pavilion.rotation.y = cfg.rotY ?? Math.PI / 6;
      pavilion.scale.setScalar(cfg.scale ?? 0.58);

      // 1. Nền đá 2 bậc + sân lát đá rêu + 6 đế cột đá
      const lowerCore = new THREE.Mesh(lowerCoreGeo, mat.stoneBlock);
      lowerCore.rotation.y = Math.PI / 6;
      lowerCore.position.y = 0.109;
      lowerCore.castShadow = true;
      lowerCore.receiveShadow = true;
      lowerCore.userData.isWalkableGround = true;
      lowerCore.userData.isPlayerObstacle = false;
      pavilion.add(lowerCore);

      const upperCore = new THREE.Mesh(upperCoreGeo, mat.stoneBlock);
      upperCore.rotation.y = Math.PI / 6;
      upperCore.position.y = 0.22 + 0.108;
      upperCore.castShadow = true;
      upperCore.receiveShadow = true;
      upperCore.userData.isWalkableGround = true;
      upperCore.userData.isPlayerObstacle = false;
      pavilion.add(upperCore);

      const paving = new THREE.Mesh(pavingGeo, mat.stoneFloor);
      paving.rotation.y = Math.PI / 6;
      paving.position.y = 0.442;
      paving.receiveShadow = true;
      paving.userData.isWalkableGround = true;
      paving.userData.isPlayerObstacle = false;
      pavilion.add(paving);

      const colRadius = 3.12;
      const yStart = 0.784;
      const colH = 3.38;
      const beamY = 4.04;

      for (let i = 0; i < 6; i++) {
        const a = i * (Math.PI / 3);
        const px = Math.cos(a) * colRadius;
        const pz = Math.sin(a) * colRadius;

        const baseGrp = new THREE.Group();
        baseGrp.position.set(px, 0.446, pz);
        baseGrp.rotation.y = -a;
        const plinth = new THREE.Mesh(plinthGeo, mat.stoneBlock);
        plinth.position.y = 0.055;
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        baseGrp.add(plinth);
        const drum = new THREE.Mesh(drumGeo, mat.stoneBlock);
        drum.position.y = 0.108;
        drum.castShadow = true;
        drum.receiveShadow = true;
        baseGrp.add(drum);
        pavilion.add(baseGrp);

        const shaft = new THREE.Mesh(colGeo, mat.woodColumn);
        shaft.position.set(px, yStart + colH * 0.5, pz);
        shaft.castShadow = true;
        shaft.receiveShadow = true;
        pavilion.add(shaft);

        const pad = new THREE.Mesh(padGeo, mat.woodBeam);
        pad.position.set(px, yStart + colH - 0.05, pz);
        pad.rotation.y = -a;
        pad.castShadow = true;
        pavilion.add(pad);

        // Xà ngang & kèo mái
        const a1 = (i + 1) * (Math.PI / 3);
        const p0 = new THREE.Vector3(px, beamY, pz);
        const p1 = new THREE.Vector3(Math.cos(a1) * colRadius, beamY, Math.sin(a1) * colRadius);
        const dir = new THREE.Vector3().subVectors(p1, p0);
        const len = dir.length();
        const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
        const edgeAngle = Math.atan2(dir.z, dir.x);
        const outward = new THREE.Vector3(mid.x, 0, mid.z).normalize();

        const beam = new THREE.Mesh(new THREE.BoxGeometry(len + 0.14, 0.22, 0.24), mat.woodBeam);
        beam.position.copy(mid);
        beam.rotation.y = -edgeAngle;
        beam.castShadow = true;
        pavilion.add(beam);

        const purlin = new THREE.Mesh(new THREE.BoxGeometry(len * 1.14, 0.12, 0.16), mat.woodBeam);
        purlin.position.copy(mid).addScaledVector(outward, 0.34);
        purlin.position.y = beamY + 0.15;
        purlin.rotation.y = -edgeAngle;
        pavilion.add(purlin);

        const rafterCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(p0.x, 4.14, p0.z),
          new THREE.Vector3(p0.x * 0.5, 5.12, p0.z * 0.5),
          new THREE.Vector3(0, 6.60, 0),
        ]);
        const rafter = new THREE.Mesh(new THREE.TubeGeometry(rafterCurve, 10, 0.072, 6, false), mat.woodBeam);
        rafter.userData.isPlayerObstacle = false;
        rafter.userData.isCameraCollider = false;
        pavilion.add(rafter);
      }

      // 2. Mái lục giác cong đồng bộ ngói với Cửa Hàng
      for (let face = 0; face < 6; face++) {
        const topMesh = new THREE.Mesh(roofFacesTop[face], mat.tileBase);
        topMesh.castShadow = true;
        topMesh.receiveShadow = true;
        pavilion.add(topMesh);
        const underMesh = new THREE.Mesh(roofFacesUnder[face], mat.roofUnder);
        pavilion.add(underMesh);

        const ridgePts: THREE.Vector3[] = [];
        for (let k = 0; k <= 16; k++) {
          const pt = evalRoofPoint(face, k / 16, -0.5);
          pt.y += 0.088;
          ridgePts.push(pt);
        }
        const a = face * (Math.PI / 3);
        const endPt = ridgePts[ridgePts.length - 1];
        ridgePts.push(new THREE.Vector3(endPt.x + Math.cos(a) * 0.28, endPt.y + 0.14, endPt.z + Math.sin(a) * 0.28));
        ridgePts.push(new THREE.Vector3(endPt.x + Math.cos(a) * 0.50, endPt.y + 0.32, endPt.z + Math.sin(a) * 0.50));
        const ridgeMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ridgePts), 18, 0.082, 8, false), mat.agedRidge);
        ridgeMesh.castShadow = true;
        pavilion.add(ridgeMesh);

        const tipPt = ridgePts[ridgePts.length - 1];
        const tipCap = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.18, 6), mat.agedRidge);
        tipCap.position.copy(tipPt);
        tipCap.rotation.z = -Math.PI * 0.28;
        tipCap.rotation.y = -a;
        pavilion.add(tipCap);

        const eavePts: THREE.Vector3[] = [];
        for (let k = 0; k <= 14; k++) {
          const pt = evalRoofPoint(face, 1.0, (k / 14) - 0.5);
          pt.y -= 0.032;
          eavePts.push(pt);
        }
        const eaveTrim = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(eavePts), 16, 0.068, 6, false),
          mat.woodBeam
        );
        pavilion.add(eaveTrim);
      }

      const finial = new THREE.Mesh(finialGeo, mat.agedFinial);
      finial.position.y = ROOF.yApex - 0.04;
      finial.castShadow = true;
      pavilion.add(finial);

      // 3. 6 đèn lồng lụa cam đỏ cổ dưới 6 góc mái (tỏa sáng ban đêm)
      for (let i = 0; i < 6; i++) {
        const cornerPt = evalRoofPoint(i, 1.0, -0.5);
        const a = i * (Math.PI / 3);
        const pivot = new THREE.Group();
        pivot.position.set(cornerPt.x + Math.cos(a) * 0.24, cornerPt.y + 0.10, cornerPt.z + Math.sin(a) * 0.24);
        pivot.userData.phase = idx * 0.7 + i * 1.1;
        this.lanternPivots.push(pivot);

        const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 6), mat.darkIron);
        hook.position.y = -0.11;
        const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.155, 0.07, 10), mat.darkIron);
        topCap.position.y = -0.25;
        const body = new THREE.Mesh(lanternBodyGeo, lanternBodyMat);
        body.position.y = -0.62;
        const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.11, 0.065, 10), mat.darkIron);
        botCap.position.y = -0.98;
        const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.044, 0.28, 8), mat.tasselRed);
        tassel.position.y = -1.24;
        const halo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
        halo.position.y = -0.62;

        [hook, topCap, body, botCap, tassel, halo].forEach((m) => {
          m.userData.isCameraCollider = false;
          m.userData.isPlayerObstacle = false;
        });
        pivot.add(hook, topCap, body, botCap, tassel, halo);
        pavilion.add(pivot);
      }

      // 4. Bàn trà tròn gỗ cổ, ấm chén & 4 ghế đôn vuông
      const floorY = 0.448;
      const table = new THREE.Group();
      table.position.y = floorY;
      const tableH = 0.80;
      const tableR = 0.96;

      const tTop = new THREE.Mesh(new THREE.CylinderGeometry(tableR, tableR * 0.985, 0.068, 24), mat.woodFurniture);
      tTop.position.y = tableH - 0.034;
      tTop.castShadow = true;
      tTop.receiveShadow = true;
      tTop.userData.isPlayerObstacle = true;
      table.add(tTop);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.075, tableH - 0.04, 0.075), mat.woodFurniture);
        leg.position.set(Math.cos(a) * 0.78, (tableH - 0.04) * 0.5, Math.sin(a) * 0.78);
        leg.rotation.y = -a;
        leg.castShadow = true;
        table.add(leg);
      }
      const stretcher = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.028, 6, 20), mat.woodFurniture);
      stretcher.rotation.x = Math.PI / 2;
      stretcher.position.y = 0.18;
      table.add(stretcher);

      // Ấm trà sứ trắng đầy đủ: thân ấm, chân đế, nắp & núm nắp, vòi rót cong, quai cầm cong
      const teapotGrp = new THREE.Group();
      teapotGrp.name = `Teapot_${idx}`;
      teapotGrp.position.y = tableH;
      const potMat = new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.30, metalness: 0.06 });

      const potBase = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.024, 16), potMat);
      potBase.position.y = 0.012;
      teapotGrp.add(potBase);

      const potBody = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), potMat);
      potBody.scale.set(1, 0.78, 1);
      potBody.position.y = 0.125;
      teapotGrp.add(potBody);

      const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.026, 16), potMat);
      potLid.position.y = 0.238;
      teapotGrp.add(potLid);

      const potKnob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), potMat);
      potKnob.position.y = 0.266;
      teapotGrp.add(potKnob);

      // Vòi rót trà cong vươn lên (+X)
      const spoutCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.135, 0.105, 0),
        new THREE.Vector3(0.215, 0.125, 0),
        new THREE.Vector3(0.255, 0.195, 0),
        new THREE.Vector3(0.285, 0.230, 0),
      ]);
      const potSpout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 12, 0.022, 8, false), potMat);
      teapotGrp.add(potSpout);

      // Quai cầm cong đối diện vòi (-X)
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.125, 0.195, 0),
        new THREE.Vector3(-0.235, 0.205, 0),
        new THREE.Vector3(-0.255, 0.125, 0),
        new THREE.Vector3(-0.210, 0.068, 0),
        new THREE.Vector3(-0.130, 0.078, 0),
      ]);
      const potHandle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 14, 0.018, 8, false), potMat);
      teapotGrp.add(potHandle);

      teapotGrp.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.userData.isPlayerObstacle = false;
          o.userData.isCameraCollider = false;
          o.castShadow = true;
        }
      });
      table.add(teapotGrp);
      // Đặt 4 tách trà gốm trắng lệch nhẹ sang phía tay phải người ngồi (khớp đúng vị trí tay phải vươn lấy trà)
      const cupRadius = 0.80;
      const cupScaleInv = 1 / (cfg.scale ?? 0.58);
      const cupMatShared = new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.35, metalness: 0.04 });
      const cupLiqMat = new THREE.MeshBasicMaterial({ color: 0xc28a38, transparent: true, opacity: 0.88 });
      for (let s = 0; s < 4; s++) {
        const ca = (s * Math.PI) / 2 + Math.PI / 4 - 0.24;
        const cid = `hex_pav_${idx}_chair_${s}`;
        const cupGrp = new THREE.Group();
        cupGrp.name = `TeaCup_${cid}`;
        cupGrp.position.set(Math.cos(ca) * cupRadius, tableH, Math.sin(ca) * cupRadius);
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.038 * cupScaleInv, 0.025 * cupScaleInv, 0.050 * cupScaleInv, 14),
          cupMatShared
        );
        body.position.y = 0.025 * cupScaleInv;
        body.userData.isPlayerObstacle = false;
        body.userData.isCameraCollider = false;
        cupGrp.add(body);
        const liq = new THREE.Mesh(new THREE.CircleGeometry(0.033 * cupScaleInv, 14), cupLiqMat);
        liq.rotation.x = -Math.PI / 2;
        liq.position.y = 0.046 * cupScaleInv;
        liq.userData.isPlayerObstacle = false;
        liq.userData.isCameraCollider = false;
        cupGrp.add(liq);
        table.add(cupGrp);
        this.chairCups.set(cid, cupGrp);
      }
      pavilion.add(table);

      const tuckedRadius = 1.04;
      const pulledRadius = 1.32;
      const pullYawOffsets = [0.24, -0.28, 0.21, -0.26];
      const pavRotY = cfg.rotY ?? Math.PI / 6;
      const pavScale = cfg.scale ?? 0.58;

      for (let s = 0; s < 4; s++) {
        const baseAngle = (s * Math.PI) / 2 + Math.PI / 4;
        const chairId = `hex_pav_${idx}_chair_${s}`;
        const restPos = new THREE.Vector3(Math.cos(baseAngle) * tuckedRadius, floorY, Math.sin(baseAngle) * tuckedRadius);
        const pulledPos = new THREE.Vector3(Math.cos(baseAngle) * pulledRadius, floorY, Math.sin(baseAngle) * pulledRadius);
        const restRotY = -baseAngle;
        const pulledRotY = restRotY + pullYawOffsets[s];

        const stoolGrp = new THREE.Group();
        stoolGrp.position.copy(restPos);
        stoolGrp.rotation.y = restRotY;

        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.48), mat.woodSeatWorn);
        seat.position.y = 0.435;
        seat.castShadow = true;
        seat.receiveShadow = true;
        stoolGrp.add(seat);

        const legOff = 0.185;
        [
          [legOff, legOff], [-legOff, legOff],
          [legOff, -legOff], [-legOff, -legOff],
        ].forEach(([lx, lz]) => {
          const sLeg = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.41, 0.052), mat.woodFurniture);
          sLeg.position.set(lx, 0.205, lz);
          sLeg.castShadow = true;
          stoolGrp.add(sLeg);
        });

        stoolGrp.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.userData.chairId = chairId;
            child.userData.isPlayerObstacle = false;
            child.userData.isCameraCollider = false;
          }
        });

        this.interactiveChairs.push({
          id: chairId,
          label: `Ghế Đình Lục Giác ${s + 1}`,
          group: stoolGrp,
          pavilionCfg: cfg,
          pavilionRotY: pavRotY,
          pavilionScale: pavScale,
          restPos,
          pulledPos,
          restRotY,
          pulledRotY,
          isPulled: false,
          progress: 0,
        });
        pavilion.add(stoolGrp);
      }

      rootAll.add(pavilion);
    }

    for (const c of this.interactiveChairs) {
      markNoMergeSubtree(c.group);
    }
    for (const p of this.lanternPivots) {
      markNoMergeSubtree(p);
    }
    for (const cup of this.chairCups.values()) {
      markNoMergeSubtree(cup);
    }
    mergeStaticMeshesByMaterial(rootAll);
    scene.add(rootAll);
    scope.trackObject(rootAll, true);
    scope.addDisposer(() => {
      this.rootGroup = null;
      this.activePlacements = [];
      this.interactiveChairs = [];
      this.chairCups.clear();
      this.lanternPivots = [];
      this.lanternMatRef = null;
      this.lanternHaloMatRef = null;
    });

    return rootAll;
  }

  public static getWalkableHeight(wx: number, wz: number): number {
    for (let i = 0; i < this.activePlacements.length; i++) {
      const p = this.activePlacements[i];
      const sc = p.scale ?? 0.58;
      const d = Math.hypot(wx - p.x, wz - p.z) / sc;
      if (d <= 3.55) {
        return p.y + 0.448 * sc;
      }
      if (d <= 4.15) {
        return p.y + 0.22 * sc;
      }
    }
    return -999;
  }

  public static update(dt: number, elapsed: number, nightFactor: number): void {
    const nightGlow = updateLanternGlowMaterials({ haloMat: this.lanternHaloMatRef }, nightFactor);
    if (this.lanternMatRef) {
      this.lanternMatRef.emissiveIntensity = nightGlow * 2.2;
    }

    for (let i = 0; i < this.interactiveChairs.length; i++) {
      const c = this.interactiveChairs[i];
      const target = c.isPulled ? 1 : 0;
      if (Math.abs(c.progress - target) > 0.001) {
        const step = dt * 2.1;
        c.progress = target > c.progress ? Math.min(1, c.progress + step) : Math.max(0, c.progress - step);
        const eased = c.progress * c.progress * (3 - 2 * c.progress);
        c.group.position.lerpVectors(c.restPos, c.pulledPos, eased);
        c.group.rotation.y = THREE.MathUtils.lerp(c.restRotY, c.pulledRotY, eased);
      }
    }

    for (let i = 0; i < this.lanternPivots.length; i++) {
      const pivot = this.lanternPivots[i];
      const ph = pivot.userData.phase ?? 0;
      pivot.rotation.z = Math.sin(elapsed * 1.2 + ph) * 0.044;
      pivot.rotation.x = Math.cos(elapsed * 0.95 + ph * 1.2) * 0.028;
    }
  }
}
