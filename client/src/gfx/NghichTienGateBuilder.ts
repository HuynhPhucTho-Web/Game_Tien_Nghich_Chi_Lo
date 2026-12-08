import * as THREE from 'three';
import { IslandDef } from '../data/archipelagoData.js';
import { AssetManager } from '../resources/AssetManager.js';
import { AssetTextureLibrary } from './AssetTextureLibrary.js';
import {
  createLanternGlowMaterials,
  createLanternGroundGlowGeometry,
  createLanternHaloGeometry,
  updateLanternGlowMaterials,
} from '../world/buildings/StoneLanternBuilder.js';

const ISLAND_RADIUS = 10.6;
const OCT_ROT = Math.PI / 8;
const APOTHEM = ISLAND_RADIUS * Math.cos(Math.PI / 8); // ~9.793

function hash3(x: number, y: number, z: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;

  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return (nxy0 + (nxy1 - nxy0) * uz) * 2.0 - 1.0;
}

function fbm3D(x: number, y: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.55;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise3D(x * freq, y * freq, z * freq);
    freq *= 2.05;
    amp *= 0.48;
  }
  return val;
}

function createRockMaps(): { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 5) {
    const shade = 105 + Math.sin(y * 0.09) * 32 + (Math.random() - 0.5) * 20;
    bCtx.fillStyle = `rgba(${shade},${shade},${shade},0.36)`;
    bCtx.fillRect(0, y, size, 5 + Math.random() * 8);
  }

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 14;
    const v = Math.random() > 0.5 ? 195 : 55;
    bCtx.fillStyle = `rgba(${v},${v},${v},0.13)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();

    const rv = Math.random() > 0.5 ? 238 : 168;
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.15)`;
    rCtx.beginPath();
    rCtx.arc(x, y, r * 1.2, 0, Math.PI * 2);
    rCtx.fill();
  }

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 3);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 3);

  return { bumpMap, roughnessMap };
}

function createCourtyardMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 2048;
  const cx = size / 2;
  const cy = size / 2;

  const dCanvas = document.createElement('canvas');
  dCanvas.width = size;
  dCanvas.height = size;
  const ctx = dCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#c8beaa';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#929292';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  const tile = 64;
  for (let gx = 0; gx < size; gx += tile) {
    for (let gy = 0; gy < size; gy += tile) {
      const delta = (Math.random() - 0.5) * 14;
      const r = 198 + delta;
      const g = 188 + delta;
      const b = 166 + delta;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(gx + 1, gy + 1, tile - 2, tile - 2);
    }
  }

  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = 4 + Math.random() * 28;
    const roll = Math.random();
    if (roll < 0.45) {
      ctx.fillStyle = 'rgba(242, 234, 216, 0.05)';
    } else if (roll < 0.86) {
      ctx.fillStyle = 'rgba(90, 82, 68, 0.055)';
    } else {
      const dist = Math.hypot(x - cx, y - cy);
      ctx.fillStyle = dist > 580 ? 'rgba(84, 102, 68, 0.07)' : 'rgba(94, 86, 72, 0.04)';
    }
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSeam(fn: (c: CanvasRenderingContext2D) => void, width = 3.5) {
    ctx.save();
    ctx.strokeStyle = 'rgba(78, 70, 58, 0.55)';
    ctx.lineWidth = width;
    fn(ctx);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(82, 98, 66, 0.22)';
    ctx.lineWidth = width + 3;
    fn(ctx);
    ctx.stroke();
    ctx.restore();

    bCtx.save();
    bCtx.strokeStyle = '#282828';
    bCtx.lineWidth = width + 2;
    fn(bCtx);
    bCtx.stroke();
    bCtx.restore();

    rCtx.save();
    rCtx.strokeStyle = '#f0f0f0';
    rCtx.lineWidth = width + 3;
    fn(rCtx);
    rCtx.stroke();
    rCtx.restore();
  }

  for (let g = 0; g <= size; g += tile) {
    drawSeam((c) => { c.beginPath(); c.moveTo(g, 0); c.lineTo(g, size); }, 2.5);
    drawSeam((c) => { c.beginPath(); c.moveTo(0, g); c.lineTo(size, g); }, 2.5);
  }

  const walkwayW = 240;
  const drawWalkwayBorder = (x1: number, y1: number, x2: number, y2: number) => {
    drawSeam((c) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); }, 6);
  };
  drawWalkwayBorder(cx - walkwayW / 2, 40, cx - walkwayW / 2, size - 40);
  drawWalkwayBorder(cx + walkwayW / 2, 40, cx + walkwayW / 2, size - 40);
  drawWalkwayBorder(40, cy - walkwayW / 2, size - 40, cy - walkwayW / 2);
  drawWalkwayBorder(40, cy + walkwayW / 2, size - 40, cy + walkwayW / 2);

  ctx.beginPath();
  ctx.arc(cx, cy, 632, 0, Math.PI * 2);
  ctx.fillStyle = '#bfb39b';
  ctx.fill();
  drawSeam((c) => { c.beginPath(); c.arc(cx, cy, 632, 0, Math.PI * 2); }, 6);
  drawSeam((c) => { c.beginPath(); c.arc(cx, cy, 560, 0, Math.PI * 2); }, 6);

  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2;
    [ctx, bCtx].forEach((tc, idx) => {
      tc.save();
      tc.translate(cx, cy);
      tc.rotate(ang);
      tc.strokeStyle = idx === 0 ? 'rgba(92, 82, 66, 0.58)' : '#c8c8c8';
      tc.lineWidth = 4;
      tc.beginPath();
      tc.arc(0, -596, 20, 0.2, Math.PI * 1.45);
      tc.stroke();
      tc.beginPath();
      tc.arc(16, -596, 12, Math.PI, Math.PI * 2.2);
      tc.stroke();
      tc.restore();
    });
  }

  const baguaGrad = ctx.createRadialGradient(cx, cy, 352, cx, cy, 556);
  baguaGrad.addColorStop(0, '#c2b499');
  baguaGrad.addColorStop(0.5, '#d0c4aa');
  baguaGrad.addColorStop(1, '#b6a88d');
  ctx.beginPath();
  ctx.arc(cx, cy, 556, 0, Math.PI * 2);
  ctx.fillStyle = baguaGrad;
  ctx.fill();

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    drawSeam((c) => {
      c.beginPath();
      c.moveTo(cx + Math.cos(ang) * 356, cy + Math.sin(ang) * 356);
      c.lineTo(cx + Math.cos(ang) * 554, cy + Math.sin(ang) * 554);
    }, 5);
  }

  [346, 552].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#b99346';
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#dfbe72';
    ctx.lineWidth = 5;
    ctx.stroke();

    bCtx.beginPath();
    bCtx.arc(cx, cy, r, 0, Math.PI * 2);
    bCtx.strokeStyle = '#eaeaea';
    bCtx.lineWidth = 14;
    bCtx.stroke();

    rCtx.beginPath();
    rCtx.arc(cx, cy, r, 0, Math.PI * 2);
    rCtx.strokeStyle = '#686868';
    rCtx.lineWidth = 14;
    rCtx.stroke();
  });

  const trigrams = [
    [1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1],
    [1, 1, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0],
  ];
  trigrams.forEach((bars, i) => {
    const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
    [ctx, bCtx, rCtx].forEach((tc, cIdx) => {
      tc.save();
      tc.translate(cx, cy);
      tc.rotate(angle);
      const baseR = 414, barW = 122, barH = 19, gap = 30, splitGap = 22;
      tc.fillStyle = cIdx === 0 ? '#be9747' : (cIdx === 1 ? '#ececec' : '#656565');
      bars.forEach((solid, bIdx) => {
        const y = -(baseR + bIdx * gap);
        if (solid) {
          tc.fillRect(-barW / 2, y, barW, barH);
        } else {
          const halfW = (barW - splitGap) / 2;
          tc.fillRect(-barW / 2, y, halfW, barH);
          tc.fillRect(splitGap / 2, y, halfW, barH);
        }
      });
      tc.restore();
    });
  });

  function drawTaiji(tx: number, ty: number, tr: number, isMain: boolean) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = isMain ? '#262523' : '#9d927e';
    ctx.fillRect(tx - tr, ty - tr, tr * 2, tr * 2);

    if (isMain) {
      ctx.strokeStyle = 'rgba(225, 218, 204, 0.16)';
      ctx.lineWidth = 4;
      for (let v = 0; v < 18; v++) {
        ctx.beginPath();
        ctx.moveTo(tx - tr + Math.random() * tr * 2, ty - tr + Math.random() * tr * 2);
        ctx.quadraticCurveTo(
          tx + (Math.random() - 0.5) * tr * 1.4,
          ty + (Math.random() - 0.5) * tr * 1.4,
          tx - tr + Math.random() * tr * 2,
          ty - tr + Math.random() * tr * 2
        );
        ctx.stroke();
      }
    }

    const creamGrad = ctx.createRadialGradient(tx + tr * 0.2, ty + tr * 0.2, tr * 0.08, tx, ty, tr);
    if (isMain) {
      creamGrad.addColorStop(0, '#f3ecdd');
      creamGrad.addColorStop(0.68, '#e3d9c3');
      creamGrad.addColorStop(1, '#cfc2a6');
    } else {
      creamGrad.addColorStop(0, '#d0c6b2');
      creamGrad.addColorStop(1, '#bfb49d');
    }
    ctx.fillStyle = creamGrad;
    ctx.beginPath();
    ctx.arc(tx, ty, tr, -Math.PI / 2, Math.PI / 2, false);
    ctx.arc(tx, ty + tr / 2, tr / 2, Math.PI / 2, -Math.PI / 2, false);
    ctx.arc(tx, ty - tr / 2, tr / 2, Math.PI / 2, -Math.PI / 2, true);
    ctx.closePath();
    ctx.fill();

    if (isMain) {
      ctx.strokeStyle = 'rgba(186, 152, 86, 0.16)';
      ctx.lineWidth = 3.5;
      for (let v = 0; v < 12; v++) {
        ctx.beginPath();
        ctx.moveTo(tx + Math.random() * tr, ty - tr + Math.random() * tr * 2);
        ctx.quadraticCurveTo(tx + tr * 0.3, ty + (Math.random() - 0.5) * tr, tx + Math.random() * tr, ty - tr + Math.random() * tr * 2);
        ctx.stroke();
      }
    }

    ctx.beginPath();
    ctx.arc(tx, ty + tr / 2, tr * 0.155, 0, Math.PI * 2);
    ctx.fillStyle = isMain ? '#262523' : '#9d927e';
    ctx.fill();
    if (isMain) {
      ctx.strokeStyle = '#b99346';
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(tx, ty - tr / 2, tr * 0.155, 0, Math.PI * 2);
    ctx.fillStyle = isMain ? '#efe7d6' : '#cfc5b0';
    ctx.fill();
    if (isMain) {
      ctx.strokeStyle = '#b99346';
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.strokeStyle = isMain ? '#b99346' : 'rgba(86, 78, 64, 0.62)';
    ctx.lineWidth = isMain ? 10 : 5;
    ctx.stroke();
  }

  drawTaiji(cx, cy, 338, true);
  drawTaiji(cx, cy + 770, 82, false);
  drawSeam((c) => { c.beginPath(); c.arc(cx, cy + 770, 96, 0, Math.PI * 2); }, 4);

  [-760, 760].forEach((dx) => {
    const mx = cx + dx, my = cy + 60;
    drawSeam((c) => { c.beginPath(); c.arc(mx, my, 92, 0, Math.PI * 2); }, 4);
    drawSeam((c) => { c.beginPath(); c.arc(mx, my, 68, 0, Math.PI * 2); }, 3);
    drawSeam((c) => { c.beginPath(); c.arc(mx, my, 36, 0, Math.PI * 2); }, 3);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      drawSeam((c) => {
        c.beginPath();
        c.moveTo(mx + Math.cos(a) * 36, my + Math.sin(a) * 36);
        c.lineTo(mx + Math.cos(a) * 68, my + Math.sin(a) * 68);
      }, 2.5);
    }
  });

  const map = new THREE.CanvasTexture(dCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  const roughnessMap = new THREE.CanvasTexture(rCanvas);

  return { map, bumpMap, roughnessMap };
}

function createMeanderMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512, h = 128;
  const dCanvas = document.createElement('canvas');
  dCanvas.width = w;
  dCanvas.height = h;
  const ctx = dCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#7e827f';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#b0b0b0';
  bCtx.fillRect(0, 0, w, h);

  [ctx, bCtx].forEach((tc, idx) => {
    tc.strokeStyle = idx === 0 ? '#454846' : '#222222';
    tc.lineWidth = 8;
    tc.beginPath();
    tc.moveTo(0, 14); tc.lineTo(w, 14);
    tc.moveTo(0, h - 14); tc.lineTo(w, h - 14);
    tc.stroke();

    const unit = 64;
    tc.lineWidth = 7;
    for (let x = 0; x < w; x += unit) {
      tc.beginPath();
      tc.moveTo(x + 8, h - 28);
      tc.lineTo(x + 8, 28);
      tc.lineTo(x + unit - 8, 28);
      tc.lineTo(x + unit - 8, h - 38);
      tc.lineTo(x + 22, h - 38);
      tc.lineTo(x + 22, 44);
      tc.lineTo(x + unit - 22, 44);
      tc.lineTo(x + unit - 22, h - 52);
      tc.lineTo(x + 34, h - 52);
      tc.stroke();
    }
  });

  const map = new THREE.CanvasTexture(dCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 1);

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 1);

  return { map, bumpMap };
}

function createAgedWoodTexture(): THREE.CanvasTexture {
  const w = 256, h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c1f19';
  ctx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 2) {
    const shade = (Math.random() - 0.5) * 20;
    ctx.fillStyle = shade > 0 ? 'rgba(112, 42, 34, 0.24)' : 'rgba(38, 12, 9, 0.28)';
    ctx.fillRect(x, 0, 2 + Math.random() * 2, h);
  }
  const wear = ctx.createLinearGradient(0, h * 0.74, 0, h);
  wear.addColorStop(0, 'rgba(60, 48, 38, 0)');
  wear.addColorStop(1, 'rgba(60, 48, 38, 0.32)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, h * 0.74, w, h * 0.26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoofTileMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const dCanvas = document.createElement('canvas');
  dCanvas.width = size;
  dCanvas.height = size;
  const ctx = dCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const cols = 18;
  const colW = size / cols;

  for (let c = 0; c < cols; c++) {
    const x = c * colW;
    const grad = ctx.createLinearGradient(x, 0, x + colW, 0);
    grad.addColorStop(0.0, '#1f2e2e');
    grad.addColorStop(0.28, '#2d4545');
    grad.addColorStop(0.50, '#3e5a57');
    grad.addColorStop(0.75, '#294040');
    grad.addColorStop(1.0, '#1c2a28');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, colW + 1, size);

    const bGrad = bCtx.createLinearGradient(x, 0, x + colW, 0);
    bGrad.addColorStop(0.0, '#181818');
    bGrad.addColorStop(0.5, '#f5f5f5');
    bGrad.addColorStop(1.0, '#181818');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, colW + 1, size);
  }

  const rows = 10;
  const rowH = size / rows;
  ctx.strokeStyle = 'rgba(8, 28, 24, 0.55)';
  ctx.lineWidth = 4;
  for (let r = 0; r < rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rowH);
    ctx.lineTo(size, r * rowH);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(dCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.8, 1.2);

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.8, 1.2);

  return { map, bumpMap };
}

