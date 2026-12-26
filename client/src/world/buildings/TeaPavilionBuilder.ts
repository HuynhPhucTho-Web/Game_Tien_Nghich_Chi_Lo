import * as THREE from 'three';
import { ResourceScope } from '../../resources/ResourceScope.js';
import { TeaSeatDef } from '../../data/archipelagoData.js';
import {
  createLanternGlowMaterials,
  createLanternGroundGlowGeometry,
  updateLanternGlowMaterials,
} from './StoneLanternBuilder.js';

export interface TeaPavilionConfig {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
}

export const DAO_HOA_PAVILION_CFG: TeaPavilionConfig = {
  x: -66.2,
  y: -1.72,
  z: 38.5,
  rotY: 2.097, // Front stairs (+Z local) face NE directly toward Bridge 4 road (-60.2, 34.9)
  scale: 0.735,
};

export interface PavilionChairSeat extends TeaSeatDef {
  chairId: string;
}

interface InteractiveChair {
  id: string;
  label: string;
  group: THREE.Group;
  restPos: THREE.Vector3;
  pulledPos: THREE.Vector3;
  restRotY: number;
  pulledRotY: number;
  isPulled: boolean;
  progress: number;
  seatOffsetZ: number;
}

function hash2D(ix: number, iz: number): number {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x: number, z: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D(x * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return value;
}

function ridgedFbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.55;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < octaves; i++) {
    let n = valueNoise2D(x * freq, z * freq);
    n = 1.0 - Math.abs(n * 2.0 - 1.0);
    n = n * n * weight;
    weight = Math.min(1.0, Math.max(0.0, n * 1.6));
    value += n * amp;
    freq *= 2.1;
    amp *= 0.5;
  }
  return value;
}

