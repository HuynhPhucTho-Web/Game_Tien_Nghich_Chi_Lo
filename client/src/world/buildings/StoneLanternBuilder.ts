import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ResourceScope } from '../../resources/ResourceScope.js';
import { TerrainService } from '../contracts/TerrainSampler.js';

export interface StoneLanternPlacement {
  x: number;
  y: number;
  z: number;
  rotY?: number;
  scale?: number;
}

interface LanternTemplate {
  parts: Array<{
    key: string;
    geometry: THREE.BufferGeometry;
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
  }>;
  flameOuterGeo: THREE.BufferGeometry;
  flameInnerGeo: THREE.BufferGeometry;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
  glowGeo: THREE.BufferGeometry;
  glowMat: THREE.MeshBasicMaterial;
  groundGlowGeo: THREE.BufferGeometry;
  groundGlowMat: THREE.MeshBasicMaterial;
  candleMat: THREE.MeshStandardMaterial;
}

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
  colorFn: (rnd: () => number) => { inner: string; mid: string },
  rand: () => number
): void {
  for (let i = 0; i < count; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const r = minR + rand() * (maxR - minR);
    const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    const c = colorFn(rand);
    grad.addColorStop(0, c.inner);
    grad.addColorStop(0.58, c.mid);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintGraniteBase(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rand: () => number,
  mossIntensity = 0.55
): void {
  ctx.fillStyle = '#9c9a90';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#828282';
  bctx.fillRect(0, 0, w, h);
  rctx.fillStyle = 'rgb(226,226,226)';
  rctx.fillRect(0, 0, w, h);

  paintBlotches(
    ctx,
    w,
    h,
    75,
    18,
    72,
    (rnd) => {
      const p = rnd();
      if (p > 0.62) return { inner: 'rgba(182, 179, 166, 0.34)', mid: 'rgba(174, 171, 158, 0.16)' };
      if (p > 0.28) return { inner: 'rgba(116, 113, 102, 0.36)', mid: 'rgba(116, 113, 102, 0.15)' };
      return { inner: 'rgba(72, 70, 62, 0.34)', mid: 'rgba(76, 74, 65, 0.14)' };
    },
    rand
  );

  for (let i = 0; i < 4200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const s = 1 + rand() * 2.4;
    const p = rand();
    if (p > 0.62) {
      ctx.fillStyle = 'rgba(218, 214, 200, 0.22)';
      bctx.fillStyle = 'rgba(176, 176, 176, 0.42)';
    } else if (p > 0.25) {
      ctx.fillStyle = 'rgba(64, 62, 54, 0.24)';
      bctx.fillStyle = 'rgba(84, 84, 84, 0.45)';
    } else {
      ctx.fillStyle = 'rgba(34, 33, 28, 0.36)';
      bctx.fillStyle = 'rgba(38, 38, 38, 0.65)';
      rctx.fillStyle = 'rgba(246, 246, 246, 0.6)';
      rctx.fillRect(x, y, s, s);
    }
    ctx.fillRect(x, y, s, s);
    bctx.fillRect(x, y, s, s);
  }

  for (let c = 0; c < 10; c++) {
    let cx = rand() * w;
    let cy = rand() * h;
    ctx.strokeStyle = 'rgba(42, 40, 34, 0.38)';
    ctx.lineWidth = 0.9 + rand() * 0.8;
    bctx.strokeStyle = 'rgba(32, 32, 32, 0.72)';
    bctx.lineWidth = ctx.lineWidth + 0.5;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(cx, cy);
    bctx.moveTo(cx, cy);
    for (let k = 0; k < 5; k++) {
      cx += (rand() - 0.5) * 34;
      cy += (rand() - 0.5) * 34;
      ctx.lineTo(cx, cy);
      bctx.lineTo(cx, cy);
    }
    ctx.stroke();
    bctx.stroke();
  }

  if (mossIntensity > 0) {
    const mossCount = Math.round(48 * mossIntensity);
    paintBlotches(
      ctx,
      w,
      h,
      mossCount,
      10,
      44,
      (rnd) => {
        const a = (0.24 + rnd() * 0.36) * mossIntensity;
        return rnd() > 0.42
          ? { inner: `rgba(88, 104, 56, ${a})`, mid: `rgba(74, 88, 48, ${a * 0.48})` }
          : { inner: `rgba(64, 78, 42, ${a})`, mid: `rgba(58, 70, 38, ${a * 0.42})` };
      },
      rand
    );
    paintBlotches(
      rctx,
      w,
      h,
      Math.round(mossCount * 0.6),
      14,
      46,
      () => ({ inner: 'rgba(248,248,248,0.8)', mid: 'rgba(240,240,240,0.4)' }),
      rand
    );
  }
}

function createMossyGranitePBR(seed = 101, mossIntensity = 0.65, bottomStain = false) {
  const size = 512;
  const rand = seededRandom(seed);
  const cAlb = document.createElement('canvas');
  cAlb.width = size;
  cAlb.height = size;
  const cBmp = document.createElement('canvas');
  cBmp.width = size;
  cBmp.height = size;
  const cRgh = document.createElement('canvas');
  cRgh.width = size;
  cRgh.height = size;
  const ctx = cAlb.getContext('2d')!;
  const bctx = cBmp.getContext('2d')!;
  const rctx = cRgh.getContext('2d')!;

  paintGraniteBase(ctx, bctx, rctx, size, size, rand, mossIntensity);

  if (bottomStain) {
    const grad = ctx.createLinearGradient(0, size * 0.62, 0, size);
    grad.addColorStop(0, 'rgba(64, 78, 40, 0)');
    grad.addColorStop(0.6, 'rgba(66, 80, 42, 0.34)');
    grad.addColorStop(1, 'rgba(46, 58, 30, 0.62)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, size * 0.62, size, size * 0.38);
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

function createShaftCalligraphyPBR() {
  const w = 1024;
  const h = 512;
  const rand = seededRandom(204);
  const cAlb = document.createElement('canvas');
  cAlb.width = w;
  cAlb.height = h;
  const cBmp = document.createElement('canvas');
  cBmp.width = w;
  cBmp.height = h;
  const cRgh = document.createElement('canvas');
  cRgh.width = w;
  cRgh.height = h;
  const ctx = cAlb.getContext('2d')!;
  const bctx = cBmp.getContext('2d')!;
  const rctx = cRgh.getContext('2d')!;

  paintGraniteBase(ctx, bctx, rctx, w, h, rand, 0.45);

  const drawCarvedStroke = (pts: number[][], width = 7) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    bctx.lineCap = 'round';
    bctx.lineJoin = 'round';

    ctx.strokeStyle = 'rgba(202, 198, 184, 0.25)';
    ctx.lineWidth = width + 4;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0] + 2, p[1] + 2) : ctx.lineTo(p[0] + 2, p[1] + 2)));
    ctx.stroke();

    ctx.strokeStyle = 'rgba(48, 46, 38, 0.62)';
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.stroke();

    bctx.strokeStyle = 'rgba(20, 20, 20, 0.92)';
    bctx.lineWidth = width + 1;
    bctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? bctx.moveTo(p[0], p[1]) : bctx.lineTo(p[0], p[1])));
    bctx.stroke();
  };

  const cx = w * 0.5;
  const uy = 112;
  drawCarvedStroke([[cx - 28, uy - 28], [cx + 28, uy - 32]], 6);
  drawCarvedStroke([[cx, uy - 44], [cx - 2, uy + 42]], 7);
  drawCarvedStroke([[cx - 24, uy - 6], [cx + 24, uy - 10]], 6);
  drawCarvedStroke([[cx - 32, uy + 16], [cx + 32, uy + 12]], 6);
  drawCarvedStroke([[cx - 18, uy + 18], [cx - 24, uy + 40]], 5);
  drawCarvedStroke([[cx + 16, uy + 16], [cx + 24, uy + 38]], 5);

  const ly = 368;
  drawCarvedStroke([[cx - 26, ly - 38], [cx + 26, ly - 40]], 6);
  drawCarvedStroke(
    [[cx - 20, ly - 20], [cx + 20, ly - 22], [cx + 18, ly + 4], [cx - 20, ly + 4], [cx - 20, ly - 20]],
    5.5
  );
  drawCarvedStroke([[cx - 14, ly - 8], [cx + 14, ly - 8]], 4.5);
  drawCarvedStroke([[cx, ly - 48], [cx, ly + 36]], 6.5);
  drawCarvedStroke([[cx - 30, ly + 22], [cx + 30, ly + 20]], 6);
  drawCarvedStroke([[cx - 16, ly + 34], [cx + 18, ly + 34]], 5);

  const mossGrad = ctx.createLinearGradient(0, h * 0.78, 0, h);
  mossGrad.addColorStop(0, 'rgba(66, 80, 42, 0)');
  mossGrad.addColorStop(1, 'rgba(54, 68, 34, 0.55)');
  ctx.fillStyle = mossGrad;
  ctx.fillRect(0, h * 0.78, w, h * 0.22);

  const map = new THREE.CanvasTexture(cAlb);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBmp);
  bumpMap.wrapS = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(cRgh);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

