import * as THREE from 'three';
import { ISLANDS, BRIDGES, CHESTS_CONFIG, WALKABLE_ROADS, getWalkableSurfaceHeight } from '../data/archipelagoData.js';
import { ArchitectureBuilder, MOUNTAIN_CLUSTERS } from './ArchitectureBuilder.js';
import { ProceduralTextures } from './ProceduralTextures.js';
import { ProceduralTerrainAdapter } from './ProceduralTerrainAdapter.js';
import { TeaPavilionBuilder } from '../world/buildings/TeaPavilionBuilder.js';
import { DanDinhPalaceBuilder } from '../world/buildings/DanDinhPalaceBuilder.js';
import {
  isInsideDanDinhMountainOrTrail,
  isInsideEastPagodaMountain,
  isInsideNorthPalaceMountain,
  sampleDanDinhMountainMeshHeight,
  sampleDanDinhTrail,
  DAN_DINH_TRAIL_HALF_WIDTH,
} from '../data/danDinhMountain.js';
import { TavernShopBuilder } from '../world/buildings/TavernShopBuilder.js';

export interface CloudItem {
  x: number;
  y: number;
  z: number;
  s: number;
  rotY: number;
  speed: number;
  phase: number;
}

// =========================================================================
// THUẬT TOÁN TẠO CÂY 3D TIÊN HIỆP PROCEDURAL (Canvas Bark & Leaf Textures, Crossed Leaf Planes)
// =========================================================================

// --- 1. Bộ sinh số ngẫu nhiên theo Seed ---
function createRNG(seed = 12345) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// --- 2. Texture vỏ cây & lá (tự vẽ bằng Canvas, tái sử dụng chung cho mọi cây) ---
let sharedBarkMat: THREE.MeshStandardMaterial | null = null;
let sharedLeafMat: THREE.MeshStandardMaterial | null = null;
let sharedPeachMat: THREE.MeshStandardMaterial | null = null;
const leafGeoCache = new Map<number, THREE.BufferGeometry>();
const leafWindUniform = { value: 0 };

function applyLeafWindShader(mat: THREE.MeshStandardMaterial, isPeach: boolean): void {
  mat.customProgramCacheKey = () => (isPeach ? 'tree-leaf-wind-peach-v2' : 'tree-leaf-wind-green-v2');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLeafWindTime = leafWindUniform;
    shader.vertexShader = `uniform float uLeafWindTime;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        mat4 leafWorldMat = modelMatrix * instanceMatrix;
        vec3 leafWorldPos = (leafWorldMat * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 instLocalPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        mat4 leafWorldMat = modelMatrix;
        vec3 leafWorldPos = (leafWorldMat * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 instLocalPos = vec3(0.0);
      #endif
      // Đồng bộ hướng gió 32° và nhịp sóng với hệ thống cỏ Stylized Grass
      vec2 windDir = vec2(0.848048, 0.529919);
      vec2 windPerp = vec2(-windDir.y, windDir.x);
      float primaryWave = sin(dot(leafWorldPos.xz, windDir) * 0.34 + uLeafWindTime * 1.25);
      float secondaryWave = sin(dot(leafWorldPos.xz, windPerp) * 0.58 + uLeafWindTime * 0.91) * 0.22;
      float heightFactor = clamp(instLocalPos.y * 0.16, 0.35, 1.25);
      float tipFactor = clamp(uv.y, 0.15, 1.0);
      vec3 worldWindDisp = vec3(windDir.x, 0.0, windDir.y) * ((primaryWave + secondaryWave) * 0.13 + 0.025) * heightFactor * tipFactor;
      vec3 wAxisX = vec3(leafWorldMat[0]);
      vec3 wAxisY = vec3(leafWorldMat[1]);
      vec3 wAxisZ = vec3(leafWorldMat[2]);
      transformed += vec3(
        dot(worldWindDisp, wAxisX) / max(dot(wAxisX, wAxisX), 0.00001),
        dot(worldWindDisp, wAxisY) / max(dot(wAxisY, wAxisY), 0.00001),
        dot(worldWindDisp, wAxisZ) / max(dot(wAxisZ, wAxisZ), 0.00001)
      );`
    );
  };
}

function getBarkMaterial(): THREE.MeshStandardMaterial {
  if (sharedBarkMat) return sharedBarkMat;
  const canvas = document.createElement('canvas');
  const bump = document.createElement('canvas');
  canvas.width = bump.width = 256;
  canvas.height = bump.height = 256;
  const ctx = canvas.getContext('2d')!;
  const btx = bump.getContext('2d')!;

  ctx.fillStyle = '#4c3828';
  ctx.fillRect(0, 0, 256, 256);
  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 1 + Math.random() * 3;
    const h = 25 + Math.random() * 65;
    ctx.fillStyle = i % 3 === 0 ? '#37261a' : (i % 2 === 0 ? '#5f4734' : 'rgba(64,86,48,0.32)');
    ctx.fillRect(x, y, w, h);
    btx.fillStyle = i % 2 === 0 ? '#404040' : '#c0c0c0';
    btx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  const bumpTex = new THREE.CanvasTexture(bump);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.colorSpace = THREE.NoColorSpace;

  sharedBarkMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.93,
    metalness: 0.01,
  });
  return sharedBarkMat;
}