function createPlaqueTexture(): THREE.CanvasTexture {
  const w = 256, h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1d1c19');
  grad.addColorStop(0.5, '#2a2621');
  grad.addColorStop(1, '#161513');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#c49d4f';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  ctx.fillStyle = '#ebd07e';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;
  ctx.font = 'bold 106px "Noto Serif SC", "Songti SC", "SimSun", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ['仙', '境', '門'].forEach((ch, idx) => {
    ctx.fillText(ch, w / 2, 122 + idx * 134);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeamTexture(): THREE.CanvasTexture {
  const w = 512, h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#243c3b';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#5a1e18';
  ctx.fillRect(0, 0, w, 16);
  ctx.fillRect(0, h - 16, w, 16);

  ctx.strokeStyle = '#9e8042';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 18, w - 12, h - 36);

  ctx.lineWidth = 4;
  for (let x = 32; x < w - 32; x += 64) {
    ctx.beginPath();
    ctx.arc(x + 20, h / 2, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 20, h / 2, 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoundedOctagonShape(radius: number, cornerRadius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + OCT_ROT;
    pts.push(new THREE.Vector2(Math.sin(ang) * radius, Math.cos(ang) * radius));
  }
  for (let i = 0; i < 8; i++) {
    const prev = pts[(i + 7) % 8];
    const curr = pts[i];
    const next = pts[(i + 1) % 8];
    const d1 = new THREE.Vector2().subVectors(prev, curr).normalize();
    const d2 = new THREE.Vector2().subVectors(next, curr).normalize();
    const pStart = curr.clone().addScaledVector(d1, cornerRadius);
    const pEnd = curr.clone().addScaledVector(d2, cornerRadius);
    if (i === 0) shape.moveTo(pStart.x, pStart.y);
    else shape.lineTo(pStart.x, pStart.y);
    shape.quadraticCurveTo(curr.x, curr.y, pEnd.x, pEnd.y);
  }
  shape.closePath();
  return shape;
}

function buildCurvedRoofSurface(width: number, depth: number, height: number): THREE.BufferGeometry {
  const segW = 28;
  const segD = 16;
  const geo = new THREE.BufferGeometry();
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segD; iz++) {
    const vz = iz / segD;
    const distFromRidge = Math.abs(vz - 0.5) * 2;
    const z = (vz - 0.5) * depth;

    for (let ix = 0; ix <= segW; ix++) {
      const vx = ix / segW;
      const distFromCenter = Math.abs(vx - 0.5) * 2;
      const x = (vx - 0.5) * width;

      let y = height * Math.pow(1 - distFromRidge, 1.52);
      y += Math.pow(distFromCenter, 2.4) * Math.pow(distFromRidge, 1.35) * 0.52;

      verts.push(x, y, z);
      uvs.push(vx, vz);
    }
  }

  for (let iz = 0; iz < segD; iz++) {
    for (let ix = 0; ix < segW; ix++) {
      const a = iz * (segW + 1) + ix;
      const b = a + 1;
      const c = a + (segW + 1);
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class NghichTienGateBuilder {
  private static lanternGlowMatRef: THREE.MeshStandardMaterial | null = null;
  private static lanternHaloMatRef: THREE.MeshBasicMaterial | null = null;
  private static lanternGroundMatRef: THREE.MeshBasicMaterial | null = null;
  private static lanternLights: THREE.PointLight[] = [];

  public static buildNghichTienIsland(islandGroup: THREE.Group, isl: IslandDef): void {
    // Align courtyard top (y = 0.45 local) with isl.y + 0.28 (-3.22 world) to match bridge b5 seamlessly
    islandGroup.position.set(isl.x, isl.y - 0.17, isl.z);

    this.lanternGlowMatRef = null;
    this.lanternHaloMatRef = null;
    this.lanternGroundMatRef = null;
    this.lanternLights = [];

    const rockMaps = createRockMaps();
    const courtMaps = createCourtyardMaps();
    const meanderMaps = createMeanderMaps();
    const roofMaps = createRoofTileMaps();
    const agedWoodTex = createAgedWoodTexture();
    const plaqueTex = createPlaqueTexture();
    const beamTex = createBeamTexture();

    const seawornTex = AssetManager.loadTexture('/textures/stone/seaworn_stone_tiles_diff_1k.jpg', {
      colorSpace: THREE.SRGBColorSpace,
      persistent: true,
    });
    seawornTex.wrapS = seawornTex.wrapT = THREE.RepeatWrapping;

    const matStoneLight = new THREE.MeshStandardMaterial({
      color: '#a39d92',
      bumpMap: rockMaps.bumpMap,
      bumpScale: 0.035,
      roughness: 0.84,
      metalness: 0.04,
    });

    const matStoneTrim = new THREE.MeshStandardMaterial({
      color: '#767b79',
      bumpMap: rockMaps.bumpMap,
      bumpScale: 0.045,
      roughness: 0.90,
      metalness: 0.06,
    });

    const matMeander = new THREE.MeshStandardMaterial({
      map: meanderMaps.map,
      bumpMap: meanderMaps.bumpMap,
      bumpScale: 0.08,
      roughness: 0.88,
      metalness: 0.06,
    });

    const matCourtyard = new THREE.MeshStandardMaterial({
      color: '#b0b5b3',
      map: seawornTex,
      bumpMap: rockMaps.bumpMap,
      bumpScale: 0.035,
      roughness: 0.88,
      metalness: 0.08,
    });

    const matTaijiMedallion = new THREE.MeshStandardMaterial({
      color: '#9ea3a0',
      map: courtMaps.map,
      bumpMap: courtMaps.bumpMap,
      bumpScale: 0.05,
      roughnessMap: courtMaps.roughnessMap,
      roughness: 0.88,
      metalness: 0.10,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const matRedWood = new THREE.MeshStandardMaterial({
      map: agedWoodTex,
      roughness: 0.62,
      metalness: 0.06,
    });

    const matJadeRoof = new THREE.MeshStandardMaterial({
      map: roofMaps.map,
      bumpMap: roofMaps.bumpMap,
      bumpScale: 0.065,
      roughness: 0.78,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    const matGoldBronze = new THREE.MeshStandardMaterial({
      color: '#9b7d42',
      roughness: 0.48,
      metalness: 0.62,
    });

    const matBeam = new THREE.MeshStandardMaterial({
      map: beamTex,
      roughness: 0.52,
      metalness: 0.2,
    });

    const matPlaque = new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.4,
      metalness: 0.22,
    });

    const matLanternGlow = new THREE.MeshStandardMaterial({
      color: '#ffe8b0',
      emissive: new THREE.Color('#ffaa3b'),
      emissiveIntensity: 0,
      roughness: 0.25,
    });
    this.lanternGlowMatRef = matLanternGlow;

    const { haloMat: lanternHaloMat, groundMat: lanternGroundMat } = createLanternGlowMaterials();
    this.lanternHaloMatRef = lanternHaloMat;
    this.lanternGroundMatRef = lanternGroundMat;
    const lanternHaloGeo = createLanternHaloGeometry(1.4);
    const lanternGroundGeo = createLanternGroundGlowGeometry(11.0);

    // -------------------------------------------------------------------------
    // 1. NATURAL WEATHERED MOUNTAIN BASE & LAYERED ROCK LEDGES
    // -------------------------------------------------------------------------
    const rockGeo = new THREE.SphereGeometry(1, 64, 44);
    const pos = rockGeo.attributes.position;
    const colors: number[] = [];

    const cMoss = new THREE.Color('#4f5e40');
    const cSandStone = new THREE.Color('#8e806a');
    const cRockMid = new THREE.Color('#6f6456');
    const cRockDark = new THREE.Color('#3b3630');
    const tmpC = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const t = (vy + 1) * 0.5;

      let radiusProfile: number;
      if (t > 0.88) {
        const k = (t - 0.88) / 0.12;
        radiusProfile = ISLAND_RADIUS * 1.07 * Math.cos(k * Math.PI * 0.48);
      } else {
        const nt = t / 0.88;
        radiusProfile = ISLAND_RADIUS * 1.07 * Math.pow(nt, 0.74) * (0.86 + 0.14 * Math.sin(nt * Math.PI));
      }

      const y = -11.6 + Math.pow(t, 0.84) * 11.45;
      const tipOffset = Math.pow(1 - t, 1.85);
      const swayX = tipOffset * 0.95;
      const swayZ = tipOffset * -0.65;

      const horizLen = Math.hypot(vx, vz) || 1;
      const nx = vx / horizLen;
      const nz = vz / horizLen;

      const strata = Math.sin(y * 1.65 + fbm3D(nx * 1.6, y * 0.25, nz * 1.6, 3) * 2.0) * 0.42;
      const nBroad = fbm3D(nx * 2.0 + 3.1, y * 0.24, nz * 2.0 - 1.7, 4);
      const nDetail = fbm3D(nx * 4.6, y * 0.6, nz * 4.6, 3) * 0.34;

      const edgeDamp = Math.sin(t * Math.PI);
      const finalR = Math.max(0.08, radiusProfile + (nBroad * 1.6 + nDetail + strata) * (0.25 + 0.85 * edgeDamp));

      pos.setXYZ(i, nx * finalR + swayX, y + nBroad * 0.38 * edgeDamp, nz * finalR + swayZ);

      const mossMask = THREE.MathUtils.smoothstep(t, 0.74, 0.94) * (0.45 + 0.55 * nBroad);
      const ridgeMask = THREE.MathUtils.clamp(0.5 + (nBroad + strata) * 0.5, 0, 1);

      tmpC.copy(cRockDark).lerp(cRockMid, t * 0.55 + ridgeMask * 0.35);
      tmpC.lerp(cSandStone, ridgeMask * 0.52 * THREE.MathUtils.smoothstep(t, 0.35, 0.9));
      tmpC.lerp(cMoss, mossMask * 0.55);
      colors.push(tmpC.r, tmpC.g, tmpC.b);
    }

    rockGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    rockGeo.computeVertexNormals();

    const sharedRockMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: rockMaps.bumpMap,
      bumpScale: 0.14,
      roughnessMap: rockMaps.roughnessMap,
      roughness: 0.92,
      metalness: 0.03,
    });

    const mountainMesh = new THREE.Mesh(rockGeo, sharedRockMat);
    mountainMesh.castShadow = true;
    mountainMesh.receiveShadow = true;
    mountainMesh.userData.isCameraCollider = false;
    mountainMesh.userData.isPlayerObstacle = false;
    islandGroup.add(mountainMesh);

    const createRockLedge = (w: number, h: number, d: number, seed: number) => {
      const geo = new THREE.BoxGeometry(w, h, d, 10, 5, 10);
      const p = geo.attributes.position;
      const cols: number[] = [];
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const n = fbm3D(x * 0.55 + seed, y * 0.8, z * 0.55 - seed, 3);
        const topFlatten = y > h * 0.3 ? 0.18 : 1.0;
        x += n * 0.42 * (Math.abs(x) / (w * 0.5));
        z += n * 0.42 * (Math.abs(z) / (d * 0.5));
        y += n * 0.25 * topFlatten;
        p.setXYZ(i, x, y, z);

        const topMask = THREE.MathUtils.smoothstep(y, 0, h * 0.48);
        tmpC.copy(cRockMid).lerp(cSandStone, topMask * 0.72);
        if (topMask > 0.7 && n > 0.2) tmpC.lerp(cMoss, 0.35);
        cols.push(tmpC.r, tmpC.g, tmpC.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, sharedRockMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.isCameraCollider = false;
      mesh.userData.isPlayerObstacle = false;
      return mesh;
    };

    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * Math.PI * 2 + 0.1;
      const rad = ISLAND_RADIUS * (0.98 + (k % 3) * 0.035);
      const ledge = createRockLedge(3.6 + (k % 3) * 0.8, 1.45 + (k % 2) * 0.4, 2.8, k * 2.1);
      ledge.position.set(Math.cos(ang) * rad, -1.12 - (k % 2) * 0.24, Math.sin(ang) * rad);
      ledge.rotation.y = -ang + Math.PI / 2;
      islandGroup.add(ledge);
    }

    const frontTerrace = createRockLedge(6.6, 1.35, 3.8, 42.5);
    frontTerrace.position.set(0, -1.58, APOTHEM + 1.55);
    islandGroup.add(frontTerrace);

    // -------------------------------------------------------------------------
    // 2. OCTAGONAL PLATFORM WITH MEANDER FRIEZE & TAIJI COURTYARD
    // -------------------------------------------------------------------------
    const lowerShape = createRoundedOctagonShape(ISLAND_RADIUS * 1.03, 0.72);
    const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.16,
      bevelSegments: 4,
      curveSegments: 10,
    });
    lowerGeo.rotateX(Math.PI / 2);
    const lowerMesh = new THREE.Mesh(lowerGeo, matStoneTrim);
    lowerMesh.position.y = -0.24;
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    lowerMesh.userData.isWalkableGround = true;
    lowerMesh.userData.isPlayerObstacle = false;
    islandGroup.add(lowerMesh);

    const friezeGeo = new THREE.CylinderGeometry(ISLAND_RADIUS * 1.015, ISLAND_RADIUS * 1.022, 0.46, 8, 1, true);
    friezeGeo.rotateY(OCT_ROT);
    const friezeMesh = new THREE.Mesh(friezeGeo, matStoneTrim);
    friezeMesh.position.y = 0.04;
    friezeMesh.castShadow = true;
    friezeMesh.receiveShadow = true;
    friezeMesh.userData.isCameraCollider = false;
    friezeMesh.userData.isPlayerObstacle = false;
    islandGroup.add(friezeMesh);

    const upperShape = createRoundedOctagonShape(ISLAND_RADIUS * 0.995, 0.65);
    const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.12,
      bevelSegments: 4,
      curveSegments: 10,
    });
    upperGeo.rotateX(Math.PI / 2);
    const upperMesh = new THREE.Mesh(upperGeo, matStoneLight);
    upperMesh.position.y = 0.34;
    upperMesh.castShadow = true;
    upperMesh.receiveShadow = true;
    upperMesh.userData.isWalkableGround = true;
    upperMesh.userData.isPlayerObstacle = false;
    islandGroup.add(upperMesh);

    const courtShape = createRoundedOctagonShape(ISLAND_RADIUS * 0.98, 0.6);
    const courtGeo = new THREE.ShapeGeometry(courtShape, 10);
    courtGeo.rotateX(-Math.PI / 2);

    const cUv = courtGeo.attributes.uv;
    const cPos = courtGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      // Tile seaworn stone texture at ~4.5m per tile to match Chú Kiếm Phong
      cUv.setXY(i, cPos.getX(i) * 0.22, cPos.getZ(i) * 0.22);
    }

    const courtMesh = new THREE.Mesh(courtGeo, matCourtyard);
    courtMesh.position.y = 0.452;
    courtMesh.receiveShadow = true;
    courtMesh.userData.isWalkableGround = true;
    courtMesh.userData.isPlayerObstacle = false;
    islandGroup.add(courtMesh);

    // -------------------------------------------------------------------------
    // 3. CARVED STONE RAILINGS (Square Lotus-Bud Posts & Relief Panels)
    // -------------------------------------------------------------------------
    const r = ISLAND_RADIUS - 0.48;
    const verts: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + OCT_ROT;
      verts.push(new THREE.Vector3(Math.sin(ang) * r, 0.44, Math.cos(ang) * r));
    }

    const lotusPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.15, 0.0),
      new THREE.Vector2(0.12, 0.06),
      new THREE.Vector2(0.15, 0.14),
      new THREE.Vector2(0.10, 0.24),
      new THREE.Vector2(0.0, 0.30),
    ];
    const lotusGeo = new THREE.LatheGeometry(lotusPts, 12);

    const addSquarePost = (p: THREE.Vector3) => {
      const pg = new THREE.Group();
      pg.position.set(p.x, 0.44, p.z);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.32), matStoneTrim);
      base.position.y = 0.08;
      pg.add(base);

      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.88, 0.24), matStoneLight);
      shaft.position.y = 0.56;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      pg.add(shaft);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.08, 0.30), matStoneTrim);
      cap.position.y = 1.02;
      pg.add(cap);

      const lotus = new THREE.Mesh(lotusGeo, matStoneLight);
      lotus.position.y = 1.06;
      lotus.castShadow = true;
      pg.add(lotus);

      islandGroup.add(pg);
    };

    const addRailingSegment = (p1: THREE.Vector3, p2: THREE.Vector3) => {
      const dist = p1.distanceTo(p2);
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      const ang = Math.atan2(p2.x - p1.x, p2.z - p1.z);

      const seg = new THREE.Group();
      seg.position.set(mid.x, 0.44, mid.z);
      seg.rotation.y = ang;

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, dist), matStoneLight);
      topRail.position.y = 0.90;
      topRail.castShadow = true;
      seg.add(topRail);

      const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, dist), matStoneTrim);
      botRail.position.y = 0.09;
      botRail.receiveShadow = true;
      seg.add(botRail);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.66, dist - 0.1), matStoneTrim);
      panel.position.y = 0.51;
      panel.castShadow = true;
      panel.receiveShadow = true;
      seg.add(panel);

      if (dist > 0.7) {
        const relief = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.38, dist - 0.46), matStoneLight);
        relief.position.y = 0.51;
        seg.add(relief);
      }

      islandGroup.add(seg);
    };

    for (let i = 0; i < 8; i++) {
      const a = verts[i];
      const b = verts[(i + 1) % 8];
      addSquarePost(a);

      const midZ = (a.z + b.z) * 0.5;
      const midX = (a.x + b.x) * 0.5;

      if (midZ > 8.4 && Math.abs(midX) < 1.0) {
        const leftEnd = new THREE.Vector3().lerpVectors(a, b, 0.23);
        const rightStart = new THREE.Vector3().lerpVectors(a, b, 0.77);
        addRailingSegment(a, leftEnd);
        addSquarePost(leftEnd);
        addRailingSegment(rightStart, b);
        addSquarePost(rightStart);
        continue;
      }

      if (midZ < -8.4 && Math.abs(midX) < 1.0) {
        const leftEnd = new THREE.Vector3().lerpVectors(a, b, 0.14);
        const rightStart = new THREE.Vector3().lerpVectors(a, b, 0.86);
        addRailingSegment(a, leftEnd);
        addSquarePost(leftEnd);
        addRailingSegment(rightStart, b);
        addSquarePost(rightStart);
        continue;
      }

      const sub1 = new THREE.Vector3().lerpVectors(a, b, 0.333);
      const sub2 = new THREE.Vector3().lerpVectors(a, b, 0.666);
      addSquarePost(sub1);
      addSquarePost(sub2);
      addRailingSegment(a, sub1);
      addRailingSegment(sub1, sub2);
      addRailingSegment(sub2, b);
    }

    // Invisible solid perimeter barriers at South staircase opening & North side gaps (cannot exit from inside)
    const invisibleBarrierMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
      side: THREE.DoubleSide,
    });
    const addInvisibleBarrier = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), invisibleBarrierMat);
      wall.position.set(x, y, z);
      wall.userData.isPlayerObstacle = true;
      wall.userData.walkOnlyBarrier = true;
      wall.userData.isCameraCollider = false;
      islandGroup.add(wall);
    };
    // Block South dragon staircase exit (+Z) for walking
    addInvisibleBarrier(4.4, 2.2, 0.45, 0, 0.45 + 1.1, APOTHEM - 0.50);
    // Block North side gaps next to the bridge opening (-Z) for walking, leaving only the center Paifang arch open
    addInvisibleBarrier(2.5, 2.2, 0.45, -2.9, 0.45 + 1.1, -(APOTHEM - 0.50));
    addInvisibleBarrier(2.5, 2.2, 0.45, 2.9, 0.45 + 1.1, -(APOTHEM - 0.50));

    // -------------------------------------------------------------------------
    // 4. 6-STEP FRONT STAIRCASE & SCULPTED STONE DRAGON BALUSTRADES
    // -------------------------------------------------------------------------
    const createSculptedDragonHead = (scale = 1.0) => {
      const g = new THREE.Group();
      g.scale.setScalar(scale);

      const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.42), matStoneLight);
      skull.castShadow = true;
      g.add(skull);

      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.30), matStoneLight);
      snout.position.set(0, -0.02, 0.30);
      snout.castShadow = true;
      g.add(snout);

      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.09, 0.24), matStoneTrim);
      jaw.position.set(0, -0.15, 0.24);
      g.add(jaw);

      [-0.12, 0.12].forEach((hx) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26, 6), matStoneLight);
        horn.position.set(hx, 0.20, -0.10);
        horn.rotation.x = -0.65;
        g.add(horn);
      });

      const mane = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), matStoneTrim);
      mane.scale.set(1.15, 1.05, 0.9);
      mane.position.set(0, 0.04, -0.22);
      g.add(mane);

      return g;
    };

    const stairGroup = new THREE.Group();
    stairGroup.position.set(0, 0.44, APOTHEM - 0.42);
    islandGroup.add(stairGroup);

    const steps = 6;
    const stepW = 3.6;
    const stepD = 0.40;
    const stepH = 0.22;

    for (let s = 0; s < steps; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(stepW, stepH, stepD * (steps - s) + 0.52),
        matStoneLight
      );
      step.position.set(0, -s * stepH - stepH * 0.5, s * stepD * 0.5 + 0.22);
      step.castShadow = true;
      step.receiveShadow = true;
      step.userData.isWalkableGround = true;
      step.userData.isPlayerObstacle = false;
      stairGroup.add(step);
    }

    [-1, 1].forEach((side) => {
      const x = side * (stepW / 2 + 0.24);

      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.78, 2.75), matStoneTrim);
      wall.position.set(x, -0.58, 1.25);
      wall.rotation.x = 0.46;
      wall.castShadow = true;
      wall.receiveShadow = true;
      stairGroup.add(wall);

      const bodyCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 0.65, 0.05),
        new THREE.Vector3(x + side * 0.08, 0.35, 0.65),
        new THREE.Vector3(x - side * 0.06, 0.02, 1.25),
        new THREE.Vector3(x + side * 0.07, -0.32, 1.85),
        new THREE.Vector3(x, -0.68, 2.45),
      ]);
      const dragonBody = new THREE.Mesh(
        new THREE.TubeGeometry(bodyCurve, 24, 0.14, 10, false),
        matStoneLight
      );
      dragonBody.castShadow = true;
      stairGroup.add(dragonBody);

      const topHead = createSculptedDragonHead(0.95);
      topHead.position.set(x, 0.88, 0.02);
      topHead.rotation.x = 0.18;
      stairGroup.add(topHead);

      const botHead = createSculptedDragonHead(1.05);
      botHead.position.set(x, -0.72, 2.58);
      botHead.rotation.x = 0.12;
      stairGroup.add(botHead);
    });

    // -------------------------------------------------------------------------
    // 5. FOUR ANCIENT STONE LANTERNS (Night-only Glow + Ground Light Pools)
    // -------------------------------------------------------------------------
    const buildStoneLantern = (x: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.45, z);

      const basePts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.45, 0.0),
        new THREE.Vector2(0.42, 0.18),
        new THREE.Vector2(0.32, 0.28),
        new THREE.Vector2(0.16, 0.36),
        new THREE.Vector2(0.13, 1.05),
        new THREE.Vector2(0.24, 1.14),
        new THREE.Vector2(0.35, 1.26),
        new THREE.Vector2(0.33, 1.32),
        new THREE.Vector2(0.0, 1.32),
      ];
      const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(basePts, 6), matStoneLight);
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      g.add(baseMesh);

      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.40, 6), matLanternGlow);
      core.position.y = 1.52;
      g.add(core);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 6), matStoneTrim);
        post.position.set(Math.cos(a) * 0.24, 1.52, Math.sin(a) * 0.24);
        g.add(post);
      }

      const capPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.55, 0.02),
        new THREE.Vector2(0.50, 0.08),
        new THREE.Vector2(0.32, 0.22),
        new THREE.Vector2(0.14, 0.36),
        new THREE.Vector2(0.06, 0.46),
        new THREE.Vector2(0.0, 0.56),
      ];
      const capMesh = new THREE.Mesh(new THREE.LatheGeometry(capPts, 6), matStoneTrim);
      capMesh.position.y = 1.72;
      capMesh.castShadow = true;
      g.add(capMesh);

      const halo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
      halo.position.y = 1.52;
      halo.userData.isCameraCollider = false;
      halo.userData.isPlayerObstacle = false;
      g.add(halo);

      const gGlow = new THREE.Mesh(lanternGroundGeo, lanternGroundMat);
      gGlow.position.y = 0.04;
      gGlow.userData.isCameraCollider = false;
      gGlow.userData.isPlayerObstacle = false;
      g.add(gGlow);

      const lanternCollider = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.2, 0.88), invisibleBarrierMat);
      lanternCollider.position.y = 1.1;
      lanternCollider.userData.isPlayerObstacle = true;
      lanternCollider.userData.isCameraCollider = false;
      g.add(lanternCollider);

      const pt = new THREE.PointLight('#ffaa44', 0, 8.5, 1.8);
      pt.position.y = 1.52;
      pt.castShadow = false;
      pt.visible = false;
      g.add(pt);
      this.lanternLights.push(pt);

      islandGroup.add(g);
    };

    buildStoneLantern(-5.6, 1.9);
    buildStoneLantern(-6.2, -2.0);
    buildStoneLantern(5.6, 1.9);
    buildStoneLantern(6.2, -2.0);

    // -------------------------------------------------------------------------
    // 6. DETAILED 3-BAY PAIFANG GATE (TIÊN CẢNH MÔN — 仙境門)
    // -------------------------------------------------------------------------
    const gate = new THREE.Group();
    gate.position.set(0, 0.45, -(APOTHEM - 1.15));
    islandGroup.add(gate);

    const pillarX = [-3.95, -1.58, 1.58, 3.95];
    const pillarH = [4.35, 5.65, 5.65, 4.35];

    const pedPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.58, 0.0),
      new THREE.Vector2(0.55, 0.22),
      new THREE.Vector2(0.46, 0.34),
      new THREE.Vector2(0.42, 0.60),
      new THREE.Vector2(0.34, 0.72),
      new THREE.Vector2(0.0, 0.72),
    ];
    const pedGeo = new THREE.LatheGeometry(pedPts, 20);

    pillarX.forEach((px, idx) => {
      const h = pillarH[idx];

      const ped = new THREE.Mesh(pedGeo, matStoneTrim);
      ped.position.set(px, 0, 0);
      ped.castShadow = true;
      ped.receiveShadow = true;
      gate.add(ped);

      const baseCollar = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.055, 10, 20), matGoldBronze);
      baseCollar.rotation.x = Math.PI / 2;
      baseCollar.position.set(px, 0.74, 0);
      gate.add(baseCollar);

      const topCollar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 10, 20), matGoldBronze);
      topCollar.rotation.x = Math.PI / 2;
      topCollar.position.set(px, 0.68 + h - 0.25, 0);
      gate.add(topCollar);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, h, 20), matRedWood);
      col.position.set(px, 0.70 + h / 2, 0);
      col.castShadow = true;
      col.receiveShadow = true;
      gate.add(col);

      const d1 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.22, 0.78), matBeam);
      d1.position.set(px, 0.70 + h - 0.1, 0);
      gate.add(d1);

      const d2 = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.24, 1.08), matGoldBronze);
      d2.position.set(px, 0.70 + h + 0.12, 0);
      gate.add(d2);
    });

    const mainBeamLow = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.44, 0.50), matBeam);
    mainBeamLow.position.set(0, 5.05, 0);
    mainBeamLow.castShadow = true;
    gate.add(mainBeamLow);

    const mainBeamHigh = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.54, 0.58), matBeam);
    mainBeamHigh.position.set(0, 6.08, 0);
    mainBeamHigh.castShadow = true;
    gate.add(mainBeamHigh);

    [-2.76, 2.76].forEach((bx) => {
      const sBeam = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.40, 0.46), matBeam);
      sBeam.position.set(bx, 4.50, 0);
      sBeam.castShadow = true;
      gate.add(sBeam);
    });

    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(0.90, 1.68, 0.16), matGoldBronze);
    plaqueFrame.position.set(0, 5.56, 0.34);
    plaqueFrame.castShadow = true;
    gate.add(plaqueFrame);

    const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.54), matPlaque);
    plaqueFace.position.set(0, 5.56, 0.43);
    gate.add(plaqueFace);

    const addCurvedRoof = (width: number, depth: number, height: number, xPos: number, yPos: number, isMain: boolean) => {
      const rg = new THREE.Group();
      rg.position.set(xPos, yPos, 0);

      const roofMesh = new THREE.Mesh(buildCurvedRoofSurface(width, depth, height), matJadeRoof);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      rg.add(roofMesh);

      const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, width * 0.92, 12), matGoldBronze);
      ridge.rotation.z = Math.PI / 2;
      ridge.position.set(0, height + 0.06, 0);
      ridge.castShadow = true;
      rg.add(ridge);

      [-1, 1].forEach((sx) => {
        [-1, 1].forEach((sz) => {
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), matGoldBronze);
          tip.position.set(sx * (width * 0.49), 0.55, sz * (depth * 0.49));
          tip.rotation.z = sx * -0.55;
          tip.rotation.x = sz * 0.45;
          rg.add(tip);
        });

        const chiwen = new THREE.Group();
        chiwen.position.set(sx * (width * 0.44), height + 0.24, 0);
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.52, 8), matGoldBronze);
        body.rotation.z = sx * -0.22;
        chiwen.add(body);
        const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), matGoldBronze);
        tail.position.set(sx * 0.10, 0.24, 0);
        chiwen.add(tail);
        rg.add(chiwen);
      });

      if (isMain) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.20, 0.26, 10), matGoldBronze);
        base.position.set(0, height + 0.26, 0);
        rg.add(base);

        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), matGoldBronze);
        pearl.position.set(0, height + 0.56, 0);
        rg.add(pearl);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 8), matGoldBronze);
        flame.position.set(0, height + 0.82, 0);
        rg.add(flame);
      }

      gate.add(rg);
    };

    addCurvedRoof(5.0, 2.75, 1.35, 0, 6.42, true);
    addCurvedRoof(3.15, 2.30, 1.02, -3.02, 5.02, false);
    addCurvedRoof(3.15, 2.30, 1.02, 3.02, 5.02, false);

    // -------------------------------------------------------------------------
    // 7. TRẮC LINH THẠCH CỔ CHO NHIỆM VỤ CHƯƠNG 1 (đặt cạnh Chấp sự Trần Mặc)
    // -------------------------------------------------------------------------
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const sphereGeo = new THREE.SphereGeometry(1, 12, 12);
    const jadePair = AssetTextureLibrary.createNgocBichPair();
    const jadeMat = new THREE.MeshStandardMaterial({
      map: jadePair.map,
      bumpMap: jadePair.bumpMap,
      bumpScale: 0.025,
      emissive: 0x059669,
      emissiveIntensity: 0.72,
      roughness: 0.24,
      metalness: 0.04,
    });

    const mJadeStone = new THREE.Mesh(boxGeo, jadeMat);
    mJadeStone.scale.set(0.49, 1.65, 0.49);
    mJadeStone.rotation.set(0.05, 0.35, -0.05);
    mJadeStone.position.set(-4.6, 0.45 + 0.82, -3.0);
    islandGroup.add(mJadeStone);

    const mJadeOrb = new THREE.Mesh(sphereGeo, jadeMat);
    mJadeOrb.scale.set(0.36, 0.36, 0.36);
    mJadeOrb.position.set(-4.6, 0.45 + 1.76, -3.0);
    islandGroup.add(mJadeOrb);
  }

  public static update(_dt: number, _elapsed: number, nightFactor = 0): void {
    const nightGlow = updateLanternGlowMaterials(
      { haloMat: this.lanternHaloMatRef, groundMat: this.lanternGroundMatRef },
      nightFactor
    );
    if (this.lanternGlowMatRef) {
      this.lanternGlowMatRef.emissiveIntensity = nightGlow * 3.2;
    }
    const lightInt = nightGlow * 2.4;
    const isLit = lightInt > 0.02;
    for (let i = 0; i < this.lanternLights.length; i++) {
      this.lanternLights[i].intensity = lightInt;
      this.lanternLights[i].visible = isLit;
    }
  }
}