function createCloudScrollReliefPBR() {
  const w = 512;
  const h = 192;
  const rand = seededRandom(308);
  const cAlb = document.createElement('canvas');
  cAlb.width = w;
  cAlb.height = h;
  const cBmp = document.createElement('canvas');
  cBmp.width = w;
  cBmp.height = h;
  const cRgh = document.createElement('canvas');
  cRgh.width = w;
  cRgh.height = h;
  const ctx = cAlb.getContext('2d')!;
  const bctx = cBmp.getContext('2d')!;
  const rctx = cRgh.getContext('2d')!;

  paintGraniteBase(ctx, bctx, rctx, w, h, rand, 0.52);

  ctx.strokeStyle = 'rgba(46, 44, 36, 0.62)';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  bctx.strokeStyle = 'rgba(28, 28, 28, 0.88)';
  bctx.lineWidth = 10;
  bctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.strokeStyle = 'rgba(196, 192, 178, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(27, 27, w - 54, h - 54);
  bctx.strokeStyle = 'rgba(218, 218, 218, 0.78)';
  bctx.lineWidth = 5;
  bctx.strokeRect(27, 27, w - 54, h - 54);

  const drawScroll = (dir: number) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const strokeRelief = (
      drawFn: (c: CanvasRenderingContext2D, ox: number, oy: number) => void,
      width: number
    ) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(42, 40, 34, 0.55)';
      ctx.lineWidth = width + 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      drawFn(ctx, 2, 3);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = 'rgba(188, 184, 170, 0.52)';
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      drawFn(ctx, 0, 0);
      ctx.stroke();
      ctx.restore();

      bctx.save();
      bctx.strokeStyle = 'rgba(232, 232, 232, 0.90)';
      bctx.lineWidth = width + 2;
      bctx.lineCap = 'round';
      bctx.beginPath();
      drawFn(bctx, 0, 0);
      bctx.stroke();
      bctx.restore();
    };

    strokeRelief((c, ox, oy) => {
      c.moveTo(cx + ox, cy + oy);
      c.bezierCurveTo(
        cx + dir * 56 + ox,
        cy - 42 + oy,
        cx + dir * 112 + ox,
        cy + 44 + oy,
        cx + dir * 168 + ox,
        cy - 10 + oy
      );
      c.bezierCurveTo(
        cx + dir * 196 + ox,
        cy - 36 + oy,
        cx + dir * 172 + ox,
        cy - 52 + oy,
        cx + dir * 150 + ox,
        cy - 30 + oy
      );
    }, 9);

    strokeRelief((c, ox, oy) => {
      c.moveTo(cx + dir * 72 + ox, cy - 12 + oy);
      c.quadraticCurveTo(cx + dir * 92 + ox, cy - 48 + oy, cx + dir * 64 + ox, cy - 44 + oy);
      c.moveTo(cx + dir * 116 + ox, cy + 16 + oy);
      c.quadraticCurveTo(cx + dir * 138 + ox, cy + 48 + oy, cx + dir * 108 + ox, cy + 42 + oy);
    }, 6.5);
  };

  drawScroll(1);
  drawScroll(-1);

  ctx.fillStyle = 'rgba(196, 192, 178, 0.56)';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, 16, 0, Math.PI * 2);
  ctx.fill();
  bctx.fillStyle = 'rgba(238, 238, 238, 0.92)';
  bctx.beginPath();
  bctx.arc(w * 0.5, h * 0.5, 16, 0, Math.PI * 2);
  bctx.fill();

  const map = new THREE.CanvasTexture(cAlb);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBmp);
  const roughnessMap = new THREE.CanvasTexture(cRgh);
  return { map, bumpMap, roughnessMap };
}

function createJewelSwirlPBR() {
  const w = 512;
  const h = 256;
  const rand = seededRandom(412);
  const cAlb = document.createElement('canvas');
  cAlb.width = w;
  cAlb.height = h;
  const cBmp = document.createElement('canvas');
  cBmp.width = w;
  cBmp.height = h;
  const cRgh = document.createElement('canvas');
  cRgh.width = w;
  cRgh.height = h;
  const ctx = cAlb.getContext('2d')!;
  const bctx = cBmp.getContext('2d')!;
  const rctx = cRgh.getContext('2d')!;

  paintGraniteBase(ctx, bctx, rctx, w, h, rand, 0.48);

  for (let i = 0; i < 4; i++) {
    const cx = (i + 0.5) * (w / 4);
    const cy = h * 0.56;

    const drawRuyi = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
      c.beginPath();
      c.moveTo(cx - 34 + ox, cy + 28 + oy);
      c.bezierCurveTo(cx - 46 + ox, cy - 6 + oy, cx - 18 + ox, cy - 36 + oy, cx + ox, cy - 44 + oy);
      c.bezierCurveTo(cx + 18 + ox, cy - 36 + oy, cx + 46 + ox, cy - 6 + oy, cx + 34 + ox, cy + 28 + oy);
      c.bezierCurveTo(cx + 18 + ox, cy + 44 + oy, cx - 18 + ox, cy + 44 + oy, cx - 34 + ox, cy + 28 + oy);
    };

    ctx.strokeStyle = 'rgba(42, 40, 34, 0.55)';
    ctx.lineWidth = 9;
    drawRuyi(ctx, 2, 3);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(194, 190, 176, 0.48)';
    ctx.lineWidth = 5;
    drawRuyi(ctx, 0, 0);
    ctx.stroke();

    bctx.strokeStyle = 'rgba(232, 232, 232, 0.90)';
    bctx.lineWidth = 7;
    drawRuyi(bctx, 0, 0);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(cAlb);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBmp);
  bumpMap.wrapS = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(cRgh);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