function getLeafMaterial(tint: number | THREE.Color = 0xffffff, isPeach = false): THREE.MeshStandardMaterial {
  if (isPeach) {
    if (sharedPeachMat && tint === 0xffffff) return sharedPeachMat;
    const canvas = document.createElement('canvas');
    const bump = document.createElement('canvas');
    canvas.width = bump.width = 256;
    canvas.height = bump.height = 256;
    const ctx = canvas.getContext('2d')!;
    const btx = bump.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);
    btx.fillStyle = '#707070';
    btx.fillRect(0, 0, 256, 256);

    const cluster = [
      { x: 128, y: 128, rx: 16, ry: 28, rot: 0, c: '#df8598' },
      { x: 96, y: 110, rx: 14, ry: 25, rot: -0.65, c: '#e896a7' },
      { x: 160, y: 110, rx: 14, ry: 25, rot: 0.65, c: '#e896a7' },
      { x: 84, y: 152, rx: 13, ry: 23, rot: -1.15, c: '#c9687c' },
      { x: 172, y: 152, rx: 13, ry: 23, rot: 1.15, c: '#c9687c' },
      { x: 112, y: 78, rx: 12, ry: 22, rot: -0.30, c: '#f2b8c4' },
      { x: 144, y: 78, rx: 12, ry: 22, rot: 0.30, c: '#f2b8c4' },
      { x: 64, y: 126, rx: 11, ry: 20, rot: -1.45, c: '#d87b8f' },
      { x: 192, y: 126, rx: 11, ry: 20, rot: 1.45, c: '#d87b8f' },
      { x: 110, y: 174, rx: 12, ry: 21, rot: -2.4, c: '#c9687c' },
      { x: 146, y: 174, rx: 12, ry: 21, rot: 2.4, c: '#c9687c' },
      { x: 128, y: 54, rx: 10, ry: 18, rot: 0.1, c: '#f6ccd6' },
      { x: 76, y: 84, rx: 11, ry: 19, rot: -0.9, c: '#ee9fb0' },
      { x: 180, y: 84, rx: 11, ry: 19, rot: 0.9, c: '#ee9fb0' },
      { x: 128, y: 198, rx: 11, ry: 20, rot: 3.1, c: '#bf5e72' },
      { x: 94, y: 138, rx: 14, ry: 24, rot: -0.9, c: '#e58fa1' },
      { x: 162, y: 138, rx: 14, ry: 24, rot: 0.9, c: '#e58fa1' },
      { x: 128, y: 94, rx: 13, ry: 23, rot: 0.2, c: '#f0b1be' },
      { x: 128, y: 164, rx: 14, ry: 24, rot: -0.2, c: '#d16d82' },
      { x: 70, y: 105, rx: 11, ry: 19, rot: -1.2, c: '#df8598' },
      { x: 186, y: 105, rx: 11, ry: 19, rot: 1.2, c: '#df8598' },
      { x: 88, y: 180, rx: 11, ry: 19, rot: -2.0, c: '#c9687c' },
      { x: 168, y: 180, rx: 11, ry: 19, rot: 2.0, c: '#c9687c' },
    ];

    for (const l of cluster) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      ctx.fillStyle = l.c;
      ctx.beginPath(); ctx.ellipse(0, 0, l.rx, l.ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      btx.save();
      btx.translate(l.x, l.y);
      btx.rotate(l.rot);
      btx.fillStyle = '#b8b8b8';
      btx.beginPath(); btx.ellipse(0, 0, l.rx * 0.85, l.ry * 0.85, 0, 0, Math.PI * 2); btx.fill();
      btx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const bumpTex = new THREE.CanvasTexture(bump);
    bumpTex.colorSpace = THREE.NoColorSpace;

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      color: tint,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0.01,
    });
    applyLeafWindShader(mat, true);
    if (tint === 0xffffff) sharedPeachMat = mat;
    return mat;
  }

  if (sharedLeafMat && tint === 0xffffff) return sharedLeafMat;
  const canvas = document.createElement('canvas');
  const bump = document.createElement('canvas');
  canvas.width = bump.width = 256;
  canvas.height = bump.height = 256;
  const ctx = canvas.getContext('2d')!;
  const btx = bump.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  btx.fillStyle = '#686868';
  btx.fillRect(0, 0, 256, 256);

  const cluster = [
    { x: 128, y: 128, rx: 16, ry: 32, rot: 0, c: '#3f6b30' },
    { x: 96, y: 112, rx: 14, ry: 28, rot: -0.65, c: '#4b7e38' },
    { x: 160, y: 112, rx: 14, ry: 28, rot: 0.65, c: '#4b7e38' },
    { x: 84, y: 156, rx: 13, ry: 26, rot: -1.15, c: '#2f5424' },
    { x: 172, y: 156, rx: 13, ry: 26, rot: 1.15, c: '#2f5424' },
    { x: 110, y: 76, rx: 12, ry: 24, rot: -0.30, c: '#5b8f43' },
    { x: 146, y: 76, rx: 12, ry: 24, rot: 0.30, c: '#5b8f43' },
    { x: 64, y: 128, rx: 11, ry: 22, rot: -1.45, c: '#3c662d' },
    { x: 192, y: 128, rx: 11, ry: 22, rot: 1.45, c: '#3c662d' },
    { x: 110, y: 178, rx: 12, ry: 24, rot: -2.4, c: '#2f5424' },
    { x: 146, y: 178, rx: 12, ry: 24, rot: 2.4, c: '#2f5424' },
    { x: 128, y: 52, rx: 10, ry: 20, rot: 0.05, c: '#659b4b' },
    { x: 76, y: 86, rx: 11, ry: 22, rot: -0.95, c: '#4b7e38' },
    { x: 180, y: 86, rx: 11, ry: 22, rot: 0.95, c: '#4b7e38' },
    { x: 128, y: 202, rx: 11, ry: 22, rot: 3.1, c: '#29491f' },
    { x: 96, y: 142, rx: 14, ry: 27, rot: -0.95, c: '#487936' },
    { x: 160, y: 142, rx: 14, ry: 27, rot: 0.95, c: '#487936' },
    { x: 128, y: 96, rx: 14, ry: 26, rot: 0.15, c: '#5d9245' },
    { x: 128, y: 166, rx: 14, ry: 26, rot: -0.15, c: '#355c27' },
    { x: 68, y: 106, rx: 11, ry: 21, rot: -1.2, c: '#4b7e38' },
    { x: 188, y: 106, rx: 11, ry: 21, rot: 1.2, c: '#4b7e38' },
    { x: 86, y: 182, rx: 11, ry: 21, rot: -2.0, c: '#325825' },
    { x: 170, y: 182, rx: 11, ry: 21, rot: 2.0, c: '#325825' },
    { x: 112, y: 124, rx: 13, ry: 25, rot: -0.45, c: '#54873f' },
    { x: 144, y: 124, rx: 13, ry: 25, rot: 0.45, c: '#54873f' },
  ];

  for (const l of cluster) {
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(l.rot);
    ctx.fillStyle = l.c;
    ctx.beginPath(); ctx.ellipse(0, 0, l.rx, l.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(28,50,20,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -l.ry * 0.8); ctx.lineTo(0, l.ry * 0.8); ctx.stroke();
    ctx.restore();

    btx.save();
    btx.translate(l.x, l.y);
    btx.rotate(l.rot);
    btx.fillStyle = '#b4b4b4';
    btx.beginPath(); btx.ellipse(0, 0, l.rx * 0.9, l.ry * 0.9, 0, 0, Math.PI * 2); btx.fill();
    btx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const bumpTex = new THREE.CanvasTexture(bump);
  bumpTex.colorSpace = THREE.NoColorSpace;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: bumpTex,
    bumpScale: 0.025,
    color: tint,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.01,
  });
  applyLeafWindShader(mat, false);
  if (tint === 0xffffff) sharedLeafMat = mat;
  return mat;
}

