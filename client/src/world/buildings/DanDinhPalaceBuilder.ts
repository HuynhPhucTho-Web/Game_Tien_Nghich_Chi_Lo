import * as THREE from 'three';
import { markNoMergeSubtree, mergeStaticMeshesByMaterial } from '../spatial/StaticMeshBatcher.js';
import { ResourceScope } from '../../resources/ResourceScope.js';
import {
  createLanternGlowMaterials,
  createLanternGroundGlowGeometry,
  createLanternHaloGeometry,
  updateLanternGlowMaterials,
} from './StoneLanternBuilder.js';

export interface DanDinhPalaceConfig {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
}

export const DAN_DINH_PALACE_CFG: DanDinhPalaceConfig = {
  x: -58.2,
  y: 3.84,
  z: -28.7,
  rotY: -2.35, // Mặt tiền hướng Tây Bắc đón lối cầu Trích Tinh Đài
  scale: 0.465,
};

const EPS = 0.005;

function createNoiseCanvas(
  size: number,
  baseRGB: [number, number, number],
  variance: number,
  mossAmount = 0.12,
  brickLines = false,
  cracks = true
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size * 8; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 4.0 + 1;
    const v = (Math.random() - 0.5) * variance;
    ctx.fillStyle = `rgba(${Math.max(0, baseRGB[0] + v)},${Math.max(0, baseRGB[1] + v)},${Math.max(0, baseRGB[2] + v)}, 0.34)`;
    ctx.fillRect(x, y, r, r);
  }

  if (brickLines) {
    ctx.strokeStyle = 'rgba(24, 26, 28, 0.45)';
    ctx.lineWidth = 2;
    const rowH = 32;
    for (let y = 0; y < size; y += rowH) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      const off = (y / rowH) % 2 === 0 ? 0 : 32;
      for (let x = off; x < size; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  }

  if (mossAmount > 0) {
    for (let i = 0; i < Math.floor(size * mossAmount); i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rad = Math.random() * 16 + 5;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, rad);
      grad.addColorStop(0, 'rgba(58, 76, 44, 0.40)');
      grad.addColorStop(1, 'rgba(58, 76, 44, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (cracks) {
    ctx.strokeStyle = 'rgba(26, 28, 30, 0.22)';
    ctx.lineWidth = 1.0;
    for (let i = 0; i < 8; i++) {
      let x = Math.random() * size;
      let y = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += (Math.random() - 0.5) * 32;
        y += (Math.random() - 0.5) * 32;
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
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 70; i++) {
    const x = Math.random() * size;
    const col = Math.random() > 0.35 ? darkRGB : lightRGB;
    ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]}, ${0.16 + Math.random() * 0.34})`;
    ctx.lineWidth = 0.8 + Math.random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const drift = (Math.random() - 0.5) * 10;
    ctx.bezierCurveTo(x + drift, size * 0.33, x - drift, size * 0.66, x + drift * 0.5, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPillarCarvedTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4e221b';
  ctx.fillRect(0, 0, 64, 128);
  const drawBand = (y0: number, h: number) => {
    ctx.fillStyle = 'rgba(176, 134, 62, 0.65)';
    ctx.fillRect(0, y0, 64, 3);
    ctx.fillRect(0, y0 + h - 3, 64, 3);
    ctx.strokeStyle = 'rgba(196, 152, 74, 0.72)';
    ctx.lineWidth = 1.5;
    for (let x = 6; x < 64; x += 12) {
      ctx.beginPath();
      ctx.arc(x, y0 + h / 2, 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  };
  drawBand(7, 19);
  drawBand(90, 30);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHallFloorTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = createNoiseCanvas(size, [112, 106, 98], 22, 0.04, false, true);
  const ctx = canvas.getContext('2d')!;
  ctx.strokeStyle = 'rgba(42, 38, 34, 0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#243c54';
  ctx.fillRect(0, 0, 64, 128);
  ctx.fillStyle = '#9c7e44';
  ctx.fillRect(2, 0, 4, 128);
  ctx.fillRect(58, 0, 4, 128);
  ctx.strokeStyle = '#c4a462';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(8, 2, 48, 124);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMuralTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#1e3547');
  grad.addColorStop(0.55, '#2b4d63');
  grad.addColorStop(1, '#3e5e6b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 192);
  ctx.fillStyle = '#c9724b';
  ctx.beginPath();
  ctx.arc(92, 43, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(224, 218, 202, 0.78)';
  [[35, 62, 21, 6], [85, 82, 25, 7], [48, 125, 28, 8], [82, 155, 24, 6]].forEach(([x, y, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = '#b89452';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 122, 186);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTaijiTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2d1e15';
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c49d52';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = '#cfa85c';
  ctx.beginPath();
  ctx.arc(32, 32, 25, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(32, 19.5, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d1e15';
  ctx.beginPath();
  ctx.arc(32, 44.5, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(32, 19.5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfa85c';
  ctx.beginPath();
  ctx.arc(32, 44.5, 4, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoofTileTexture(): THREE.CanvasTexture {
  const size = 128;
  const colorCanvas = createNoiseCanvas(size, [42, 66, 65], 18, 0.1, false, false);
  const ctx = colorCanvas.getContext('2d')!;
  for (let x = 0; x < size; x += 8) {
    ctx.fillStyle = 'rgba(12, 20, 20, 0.56)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(98, 128, 122, 0.16)';
    ctx.fillRect(x + 2, 0, 3, size);
  }
  for (let y = 0; y < size; y += 11) {
    ctx.fillStyle = 'rgba(10, 14, 18, 0.44)';
    ctx.fillRect(0, y, size, 2);
  }
  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 2.8);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function createPlaqueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b1917';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#b89452';
  ctx.lineWidth = 9;
  ctx.strokeRect(7, 7, 242, 114);
  ctx.lineWidth = 2;
  ctx.strokeRect(15, 15, 226, 98);
  ctx.fillStyle = '#e8cd92';
  ctx.font = 'bold 70px "KaiTi", "STKaiti", "SimSun", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('仙 宮', 128, 67);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#1f3b54');
  grad.addColorStop(0.65, '#2c546e');
  grad.addColorStop(1, '#47728a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 192);
  ctx.strokeStyle = '#b89858';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, 54, 148);
  ctx.strokeStyle = 'rgba(232, 222, 196, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, 41);
  ctx.lineTo(48, 67);
  ctx.lineTo(32, 94);
  ctx.lineTo(16, 67);
  ctx.closePath();
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDoorLeafTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#47231b';
  ctx.fillRect(0, 0, 64, 128);
  ctx.strokeStyle = '#26120c';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 58, 122);
  ctx.fillStyle = '#b5924e';
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.beginPath();
      ctx.arc(12 + c * 13, 16 + r * 11, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Kiến trúc Tiên Cung Cổ Kính (仙宮) đặt trên đảo Đan Đỉnh Điện.
 * Đã tối ưu hóa vật liệu (không bumpMap/roughnessMap nặng, không PointLight thừa).
 */
export class DanDinhPalaceBuilder {
  private static animatedBanners: Array<{ group: THREE.Group; phase: number }> = [];
  private static lanternMatRef: THREE.MeshStandardMaterial | null = null;
  private static warmWindowMatRef: THREE.MeshStandardMaterial | null = null;
  private static lanternHaloMatRef: THREE.MeshBasicMaterial | null = null;
  private static lanternGroundMatRef: THREE.MeshBasicMaterial | null = null;
  private static isDoorOpen = false;
  private static doorProgress = 0;
  private static autoCloseTimer = 0;
  private static leftDoorPivot: THREE.Group | null = null;
  private static rightDoorPivot: THREE.Group | null = null;
  private static doorLeafMeshes: THREE.Mesh[] = [];

  public static build(
    scene: THREE.Scene,
    scope: ResourceScope,
    cfg: DanDinhPalaceConfig = DAN_DINH_PALACE_CFG
  ): THREE.Group {
    this.animatedBanners = [];
    this.isDoorOpen = false;
    this.doorProgress = 0;
    this.autoCloseTimer = 0;
    this.leftDoorPivot = null;
    this.rightDoorPivot = null;
    this.doorLeafMeshes = [];

    const palace = new THREE.Group();
    palace.name = 'dan_dinh_tien_cung';
    palace.position.set(cfg.x, cfg.y, cfg.z);
    palace.rotation.y = cfg.rotY;
    palace.scale.setScalar(cfg.scale);

    // --- VẬT LIỆU NHẸ TỐI ƯU FPS ---
    const stoneTex = new THREE.CanvasTexture(createNoiseCanvas(128, [122, 118, 112], 28, 0.14, true, true));
    stoneTex.colorSpace = THREE.SRGBColorSpace;
    const stoneMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.94, metalness: 0.02 }));

    const hallFloorMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createHallFloorTexture(), roughness: 0.88, metalness: 0.04 }));
    const boulderTex = new THREE.CanvasTexture(createNoiseCanvas(64, [80, 84, 76], 36, 0.25, false, true));
    boulderTex.colorSpace = THREE.SRGBColorSpace;
    const boulderMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: boulderTex, roughness: 0.96, metalness: 0.02, flatShading: true }));

    const plasterTex = new THREE.CanvasTexture(createNoiseCanvas(128, [192, 182, 164], 22, 0.08, false, true));
    plasterTex.colorSpace = THREE.SRGBColorSpace;
    const plasterMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.93, metalness: 0.01 }));

    const woodTex = createWoodTexture([84, 48, 34], [40, 20, 12], [110, 68, 48], 1, 2);
    const darkWoodTex = createWoodTexture([54, 32, 22], [24, 12, 8], [74, 46, 32], 1, 2);

    const woodMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: woodTex, roughness: 0.86, metalness: 0.03,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    const darkWoodMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: darkWoodTex, roughness: 0.88, metalness: 0.03,
      side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    const roofUnderMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: darkWoodTex, roughness: 0.90, metalness: 0.02,
      side: THREE.DoubleSide
    }));
    const pillarMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createPillarCarvedTexture(), roughness: 0.78, metalness: 0.08 }));
    const roofMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createRoofTileTexture(), roughness: 0.84, metalness: 0.06, side: THREE.DoubleSide }));
    const ridgeStoneMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x8e918d, roughness: 0.88, metalness: 0.04 }));
    const bronzeMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x8f7444, roughness: 0.52, metalness: 0.58 }));
    const darkBronzeMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x453b2e, roughness: 0.58, metalness: 0.52 }));
    const jadeMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x439eb5, emissive: 0x16596e, emissiveIntensity: 0.45, roughness: 0.36, metalness: 0.14 }));
    const lanternMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xffe09c, emissive: 0xff9d32, emissiveIntensity: 0, roughness: 0.5 }));
    const warmWindowMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xf0c272, emissive: 0xd98028, emissiveIntensity: 0, roughness: 0.6 }));
    const { haloMat: lanternHaloMat, groundMat: lanternGroundMat } = createLanternGlowMaterials(scope);
    const lanternHaloGeo = scope.trackGeometry(createLanternHaloGeometry(1.35));
    const lanternGroundGeo = scope.trackGeometry(createLanternGroundGlowGeometry(9.5));
    this.lanternMatRef = lanternMat;
    this.warmWindowMatRef = warmWindowMat;
    this.lanternHaloMatRef = lanternHaloMat;
    this.lanternGroundMatRef = lanternGroundMat;
    const glassMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      color: 0xcbe3e8, transparent: true, opacity: 0.22,
      roughness: 0.14, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false
    }));
    const plaqueMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createPlaqueTexture(), emissive: 0x3a2d14, emissiveIntensity: 0.25, roughness: 0.65 }));
    const bannerMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createBannerTexture(), roughness: 0.92, side: THREE.DoubleSide }));
    const carpetMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createCarpetTexture(), roughness: 0.96, metalness: 0.0 }));
    const muralMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createMuralTexture(), roughness: 0.86, metalness: 0.02 }));
    const taijiMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createTaijiTexture(), roughness: 0.55, metalness: 0.45 }));
    const doorLeafMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createDoorLeafTexture(), roughness: 0.82, metalness: 0.05 }));

    // --- A. NỀN MÓNG ĐÁ ---
    const baseW = 28.8, baseD = 20.8, baseH = 1.9;
    const deckH = 0.26;
    const deckOverhang = 0.2;
    const deckY = baseH + deckH;
    const deckFrontZ = baseD / 2 + deckOverhang;

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(baseW, baseH, baseD), stoneMat);
    foundation.position.y = baseH / 2;
    foundation.userData.isWalkableGround = true;
    palace.add(foundation);

    const deckTop = new THREE.Mesh(new THREE.BoxGeometry(baseW + deckOverhang * 2, deckH, baseD + deckOverhang * 2), ridgeStoneMat);
    deckTop.position.y = baseH + deckH / 2 + EPS;
    deckTop.userData.isWalkableGround = true;
    palace.add(deckTop);

    // Đá tảng quanh chân móng
    const createSolidRockGeo = (r: number, seed: number) => {
      const geo = new THREE.IcosahedronGeometry(r, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const f = 1 + Math.sin(vx * 1.6 + seed) * 0.14 + Math.cos(vy * 1.5 - seed) * 0.12;
        pos.setXYZ(i, vx * f, vy * f, vz * f);
      }
      geo.computeVertexNormals();
      return geo;
    };
    const sharedRockGeos = [createSolidRockGeo(0.58, 1), createSolidRockGeo(0.75, 2.5)];
    const rockSpots: [number, number][] = [
      [-baseW / 2 + 1.0, baseD / 2 + 0.55], [baseW / 2 - 1.0, baseD / 2 + 0.55],
      [-baseW / 2 - 0.55, 0], [baseW / 2 + 0.55, 0],
      [-baseW / 2 + 1.8, -baseD / 2 - 0.5], [baseW / 2 - 1.8, -baseD / 2 - 0.5]
    ];
    rockSpots.forEach(([cx, cz], idx) => {
      const rock = new THREE.Mesh(sharedRockGeos[idx % 2], boulderMat);
      rock.scale.set(1.3, 0.5, 1.15);
      rock.position.set(cx, 0.24, cz);
      rock.rotation.y = idx * 1.2;
      palace.add(rock);
    });

    // Cầu thang 6 bậc
    const stairW = 7.4;
    const steps = 6;
    const stepDepth = 0.42;
    const stairRun = steps * stepDepth;
    for (let s = 0; s < steps; s++) {
      const h = (deckY - EPS) / steps;
      const stepH = h * (steps - s);
      const step = new THREE.Mesh(new THREE.BoxGeometry(stairW, stepH, stepDepth - EPS), stoneMat);
      step.position.set(0, stepH / 2, deckFrontZ + EPS + stepDepth / 2 + s * stepDepth);
      step.userData.isWalkableGround = true;
      step.userData.isPlayerObstacle = false;
      step.userData.isCameraCollider = false;
      palace.add(step);
    }

    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(0, 0);
    cheekShape.lineTo(stairRun + 0.12, 0);
    cheekShape.lineTo(stairRun + 0.12, 0.36);
    cheekShape.lineTo(0.26, deckY - EPS);
    cheekShape.lineTo(0, deckY - EPS);
    cheekShape.closePath();
    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, { depth: 0.46, bevelEnabled: false });
    cheekGeo.rotateY(-Math.PI / 2);
    [-stairW / 2 - EPS, stairW / 2 + 0.46 + EPS].forEach(sx => {
      const cheek = new THREE.Mesh(cheekGeo, ridgeStoneMat);
      cheek.position.set(sx, 0, deckFrontZ + EPS);
      cheek.userData.isWalkableGround = true;
      cheek.userData.isPlayerObstacle = false;
      cheek.userData.isCameraCollider = false;
      palace.add(cheek);
    });

    // Trụ đèn đá
    const lanternPostGeo = new THREE.BoxGeometry(0.64, 1.05, 0.64);
    const lanternRimGeo = new THREE.BoxGeometry(0.78, 0.14, 0.78);
    const lanternBoxGeo = new THREE.BoxGeometry(0.46, 0.5, 0.46);
    const lanternRoofGeo = new THREE.ConeGeometry(0.68, 0.42, 4);

    const createStoneLantern = (x: number, y: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, y + EPS, z);
      const post = new THREE.Mesh(lanternPostGeo, ridgeStoneMat);
      post.position.y = 0.525;
      const rim = new THREE.Mesh(lanternRimGeo, stoneMat);
      rim.position.y = 1.12;
      const lamp = new THREE.Mesh(lanternBoxGeo, lanternMat);
      lamp.position.y = 1.44;
      const roof = new THREE.Mesh(lanternRoofGeo, ridgeStoneMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.88;
      const halo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
      halo.position.y = 1.44;
      halo.userData.isCameraCollider = false;
      halo.userData.isPlayerObstacle = false;
      const gGlow = new THREE.Mesh(lanternGroundGeo, lanternGroundMat);
      gGlow.position.y = 0.04;
      gGlow.userData.isCameraCollider = false;
      gGlow.userData.isPlayerObstacle = false;
      g.add(post, rim, lamp, roof, halo, gGlow);
      palace.add(g);
    };

    const railX = baseW / 2 - 0.35;
    const railZ = baseD / 2 - 0.35;
    const stairRailX = stairW / 2 + 0.25;

    createStoneLantern(-stairRailX, deckY, railZ);
    createStoneLantern(stairRailX, deckY, railZ);
    createStoneLantern(-railX, deckY, railZ);
    createStoneLantern(railX, deckY, railZ);
    createStoneLantern(-railX, deckY, -railZ);
    createStoneLantern(railX, deckY, -railZ);

    // Lan can đá
    const midPillarGeo = new THREE.BoxGeometry(0.32, 0.84, 0.32);
    const createStoneRail = (x1: number, z1: number, x2: number, z2: number) => {
      const p1 = new THREE.Vector3(x1, deckY, z1);
      const p2 = new THREE.Vector3(x2, deckY, z2);
      const len = p1.distanceTo(p2);
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);

      const group = new THREE.Group();
      group.position.copy(mid);
      group.lookAt(p2);
      group.rotateY(Math.PI / 2);

      const curb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.24), ridgeStoneMat);
      curb.position.y = 0.08 + EPS;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.48, 0.14), stoneMat);
      panel.position.y = 0.16 + 0.24 + EPS;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.24), ridgeStoneMat);
      topBar.position.y = 0.16 + 0.48 + 0.07 + EPS;
      group.add(curb, panel, topBar);

      const segments = Math.max(1, Math.round(len / 5.5));
      for (let i = 1; i < segments; i++) {
        const px = -len / 2 + (i / segments) * len;
        const pillar = new THREE.Mesh(midPillarGeo, ridgeStoneMat);
        pillar.position.set(px, 0.42 + EPS, 0);
        group.add(pillar);
      }
      palace.add(group);
    };

    createStoneRail(-railX, railZ, -stairRailX, railZ);
    createStoneRail(stairRailX, railZ, railX, railZ);
    createStoneRail(-railX, railZ, -railX, -railZ);
    createStoneRail(railX, railZ, railX, -railZ);
    createStoneRail(-railX, -railZ, railX, -railZ);

    // --- B. HÀM TẠO MÁI NGÓI CONG ---
    const createCurvedRoofFace = (
      b1: THREE.Vector3,
      b2: THREE.Vector3,
      t1: THREE.Vector3,
      t2: THREE.Vector3,
      segU = 6,
      segV = 4,
      sag = 0.32
    ) => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let v = 0; v <= segV; v++) {
        const tv = v / segV;
        const curveY = Math.pow(tv, 1.55);
        for (let u = 0; u <= segU; u++) {
          const tu = u / segU;
          const x = THREE.MathUtils.lerp(THREE.MathUtils.lerp(b1.x, b2.x, tu), THREE.MathUtils.lerp(t1.x, t2.x, tu), tv);
          const z = THREE.MathUtils.lerp(THREE.MathUtils.lerp(b1.z, b2.z, tu), THREE.MathUtils.lerp(t1.z, t2.z, tu), tv);
          const cornerLift = Math.pow(Math.abs(tu - 0.5) * 2, 3) * (1 - tv) * sag;
          const y = THREE.MathUtils.lerp(b1.y, t1.y, curveY) + cornerLift;
          positions.push(x, y, z);
          uvs.push(tu * 3.0, tv * 1.8);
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

    const sharedBracketGeo = new THREE.BoxGeometry(0.16, 0.24, 0.34);

    const createPalaceRoof = (width: number, depth: number, height: number, hasTopCrest = false) => {
      const group = new THREE.Group();
      const soffit = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.24, depth * 0.78), roofUnderMat);
      soffit.position.y = -0.08;
      group.add(soffit);

      const bracketCount = Math.floor(width / 1.4);
      for (let i = 0; i < bracketCount; i++) {
        const bx = -width * 0.44 + (i / Math.max(1, bracketCount - 1)) * (width * 0.88);
        [depth * 0.44, -depth * 0.44].forEach(bz => {
          const br = new THREE.Mesh(sharedBracketGeo, woodMat);
          br.position.set(bx, -0.08, bz);
          group.add(br);
        });
      }

      const topW = Math.max(1.2, width - depth * 0.65);
      const topD = 0.34;
      const hw = width / 2, hd = depth / 2, htw = topW / 2, htd = topD / 2;
      const bFL = new THREE.Vector3(-hw, 0, hd), bFR = new THREE.Vector3(hw, 0, hd);
      const bBR = new THREE.Vector3(hw, 0, -hd), bBL = new THREE.Vector3(-hw, 0, -hd);
      const tFL = new THREE.Vector3(-htw, height, htd), tFR = new THREE.Vector3(htw, height, htd);
      const tBR = new THREE.Vector3(htw, height, -htd), tBL = new THREE.Vector3(-htw, height, -htd);

      const sag = Math.min(0.45, width * 0.022);
      const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
        [bFL, bFR, tFL, tFR],
        [bFR, bBR, tFR, tBR],
        [bBR, bBL, tBR, tBL],
        [bBL, bFL, tBL, tFL],
      ];
      faces.forEach(pts => {
        const mesh = new THREE.Mesh(createCurvedRoofFace(pts[0], pts[1], pts[2], pts[3], 6, 4, sag), roofMat);
        group.add(mesh);
        const underPts = pts.map(p => new THREE.Vector3(p.x * 0.99, p.y - 0.15, p.z * 0.99));
        group.add(new THREE.Mesh(createCurvedRoofFace(underPts[0], underPts[1], underPts[2], underPts[3], 6, 4, sag), roofUnderMat));
      });

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.24, 0.28, 0.38), ridgeStoneMat);
      ridge.position.y = height + 0.08;
      group.add(ridge);

      const cornerRidges: [[number, number, number], [number, number, number], [number, number, number]][] = [
        [[-htw, height, htd], [-hw, sag, hd], [-hw - 0.45, sag + 0.48, hd + 0.34]],
        [[htw, height, htd], [hw, sag, hd], [hw + 0.45, sag + 0.48, hd + 0.34]],
        [[-htw, height, -htd], [-hw, sag, -hd], [-hw - 0.45, sag + 0.48, -hd - 0.34]],
        [[htw, height, -htd], [hw, sag, -hd], [hw + 0.45, sag + 0.48, -hd - 0.34]],
      ];
      cornerRidges.forEach(([p1, p2, p3]) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(...p1),
          new THREE.Vector3((p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.4, (p1[2] + p2[2]) * 0.5),
          new THREE.Vector3(...p2),
          new THREE.Vector3(...p3),
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.13, 5, false), ridgeStoneMat));
      });

      if (hasTopCrest) {
        [-htw - 0.08, htw + 0.08].forEach(rx => {
          const horn = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 5, 10, Math.PI * 1.15), ridgeStoneMat);
          horn.position.set(rx, height + 0.5, 0);
          horn.rotation.z = rx < 0 ? 0.8 : -2.2;
          group.add(horn);
        });
        const orbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.48, 0.36, 8), bronzeMat);
        orbBase.position.y = height + 0.32;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), jadeMat);
        orb.position.y = height + 0.78;
        group.add(orbBase, orb);
      }

      return group;
    };

    // --- C. TẦNG 1 ---
    const f1Y = deckY + EPS * 2;
    const f1H = 5.4;
    const f1W = 20.0, f1D = 12.4;
    const wallT = 0.28;

    const innerFloorH = 0.08;
    const innerFloor = new THREE.Mesh(new THREE.BoxGeometry(f1W - wallT * 2 - 0.04, innerFloorH, f1D - wallT * 2 - 0.04), hallFloorMat);
    innerFloor.position.set(0, f1Y + innerFloorH / 2 + EPS, 0);
    innerFloor.userData.isWalkableGround = true;
    palace.add(innerFloor);
    const innerY = f1Y + innerFloorH + EPS * 2;

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(f1W, f1H, wallT), plasterMat);
    backWall.position.set(0, f1Y + f1H / 2, -f1D / 2);
    palace.add(backWall);

    const doorW = 3.4, doorH = 3.8;
    const fWinW = 2.6, fWinH = 2.1, fWinY = f1Y + 2.35;
    [-5.85, 5.85].forEach(wx => {
      const sideEdge = wx < 0 ? -f1W / 2 : f1W / 2;
      const doorEdge = wx < 0 ? -doorW / 2 : doorW / 2;

      const innerStart = Math.min(doorEdge, wx < 0 ? wx + fWinW / 2 : wx - fWinW / 2);
      const innerEnd = Math.max(doorEdge, wx < 0 ? wx + fWinW / 2 : wx - fWinW / 2);
      const pInner = new THREE.Mesh(new THREE.BoxGeometry(innerEnd - innerStart, f1H, wallT), plasterMat);
      pInner.position.set((innerStart + innerEnd) / 2, f1Y + f1H / 2, f1D / 2);

      const outerStart = Math.min(sideEdge, wx < 0 ? wx - fWinW / 2 : wx + fWinW / 2);
      const outerEnd = Math.max(sideEdge, wx < 0 ? wx - fWinW / 2 : wx + fWinW / 2);
      const pOuter = new THREE.Mesh(new THREE.BoxGeometry(outerEnd - outerStart, f1H, wallT), plasterMat);
      pOuter.position.set((outerStart + outerEnd) / 2, f1Y + f1H / 2, f1D / 2);

      const lowH = fWinY - fWinH / 2 - f1Y;
      const pLow = new THREE.Mesh(new THREE.BoxGeometry(fWinW, lowH, wallT), plasterMat);
      pLow.position.set(wx, f1Y + lowH / 2, f1D / 2);

      const upH = f1Y + f1H - (fWinY + fWinH / 2);
      const pUp = new THREE.Mesh(new THREE.BoxGeometry(fWinW, upH, wallT), plasterMat);
      pUp.position.set(wx, fWinY + fWinH / 2 + upH / 2, f1D / 2);
      palace.add(pInner, pOuter, pLow, pUp);
    });

    const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, f1H - doorH, wallT), plasterMat);
    doorLintel.position.set(0, f1Y + doorH + (f1H - doorH) / 2, f1D / 2);
    palace.add(doorLintel);

    const sideInnerD = f1D - wallT;
    const sWinW = 2.4, sWinH = 2.1, sWinY = f1Y + 2.35;
    [-f1W / 2 + wallT / 2, f1W / 2 - wallT / 2].forEach(wx => {
      const lowH = sWinY - sWinH / 2 - f1Y;
      const lowW = new THREE.Mesh(new THREE.BoxGeometry(wallT, lowH, sideInnerD), plasterMat);
      lowW.position.set(wx, f1Y + lowH / 2, 0);

      const upH = f1Y + f1H - (sWinY + sWinH / 2);
      const upW = new THREE.Mesh(new THREE.BoxGeometry(wallT, upH, sideInnerD), plasterMat);
      upW.position.set(wx, sWinY + sWinH / 2 + upH / 2, 0);
      palace.add(lowW, upW);

      const halfInner = sideInnerD / 2;
      [[-halfInner, -3.8], [-1.4, 1.4], [3.8, halfInner]].forEach(([z1, z2]) => {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(wallT, sWinH, z2 - z1), plasterMat);
        seg.position.set(wx, sWinY, (z1 + z2) / 2);
        palace.add(seg);
      });
    });

    const beamY = f1Y + f1H - 0.16;
    [f1D / 2 + 0.18, -f1D / 2 - 0.18].forEach(bz => {
      const bFB = new THREE.Mesh(new THREE.BoxGeometry(f1W + 0.65, 0.36, 0.42), darkWoodMat);
      bFB.position.set(0, beamY, bz);
      palace.add(bFB);
    });
    [-f1W / 2 - 0.12, f1W / 2 + 0.12].forEach(bx => {
      const bSide = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, f1D + 0.5), darkWoodMat);
      bSide.position.set(bx, beamY, 0);
      palace.add(bSide);
    });

    const createOpenViewWindow = (x: number, y: number, z: number, rotY: number, w: number, h: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      const fT = 0.085, fD = wallT + 0.06;

      const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - fT * 2, h - fT * 2), glassMat);
      glass.renderOrder = 8;
      g.add(glass);

      const frameParts: [number, number, number, number][] = [
        [w - EPS * 2, fT, 0, h / 2 - fT / 2 - EPS],
        [w - EPS * 2, fT, 0, -h / 2 + fT / 2 + EPS],
        [fT, h - fT * 2 - EPS * 2, -w / 2 + fT / 2 + EPS, 0],
        [fT, h - fT * 2 - EPS * 2, w / 2 - fT / 2 - EPS, 0],
      ];
      frameParts.forEach(([fw, fh, fx, fy]) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fD), darkWoodMat);
        m.position.set(fx, fy, 0);
        g.add(m);
      });

      const iw = w - fT * 2, ih = h - fT * 2;
      [-0.33, 0, 0.33].forEach(nx => {
        const vb = new THREE.Mesh(new THREE.BoxGeometry(0.032, ih, 0.06), darkWoodMat);
        vb.position.set(iw * nx, 0, 0);
        g.add(vb);
      });
      [-0.33, 0, 0.33].forEach(ny => {
        const hb = new THREE.Mesh(new THREE.BoxGeometry(iw, 0.032, 0.06), darkWoodMat);
        hb.position.set(0, ih * ny, 0);
        g.add(hb);
      });

      const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.09, fD + 0.1), woodMat);
      sill.position.set(0, -h / 2 - 0.045 - EPS, 0);
      g.add(sill);
      palace.add(g);
    };

    createOpenViewWindow(-5.85, fWinY, f1D / 2, 0, fWinW, fWinH);
    createOpenViewWindow(5.85, fWinY, f1D / 2, 0, fWinW, fWinH);
    createOpenViewWindow(-f1W / 2 + wallT / 2, sWinY, -2.6, Math.PI / 2, sWinW, sWinH);
    createOpenViewWindow(-f1W / 2 + wallT / 2, sWinY, 2.6, Math.PI / 2, sWinW, sWinH);
    createOpenViewWindow(f1W / 2 - wallT / 2, sWinY, -2.6, Math.PI / 2, sWinW, sWinH);
    createOpenViewWindow(f1W / 2 - wallT / 2, sWinY, 2.6, Math.PI / 2, sWinW, sWinH);

    // Cửa chính 2 cánh đóng mở (mặc định đóng, nhấn [E] hoặc click vào cửa để mở/đóng)
    const doorTopBar = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.36, 0.2, wallT + 0.1), darkWoodMat);
    doorTopBar.position.set(0, f1Y + doorH + 0.04, f1D / 2);
    palace.add(doorTopBar);

    const createDoorLeaf = (isLeft: boolean) => {
      const lw = doorW / 2 - 0.03, lh = doorH - 0.16;
      const g = new THREE.Group();
      const ox = isLeft ? lw / 2 : -lw / 2;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, 0.11), doorLeafMat);
      leaf.position.set(ox, 0.12 + lh / 2, 0);
      leaf.userData.isDanDinhDoor = true;
      leaf.userData.isPlayerObstacle = true;
      leaf.userData.isCameraCollider = false;
      this.doorLeafMeshes.push(leaf);
      g.add(leaf);
      return g;
    };
    const leftDoorPivot = new THREE.Group();
    leftDoorPivot.position.set(-doorW / 2 + EPS, f1Y, f1D / 2);
    leftDoorPivot.rotation.y = 0;
    leftDoorPivot.add(createDoorLeaf(true));
    this.leftDoorPivot = leftDoorPivot;

    const rightDoorPivot = new THREE.Group();
    rightDoorPivot.position.set(doorW / 2 - EPS, f1Y, f1D / 2);
    rightDoorPivot.rotation.y = 0;
    rightDoorPivot.add(createDoorLeaf(false));
    this.rightDoorPivot = rightDoorPivot;
    palace.add(leftDoorPivot, rightDoorPivot);

    // Cột ngoài tầng 1
    const outerColGeo = new THREE.CylinderGeometry(0.24, 0.27, f1H + 0.08, 8);
    const outerColBaseGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.28, 6);
    [-9.8, -7.4, -4.3, -2.0, 2.0, 4.3, 7.4, 9.8].forEach(cx => {
      [f1D / 2 + 0.24, -f1D / 2 - 0.24].forEach(cz => {
        const col = new THREE.Mesh(outerColGeo, pillarMat);
        col.position.set(cx, f1Y + f1H / 2, cz);
        const colBase = new THREE.Mesh(outerColBaseGeo, ridgeStoneMat);
        colBase.position.set(cx, f1Y + 0.14 + EPS, cz);
        palace.add(col, colBase);
      });
    });

    // --- D. NỘI THẤT ĐẠI ĐIỆN ---
    const hallInterior = new THREE.Group();
    hallInterior.position.set(0, innerY, 0);
    palace.add(hallInterior);

    const carpet = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.025, 7.2), carpetMat);
    carpet.position.set(0, 0.0125 + EPS, 2.05);
    carpet.userData.isWalkableGround = true;
    carpet.userData.isPlayerObstacle = false;
    hallInterior.add(carpet);

    const daisW = 10.2, daisD = 3.2, daisH = 0.72, daisZ = -4.35;
    const dais = new THREE.Mesh(new THREE.BoxGeometry(daisW, daisH, daisD), stoneMat);
    dais.position.set(0, daisH / 2 + EPS, daisZ);
    dais.userData.isWalkableGround = true;
    const daisTrim = new THREE.Mesh(new THREE.BoxGeometry(daisW + 0.16, 0.1, daisD + 0.16), ridgeStoneMat);
    daisTrim.position.set(0, daisH + 0.05 + EPS * 2, daisZ);
    daisTrim.userData.isWalkableGround = true;
    hallInterior.add(dais, daisTrim);
    const daisTopY = daisH + 0.1 + EPS * 3;

    for (let s = 0; s < 4; s++) {
      const sh = (daisTopY - EPS) / 4;
      const st = new THREE.Mesh(new THREE.BoxGeometry(3.0, sh * (4 - s), 0.28 - EPS), stoneMat);
      st.position.set(0, (sh * (4 - s)) / 2 + EPS, daisZ + daisD / 2 + 0.08 + EPS + 0.14 + s * 0.28);
      st.userData.isWalkableGround = true;
      hallInterior.add(st);
    }

    const altarGroup = new THREE.Group();
    altarGroup.position.set(0, daisTopY, daisZ - 0.55);

    const mainBack = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.3, 0.22), darkWoodMat);
    mainBack.position.set(0, 1.65, 0);
    const mural = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.75), muralMat);
    mural.position.set(0, 1.55, 0.13);
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.36, 0.36), woodMat);
    archTop.position.set(0, 3.38, 0.08);
    const taijiMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.14, 14), taijiMat);
    taijiMedallion.rotation.x = Math.PI / 2;
    taijiMedallion.position.set(0, 3.45, 0.28);
    altarGroup.add(mainBack, mural, archTop, taijiMedallion);

    [-2.65, 2.65].forEach(sx => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.35, 0.16), woodMat);
      wing.position.set(sx, 1.18, 0.22);
      wing.rotation.y = sx < 0 ? 0.14 : -0.14;
      const wingPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.9), plasterMat);
      wingPanel.position.set(sx, 1.18, 0.32);
      wingPanel.rotation.y = sx < 0 ? 0.14 : -0.14;
      altarGroup.add(wing, wingPanel);
    });

    const altarTable = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 0.85), darkWoodMat);
    altarTable.position.set(0, 0.425 + EPS, 0.85);
    altarGroup.add(altarTable);

    [-2.55, 2.55].forEach(cx => {
      const censer = new THREE.Group();
      censer.position.set(cx, EPS, 1.05);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.45, 6), darkBronzeMat);
      base.position.y = 0.225;
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), darkBronzeMat);
      bowl.scale.set(1, 0.78, 1);
      bowl.position.y = 0.68;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 5, 10), bronzeMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.92;
      censer.add(base, bowl, rim);
      altarGroup.add(censer);

      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, 1.35, 6), bronzeMat);
      stand.position.set(cx + (cx < 0 ? -0.95 : 0.95), 0.675 + EPS, 1.15);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), lanternMat);
      flame.position.set(cx + (cx < 0 ? -0.95 : 0.95), 1.42 + EPS, 1.15);
      altarGroup.add(stand, flame);
    });
    hallInterior.add(altarGroup);

    const innerColGeo = new THREE.CylinderGeometry(0.28, 0.32, f1H - 0.18, 8);
    const innerColBaseGeo = new THREE.CylinderGeometry(0.38, 0.44, 0.32, 6);
    [-5.5, 5.5].forEach(px => {
      [-3.5, 0.2, 3.8].forEach(pz => {
        const pCol = new THREE.Mesh(innerColGeo, pillarMat);
        pCol.position.set(px, (f1H - 0.18) / 2, pz);
        pCol.userData.isCameraCollider = false;
        const pBase = new THREE.Mesh(innerColBaseGeo, stoneMat);
        pBase.position.set(px, 0.16 + EPS, pz);
        pBase.userData.isCameraCollider = false;
        hallInterior.add(pCol, pBase);
      });
      const longBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, f1D - 0.7), darkWoodMat);
      longBeam.position.set(px, f1H - 0.42, 0);
      const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 0.1), darkWoodMat);
      screenFrame.position.set(px < 0 ? -7.6 : 7.6, 1.4 + EPS, -3.5);
      const screenGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.3), warmWindowMat);
      screenGlow.position.set(px < 0 ? -7.6 : 7.6, 1.4 + EPS, -3.43);
      hallInterior.add(longBeam, screenFrame, screenGlow);
    });

    const ceilingY = f1H - 0.24;
    const innerCeiling = new THREE.Mesh(new THREE.BoxGeometry(f1W - 0.6, 0.14, f1D - 0.6), darkWoodMat);
    innerCeiling.position.set(0, ceilingY, 0);
    hallInterior.add(innerCeiling);

    const createPointedBannerGeo = (w: number, h: number) => {
      const shape = new THREE.Shape();
      const hw = w / 2, hh = h / 2, tipH = h * 0.16;
      shape.moveTo(-hw, hh);
      shape.lineTo(hw, hh);
      shape.lineTo(hw, -hh + tipH);
      shape.lineTo(0, -hh);
      shape.lineTo(-hw, -hh + tipH);
      shape.closePath();
      const geo = new THREE.ShapeGeometry(shape);
      const pos = geo.attributes.position;
      const uvs: number[] = [];
      for (let i = 0; i < pos.count; i++) uvs.push((pos.getX(i) + hw) / w, (pos.getY(i) + hh) / h);
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      return geo;
    };

    const createHangingBanner = (
      parent: THREE.Group,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      rotY: number,
      phase: number
    ) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, w + 0.2, 6), bronzeMat);
      pole.rotation.z = Math.PI / 2;
      pole.userData.isPlayerObstacle = false;
      pole.userData.isCameraCollider = false;
      const cloth = new THREE.Mesh(createPointedBannerGeo(w, h), bannerMat);
      cloth.position.y = -h / 2;
      cloth.userData.isPlayerObstacle = false;
      cloth.userData.isCameraCollider = false;
      g.add(pole, cloth);
      parent.add(g);
      this.animatedBanners.push({ group: g, phase });
    };

    createHangingBanner(palace, -7.8, f1Y + 4.45, f1D / 2 + 0.68, 1.25, 3.6, 0, 0.0);
    createHangingBanner(palace, 7.8, f1Y + 4.45, f1D / 2 + 0.68, 1.25, 3.6, 0, 1.4);
    createHangingBanner(palace, -3.5, f1Y + 4.35, f1D / 2 + 0.58, 0.9, 2.8, 0, 0.8);
    createHangingBanner(palace, 3.5, f1Y + 4.35, f1D / 2 + 0.58, 0.9, 2.8, 0, 2.1);

    const hCordGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.55, 4);
    const hCapGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.1, 6);
    const hLampGeo = new THREE.CylinderGeometry(0.18, 0.15, 0.45, 6);
    [-10.6, -5.85, -2.2, 2.2, 5.85, 10.6].forEach(lx => {
      const y = f1Y + 4.6, z = f1D / 2 + 0.72;
      const cord = new THREE.Mesh(hCordGeo, darkWoodMat);
      cord.position.set(lx, y + 0.25, z);
      const cap = new THREE.Mesh(hCapGeo, darkWoodMat);
      cap.position.set(lx, y + 0.12, z);
      const lamp = new THREE.Mesh(hLampGeo, lanternMat);
      lamp.position.set(lx, y - 0.12, z);
      const halo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
      halo.position.set(lx, y - 0.12, z);
      halo.userData.isCameraCollider = false;
      halo.userData.isPlayerObstacle = false;
      palace.add(cord, cap, lamp, halo);
    });

    const roof1 = createPalaceRoof(24.4, 15.6, 2.35, false);
    roof1.position.set(0, f1Y + f1H - 0.22, 0);
    palace.add(roof1);

    const porchRoof = createPalaceRoof(10.2, 4.2, 1.55, false);
    porchRoof.position.set(0, f1Y + f1H - 0.65, f1D / 2 + 0.65);
    palace.add(porchRoof);

    // --- E. TẦNG 2 + HOÀNH PHI "仙宮" + MÁI TẦNG 2 & 3 ---
    const f2Y = f1Y + f1H + 1.3;
    const f2H = 2.4, f2W = 14.2, f2D = 8.4;

    const wall2 = new THREE.Mesh(new THREE.BoxGeometry(f2W, f2H + 1.0, f2D), plasterMat);
    wall2.position.y = f2Y + (f2H - 1.0) / 2;
    palace.add(wall2);

    [-4.6, 4.6].forEach(wx => {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.3, 0.16), darkWoodMat);
      winFrame.position.set(wx, f2Y + 1.15, f2D / 2 + 0.04);
      const winGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), warmWindowMat);
      winGlow.position.set(wx, f2Y + 1.15, f2D / 2 + 0.14);
      palace.add(winFrame, winGlow);
    });

    const rail2Top = new THREE.Mesh(new THREE.BoxGeometry(f2W + 0.3, 0.12, 0.16), woodMat);
    rail2Top.position.set(0, f2Y + 0.62, f2D / 2 + 0.55);
    palace.add(rail2Top);
    const post2Geo = new THREE.BoxGeometry(0.08, 0.62, 0.08);
    for (let rx = -f2W / 2; rx <= f2W / 2; rx += 1.2) {
      const post2 = new THREE.Mesh(post2Geo, woodMat);
      post2.position.set(rx, f2Y + 0.31, f2D / 2 + 0.55);
      palace.add(post2);
    }

    const col2Geo = new THREE.CylinderGeometry(0.18, 0.2, f2H + 0.1, 6);
    [-6.7, -2.8, 2.8, 6.7].forEach(cx => {
      const col = new THREE.Mesh(col2Geo, pillarMat);
      col.position.set(cx, f2Y + f2H / 2, f2D / 2 + 0.14);
      palace.add(col);
    });

    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.0, 0.26), bronzeMat);
    plaqueFrame.position.set(0, f2Y + 1.25, f2D / 2 + 0.55);
    const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(4.35, 1.8), plaqueMat);
    plaqueFace.position.set(0, f2Y + 1.25, f2D / 2 + 0.7);
    palace.add(plaqueFrame, plaqueFace);

    const roof2 = createPalaceRoof(18.2, 10.8, 2.0, false);
    roof2.position.set(0, f2Y + f2H - 0.18, 0);
    palace.add(roof2);

    const f3Y = f2Y + f2H + 1.2;
    const neck3 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.4, 4.8), darkWoodMat);
    neck3.position.y = f3Y + 0.05;
    palace.add(neck3);

    const roof3 = createPalaceRoof(11.0, 6.8, 2.2, true);
    roof3.position.set(0, f3Y + 0.58, 0);
    palace.add(roof3);

    const emblemGroup = new THREE.Group();
    emblemGroup.position.set(0, f3Y + 1.32, 3.15);
    const frameDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.82, 0), bronzeMat);
    frameDiamond.scale.set(1, 1.15, 0.22);
    const jadeDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), jadeMat);
    jadeDiamond.scale.set(1, 1.15, 0.34);
    jadeDiamond.position.z = 0.08;
    emblemGroup.add(frameDiamond, jadeDiamond);
    palace.add(emblemGroup);

    for (const b of this.animatedBanners) {
      markNoMergeSubtree(b.group);
    }
    markNoMergeSubtree(this.leftDoorPivot);
    markNoMergeSubtree(this.rightDoorPivot);
    mergeStaticMeshesByMaterial(palace);
    scene.add(palace);
    scope.trackObject(palace, true);
    scope.addDisposer(() => {
      this.animatedBanners = [];
      this.lanternMatRef = null;
      this.warmWindowMatRef = null;
      this.lanternHaloMatRef = null;
      this.lanternGroundMatRef = null;
      this.leftDoorPivot = null;
      this.rightDoorPivot = null;
      this.doorLeafMeshes = [];
    });

    return palace;
  }

  public static setDoorOpen(open: boolean): void {
    if (this.isDoorOpen === open) return;
    this.isDoorOpen = open;
    this.autoCloseTimer = 0;
    for (let i = 0; i < this.doorLeafMeshes.length; i++) {
      this.doorLeafMeshes[i].userData.isPlayerObstacle = !this.isDoorOpen;
    }
  }

  public static toggleDoor(): boolean {
    this.setDoorOpen(!this.isDoorOpen);
    return this.isDoorOpen;
  }

  public static getDoorOpenState(): boolean {
    return this.isDoorOpen;
  }

  public static getDoorMeshes(): THREE.Object3D[] {
    return this.doorLeafMeshes;
  }

  public static isInsideInterior(playerPos: THREE.Vector3, cfg: DanDinhPalaceConfig = DAN_DINH_PALACE_CFG): boolean {
    const dx = playerPos.x - cfg.x;
    const dz = playerPos.z - cfg.z;
    const cos = Math.cos(cfg.rotY);
    const sin = Math.sin(cfg.rotY);
    const lx = (dx * cos - dz * sin) / cfg.scale;
    const lz = (dx * sin + dz * cos) / cfg.scale;
    return (
      Math.abs(lx) <= 10.2 &&
      lz >= -6.4 &&
      lz <= 6.8 &&
      playerPos.y >= cfg.y + 1.5 * cfg.scale &&
      playerPos.y <= cfg.y + 8.5 * cfg.scale
    );
  }

  public static isNearDoor(playerPos: THREE.Vector3, maxDist = 6.0, cfg: DanDinhPalaceConfig = DAN_DINH_PALACE_CFG): boolean {
    const dx = playerPos.x - cfg.x;
    const dz = playerPos.z - cfg.z;
    const cos = Math.cos(cfg.rotY);
    const sin = Math.sin(cfg.rotY);
    const lx = (dx * cos - dz * sin) / cfg.scale;
    const lz = (dx * sin + dz * cos) / cfg.scale;
    const doorLocalZ = 6.2;
    return Math.hypot(lx, lz - doorLocalZ) * cfg.scale <= maxDist && Math.abs(playerPos.y - (cfg.y + 2.16 * cfg.scale)) <= 3.5;
  }

  public static update(dt: number, elapsed: number, playerPos?: THREE.Vector3, nightFactor = 0): void {
    const nightGlow = updateLanternGlowMaterials(
      { haloMat: this.lanternHaloMatRef, groundMat: this.lanternGroundMatRef },
      nightFactor
    );
    if (this.lanternMatRef) {
      this.lanternMatRef.emissiveIntensity = nightGlow * 3.4;
    }
    if (this.warmWindowMatRef) {
      this.warmWindowMatRef.emissiveIntensity = nightGlow * 2.4;
    }

    for (let i = 0; i < this.animatedBanners.length; i++) {
      const b = this.animatedBanners[i];
      b.group.rotation.x = Math.sin(elapsed * 1.6 + b.phase) * 0.04;
    }

    if (playerPos) {
      const occupied = this.isNearDoor(playerPos, 6.0) || this.isInsideInterior(playerPos);
      if (occupied) {
        this.autoCloseTimer = 0;
        if (!this.isDoorOpen) {
          this.setDoorOpen(true);
        }
      } else if (this.isDoorOpen) {
        this.autoCloseTimer += dt;
        if (this.autoCloseTimer >= 1.5) {
          this.setDoorOpen(false);
        }
      }
    }

    const target = this.isDoorOpen ? 1 : 0;
    if (Math.abs(this.doorProgress - target) > 0.001) {
      const alpha = Math.min(1, dt * 6.5);
      this.doorProgress = THREE.MathUtils.lerp(this.doorProgress, target, alpha);
      const angle = this.doorProgress * (Math.PI * 0.52);
      if (this.leftDoorPivot) this.leftDoorPivot.rotation.y = angle;
      if (this.rightDoorPivot) this.rightDoorPivot.rotation.y = -angle;
    }
  }

  /**
   * Tính cao độ đi bộ trên nền đá, bậc thang & bệ chính điện của Tiên Cung tại Đan Đỉnh Điện.
   */
  public static getWalkableHeight(wx: number, wz: number, cfg: DanDinhPalaceConfig = DAN_DINH_PALACE_CFG): number {
    const dx = wx - cfg.x;
    const dz = wz - cfg.z;
    const cos = Math.cos(cfg.rotY);
    const sin = Math.sin(cfg.rotY);
    const lx = (dx * cos - dz * sin) / cfg.scale;
    const lz = (dx * sin + dz * cos) / cfg.scale;

    const baseHalfW = 14.6;
    const baseHalfD = 10.6;
    const deckY = 2.16;

    // Bệ chính điện bên trong (dais: z -5.95 -> -2.75, x -5.1 -> 5.1)
    if (Math.abs(lx) <= 5.1 && lz >= -5.95 && lz <= -2.75) {
      return cfg.y + (deckY + 0.08 + 0.82) * cfg.scale;
    }
    // Bậc thang lên bệ chính điện (z -2.75 -> -1.55)
    if (Math.abs(lx) <= 1.5 && lz >= -2.75 && lz <= -1.55) {
      const t = 1 - (lz - -2.75) / 1.2;
      return cfg.y + (deckY + 0.08 + 0.82 * Math.max(0, Math.min(1, t))) * cfg.scale;
    }

    // Nền sân & đại điện tầng 1
    if (Math.abs(lx) <= baseHalfW && Math.abs(lz) <= baseHalfD) {
      return cfg.y + deckY * cfg.scale;
    }

    // Cầu thang phía trước (+Z local: 10.6 -> 13.25)
    if (Math.abs(lx) <= 3.7 && lz >= baseHalfD && lz <= baseHalfD + 2.65) {
      const t = 1 - (lz - baseHalfD) / 2.65;
      return cfg.y + deckY * Math.max(0, Math.min(1, t)) * cfg.scale;
    }

    return -999;
  }
}