function createSmoothRoofStonePBR() {
  const size = 512;
  const rand = seededRandom(519);
  const cAlb = document.createElement('canvas');
  cAlb.width = size;
  cAlb.height = size;
  const cRgh = document.createElement('canvas');
  cRgh.width = size;
  cRgh.height = size;
  const ctx = cAlb.getContext('2d')!;
  const rctx = cRgh.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0.0, '#a8a69d');
  baseGrad.addColorStop(0.55, '#9d9b91');
  baseGrad.addColorStop(1.0, '#8d8c81');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  paintBlotches(
    ctx,
    size,
    size,
    24,
    55,
    135,
    (rnd) => {
      const p = rnd();
      if (p > 0.55) return { inner: 'rgba(182, 180, 170, 0.14)', mid: 'rgba(176, 174, 165, 0.06)' };
      if (p > 0.25) return { inner: 'rgba(122, 121, 112, 0.14)', mid: 'rgba(122, 121, 112, 0.05)' };
      return { inner: 'rgba(116, 124, 102, 0.10)', mid: 'rgba(112, 118, 100, 0.04)' };
    },
    rand
  );

  rctx.fillStyle = 'rgb(196,196,196)';
  rctx.fillRect(0, 0, size, size);
  paintBlotches(
    rctx,
    size,
    size,
    18,
    60,
    140,
    (rnd) => {
      const v = Math.floor(186 + rnd() * 24);
      return { inner: `rgba(${v},${v},${v},0.45)`, mid: `rgba(${v},${v},${v},0.2)` };
    },
    rand
  );

  const map = new THREE.CanvasTexture(cAlb);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(cRgh);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, roughnessMap };
}

function createCandleGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255, 244, 196, 0.95)');
  g.addColorStop(0.25, 'rgba(255, 168, 66, 0.58)');
  g.addColorStop(0.62, 'rgba(235, 96, 24, 0.16)');
  g.addColorStop(1.0, 'rgba(220, 70, 10, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedGlowTexture: THREE.CanvasTexture | null = null;

/** Returns a cached radial warm-amber glow texture shared across building lanterns. */
export function getSharedLanternGlowTexture(): THREE.CanvasTexture {
  if (!sharedGlowTexture) {
    sharedGlowTexture = createCandleGlowTexture();
  }
  return sharedGlowTexture;
}

/** Creates a 360-degree crossed-plane halo geometry for architectural lanterns. */
export function createLanternHaloGeometry(size = 1.25): THREE.BufferGeometry {
  const p1 = new THREE.PlaneGeometry(size, size);
  const p2 = new THREE.PlaneGeometry(size, size);
  p2.rotateY(Math.PI / 2);
  const geo = mergeGeometries([normalizeForMerge(p1), normalizeForMerge(p2)], false)!;
  p1.dispose();
  p2.dispose();
  return geo;
}

/** Creates a flat XZ-plane light pool geometry for lanterns above floors/decks. */
export function createLanternGroundGlowGeometry(diameter = 10.0): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(diameter, diameter);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Creates shared additive halo & ground glow materials controlled by nightFactor. */
export function createLanternGlowMaterials(
  scope?: { trackMaterial: <T extends THREE.Material>(m: T) => T }
): { haloMat: THREE.MeshBasicMaterial; groundMat: THREE.MeshBasicMaterial } {
  const glowTex = getSharedLanternGlowTexture();
  const haloMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffa644,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });
  const groundMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xff9438,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    fog: true,
  });
  if (scope) {
    scope.trackMaterial(haloMat);
    scope.trackMaterial(groundMat);
  }
  return { haloMat, groundMat };
}

/** Updates architectural lantern halo & ground glow materials so they only light up when dark. */
export function updateLanternGlowMaterials(
  mats: { haloMat?: THREE.MeshBasicMaterial | null; groundMat?: THREE.MeshBasicMaterial | null },
  nightFactor: number
): number {
  const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
  const nightGlow = THREE.MathUtils.smoothstep(nf, 0.12, 0.55);
  const isLit = nightGlow > 0.01;
  if (mats.haloMat) {
    mats.haloMat.opacity = nightGlow * 0.85;
    mats.haloMat.visible = isLit;
  }
  if (mats.groundMat) {
    mats.groundMat.opacity = nightGlow * 0.44;
    mats.groundMat.visible = isLit;
  }
  return nightGlow;
}

function createSculptedLotusPetalGeo(
  width = 0.22,
  length = 0.42,
  thickness = 0.085,
  curveOut = 0.09
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 8, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = (y + 1) * 0.5;
    const profileW = Math.pow(Math.sin(t * Math.PI), 0.72) * (1.0 - 0.18 * t);
    const nx = x * width * 0.5 * profileW;
    const ny = t * length;
    const ridge = z > 0 ? Math.exp(-Math.pow(x * 2.4, 2)) * 0.28 * thickness : 0;
    const nz = z * thickness * 0.5 * Math.sin(t * Math.PI * 0.92 + 0.08) + ridge;
    const bend = Math.sin(t * Math.PI) * curveOut;
    pos.setXYZ(i, nx, ny, nz + bend);
  }
  geo.computeVertexNormals();
  return geo;
}

const ROOF_CFG = {
  yApex: 4.3,
  yEaveMid: 3.45,
  rEave: 1.22,
  flareH: 0.25,
  slopePow: 1.72,
};

function getRoofCornerXZ(i: number): THREE.Vector2 {
  const a = (i % 6) * (Math.PI / 3) + Math.PI / 6;
  return new THREE.Vector2(Math.sin(a) * ROOF_CFG.rEave, Math.cos(a) * ROOF_CFG.rEave);
}

function evalRoofPt(faceIdx: number, u: number, v: number, target = new THREE.Vector3()): THREE.Vector3 {
  const c0 = getRoofCornerXZ(faceIdx);
  const c1 = getRoofCornerXZ(faceIdx + 1);
  const t = v + 0.5;
  const x = u * (c0.x + (c1.x - c0.x) * t);
  const z = u * (c0.y + (c1.y - c0.y) * t);
  const yBase =
    ROOF_CFG.yEaveMid + (ROOF_CFG.yApex - ROOF_CFG.yEaveMid) * Math.pow(Math.max(0, 1 - u), ROOF_CFG.slopePow);
  const flare = ROOF_CFG.flareH * Math.pow(u, 2.75) * Math.pow(2 * Math.abs(v), 2.15);
  target.set(x, yBase + flare, z);
  return target;
}

function evalRoofNorm(faceIdx: number, u: number, v: number): THREE.Vector3 {
  const eps = 0.005;
  const u0 = Math.max(0.002, u - eps);
  const u1 = Math.min(0.998, u + eps);
  const v0 = Math.max(-0.498, v - eps);
  const v1 = Math.min(0.498, v + eps);
  const du = evalRoofPt(faceIdx, u1, v).sub(evalRoofPt(faceIdx, u0, v));
  const dv = evalRoofPt(faceIdx, u, v1).sub(evalRoofPt(faceIdx, u, v0));
  const n = new THREE.Vector3().crossVectors(du, dv).normalize();
  if (n.y < 0) n.negate();
  return n;
}