// Tạo hình chữ thập 2 mặt phẳng cho mỗi cụm lá (cached theo kích thước)
function getCrossedLeafGeo(size: number): THREE.BufferGeometry {
  const cached = leafGeoCache.get(size);
  if (cached) return cached;

  const p1 = new THREE.PlaneGeometry(size, size);
  const p2 = new THREE.PlaneGeometry(size, size);
  p2.rotateY(Math.PI / 2);

  const p1Pos = p1.attributes.position.array as Float32Array;
  const p2Pos = p2.attributes.position.array as Float32Array;
  const p1Norm = p1.attributes.normal.array as Float32Array;
  const p2Norm = p2.attributes.normal.array as Float32Array;
  const p1UV = p1.attributes.uv.array as Float32Array;
  const p2UV = p2.attributes.uv.array as Float32Array;
  const p1Idx = p1.index!.array;
  const p2Idx = p2.index!.array;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...p1Pos, ...p2Pos]), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([...p1Norm, ...p2Norm]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([...p1UV, ...p2UV]), 2));
  geo.setIndex([...p1Idx, ...Array.from(p2Idx, (i) => i + 4)]);
  p1.dispose();
  p2.dispose();
  leafGeoCache.set(size, geo);
  return geo;
}

export interface TreeOptions {
  seed?: number;
  levels?: number;
  trunkLength?: number;
  trunkRadius?: number;
  gnarliness?: number;
  leafSize?: number;
  leafCount?: number;
  leafColor?: number | THREE.Color;
  isPeach?: boolean;
}

