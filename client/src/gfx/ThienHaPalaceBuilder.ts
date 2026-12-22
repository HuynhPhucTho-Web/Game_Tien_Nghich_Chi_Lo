import * as THREE from 'three';
import { mergeStaticMeshesByMaterial } from '../world/spatial/StaticMeshBatcher.js';
import {
  createLanternGlowMaterials,
  createLanternGroundGlowGeometry,
  createLanternHaloGeometry,
  updateLanternGlowMaterials,
} from '../world/buildings/StoneLanternBuilder.js';

const EPS = 0.004;
const WALL_TILE_W = 5.0; // Chiều rộng 1 ô lặp gạch tường (đơn vị local)
const WALL_TILE_H = 2.6; // Chiều cao 1 ô lặp gạch tường (đơn vị local)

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

function createAgedWoodPBR(seed = 303, tint = '#4b3324') {
  const w = 256, h = 256;
  const rand = seededRandom(seed);
  const cAlb = document.createElement('canvas'); cAlb.width = w; cAlb.height = h;
  const cBmp = document.createElement('canvas'); cBmp.width = w; cBmp.height = h;
  const cRgh = document.createElement('canvas'); cRgh.width = w; cRgh.height = h;
  const ctx = cAlb.getContext('2d')!;
  const bctx = cBmp.getContext('2d')!;
  const rctx = cRgh.getContext('2d')!;

  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  rctx.fillStyle = 'rgb(212,212,212)';
  rctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 280; i++) {
    const x = rand() * w;
    const bw = 1 + rand() * 4.2;
    const p = rand();
    if (p > 0.70) {
      ctx.fillStyle = `rgba(128, 96, 72, ${0.16 + rand() * 0.16})`;
      rctx.fillStyle = 'rgba(228,228,228,0.45)';
    } else if (p > 0.35) {
      ctx.fillStyle = `rgba(92, 62, 44, ${0.20 + rand() * 0.22})`;
      rctx.fillStyle = 'rgba(202,202,202,0.35)';
    } else {
      ctx.fillStyle = `rgba(26, 16, 10, ${0.26 + rand() * 0.30})`;
      rctx.fillStyle = 'rgba(222,222,222,0.4)';
    }
    ctx.fillRect(x, 0, bw, h);
    rctx.fillRect(x, 0, bw, h);

    const bv = p > 0.5 ? 168 : 88;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.42)`;
    bctx.fillRect(x, 0, bw, h);
  }

  for (let c = 0; c < 10; c++) {
    let cx = rand() * w, cy = rand() * h * 0.5;
    const len = 60 + rand() * 120;
    ctx.strokeStyle = 'rgba(20, 12, 7, 0.62)';
    ctx.lineWidth = 1.0 + rand() * 1.1;
    bctx.strokeStyle = 'rgba(22, 22, 22, 0.85)';
    bctx.lineWidth = ctx.lineWidth + 0.6;
    ctx.beginPath(); bctx.beginPath();
    ctx.moveTo(cx, cy); bctx.moveTo(cx, cy);
    for (let step = 0; step < len; step += 18) {
      cx += (rand() - 0.5) * 2.8;
      cy += 18;
      ctx.lineTo(cx, cy); bctx.lineTo(cx, cy);
    }
    ctx.stroke(); bctx.stroke();
  }

  const damp = ctx.createLinearGradient(0, h * 0.68, 0, h);
  damp.addColorStop(0, 'rgba(24, 18, 12, 0)');
  damp.addColorStop(1, 'rgba(22, 20, 14, 0.48)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, h * 0.68, w, h * 0.32);

  const map = new THREE.CanvasTexture(cAlb);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBmp);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(cRgh);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

function createSmoothAgedRoofPBR(seed = 404) {
  const size = 256;
  const rand = seededRandom(seed);
  const cAlb = document.createElement('canvas'); cAlb.width = size; cAlb.height = size;
  const cRgh = document.createElement('canvas'); cRgh.width = size; cRgh.height = size;
  const ctx = cAlb.getContext('2d')!;
  const rctx = cRgh.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0.0, '#44615e');
  g.addColorStop(0.48, '#344f4f');
  g.addColorStop(0.84, '#294040');
  g.addColorStop(1.0, '#273832');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  paintBlotches(ctx, size, size, 42, 46, 125, (rnd) => {
    const p = rnd();
    if (p > 0.62) return { inner: 'rgba(110, 126, 114, 0.20)', mid: 'rgba(98, 114, 104, 0.08)' };
    if (p > 0.30) return { inner: 'rgba(36, 48, 46, 0.24)', mid: 'rgba(34, 46, 44, 0.08)' };
    return { inner: 'rgba(84, 96, 58, 0.22)', mid: 'rgba(72, 84, 52, 0.08)' };
  }, rand);

  for (let i = 0; i < 42; i++) {
    const sx = rand() * size;
    const sw = 4 + rand() * 14;
    const sg = ctx.createLinearGradient(sx, 0, sx, size);
    sg.addColorStop(0, 'rgba(30, 38, 36, 0.0)');
    sg.addColorStop(0.5, `rgba(30, 38, 34, ${0.06 + rand() * 0.08})`);
    sg.addColorStop(1, `rgba(48, 58, 36, ${0.12 + rand() * 0.12})`);
    ctx.fillStyle = sg;
    ctx.fillRect(sx, 0, sw, size);
  }

  rctx.fillStyle = 'rgb(202,202,202)';
  rctx.fillRect(0, 0, size, size);
  paintBlotches(rctx, size, size, 28, 52, 130, (rnd) => {
    const v = Math.floor(188 + rnd() * 44);
    return { inner: `rgba(${v},${v},${v},0.55)`, mid: `rgba(${v},${v},${v},0.22)` };
  }, rand);

  const map = new THREE.CanvasTexture(cAlb);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(cRgh);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, roughnessMap };
}

function addUV2(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.attributes.uv && !geo.attributes.uv2) {
    geo.setAttribute('uv2', new THREE.BufferAttribute(geo.attributes.uv.array, 2));
  }
  return geo;
}

/**
 * Chiếu UV theo tỉ lệ thực tế (Box Projection) dựa trên vector pháp tuyến từng mặt.
 * Giúp gạch trên BoxGeometry và ExtrudeGeometry (tường vòm, cầu thang) có kích thước đồng nhất, không bị kéo giãn.
 */
function applyBoxWorldUV(
  geo: THREE.BufferGeometry,
  tileW = WALL_TILE_W,
  tileH = WALL_TILE_H
): THREE.BufferGeometry {
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  let uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
  if (!uv || uv.count !== pos.count) {
    uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2);
    geo.setAttribute('uv', uv);
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    if (ny >= nx && ny >= nz) {
      // Mặt trên / dưới (mặt bậc cầu thang, mặt trên tường)
      uv.setXY(i, x / tileW, z / tileH);
    } else if (nx >= ny && nx >= nz) {
      // Mặt trái / phải
      uv.setXY(i, z / tileW, y / tileH);
    } else {
      // Mặt trước / sau (tường thành có vòm, cổ bậc cầu thang)
      uv.setXY(i, x / tileW, y / tileH);
    }
  }

  uv.needsUpdate = true;
  if (geo.attributes.uv2) {
    geo.setAttribute('uv2', new THREE.BufferAttribute(new Float32Array(uv.array), 2));
  }
  return geo;
}

interface PalaceMaterials {
  stoneWall: THREE.MeshStandardMaterial;
  stoneFloor: THREE.MeshStandardMaterial;
  stoneFloorInner: THREE.MeshStandardMaterial;
  stoneTrim: THREE.MeshStandardMaterial;
  stoneStep: THREE.MeshStandardMaterial;
  palaceWall: THREE.MeshStandardMaterial;
  woodColumn: THREE.MeshStandardMaterial;
  woodWall: THREE.MeshStandardMaterial;
  woodBeam: THREE.MeshStandardMaterial;
  woodRoofUnder: THREE.MeshStandardMaterial;
  agedBronze: THREE.MeshStandardMaterial;
  roofSmooth: THREE.MeshStandardMaterial;
  darkArchVoid: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  lanternHalo: THREE.MeshBasicMaterial;
  lanternGroundGlow: THREE.MeshBasicMaterial;
  lanternHaloGeo: THREE.BufferGeometry;
}

function createSmoothCurvedRoof(w: number, d: number, topW: number, topD: number, h: number, flare: number, mat: PalaceMaterials): THREE.Group {
  const g = new THREE.Group();
  const segU = 8;
  const segV = 8;
  const roofThick = Math.max(0.08, Math.min(0.16, h * 0.14));

  const hw = w * 0.5, hd = d * 0.5;
  const thw = topW * 0.5, thd = topD * 0.5;

  const botCorners = [
    new THREE.Vector2(-hw,  hd),
    new THREE.Vector2( hw,  hd),
    new THREE.Vector2( hw, -hd),
    new THREE.Vector2(-hw, -hd)
  ];
  const topCorners = [
    new THREE.Vector2(-thw,  thd),
    new THREE.Vector2( thw,  thd),
    new THREE.Vector2( thw, -thd),
    new THREE.Vector2(-thw, -thd)
  ];

  const evalPt = (face: number, u: number, v: number, target = new THREE.Vector3()) => {
    const b0 = botCorners[face], b1 = botCorners[(face + 1) % 4];
    const t0 = topCorners[face], t1 = topCorners[(face + 1) % 4];
    const bx = b0.x + (b1.x - b0.x) * v;
    const bz = b0.y + (b1.y - b0.y) * v;
    const tx = t0.x + (t1.x - t0.x) * v;
    const tz = t0.y + (t1.y - t0.y) * v;

    const x = tx + (bx - tx) * u;
    const z = tz + (bz - tz) * u;
    const ySlope = h * Math.pow(1 - u, 1.52);
    const edgeDist = Math.abs(v - 0.5) * 2.0;
    const yFlare = flare * Math.pow(u, 2.5) * Math.pow(edgeDist, 2.2);
    target.set(x, ySlope + yFlare, z);
    return target;
  };

  const topPositions: number[] = [], topUvs: number[] = [], topIndices: number[] = [];
  const botPositions: number[] = [], botUvs: number[] = [], botIndices: number[] = [];
  const skirtPositions: number[] = [], skirtUvs: number[] = [], skirtIndices: number[] = [];

  let vertOffset = 0;
  let skirtOffset = 0;
  const pt = new THREE.Vector3();

  for (let face = 0; face < 4; face++) {
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const innerShrink = 1.0 - (1.0 - u) * 0.025;
      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        evalPt(face, u, v, pt);
        topPositions.push(pt.x, pt.y, pt.z);
        topUvs.push(v, u);

        botPositions.push(pt.x * innerShrink, pt.y - roofThick, pt.z * innerShrink);
        botUvs.push(v, u);
      }
    }

    const stride = segV + 1;
    for (let iu = 0; iu < segU; iu++) {
      for (let iv = 0; iv < segV; iv++) {
        const a = vertOffset + iu * stride + iv;
        const b = vertOffset + (iu + 1) * stride + iv;
        const c = vertOffset + (iu + 1) * stride + (iv + 1);
        const dIdx = vertOffset + iu * stride + (iv + 1);
        topIndices.push(a, b, dIdx, b, c, dIdx);
        botIndices.push(a, dIdx, b, b, dIdx, c);
      }
    }
    vertOffset += (segU + 1) * (segV + 1);

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      evalPt(face, 1.0, v, pt);
      skirtPositions.push(pt.x, pt.y, pt.z);
      skirtUvs.push(v * 2, 1);
      skirtPositions.push(pt.x, pt.y - roofThick, pt.z);
      skirtUvs.push(v * 2, 0);
    }
    for (let iv = 0; iv < segV; iv++) {
      const a = skirtOffset + iv * 2;
      const b = skirtOffset + iv * 2 + 1;
      const c = skirtOffset + (iv + 1) * 2 + 1;
      const dIdx = skirtOffset + (iv + 1) * 2;
      skirtIndices.push(a, b, dIdx, b, c, dIdx);
    }
    skirtOffset += (segV + 1) * 2;
  }

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(topPositions, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUvs, 2));
  roofGeo.setIndex(topIndices);
  roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, mat.roofSmooth);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  const underGeo = new THREE.BufferGeometry();
  underGeo.setAttribute('position', new THREE.Float32BufferAttribute(botPositions, 3));
  underGeo.setAttribute('uv', new THREE.Float32BufferAttribute(botUvs, 2));
  underGeo.setIndex(botIndices);
  underGeo.computeVertexNormals();
  const underMesh = new THREE.Mesh(underGeo, mat.woodRoofUnder);
  underMesh.receiveShadow = true;
  g.add(underMesh);

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
  skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skirtUvs, 2));
  skirtGeo.setIndex(skirtIndices);
  skirtGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(skirtGeo, mat.woodBeam);
  skirtMesh.receiveShadow = true;
  g.add(skirtMesh);

  const ridgeR = Math.max(0.034, Math.min(0.088, w * 0.011));
  for (let i = 0; i < 4; i++) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      const p = evalPt(i, u, 0);
      p.y += ridgeR * 0.72;
      pts.push(p);
    }
    const end = pts[pts.length - 1];
    const dirX = Math.sign(end.x) * ridgeR * 2.2;
    const dirZ = Math.sign(end.z) * ridgeR * 2.2;
    pts.push(new THREE.Vector3(end.x + dirX, end.y + flare * 0.35 + ridgeR * 1.15, end.z + dirZ));

    const ridgeCurve = new THREE.CatmullRomCurve3(pts);
    const ridgeMesh = new THREE.Mesh(
      new THREE.TubeGeometry(ridgeCurve, 10, ridgeR, 6, false),
      mat.agedBronze
    );
    g.add(ridgeMesh);
  }

  if (topW > 0.08 || topD > 0.08) {
    const capH = ridgeR * 1.4;
    const topPlate = new THREE.Mesh(
      new THREE.BoxGeometry(topW + ridgeR * 1.3, capH, topD + ridgeR * 1.3),
      mat.agedBronze
    );
    topPlate.position.y = h + capH * 0.5 + 0.008;
    topPlate.castShadow = true;
    g.add(topPlate);
  }

  return g;
}

function createLatticeWindow(winW: number, winH: number, cols: number, rows: number, mat: PalaceMaterials): THREE.Group {
  const g = new THREE.Group();
  const frameT = Math.max(0.045, Math.min(0.085, winW * 0.065));
  const barT = frameT * 0.48;

  const pane = new THREE.Mesh(
    new THREE.BoxGeometry(winW - frameT * 1.2, winH - frameT * 1.2, 0.014),
    mat.windowGlow
  );
  pane.position.z = 0.008;
  g.add(pane);

  const topB = new THREE.Mesh(new THREE.BoxGeometry(winW, frameT, 0.048), mat.woodColumn);
  topB.position.set(0, winH * 0.5 - frameT * 0.5, 0.026);
  g.add(topB);

  const botB = new THREE.Mesh(new THREE.BoxGeometry(winW, frameT, 0.048), mat.woodColumn);
  botB.position.set(0, -winH * 0.5 + frameT * 0.5, 0.026);
  g.add(botB);

  const innerH = Math.max(0.05, winH - frameT * 2);
  const innerW = Math.max(0.05, winW - frameT * 2);

  [-1, 1].forEach((side) => {
    const sideB = new THREE.Mesh(new THREE.BoxGeometry(frameT, innerH, 0.046), mat.woodColumn);
    sideB.position.set(side * (winW * 0.5 - frameT * 0.5), 0, 0.026);
    g.add(sideB);
  });

  for (let c = 1; c < cols; c++) {
    const lx = -innerW * 0.5 + (c / cols) * innerW;
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(barT, innerH - 0.004, 0.026), mat.woodBeam);
    vBar.position.set(lx, 0, 0.024);
    g.add(vBar);
  }

  for (let r = 1; r < rows; r++) {
    const ly = -innerH * 0.5 + (r / rows) * innerH;
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(innerW - 0.004, barT, 0.022), mat.woodBeam);
    hBar.position.set(0, ly, 0.032);
    g.add(hBar);
  }

  return g;
}

interface TimberOpts {
  baysX?: number;
  baysZ?: number;
  colSize?: number;
  wallMat?: THREE.Material;
  winFaces?: boolean[];
  winCols?: number;
  winRows?: number;
  centerOnly?: boolean;
}

function createTimberRoomBlock(w: number, h: number, d: number, mat: PalaceMaterials, opts: TimberOpts = {}): THREE.Group {
  const g = new THREE.Group();
  const baysX = opts.baysX ?? 3;
  const baysZ = opts.baysZ ?? 3;
  const colSize = opts.colSize ?? Math.max(0.11, Math.min(0.22, Math.min(w, d) * 0.085));
  const beamH = colSize * 0.82;
  const wallInset = colSize * 0.42;

  const coreW = Math.max(0.2, w - wallInset * 2);
  const coreD = Math.max(0.2, d - wallInset * 2);
  const coreH = Math.max(0.2, h - 0.012);
  const coreWallGeo = opts.wallMat === mat.palaceWall
    ? applyBoxWorldUV(new THREE.BoxGeometry(coreW, coreH, coreD))
    : new THREE.BoxGeometry(coreW, coreH, coreD);
  const coreWall = new THREE.Mesh(coreWallGeo, opts.wallMat || mat.woodWall);
  coreWall.position.y = h * 0.5;
  coreWall.castShadow = true;
  coreWall.receiveShadow = true;
  g.add(coreWall);

  const halfW = w * 0.5 - colSize * 0.35;
  const halfD = d * 0.5 - colSize * 0.35;
  const colGeo = new THREE.BoxGeometry(colSize, h, colSize);

  for (let i = 0; i <= baysX; i++) {
    const cx = -halfW + (i / baysX) * (halfW * 2);
    [-1, 1].forEach((sz) => {
      const col = new THREE.Mesh(colGeo, mat.woodColumn);
      col.position.set(cx, h * 0.5, sz * halfD);
      col.castShadow = true;
      col.receiveShadow = true;
      g.add(col);
    });
  }
  for (let j = 1; j < baysZ; j++) {
    const cz = -halfD + (j / baysZ) * (halfD * 2);
    [-1, 1].forEach((sx) => {
      const col = new THREE.Mesh(colGeo, mat.woodColumn);
      col.position.set(sx * halfW, h * 0.5, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      g.add(col);
    });
  }

  const beamThick = colSize - 0.024;
  const beamYList = h > 1.35
    ? [beamH * 0.5 + 0.004, h * 0.32, h - beamH * 0.5 - 0.004]
    : [beamH * 0.5 + 0.004, h - beamH * 0.5 - 0.004];

  beamYList.forEach((by, idx) => {
    const bh = idx === 1 && beamYList.length === 3 ? beamH * 0.65 : beamH;
    [-1, 1].forEach((sz) => {
      const bx = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 - colSize * 0.2, bh, beamThick), mat.woodBeam);
      bx.position.set(0, by, sz * halfD);
      bx.castShadow = true;
      g.add(bx);
    });
    [-1, 1].forEach((sx) => {
      const bz = new THREE.Mesh(new THREE.BoxGeometry(beamThick, bh, halfD * 2 - colSize * 0.2), mat.woodBeam);
      bz.position.set(sx * halfW, by, 0);
      bz.castShadow = true;
      g.add(bz);
    });
  });

  const winFaces = opts.winFaces ?? [true, true, true, true];
  const winY = beamYList.length === 3 ? (h * 0.32 + (h - beamH)) * 0.5 : h * 0.52;
  const winH = beamYList.length === 3 ? Math.max(0.32, (h - beamH - h * 0.32) * 0.78) : Math.max(0.28, (h - beamH * 2) * 0.78);

  const baySpanX = (halfW * 2) / baysX;
  const baySpanZ = (halfD * 2) / baysZ;
  const winCols = opts.winCols ?? 3;
  const winRows = opts.winRows ?? 3;

  [0, 1].forEach((fIdx) => {
    if (!winFaces[fIdx]) return;
    const sz = fIdx === 0 ? 1 : -1;
    const rotY = fIdx === 0 ? 0 : Math.PI;
    for (let i = 0; i < baysX; i++) {
      if (opts.centerOnly && baysX >= 3 && (i === 0 || i === baysX - 1)) continue;
      const cx = -halfW + (i + 0.5) * baySpanX;
      const ww = Math.max(0.26, baySpanX - colSize * 1.18);
      const win = createLatticeWindow(ww, winH, winCols, winRows, mat);
      win.position.set(cx, winY, sz * (coreD * 0.5 + 0.005));
      win.rotation.y = rotY;
      g.add(win);
    }
  });

  [2, 3].forEach((fIdx) => {
    if (!winFaces[fIdx]) return;
    const sx = fIdx === 2 ? 1 : -1;
    const rotY = fIdx === 2 ? Math.PI / 2 : -Math.PI / 2;
    for (let j = 0; j < baysZ; j++) {
      if (opts.centerOnly && baysZ >= 3 && (j === 0 || j === baysZ - 1)) continue;
      const cz = -halfD + (j + 0.5) * baySpanZ;
      const ww = Math.max(0.26, baySpanZ - colSize * 1.18);
      const win = createLatticeWindow(ww, winH, winCols, winRows, mat);
      win.position.set(sx * (coreW * 0.5 + 0.005), winY, cz);
      win.rotation.y = rotY;
      g.add(win);
    }
  });

  return g;
}

function buildMiniStoneLantern(mat: PalaceMaterials): THREE.Group {
  const g = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.16, 6), mat.stoneTrim);
  plinth.position.y = 0.08 + EPS;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.12, 8), mat.stoneWall);
  lotusBase.position.y = 0.22 + EPS;
  lotusBase.castShadow = true;
  g.add(lotusBase);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.62, 8), mat.stoneWall);
  shaft.position.y = 0.59 + EPS;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 8), mat.stoneTrim);
  ring.position.y = 0.59 + EPS;
  g.add(ring);

  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.18, 0.15, 6), mat.stoneTrim);
  tray.position.y = 0.975 + EPS;
  g.add(tray);

  const fireY = 1.22 + EPS;
  const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 6), mat.lanternGlow);
  coreGlow.position.y = fireY;
  g.add(coreGlow);

  const halo = new THREE.Mesh(mat.lanternHaloGeo, mat.lanternHalo);
  halo.position.y = fireY;
  halo.userData.isGlowEffect = true;
  g.add(halo);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.34, 0.052), mat.stoneTrim);
    post.position.set(Math.cos(a) * 0.21, fireY, Math.sin(a) * 0.21);
    post.rotation.y = -a;
    g.add(post);
  }

  const roofPts = [
    new THREE.Vector2(0.48, 0.0),
    new THREE.Vector2(0.45, 0.045),
    new THREE.Vector2(0.30, 0.10),
    new THREE.Vector2(0.16, 0.20),
    new THREE.Vector2(0.06, 0.28),
    new THREE.Vector2(0.0, 0.30)
  ];
  const roof = new THREE.Mesh(new THREE.LatheGeometry(roofPts, 6), mat.stoneTrim);
  roof.position.y = 1.38 + EPS;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), mat.stoneTrim);
  finial.scale.set(1, 1.35, 1);
  finial.position.y = 1.72 + EPS;
  g.add(finial);

  return g;
}

function createStoneStaircase(
  width: number,
  height: number,
  run: number,
  steps: number,
  mat: PalaceMaterials,
  backEmbed = 0.32
): THREE.Group {
  const g = new THREE.Group();
  const stepH = height / (steps + 1);
  const stepD = run / steps;
  const innerW = width - 0.52;
  const topStepY = steps * stepH;

  // 1. Phần hiển thị bậc thang (Visual-only, không chặn ngang nhân vật)
  const stairShape = new THREE.Shape();
  stairShape.moveTo(-backEmbed, EPS);
  stairShape.lineTo(run, EPS);
  for (let i = steps - 1; i >= 0; i--) {
    const xFront = (i + 1) * stepD;
    const xBack = i * stepD;
    const yTop = (steps - i) * stepH;
    stairShape.lineTo(xFront, yTop);
    stairShape.lineTo(xBack, yTop);
  }
  stairShape.lineTo(-backEmbed, topStepY);
  stairShape.closePath();

  const stepsGeo = new THREE.ExtrudeGeometry(stairShape, { depth: innerW, bevelEnabled: false });
  stepsGeo.rotateY(-Math.PI / 2);
  // Đồng bộ UV gạch đá theo kích thước thật giống tường thành
  applyBoxWorldUV(stepsGeo, WALL_TILE_W, WALL_TILE_H);

  const stepsMesh = new THREE.Mesh(stepsGeo, mat.stoneStep);
  stepsMesh.position.set(innerW * 0.5, 0, 0);
  stepsMesh.castShadow = true;
  stepsMesh.receiveShadow = true;
  stepsMesh.userData.noPlayerCollision = true;
  stepsMesh.userData.isStairVisual = true;
  g.add(stepsMesh);

  // 2. Dốc tàng hình (Invisible Smooth Ramp) giúp nhân vật trượt lên xuống mượt mà
  const zBottom = run + 0.14;
  const zTop = -0.14;
  const rampRun = zBottom - zTop;
  const rampRise = height;
  const rampLen = Math.hypot(rampRun, rampRise);
  const rampAngle = Math.atan2(rampRise, rampRun);
  const rampThick = 0.24;

  const rampGeo = new THREE.BoxGeometry(innerW + 0.08, rampThick, rampLen);
  const rampMat = new THREE.MeshBasicMaterial({ visible: false });
  const rampMesh = new THREE.Mesh(rampGeo, rampMat);
  rampMesh.name = 'stair_walkable_ramp';

  // Đặt mặt trên cùng của khối dốc nằm khít đúng mép mũi bậc thang để chân không bị lún vào bậc
  const stepNoseLift = (height / Math.max(1, steps)) * 0.58;
  const midY = rampRise * 0.5 + stepNoseLift;
  const midZ = (zBottom + zTop) * 0.5;
  const offsetY = -(rampThick * 0.5) * Math.cos(rampAngle);
  const offsetZ = -(rampThick * 0.5) * Math.sin(rampAngle);

  rampMesh.position.set(0, midY + offsetY, midZ + offsetZ);
  rampMesh.rotation.x = rampAngle;
  rampMesh.userData.isWalkable = true;
  rampMesh.userData.isStairRamp = true;
  rampMesh.userData.isPlayerObstacle = true;
  rampMesh.userData.isCameraCollider = false;
  g.add(rampMesh);

  // 3. Thành lan can đá hai bên cầu thang (đồng bộ UV gạch tường thành)
  const slopeLen = Math.hypot(run, topStepY);
  const slopeAngle = Math.atan2(topStepY, run);
  [-1, 1].forEach((side) => {
    const sx = side * (width * 0.5 - 0.13);
    const wallShape = new THREE.Shape();
    wallShape.moveTo(-backEmbed, EPS);
    wallShape.lineTo(run, EPS);
    wallShape.lineTo(run, 0.35);
    wallShape.lineTo(0, topStepY + 0.42);
    wallShape.lineTo(-backEmbed, topStepY + 0.42);
    wallShape.closePath();

    const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: 0.24, bevelEnabled: false });
    wallGeo.rotateY(-Math.PI / 2);
    applyBoxWorldUV(wallGeo, WALL_TILE_W, WALL_TILE_H);

    const wall = new THREE.Mesh(wallGeo, mat.stoneWall);
    wall.position.set(sx + 0.12, 0, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    wall.userData.noPlayerCollision = true;
    g.add(wall);

    const railGeo = applyBoxWorldUV(new THREE.BoxGeometry(0.28, 0.13, slopeLen + 0.18), WALL_TILE_W, WALL_TILE_H);
    const rail = new THREE.Mesh(railGeo, mat.stoneTrim);
    rail.position.set(sx, topStepY * 0.5 + 0.45, run * 0.5);
    rail.rotation.x = slopeAngle;
    g.add(rail);

    const botPostGeo = applyBoxWorldUV(new THREE.BoxGeometry(0.32, 0.62, 0.32), WALL_TILE_W, WALL_TILE_H);
    const botPost = new THREE.Mesh(botPostGeo, mat.stoneTrim);
    botPost.position.set(sx, 0.31 + EPS, run + 0.17);
    g.add(botPost);
  });

  return g;
}

export class ThienHaPalaceBuilder {
  private static activeWindowGlowMat: THREE.MeshStandardMaterial | null = null;
  private static activeLanternGlowMat: THREE.MeshStandardMaterial | null = null;
  private static activeLanternHaloMat: THREE.MeshBasicMaterial | null = null;
  private static activeLanternGroundMat: THREE.MeshBasicMaterial | null = null;
  private static palaceNightLights: THREE.PointLight[] = [];
  private static readonly dayWindowCol = new THREE.Color(0x261c14);
  private static readonly nightWindowCol = new THREE.Color(0xffcf86);

  /**
   * Tăng độ sáng cửa sổ, đèn lồng và ánh sáng ấm trên toàn thành khi trời tối.
   */
  public static update(nightFactor: number): void {
    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
    const nightGlow = updateLanternGlowMaterials(
      { haloMat: this.activeLanternHaloMat, groundMat: this.activeLanternGroundMat },
      nf
    );
    if (this.activeWindowGlowMat) {
      this.activeWindowGlowMat.emissiveIntensity = nightGlow * 2.85;
      this.activeWindowGlowMat.color.copy(this.dayWindowCol).lerp(this.nightWindowCol, nightGlow * 0.85);
    }
    if (this.activeLanternGlowMat) {
      this.activeLanternGlowMat.emissiveIntensity = nightGlow * 3.6;
    }
    const lightInt = nightGlow * 2.8;
    for (let i = 0; i < this.palaceNightLights.length; i++) {
      const l = this.palaceNightLights[i];
      l.intensity = lightInt;
      l.visible = lightInt > 0.02;
    }
  }

  /**
   * Trả về danh sách các mặt phẳng/dốc cầu thang đi được trong kiến trúc (hữu ích nếu script di chuyển tách riêng Raycast mặt đất).
   */
  public static getWalkableMeshes(complexRoot: THREE.Object3D): THREE.Mesh[] {
    const list: THREE.Mesh[] = [];
    complexRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.userData.isWalkable) {
        list.push(obj as THREE.Mesh);
      }
    });
    return list;
  }

  public static build(scene: THREE.Scene): THREE.Group {
    const complexRoot = new THREE.Group();
    complexRoot.name = 'thien_ha_dai_dien_complex';
    // Thu gọn Thiên Hà Đại Điện theo tỷ lệ 0.75x đồng bộ với đảo mới (1.45 * 0.75 = 1.09)
    complexRoot.position.set(0, 7.5, -96.5);
    complexRoot.scale.setScalar(1.09);

    const balustradePosts: Array<{ x: number; y: number; z: number; rotY: number }> = [];
    const balustradeRails: Array<{ x: number; y: number; z: number; len: number; rotY: number }> = [];

    const addBalustradeSegment = (x1: number, z1: number, x2: number, z2: number, yBase: number, postSpacing = 1.15) => {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.25) return;
      const angle = Math.atan2(dx, dz);
      const count = Math.max(2, Math.round(len / postSpacing) + 1);
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        balustradePosts.push({ x: x1 + dx * t, y: yBase + EPS, z: z1 + dz * t, rotY: angle });
      }
      balustradeRails.push({ x: (x1 + x2) * 0.5, y: yBase + EPS, z: (z1 + z2) * 0.5, len: Math.max(0.1, len - 0.04), rotY: angle });
    };

    // Dùng bộ nền gạch đá sáng giống lối đi (/textures/stone/seaworn_stone_tiles_*) cho toàn bộ thành
    const texLoader = new THREE.TextureLoader();
    const loadTileTex = (url: string, isSRGB: boolean, repX = 1, repY = 1) => {
      const t = texLoader.load(url);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repX, repY);
      t.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return t;
    };

    const wallDiff = loadTileTex('/textures/stone/seaworn_stone_tiles_diff_1k.jpg', true, 1, 1);
    const floorDiff = loadTileTex('/textures/stone/seaworn_stone_tiles_diff_1k.jpg', true, 12, 12);

    const woodColPBR = createAgedWoodPBR(303, '#452b1d');
    const woodWallPBR = createAgedWoodPBR(317, '#5a3f2f');
    const roofPBR = createSmoothAgedRoofPBR(404);

    const { haloMat: lanternHalo, groundMat: lanternGroundGlow } = createLanternGlowMaterials();
    const lanternHaloGeo = createLanternHaloGeometry(1.35);

    const mat: PalaceMaterials = {
      stoneWall: new THREE.MeshStandardMaterial({
        color: 0xf8fafc, map: wallDiff, roughness: 0.85, metalness: 0.02
      }),
      stoneFloor: new THREE.MeshStandardMaterial({
        color: 0xc8ccca, map: floorDiff, roughness: 0.85, metalness: 0.03
      }),
      stoneFloorInner: new THREE.MeshStandardMaterial({
        color: 0xc8ccca, map: floorDiff, roughness: 0.85, metalness: 0.03
      }),
      stoneTrim: new THREE.MeshStandardMaterial({
        color: 0xbec4c2, map: wallDiff, roughness: 0.88, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
      }),
      // Cầu thang dùng chung nền gạch lối đi sáng màu để đồng bộ toàn thành
      stoneStep: new THREE.MeshStandardMaterial({
        color: 0xc8ccca, map: wallDiff, roughness: 0.86, metalness: 0.02
      }),
      palaceWall: new THREE.MeshStandardMaterial({
        color: 0xc2c6c4, map: wallDiff, roughness: 0.88, metalness: 0.02
      }),
      woodColumn: new THREE.MeshStandardMaterial({
        map: woodColPBR.map, roughness: 0.85, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
      }),
      woodWall: new THREE.MeshStandardMaterial({
        map: woodWallPBR.map, roughness: 0.88, metalness: 0.02
      }),
      woodBeam: new THREE.MeshStandardMaterial({
        color: 0x3f291c, map: woodColPBR.map, roughness: 0.86, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
      }),
      woodRoofUnder: new THREE.MeshStandardMaterial({
        color: 0x352217, map: woodColPBR.map, roughness: 0.90, metalness: 0.02
      }),
      agedBronze: new THREE.MeshStandardMaterial({
        color: 0x82704a, roughness: 0.66, metalness: 0.38, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
      }),
      roofSmooth: new THREE.MeshStandardMaterial({
        map: roofPBR.map, roughness: 0.78, metalness: 0.03
      }),
      darkArchVoid: new THREE.MeshStandardMaterial({
        color: 0x161513, roughness: 0.98, metalness: 0.0
      }),
      windowGlow: new THREE.MeshStandardMaterial({
        color: 0x261c14, emissive: new THREE.Color(0xff9a3e), emissiveIntensity: 0.0, roughness: 0.88, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
      }),
      lanternGlow: new THREE.MeshStandardMaterial({
        color: 0x4c3b2a, emissive: new THREE.Color(0xffaa48), emissiveIntensity: 0.0, roughness: 0.72, metalness: 0.0
      }),
      lanternHalo,
      lanternGroundGlow,
      lanternHaloGeo,
    };

    this.activeWindowGlowMat = mat.windowGlow;
    this.activeLanternGlowMat = mat.lanternGlow;
    this.activeLanternHaloMat = mat.lanternHalo;
    this.activeLanternGroundMat = mat.lanternGroundGlow;
    this.palaceNightLights = [];

    const Y1 = 3.5;
    const Y2 = 5.7;
    const Y3 = 6.9;

    // 1. Nền đá tầng 1 (36x36)
    {
      const W = 36, D = 36, slabH = 0.16, bodyH = Y1 - slabH;
      const g = new THREE.Group();
      const coreDepth = D - 1.84;
      const core = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(W, bodyH, coreDepth)), mat.stoneWall);
      core.position.set(0, bodyH * 0.5, -0.92);
      core.castShadow = true; core.receiveShadow = true;
      g.add(core);

      const facadeShape = new THREE.Shape();
      facadeShape.moveTo(-W * 0.5, 0);
      facadeShape.lineTo(W * 0.5, 0);
      facadeShape.lineTo(W * 0.5, bodyH);
      facadeShape.lineTo(-W * 0.5, bodyH);
      facadeShape.closePath();

      const archCenters = [-14.2, -10.2, -6.2, 6.2, 10.2, 14.2];
      const archW = 2.05, archStraightH = 1.45, archR = archW * 0.5;
      archCenters.forEach((cx) => {
        const hole = new THREE.Path();
        hole.moveTo(cx - archR, 0);
        hole.lineTo(cx - archR, archStraightH);
        hole.absarc(cx, archStraightH, archR, Math.PI, 0, true);
        hole.lineTo(cx + archR, 0);
        hole.closePath();
        facadeShape.holes.push(hole);
      });

      const facadeGeo = new THREE.ExtrudeGeometry(facadeShape, { depth: 1.82, bevelEnabled: false, curveSegments: 18 });
      applyBoxWorldUV(facadeGeo, WALL_TILE_W, WALL_TILE_H);
      const facadeMesh = new THREE.Mesh(facadeGeo, mat.stoneWall);
      facadeMesh.position.set(0, 0, D * 0.5 - 1.82);
      facadeMesh.castShadow = true; facadeMesh.receiveShadow = true;
      g.add(facadeMesh);

      const archBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.8, bodyH - 0.2), mat.darkArchVoid);
      archBackdrop.position.set(0, bodyH * 0.5, D * 0.5 - 1.825);
      archBackdrop.userData.noPlayerCollision = true;
      g.add(archBackdrop);

      const topSlab = new THREE.Mesh(addUV2(new THREE.BoxGeometry(W + 0.24, slabH, D + 0.24)), mat.stoneFloor);
      topSlab.position.set(0, bodyH + slabH * 0.5, 0);
      topSlab.receiveShadow = true;
      topSlab.userData.isWalkable = true;
      g.add(topSlab);

      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        const buttress = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(1.12, bodyH * 0.62, 1.12)), mat.stoneWall);
        buttress.position.set(sx * (W * 0.5 - 0.14), bodyH * 0.31 + EPS, sz * (D * 0.5 - 0.14));
        buttress.castShadow = true; buttress.receiveShadow = true;
        g.add(buttress);
      });

      const mainStairs = createStoneStaircase(4.8, Y1, 6.6, 14, mat, 0.35);
      mainStairs.position.set(0, 0, D * 0.5);
      g.add(mainStairs);

      [-3.0, 3.0].forEach((px) => {
        const pier = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(1.45, Y1 + 0.08, 1.86)), mat.stoneWall);
        pier.position.set(px, (Y1 + 0.08) * 0.5, D * 0.5 + 0.94);
        pier.castShadow = true; pier.receiveShadow = true;
        g.add(pier);
      });

      const edge = W * 0.5 - 0.22;
      addBalustradeSegment(-edge, edge, -2.5, edge, Y1);
      addBalustradeSegment(2.5, edge, edge, edge, Y1);
      addBalustradeSegment(-edge, -edge, edge, -edge, Y1);
      addBalustradeSegment(-edge, -edge, -edge, -1.0, Y1);
      addBalustradeSegment(-edge, 2.6, -edge, edge, Y1);
      addBalustradeSegment(edge, -edge, edge, -1.0, Y1);
      addBalustradeSegment(edge, 2.6, edge, edge, Y1);
      complexRoot.add(g);
    }

    // 2. Nền đá tầng 2
    {
      const W = 22.4, D = 20.6, deckH = 0.18, corniceH = 0.18;
      const coreH = (Y2 - Y1) - deckH - corniceH;
      const g = new THREE.Group();

      const core = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(W - 0.6, coreH - EPS, D - 1.6)), mat.stoneWall);
      core.position.set(0, Y1 + EPS + (coreH - EPS) * 0.5, -0.8);
      core.castShadow = true; core.receiveShadow = true;
      g.add(core);

      const cornice = new THREE.Mesh(new THREE.BoxGeometry(W + 0.22, corniceH, D + 0.22), mat.agedBronze);
      cornice.position.set(0, Y1 + coreH + corniceH * 0.5, 0);
      cornice.castShadow = true;
      cornice.userData.noPlayerCollision = true;
      g.add(cornice);

      const deck = new THREE.Mesh(addUV2(new THREE.BoxGeometry(W, deckH, D)), mat.stoneFloor);
      deck.position.set(0, Y2 - deckH * 0.5, 0);
      deck.castShadow = true; deck.receiveShadow = true;
      deck.userData.isWalkable = true;
      g.add(deck);

      [-9.6, -7.2, -4.8, -2.5, 2.5, 4.8, 7.2, 9.6].forEach((cx) => {
        const col = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(0.42, coreH - EPS, 0.42)), mat.stoneWall);
        col.position.set(cx, Y1 + EPS + (coreH - EPS) * 0.5, D * 0.5 - 0.45);
        col.castShadow = true; col.receiveShadow = true;
        g.add(col);
      });

      const midAbutment = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(3.4, coreH - EPS, 1.72)), mat.stoneWall);
      midAbutment.position.set(0, Y1 + EPS + (coreH - EPS) * 0.5, D * 0.5 - 0.86);
      midAbutment.castShadow = true; midAbutment.receiveShadow = true;
      g.add(midAbutment);

      const midStairs = createStoneStaircase(3.4, Y2 - Y1, 4.3, 10, mat, 0.45);
      midStairs.position.set(0, Y1, D * 0.5);
      g.add(midStairs);

      const hw = W * 0.5 - 0.22, hd = D * 0.5 - 0.22;
      addBalustradeSegment(-hw, hd, -1.8, hd, Y2);
      addBalustradeSegment(1.8, hd, hw, hd, Y2);
      addBalustradeSegment(-hw, -hd, hw, -hd, Y2);
      addBalustradeSegment(-hw, -hd, -hw, -0.65, Y2);
      addBalustradeSegment(-hw, 1.85, -hw, hd, Y2);
      addBalustradeSegment(hw, -hd, hw, -0.65, Y2);
      addBalustradeSegment(hw, 1.85, hw, hd, Y2);
      complexRoot.add(g);
    }

    // 3. Bệ Đại Điện tầng 3
    {
      const W = 11.8, D = 11.4, topH = 0.14, bodyH = (Y3 - Y2) - topH, zCenter = -1.2;
      const g = new THREE.Group();

      const dais = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(W, bodyH - EPS, D)), mat.stoneWall);
      dais.position.set(0, Y2 + EPS + (bodyH - EPS) * 0.5, zCenter);
      dais.castShadow = true; dais.receiveShadow = true;
      g.add(dais);

      const top = new THREE.Mesh(addUV2(new THREE.BoxGeometry(W + 0.16, topH, D + 0.16)), mat.stoneFloor);
      top.position.set(0, Y3 - topH * 0.5, zCenter);
      top.receiveShadow = true;
      top.userData.isWalkable = true;
      g.add(top);

      const frontStair = createStoneStaircase(2.6, Y3 - Y2, 2.5, 6, mat, 0.35);
      frontStair.position.set(0, Y2, zCenter + D * 0.5);
      g.add(frontStair);

      [-1, 1].forEach((side) => {
        const sideStair = createStoneStaircase(2.0, Y3 - Y2, 2.1, 6, mat, 0.35);
        sideStair.position.set(side * (W * 0.5), Y2, zCenter + 0.2);
        sideStair.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(sideStair);
      });

      const hw = W * 0.5 - 0.18;
      const zFront = zCenter + D * 0.5 - 0.18;
      const zBack = zCenter - D * 0.5 + 0.18;
      addBalustradeSegment(-hw, zFront, -1.45, zFront, Y3, 1.0);
      addBalustradeSegment(1.45, zFront, hw, zFront, Y3, 1.0);
      addBalustradeSegment(-hw, zBack, hw, zBack, Y3, 1.0);
      addBalustradeSegment(-hw, zBack, -hw, zCenter - 0.95, Y3, 1.0);
      addBalustradeSegment(-hw, zCenter + 1.35, -hw, zFront, Y3, 1.0);
      addBalustradeSegment(hw, zBack, hw, zCenter - 0.95, Y3, 1.0);
      addBalustradeSegment(hw, zCenter + 1.35, hw, zFront, Y3, 1.0);
      complexRoot.add(g);
    }

    // 4. Đại Điện Trung Tâm
    {
      const g = new THREE.Group();
      g.position.set(0, Y3 + EPS, -1.35);
      const bodyW = 7.8, bodyD = 7.4, bodyH = 5.6, tW = 0.42, doorW = 2.34, doorH = 2.26;
      const frontSideW = (bodyW - doorW) * 0.5;

      [-1, 1].forEach((sx) => {
        const fw = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(frontSideW, bodyH, tW)), mat.palaceWall);
        fw.position.set(sx * (doorW * 0.5 + frontSideW * 0.5), bodyH * 0.5, bodyD * 0.5 - tW * 0.5);
        fw.castShadow = true; fw.receiveShadow = true;
        g.add(fw);
      });
      const frontHeaderH = bodyH - doorH;
      const frontHeader = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(doorW, frontHeaderH, tW)), mat.palaceWall);
      frontHeader.position.set(0, doorH + frontHeaderH * 0.5, bodyD * 0.5 - tW * 0.5);
      frontHeader.castShadow = true; frontHeader.receiveShadow = true;
      g.add(frontHeader);

      [-1, 1].forEach((sx) => {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.16, doorH, tW + 0.08), mat.woodColumn);
        jamb.position.set(sx * (doorW * 0.5 - 0.08), doorH * 0.5, bodyD * 0.5 - tW * 0.5);
        jamb.castShadow = true;
        g.add(jamb);
      });
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.12, 0.18, tW + 0.12), mat.woodBeam);
      lintel.position.set(0, doorH - 0.09, bodyD * 0.5 - tW * 0.5);
      lintel.castShadow = true;
      g.add(lintel);

      const backWall = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(bodyW, bodyH, tW)), mat.palaceWall);
      backWall.position.set(0, bodyH * 0.5, -bodyD * 0.5 + tW * 0.5);
      backWall.castShadow = true; backWall.receiveShadow = true;
      g.add(backWall);

      const sideLen = bodyD - tW * 2;
      [-1, 1].forEach((sx) => {
        const sw = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(tW, bodyH, sideLen)), mat.palaceWall);
        sw.position.set(sx * (bodyW * 0.5 - tW * 0.5), bodyH * 0.5, 0);
        sw.castShadow = true; sw.receiveShadow = true;
        g.add(sw);
      });

      const innerFloor = new THREE.Mesh(addUV2(new THREE.BoxGeometry(bodyW - tW * 2 - 0.02, 0.04, sideLen - 0.02)), mat.stoneFloorInner);
      innerFloor.position.set(0, 0.02, 0);
      innerFloor.receiveShadow = true;
      innerFloor.userData.isWalkable = true;
      g.add(innerFloor);

      const thresholdFloor = new THREE.Mesh(addUV2(new THREE.BoxGeometry(doorW - 0.04, 0.04, 2.35)), mat.stoneFloorInner);
      thresholdFloor.position.set(0, 0.02, bodyD * 0.5 + 0.72);
      thresholdFloor.receiveShadow = true;
      thresholdFloor.userData.isWalkable = true;
      g.add(thresholdFloor);

      const ceiling = new THREE.Mesh(new THREE.BoxGeometry(bodyW - tW * 2, 0.14, sideLen), mat.woodRoofUnder);
      ceiling.position.set(0, bodyH - 0.12, 0);
      g.add(ceiling);

      [[-2.05, -1.55], [2.05, -1.55], [-2.05, 1.55], [2.05, 1.55]].forEach(([cx, cz]) => {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 8), mat.stoneTrim);
        base.position.set(cx, 0.15, cz); base.receiveShadow = true;
        g.add(base);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, bodyH - 0.42, 10), mat.woodColumn);
        col.position.set(cx, 0.26 + (bodyH - 0.42) * 0.5, cz);
        col.castShadow = true; col.receiveShadow = true;
        g.add(col);
      });

      [-1.55, 1.55].forEach((cz) => {
        const beamX = new THREE.Mesh(new THREE.BoxGeometry(bodyW - tW * 2 - 0.04, 0.26, 0.22), mat.woodBeam);
        beamX.position.set(0, bodyH - 0.32, cz);
        g.add(beamX);
      });
      [-2.05, 2.05].forEach((cx) => {
        const beamZ = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, sideLen - 0.04), mat.woodBeam);
        beamZ.position.set(cx, bodyH - 0.34, 0);
        g.add(beamZ);
      });

      // Nội thất thờ cổ
      const shrineGrp = new THREE.Group();
      shrineGrp.position.set(0, 0.04, -2.05);
      const dais1 = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(4.2, 0.24, 2.1)), mat.stoneTrim);
      dais1.position.y = 0.12; dais1.receiveShadow = true; shrineGrp.add(dais1);
      const dais2 = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(3.4, 0.22, 1.55)), mat.stoneStep);
      dais2.position.set(0, 0.35, -0.15); dais2.receiveShadow = true; shrineGrp.add(dais2);

      const altarTop = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.10, 0.88), mat.woodColumn);
      altarTop.position.set(0, 1.38, -0.05); altarTop.castShadow = true; altarTop.receiveShadow = true; shrineGrp.add(altarTop);
      const altarApron = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.20, 0.74), mat.woodBeam);
      altarApron.position.set(0, 1.23, -0.05); shrineGrp.add(altarApron);

      [[-1.06, -0.36], [1.06, -0.36], [-1.06, 0.26], [1.06, 0.26]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.88, 0.11), mat.woodColumn);
        leg.position.set(lx, 0.90, lz); leg.castShadow = true; shrineGrp.add(leg);
      });

      const censerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.15, 0.22, 12), mat.agedBronze);
      censerBody.position.set(0, 1.54, -0.02); shrineGrp.add(censerBody);
      const censerEmber = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 10), mat.lanternGlow);
      censerEmber.position.set(0, 1.65, -0.02); shrineGrp.add(censerEmber);

      [-0.82, 0.82].forEach((cx) => {
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.10, 0.34, 8), mat.agedBronze);
        stand.position.set(cx, 1.60, -0.02); shrineGrp.add(stand);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mat.lanternGlow);
        flame.scale.set(0.8, 1.5, 0.8); flame.position.set(cx, 1.82, -0.02); shrineGrp.add(flame);
      });

      const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.75, 0.14), mat.woodColumn);
      screenFrame.position.set(0, 1.83, -0.78); screenFrame.castShadow = true; shrineGrp.add(screenFrame);
      const screenPanel = new THREE.Mesh(new THREE.BoxGeometry(2.72, 2.38, 0.16), mat.agedBronze);
      screenPanel.position.set(0, 1.83, -0.78); shrineGrp.add(screenPanel);
      g.add(shrineGrp);

      [-1.55, 1.55].forEach((lx) => {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.25, 6), mat.agedBronze);
        rod.position.set(lx, bodyH - 0.78, 0.65); g.add(rod);
        const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.18, 0.44, 6), mat.lanternGlow);
        lan.position.set(lx, bodyH - 1.58, 0.65); g.add(lan);
        const halo = new THREE.Mesh(mat.lanternHaloGeo, mat.lanternHalo);
        halo.position.set(lx, bodyH - 1.58, 0.65);
        halo.userData.isGlowEffect = true;
        g.add(halo);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.16, 6), mat.woodBeam);
        cap.position.set(lx, bodyH - 1.30, 0.65); g.add(cap);
      });

      [-3.72, -1.86, 1.86, 3.72].forEach((px) => {
        [-1, 1].forEach((sz) => {
          const p = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(0.36, bodyH - 0.36, 0.28)), mat.stoneTrim);
          p.position.set(px, (bodyH - 0.36) * 0.5, sz * (bodyD * 0.5 + 0.04)); p.castShadow = true; g.add(p);
        });
      });
      [-3.52, -1.72, 1.72, 3.52].forEach((pz) => {
        [-1, 1].forEach((sx) => {
          const p = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(0.28, bodyH - 0.36, 0.36)), mat.stoneTrim);
          p.position.set(sx * (bodyW * 0.5 + 0.04), (bodyH - 0.36) * 0.5, pz); p.castShadow = true; g.add(p);
        });
      });

      [-1, 1].forEach((sx) => {
        const rotY = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
        const sideWin = createLatticeWindow(1.85, 1.38, 4, 3, mat);
        sideWin.position.set(sx * (bodyW * 0.5 + 0.015), 3.1, 0); sideWin.rotation.y = rotY; g.add(sideWin);
        const sideCanopy = createSmoothCurvedRoof(2.5, 1.15, 1.5, 0.22, 0.52, 0.16, mat);
        sideCanopy.position.set(sx * (bodyW * 0.5 + 0.52), 3.92, 0); sideCanopy.rotation.y = rotY; g.add(sideCanopy);

        const lowWin = createLatticeWindow(1.55, 1.30, 3, 3, mat);
        lowWin.position.set(sx * (bodyW * 0.5 + 0.015), 0.72, 0); lowWin.rotation.y = rotY; g.add(lowWin);
        const lowCanopy = createSmoothCurvedRoof(2.3, 1.05, 1.4, 0.2, 0.46, 0.14, mat);
        lowCanopy.position.set(sx * (bodyW * 0.5 + 0.48), 1.48, 0); lowCanopy.rotation.y = rotY; g.add(lowCanopy);
      });

      const frieze1 = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.44, 0.34, bodyD + 0.44), mat.woodBeam);
      frieze1.position.y = bodyH - 0.17; frieze1.castShadow = true; g.add(frieze1);

      const roof1 = createSmoothCurvedRoof(10.6, 10.2, 6.2, 5.8, 1.55, 0.48, mat);
      roof1.position.y = bodyH + 0.08; g.add(roof1);

      const tier2H = 2.05;
      const tier2 = createTimberRoomBlock(5.4, tier2H, 5.1, mat, { baysX: 3, baysZ: 3, colSize: 0.20, winCols: 3, winRows: 3 });
      tier2.position.y = 7.18; g.add(tier2);
      const roof2 = createSmoothCurvedRoof(7.6, 7.2, 4.1, 3.8, 1.38, 0.42, mat);
      roof2.position.y = 7.18 + tier2H + 0.05; g.add(roof2);

      const tier3H = 1.38;
      const tier3 = createTimberRoomBlock(3.55, tier3H, 3.35, mat, { baysX: 3, baysZ: 3, colSize: 0.15, winCols: 2, winRows: 2, centerOnly: true });
      tier3.position.y = 10.58; g.add(tier3);
      const roof3 = createSmoothCurvedRoof(5.3, 5.0, 2.35, 2.2, 1.05, 0.34, mat);
      roof3.position.y = 10.58 + tier3H + 0.04; g.add(roof3);

      const tier4H = 0.94;
      const tier4 = createTimberRoomBlock(2.0, tier4H, 1.9, mat, { baysX: 2, baysZ: 2, colSize: 0.12, winCols: 2, winRows: 2 });
      tier4.position.y = 12.96; g.add(tier4);
      const roof4 = createSmoothCurvedRoof(3.55, 3.4, 0.16, 0.16, 1.25, 0.30, mat);
      roof4.position.y = 12.96 + tier4H + 0.03; g.add(roof4);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.92, 8), mat.agedBronze);
      spire.position.y = 15.65; spire.castShadow = true; g.add(spire);
      const spireOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), mat.agedBronze);
      spireOrb.position.y = 15.32; g.add(spireOrb);

      const porchZFront = bodyD * 0.5 + 1.82;
      const porchZBack = bodyD * 0.5 + 0.14;
      const porchOpenH = 2.04;
      [[-1.30, porchZFront], [1.30, porchZFront], [-1.30, porchZBack], [1.30, porchZBack]].forEach(([px, pz]) => {
        const pCol = new THREE.Mesh(new THREE.BoxGeometry(0.20, porchOpenH, 0.20), mat.woodColumn);
        pCol.position.set(px, porchOpenH * 0.5, pz); pCol.castShadow = true; pCol.receiveShadow = true; g.add(pCol);
      });

      const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.20, 0.22), mat.woodBeam);
      frontBeam.position.set(0, porchOpenH - 0.10, porchZFront); frontBeam.castShadow = true; g.add(frontBeam);
      [-1.30, 1.30].forEach((px) => {
        const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, 1.72), mat.woodBeam);
        sideBeam.position.set(px, porchOpenH - 0.10, (porchZFront + porchZBack) * 0.5); g.add(sideBeam);
      });
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.34, 0.08), mat.agedBronze);
      plaque.position.set(0, porchOpenH - 0.16, porchZFront + 0.14); g.add(plaque);

      const porchLevel2 = createTimberRoomBlock(2.8, 1.81, 1.85, mat, {
        baysX: 1, baysZ: 1, colSize: 0.18, wallMat: mat.palaceWall, winFaces: [false, false, true, true], winCols: 2, winRows: 2
      });
      porchLevel2.position.set(0, porchOpenH, bodyD * 0.5 + 0.945); g.add(porchLevel2);

      const porchWin2 = createLatticeWindow(1.45, 1.05, 3, 2, mat);
      porchWin2.position.set(0, 3.05, bodyD * 0.5 + 1.84); g.add(porchWin2);

      const porchRoof1 = createSmoothCurvedRoof(3.85, 2.55, 2.2, 1.1, 0.78, 0.22, mat);
      porchRoof1.position.set(0, 1.98, bodyD * 0.5 + 1.15); g.add(porchRoof1);
      const porchRoof2 = createSmoothCurvedRoof(3.7, 2.35, 2.0, 0.9, 0.82, 0.24, mat);
      porchRoof2.position.set(0, 3.92, bodyD * 0.5 + 0.92); g.add(porchRoof2);

      const porchUpper = createTimberRoomBlock(2.3, 1.25, 1.45, mat, { baysX: 2, baysZ: 1, colSize: 0.13, winCols: 2, winRows: 2 });
      porchUpper.position.set(0, 4.68, bodyD * 0.5 + 0.74); g.add(porchUpper);
      const porchRoof3 = createSmoothCurvedRoof(3.3, 2.1, 1.6, 0.7, 0.75, 0.22, mat);
      porchRoof3.position.set(0, 5.96, bodyD * 0.5 + 0.74); g.add(porchRoof3);

      [-2.95, 2.95].forEach((px) => {
        const wing = createTimberRoomBlock(2.15, 1.65, 1.75, mat, {
          baysX: 1, baysZ: 1, colSize: 0.14, winCols: 3, winRows: 3, winFaces: [true, false, px > 0, px < 0]
        });
        wing.position.set(px, 0, bodyD * 0.5 + 0.895); g.add(wing);
        const wingRoof = createSmoothCurvedRoof(2.95, 2.45, 1.45, 0.8, 0.72, 0.20, mat);
        wingRoof.position.set(px, 1.70, bodyD * 0.5 + 0.895); g.add(wingRoof);
      });

      complexRoot.add(g);
    }

    // 5. Bốn Tháp Lầu Canh 3 tầng mái ở 4 góc tầng 2
    [[-8.7, 7.6], [8.7, 7.6], [-8.7, -7.8], [8.7, -7.8]].forEach(([tx, tz]) => {
      const tower = new THREE.Group();
      const base = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(3.2, 0.36, 3.2)), mat.stoneTrim);
      base.position.y = 0.18; base.castShadow = true; base.receiveShadow = true;
      tower.add(base);

      const tiers = [
        { y: 0.365, bodyW: 2.55, bodyH: 1.65, roofW: 4.35, topW: 2.15, roofH: 0.86, flare: 0.28, bays: 2, col: 0.15 },
        { y: 2.88,  bodyW: 2.08, bodyH: 1.42, roofW: 3.72, topW: 1.65, roofH: 0.80, flare: 0.26, bays: 2, col: 0.13 },
        { y: 5.10,  bodyW: 1.56, bodyH: 1.15, roofW: 3.15, topW: 0.12, roofH: 1.05, flare: 0.28, bays: 1, col: 0.11 }
      ];
      tiers.forEach((t, idx) => {
        const room = createTimberRoomBlock(t.bodyW, t.bodyH, t.bodyW, mat, { baysX: t.bays, baysZ: t.bays, colSize: t.col, winCols: 2, winRows: 2 });
        room.position.y = t.y; tower.add(room);
        if (idx > 0) {
          const rw = t.bodyW + 0.34, railH = 0.24, railT = 0.06;
          [-1, 1].forEach((s) => {
            const r1 = new THREE.Mesh(new THREE.BoxGeometry(rw, railH, railT), mat.agedBronze);
            r1.position.set(0, t.y + railH * 0.5 + 0.02, s * (rw * 0.5 - railT * 0.5)); tower.add(r1);
            const r2 = new THREE.Mesh(new THREE.BoxGeometry(railT, railH, rw - railT * 2), mat.agedBronze);
            r2.position.set(s * (rw * 0.5 - railT * 0.5), t.y + railH * 0.5 + 0.02, 0); tower.add(r2);
          });
        }
        const roof = createSmoothCurvedRoof(t.roofW, t.roofW, t.topW, t.topW, t.roofH, t.flare, mat);
        roof.position.y = t.y + t.bodyH + 0.04; tower.add(roof);
      });

      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.62, 6), mat.agedBronze);
      finial.position.y = 7.62; tower.add(finial);
      tower.position.set(tx, Y2 + EPS, tz);
      complexRoot.add(tower);
    });

    // 6. Hai cổng gác bên & nhà hành lang hai sườn
    const H12 = Y2 - Y1;
    [-1, 1].forEach((side) => {
      const gate = new THREE.Group();
      gate.position.set(side * 17.6, Y1 + EPS, 0.8);
      const pier = new THREE.Mesh(applyBoxWorldUV(new THREE.BoxGeometry(2.4, Y1 - 0.16, 3.2)), mat.stoneWall);
      pier.position.set(side * 0.65, -(Y1 + 0.16) * 0.5, 0);
      pier.castShadow = true; pier.receiveShadow = true; gate.add(pier);

      const body = createTimberRoomBlock(2.3, 1.65, 2.7, mat, { baysX: 1, baysZ: 2, colSize: 0.14, winCols: 2, winRows: 3 });
      gate.add(body);
      const roof1 = createSmoothCurvedRoof(3.55, 3.95, 1.85, 2.15, 0.72, 0.22, mat);
      roof1.position.y = 1.68; gate.add(roof1);
      const topRoom = createTimberRoomBlock(1.55, 0.84, 1.85, mat, { baysX: 1, baysZ: 1, colSize: 0.11, winCols: 2, winRows: 2 });
      topRoom.position.y = 2.40; gate.add(topRoom);
      const roof2 = createSmoothCurvedRoof(2.85, 3.15, 0.14, 0.65, 0.78, 0.22, mat);
      roof2.position.y = 3.26; gate.add(roof2);
      complexRoot.add(gate);

      const sideStair = createStoneStaircase(2.3, H12, 4.0, 9, mat, 0.55);
      sideStair.position.set(side * 11.20, Y1, 0.6);
      sideStair.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      complexRoot.add(sideStair);

      const hall = new THREE.Group();
      hall.position.set(side * 8.6, Y2 + EPS, -0.35);
      const hallBody = createTimberRoomBlock(2.15, 1.52, 5.2, mat, { baysX: 1, baysZ: 4, colSize: 0.13, winCols: 2, winRows: 2 });
      hall.add(hallBody);
      const hallRoof = createSmoothCurvedRoof(3.35, 6.25, 0.28, 3.8, 0.92, 0.22, mat);
      hallRoof.position.y = 1.55; hall.add(hallRoof);
      complexRoot.add(hall);
    });

    // 7. 6 Cột Đèn Đá Cổ
    const palaceGroundGlowGeo = createLanternGroundGlowGeometry(11.0);
    [
      { x: -16.2, y: Y1, z:  16.2 },
      { x:  16.2, y: Y1, z:  16.2 },
      { x: -16.2, y: Y1, z: -16.2 },
      { x:  16.2, y: Y1, z: -16.2 },
      { x: -3.0,  y: Y1 + 0.08, z: 18.9 },
      { x:  3.0,  y: Y1 + 0.08, z: 18.9 }
    ].forEach((p) => {
      const lantern = buildMiniStoneLantern(mat);
      lantern.position.set(p.x, p.y, p.z);
      complexRoot.add(lantern);

      const gGlow = new THREE.Mesh(palaceGroundGlowGeo, mat.lanternGroundGlow);
      gGlow.position.set(p.x, p.y + 0.04, p.z);
      gGlow.userData.isGlowEffect = true;
      complexRoot.add(gGlow);
    });

    // 8. Kết xuất lan can đá InstancedMesh
    const dummy = new THREE.Object3D();
    const postGeo = applyBoxWorldUV(new THREE.BoxGeometry(0.16, 0.68, 0.16), WALL_TILE_W, WALL_TILE_H);
    postGeo.translate(0, 0.34, 0);
    const postInst = new THREE.InstancedMesh(postGeo, mat.stoneTrim, balustradePosts.length);
    postInst.receiveShadow = true;
    postInst.userData.noPlayerCollision = true;

    const capGeo = new THREE.SphereGeometry(0.095, 6, 5);
    const capInst = new THREE.InstancedMesh(capGeo, mat.stoneTrim, balustradePosts.length);
    capInst.userData.noPlayerCollision = true;

    balustradePosts.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, p.y + 0.72, p.z);
      dummy.updateMatrix();
      capInst.setMatrixAt(idx, dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    complexRoot.add(postInst, capInst);

    const railGeo = applyBoxWorldUV(new THREE.BoxGeometry(0.095, 0.10, 1.0), WALL_TILE_W, WALL_TILE_H);
    const railInst = new THREE.InstancedMesh(railGeo, mat.stoneTrim, balustradeRails.length * 2);
    railInst.receiveShadow = true;
    railInst.userData.noPlayerCollision = true;
    let rIdx = 0;
    balustradeRails.forEach((r) => {
      dummy.position.set(r.x, r.y + 0.54, r.z);
      dummy.rotation.set(0, r.rotY, 0);
      dummy.scale.set(1, 1, r.len);
      dummy.updateMatrix();
      railInst.setMatrixAt(rIdx++, dummy.matrix);

      dummy.position.set(r.x, r.y + 0.18, r.z);
      dummy.scale.set(1.15, 1.30, r.len);
      dummy.updateMatrix();
      railInst.setMatrixAt(rIdx++, dummy.matrix);
    });
    railInst.instanceMatrix.needsUpdate = true;
    complexRoot.add(railInst);

    // Đánh dấu va chạm thông minh: bỏ qua bậc thang visual, dùng dốc tàng hình để đi mượt
    complexRoot.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;

      if (obj.userData.isGlowEffect) {
        obj.userData.isPlayerObstacle = false;
        obj.userData.isCameraCollider = false;
        return;
      }

      if (obj.userData.noPlayerCollision) {
        obj.userData.isPlayerObstacle = false;
        obj.userData.isCameraCollider = true;
        return;
      }

      if (obj.userData.isStairRamp) {
        obj.userData.isPlayerObstacle = true;
        obj.userData.isWalkable = true;
        obj.userData.isCameraCollider = false;
        return;
      }

      obj.userData.isCameraCollider = true;
      obj.userData.isPlayerObstacle = true;
    });

    // Đèn ấm chiếu sáng sân thành & chính điện khi trời tối (nhìn xa vẫn thấy thành rực sáng)
    const palaceLightCoords: [number, number, number, number][] = [
      [0, Y1 + 3.2, 8.5, 28],
      [0, Y2 + 3.0, 2.5, 26],
      [0, Y3 + 3.5, -1.5, 26],
    ];
    palaceLightCoords.forEach(([lx, ly, lz, dist]) => {
      const pl = new THREE.PointLight(0xffaa52, 0, dist, 1.35);
      pl.position.set(lx, ly, lz);
      pl.castShadow = false;
      pl.visible = false;
      complexRoot.add(pl);
      this.palaceNightLights.push(pl);
    });

    mergeStaticMeshesByMaterial(complexRoot);
    scene.add(complexRoot);
    return complexRoot;
  }
}