function buildRoofSheetGeo(
  faceIdx: number,
  uSegs: number,
  vSegs: number,
  normalOffset: number,
  flipWinding: boolean
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pt = new THREE.Vector3();

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs - 0.5;
      evalRoofPt(faceIdx, u, v, pt);
      if (normalOffset !== 0) {
        const n = evalRoofNorm(faceIdx, Math.max(0.02, u), v);
        pt.addScaledVector(n, normalOffset);
      }
      positions.push(pt.x, pt.y, pt.z);
      uvs.push((v + 0.5) * 1.4, u * 1.4);
    }
  }

  const stride = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const c = (iu + 1) * stride + (iv + 1);
      const d = iu * stride + (iv + 1);
      if (!flipWinding) {
        indices.push(a, b, d, b, c, d);
      } else {
        indices.push(a, d, b, b, d, c);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildRoofEaveWallGeo(faceIdx: number, vSegs: number, thickness: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const topP = new THREE.Vector3();
  const botP = new THREE.Vector3();

  for (let iv = 0; iv <= vSegs; iv++) {
    const t = iv / vSegs;
    const v = t - 0.5;
    evalRoofPt(faceIdx, 1.0, v, topP);
    const n = evalRoofNorm(faceIdx, 0.99, v);
    botP.copy(topP).addScaledVector(n, -thickness);
    positions.push(topP.x, topP.y, topP.z, botP.x, botP.y, botP.z);
    uvs.push(t * 2, 1, t * 2, 0);
  }

  for (let iv = 0; iv < vSegs; iv++) {
    const a = iv * 2;
    const b = iv * 2 + 1;
    const c = (iv + 1) * 2 + 1;
    const d = (iv + 1) * 2;
    indices.push(a, b, d, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Normalizes a BufferGeometry into non-indexed form with matching position/normal/uv attributes
 * so mergeGeometries succeeds cleanly across Cylinder/Box/Lathe/Extrude/Tube primitives.
 */
function normalizeForMerge(geo: THREE.BufferGeometry, matrix?: THREE.Matrix4): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
      g.deleteAttribute(attr);
    }
  }
  return g;
}

/**
 * Builds and renders all Hexagonal Ancient Stone Lanterns across a map using merged template
 * geometries + InstancedMesh + pooled nearby dynamic candle PointLights for 60 FPS performance.
 */
export interface StoneLanternSystemState {
  activePlacements: StoneLanternPlacement[];
  stoneInsts: THREE.InstancedMesh[];
  flameOuterInst: THREE.InstancedMesh | null;
  flameInnerInst: THREE.InstancedMesh | null;
  glowInst: THREE.InstancedMesh | null;
  groundGlowInst: THREE.Mesh | null;
  candleLights: THREE.PointLight[];
}

export class StoneLanternSystem {
  private static template: LanternTemplate | null = null;
  private static activePlacements: StoneLanternPlacement[] = [];
  private static stoneInsts: THREE.InstancedMesh[] = [];
  private static flameOuterInst: THREE.InstancedMesh | null = null;
  private static flameInnerInst: THREE.InstancedMesh | null = null;
  private static glowInst: THREE.InstancedMesh | null = null;
  private static groundGlowInst: THREE.Mesh | null = null;
  private static candleLights: THREE.PointLight[] = [];
  private static lastCullX = Infinity;
  private static lastCullZ = Infinity;
  private static lastCullDist = -1;

  public static captureState(): StoneLanternSystemState {
    return {
      activePlacements: this.activePlacements,
      stoneInsts: this.stoneInsts,
      flameOuterInst: this.flameOuterInst,
      flameInnerInst: this.flameInnerInst,
      glowInst: this.glowInst,
      groundGlowInst: this.groundGlowInst,
      candleLights: this.candleLights,
    };
  }

  public static restoreState(state: StoneLanternSystemState | null): void {
    if (!state) {
      this.activePlacements = [];
      this.stoneInsts = [];
      this.flameOuterInst = null;
      this.flameInnerInst = null;
      this.glowInst = null;
      this.groundGlowInst = null;
      this.candleLights = [];
    } else {
      this.activePlacements = state.activePlacements;
      this.stoneInsts = state.stoneInsts;
      this.flameOuterInst = state.flameOuterInst;
      this.flameInnerInst = state.flameInnerInst;
      this.glowInst = state.glowInst;
      this.groundGlowInst = state.groundGlowInst;
      this.candleLights = state.candleLights;
    }
    this.lastCullX = Infinity;
    this.lastCullZ = Infinity;
    this.lastCullDist = -1;
  }

  private static readonly FLAME_Y = 2.59 + 0.262;
  private static readonly GLOW_Y = 2.59 + 0.262 + 0.065;
  private static readonly tmpMat = new THREE.Matrix4();
  private static readonly tmpPos = new THREE.Vector3();
  private static readonly tmpQuat = new THREE.Quaternion();
  private static readonly tmpScale = new THREE.Vector3();
  private static readonly tmpEuler = new THREE.Euler();

  private static getTemplate(): LanternTemplate {
    if (this.template) return this.template;

    const graniteBasePBR = createMossyGranitePBR(101, 0.72, true);
    const graniteBodyPBR = createMossyGranitePBR(144, 0.58, false);
    const smoothRoofPBR = createSmoothRoofStonePBR();

    const mats = {
      stoneBase: new THREE.MeshStandardMaterial({
        map: graniteBasePBR.map,
        roughness: 0.92,
        metalness: 0.02,
      }),
      stoneBody: new THREE.MeshStandardMaterial({
        map: graniteBodyPBR.map,
        roughness: 0.89,
        metalness: 0.02,
      }),
      stoneDarkGroove: new THREE.MeshStandardMaterial({
        color: 0x74766b,
        map: graniteBodyPBR.map,
        roughness: 0.95,
        metalness: 0.02,
      }),
      stoneRoof: new THREE.MeshStandardMaterial({
        map: smoothRoofPBR.map,
        roughness: 0.76,
        metalness: 0.02,
      }),
      stoneRoofUnder: new THREE.MeshStandardMaterial({
        color: 0x7d7c74,
        map: smoothRoofPBR.map,
        roughness: 0.84,
        metalness: 0.02,
      }),
      stoneShaft: new THREE.MeshStandardMaterial({
        map: graniteBodyPBR.map,
        roughness: 0.88,
        metalness: 0.02,
      }),
      stoneScroll: new THREE.MeshStandardMaterial({
        map: graniteBodyPBR.map,
        roughness: 0.88,
        metalness: 0.02,
      }),
      stoneJewel: new THREE.MeshStandardMaterial({
        map: smoothRoofPBR.map,
        roughness: 0.86,
        metalness: 0.02,
      }),
      moss: new THREE.MeshStandardMaterial({
        color: 0x526738,
        roughness: 0.96,
        metalness: 0.0,
      }),
      saucerDark: new THREE.MeshStandardMaterial({
        color: 0x45413b,
        roughness: 0.86,
        metalness: 0.04,
      }),
      waxCandle: new THREE.MeshStandardMaterial({
        color: 0xdccbb2,
        roughness: 0.68,
        metalness: 0.0,
        emissive: new THREE.Color(0x7a3d10),
        emissiveIntensity: 0.4,
      }),
    };

    const buckets: Record<keyof typeof mats, THREE.BufferGeometry[]> = {
      stoneBase: [],
      stoneBody: [],
      stoneDarkGroove: [],
      stoneRoof: [],
      stoneRoofUnder: [],
      stoneShaft: [],
      stoneScroll: [],
      stoneJewel: [],
      moss: [],
      saucerDark: [],
      waxCandle: [],
    };

    const obj = new THREE.Object3D();
    const pushGeo = (
      bucket: keyof typeof mats,
      geo: THREE.BufferGeometry,
      px = 0,
      py = 0,
      pz = 0,
      rx = 0,
      ry = 0,
      rz = 0,
      sx = 1,
      sy = 1,
      sz = 1
    ) => {
      obj.position.set(px, py, pz);
      obj.rotation.set(rx, ry, rz);
      obj.scale.set(sx, sy, sz);
      obj.updateMatrix();
      buckets[bucket].push(normalizeForMerge(geo, obj.matrix));
    };

    // 1. Hexagonal Base Plinth (mở rộng chân đế xuống -0.32m để luôn bám liền mặt nền/bó vỉa)
    const plinthLower = new THREE.CylinderGeometry(0.83, 0.90, 0.55, 6);
    pushGeo('stoneBase', plinthLower, 0, -0.045, 0, 0, Math.PI / 6, 0);
    plinthLower.dispose();

    const plinthBevel = new THREE.CylinderGeometry(0.74, 0.83, 0.065, 6);
    pushGeo('stoneBase', plinthBevel, 0, 0.2625, 0, 0, Math.PI / 6, 0);
    plinthBevel.dispose();

    // 2. Inverted Lotus Pedestal
    const lotusBasePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.67, 0.0),
      new THREE.Vector2(0.65, 0.11),
      new THREE.Vector2(0.56, 0.25),
      new THREE.Vector2(0.41, 0.36),
      new THREE.Vector2(0.35, 0.4),
      new THREE.Vector2(0.375, 0.44),
      new THREE.Vector2(0.34, 0.475),
      new THREE.Vector2(0.0, 0.475),
    ];
    const lotusCoreGeo = new THREE.LatheGeometry(lotusBasePts, 10);
    pushGeo('stoneDarkGroove', lotusCoreGeo, 0, 0.285, 0);
    lotusCoreGeo.dispose();

    const outerDownPetalGeo = createSculptedLotusPetalGeo(0.28, 0.46, 0.12, 0.1);
    const parentObj = new THREE.Object3D();
    const childObj = new THREE.Object3D();
    parentObj.add(childObj);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parentObj.position.set(Math.sin(a) * 0.34, 0.67, Math.cos(a) * 0.34);
      parentObj.rotation.set(0, a, 0);
      childObj.position.set(0, 0, 0);
      childObj.rotation.set(Math.PI * 0.72, 0, 0);
      parentObj.updateMatrixWorld(true);
      buckets.stoneBase.push(normalizeForMerge(outerDownPetalGeo, childObj.matrixWorld));
    }
    outerDownPetalGeo.dispose();

    // 3. Cylindrical Pillar Shaft
    const shaftBaseRing = new THREE.CylinderGeometry(0.32, 0.365, 0.085, 8);
    pushGeo('stoneBody', shaftBaseRing, 0, 0.785, 0);
    shaftBaseRing.dispose();

    const shaftDrum = new THREE.CylinderGeometry(0.292, 0.312, 1.12, 8, 1, false);
    pushGeo('stoneBody', shaftDrum, 0, 1.38, 0, 0, Math.PI, 0);
    shaftDrum.dispose();

    const midBandPts = [
      new THREE.Vector2(0.295, 0.0),
      new THREE.Vector2(0.332, 0.025),
      new THREE.Vector2(0.342, 0.06),
      new THREE.Vector2(0.332, 0.095),
      new THREE.Vector2(0.295, 0.12),
    ];
    const midBandGeo = new THREE.LatheGeometry(midBandPts, 8);
    pushGeo('stoneBody', midBandGeo, 0, 1.3, 0);
    midBandGeo.dispose();

    const shaftTopRing = new THREE.CylinderGeometry(0.345, 0.305, 0.08, 8);
    pushGeo('stoneBody', shaftTopRing, 0, 1.92, 0);
    shaftTopRing.dispose();

    // 4. Middle Flared Lotus + Hexagonal Scroll Platform
    const midFlarePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.33, 0.0),
      new THREE.Vector2(0.42, 0.1),
      new THREE.Vector2(0.56, 0.22),
      new THREE.Vector2(0.64, 0.3),
      new THREE.Vector2(0.0, 0.3),
    ];
    const midFlareGeo = new THREE.LatheGeometry(midFlarePts, 10);
    pushGeo('stoneDarkGroove', midFlareGeo, 0, 1.94, 0);
    midFlareGeo.dispose();

    const upFlarePetalGeo = createSculptedLotusPetalGeo(0.24, 0.36, 0.095, 0.075);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parentObj.position.set(Math.sin(a) * 0.33, 1.95, Math.cos(a) * 0.33);
      parentObj.rotation.set(0, a, 0);
      childObj.rotation.set(0.68, 0, 0);
      parentObj.updateMatrixWorld(true);
      buckets.stoneBody.push(normalizeForMerge(upFlarePetalGeo, childObj.matrixWorld));
    }
    upFlarePetalGeo.dispose();

    const platRadius = 0.72;
    const platH = 0.23;
    const platCoreGeo = new THREE.CylinderGeometry(platRadius, platRadius * 0.985, platH, 6);
    pushGeo('stoneBody', platCoreGeo, 0, 2.22 + platH * 0.5, 0, 0, Math.PI / 6, 0);
    platCoreGeo.dispose();

    const faceApothemPlat = platRadius * Math.cos(Math.PI / 6);
    const faceWPlat = platRadius * 0.96;
    const scrollPanelGeo = new THREE.BoxGeometry(faceWPlat, platH - 0.02, 0.022);
    for (let i = 0; i < 6; i++) {
      const a = i * (Math.PI / 3);
      pushGeo(
        'stoneScroll',
        scrollPanelGeo,
        Math.sin(a) * (faceApothemPlat + 0.002),
        2.22 + platH * 0.5,
        Math.cos(a) * (faceApothemPlat + 0.002),
        0,
        a,
        0
      );
    }
    scrollPanelGeo.dispose();

    const platCapGeo = new THREE.CylinderGeometry(0.62, 0.74, 0.06, 6);
    pushGeo('stoneBody', platCapGeo, 0, 2.475, 0, 0, Math.PI / 6, 0);
    platCapGeo.dispose();

    // 5. Hexagonal Firebox & Saucer + Wax Candle
    const yBot = 2.5;
    const yTop = 3.44;
    const postR = 0.52;
    const faceApothem = postR * Math.cos(Math.PI / 6);
    const winCenterY = (yBot + 0.09 + yTop - 0.1) * 0.5;
    const winH = yTop - 0.1 - (yBot + 0.09);
    const winW = postR - 0.1;

    const floorGeo = new THREE.CylinderGeometry(0.55, 0.58, 0.09, 6);
    pushGeo('stoneBody', floorGeo, 0, yBot + 0.045, 0, 0, Math.PI / 6, 0);
    floorGeo.dispose();

    const topFrameGeo = new THREE.CylinderGeometry(0.58, 0.55, 0.1, 6);
    pushGeo('stoneBody', topFrameGeo, 0, yTop - 0.05, 0, 0, Math.PI / 6, 0);
    topFrameGeo.dispose();

    const postGeo = new THREE.CylinderGeometry(0.072, 0.076, yTop - yBot - 0.06, 6);
    for (let i = 0; i < 6; i++) {
      const a = i * (Math.PI / 3) + Math.PI / 6;
      pushGeo('stoneBody', postGeo, Math.sin(a) * postR, (yBot + yTop) * 0.5, Math.cos(a) * postR, 0, a, 0);
    }
    postGeo.dispose();

    for (let i = 0; i < 6; i++) {
      const a = i * (Math.PI / 3);
      parentObj.position.set(Math.sin(a) * faceApothem, winCenterY, Math.cos(a) * faceApothem);
      parentObj.rotation.set(0, a, 0);

      const addInPanel = (geo: THREE.BufferGeometry, lx = 0, ly = 0, lz = 0, rz = 0) => {
        childObj.position.set(lx, ly, lz);
        childObj.rotation.set(0, 0, rz);
        parentObj.updateMatrixWorld(true);
        buckets.stoneBody.push(normalizeForMerge(geo, childObj.matrixWorld));
      };

      if (i === 0 || i === 3) {
        const fThick = 0.042;
        const depth = 0.068;
        const hBarGeo = new THREE.BoxGeometry(winW, fThick, depth);
        addInPanel(hBarGeo, 0, winH * 0.5 - fThick * 0.5, 0);
        addInPanel(hBarGeo, 0, -winH * 0.5 + fThick * 0.5, 0);
        hBarGeo.dispose();

        const vBarGeo = new THREE.BoxGeometry(fThick, winH - fThick * 2, depth);
        addInPanel(vBarGeo, -(winW * 0.5 - fThick * 0.5), 0, 0);
        addInPanel(vBarGeo, winW * 0.5 - fThick * 0.5, 0, 0);
        vBarGeo.dispose();
      } else if (i === 5 || i === 2) {
        const fThick = 0.044;
        const depth = 0.064;
        const innerW = winW - fThick * 2;
        const innerH = winH - fThick * 2;

        const hBarGeo = new THREE.BoxGeometry(winW, fThick, depth);
        addInPanel(hBarGeo, 0, winH * 0.5 - fThick * 0.5, 0);
        addInPanel(hBarGeo, 0, -winH * 0.5 + fThick * 0.5, 0);
        hBarGeo.dispose();

        const vBarGeo = new THREE.BoxGeometry(fThick, innerH, depth);
        addInPanel(vBarGeo, -(winW * 0.5 - fThick * 0.5), 0, 0);
        addInPanel(vBarGeo, winW * 0.5 - fThick * 0.5, 0, 0);
        vBarGeo.dispose();

        const barThick = 0.026;
        const barDepth = 0.042;
        const step = 0.095;
        const hw = innerW * 0.5;
        const hh = innerH * 0.5;
        for (const dir of [-1, 1]) {
          for (let offset = -0.34; offset <= 0.34; offset += step) {
            const pts: number[][] = [];
            for (const x of [-hw, hw]) {
              const y = dir * x + offset;
              if (y >= -hh - 1e-4 && y <= hh + 1e-4) pts.push([x, y]);
            }
            for (const y of [-hh, hh]) {
              const x = (y - offset) / dir;
              if (x > -hw + 1e-4 && x < hw - 1e-4) pts.push([x, y]);
            }
            if (pts.length >= 2) {
              const dx = pts[1][0] - pts[0][0];
              const dy = pts[1][1] - pts[0][1];
              const len = Math.hypot(dx, dy);
              if (len > 0.04) {
                const barGeo = new THREE.BoxGeometry(len, barThick, barDepth);
                addInPanel(barGeo, (pts[0][0] + pts[1][0]) * 0.5, (pts[0][1] + pts[1][1]) * 0.5, 0, Math.atan2(dy, dx));
                barGeo.dispose();
              }
            }
          }
        }
      } else {
        const shape = new THREE.Shape();
        const hw = winW * 0.5;
        const hh = winH * 0.5;
        shape.moveTo(-hw, -hh);
        shape.lineTo(hw, -hh);
        shape.lineTo(hw, hh);
        shape.lineTo(-hw, hh);
        shape.closePath();

        const hole = new THREE.Path();
        hole.absellipse(0, 0.02, 0.068, 0.135, 0, Math.PI * 2, true, 0);
        shape.holes.push(hole);

        const slabGeo = new THREE.ExtrudeGeometry(shape, {
          depth: 0.062,
          bevelEnabled: true,
          bevelThickness: 0.008,
          bevelSize: 0.006,
          bevelSegments: 2,
          curveSegments: 16,
        });
        slabGeo.translate(0, 0, -0.031);
        addInPanel(slabGeo, 0, 0, 0);
        slabGeo.dispose();
      }
    }

    const chamberFloorY = yBot + 0.09;
    const saucerPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.125, 0.0),
      new THREE.Vector2(0.175, 0.038),
      new THREE.Vector2(0.165, 0.048),
      new THREE.Vector2(0.115, 0.02),
      new THREE.Vector2(0.0, 0.02),
    ];
    const saucerGeo = new THREE.LatheGeometry(saucerPts, 16);
    pushGeo('saucerDark', saucerGeo, 0, chamberFloorY, 0);
    saucerGeo.dispose();

    const candlePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.098, 0.0),
      new THREE.Vector2(0.1, 0.18),
      new THREE.Vector2(0.092, 0.225),
      new THREE.Vector2(0.055, 0.212),
      new THREE.Vector2(0.0, 0.208),
    ];
    const candleGeo = new THREE.LatheGeometry(candlePts, 16);
    pushGeo('waxCandle', candleGeo, 0, chamberFloorY + 0.018, 0);
    candleGeo.dispose();

    // 6. Sweeping Hexagonal Stone Roof
    const uSegs = 16;
    const vSegs = 16;
    const thickness = 0.115;
    for (let face = 0; face < 6; face++) {
      const topGeo = buildRoofSheetGeo(face, uSegs, vSegs, 0.0, false);
      buckets.stoneRoof.push(normalizeForMerge(topGeo));
      topGeo.dispose();

      const botGeo = buildRoofSheetGeo(face, uSegs, vSegs, -thickness, true);
      buckets.stoneRoofUnder.push(normalizeForMerge(botGeo));
      botGeo.dispose();

      const edgeGeo = buildRoofEaveWallGeo(face, vSegs, thickness);
      buckets.stoneRoof.push(normalizeForMerge(edgeGeo));
      edgeGeo.dispose();
    }

    for (let i = 0; i < 6; i++) {
      const ridgePts: THREE.Vector3[] = [];
      for (let k = 0; k <= 14; k++) {
        const u = k / 14;
        const pt = evalRoofPt(i, u, -0.5);
        pt.y += 0.032;
        ridgePts.push(pt);
      }
      const a = i * (Math.PI / 3) + Math.PI / 6;
      const end = ridgePts[ridgePts.length - 1];
      ridgePts.push(new THREE.Vector3(end.x + Math.sin(a) * 0.09, end.y + 0.055, end.z + Math.cos(a) * 0.09));
      ridgePts.push(new THREE.Vector3(end.x + Math.sin(a) * 0.16, end.y + 0.125, end.z + Math.cos(a) * 0.16));

      const curve = new THREE.CatmullRomCurve3(ridgePts);
      const ridgeGeo = new THREE.TubeGeometry(curve, 18, 0.044, 10, false);
      buckets.stoneRoof.push(normalizeForMerge(ridgeGeo));
      ridgeGeo.dispose();

      const tipPt = ridgePts[ridgePts.length - 1];
      const tipGeo = new THREE.SphereGeometry(0.043, 10, 10);
      pushGeo('stoneRoof', tipGeo, tipPt.x, tipPt.y, tipPt.z);
      tipGeo.dispose();
    }

    const underCollarGeo = new THREE.CylinderGeometry(0.62, 0.57, 0.12, 6);
    pushGeo('stoneRoofUnder', underCollarGeo, 0, 3.45, 0, 0, Math.PI / 6, 0);
    underCollarGeo.dispose();

    // 7. Lotus Cup & Sacred Jewel Finial
    const finialBaseY = ROOF_CFG.yApex - 0.03;
    const collarGeo = new THREE.CylinderGeometry(0.19, 0.25, 0.11, 12);
    pushGeo('stoneBody', collarGeo, 0, finialBaseY + 0.055, 0);
    collarGeo.dispose();

    const cupPts = [
      new THREE.Vector2(0.0, 0.09),
      new THREE.Vector2(0.17, 0.09),
      new THREE.Vector2(0.24, 0.22),
      new THREE.Vector2(0.21, 0.34),
      new THREE.Vector2(0.15, 0.36),
      new THREE.Vector2(0.0, 0.36),
    ];
    const cupGeo = new THREE.LatheGeometry(cupPts, 8);
    pushGeo('stoneDarkGroove', cupGeo, 0, finialBaseY, 0);
    cupGeo.dispose();

    const finialOuterGeo = createSculptedLotusPetalGeo(0.18, 0.3, 0.075, 0.075);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parentObj.position.set(Math.sin(a) * 0.15, finialBaseY + 0.1, Math.cos(a) * 0.15);
      parentObj.rotation.set(0, a, 0);
      childObj.position.set(0, 0, 0);
      childObj.rotation.set(0.42, 0, 0);
      parentObj.updateMatrixWorld(true);
      buckets.stoneBody.push(normalizeForMerge(finialOuterGeo, childObj.matrixWorld));
    }
    finialOuterGeo.dispose();

    const jewelPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.13, 0.0),
      new THREE.Vector2(0.21, 0.1),
      new THREE.Vector2(0.235, 0.22),
      new THREE.Vector2(0.205, 0.35),
      new THREE.Vector2(0.13, 0.46),
      new THREE.Vector2(0.055, 0.55),
      new THREE.Vector2(0.032, 0.61),
      new THREE.Vector2(0.0, 0.64),
    ];
    const jewelGeo = new THREE.LatheGeometry(jewelPts, 10);
    pushGeo('stoneRoof', jewelGeo, 0, finialBaseY + 0.31, 0);
    jewelGeo.dispose();

    const parts: LanternTemplate['parts'] = [];
    for (const [key, geos] of Object.entries(buckets) as Array<[keyof typeof mats, THREE.BufferGeometry[]]>) {
      if (geos.length === 0) continue;
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      const isStone = key.startsWith('stone');
      parts.push({
        key,
        geometry: merged,
        material: mats[key],
        castShadow: isStone,
        receiveShadow: isStone || key === 'moss',
      });
    }

    // Flame & Glow geometries
    const teardropPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.028, 0.022),
      new THREE.Vector2(0.032, 0.054),
      new THREE.Vector2(0.02, 0.102),
      new THREE.Vector2(0.006, 0.136),
      new THREE.Vector2(0.0, 0.15),
    ];
    const flameOuterGeo = new THREE.LatheGeometry(teardropPts, 10);
    const flameInnerGeo = flameOuterGeo.clone();
    flameInnerGeo.scale(0.54, 0.62, 0.54);
    flameInnerGeo.translate(0, 0.01, 0);

    const flameOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff8a24,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flameInnerMat = new THREE.MeshBasicMaterial({
      color: 0xfff8cf,
      transparent: true,
      opacity: 0.96,
    });

    // Crossed glow billboard planes so it looks soft from all 360° angles without individual Sprites
    const p1 = new THREE.PlaneGeometry(0.55, 0.55);
    const p2 = new THREE.PlaneGeometry(0.55, 0.55);
    p2.rotateY(Math.PI / 2);
    const glowGeo = mergeGeometries([normalizeForMerge(p1), normalizeForMerge(p2)], false)!;
    p1.dispose();
    p2.dispose();

    const glowTex = createCandleGlowTexture();
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xffa644,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Horizontal ground light pool so EVERY lantern in the map casts a warm glow on the floor at night (1 draw call)
    const groundGlowGeo = new THREE.PlaneGeometry(16, 16);
    groundGlowGeo.rotateX(-Math.PI / 2);
    const groundGlowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xff9438,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      fog: true,
    });

    this.template = {
      parts,
      flameOuterGeo,
      flameInnerGeo,
      flameOuterMat,
      flameInnerMat,
      glowGeo,
      glowMat,
      groundGlowGeo,
      groundGlowMat,
      candleMat: mats.waxCandle,
    };
    return this.template;
  }

  public static buildInstances(
    placements: StoneLanternPlacement[],
    scene: THREE.Scene,
    scope?: ResourceScope
  ): THREE.Group {
    const group = new THREE.Group();
    group.name = 'ancient_stone_lanterns';
    this.activePlacements = placements;
    this.stoneInsts = [];
    this.flameOuterInst = null;
    this.flameInnerInst = null;
    this.glowInst = null;
    this.groundGlowInst = null;
    this.candleLights = [];
    this.lastCullX = Infinity;
    this.lastCullZ = Infinity;
    this.lastCullDist = -1;

    if (placements.length === 0) {
      scene.add(group);
      return group;
    }

    const tpl = this.getTemplate();
    const count = placements.length;
    const mat4 = this.tmpMat;
    const pos = this.tmpPos;
    const quat = this.tmpQuat;
    const scale = this.tmpScale;
    const euler = this.tmpEuler;

    for (const part of tpl.parts) {
      const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
      inst.castShadow = part.castShadow;
      inst.receiveShadow = part.receiveShadow;
      inst.userData.isCameraCollider = false;
      for (let i = 0; i < count; i++) {
        const p = placements[i];
        const s = p.scale ?? 0.52;
        pos.set(p.x, p.y, p.z);
        euler.set(0, p.rotY ?? 0, 0);
        quat.setFromEuler(euler);
        scale.setScalar(s);
        mat4.compose(pos, quat, scale);
        inst.setMatrixAt(i, mat4);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.frustumCulled = false;
      this.stoneInsts.push(inst);
      group.add(inst);
    }

    this.flameOuterInst = new THREE.InstancedMesh(tpl.flameOuterGeo, tpl.flameOuterMat, count);
    this.flameInnerInst = new THREE.InstancedMesh(tpl.flameInnerGeo, tpl.flameInnerMat, count);
    this.glowInst = new THREE.InstancedMesh(tpl.glowGeo, tpl.glowMat, count);

    [this.flameOuterInst, this.flameInnerInst, this.glowInst].forEach((inst) => {
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.userData.isCameraCollider = false;
      inst.frustumCulled = false;
      group.add(inst);
    });

    // Build terrain-conforming ground light pools merged into 1 draw call so raised plazas/steps are lit
    const segs = 8;
    const vertsPerQuad = (segs + 1) * (segs + 1);
    const totalVerts = count * vertsPerQuad;
    const gPos = new Float32Array(totalVerts * 3);
    const gNorm = new Float32Array(totalVerts * 3);
    const gUv = new Float32Array(totalVerts * 2);
    const gIndices: number[] = [];

    for (let i = 0; i < count; i++) {
      const p = placements[i];
      const s = (p.scale ?? 0.52) / 0.52;
      const halfSpan = 8.0 * s;
      const baseV = i * vertsPerQuad;

      for (let rz = 0; rz <= segs; rz++) {
        const vz = rz / segs;
        const lz = (vz - 0.5) * 2.0 * halfSpan;
        const wz = p.z + lz;
        for (let rx = 0; rx <= segs; rx++) {
          const vx = rx / segs;
          const lx = (vx - 0.5) * 2.0 * halfSpan;
          const wx = p.x + lx;

          const surfaceY = TerrainService.getWalkableSurfaceHeight(wx, wz);
          const wy = surfaceY > -50
            ? THREE.MathUtils.clamp(surfaceY, p.y - 0.85, p.y + 1.8) + 0.055
            : p.y + 0.04;

          const vIdx = baseV + rz * (segs + 1) + rx;
          gPos[vIdx * 3 + 0] = wx;
          gPos[vIdx * 3 + 1] = wy;
          gPos[vIdx * 3 + 2] = wz;

          gNorm[vIdx * 3 + 0] = 0;
          gNorm[vIdx * 3 + 1] = 1;
          gNorm[vIdx * 3 + 2] = 0;

          gUv[vIdx * 2 + 0] = vx;
          gUv[vIdx * 2 + 1] = 1.0 - vz;
        }
      }

      for (let rz = 0; rz < segs; rz++) {
        for (let rx = 0; rx < segs; rx++) {
          const a = baseV + rz * (segs + 1) + rx;
          const b = a + (segs + 1);
          const c = b + 1;
          const d = a + 1;
          gIndices.push(a, b, d, b, c, d);
        }
      }
    }

    const conformedGlowGeo = new THREE.BufferGeometry();
    conformedGlowGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    conformedGlowGeo.setAttribute('normal', new THREE.BufferAttribute(gNorm, 3));
    conformedGlowGeo.setAttribute('uv', new THREE.BufferAttribute(gUv, 2));
    conformedGlowGeo.setIndex(gIndices);
    conformedGlowGeo.computeBoundingSphere();

    this.groundGlowInst = new THREE.Mesh(conformedGlowGeo, tpl.groundGlowMat);
    this.groundGlowInst.userData.isCameraCollider = false;
    this.groundGlowInst.frustumCulled = false;
    group.add(this.groundGlowInst);

    // 6 pooled warm PointLights for dynamic 3D illumination on nearby characters, plazas & pillars
    for (let i = 0; i < 6; i++) {
      const light = new THREE.PointLight(0xff9438, 2.0, 22.0, 1.25);
      light.castShadow = false;
      group.add(light);
      this.candleLights.push(light);
    }

    this.update(0, 0.25, new THREE.Vector3(0, 0, 0));

    scene.add(group);
    if (scope) {
      scope.trackObject(group, true);
      scope.addDisposer(() => {
        this.activePlacements = [];
        this.stoneInsts = [];
        this.flameOuterInst = null;
        this.flameInnerInst = null;
        this.glowInst = null;
        this.groundGlowInst = null;
        this.candleLights = [];
      });
    }
    return group;
  }

  /**
   * Animates flickering candle flames across all lanterns in the map when it gets dark
   * (no distance culling) and scales warm illumination smoothly with nightFactor.
   */
  public static update(
    elapsed: number,
    nightFactor: number,
    playerPos?: THREE.Vector3,
    _maxViewDistance = 40
  ): void {
    const count = this.activePlacements.length;
    if (count === 0 || !this.flameOuterInst || !this.flameInnerInst || !this.glowInst) return;

    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
    const nightGlow = THREE.MathUtils.smoothstep(nf, 0.12, 0.55);
    const isLit = nightGlow > 0.01;

    const tpl = this.getTemplate();
    const glowIntensity = nightGlow * 2.1;
    tpl.glowMat.opacity = Math.min(1.0, nightGlow * 0.95);
    tpl.groundGlowMat.opacity = Math.min(0.6, nightGlow * 0.44);
    tpl.candleMat.emissiveIntensity = nightGlow * 3.0;

    const mat4 = this.tmpMat;
    const pos = this.tmpPos;
    const quat = this.tmpQuat;
    const scale = this.tmpScale;
    const euler = this.tmpEuler;

    // Populate static stone body matrices once per map load (no distance culling)
    if (this.lastCullDist !== count && this.stoneInsts.length > 0) {
      this.lastCullDist = count;

      for (let i = 0; i < count; i++) {
        const p = this.activePlacements[i];
        const s = p.scale ?? 0.52;
        pos.set(p.x, p.y, p.z);
        euler.set(0, p.rotY ?? 0, 0);
        quat.setFromEuler(euler);
        scale.setScalar(s);
        mat4.compose(pos, quat, scale);
        for (let m = 0; m < this.stoneInsts.length; m++) {
          this.stoneInsts[m].setMatrixAt(i, mat4);
        }
      }
      for (let m = 0; m < this.stoneInsts.length; m++) {
        this.stoneInsts[m].instanceMatrix.needsUpdate = true;
      }
    }

    this.flameOuterInst.visible = isLit;
    this.flameInnerInst.visible = isLit;
    this.glowInst.visible = isLit;
    if (this.groundGlowInst) {
      this.groundGlowInst.visible = isLit;
    }

    if (!isLit) {
      for (let k = 0; k < this.candleLights.length; k++) {
        this.candleLights[k].visible = false;
      }
      return;
    }

    for (let i = 0; i < count; i++) {
      const p = this.activePlacements[i];

      const s = p.scale ?? 0.52;
      const phase = i * 1.37;
      const wave1 = Math.sin(elapsed * 7.2 + phase) * 0.5 + Math.sin(elapsed * 13.7 + phase) * 0.5;
      const wave2 = Math.cos(elapsed * 5.4 + phase) * 0.5 + Math.sin(elapsed * 17.3 + phase) * 0.5;

      pos.set(p.x, p.y + this.FLAME_Y * s, p.z);
      euler.set(wave2 * 0.06, p.rotY ?? 0, wave1 * 0.09);
      quat.setFromEuler(euler);
      scale.set(
        s * (1.0 + wave1 * 0.07) * (0.9 + nightGlow * 0.2),
        s * (1.0 + wave2 * 0.12) * (0.9 + nightGlow * 0.22),
        s * (1.0 + wave1 * 0.07) * (0.9 + nightGlow * 0.2)
      );
      mat4.compose(pos, quat, scale);
      this.flameOuterInst.setMatrixAt(i, mat4);

      scale.set(s * (1.0 + wave2 * 0.04), s * (1.0 + wave1 * 0.08), s * (1.0 + wave2 * 0.04));
      mat4.compose(pos, quat, scale);
      this.flameInnerInst.setMatrixAt(i, mat4);

      pos.set(p.x, p.y + this.GLOW_Y * s, p.z);
      euler.set(0, (p.rotY ?? 0) + elapsed * 0.15, 0);
      quat.setFromEuler(euler);
      scale.setScalar(s * glowIntensity * (1.0 + wave2 * 0.07));
      mat4.compose(pos, quat, scale);
      this.glowInst.setMatrixAt(i, mat4);
    }

    this.flameOuterInst.instanceMatrix.needsUpdate = true;
    this.flameInnerInst.instanceMatrix.needsUpdate = true;
    this.glowInst.instanceMatrix.needsUpdate = true;

    // Position the pooled PointLights at the nearest lanterns to the player
    if (playerPos && this.candleLights.length > 0) {
      const kLights = this.candleLights.length;
      const bestIndices = new Array<number>(kLights).fill(-1);
      const bestDists = new Array<number>(kLights).fill(Infinity);
      for (let i = 0; i < count; i++) {
        const p = this.activePlacements[i];
        const dx = p.x - playerPos.x;
        const dz = p.z - playerPos.z;
        const dSq = dx * dx + dz * dz;
        for (let slot = 0; slot < kLights; slot++) {
          if (dSq < bestDists[slot]) {
            for (let shift = kLights - 1; shift > slot; shift--) {
              bestDists[shift] = bestDists[shift - 1];
              bestIndices[shift] = bestIndices[shift - 1];
            }
            bestDists[slot] = dSq;
            bestIndices[slot] = i;
            break;
          }
        }
      }

      const baseInt = nightGlow * 9.5;
      const flicker = Math.sin(elapsed * 8.4) * 0.14 + Math.cos(elapsed * 14.1) * 0.08;
      for (let k = 0; k < kLights; k++) {
        const idx = bestIndices[k];
        const light = this.candleLights[k];
        if (idx >= 0) {
          const p = this.activePlacements[idx];
          const s = p.scale ?? 0.52;
          light.position.set(p.x, p.y + 3.0 * s, p.z);
          light.intensity = baseInt * (1.0 + flicker);
          light.visible = true;
        } else {
          light.visible = false;
        }
      }
    }
  }
}