// --- 3. Hàm chính: Tạo cây 3D đưa thẳng vào Game ---
export function createTree(options: TreeOptions = {}): THREE.Group {
  const cfg = {
    seed: options.seed ?? Math.floor(Math.random() * 100000),
    levels: options.levels ?? 3,          // 3 cấp cành
    trunkLength: options.trunkLength ?? 6.5,
    trunkRadius: options.trunkRadius ?? 0.45,
    gnarliness: options.gnarliness ?? 0.14, // Độ uốn cong tự nhiên
    leafSize: options.leafSize ?? 1.85,
    leafCount: options.leafCount ?? 22,   // Số cụm lá dày mỗi cành cuối
    leafColor: options.leafColor ?? 0xffffff,
    isPeach: options.isPeach ?? false,
  };

  const rng = createRNG(cfg.seed);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const leafMatrices: THREE.Matrix4[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const dummy = new THREE.Object3D();

  // Đệ quy xây dựng từng đốt thân/cành uốn cong liền mạch (giảm nhẹ đốt tối ưu FPS)
  function buildBranch(origin: THREE.Vector3, orientation: THREE.Quaternion, length: number, radius: number, level: number) {
    const sections = level === 0 ? 6 : 4;
    const segments = Math.max(4, 6 - level);
    const sectionLen = length / sections;
    const baseVertex = positions.length / 3;

    const sectionPoints: { pos: THREE.Vector3; quat: THREE.Quaternion; r: number; t: number }[] = [];
    const curPos = origin.clone();
    const curQuat = orientation.clone();

    for (let i = 0; i <= sections; i++) {
      const t = i / sections;
      // Gốc cây phình nhẹ tạo bộ rễ tự nhiên, càng lên cao càng thuôn nhỏ
      let r = radius * (1 - t * 0.65);
      if (level === 0 && i === 0) r *= 1.35;
      if (level === cfg.levels && i === sections) r = 0.01;

      sectionPoints.push({ pos: curPos.clone(), quat: curQuat.clone(), r, t });

      // Tạo vòng đỉnh (ring) cho đốt hiện tại
      for (let j = 0; j <= segments; j++) {
        const angle = (j / segments) * Math.PI * 2;
        const localNormal = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).applyQuaternion(curQuat);
        const vertex = curPos.clone().addScaledVector(localNormal, r);

        positions.push(vertex.x, vertex.y, vertex.z);
        normals.push(localNormal.x, localNormal.y, localNormal.z);
        uvs.push(j / segments, t * (length * 0.5));
      }

      // Tiến tới đốt tiếp theo và uốn cong nhẹ
      curPos.addScaledVector(up.clone().applyQuaternion(curQuat), sectionLen);
      const bend = new THREE.Euler(
        (rng() - 0.5) * cfg.gnarliness,
        0,
        (rng() - 0.5) * cfg.gnarliness
      );
      curQuat.multiply(new THREE.Quaternion().setFromEuler(bend));
    }

    // Nối các vòng đỉnh thành mặt tam giác
    const stride = segments + 1;
    for (let i = 0; i < sections; i++) {
      for (let j = 0; j < segments; j++) {
        const a = baseVertex + i * stride + j;
        const b = a + stride;
        const c = b + 1;
        const d = a + 1;
        indices.push(a, b, d, b, c, d);
      }
    }

    // Nếu là cành cuối -> rải cụm lá dày đặc dọc thân cành và chóp cành
    if (level >= cfg.levels) {
      const denseCount = Math.max(cfg.leafCount, Math.round(cfg.leafCount * 1.85));
      for (let i = 0; i < denseCount; i++) {
        const pt = sectionPoints[Math.floor((0.2 + rng() * 0.8) * sections)];
        dummy.position.copy(pt.pos).add(
          new THREE.Vector3((rng() - 0.5) * 1.35, (rng() - 0.5) * 0.95, (rng() - 0.5) * 1.35)
        );
        dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        dummy.scale.setScalar(0.82 + rng() * 0.54);
        dummy.updateMatrix();
        leafMatrices.push(dummy.matrix.clone());
      }
      return;
    }

    // Bổ sung thêm cụm lá phụ ở nửa ngoài cành cấp gần cuối để tán lá kín và dày hơn
    if (level === cfg.levels - 1) {
      const midCount = Math.max(4, Math.floor(cfg.leafCount * 0.45));
      for (let i = 0; i < midCount; i++) {
        const pt = sectionPoints[Math.floor((0.45 + rng() * 0.55) * sections)];
        dummy.position.copy(pt.pos).add(
          new THREE.Vector3((rng() - 0.5) * 1.1, (rng() - 0.5) * 0.8, (rng() - 0.5) * 1.1)
        );
        dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        dummy.scale.setScalar(0.75 + rng() * 0.45);
        dummy.updateMatrix();
        leafMatrices.push(dummy.matrix.clone());
      }
    }

    // Sinh cành con tỏa ra từ thân/cành mẹ
    const childCount = level === 0 ? 5 : 3;
    for (let i = 0; i < childCount; i++) {
      const startRatio = level === 0 ? 0.45 : 0.35;
      const idx = Math.min(sections - 1, Math.floor((startRatio + (i / childCount) * (1 - startRatio)) * sections));
      const pt = sectionPoints[idx];

      const yaw = (i / childCount) * Math.PI * 2 + rng() * 0.9;
      const pitch = 0.55 + rng() * 0.35;
      const childQuat = pt.quat.clone().multiply(
        new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))
      );

      buildBranch(
        pt.pos,
        childQuat,
        length * (0.62 + rng() * 0.15),
        pt.r * 0.78,
        level + 1
      );
    }
  }

  // Bắt đầu sinh từ gốc (0, 0, 0)
  buildBranch(new THREE.Vector3(0, 0, 0), new THREE.Quaternion(), cfg.trunkLength, cfg.trunkRadius, 0);

  // Gom thân & cành vào 1 Mesh duy nhất
  const barkGeo = new THREE.BufferGeometry();
  barkGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  barkGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  barkGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  barkGeo.setIndex(indices);

  const barkMesh = new THREE.Mesh(barkGeo, getBarkMaterial());
  barkMesh.name = 'treeBark';
  barkMesh.castShadow = true;
  barkMesh.receiveShadow = true;

  // Gom toàn bộ lá vào 1 InstancedMesh duy nhất (tái sử dụng geometry đã cache)
  const leafMesh = new THREE.InstancedMesh(
    getCrossedLeafGeo(cfg.leafSize),
    getLeafMaterial(cfg.leafColor, cfg.isPeach),
    leafMatrices.length
  );
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;

  const color = new THREE.Color();
  leafMatrices.forEach((mat, i) => {
    leafMesh.setMatrixAt(i, mat);
    const shade = 0.78 + rng() * 0.38; // Tạo độ sáng tối tự nhiên cho tán lá
    color.setRGB(shade, shade, shade);
    leafMesh.setColorAt(i, color);
  });
  leafMesh.instanceMatrix.needsUpdate = true;
  if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;

  const treeGroup = new THREE.Group();
  treeGroup.add(barkMesh, leafMesh);
  return treeGroup;
}

