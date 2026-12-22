import * as THREE from 'three';
import { markNoMergeSubtree, mergeStaticMeshesByMaterial } from '../spatial/StaticMeshBatcher.js';
import { ResourceScope } from '../../resources/ResourceScope.js';
import {
  createLanternGlowMaterials,
  createLanternGroundGlowGeometry,
  createLanternHaloGeometry,
  updateLanternGlowMaterials,
} from './StoneLanternBuilder.js';

export interface TavernShopConfig {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
}

// Đặt tại bãi cỏ Đông Bắc đảo Trung Tâm, mặt tiền hướng vào Quảng Trường Tụ Linh
export const TAVERN_SHOP_CFG: TavernShopConfig = {
  x: 14.5,
  y: 0.28,
  z: -7.5,
  rotY: Math.atan2(-14.5, 7.5),
  scale: 0.79,
};

const EPS = 0.004;

function createNoiseCanvas(
  size: number,
  baseRGB: [number, number, number],
  variance: number,
  mossAmount = 0.14,
  brickLines = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size * 8; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 4 + 1;
    const v = (Math.random() - 0.5) * variance;
    ctx.fillStyle = `rgba(${Math.max(0, baseRGB[0] + v)},${Math.max(0, baseRGB[1] + v)},${Math.max(0, baseRGB[2] + v)}, 0.34)`;
    ctx.fillRect(x, y, r, r);
  }

  if (brickLines) {
    ctx.strokeStyle = 'rgba(24, 26, 28, 0.5)';
    ctx.lineWidth = 1.8;
    const rowH = 16;
    for (let y = 0; y < size; y += rowH) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      const offset = (y / rowH) % 2 === 0 ? 0 : 16;
      for (let x = offset; x < size; x += 32) {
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
      const rad = Math.random() * 14 + 4;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, rad);
      grad.addColorStop(0, 'rgba(58, 78, 42, 0.42)');
      grad.addColorStop(1, 'rgba(58, 78, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas;
}

function createWoodTexture(
  baseRGB: [number, number, number],
  darkRGB: [number, number, number],
  lightRGB: [number, number, number],
  repeatX = 1,
  repeatY = 2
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
    ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]}, ${0.15 + Math.random() * 0.35})`;
    ctx.lineWidth = 0.8 + Math.random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const drift = (Math.random() - 0.5) * 10;
    ctx.bezierCurveTo(x + drift, size * 0.33, x - drift, size * 0.66, x + drift * 0.5, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoofTileTexture(): THREE.CanvasTexture {
  const size = 128;
  const colorCanvas = createNoiseCanvas(size, [42, 66, 65], 18, 0.1, false);
  const ctx = colorCanvas.getContext('2d')!;
  for (let x = 0; x < size; x += 8) {
    ctx.fillStyle = 'rgba(12, 20, 20, 0.58)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(98, 128, 122, 0.18)';
    ctx.fillRect(x + 2, 0, 3, size);
  }
  for (let y = 0; y < size; y += 10) {
    ctx.fillStyle = 'rgba(10, 14, 18, 0.45)';
    ctx.fillRect(0, y, size, 2);
  }
  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 2.2);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function createBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d8caa9';
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = '#5c442d';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 116, 180);
  ctx.fillStyle = '#1a1612';
  ctx.font = 'bold 88px "KaiTi", "STKaiti", "SimSun", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('酒', 64, 100);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAwningTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#274f75';
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = 'rgba(14, 28, 44, 0.25)';
    ctx.fillRect(x, 0, 2, 128);
  }
  ctx.strokeStyle = '#d4d8dc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 118);
  ctx.lineTo(256, 118);
  ctx.stroke();
  ctx.strokeStyle = '#e2e6ea';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(128, 62, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(110, 62);
  ctx.lineTo(146, 62);
  ctx.moveTo(128, 44);
  ctx.lineTo(128, 81);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 80);
  grad.addColorStop(0, '#f5c778');
  grad.addColorStop(1, '#b56e2b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#2e1b10';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 4; i++) {
    const p = i * 32;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(128, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tửu Quán & Cửa Hàng Cổ Trang trên đảo Trung Tâm (Quảng Trường Tụ Linh).
 * Có thể đi lên cầu thang vào bên trong, đóng/mở cửa chính và tự thu gần camera khi vào trong.
 */
export class TavernShopBuilder {
  private static bannerSwing: THREE.Group | null = null;
  private static lanternMatRef: THREE.MeshStandardMaterial | null = null;
  private static windowMatRef: THREE.MeshStandardMaterial | null = null;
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
    cfg: TavernShopConfig = TAVERN_SHOP_CFG
  ): THREE.Group {
    this.bannerSwing = null;
    this.isDoorOpen = false;
    this.doorProgress = 0;
    this.autoCloseTimer = 0;
    this.leftDoorPivot = null;
    this.rightDoorPivot = null;
    this.doorLeafMeshes = [];

    const tavern = new THREE.Group();
    tavern.name = 'center_tavern_shop';
    tavern.position.set(cfg.x, cfg.y, cfg.z);
    tavern.rotation.y = cfg.rotY;
    tavern.scale.setScalar(cfg.scale);

    // --- VẬT LIỆU NHẸ TỐI ƯU FPS ---
    const stoneTex = new THREE.CanvasTexture(createNoiseCanvas(128, [118, 114, 106], 30, 0.16, true));
    stoneTex.colorSpace = THREE.SRGBColorSpace;
    const stoneMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.94 }));

    const plasterTex = new THREE.CanvasTexture(createNoiseCanvas(128, [188, 174, 150], 24, 0.08, false));
    plasterTex.colorSpace = THREE.SRGBColorSpace;
    const plasterMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.92 }));

    const mainWoodTex = createWoodTexture([86, 56, 38], [42, 24, 14], [116, 82, 56], 1, 2);
    const darkWoodTex = createWoodTexture([56, 35, 23], [26, 14, 8], [78, 52, 34], 1, 2);
    const crateWoodTex = createWoodTexture([126, 94, 62], [72, 48, 28], [156, 122, 84], 1, 1);
    const floorWoodTex = createWoodTexture([96, 66, 44], [48, 30, 18], [122, 88, 60], 3, 3);

    const woodMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: mainWoodTex, roughness: 0.84, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    const darkWoodMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: darkWoodTex, roughness: 0.86, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    const roofUnderMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: darkWoodTex, roughness: 0.90, side: THREE.DoubleSide
    }));
    const counterWoodMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: mainWoodTex, roughness: 0.68, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    const crateWoodMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: crateWoodTex, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    const woodFloorMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: floorWoodTex, roughness: 0.82
    }));

    const ironMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x26282b, roughness: 0.55, metalness: 0.72 }));
    const goldMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xc29b48, roughness: 0.4, metalness: 0.75 }));
    const clayJarMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x8a4d2a, roughness: 0.6 }));
    const blueJarMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x324f6b, roughness: 0.38, metalness: 0.14 }));
    const whiteCeramicMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xdcdad2, roughness: 0.3, metalness: 0.08 }));
    const jadeCeramicMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x3b6e66, roughness: 0.3, metalness: 0.12 }));
    const redClothMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x8f2b22, roughness: 0.88 }));
    const paperMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xe6d6b8, roughness: 0.92 }));

    const roofMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: createRoofTileTexture(), roughness: 0.72, metalness: 0.14, side: THREE.DoubleSide
    }));
    const ridgeMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x8c8f8b, roughness: 0.86 }));
    const awningMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createAwningTexture(), roughness: 0.88, side: THREE.DoubleSide }));
    const bannerMat = scope.trackMaterial(new THREE.MeshStandardMaterial({ map: createBannerTexture(), roughness: 0.88, side: THREE.DoubleSide }));
    const winTex = createWindowTexture();
    const windowMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      map: winTex, emissive: 0xe88e35, emissiveMap: winTex, emissiveIntensity: 0, roughness: 0.55
    }));
    const glassViewMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      color: 0xcce0e3, transparent: true, opacity: 0.22, roughness: 0.14, side: THREE.DoubleSide, depthWrite: false
    }));
    const lanternMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      color: 0xffe09e, emissive: 0xff982a, emissiveIntensity: 0, roughness: 0.4
    }));
    const { haloMat: lanternHaloMat, groundMat: lanternGroundMat } = createLanternGlowMaterials(scope);
    const lanternHaloGeo = scope.trackGeometry(createLanternHaloGeometry(1.15));
    const lanternGroundGeo = scope.trackGeometry(createLanternGroundGlowGeometry(7.5));
    this.windowMatRef = windowMat;
    this.lanternMatRef = lanternMat;
    this.lanternHaloMatRef = lanternHaloMat;
    this.lanternGroundMatRef = lanternGroundMat;

    // --- A. NỀN MÓNG ĐÁ & CẦU THANG ---
    const baseW = 9.4, baseD = 7.4, baseH = 0.85;
    const deckY = baseH;

    const mainBase = new THREE.Mesh(new THREE.BoxGeometry(baseW, baseH, baseD), stoneMat);
    mainBase.position.y = baseH / 2;
    mainBase.userData.isWalkableGround = true;
    tavern.add(mainBase);

    const lowerPlinth = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.5, 0.25, baseD + 0.5), stoneMat);
    lowerPlinth.position.y = 0.125;
    lowerPlinth.userData.isWalkableGround = true;
    tavern.add(lowerPlinth);

    const rightCornerStone = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 1.15), stoneMat);
    rightCornerStone.position.set(4.15, deckY + 0.21 + EPS, 2.55);
    tavern.add(rightCornerStone);

    const stairW = 2.2;
    const stairSteps = 4;
    const stairRun = 1.4;
    for (let s = 0; s < stairSteps; s++) {
      const sh = baseH / stairSteps;
      const stepH = sh * (stairSteps - s);
      const step = new THREE.Mesh(new THREE.BoxGeometry(stairW, stepH, 0.36), stoneMat);
      step.position.set(0, stepH / 2, baseD / 2 + 0.18 + s * 0.34 + EPS);
      step.userData.isWalkableGround = true;
      step.userData.isPlayerObstacle = false;
      step.userData.isCameraCollider = false;
      tavern.add(step);
    }

    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(0, 0);
    cheekShape.lineTo(stairRun + 0.12, 0);
    cheekShape.lineTo(stairRun + 0.12, 0.22);
    cheekShape.lineTo(0.22, baseH);
    cheekShape.lineTo(0, baseH);
    cheekShape.closePath();

    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, { depth: 0.28, bevelEnabled: false });
    cheekGeo.rotateY(-Math.PI / 2);
    [-stairW / 2 - 0.02, stairW / 2 + 0.3].forEach(sx => {
      const cheek = new THREE.Mesh(cheekGeo, ridgeMat);
      cheek.position.set(sx, 0, baseD / 2 + EPS);
      cheek.userData.isWalkableGround = true;
      cheek.userData.isPlayerObstacle = false;
      cheek.userData.isCameraCollider = false;
      tavern.add(cheek);
    });

    const innerFloorH = 0.06;
    const innerFloor = new THREE.Mesh(new THREE.BoxGeometry(6.6, innerFloorH, 4.8), woodFloorMat);
    innerFloor.position.set(0, deckY + EPS + innerFloorH / 2, -0.2);
    innerFloor.userData.isWalkableGround = true;
    innerFloor.userData.isPlayerObstacle = false;
    tavern.add(innerFloor);
    const innerSurfaceY = deckY + EPS + innerFloorH;

    // --- B. TƯỜNG RỖNG 4 MẶT & CỬA 2 CÁNH ---
    const bodyW = 6.8, bodyD = 5.0, bodyH = 3.2;
    const wallT = 0.2;

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, wallT), plasterMat);
    backWall.position.set(0, deckY + bodyH / 2, -2.7);
    tavern.add(backWall);

    [-3.4, 3.4].forEach(wx => {
      const windowZ = -0.2, windowY = deckY + 1.75, windowW = 1.4, windowH = 1.35;
      const bottomH = windowY - windowH / 2 - deckY;
      const bottomWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, bottomH, bodyD), plasterMat);
      bottomWall.position.set(wx, deckY + bottomH / 2, -0.2);

      const topH = deckY + bodyH - (windowY + windowH / 2);
      const topWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, topH, bodyD), plasterMat);
      topWall.position.set(wx, windowY + windowH / 2 + topH / 2, -0.2);

      const backSeg = (windowZ - windowW / 2) - (-2.7);
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, windowH, backSeg), plasterMat);
      leftWall.position.set(wx, windowY, -2.7 + backSeg / 2);

      const frontSeg = 2.3 - (windowZ + windowW / 2);
      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, windowH, frontSeg), plasterMat);
      rightWall.position.set(wx, windowY, windowZ + windowW / 2 + frontSeg / 2);
      tavern.add(bottomWall, topWall, leftWall, rightWall);
    });

    const doorW = 1.7, doorH = 2.4;
    const sideFrontW = (bodyW - doorW) / 2;
    [-doorW / 2 - sideFrontW / 2, doorW / 2 + sideFrontW / 2].forEach(fx => {
      const fwW = 1.15, fwH = 1.15, fwY = deckY + 1.65;
      const colW = (sideFrontW - fwW) / 2;

      const leftP = new THREE.Mesh(new THREE.BoxGeometry(colW, bodyH, wallT), plasterMat);
      leftP.position.set(fx - fwW / 2 - colW / 2, deckY + bodyH / 2, 2.3);

      const rightP = new THREE.Mesh(new THREE.BoxGeometry(colW, bodyH, wallT), plasterMat);
      rightP.position.set(fx + fwW / 2 + colW / 2, deckY + bodyH / 2, 2.3);

      const lowH = fwY - fwH / 2 - deckY;
      const lowP = new THREE.Mesh(new THREE.BoxGeometry(fwW, lowH, wallT), plasterMat);
      lowP.position.set(fx, deckY + lowH / 2, 2.3);

      const upH = deckY + bodyH - (fwY + fwH / 2);
      const upP = new THREE.Mesh(new THREE.BoxGeometry(fwW, upH, wallT), plasterMat);
      upP.position.set(fx, fwY + fwH / 2 + upH / 2, 2.3);
      tavern.add(leftP, rightP, lowP, upP);
    });

    const lintelWall = new THREE.Mesh(new THREE.BoxGeometry(doorW, bodyH - doorH, wallT), plasterMat);
    lintelWall.position.set(0, deckY + doorH + (bodyH - doorH) / 2, 2.3);
    const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.24, 0.14, 0.26), darkWoodMat);
    doorFrameTop.position.set(0, deckY + doorH, 2.3);
    tavern.add(lintelWall, doorFrameTop);

    const leftDoorPivot = new THREE.Group();
    leftDoorPivot.position.set(-doorW / 2 + EPS, deckY, 2.3);
    const rightDoorPivot = new THREE.Group();
    rightDoorPivot.position.set(doorW / 2 - EPS, deckY, 2.3);

    const buildDoorLeaf = (isLeft: boolean) => {
      const leafW = doorW / 2 - 0.025;
      const g = new THREE.Group();
      const offsetX = isLeft ? leafW / 2 : -leafW / 2;
      const leafH = doorH - 0.12;

      const panel = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.08), darkWoodMat);
      panel.position.set(offsetX, 0.075 + leafH / 2, 0);
      panel.userData.isTavernDoor = true;
      panel.userData.isPlayerObstacle = true;
      panel.userData.isCameraCollider = false;
      this.doorLeafMeshes.push(panel);
      g.add(panel);

      const handleX = isLeft ? leafW - 0.14 : -leafW + 0.14;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 5, 10), goldMat);
      handle.position.set(handleX, 1.15, 0.055);
      handle.userData.isPlayerObstacle = false;
      handle.userData.isCameraCollider = false;
      g.add(handle);
      return g;
    };
    leftDoorPivot.add(buildDoorLeaf(true));
    rightDoorPivot.add(buildDoorLeaf(false));
    this.leftDoorPivot = leftDoorPivot;
    this.rightDoorPivot = rightDoorPivot;
    tavern.add(leftDoorPivot, rightDoorPivot);

    const cols: [number, number][] = [
      [-3.4, 2.3], [-doorW / 2 - 0.08, 2.3], [doorW / 2 + 0.08, 2.3], [3.4, 2.3],
      [-3.4, -2.7], [-1.2, -2.7], [1.2, -2.7], [3.4, -2.7],
      [-3.4, 3.35], [3.4, 3.35]
    ];
    cols.forEach(([cx, cz]) => {
      const colH = bodyH - 0.12;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, colH, 0.24), woodMat);
      col.position.set(cx, deckY + colH / 2, cz);
      tavern.add(col);
    });

    const beamF = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.35, 0.24, 0.28), darkWoodMat);
    beamF.position.set(0, deckY + bodyH - 0.1, 2.3);
    const beamB = beamF.clone();
    beamB.position.z = -2.7;
    tavern.add(beamF, beamB);
    [-3.4, 3.4].forEach(bx => {
      const beamS = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, bodyD + 1.35), darkWoodMat);
      beamS.position.set(bx, deckY + bodyH - 0.1, 0.32);
      tavern.add(beamS);
    });

    const porchBeam = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.35, 0.22, 0.26), darkWoodMat);
    porchBeam.position.set(0, deckY + bodyH - 0.22, 3.35);
    tavern.add(porchBeam);

    const createWindow = (x: number, y: number, z: number, rotY = 0, w = 1.3, h = 1.3) => {
      const winGroup = new THREE.Group();
      winGroup.position.set(x, y, z);
      winGroup.rotation.y = rotY;
      const frameT = 0.065;
      const frameD = wallT + 0.04;

      const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - frameT * 2, h - frameT * 2), glassViewMat);
      glass.renderOrder = 10;
      winGroup.add(glass);

      const framePieces: [number, number, number, number][] = [
        [w - EPS * 2, frameT, 0, h / 2 - frameT / 2 - EPS],
        [w - EPS * 2, frameT, 0, -h / 2 + frameT / 2 + EPS],
        [frameT, h - frameT * 2 - EPS * 2, -w / 2 + frameT / 2 + EPS, 0],
        [frameT, h - frameT * 2 - EPS * 2, w / 2 - frameT / 2 - EPS, 0]
      ];
      framePieces.forEach(([fw, fh, fx, fy]) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, frameD), darkWoodMat);
        frame.position.set(fx, fy, 0);
        winGroup.add(frame);
      });

      const innerW = w - frameT * 2;
      const innerH = h - frameT * 2;
      [-0.33, 0, 0.33].forEach(nx => {
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.022, innerH, 0.045), darkWoodMat);
        vBar.position.set(innerW * nx, 0, 0);
        winGroup.add(vBar);
      });
      [-0.33, 0, 0.33].forEach(ny => {
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.022, 0.045), darkWoodMat);
        hBar.position.set(0, innerH * ny, 0);
        winGroup.add(hBar);
      });

      const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.07, frameD + 0.08), woodMat);
      sill.position.set(0, -h / 2 - 0.035 - EPS, 0.02);
      winGroup.add(sill);
      tavern.add(winGroup);
    };

    createWindow(-2.125, deckY + 1.65, 2.3, 0, 1.15, 1.15);
    createWindow(2.125, deckY + 1.65, 2.3, 0, 1.15, 1.15);
    createWindow(-3.4, deckY + 1.75, -0.2, Math.PI / 2, 1.4, 1.35);
    createWindow(3.4, deckY + 1.75, -0.2, Math.PI / 2, 1.4, 1.35);

    // --- C. NỘI THẤT BÊN TRONG: QUẦY THANH TOÁN & KỆ ĐỒ ---
    const interior = new THREE.Group();
    interior.position.set(0, innerSurfaceY + EPS, 0);
    tavern.add(interior);

    const counterGroup = new THREE.Group();
    counterGroup.position.set(1.85, 0, -0.6);

    const counterMain = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 0.72), counterWoodMat);
    counterMain.position.set(0, 0.475, 0);
    counterMain.userData.isCameraCollider = false;
    counterGroup.add(counterMain);

    const counterTopY = 0.95 + EPS + 0.035;
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.07, 0.8), darkWoodMat);
    counterTop.position.set(0, counterTopY, 0);
    counterTop.userData.isCameraCollider = false;
    counterGroup.add(counterTop);
    const counterSurfaceY = counterTopY + 0.035 + EPS;

    const counterSide = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.95, 1.2), counterWoodMat);
    counterSide.position.set(-0.72, 0.475, -0.96 - EPS);
    counterSide.userData.isCameraCollider = false;
    counterGroup.add(counterSide);

    const abacus = new THREE.Group();
    abacus.position.set(-0.35, counterSurfaceY + 0.02, 0.08);
    abacus.rotation.y = 0.25;
    abacus.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.24), darkWoodMat));
    for (let i = -3; i <= 3; i++) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.022, 5, 5), goldMat);
      bead.position.set(i * 0.05, 0.025, (i % 2) * 0.04);
      abacus.add(bead);
    }
    counterGroup.add(abacus);

    const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.4), paperMat);
    ledger.position.set(0.28, counterSurfaceY + 0.0175, 0.06);
    ledger.rotation.y = -0.15;
    const brushPot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.16, 8), jadeCeramicMat);
    brushPot.position.set(0.68, counterSurfaceY + 0.08, -0.12);
    const cashBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.26), darkWoodMat);
    cashBox.position.set(-0.72, 0.95 + 0.11 + EPS, -0.75);
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), goldMat);
    lockPlate.position.set(-0.72, 0.95 + 0.13 + EPS, -0.61);
    counterGroup.add(ledger, brushPot, cashBox, lockPlate);
    interior.add(counterGroup);

    const createShelfUnit = (x: number, z: number, rotY: number, width = 2.2) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      const h = 2.05, d = 0.52;

      [-width / 2 + 0.06, width / 2 - 0.06].forEach(sx => {
        [-d / 2 + 0.05, d / 2 - 0.05].forEach(sz => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, h, 0.065), darkWoodMat);
          post.position.set(sx, h / 2, sz);
          post.userData.isCameraCollider = false;
          g.add(post);
        });
      });

      [0.35, 1.05, 1.75].forEach((sy, tier) => {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.055, d), woodMat);
        plank.position.y = sy;
        plank.userData.isCameraCollider = false;
        g.add(plank);
        const topY = sy + 0.0275 + EPS;

        if (tier === 0) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.36), crateWoodMat);
          box.position.set(-width * 0.28, topY + 0.17, 0);
          const pot = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), clayJarMat);
          pot.position.set(width * 0.24, topY + 0.19, 0);
          g.add(box, pot);
        } else if (tier === 1) {
          for (let b = 0; b < 4; b++) {
            const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.055, 8), whiteCeramicMat);
            bowl.position.set(-width * 0.3, topY + 0.0275 + b * 0.052, 0);
            g.add(bowl);
          }
          const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), jadeCeramicMat);
          teapot.scale.set(1, 0.85, 1);
          teapot.position.set(0.05, topY + 0.095, 0);
          const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.03, 8), whiteCeramicMat);
          plate.position.set(width * 0.3, topY + 0.015, 0);
          g.add(teapot, plate);
        } else {
          const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.36, 8), blueJarMat);
          vase.position.set(-width * 0.26, topY + 0.18, 0);
          g.add(vase);
          [0.05, 0.35, 0.62].forEach((ox, idx) => {
            const spice = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.15, 8), idx === 1 ? whiteCeramicMat : clayJarMat);
            spice.position.set(ox, topY + 0.075, 0);
            g.add(spice);
          });
        }
      });
      interior.add(g);
    };

    createShelfUnit(-2.95, -0.35, Math.PI / 2, 2.4);
    createShelfUnit(-1.15, -2.25, 0, 2.1);

    const innerCord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 4), darkWoodMat);
    innerCord.position.set(0, 2.85, -0.2);
    innerCord.userData.isCameraCollider = false;
    innerCord.userData.isPlayerObstacle = false;
    const innerLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.42, 6), lanternMat);
    innerLamp.position.set(0, 2.45, -0.2);
    innerLamp.userData.isCameraCollider = false;
    innerLamp.userData.isPlayerObstacle = false;
    interior.add(innerCord, innerLamp);

    // --- D. TẦNG GÁC MÁI & HỆ MÁI NGÓI 2 TẦNG ---
    const atticW = 4.8, atticD = 3.2, atticH = 2.0;
    const atticBaseY = deckY + bodyH - 0.1;

    const atticBox = new THREE.Mesh(new THREE.BoxGeometry(atticW, atticH, atticD), plasterMat);
    atticBox.position.set(0, atticBaseY + atticH / 2, -0.2);
    tavern.add(atticBox);

    [[-2.4, 1.4], [2.4, 1.4], [-2.4, -1.8], [2.4, -1.8], [0, 1.4], [0, -1.8]].forEach(([ax, az]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, atticH, 0.2), woodMat);
      p.position.set(ax, atticBaseY + atticH / 2, az);
      tavern.add(p);
    });
    const atticBeam = new THREE.Mesh(new THREE.BoxGeometry(atticW + 0.24, 0.18, atticD + 0.24), darkWoodMat);
    atticBeam.position.set(0, atticBaseY + atticH - 0.08, -0.2);
    tavern.add(atticBeam);

    const createCurvedRoofFace = (
      b1: THREE.Vector3,
      b2: THREE.Vector3,
      t1: THREE.Vector3,
      t2: THREE.Vector3,
      segU = 6,
      segV = 4,
      sag = 0.26
    ) => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let v = 0; v <= segV; v++) {
        const tv = v / segV;
        const curveY = Math.pow(tv, 1.45);
        for (let u = 0; u <= segU; u++) {
          const tu = u / segU;
          const x = THREE.MathUtils.lerp(THREE.MathUtils.lerp(b1.x, b2.x, tu), THREE.MathUtils.lerp(t1.x, t2.x, tu), tv);
          const z = THREE.MathUtils.lerp(THREE.MathUtils.lerp(b1.z, b2.z, tu), THREE.MathUtils.lerp(t1.z, t2.z, tu), tv);
          const cornerLift = Math.pow(Math.abs(tu - 0.5) * 2, 3) * (1 - tv) * sag;
          const y = THREE.MathUtils.lerp(b1.y, t1.y, curveY) + cornerLift;
          positions.push(x, y, z);
          uvs.push(tu * 2.4, tv * 1.4);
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

    const createTierRoof = (width: number, depth: number, height: number, sag = 0.26) => {
      const group = new THREE.Group();

      const soffit = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.72, 0.14, depth * 0.72),
        roofUnderMat
      );
      soffit.position.y = -0.12;
      group.add(soffit);

      const bCount = Math.floor(width / 0.9);
      const bGeo = new THREE.BoxGeometry(0.12, 0.18, 0.28);
      for (let i = 0; i < bCount; i++) {
        const bx = -width * 0.40 + (i / Math.max(1, bCount - 1)) * (width * 0.80);
        [depth * 0.40, -depth * 0.40].forEach(bz => {
          const br = new THREE.Mesh(bGeo, woodMat);
          br.position.set(bx, -0.14, bz);
          group.add(br);
        });
      }

      const topW = Math.max(1.2, width - depth * 0.55);
      const topD = 0.26;
      const hw = width / 2, hd = depth / 2, htw = topW / 2, htd = topD / 2;
      const bFL = new THREE.Vector3(-hw, 0, hd), bFR = new THREE.Vector3(hw, 0, hd);
      const bBR = new THREE.Vector3(hw, 0, -hd), bBL = new THREE.Vector3(-hw, 0, -hd);
      const tFL = new THREE.Vector3(-htw, height, htd), tFR = new THREE.Vector3(htw, height, htd);
      const tBR = new THREE.Vector3(htw, height, -htd), tBL = new THREE.Vector3(-htw, height, -htd);

      const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
        [bFL, bFR, tFL, tFR],
        [bFR, bBR, tFR, tBR],
        [bBR, bBL, tBR, tBL],
        [bBL, bFL, tBL, tFL]
      ];

      faces.forEach(pts => {
        const mesh = new THREE.Mesh(createCurvedRoofFace(pts[0], pts[1], pts[2], pts[3], 6, 4, sag), roofMat);
        group.add(mesh);
        const underPts = pts.map(p => new THREE.Vector3(p.x * 0.99, p.y - 0.12, p.z * 0.99));
        group.add(new THREE.Mesh(createCurvedRoofFace(underPts[0], underPts[1], underPts[2], underPts[3], 6, 4, sag), roofUnderMat));
      });

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.22, 0.24, 0.3), ridgeMat);
      ridge.position.y = height + 0.06;
      group.add(ridge);

      [-htw - 0.06, htw + 0.06].forEach(rx => {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 0.32), ridgeMat);
        cap.position.set(rx, height + 0.2, 0);
        group.add(cap);
      });

      const cornerRidges: [[number, number, number], [number, number, number], [number, number, number]][] = [
        [[-htw, height, htd], [-hw, sag, hd], [-hw - 0.22, sag + 0.26, hd + 0.18]],
        [[htw, height, htd], [hw, sag, hd], [hw + 0.22, sag + 0.26, hd + 0.18]],
        [[-htw, height, -htd], [-hw, sag, -hd], [-hw - 0.22, sag + 0.26, -hd - 0.18]],
        [[htw, height, -htd], [hw, sag, -hd], [hw + 0.22, sag + 0.26, -hd - 0.18]]
      ];
      cornerRidges.forEach(([p1, p2, p3]) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(...p1),
          new THREE.Vector3((p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.42, (p1[2] + p2[2]) * 0.5),
          new THREE.Vector3(...p2),
          new THREE.Vector3(...p3)
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.1, 5, false), ridgeMat));
      });

      return group;
    };

    const lowerRoof = createTierRoof(9.3, 7.6, 1.4, 0.26);
    lowerRoof.position.set(0, deckY + bodyH - 0.1, 0.15);
    tavern.add(lowerRoof);

    const upperRoof = createTierRoof(6.6, 4.8, 1.45, 0.26);
    upperRoof.position.set(0, atticBaseY + atticH - 0.12, -0.2);
    tavern.add(upperRoof);

    // --- E. MÁI HIÊN VẢI XANH ---
    const awningMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.75), awningMat);
    awningMesh.position.set(0, deckY + 2.55, 3.25);
    awningMesh.rotation.x = -Math.PI / 2 + 0.42;
    awningMesh.userData.isPlayerObstacle = false;
    awningMesh.userData.isCameraCollider = false;
    const awningRod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 6.8, 6), darkWoodMat);
    awningRod.rotation.z = Math.PI / 2;
    awningRod.position.set(0, deckY + 2.2, 4.02);
    awningRod.userData.isPlayerObstacle = false;
    awningRod.userData.isCameraCollider = false;
    tavern.add(awningMesh, awningRod);

    [-3.4, 3.4].forEach(ax => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.78), darkWoodMat);
      arm.position.set(ax, deckY + 2.2, 3.68);
      arm.userData.isPlayerObstacle = false;
      arm.userData.isCameraCollider = false;
      tavern.add(arm);
    });

    // --- F. CỜ HIỆU CHỮ "酒" ---
    const flagColX = 3.4, flagColZ = 3.35, flagMountY = deckY + 2.48;
    const flagCollar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.3), ironMat);
    flagCollar.position.set(flagColX, flagMountY, flagColZ);
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.65, 6), darkWoodMat);
    flagPole.rotation.z = Math.PI / 2;
    flagPole.position.set(flagColX + 0.82, flagMountY, flagColZ);
    const flagBrace = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.07, 0.07), darkWoodMat);
    flagBrace.position.set(flagColX + 0.32, flagMountY - 0.28, flagColZ);
    flagBrace.rotation.z = 0.72;
    tavern.add(flagCollar, flagPole, flagBrace);

    const bannerSwing = new THREE.Group();
    bannerSwing.position.set(flagColX + 0.95, flagMountY - 0.04, flagColZ);
    const topDowel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.16, 6), darkWoodMat);
    topDowel.rotation.z = Math.PI / 2;
    topDowel.position.y = -0.14;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.48), bannerMat);
    cloth.position.y = -0.88;
    cloth.userData.isPlayerObstacle = false;
    cloth.userData.isCameraCollider = false;
    const botDowel = topDowel.clone();
    botDowel.position.y = -1.62;
    bannerSwing.add(topDowel, cloth, botDowel);
    this.bannerSwing = bannerSwing;
    tavern.add(bannerSwing);

    // --- G. ĐÈN LỒNG ---
    const createColumnLantern = (colX: number, colZ: number, dirX: number, dirZ: number, mountY: number) => {
      const g = new THREE.Group();
      const armLen = 0.62;
      const tipX = colX + dirX * armLen;
      const tipZ = colZ + dirZ * armLen;
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.28), ironMat);
      mount.position.set(colX, mountY, colZ);
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(dirX !== 0 ? armLen : 0.08, 0.08, dirZ !== 0 ? armLen : 0.08),
        darkWoodMat
      );
      arm.position.set(colX + dirX * (armLen / 2), mountY, colZ + dirZ * (armLen / 2));
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 4), ironMat);
      cord.position.set(tipX, mountY - 0.12, tipZ);
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.36), darkWoodMat);
      frameTop.position.set(tipX, mountY - 0.24, tipZ);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.38, 0.26), lanternMat);
      lamp.position.set(tipX, mountY - 0.45, tipZ);
      const frameBot = frameTop.clone();
      frameBot.position.set(tipX, mountY - 0.66, tipZ);
      const halo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
      halo.position.set(tipX, mountY - 0.45, tipZ);
      halo.userData.isCameraCollider = false;
      halo.userData.isPlayerObstacle = false;
      const gGlow = new THREE.Mesh(lanternGroundGeo, lanternGroundMat);
      gGlow.position.set(tipX, deckY + 0.04, tipZ);
      gGlow.userData.isCameraCollider = false;
      gGlow.userData.isPlayerObstacle = false;
      g.add(mount, arm, cord, frameTop, lamp, frameBot, halo, gGlow);
      tavern.add(g);
    };

    createColumnLantern(-3.4, 3.35, -1, 0, deckY + 2.65);
    createColumnLantern(3.4, 3.35, 0, 1, deckY + 2.65);
    createColumnLantern(-3.4, -2.7, -1, 0, deckY + 2.55);
    createColumnLantern(3.4, -2.7, 1, 0, deckY + 2.55);

    // --- H. ĐẠO CỤ NGOÀI TRỜI ---
    const createWineJar = (x: number, y: number, z: number, scale = 1, isBlue = false) => {
      const g = new THREE.Group();
      g.position.set(x, y + EPS, z);
      g.scale.setScalar(scale);
      const mat = isBlue ? blueJarMat : clayJarMat;
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat);
      body.scale.set(1, 1.15, 1);
      body.position.y = 0.23;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 8), mat);
      neck.position.y = 0.48;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.07, 8), redClothMat);
      lid.position.y = 0.56;
      g.add(body, neck, lid);
      tavern.add(g);
    };

    const createCrate = (x: number, y: number, z: number, w = 0.7, h = 0.55, d = 0.65) => {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crateWoodMat);
      crate.position.set(x, y + h / 2 + EPS, z);
      tavern.add(crate);
    };

    const createStallTable = (x: number, z: number, w = 1.5) => {
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 0.78), woodMat);
      top.position.set(x, deckY + 0.92 + EPS, z);
      tavern.add(top);
      [-w / 2 + 0.1, w / 2 - 0.1].forEach(dx => {
        [-0.28, 0.28].forEach(dz => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.92, 0.09), darkWoodMat);
          leg.position.set(x + dx, deckY + 0.46 + EPS, z + dz);
          tavern.add(leg);
        });
      });
    };
    createStallTable(-2.25, 3.05, 1.55);
    createStallTable(2.25, 3.05, 1.25);

    const tableTopSurfaceY = deckY + 0.97 + EPS;
    createWineJar(-2.72, tableTopSurfaceY, 3.05, 0.95, false);
    createWineJar(-2.22, tableTopSurfaceY, 2.95, 0.8, false);
    createWineJar(-1.75, tableTopSurfaceY, 3.12, 0.72, true);
    createWineJar(2.25, tableTopSurfaceY, 3.05, 0.95, true);

    createCrate(-2.25, deckY, 3.05, 0.72, 0.52, 0.52);
    createCrate(2.25, deckY, 3.05, 0.66, 0.52, 0.52);
    createCrate(-4.1, deckY, 2.55, 0.72, 0.52, 0.72);
    createWineJar(-4.1, deckY + 0.52 + EPS, 2.55, 1.05, true);

    const barrelGroup = new THREE.Group();
    barrelGroup.position.set(-4.15, deckY + 0.58 + EPS, -0.8);
    const barrelBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.16, 10), woodMat);
    barrelBody.scale.set(1.12, 1, 1.12);
    barrelGroup.add(barrelBody);
    [-0.36, 0.36].forEach(hy => {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.032, 5, 12), ironMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hy;
      barrelGroup.add(hoop);
    });
    tavern.add(barrelGroup);

    createCrate(-1.85, deckY, -3.28, 0.68, 0.48, 0.52);
    createWineJar(1.75, deckY, -3.28, 0.88, false);
    createWineJar(2.42, deckY, -3.22, 0.72, true);
    createCrate(4.15, deckY, -1.65, 0.65, 0.48, 0.65);
    createWineJar(4.15, deckY + 0.48 + EPS, -1.65, 0.82, true);

    markNoMergeSubtree(this.bannerSwing);
    markNoMergeSubtree(this.leftDoorPivot);
    markNoMergeSubtree(this.rightDoorPivot);
    mergeStaticMeshesByMaterial(tavern);
    scene.add(tavern);
    scope.trackObject(tavern, true);
    scope.addDisposer(() => {
      this.bannerSwing = null;
      this.lanternMatRef = null;
      this.windowMatRef = null;
      this.lanternHaloMatRef = null;
      this.lanternGroundMatRef = null;
      this.leftDoorPivot = null;
      this.rightDoorPivot = null;
      this.doorLeafMeshes = [];
    });

    return tavern;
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

  public static isNearDoor(playerPos: THREE.Vector3, maxDist = 4.5, cfg: TavernShopConfig = TAVERN_SHOP_CFG): boolean {
    const dx = playerPos.x - cfg.x;
    const dz = playerPos.z - cfg.z;
    const cos = Math.cos(cfg.rotY);
    const sin = Math.sin(cfg.rotY);
    const lx = (dx * cos - dz * sin) / cfg.scale;
    const lz = (dx * sin + dz * cos) / cfg.scale;
    return Math.hypot(lx, lz - 2.3) * cfg.scale <= maxDist && Math.abs(playerPos.y - (cfg.y + 0.85 * cfg.scale)) <= 2.8;
  }

  public static isInsideInterior(playerPos: THREE.Vector3, cfg: TavernShopConfig = TAVERN_SHOP_CFG): boolean {
    const dx = playerPos.x - cfg.x;
    const dz = playerPos.z - cfg.z;
    const cos = Math.cos(cfg.rotY);
    const sin = Math.sin(cfg.rotY);
    const lx = (dx * cos - dz * sin) / cfg.scale;
    const lz = (dx * sin + dz * cos) / cfg.scale;
    return (
      Math.abs(lx) <= 3.5 &&
      lz >= -2.7 &&
      lz <= 2.6 &&
      playerPos.y >= cfg.y + 0.5 * cfg.scale &&
      playerPos.y <= cfg.y + 5.2 * cfg.scale
    );
  }

  public static update(dt: number, elapsed: number, playerPos?: THREE.Vector3, nightFactor = 0): void {
    const nightGlow = updateLanternGlowMaterials(
      { haloMat: this.lanternHaloMatRef, groundMat: this.lanternGroundMatRef },
      nightFactor
    );
    if (this.lanternMatRef) {
      this.lanternMatRef.emissiveIntensity = nightGlow * 3.4;
    }
    if (this.windowMatRef) {
      this.windowMatRef.emissiveIntensity = nightGlow * 2.4;
    }
    if (this.bannerSwing) {
      this.bannerSwing.rotation.x = Math.sin(elapsed * 2.2) * 0.06;
    }
    if (playerPos) {
      const occupied = this.isNearDoor(playerPos, 4.5) || this.isInsideInterior(playerPos);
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
      const angle = this.doorProgress * (Math.PI * 0.56);
      if (this.leftDoorPivot) this.leftDoorPivot.rotation.y = angle;
      if (this.rightDoorPivot) this.rightDoorPivot.rotation.y = -angle;
    }
  }

  public static getWalkableHeight(wx: number, wz: number, cfg: TavernShopConfig = TAVERN_SHOP_CFG): number {
    const dx = wx - cfg.x;
    const dz = wz - cfg.z;
    const cos = Math.cos(cfg.rotY);
    const sin = Math.sin(cfg.rotY);
    const lx = (dx * cos - dz * sin) / cfg.scale;
    const lz = (dx * sin + dz * cos) / cfg.scale;

    const baseHalfW = 4.7;
    const baseHalfD = 3.7;
    const deckY = 0.85;

    // Sàn gỗ bên trong quán (x -3.3..3.3, z -2.6..2.2)
    if (Math.abs(lx) <= 3.3 && lz >= -2.6 && lz <= 2.2) {
      return cfg.y + (deckY + 0.064) * cfg.scale;
    }

    // Nền đá hiên & xung quanh quán
    if (Math.abs(lx) <= baseHalfW && Math.abs(lz) <= baseHalfD) {
      return cfg.y + deckY * cfg.scale;
    }

    // Cầu thang phía trước (+Z local: 3.7 -> 5.2)
    if (Math.abs(lx) <= 1.15 && lz >= baseHalfD && lz <= baseHalfD + 1.5) {
      const t = 1 - (lz - baseHalfD) / 1.5;
      return cfg.y + deckY * Math.max(0, Math.min(1, t)) * cfg.scale;
    }

    return -999;
  }
}