function getMountainHeight(wx: number, wz: number): number {
  const g1 = Math.exp(-((wx - 10.3) ** 2 / 14.5 + (wz + 6.4) ** 2 / 12.0)) * 9.2;
  const g2 = Math.exp(-((wx - 13.6) ** 2 / 9.5 + (wz + 4.5) ** 2 / 9.0)) * 6.1;
  const g3 = Math.exp(-((wx - 7.1) ** 2 / 8.5 + (wz + 6.8) ** 2 / 8.5)) * 5.0;
  const g4 = Math.exp(-((wx - 9.4) ** 2 / 5.5 + (wz + 4.1) ** 2 / 4.2)) * 3.8;

  const baseEnv =
    Math.max(g1, g2, g3, g4) + 0.16 * (g1 + g2 + g3 + g4 - Math.max(g1, g2, g3, g4));

  const ridge = ridgedFbm2D(wx * 0.24 + 4.1, wz * 0.24 - 2.3, 4);
  const detail = fbm2D(wx * 0.55 - 1.7, wz * 0.55 + 3.2, 4);
  let h = baseEnv * (0.66 + 0.42 * ridge) + (detail - 0.5) * Math.min(1.2, baseEnv * 0.22);

  if (wz > -3.2) {
    const t = THREE.MathUtils.clamp((wz + 3.2) / 1.8, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    h *= 1 - smooth;
  }

  const dx = (wx - 10.5) / 8.2;
  const dz = (wz + 6.2) / 6.8;
  const r2 = dx * dx + dz * dz;
  const edgeMask = THREE.MathUtils.clamp(1.0 - Math.pow(r2, 2.2), 0, 1);
  return Math.max(0, h * edgeMask);
}

function createNoiseCanvas(
  size: number,
  baseRGB: [number, number, number],
  variance: number,
  mossAmount = 0.14,
  cracks = true,
  brickLines = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size * 16; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 5 + 1;
    const v = (Math.random() - 0.5) * variance;
    ctx.fillStyle = `rgba(${Math.max(0, baseRGB[0] + v)},${Math.max(0, baseRGB[1] + v)},${Math.max(0, baseRGB[2] + v)}, 0.35)`;
    ctx.fillRect(x, y, r, r);
  }

  if (brickLines) {
    ctx.strokeStyle = 'rgba(26, 28, 30, 0.42)';
    ctx.lineWidth = 2;
    for (let y = 0; y < size; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = off; x < size; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
  }

  if (mossAmount > 0) {
    for (let i = 0; i < Math.floor(size * mossAmount); i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rad = Math.random() * 20 + 6;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, rad);
      grad.addColorStop(0, 'rgba(60, 86, 46, 0.48)');
      grad.addColorStop(1, 'rgba(60, 86, 46, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (cracks) {
    ctx.strokeStyle = 'rgba(26, 28, 32, 0.24)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) {
      let x = Math.random() * size;
      let y = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (Math.random() - 0.5) * 34;
        y += (Math.random() - 0.5) * 34;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  return canvas;
}

function createWoodTexture(
  baseRGB: [number, number, number],
  darkRGB: [number, number, number],
  lightRGB: [number, number, number],
  rx = 1,
  ry = 2
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 130; i++) {
    const x = Math.random() * size;
    const col = Math.random() > 0.35 ? darkRGB : lightRGB;
    ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]}, ${0.15 + Math.random() * 0.34})`;
    ctx.lineWidth = 0.8 + Math.random() * 2.0;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const drift = (Math.random() - 0.5) * 12;
    ctx.bezierCurveTo(x + drift, size * 0.33, x - drift, size * 0.66, x + drift * 0.5, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoofTileTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colorCanvas = createNoiseCanvas(size, [42, 66, 65], 18, 0.08, false, false);
  const ctx = colorCanvas.getContext('2d')!;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#555';
  bctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 16) {
    ctx.fillStyle = 'rgba(12, 20, 20, 0.54)';
    ctx.fillRect(x, 0, 3, size);
    ctx.fillStyle = 'rgba(98, 128, 122, 0.18)';
    ctx.fillRect(x + 4, 0, 5, size);
    const grad = bctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#111');
    grad.addColorStop(0.5, '#eee');
    grad.addColorStop(1, '#111');
    bctx.fillStyle = grad;
    bctx.fillRect(x, 0, 16, size);
  }
  for (let y = 0; y < size; y += 22) {
    ctx.fillStyle = 'rgba(12, 16, 22, 0.42)';
    ctx.fillRect(0, y, size, 3);
    bctx.fillStyle = 'rgba(0,0,0,0.45)';
    bctx.fillRect(0, y, size, 3);
  }
  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 2.5);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(5, 2.5);
  return { map, bumpMap };
}

function createWaterFlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(58, 138, 162, 0.85)');
  grad.addColorStop(0.28, 'rgba(115, 198, 220, 0.95)');
  grad.addColorStop(0.5, 'rgba(178, 232, 245, 0.98)');
  grad.addColorStop(0.72, 'rgba(115, 198, 220, 0.95)');
  grad.addColorStop(1, 'rgba(58, 138, 162, 0.85)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = `rgba(245, 253, 255, ${0.18 + Math.random() * 0.45})`;
    ctx.fillRect(x, y, 2 + Math.random() * 5, 24 + Math.random() * 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 215, 135, 0.85)');
  grad.addColorStop(0.35, 'rgba(255, 165, 65, 0.35)');
  grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSolidRock(r: number, detail = 2, seed = 1): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const f =
      1 +
      Math.sin(vx * 1.4 + seed) * 0.12 +
      Math.cos(vy * 1.6 + seed * 1.3) * 0.1 +
      Math.sin(vz * 1.5 + seed * 0.7) * 0.12;
    pos.setXYZ(i, vx * f, vy * f, vz * f);
  }
  geo.computeVertexNormals();
  return geo;
}

function createWaterRibbon(
  curve: THREE.CatmullRomCurve3,
  widthStart: number,
  widthEnd: number,
  segments = 32
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const points = curve.getPoints(segments);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = points[i];
    const halfW = THREE.MathUtils.lerp(widthStart, widthEnd, t) / 2;
    positions.push(p.x - halfW, p.y, p.z);
    positions.push(p.x, p.y + 0.04, p.z + 0.04);
    positions.push(p.x + halfW, p.y, p.z);
    uvs.push(0, t * 2.5, 0.5, t * 2.5, 1, t * 2.5);
  }
  for (let i = 0; i < segments; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    indices.push(r0, r0 + 1, r1 + 1, r0, r1 + 1, r1);
    indices.push(r0 + 1, r0 + 2, r1 + 2, r0 + 1, r1 + 2, r1 + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds and animates the Trà Đình Thủy Tạ pavilion on Đào Hoa Thủy Tạ,
 * including walkable surface math, rotating waterwheel, waterfall, and interactive chairs.
 */
export class TeaPavilionBuilder {
  private static rootGroup: THREE.Group | null = null;
  private static waterwheelGroup: THREE.Group | null = null;
  private static waterfallTex: THREE.CanvasTexture | null = null;
  private static channelWaterTex: THREE.CanvasTexture | null = null;
  private static lanternMat: THREE.MeshStandardMaterial | null = null;
  private static groundGlowMat: THREE.MeshBasicMaterial | null = null;
  private static interiorLight: THREE.PointLight | null = null;
  private static glowSprites: THREE.Sprite[] = [];
  private static splashParticles: THREE.Mesh[] = [];
  private static animatedRipples: THREE.Mesh[] = [];
  private static interactiveChairs: InteractiveChair[] = [];
  private static chairCups = new Map<string, THREE.Object3D>();
  private static config: TeaPavilionConfig = DAO_HOA_PAVILION_CFG;

  public static setCupVisibleForChair(chairId: string, visible: boolean): void {
    const cup = this.chairCups.get(chairId);
    if (cup) cup.visible = visible;
  }

  /** Converts a world (wx, wz) point into local Trà Đình Thủy Tạ coordinates. */
  public static worldToLocal(wx: number, wz: number): { lx: number; lz: number } {
    const cfg = this.config;
    const dx = wx - cfg.x;
    const dz = wz - cfg.z;
    const cos = Math.cos(cfg.rotY);
    const sin = Math.sin(cfg.rotY);
    const lx = (dx * cos - dz * sin) / cfg.scale;
    const lz = (dx * sin + dz * cos) / cfg.scale;
    return { lx, lz };
  }

  /** Converts local (lx, lz) pavilion coordinates to world (wx, wz). */
  public static localToWorld(lx: number, lz: number): { wx: number; wz: number } {
    const cfg = this.config;
    const cos = Math.cos(cfg.rotY);
    const sin = Math.sin(cfg.rotY);
    return {
      wx: cfg.x + (lx * cos + lz * sin) * cfg.scale,
      wz: cfg.z + (-lx * sin + lz * cos) * cfg.scale,
    };
  }

  /** Computes the world seat target for a given chair (in its pulled-out position if applicable). */
  private static buildSeatTarget(c: InteractiveChair): PavilionChairSeat {
    const yaw = c.pulledRotY;
    const lx = c.pulledPos.x + Math.sin(yaw) * c.seatOffsetZ;
    const lz = c.pulledPos.z + Math.cos(yaw) * c.seatOffsetZ;
    const { wx, wz } = this.localToWorld(lx, lz);
    const wy = this.config.y + (1.67 + 0.08) * this.config.scale;
    return {
      id: c.id,
      chairId: c.id,
      tableName: c.label,
      x: wx,
      y: wy,
      z: wz,
      facingYaw: this.config.rotY + yaw,
    };
  }

  /** Computes the two left/right side stand positions in local coordinates and picks the clearest one near (playerWx, playerWz). */
  public static getChairSidePos(chairId: string, playerWx: number, playerWz: number): { x: number; z: number } | null {
    const c = this.interactiveChairs.find((item) => item.id === chairId);
    if (!c) return null;
    const yaw = c.pulledRotY;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const localForwardOffset = 0.48;
    const sideDist = 0.92;

    const candidates: { lx: number; lz: number; wx: number; wz: number }[] = [-sideDist, sideDist].map((sideSign) => {
      const lx = c.pulledPos.x + cosY * sideSign + sinY * localForwardOffset;
      const lz = c.pulledPos.z - sinY * sideSign + cosY * localForwardOffset;
      const world = this.localToWorld(lx, lz);
      return { lx, lz, wx: world.wx, wz: world.wz };
    });

    // Reject side points overlapping another chair or the tea table
    const valid = candidates.filter((cand) => {
      if (Math.abs(cand.lx) < 1.32 && Math.abs(cand.lz) < 0.82) return false;
      for (let i = 0; i < this.interactiveChairs.length; i++) {
        const other = this.interactiveChairs[i];
        if (other.id === c.id) continue;
        const ox = other.isPulled ? other.pulledPos.x : other.restPos.x;
        const oz = other.isPulled ? other.pulledPos.z : other.restPos.z;
        if (Math.hypot(cand.lx - ox, cand.lz - oz) < 0.72) return false;
      }
      return true;
    });

    const pool = valid.length > 0 ? valid : candidates;
    let best = pool[0];
    let bestDist = Math.hypot(playerWx - best.wx, playerWz - best.wz);
    for (let i = 1; i < pool.length; i++) {
      const d = Math.hypot(playerWx - pool[i].wx, playerWz - pool[i].wz);
      if (d < bestDist) {
        bestDist = d;
        best = pool[i];
      }
    }
    return { x: best.wx, z: best.wz };
  }

  /** Returns true once the chair has finished sliding out so the player can step in and sit. */
  public static isChairPulledReady(chairId: string): boolean {
    const c = this.interactiveChairs.find((item) => item.id === chairId);
    return !!(c && c.isPulled && c.progress >= 0.98);
  }

  /** Finds a specific chair/stool by id and returns its world seat target. */
  public static getChairById(chairId: string): PavilionChairSeat | null {
    for (let i = 0; i < this.interactiveChairs.length; i++) {
      if (this.interactiveChairs[i].id === chairId) {
        return this.buildSeatTarget(this.interactiveChairs[i]);
      }
    }
    return null;
  }

  /** Finds the closest chair/stool in the Tea Pavilion within maxDist meters. */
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

  public static getInteractiveRoot(): THREE.Group | null {
    return this.rootGroup;
  }

  /** Returns true if world (wx, wz) lies inside the Tea Pavilion deck, mountain, or pond footprint. */
  public static isPointInsideFootprint(wx: number, wz: number): boolean {
    const { lx, lz } = this.worldToLocal(wx, wz);
    if (lx >= -9.2 && lx <= 12.6 && lz >= -6.4 && lz <= 6.4) return true;
    if (lx >= -2.6 && lx <= 2.6 && lz >= 5.0 && lz <= 7.8) return true;
    if (lx >= 4.0 && lx <= 16.5 && lz >= -12.5 && lz <= 9.8) return true;
    return false;
  }

  /**
   * Computes exact walkable height (front stairs, outer stone deck, and interior wood floor)
   * for PlayerEntity and CameraController on Đào Hoa Thủy Tạ.
   */
  public static getWalkableHeight(wx: number, wz: number): number {
    const cfg = this.config;
    const { lx, lz } = this.worldToLocal(wx, wz);
    const s = cfg.scale;
    const baseY = cfg.y;
    const deckTop = baseY + 1.67 * s;
    const innerFloorTop = baseY + (1.67 + 0.08) * s;

    // 1. Interior elevated wood floor
    if (Math.abs(lx) <= 5.4 && Math.abs(lz) <= 3.2) {
      return innerFloorTop;
    }

    // 2. Main stone deck (leftEdge -8.2 .. rightEdge 11.4, depth -5.1 .. +5.1 + overhang)
    if (lx >= -8.38 && lx <= 11.58 && lz >= -5.28 && lz <= 5.28) {
      return deckTop;
    }

    // 3. Front stone stairs (stairW = 4.2, z from 5.28 to 7.08)
    if (Math.abs(lx) <= 2.2 && lz >= 5.28 && lz <= 7.45) {
      const t = THREE.MathUtils.clamp((7.25 - lz) / (7.25 - 5.28), 0, 1);
      return baseY + t * 1.67 * s;
    }

    return -999;
  }

  public static build(
    scene: THREE.Scene,
    scope: ResourceScope,
    cfg: TeaPavilionConfig = DAO_HOA_PAVILION_CFG
  ): THREE.Group {
    this.config = cfg;
    this.glowSprites = [];
    this.splashParticles = [];
    this.animatedRipples = [];
    this.interactiveChairs = [];

    const EPS = 0.005;
    const pavilion = new THREE.Group();
    pavilion.name = 'tra_dinh_thuy_ta';
    pavilion.position.set(cfg.x, cfg.y, cfg.z);
    pavilion.rotation.y = cfg.rotY;
    pavilion.scale.setScalar(cfg.scale);
    this.rootGroup = pavilion;

    // Materials & procedural textures
    const stoneTex = new THREE.CanvasTexture(createNoiseCanvas(512, [130, 127, 121], 32, 0.16, true, true));
    stoneTex.colorSpace = THREE.SRGBColorSpace;
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      bumpMap: stoneTex,
      bumpScale: 0.045,
      roughness: 0.93,
      metalness: 0.02,
    });

    const floorTex = new THREE.CanvasTexture(createNoiseCanvas(256, [114, 108, 100], 20, 0.05, true, false));
    floorTex.colorSpace = THREE.SRGBColorSpace;
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      bumpMap: floorTex,
      bumpScale: 0.025,
      roughness: 0.88,
    });

    const boulderTex = new THREE.CanvasTexture(createNoiseCanvas(256, [84, 88, 80], 38, 0.32, true, false));
    boulderTex.colorSpace = THREE.SRGBColorSpace;
    const boulderMat = new THREE.MeshStandardMaterial({
      map: boulderTex,
      bumpMap: boulderTex,
      bumpScale: 0.05,
      roughness: 0.95,
    });

    const terrainBumpTex = new THREE.CanvasTexture(createNoiseCanvas(256, [128, 128, 128], 60, 0, true, false));
    terrainBumpTex.wrapS = terrainBumpTex.wrapT = THREE.RepeatWrapping;
    terrainBumpTex.repeat.set(6, 6);
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: terrainBumpTex,
      bumpScale: 0.09,
      roughness: 0.94,
      metalness: 0.02,
    });

    const plasterTex = new THREE.CanvasTexture(createNoiseCanvas(256, [196, 186, 170], 22, 0.06, true, false));
    plasterTex.colorSpace = THREE.SRGBColorSpace;
    const plasterMat = new THREE.MeshStandardMaterial({
      map: plasterTex,
      bumpMap: plasterTex,
      bumpScale: 0.02,
      roughness: 0.92,
    });

    const mainWoodTex = createWoodTexture([84, 52, 34], [40, 22, 12], [112, 74, 48], 1, 2);
    const darkWoodTex = createWoodTexture([52, 30, 20], [24, 12, 8], [72, 46, 30], 1, 2);
    const furnWoodTex = createWoodTexture([98, 58, 36], [48, 26, 14], [128, 84, 54], 1, 1);

    const woodMat = new THREE.MeshStandardMaterial({
      map: mainWoodTex,
      bumpMap: mainWoodTex,
      bumpScale: 0.035,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      map: darkWoodTex,
      bumpMap: darkWoodTex,
      bumpScale: 0.035,
      roughness: 0.88,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const furnitureWoodMat = new THREE.MeshStandardMaterial({
      map: furnWoodTex,
      bumpMap: furnWoodTex,
      bumpScale: 0.025,
      roughness: 0.65,
      metalness: 0.05,
    });
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x842b24, roughness: 0.9 });
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xdbe6eb, roughness: 0.26, metalness: 0.08 });
    const jadeCeramicMat = new THREE.MeshStandardMaterial({ color: 0x3b736d, roughness: 0.28, metalness: 0.12 });

    const roofTexObj = createRoofTileTextures();
    const roofMat = new THREE.MeshStandardMaterial({
      map: roofTexObj.map,
      bumpMap: roofTexObj.bumpMap,
      bumpScale: 0.08,
      roughness: 0.8,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });

    const waterfallTex = createWaterFlowTexture();
    waterfallTex.repeat.set(1, 2.5);
    this.waterfallTex = waterfallTex;
    const waterfallMat = new THREE.MeshStandardMaterial({
      map: waterfallTex,
      color: 0xbcebf7,
      transparent: true,
      opacity: 0.86,
      roughness: 0.16,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const channelWaterTex = createWaterFlowTexture();
    channelWaterTex.repeat.set(1, 4.2);
    this.channelWaterTex = channelWaterTex;
    const channelWaterMat = new THREE.MeshStandardMaterial({
      map: channelWaterTex,
      color: 0x5ab0c7,
      transparent: true,
      opacity: 0.84,
      roughness: 0.15,
      metalness: 0.18,
    });

    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xf4fdff,
      transparent: true,
      opacity: 0.76,
      roughness: 0.7,
      depthWrite: false,
    });
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xe6f8ff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const ridgeStoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0xbab6ac,
      roughness: 0.84,
      side: THREE.DoubleSide,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a34e, roughness: 0.4, metalness: 0.72 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xffa030,
      emissiveIntensity: 1.5,
      roughness: 0.45,
    });
    this.lanternMat = lanternMat;

    const glowSpriteMat = new THREE.SpriteMaterial({
      map: createGlowSpriteTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.45,
    });

    const foliageMat1 = new THREE.MeshStandardMaterial({ color: 0x3a5930, roughness: 0.92, flatShading: true });
    const foliageMat2 = new THREE.MeshStandardMaterial({ color: 0x4e6e3e, roughness: 0.92, flatShading: true });

    // A. Foundation, Deck, Stairs & Stone Railings
    const leftEdge = -8.2;
    const rightEdge = 11.4;
    const baseW = rightEdge - leftEdge;
    const baseCenterX = (leftEdge + rightEdge) / 2;
    const baseD = 10.2;
    const baseH = 1.45;
    const deckH = 0.22;
    const deckOverhang = 0.18;
    const deckY = baseH + deckH;
    const deckFrontZ = baseD / 2 + deckOverhang;
    const wheelX = 9.4;
    const wheelZ = 1.5;

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(baseW, baseH, baseD), stoneMat);
    foundation.position.set(baseCenterX, baseH / 2, 0);
    foundation.castShadow = true;
    foundation.receiveShadow = true;
    pavilion.add(foundation);

    const deckTop = new THREE.Mesh(
      new THREE.BoxGeometry(baseW + deckOverhang * 2, deckH, baseD + deckOverhang * 2),
      ridgeStoneMat
    );
    deckTop.position.set(baseCenterX, baseH + deckH / 2 + EPS, 0);
    deckTop.receiveShadow = true;
    deckTop.userData.isWalkableGround = true;
    pavilion.add(deckTop);

    const innerFloor = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.08, 6.4), floorMat);
    innerFloor.position.set(0, deckY + 0.04 + EPS, 0);
    innerFloor.receiveShadow = true;
    innerFloor.userData.isWalkableGround = true;
    pavilion.add(innerFloor);

    const stairW = 4.2;
    const steps = 5;
    const stepDepth = 0.36;
    const stairRun = steps * stepDepth;
    for (let s = 0; s < steps; s++) {
      const h = (deckY - EPS) / steps;
      const stepH = h * (steps - s);
      const step = new THREE.Mesh(new THREE.BoxGeometry(stairW, stepH, stepDepth - EPS), stoneMat);
      step.position.set(0, stepH / 2, deckFrontZ + EPS + stepDepth / 2 + s * stepDepth);
      step.castShadow = true;
      step.receiveShadow = true;
      step.userData.isWalkableGround = true;
      step.userData.isCameraCollider = false;
      step.userData.isPlayerObstacle = false;
      pavilion.add(step);
    }

    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(0, 0);
    cheekShape.lineTo(stairRun + 0.1, 0);
    cheekShape.lineTo(stairRun + 0.1, 0.28);
    cheekShape.lineTo(0.2, deckY - EPS);
    cheekShape.lineTo(0, deckY - EPS);
    cheekShape.closePath();
    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, { depth: 0.36, bevelEnabled: false });
    cheekGeo.rotateY(-Math.PI / 2);
    [-stairW / 2 - EPS, stairW / 2 + 0.36 + EPS].forEach((sx) => {
      const cheek = new THREE.Mesh(cheekGeo, ridgeStoneMat);
      cheek.position.set(sx, 0, deckFrontZ + EPS);
      cheek.castShadow = true;
      cheek.receiveShadow = true;
      cheek.userData.isWalkableGround = true;
      cheek.userData.isCameraCollider = false;
      cheek.userData.isPlayerObstacle = false;
      pavilion.add(cheek);
    });

    const stairBaseTrim = new THREE.Mesh(new THREE.BoxGeometry(stairW + 1.0, 0.12, 0.42), ridgeStoneMat);
    stairBaseTrim.position.set(0, 0.06, deckFrontZ + stairRun + 0.16);
    stairBaseTrim.receiveShadow = true;
    stairBaseTrim.userData.isWalkableGround = true;
    stairBaseTrim.userData.isCameraCollider = false;
    stairBaseTrim.userData.isPlayerObstacle = false;
    pavilion.add(stairBaseTrim);

    const rockSpots: [number, number][] = [
      [leftEdge + 0.5, baseD / 2 + 0.45],
      [leftEdge + 2.5, baseD / 2 + 0.45],
      [leftEdge - 0.35, baseD / 2 - 1.0],
      [leftEdge - 0.4, -1.2],
      [leftEdge + 1.2, -baseD / 2 - 0.4],
      [0, -baseD / 2 - 0.42],
      [5.5, baseD / 2 + 0.45],
      [rightEdge + 0.35, baseD / 2 - 1.0],
    ];
    rockSpots.forEach(([cx, cz], idx) => {
      for (let k = 0; k < 2; k++) {
        const r = 0.4 + ((idx * 7 + k * 3) % 10) * 0.032;
        const rock = new THREE.Mesh(createSolidRock(r, 2, idx * 3 + k), boulderMat);
        rock.scale.set(1.25, 0.52, 1.1);
        rock.position.set(cx + (k - 0.5) * 0.7, r * 0.28, cz + (k - 0.5) * 0.3);
        rock.rotation.y = idx * 1.1;
        rock.castShadow = true;
        rock.receiveShadow = true;
        pavilion.add(rock);
      }
    });

    const { groundMat: deckGroundGlowMat } = createLanternGlowMaterials(scope);
    const deckGroundGlowGeo = scope.trackGeometry(createLanternGroundGlowGeometry(9.0));
    this.groundGlowMat = deckGroundGlowMat;

    const createDeckStoneLantern = (x: number, y: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, y + EPS, z);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.5), ridgeStoneMat);
      post.position.y = 0.45;
      post.castShadow = true;
      g.add(post);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), lanternMat);
      lamp.position.y = 1.12;
      g.add(lamp);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.34, 4), ridgeStoneMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.5;
      g.add(roof);

      const halo = new THREE.Sprite(glowSpriteMat.clone());
      halo.position.y = 1.12;
      halo.scale.set(1.9, 1.9, 1);
      g.add(halo);
      this.glowSprites.push(halo);

      const gGlow = new THREE.Mesh(deckGroundGlowGeo, deckGroundGlowMat);
      gGlow.position.y = 0.04;
      gGlow.userData.isCameraCollider = false;
      gGlow.userData.isPlayerObstacle = false;
      g.add(gGlow);
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.userData.isCameraCollider = false;
          o.userData.isPlayerObstacle = true;
        }
      });
      pavilion.add(g);
    };
    createDeckStoneLantern(-stairW / 2 - 0.2, deckY, baseD / 2 - 0.15);
    createDeckStoneLantern(stairW / 2 + 0.2, deckY, baseD / 2 - 0.15);
    createDeckStoneLantern(leftEdge + 0.35, deckY, baseD / 2 - 0.3);
    createDeckStoneLantern(rightEdge - 0.35, deckY, baseD / 2 - 0.3);

    const createStoneRail = (x1: number, z1: number, x2: number, z2: number) => {
      const p1 = new THREE.Vector3(x1, deckY, z1);
      const p2 = new THREE.Vector3(x2, deckY, z2);
      const len = p1.distanceTo(p2);
      const g = new THREE.Group();
      g.position.copy(p1).add(p2).multiplyScalar(0.5);
      g.lookAt(p2);
      g.rotateY(Math.PI / 2);

      const curb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.2), ridgeStoneMat);
      curb.position.y = 0.07 + EPS;
      g.add(curb);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.4, 0.12), stoneMat);
      panel.position.y = 0.14 + 0.2 + EPS;
      g.add(panel);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.2), ridgeStoneMat);
      bar.position.y = 0.14 + 0.4 + 0.07 + EPS;
      g.add(bar);
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.userData.isCameraCollider = false;
          o.userData.isPlayerObstacle = true;
        }
      });
      pavilion.add(g);
    };
    createStoneRail(leftEdge + 0.35, baseD / 2 - 0.3, -stairW / 2 - 0.2, baseD / 2 - 0.3);
    createStoneRail(stairW / 2 + 0.2, baseD / 2 - 0.3, wheelX - 0.9, baseD / 2 - 0.3);
    createStoneRail(wheelX + 0.9, baseD / 2 - 0.3, rightEdge - 0.35, baseD / 2 - 0.3);
    createStoneRail(leftEdge + 0.35, baseD / 2 - 0.3, leftEdge + 0.35, -baseD / 2 + 0.3);
    createStoneRail(rightEdge - 0.35, baseD / 2 - 0.3, rightEdge - 0.35, -baseD / 2 + 0.3);
    createStoneRail(leftEdge + 0.35, -baseD / 2 + 0.3, 6.2, -baseD / 2 + 0.3);

    // B. House Structure
    const houseW = 10.4;
    const houseD = 6.0;
    const houseH = 3.6;
    const colPositions: [number, number][] = [
      [-5.0, 2.8],
      [-2.1, 2.8],
      [2.1, 2.8],
      [5.0, 2.8],
      [-5.0, -2.8],
      [-2.1, -2.8],
      [2.1, -2.8],
      [5.0, -2.8],
    ];
    colPositions.forEach(([cx, cz]) => {
      const baseStone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.24, 8), ridgeStoneMat);
      baseStone.position.set(cx, deckY + 0.12 + EPS, cz);
      pavilion.add(baseStone);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, houseH, 10), woodMat);
      col.position.set(cx, deckY + houseH / 2 + 0.1, cz);
      col.castShadow = true;
      pavilion.add(col);
    });

    const topBeamF = new THREE.Mesh(new THREE.BoxGeometry(houseW + 0.4, 0.28, 0.26), woodMat);
    topBeamF.position.set(0, deckY + houseH - 0.1, 2.8);
    pavilion.add(topBeamF);
    const topBeamB = topBeamF.clone();
    topBeamB.position.z = -2.8;
    pavilion.add(topBeamB);
    [-5.0, 5.0].forEach((bx) => {
      const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, houseD), woodMat);
      sideBeam.position.set(bx, deckY + houseH - 0.1, 0);
      pavilion.add(sideBeam);
    });

    const createWoodRailing = (x1: number, z1: number, x2: number, z2: number) => {
      const p1 = new THREE.Vector3(x1, deckY + 0.82, z1);
      const p2 = new THREE.Vector3(x2, deckY + 0.82, z2);
      const len = p1.distanceTo(p2);
      const g = new THREE.Group();
      g.position.copy(p1).add(p2).multiplyScalar(0.5);
      g.lookAt(p2);
      g.rotateY(Math.PI / 2);

      g.add(new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.14), woodMat));
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.12), woodMat);
      botBar.position.y = -0.58;
      g.add(botBar);
      const count = Math.max(2, Math.floor(len / 0.45));
      for (let i = 0; i <= count; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.06), darkWoodMat);
        slat.position.set(-len / 2 + (i / count) * len, -0.29, 0);
        g.add(slat);
      }
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.userData.isCameraCollider = false;
          o.userData.isPlayerObstacle = true;
        }
      });
      pavilion.add(g);
    };
    createWoodRailing(-5.0, 2.8, -2.1, 2.8);
    createWoodRailing(2.1, 2.8, 5.0, 2.8);
    createWoodRailing(-5.0, 2.8, -5.0, -2.8);
    createWoodRailing(5.0, 2.8, 5.0, -2.8);

    const backWallLeft = new THREE.Mesh(new THREE.BoxGeometry(2.9, houseH - 0.2, 0.18), plasterMat);
    backWallLeft.position.set(-3.55, deckY + houseH / 2, -2.8);
    backWallLeft.castShadow = true;
    backWallLeft.receiveShadow = true;
    pavilion.add(backWallLeft);
    const backWallRight = backWallLeft.clone();
    backWallRight.position.x = 3.55;
    pavilion.add(backWallRight);
    const backDoor = new THREE.Mesh(new THREE.BoxGeometry(4.1, houseH - 0.3, 0.22), darkWoodMat);
    backDoor.position.set(0, deckY + houseH / 2, -2.8);
    pavilion.add(backDoor);

    // C. Interior Furniture & Interactive Chairs
    const interior = new THREE.Group();
    interior.position.set(0, deckY + 0.08 + EPS, 0);
    pavilion.add(interior);

    const tableGroup = new THREE.Group();
    const tableW = 2.5;
    const tableD = 1.45;
    const tableH = 0.82;
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(tableW, 0.1, tableD), furnitureWoodMat);
    tableTop.position.y = tableH;
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(tableW - 0.2, 0.14, tableD - 0.2), darkWoodMat);
    apron.position.y = tableH - 0.1;
    tableGroup.add(apron);

    [
      [-1.08, -0.58],
      [1.08, -0.58],
      [-1.08, 0.58],
      [1.08, 0.58],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, tableH, 0.11), furnitureWoodMat);
      leg.position.set(lx, tableH / 2, lz);
      leg.castShadow = true;
      tableGroup.add(leg);
    });

    [-1.08, 1.08].forEach((lx) => {
      const sideStretcher = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 1.16), darkWoodMat);
      sideStretcher.position.set(lx, 0.22, 0);
      sideStretcher.castShadow = true;
      tableGroup.add(sideStretcher);
    });
    const centerStretcher = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.07, 0.09), darkWoodMat);
    centerStretcher.position.set(0, 0.22, 0);
    centerStretcher.castShadow = true;
    tableGroup.add(centerStretcher);

    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.62), darkWoodMat);
    tray.position.set(0, tableH + 0.07 + EPS, 0);
    tableGroup.add(tray);

    // Ấm trà đầy đủ: chân đế, thân, nắp & núm nắp, vòi rót cong, quai cầm cong
    const potGrp = new THREE.Group();
    potGrp.position.set(-0.12, tableH + 0.09 + EPS, 0);
    const potBase = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.085, 0.02, 14), jadeCeramicMat);
    potBase.position.y = 0.01;
    potGrp.add(potBase);
    const potBody = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), jadeCeramicMat);
    potBody.scale.set(1, 0.78, 1);
    potBody.position.y = 0.105;
    potGrp.add(potBody);
    const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.074, 0.022, 14), jadeCeramicMat);
    potLid.position.y = 0.20;
    potGrp.add(potLid);
    const potKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), jadeCeramicMat);
    potKnob.position.y = 0.224;
    potGrp.add(potKnob);
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.11, 0.09, 0),
      new THREE.Vector3(0.175, 0.11, 0),
      new THREE.Vector3(0.21, 0.168, 0),
      new THREE.Vector3(0.235, 0.195, 0),
    ]);
    potGrp.add(new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 12, 0.018, 8, false), jadeCeramicMat));
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.105, 0.165, 0),
      new THREE.Vector3(-0.195, 0.172, 0),
      new THREE.Vector3(-0.212, 0.105, 0),
      new THREE.Vector3(-0.175, 0.058, 0),
      new THREE.Vector3(-0.11, 0.066, 0),
    ]);
    potGrp.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 14, 0.015, 8, false), jadeCeramicMat));
    tableGroup.add(potGrp);

    // Đặt 4 tách trà gốm trắng đồng bộ màu sắc, kiểu dáng & kích thước thật với tách trên tay nhân vật
    this.chairCups.clear();
    const cupSurfaceY = tableH + 0.05 + EPS;
    const cupMatShared = new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.35, metalness: 0.04 });
    const cupLiqMat = new THREE.MeshBasicMaterial({ color: 0xc28a38, transparent: true, opacity: 0.88 });
    const chairCupDefs: Array<[string, number, number]> = [
      ['chair_nw', -0.74, -0.52],
      ['chair_ne', 0.38, -0.52],
      ['chair_w', -1.02, 0.24],
      ['chair_e', 1.02, -0.24],
    ];
    chairCupDefs.forEach(([cid, cx, cz]) => {
      const cupGrp = new THREE.Group();
      cupGrp.name = `TeaCup_${cid}`;
      cupGrp.position.set(cx, cupSurfaceY, cz);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.025, 0.050, 14), cupMatShared);
      body.position.y = 0.025;
      cupGrp.add(body);
      const liq = new THREE.Mesh(new THREE.CircleGeometry(0.033, 14), cupLiqMat);
      liq.rotation.x = -Math.PI / 2;
      liq.position.y = 0.046;
      cupGrp.add(liq);
      tableGroup.add(cupGrp);
      this.chairCups.set(cid, cupGrp);
    });

    const censer = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.11, 10), goldMat);
    censer.position.set(-0.82, tableH + 0.11 + EPS, -0.35);
    tableGroup.add(censer);
    tableGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.userData.isCameraCollider = false;
        o.userData.isPlayerObstacle = true;
      }
    });

    interior.add(tableGroup);

    const createChair = (
      id: string,
      label: string,
      x: number,
      z: number,
      rotY: number,
      pullDist = 0.52,
      pullYaw = 0.22
    ) => {
      const g = new THREE.Group();
      g.position.set(x, EPS, z);
      g.rotation.y = rotY;
      const seatH = 0.48;
      const w = 0.70;
      const d = 0.64;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), furnitureWoodMat);
      seat.position.y = seatH;
      seat.castShadow = true;
      g.add(seat);
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.05, d - 0.1), cushionMat);
      cushion.position.y = seatH + 0.055 + EPS;
      g.add(cushion);

      [
        [-0.29, -0.26],
        [0.29, -0.26],
        [-0.29, 0.26],
        [0.29, 0.26],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.065, seatH, 0.065), furnitureWoodMat);
        leg.position.set(lx, seatH / 2, lz);
        leg.castShadow = true;
        g.add(leg);
      });
      [-0.29, 0.29].forEach((bx) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.68, 0.065), furnitureWoodMat);
        post.position.set(bx, seatH + 0.34, -0.26);
        g.add(post);
      });
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.08, 0.08), darkWoodMat);
      topRail.position.set(0, seatH + 0.68, -0.26);
      g.add(topRail);
      const backSplat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.58, 0.035), furnitureWoodMat);
      backSplat.position.set(0, seatH + 0.34, -0.26);
      g.add(backSplat);
      [-0.31, 0.31].forEach((ax) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, d), furnitureWoodMat);
        arm.position.set(ax, seatH + 0.26, 0);
        g.add(arm);
        const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.05), furnitureWoodMat);
        armPost.position.set(ax, seatH + 0.13, 0.24);
        g.add(armPost);
      });

      const backDir = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      const chairData: InteractiveChair = {
        id,
        label,
        group: g,
        restPos: new THREE.Vector3(x, EPS, z),
        pulledPos: new THREE.Vector3(x + backDir.x * pullDist, EPS, z + backDir.z * pullDist),
        restRotY: rotY,
        pulledRotY: rotY + pullYaw,
        isPulled: false,
        progress: 0,
        seatOffsetZ: 0.50,
      };
      g.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.userData.chairId = id;
          obj.userData.isCameraCollider = false;
          obj.userData.isPlayerObstacle = false;
        }
      });
      this.interactiveChairs.push(chairData);
      interior.add(g);
    };

    createChair('chair_nw', 'Ghế Bàn Trà Bắc-Tây', -0.68, -1.12, 0, 0.48, -0.22);
    createChair('chair_ne', 'Ghế Bàn Trà Bắc-Đông', 0.68, -1.12, 0, 0.48, 0.24);
    createChair('chair_w', 'Ghế Chủ Tọa Tây', -1.72, 0.0, Math.PI / 2, 0.54, 0.2);
    createChair('chair_e', 'Ghế Chủ Tọa Đông', 1.72, 0.0, -Math.PI / 2, 0.54, -0.2);

    [-3.85, 3.85].forEach((sx, idx) => {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 0.55), darkWoodMat);
      stand.position.set(sx, 0.475 + EPS, -2.15);
      stand.castShadow = true;
      stand.userData.isCameraCollider = false;
      stand.userData.isPlayerObstacle = true;
      interior.add(stand);
      const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.48, 12), ceramicMat);
      vase.position.set(sx - 0.18, 1.18 + EPS, -2.15);
      vase.userData.isCameraCollider = false;
      vase.userData.isPlayerObstacle = false;
      interior.add(vase);
      const vaseNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.15, 10), ceramicMat);
      vaseNeck.position.set(sx - 0.18, 1.48 + EPS, -2.15);
      vaseNeck.userData.isCameraCollider = false;
      vaseNeck.userData.isPlayerObstacle = false;
      interior.add(vaseNeck);

      const stoolGroup = new THREE.Group();
      stoolGroup.position.set(sx, EPS, 0.95);
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.45, 10), furnitureWoodMat);
      stool.position.y = 0.225;
      stool.castShadow = true;
      stool.userData.chairId = `stool_${idx + 1}`;
      stool.userData.isCameraCollider = false;
      stool.userData.isPlayerObstacle = false;
      stoolGroup.add(stool);
      interior.add(stoolGroup);

      this.interactiveChairs.push({
        id: `stool_${idx + 1}`,
        label: idx === 0 ? 'Đôn Gỗ Ngắm Cảnh Trái' : 'Đôn Gỗ Ngắm Cảnh Phải',
        group: stoolGroup,
        restPos: new THREE.Vector3(sx, EPS, 0.95),
        pulledPos: new THREE.Vector3(sx, EPS, 1.05),
        restRotY: 0,
        pulledRotY: idx === 0 ? 0.35 : -0.35,
        isPulled: false,
        progress: 0,
        seatOffsetZ: 0.44,
      });
    });

    const interiorLight = new THREE.PointLight(0xffb55a, 2.0, 14, 1.4);
    interiorLight.position.set(0, 2.7, 0);
    interior.add(interiorLight);
    this.interiorLight = interiorLight;

    // D. Sweeping Curved Eave Roof
    const evalRoofPoint = (
      b1: THREE.Vector3,
      b2: THREE.Vector3,
      t1: THREE.Vector3,
      t2: THREE.Vector3,
      tu: number,
      tv: number,
      sag: number
    ) => {
      const curveY = Math.pow(tv, 1.5);
      const x = THREE.MathUtils.lerp(THREE.MathUtils.lerp(b1.x, b2.x, tu), THREE.MathUtils.lerp(t1.x, t2.x, tu), tv);
      const z = THREE.MathUtils.lerp(THREE.MathUtils.lerp(b1.z, b2.z, tu), THREE.MathUtils.lerp(t1.z, t2.z, tu), tv);
      const cornerLift = Math.pow(Math.abs(tu - 0.5) * 2, 3) * (1 - tv) * sag;
      const y = THREE.MathUtils.lerp(b1.y, t1.y, curveY) + cornerLift;
      return new THREE.Vector3(x, y, z);
    };

    const createCurvedRoofFace = (
      b1: THREE.Vector3,
      b2: THREE.Vector3,
      t1: THREE.Vector3,
      t2: THREE.Vector3,
      segU = 14,
      segV = 10,
      sag = 0.42,
      yOffset = 0
    ) => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let v = 0; v <= segV; v++) {
        const tv = v / segV;
        for (let u = 0; u <= segU; u++) {
          const tu = u / segU;
          const p = evalRoofPoint(b1, b2, t1, t2, tu, tv, sag);
          positions.push(p.x, p.y + yOffset, p.z);
          uvs.push(tu * 2.5, tv * 1.5);
        }
      }
      for (let v = 0; v < segV; v++) {
        for (let u = 0; u < segU; u++) {
          const a = v * (segU + 1) + u;
          const b = a + 1;
          const c = a + (segU + 1);
          const d = c + 1;
          indices.push(a, b, d, a, d, c);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const createCurvedEaveFascia = (
      b1: THREE.Vector3,
      b2: THREE.Vector3,
      t1: THREE.Vector3,
      t2: THREE.Vector3,
      segU = 14,
      sag = 0.42,
      roofThick = 0.14
    ) => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let u = 0; u <= segU; u++) {
        const tu = u / segU;
        const pTop = evalRoofPoint(b1, b2, t1, t2, tu, 0, sag);
        positions.push(pTop.x, pTop.y + 0.015, pTop.z);
        positions.push(pTop.x, pTop.y - roofThick - 0.015, pTop.z);
        uvs.push(tu * 4, 1, tu * 4, 0);
      }
      for (let u = 0; u < segU; u++) {
        const a = u * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, d, a, d, c);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const createPavilionRoof = (width: number, depth: number, height: number) => {
      const group = new THREE.Group();
      const soffit = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.26, depth * 0.84), darkWoodMat);
      soffit.position.y = 0.02;
      group.add(soffit);

      const bCount = Math.floor(width / 0.85);
      const bGeo = new THREE.BoxGeometry(0.15, 0.24, 0.36);
      for (let i = 0; i < bCount; i++) {
        const bx = -width * 0.42 + (i / (bCount - 1)) * (width * 0.84);
        [depth * 0.42, -depth * 0.42].forEach((bz) => {
          const br = new THREE.Mesh(bGeo, woodMat);
          br.position.set(bx, -0.08, bz);
          group.add(br);
        });
      }

      const topW = width - depth * 0.65;
      const topD = 0.32;
      const hw = width / 2;
      const hd = depth / 2;
      const htw = topW / 2;
      const htd = topD / 2;
      const bFL = new THREE.Vector3(-hw, 0, hd);
      const bFR = new THREE.Vector3(hw, 0, hd);
      const bBR = new THREE.Vector3(hw, 0, -hd);
      const bBL = new THREE.Vector3(-hw, 0, -hd);
      const tFL = new THREE.Vector3(-htw, height, htd);
      const tFR = new THREE.Vector3(htw, height, htd);
      const tBR = new THREE.Vector3(htw, height, -htd);
      const tBL = new THREE.Vector3(-htw, height, -htd);

      const sag = 0.42;
      const roofThick = 0.14;
      const segU = 14;
      const segV = 10;

      const faces: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
        [bFL, bFR, tFL, tFR],
        [bFR, bBR, tFR, tBR],
        [bBR, bBL, tBR, tBL],
        [bBL, bFL, tBL, tFL],
      ];

      faces.forEach(([f1, f2, f3, f4]) => {
        const topMesh = new THREE.Mesh(createCurvedRoofFace(f1, f2, f3, f4, segU, segV, sag, 0), roofMat);
        topMesh.castShadow = true;
        topMesh.receiveShadow = true;
        group.add(topMesh);

        const underMesh = new THREE.Mesh(
          createCurvedRoofFace(f1, f2, f3, f4, segU, segV, sag, -roofThick),
          darkWoodMat
        );
        group.add(underMesh);

        const fasciaMesh = new THREE.Mesh(createCurvedEaveFascia(f1, f2, f3, f4, segU, sag, roofThick), ridgeStoneMat);
        fasciaMesh.castShadow = true;
        fasciaMesh.receiveShadow = true;
        group.add(fasciaMesh);
      });

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.28, 0.3, 0.38), ridgeStoneMat);
      ridge.position.y = height + 0.06;
      group.add(ridge);

      const goldCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat);
      goldCrest.scale.set(2.8, 0.65, 0.45);
      goldCrest.position.y = height + 0.32;
      group.add(goldCrest);

      const hornR = 0.48;
      const hornTube = 0.13;
      const hornArc = Math.PI * 1.15;
      const hornCapGeo = new THREE.SphereGeometry(hornTube, 8, 8);
      [-htw - 0.1, htw + 0.1].forEach((rx) => {
        const hornGroup = new THREE.Group();
        hornGroup.position.set(rx, height + 0.52, 0);
        hornGroup.rotation.z = rx < 0 ? 0.8 : -2.2;

        const horn = new THREE.Mesh(new THREE.TorusGeometry(hornR, hornTube, 8, 16, hornArc), ridgeStoneMat);
        horn.castShadow = true;
        hornGroup.add(horn);

        const capStart = new THREE.Mesh(hornCapGeo, ridgeStoneMat);
        capStart.position.set(hornR, 0, 0);
        hornGroup.add(capStart);

        const capEnd = new THREE.Mesh(hornCapGeo, ridgeStoneMat);
        capEnd.position.set(Math.cos(hornArc) * hornR, Math.sin(hornArc) * hornR, 0);
        hornGroup.add(capEnd);
        group.add(hornGroup);
      });

      const ribRadius = 0.14;
      const ribCapGeo = new THREE.SphereGeometry(ribRadius, 8, 8);
      const cornerConfigs = [
        { face: faces[0], tu: 0, tip: new THREE.Vector3(-hw - 0.65, sag + 0.68, hd + 0.48) },
        { face: faces[0], tu: 1, tip: new THREE.Vector3(hw + 0.65, sag + 0.68, hd + 0.48) },
        { face: faces[2], tu: 1, tip: new THREE.Vector3(-hw - 0.65, sag + 0.68, -hd - 0.48) },
        { face: faces[2], tu: 0, tip: new THREE.Vector3(hw + 0.65, sag + 0.68, -hd - 0.48) },
      ];

      cornerConfigs.forEach(({ face, tu, tip }) => {
        const [f1, f2, f3, f4] = face;
        const curvePts: THREE.Vector3[] = [];
        for (let i = 0; i <= 6; i++) {
          const tv = 1 - i / 6;
          const p = evalRoofPoint(f1, f2, f3, f4, tu, tv, sag);
          p.y += 0.04;
          curvePts.push(p);
        }
        curvePts.push(tip);

        const curve = new THREE.CatmullRomCurve3(curvePts);
        const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, ribRadius, 8, false), ridgeStoneMat);
        rib.castShadow = true;
        group.add(rib);

        const startCap = new THREE.Mesh(ribCapGeo, ridgeStoneMat);
        startCap.position.copy(curvePts[0]);
        group.add(startCap);

        const endCap = new THREE.Mesh(ribCapGeo, ridgeStoneMat);
        endCap.position.copy(tip);
        endCap.castShadow = true;
        group.add(endCap);
      });

      return group;
    };

    const mainRoof = createPavilionRoof(14.2, 8.6, 2.55);
    mainRoof.position.set(0, deckY + houseH - 0.14, 0);
    pavilion.add(mainRoof);

    const createHangingLantern = (x: number, y: number, z: number) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 5), darkWoodMat);
      cord.position.set(x, y + 0.25, z);
      cord.userData.isCameraCollider = false;
      cord.userData.isPlayerObstacle = false;
      pavilion.add(cord);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.42, 8), lanternMat);
      lamp.position.set(x, y - 0.1, z);
      lamp.userData.isCameraCollider = false;
      lamp.userData.isPlayerObstacle = false;
      pavilion.add(lamp);

      const halo = new THREE.Sprite(glowSpriteMat.clone());
      halo.position.set(x, y - 0.1, z);
      halo.scale.set(1.75, 1.75, 1);
      pavilion.add(halo);
      this.glowSprites.push(halo);
    };
    [
      [-5.5, 3.2],
      [-2.5, 3.2],
      [2.5, 3.2],
      [5.5, 3.2],
      [-5.5, -3.2],
      [5.5, -3.2],
    ].forEach(([lx, lz]) => {
      createHangingLantern(lx, deckY + houseH - 0.65, lz);
    });

    // E. Waterwheel
    const wheelBase = new THREE.Group();
    wheelBase.position.set(wheelX, deckY + 0.18, wheelZ);
    wheelBase.rotation.y = Math.PI / 2;

    [-0.84, 0.84].forEach((sz) => {
      const post1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.45, 0.18), darkWoodMat);
      post1.position.set(-0.45, 1.15, sz);
      post1.rotation.z = -0.24;
      post1.castShadow = true;
      wheelBase.add(post1);
      const post2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.45, 0.18), darkWoodMat);
      post2.position.set(0.45, 1.15, sz);
      post2.rotation.z = 0.24;
      post2.castShadow = true;
      wheelBase.add(post2);
      const bearing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.26), woodMat);
      bearing.position.set(0, 1.95, sz);
      wheelBase.add(bearing);
    });

    const wheel = new THREE.Group();
    wheel.position.y = 1.95;
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.0, 10), darkWoodMat);
    axle.rotation.x = Math.PI / 2;
    wheel.add(axle);

    [-0.42, 0.42].forEach((rz) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.1, 8, 28), woodMat);
      rim.position.z = rz;
      rim.castShadow = true;
      wheel.add(rim);
    });

    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      if (i % 2 === 0) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.1, 0.1), woodMat);
        spoke.rotation.z = ang;
        wheel.add(spoke);
      }
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.94), darkWoodMat);
      paddle.position.set(Math.cos(ang) * 1.68, Math.sin(ang) * 1.68, 0);
      paddle.rotation.z = ang;
      paddle.castShadow = true;
      wheel.add(paddle);
    }

    wheelBase.add(wheel);
    wheelBase.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.userData.isCameraCollider = false;
        o.userData.isPlayerObstacle = true;
      }
    });
    pavilion.add(wheelBase);
    this.waterwheelGroup = wheel;

    // F. Procedural Mountain, Waterfall, Water Channel & Pond
    const natureGroup = new THREE.Group();
    pavilion.add(natureGroup);

    const mW = 16.5;
    const mD = 13.6;
    const mCenterX = 10.5;
    const mCenterZ = -6.2;
    const terrainGeo = new THREE.PlaneGeometry(mW, mD, 64, 56);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i) + mCenterX;
      const wz = posAttr.getZ(i) + mCenterZ;
      posAttr.setY(i, getMountainHeight(wx, wz));
    }
    terrainGeo.computeVertexNormals();

    const normAttr = terrainGeo.attributes.normal;
    const colors = new Float32Array(posAttr.count * 3);
    const colMoss = new THREE.Color(0x465c3b);
    const colDirt = new THREE.Color(0x5b5548);
    const colCliff = new THREE.Color(0x4c5150);
    const colPeak = new THREE.Color(0x888d87);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      const ny = normAttr.getY(i);
      const hNorm = THREE.MathUtils.clamp(y / 8.8, 0, 1);

      tmpCol.copy(colDirt).lerp(colMoss, THREE.MathUtils.clamp(1.0 - Math.abs(hNorm - 0.35) * 1.8, 0, 0.85));
      const slopeFactor = THREE.MathUtils.clamp((0.86 - ny) * 2.6, 0, 1);
      tmpCol.lerp(colCliff, slopeFactor);
      if (hNorm > 0.58) {
        tmpCol.lerp(colPeak, THREE.MathUtils.clamp((hNorm - 0.58) * 1.6, 0, 0.72));
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.position.set(mCenterX, -0.02, mCenterZ);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    natureGroup.add(terrainMesh);

    const troughGroup = new THREE.Group();
    const troughLen = 3.2;
    const troughW = 0.72;
    troughGroup.position.set(wheelX, deckY + 4.05, -2.55);
    troughGroup.rotation.x = 0.14;
    const troughBottom = new THREE.Mesh(new THREE.BoxGeometry(troughW, 0.1, troughLen), woodMat);
    troughBottom.castShadow = true;
    troughGroup.add(troughBottom);
    [-troughW / 2 + 0.05, troughW / 2 - 0.05].forEach((dx) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, troughLen), darkWoodMat);
      side.position.set(dx, 0.15, 0);
      side.castShadow = true;
      troughGroup.add(side);
    });
    const troughWater = new THREE.Mesh(new THREE.PlaneGeometry(troughW - 0.18, troughLen), waterfallMat);
    troughWater.rotation.x = -Math.PI / 2;
    troughWater.position.y = 0.12;
    troughGroup.add(troughWater);
    troughGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.userData.isCameraCollider = false;
        o.userData.isPlayerObstacle = false;
      }
    });
    natureGroup.add(troughGroup);

    [-0.32, 0.32].forEach((dx) => {
      const support = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.85, 8), darkWoodMat);
      support.position.set(wheelX + dx, deckY + 2.0, -1.75);
      support.castShadow = true;
      support.userData.isCameraCollider = false;
      support.userData.isPlayerObstacle = true;
      natureGroup.add(support);
    });

    const fallCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wheelX, deckY + 3.88, -1.05),
      new THREE.Vector3(wheelX, deckY + 3.65, -0.45),
      new THREE.Vector3(wheelX, deckY + 3.15, 0.02),
      new THREE.Vector3(wheelX, deckY + 1.85, 0.22),
      new THREE.Vector3(wheelX, deckY + 0.25, 0.32),
    ]);
    const fallMesh = new THREE.Mesh(createWaterRibbon(fallCurve, 0.54, 0.85, 28), waterfallMat);
    fallMesh.userData.isCameraCollider = false;
    fallMesh.userData.isPlayerObstacle = false;
    natureGroup.add(fallMesh);

    const splashGeo = new THREE.SphereGeometry(0.07, 6, 6);
    for (let i = 0; i < 16; i++) {
      const p = new THREE.Mesh(splashGeo, foamMat);
      p.userData = {
        isCameraCollider: false,
        isPlayerObstacle: false,
        basePos: new THREE.Vector3(
          wheelX + ((i % 5) - 2) * 0.16,
          deckY + 3.2,
          -0.1 + ((i % 3) - 1) * 0.12
        ),
        phase: i * 0.42,
        speed: 2.4 + (i % 4) * 0.45,
        spreadZ: 0.65,
      };
      natureGroup.add(p);
      this.splashParticles.push(p);
    }

    const channelLen = 9.4;
    const channelW = 1.5;
    const channelCenterZ = 0.7;
    const channelBed = new THREE.Mesh(new THREE.BoxGeometry(channelW, 0.14, channelLen), boulderMat);
    channelBed.position.set(wheelX, deckY + 0.07 + EPS, channelCenterZ);
    channelBed.receiveShadow = true;
    natureGroup.add(channelBed);

    [-channelW / 2 - 0.14, channelW / 2 + 0.14].forEach((dx) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, channelLen), stoneMat);
      wall.position.set(wheelX + dx, deckY + 0.22 + EPS, channelCenterZ);
      wall.castShadow = true;
      wall.receiveShadow = true;
      natureGroup.add(wall);
    });

    const channelWater = new THREE.Mesh(new THREE.PlaneGeometry(channelW - 0.04, channelLen), channelWaterMat);
    channelWater.rotation.x = -Math.PI / 2;
    channelWater.position.set(wheelX, deckY + 0.29 + EPS, channelCenterZ);
    channelWater.userData.isCameraCollider = false;
    channelWater.userData.isPlayerObstacle = false;
    natureGroup.add(channelWater);

    const lipStone = new THREE.Mesh(new THREE.BoxGeometry(channelW + 0.15, 0.2, 0.55), ridgeStoneMat);
    lipStone.position.set(wheelX, deckY + 0.08 + EPS, 5.42);
    natureGroup.add(lipStone);

    const outletCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wheelX, deckY + 0.28, 5.38),
      new THREE.Vector3(wheelX, deckY - 0.25, 5.88),
      new THREE.Vector3(wheelX, 0.06, 6.12),
    ]);
    const outletMesh = new THREE.Mesh(createWaterRibbon(outletCurve, 0.78, 1.05, 16), waterfallMat);
    outletMesh.userData.isCameraCollider = false;
    outletMesh.userData.isPlayerObstacle = false;
    natureGroup.add(outletMesh);

    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.55, 24), channelWaterMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(wheelX, 0.04, 6.85);
    pool.userData.isCameraCollider = false;
    pool.userData.isPlayerObstacle = false;
    natureGroup.add(pool);

    const pondRocks: [number, number, number, number][] = [
      [wheelX - 2.2, 0.26, 5.8, 0.65],
      [wheelX - 2.5, 0.24, 7.1, 0.58],
      [wheelX - 1.7, 0.21, 8.6, 0.52],
      [wheelX + 0.2, 0.21, 9.2, 0.6],
      [wheelX + 1.9, 0.25, 8.5, 0.62],
      [wheelX + 2.5, 0.28, 6.9, 0.7],
      [wheelX + 2.2, 0.3, 5.6, 0.68],
    ];
    pondRocks.forEach(([rx, ry, rz, rr], i) => {
      const rock = new THREE.Mesh(createSolidRock(rr, 2, i + 40), boulderMat);
      rock.scale.set(1.3, 0.52, 1.15);
      rock.position.set(rx, ry, rz);
      rock.castShadow = true;
      rock.receiveShadow = true;
      natureGroup.add(rock);
    });

    for (let i = 0; i < 14; i++) {
      const p = new THREE.Mesh(splashGeo, foamMat);
      p.userData = {
        isCameraCollider: false,
        isPlayerObstacle: false,
        basePos: new THREE.Vector3(
          wheelX + ((i % 5) - 2) * 0.2,
          0.14,
          6.15 + ((i % 3) - 1) * 0.15
        ),
        phase: i * 0.45,
        speed: 2.2 + (i % 4) * 0.5,
        spreadZ: 0.45,
      };
      natureGroup.add(p);
      this.splashParticles.push(p);
    }

    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 24), rippleMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(wheelX, 0.055, 6.25);
      ring.userData = { isCameraCollider: false, isPlayerObstacle: false, phase: i / 3, baseScaleX: 1.0, baseScaleY: 1.0, speed: 0.55 };
      natureGroup.add(ring);
      this.animatedRipples.push(ring);
    }

    // G. Bonsai Pine Trees
    const createPineTree = (x: number, y: number, z: number, scale = 1, canopyScale = 1) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(scale);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 2.2, 7), darkWoodMat);
      trunk.position.y = 1.05;
      trunk.rotation.z = 0.12;
      trunk.castShadow = true;
      g.add(trunk);

      const pads: [number, number, number, number][] = [
        [0.42, 2.2, 0.18, 0.88],
        [-0.5, 1.85, -0.22, 0.74],
        [0.08, 2.72, -0.08, 0.78],
        [0.78, 1.55, 0.3, 0.6],
      ];
      pads.forEach(([px, py, pz, r], idx) => {
        const pad = new THREE.Mesh(
          new THREE.DodecahedronGeometry(r * canopyScale, 0),
          idx % 2 === 0 ? foliageMat1 : foliageMat2
        );
        pad.scale.set(1.25, 0.46, 1.15);
        pad.position.set(px * canopyScale, py, pz * canopyScale);
        pad.castShadow = true;
        pad.userData.isCameraCollider = false;
        pad.userData.isPlayerObstacle = false;
        g.add(pad);
      });
      pavilion.add(g);
    };

    createPineTree(-6.8, deckY, 1.6, 1.15, 1.0);
    createPineTree(-6.5, deckY, -2.5, 0.9, 1.0);
    const t1x = 13.5;
    const t1z = -4.6;
    createPineTree(t1x, getMountainHeight(t1x, t1z) - 0.15, t1z, 0.85, 0.85);
    const t2x = 7.1;
    const t2z = -6.9;
    createPineTree(t2x, getMountainHeight(t2x, t2z) - 0.15, t2z, 0.78, 0.82);

    scene.add(pavilion);
    scope.trackObject(pavilion, true);
    scope.addDisposer(() => {
      this.rootGroup = null;
      this.waterwheelGroup = null;
      this.waterfallTex = null;
      this.channelWaterTex = null;
      this.lanternMat = null;
      this.groundGlowMat = null;
      this.interiorLight = null;
      this.glowSprites = [];
      this.splashParticles = [];
      this.animatedRipples = [];
      this.interactiveChairs = [];
    });

    return pavilion;
  }

  /**
   * Automatically pulls out nearby chairs when the player walks close to the tea table,
   * and animates the waterwheel, waterfall, splashes, ripples, and night lighting.
   */
  public static update(dt: number, elapsed: number, nightFactor: number, _playerPos?: THREE.Vector3): void {
    if (!this.rootGroup) return;

    if (this.waterwheelGroup) {
      this.waterwheelGroup.rotation.z -= dt * 0.72;
    }
    if (this.waterfallTex) {
      this.waterfallTex.offset.y -= dt * 1.65;
    }
    if (this.channelWaterTex) {
      this.channelWaterTex.offset.y += dt * 1.05;
    }

    for (let i = 0; i < this.splashParticles.length; i++) {
      const p = this.splashParticles[i];
      const { basePos, phase, speed, spreadZ } = p.userData;
      const cycle = (elapsed * speed + phase) % 1;
      p.position.set(
        basePos.x + Math.sin(phase * 3) * cycle * 0.42,
        basePos.y + Math.sin(cycle * Math.PI) * 0.32 - cycle * 0.48,
        basePos.z + cycle * spreadZ
      );
      p.scale.setScalar(Math.max(0.15, 1 - cycle * 0.72));
    }

    for (let i = 0; i < this.animatedRipples.length; i++) {
      const r = this.animatedRipples[i];
      const { phase, baseScaleX, baseScaleY, speed } = r.userData;
      const cycle = (elapsed * speed + phase) % 1;
      const grow = 0.75 + cycle * 1.45;
      r.scale.set(baseScaleX * grow, baseScaleY * grow, 1);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.45;
    }

    // Smoothly animate each chair toward its pulled or resting transform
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

    // Scale lantern emissive & glow with Day/Night cycle (only lit when dark)
    const nightGlow = updateLanternGlowMaterials({ groundMat: this.groundGlowMat }, nightFactor);
    const isLit = nightGlow > 0.01;
    if (this.lanternMat) {
      this.lanternMat.emissiveIntensity = nightGlow * 3.3;
    }
    if (this.interiorLight) {
      this.interiorLight.intensity = nightGlow * 3.5;
      this.interiorLight.visible = isLit;
    }
    const glowOp = nightGlow * 0.92;
    for (let i = 0; i < this.glowSprites.length; i++) {
      const sp = this.glowSprites[i];
      sp.visible = isLit;
      (sp.material as THREE.SpriteMaterial).opacity = glowOp;
    }
  }
}