export class NatureBuilder {
  public static cloudsInstanced: THREE.InstancedMesh | null = null;
  public static cloudItems: CloudItem[] = [];
  public static cloudSeaMesh: THREE.Mesh | null = null;
  public static cloudSeaTex: THREE.CanvasTexture | null = null;

  // Nhóm gốc chứa toàn bộ cây 3D được sinh procedurally
  public static treesRootGroup: THREE.Group = new THREE.Group();
  private static lastCloudMatrixUpdateMs = 0;
  private static readonly cloudMat4 = new THREE.Matrix4();
  private static readonly cloudPos = new THREE.Vector3();
  private static readonly cloudQuat = new THREE.Quaternion();
  private static readonly cloudScale = new THREE.Vector3();
  private static readonly cloudEuler = new THREE.Euler();

  /**
   * Khởi tạo toàn bộ thiên nhiên: Biển mây vạn dặm, Cụm sương mù và Nạp bộ Cây 3D Procedural
   */
  public static buildNature(scene: THREE.Scene, _initialOpacity = 0.52): void {
    // =========================================================================
    // 1. NẠP VÀ HIỂN THỊ CÁC LOẠI CÂY 3D TIÊN HIỆP PROCEDURAL
    // =========================================================================
    this.load3DTrees(scene);

    // =========================================================================
    // 2. ĐẠI VÂN HẢI TIÊN CẢNH (Grand Rolling Cloud Ocean - 60 FPS Optimized)
    // =========================================================================
    this.cloudSeaTex = ProceduralTextures.createCloudSeaTexture();
    const seaGeo = new THREE.PlaneGeometry(800, 800, 1, 1);
    seaGeo.rotateX(-Math.PI / 2);

    const seaMat = new THREE.MeshStandardMaterial({
      color: 0xf8fbfe,
      map: this.cloudSeaTex,
      roughness: 0.92,
      metalness: 0.02,
      emissive: 0xddeef8,
      emissiveIntensity: 0.30,
      depthWrite: true
    });

    this.cloudSeaMesh = new THREE.Mesh(seaGeo, seaMat);
    this.cloudSeaMesh.position.set(0, -32, 0);
    scene.add(this.cloudSeaMesh);

    // Đã bỏ các cụm mây/sương mù trôi bên dưới các đảo theo yêu cầu
    this.cloudsInstanced = null;
    this.cloudItems = [];
  }

  /**
   * Tạo 4 loại cây Tiên Hiệp 100% bằng code Three.js procedurally theo thuật toán của Người dùng.
   * Đảm bảo cây mọc tại các vị trí thích hợp, KHÔNG BAO GIỜ mọc ngay đường đi, cầu đá hay công trình kiến trúc.
   */
  public static async load3DTrees(scene: THREE.Scene): Promise<void> {
    this.treesRootGroup.clear();
    scene.add(this.treesRootGroup);

    // Tọa độ đặt 4 loại cây trên các hòn đảo tu tiên (tinh gọn để tối ưu FPS)
    const TREE_1_SPOTS: [number, number][] = [
      [-36.0, -12.0], [-54.0, -14.0],
      [45.5, -18.0], [61.5, -20.0],
      [-32.0, -59.0], [32.0, -59.0]
    ];

    const TREE_2_SPOTS: [number, number][] = [
      [51.5, 22], [67.5, 20], [47.5, 42],
      [-32, -102], [32, -102]
    ];

    const TREE_3_SPOTS: [number, number][] = [
      [55.5, -26], [55.5, -48],
      [-64.0, -22.5], [-58.0, -46.5],
      [-126, -88], [-112, -100],
      [16, 60]
    ];

    const TREE_RED_SPOTS: [number, number][] = [
      [-76, 27], [-72, 51],
      [-48.5, 34], [-54, 51],
      [-58, 21]
    ];

    // Mảng lưu trữ vị trí tất cả các cây đã sinh ra để đảm bảo KHÔNG BAO GIỜ có 2 cây mọc sát đè cành lên nhau
    const spawnedTreePositions: [number, number][] = [];

    // Hàm lọc thông minh: loại bỏ 100% cây mọc sai vị trí (rơi xuống mây, đè lên cầu, đè lên đài trận pháp, xuyên vào nhà hay đình)
    const isValidTreeSpot = (x: number, z: number): boolean => {
      const groundY = getWalkableSurfaceHeight(x, z);
      // 1. Phải nằm trên bề mặt đất vững chắc của đảo chính, không rơi xuống biển mây hay mọc trên đảo phụ
      if (groundY < -40) return false;
      for (let i = 0; i < ISLANDS.length; i++) {
        const isl = ISLANDS[i];
        if (isl.isWild && Math.hypot(x - isl.x, z - isl.z) < isl.r * 1.4) {
          return false;
        }
      }

      // 1b. Không mọc trên đảo lát đá (paved) hoặc sát mép vực
      for (let i = 0; i < ISLANDS.length; i++) {
        const isl = ISLANDS[i];
        if (isl.paved && Math.hypot(x - isl.x, z - isl.z) < isl.r * 1.15) {
          return false;
        }
      }
      if (
        getWalkableSurfaceHeight(x + 1.8, z) < -40 ||
        getWalkableSurfaceHeight(x - 1.8, z) < -40 ||
        getWalkableSurfaceHeight(x, z + 1.8) < -40 ||
        getWalkableSurfaceHeight(x, z - 1.8) < -40
      ) {
        return false;
      }

      // 1c. Giữ thông thoáng khu vực trước cổng Nghênh Tiên Sơn Môn
      if (Math.abs(x) < 10.5 && z >= 44 && z <= 66) {
        return false;
      }

      // 2. Không được nằm trên Bát Hướng Trận Đồ & Điểm truyền tống trung tâm (bán kính 14.5m)
      if (Math.hypot(x, z) < 14.5) return false;

      // 3. Không được che khuất Đại Lư Hương và NPC Tư Đồ Nam (x: 0, z: -11.5, r < 6.5m)
      if (Math.hypot(x, z - (-11.5)) < 6.5) return false;

      // 4. Không được mọc đè lên các cây cầu đá và bậc thang (khoảng cách an toàn tối thiểu 3.8m tính từ thành cầu)
      for (let i = 0; i < BRIDGES.length; i++) {
        const b = BRIDGES[i];
        const dx = b.x2 - b.x1;
        const dz = b.z2 - b.z1;
        const lenSq = dx * dx + dz * dz;
        const t = ((x - b.x1) * dx + (z - b.z1) * dz) / lenSq;
        if (t >= -0.15 && t <= 1.15) {
          const tc = Math.max(0, Math.min(1, t));
          const projX = b.x1 + dx * tc;
          const projZ = b.z1 + dz * tc;
          if (Math.hypot(x - projX, z - projZ) < b.halfWidth + 3.8) {
            return false;
          }
        }
      }

      // 5. Không được mọc đè lên các ngôi đình có bàn trà
      const PAVILION_LOCS = [
        [-19, 0], [19, 0], [-18, -42], [18, -42], [60, -19], [-38, -20],
        [41, 30], [-48, 33], [-58, 37], [80, -2], [-82, -2], [26, -86]
      ];
      for (let i = 0; i < PAVILION_LOCS.length; i++) {
        const [px, pz] = PAVILION_LOCS[i];
        if (Math.hypot(x - px, z - pz) < 6.0) {
          return false;
        }
      }

      // 6. Không được mọc xuyên qua các khối kiến trúc điện đài & Trà Đình Thủy Tạ
      if (TeaPavilionBuilder.isPointInsideFootprint(x, z)) {
        return false;
      }
      if (DanDinhPalaceBuilder.getWalkableHeight(x, z) > -500) {
        return false;
      }
      if (TavernShopBuilder.getWalkableHeight(x, z) > -500) {
        return false;
      }
      if (
        isInsideDanDinhMountainOrTrail(x, z, 1.5) ||
        isInsideEastPagodaMountain(x, z, 1.5) ||
        isInsideNorthPalaceMountain(x, z)
      ) {
        return false;
      }
      // Không tạo cây/đá nằm khuất bên trong thành Thiên Hà Đại Điện & Cổ Tháp Tàng Kinh Các
      if (Math.abs(x) < 27.5 && z >= -125.0 && z <= -67.0) {
        return false;
      }
      if (Math.hypot(x - 58.0, z - (-34.0)) < 11.0) {
        return false;
      }
      if (Math.hypot(x - 58.0, z - 34.0) < 11.0) {
        return false;
      }
      if (Math.hypot(x - (-112.0), z - (-90.0)) < 11.0) {
        return false;
      }
      for (let i = 0; i < ArchitectureBuilder.buildingFootprints.length; i++) {
        const fp = ArchitectureBuilder.buildingFootprints[i];
        if (Math.abs(x - fp.x) < fp.w + 2.5 && Math.abs(z - fp.z) < fp.d + 2.5) {
          return false;
        }
      }

      // 7. Không được mọc trong lòng suối Suối Tiên (x: -66 -> -58, z: 31 -> 51)
      if (z >= 31 && z <= 51) {
        const streamCenterX = Math.sin(z * 0.18) * 2.2 - 62.0;
        if (Math.abs(x - streamCenterX) < 3.2) {
          return false;
        }
      }

      // 8. Không được mọc sát đường đá cổ (giữ hành lang thông thoáng cho người chơi)
      for (let r = 0; r < WALKABLE_ROADS.length; r++) {
        const road = WALKABLE_ROADS[r];
        const dx = road.x2 - road.x1;
        const dz = road.z2 - road.z1;
        const lenSq = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((x - road.x1) * dx + (z - road.z1) * dz) / lenSq));
        const px = road.x1 + dx * t;
        const pz = road.z1 + dz * t;
        if (Math.hypot(x - px, z - pz) < road.w * 0.5 + 2.2) {
          return false;
        }
      }

      // 8b. Không mọc lên khu vực Quảng Trường Tụ Linh trung tâm (R = 11.6m) và các nhánh đường đá
      if (Math.hypot(x, z) < 11.6) {
        return false;
      }

      // 9. Không được mọc đè lên các rương nhận linh thạch (an toàn tối thiểu 3.6m)
      for (let c = 0; c < CHESTS_CONFIG.length; c++) {
        const chest = CHESTS_CONFIG[c];
        if (Math.hypot(x - chest.x, z - chest.z) < 3.6) {
          return false;
        }
      }

      // 10. BỘ LỌC KHOẢNG CÁCH CÂY: Không được mọc quá gần cây đã sinh trước đó (tối thiểu 5.2m)
      for (let s = 0; s < spawnedTreePositions.length; s++) {
        const [sx, sz] = spawnedTreePositions[s];
        if (Math.hypot(x - sx, z - sz) < 5.2) {
          return false;
        }
      }

      return true;
    };

    const spawnProceduralTrees = (
      spots: [number, number][],
      options: Partial<TreeOptions>,
      minScale: number,
      maxScale: number
    ) => {
      for (let i = 0; i < spots.length; i++) {
        const [x, z] = spots[i];
        if (!isValidTreeSpot(x, z)) continue;
        spawnedTreePositions.push([x, z]);

        const groundY = getWalkableSurfaceHeight(x, z);
        const seed = options.seed ?? Math.floor(Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) * 100000);
        const scale = minScale + Math.random() * (maxScale - minScale);
        const rotY = Math.random() * Math.PI * 2;

        const tree = createTree({
          ...options,
          seed,
        });

        tree.position.set(x, groundY, z);
        tree.rotation.y = rotY;
        tree.scale.set(scale, scale, scale);

        this.treesRootGroup.add(tree);
      }
    };

    try {
      console.log('[NatureBuilder] Đang khởi tạo cây 3D Tiên Hiệp theo thuật toán Procedural của Người dùng...');

      // 1. CÂY TIÊN CỔ THỤ (Đại thụ xanh thẫm, tán lá nhỏ mịn cân đối với nhân vật)
      spawnProceduralTrees(TREE_1_SPOTS, {
        levels: 2,
        trunkLength: 5.4,
        trunkRadius: 0.36,
        gnarliness: 0.14,
        leafSize: 0.92,
        leafCount: 8,
        leafColor: 0xffffff,
      }, 0.66, 0.84);

      // 2. CỔ TÙNG VÁCH NÚI (Thân uốn lượn phong trần)
      spawnProceduralTrees(TREE_2_SPOTS, {
        levels: 2,
        trunkLength: 4.8,
        trunkRadius: 0.32,
        gnarliness: 0.22,
        leafSize: 0.86,
        leafCount: 8,
        leafColor: 0x98e8a8,
      }, 0.64, 0.81);

      // 2b. CỔ TÙNG TRÊN SƯỜN NÚI ĐAN ĐỈNH ĐIỆN (tránh đường mòn, ôm gọn bán kính mới)
      const mountainPineSpots: [number, number][] = [
        [-74.5, -21.0],
        [-69.0, -15.5],
        [-63.0, -15.0],
        [-75.5, -28.0],
      ];
      for (let i = 0; i < mountainPineSpots.length; i++) {
        const [mx, mz] = mountainPineSpots[i];
        if (sampleDanDinhTrail(mx, mz).dist < DAN_DINH_TRAIL_HALF_WIDTH + 1.8) continue;
        const my = sampleDanDinhMountainMeshHeight(mx, mz) - 0.18;
        const tree = createTree({
          levels: 2,
          trunkLength: 4.2,
          trunkRadius: 0.28,
          gnarliness: 0.22,
          leafSize: 1.05,
          leafCount: 16,
          leafColor: 0x6fd484,
          seed: 9100 + i * 137,
        });
        tree.position.set(mx, my, mz);
        tree.rotation.y = (i * 1.7) % (Math.PI * 2);
        const sc = 0.58 + (i % 2) * 0.11;
        tree.scale.set(sc, sc, sc);
        this.treesRootGroup.add(tree);
        spawnedTreePositions.push([mx, mz]);
      }

      // 3. TIÊN THỤ THANH NHÃ (Tàng Kinh Các & Đan Đỉnh)
      spawnProceduralTrees(TREE_3_SPOTS, {
        levels: 2,
        trunkLength: 5.0,
        trunkRadius: 0.30,
        gnarliness: 0.11,
        leafSize: 0.82,
        leafCount: 8,
        leafColor: 0x85e6a0,
      }, 0.64, 0.80);

      // 4. PHONG ĐỎ & ĐÀO HOA TIÊN CẢNH (Đào Hoa Thủy Tạ)
      spawnProceduralTrees(TREE_RED_SPOTS, {
        levels: 2,
        trunkLength: 4.7,
        trunkRadius: 0.32,
        gnarliness: 0.16,
        leafSize: 0.88,
        leafCount: 9,
        leafColor: 0xffc0cb,
        isPeach: true,
      }, 0.66, 0.84);

      // 5. PHỦ THÊM CÂY XANH & ĐÀO HOA VÀO CÁC KHOẢNG ĐẤT TRỐNG TRÊN CÁC ĐẢO CỎ
      const extraGreenSpots: [number, number][] = [];
      const extraPineSpots: [number, number][] = [];
      const extraPeachSpots: [number, number][] = [];

      let prng = 13579;
      const nextRand = () => {
        prng = (prng * 16807) % 2147483647;
        return (prng - 1) / 2147483646;
      };

      for (let i = 0; i < ISLANDS.length; i++) {
        const isl = ISLANDS[i];
        if (isl.isWild || isl.paved) continue;

        const attempts = Math.min(70, Math.max(24, Math.floor(isl.r * 1.6)));
        for (let a = 0; a < attempts; a++) {
          const angle = nextRand() * Math.PI * 2;
          const rad = Math.sqrt(nextRand()) * (isl.r * 0.84);
          const cx = Math.round((isl.x + Math.cos(angle) * rad) * 10) / 10;
          const cz = Math.round((isl.z + Math.sin(angle) * rad) * 10) / 10;

          if (isl.id === 'southWestPeach') {
            extraPeachSpots.push([cx, cz]);
          } else if (a % 5 === 0) {
            extraPeachSpots.push([cx, cz]);
          } else if (a % 2 === 0) {
            extraGreenSpots.push([cx, cz]);
          } else {
            extraPineSpots.push([cx, cz]);
          }
        }
      }

      spawnProceduralTrees(extraGreenSpots, {
        levels: 2,
        trunkLength: 5.0,
        trunkRadius: 0.32,
        gnarliness: 0.14,
        leafSize: 0.88,
        leafCount: 8,
        leafColor: 0x8be6a2,
      }, 0.60, 0.82);

      spawnProceduralTrees(extraPineSpots, {
        levels: 2,
        trunkLength: 4.6,
        trunkRadius: 0.29,
        gnarliness: 0.20,
        leafSize: 0.84,
        leafCount: 8,
        leafColor: 0x9beaa8,
      }, 0.58, 0.78);

      spawnProceduralTrees(extraPeachSpots, {
        levels: 2,
        trunkLength: 4.6,
        trunkRadius: 0.30,
        gnarliness: 0.16,
        leafSize: 0.86,
        leafCount: 8,
        leafColor: 0xffc0cb,
        isPeach: true,
      }, 0.60, 0.80);

      console.log(`[NatureBuilder] Đã tạo thành công ${spawnedTreePositions.length} cây Tiên Hiệp tối ưu FPS!`);
    } catch (err) {
      console.error('[NatureBuilder] Lỗi khi tạo cây Procedural:', err);
    }
  }

  /**
   * Cập nhật chuyển động biển mây và sương mù khí quyển
   */
  public static updateClouds(
    elapsed: number,
    settings: { cloudDensity: number; cloudOpacity: number; cloudScale: number; cloudSpeed: number }
  ): void {
    leafWindUniform.value = elapsed;

    if (this.cloudSeaMesh) {
      this.cloudSeaMesh.position.y = -33.0 + Math.sin(elapsed * 0.35) * 0.9;
      if (this.cloudSeaTex) {
        this.cloudSeaTex.offset.x = (elapsed * 0.0016 * settings.cloudSpeed) % 1;
        this.cloudSeaTex.offset.y = (elapsed * 0.0011 * settings.cloudSpeed) % 1;
      }
    }

    if (!this.cloudsInstanced) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCloudMatrixUpdateMs < 50) return;
    this.lastCloudMatrixUpdateMs = nowMs;

    const dummyMat = this.cloudMat4;
    const dummyPos = this.cloudPos;
    const dummyQuat = this.cloudQuat;
    const dummyScale = this.cloudScale;
    const dummyEuler = this.cloudEuler;

    const count = this.cloudItems.length;
    const visibleCount = Math.max(1, Math.floor(count * settings.cloudDensity));

    for (let i = 0; i < count; i++) {
      const c = this.cloudItems[i];
      const isVisible = i < visibleCount;
      const driftX = Math.sin(elapsed * c.speed * settings.cloudSpeed + c.phase) * 5.0;
      const driftZ = Math.cos(elapsed * c.speed * settings.cloudSpeed * 0.75 + c.phase) * 3.0;
      const bobY = Math.sin(elapsed * 0.35 + c.phase) * 0.75;

      dummyPos.set(c.x + driftX, c.y + bobY, c.z + driftZ);
      dummyEuler.set(0, c.rotY + elapsed * 0.012 * settings.cloudSpeed, 0);
      dummyQuat.setFromEuler(dummyEuler);
      dummyScale.setScalar(isVisible ? c.s * settings.cloudScale : 0.0001);
      dummyMat.compose(dummyPos, dummyQuat, dummyScale);
      this.cloudsInstanced.setMatrixAt(i, dummyMat);
    }
    this.cloudsInstanced.instanceMatrix.needsUpdate = true;
  }
}
