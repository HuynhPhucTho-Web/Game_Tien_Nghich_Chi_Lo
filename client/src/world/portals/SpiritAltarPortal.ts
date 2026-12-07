import * as THREE from 'three';
import { ResourceScope } from '../../resources/ResourceScope.js';
import { Environment } from '../../gfx/Environment.js';

const EPS = 0.004;

function createAncientStoneMaps(size: number, baseRGB: [number, number, number], mossAmount = 0.25, blockGrid = true) {
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = size;
  bumpCanvas.width = bumpCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(140,140,140)';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 45; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * (size * 0.16) + 18;
    const dark = Math.random() > 0.45 ? -28 : 16;
    const grad = cCtx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(
      0,
      `rgba(${Math.max(0, baseRGB[0] + dark)},${Math.max(0, baseRGB[1] + dark)},${Math.max(0, baseRGB[2] + dark)}, 0.35)`
    );
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  for (let i = 0; i < size * 20; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = Math.random() * 4 + 1;
    const v = (Math.random() - 0.5) * 44;
    cCtx.fillStyle = `rgba(${Math.max(0, baseRGB[0] + v)},${Math.max(0, baseRGB[1] + v)},${Math.max(0, baseRGB[2] + v)}, 0.4)`;
    cCtx.fillRect(x, y, w, w);
    const bv = Math.max(0, Math.min(255, 140 + v * 1.4));
    bCtx.fillStyle = `rgba(${bv},${bv},${bv}, 0.45)`;
    bCtx.fillRect(x, y, w, w);
  }

  if (blockGrid) {
    const rows = 6;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      cCtx.strokeStyle = 'rgba(24, 26, 30, 0.58)';
      cCtx.lineWidth = 3;
      cCtx.beginPath();
      cCtx.moveTo(0, y);
      cCtx.lineTo(size, y);
      cCtx.stroke();
      bCtx.strokeStyle = 'rgb(25, 25, 25)';
      bCtx.lineWidth = 4;
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.lineTo(size, y);
      bCtx.stroke();

      const cols = 4;
      const offset = (r % 2) * (size / cols / 2);
      for (let c = 0; c < cols; c++) {
        const x = (c * (size / cols) + offset) % size;
        cCtx.beginPath();
        cCtx.moveTo(x, y);
        cCtx.lineTo(x, y + rowH);
        cCtx.stroke();
        bCtx.beginPath();
        bCtx.moveTo(x, y);
        bCtx.lineTo(x, y + rowH);
        bCtx.stroke();
      }
    }
  }

  for (let i = 0; i < 22; i++) {
    let x = Math.random() * size;
    let y = Math.random() * size;
    cCtx.strokeStyle = 'rgba(18, 20, 24, 0.55)';
    cCtx.lineWidth = 1.4;
    bCtx.strokeStyle = 'rgb(15, 15, 15)';
    bCtx.lineWidth = 2.2;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (Math.random() - 0.5) * 42;
      y += (Math.random() - 0.5) * 42;
      cCtx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }
    cCtx.stroke();
    bCtx.stroke();
  }

  if (mossAmount > 0) {
    for (let i = 0; i < Math.floor(size * mossAmount * 0.45); i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rad = Math.random() * 24 + 6;
      const grad = cCtx.createRadialGradient(x, y, 1, x, y, rad);
      grad.addColorStop(0, 'rgba(62, 86, 36, 0.72)');
      grad.addColorStop(0.55, 'rgba(78, 102, 42, 0.42)');
      grad.addColorStop(1, 'rgba(62, 86, 36, 0)');
      cCtx.fillStyle = grad;
      cCtx.beginPath();
      cCtx.arc(x, y, rad, 0, Math.PI * 2);
      cCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

function createAgedBronzeMap(size = 256): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b4924e';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 8 + 2;
    const isPatina = Math.random() < 0.16;
    ctx.fillStyle = isPatina
      ? 'rgba(58, 96, 80, 0.25)'
      : `rgba(${155 + Math.random() * 55}, ${120 + Math.random() * 42}, ${55 + Math.random() * 25}, 0.35)`;
    ctx.fillRect(x, y, r, r * 0.6);
  }
  ctx.strokeStyle = 'rgba(40, 30, 15, 0.24)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 40);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createRuneDiscTexture(): THREE.CanvasTexture {
  const size = 512;
  const { map } = createAncientStoneMaps(size, [104, 108, 114], 0.08, false);
  const canvas = map.image as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  [234, 206, 150, 90].forEach((r, idx) => {
    ctx.strokeStyle = 'rgba(20, 24, 28, 0.75)';
    ctx.lineWidth = idx === 0 ? 15 : 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = idx % 2 === 0 ? '#b89652' : '#856d3c';
    ctx.lineWidth = idx === 0 ? 9 : 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.strokeStyle = '#c9a964';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * 154, cy + Math.sin(ang) * 154);
    ctx.lineTo(cx + Math.cos(ang) * 202, cy + Math.sin(ang) * 202);
    ctx.stroke();
  }

  const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 86);
  grad.addColorStop(0, 'rgba(215, 248, 255, 1)');
  grad.addColorStop(0.32, 'rgba(60, 180, 255, 0.9)');
  grad.addColorStop(0.7, 'rgba(24, 98, 175, 0.35)');
  grad.addColorStop(1, 'rgba(24, 98, 175, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowTexture(innerRGBA: string, midRGBA: string, outerRGBA: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, innerRGBA);
  grad.addColorStop(0.35, midRGBA);
  grad.addColorStop(1, outerRGBA);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function hash2D(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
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
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, ux), THREE.MathUtils.lerp(c, d, ux), uz);
}

function ridgedFBM(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.55;
  let freq = 0.32;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, z * freq) * 2 - 1;
    const ridge = 1.0 - Math.abs(n);
    val += ridge * ridge * amp;
    freq *= 2.05;
    amp *= 0.48;
  }
  return val;
}

export class SpiritAltarPortal {
  public readonly group = new THREE.Group();
  private crystalGroup = new THREE.Group();
  private cradleGroup = new THREE.Group();
  private mainCrystal = new THREE.Group();
  private innerCrystal: THREE.Mesh;
  private crystalHalo: THREE.Sprite;
  private crystalLight: THREE.PointLight;
  private coreLight: THREE.PointLight;
  private runeDiscMat: THREE.MeshStandardMaterial;
  private lanternGlassMat: THREE.MeshStandardMaterial;
  private warmLights: THREE.PointLight[] = [];
  private warmHalos: THREE.Sprite[] = [];
  private energyRings: THREE.Mesh[] = [];
  private spiritParticles: THREE.Mesh[] = [];
  private powerLevel = 0;
  private lastElapsed = 0;
  private readonly deck2Y: number;

  constructor(
    pos: { x: number; y: number; z: number },
    rotY: number,
    scene: THREE.Scene,
    scope: ResourceScope,
    scale = 0.85
  ) {
    this.group.name = 'te_dan_linh_thach_portal';
    this.group.position.set(pos.x, pos.y, pos.z);
    this.group.rotation.y = rotY;
    this.group.scale.setScalar(scale);

    const stoneMaps = createAncientStoneMaps(512, [112, 114, 118], 0.28, true);
    const stoneMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        map: stoneMaps.map,
        bumpMap: stoneMaps.bumpMap,
        bumpScale: 0.09,
        roughnessMap: stoneMaps.bumpMap,
        roughness: 0.94,
        metalness: 0.05
      })
    );

    const darkStoneMaps = createAncientStoneMaps(256, [74, 78, 82], 0.42, false);
    const darkStoneMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        map: darkStoneMaps.map,
        bumpMap: darkStoneMaps.bumpMap,
        bumpScale: 0.11,
        roughness: 0.96,
        metalness: 0.04
      })
    );

    const bronzeTex = createAgedBronzeMap(256);
    const goldMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        map: bronzeTex,
        bumpMap: bronzeTex,
        bumpScale: 0.03,
        color: 0xd8b66c,
        emissive: 0x261c0a,
        emissiveIntensity: 0.3,
        roughness: 0.48,
        metalness: 0.48,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );

    const runeDiscTex = createRuneDiscTexture();
    this.runeDiscMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        map: runeDiscTex,
        bumpMap: stoneMaps.bumpMap,
        bumpScale: 0.04,
        emissive: 0x1a74c4,
        emissiveMap: runeDiscTex,
        emissiveIntensity: 0.5,
        roughness: 0.85,
        metalness: 0.15,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );

    const crystalOuterMat = scope.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0x4ec4ff,
        emissive: 0x126cc8,
        emissiveIntensity: 1.05,
        roughness: 0.12,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        transparent: true,
        opacity: 0.86,
        flatShading: true,
        depthWrite: false
      })
    );
    const crystalCoreMat = scope.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xe2f8ff,
        transparent: true,
        opacity: 0.95,
        depthWrite: false
      })
    );

    this.lanternGlassMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffe4a0,
        emissive: 0xffa230,
        emissiveIntensity: 1.8,
        roughness: 0.35
      })
    );

    const blueGlowMat = scope.trackMaterial(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(205,246,255,0.9)', 'rgba(45,165,255,0.36)', 'rgba(15,85,200,0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.82
      })
    );
    const warmGlowMat = scope.trackMaterial(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(255,225,145,0.85)', 'rgba(255,155,45,0.34)', 'rgba(255,110,15,0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.58
      })
    );
    const energyRibbonMat = scope.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0x62ccff,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );

    // A. Nền bệ đá 2 tầng
    const tier1H = 0.95;
    const tier1R = 4.85;
    const tier2H = 0.52;
    const tier2R = 3.5;
    const deck1Y = tier1H;
    this.deck2Y = tier1H + tier2H;

    const baseTier1 = new THREE.Mesh(new THREE.CylinderGeometry(tier1R - 0.14, tier1R + 0.06, tier1H, 24), stoneMat);
    baseTier1.position.y = tier1H / 2;
    baseTier1.castShadow = true;
    baseTier1.receiveShadow = true;
    baseTier1.userData.isWalkable = true;
    this.group.add(baseTier1);

    const stairGapAngle = 0.42;
    const baseRim1 = new THREE.Mesh(
      new THREE.CylinderGeometry(tier1R + 0.08, tier1R + 0.04, 0.16, 24, 1, false, stairGapAngle, Math.PI * 2 - stairGapAngle * 2),
      darkStoneMat
    );
    baseRim1.position.y = tier1H - 0.06 + EPS * 2;
    baseRim1.receiveShadow = true;
    baseRim1.userData.noPlayerCollision = true;
    this.group.add(baseRim1);

    const baseTier2 = new THREE.Mesh(new THREE.CylinderGeometry(tier2R - 0.06, tier2R + 0.06, tier2H, 24), stoneMat);
    baseTier2.position.y = deck1Y + tier2H / 2 + EPS;
    baseTier2.castShadow = true;
    baseTier2.receiveShadow = true;
    baseTier2.userData.isWalkable = true;
    this.group.add(baseTier2);

    const goldRing2 = new THREE.Mesh(new THREE.TorusGeometry(tier2R - 0.06, 0.065, 8, 36), goldMat);
    goldRing2.rotation.x = Math.PI / 2;
    goldRing2.position.y = this.deck2Y + EPS * 3;
    goldRing2.userData.noPlayerCollision = true;
    this.group.add(goldRing2);

    const runeDisc = new THREE.Mesh(new THREE.CircleGeometry(tier2R - 0.1, 36), this.runeDiscMat);
    runeDisc.rotation.x = -Math.PI / 2;
    runeDisc.position.y = this.deck2Y + 0.025 + EPS;
    runeDisc.receiveShadow = true;
    runeDisc.userData.isWalkable = true;
    this.group.add(runeDisc);

    // B. Cầu thang 2 nhịp rộng + dốc đi bộ mượt
    const upperStairW = 2.6;
    const upperStepDepth = 0.34;
    for (let s = 0; s < 3; s++) {
      const stepH = (tier2H * (3 - s)) / 4;
      const stepW = upperStairW - s * EPS;
      const step = new THREE.Mesh(new THREE.BoxGeometry(stepW, stepH, upperStepDepth - EPS), stoneMat);
      step.position.set(0, deck1Y + stepH / 2 + EPS, tier2R + 0.08 + s * upperStepDepth);
      step.castShadow = true;
      step.receiveShadow = true;
      step.userData.noPlayerCollision = true;
      step.userData.isStairVisual = true;
      this.group.add(step);
    }

    const lowerStairW = 3.5;
    const landingH = deck1Y - 0.015 - EPS;
    const landing = new THREE.Mesh(new THREE.BoxGeometry(lowerStairW, landingH, 0.52), stoneMat);
    landing.position.set(0, landingH / 2 + EPS, tier1R - 0.12);
    landing.castShadow = true;
    landing.receiveShadow = true;
    landing.userData.isWalkable = true;
    this.group.add(landing);

    const lowerStepDepth = 0.38;
    for (let s = 0; s < 4; s++) {
      const stepH = (landingH * (4 - s)) / 5;
      const stepW = lowerStairW - (s + 1) * EPS;
      const step = new THREE.Mesh(new THREE.BoxGeometry(stepW, stepH, lowerStepDepth - EPS), stoneMat);
      step.position.set(0, stepH / 2 + EPS, tier1R + 0.31 + s * lowerStepDepth);
      step.castShadow = true;
      step.receiveShadow = true;
      step.userData.noPlayerCollision = true;
      step.userData.isStairVisual = true;
      this.group.add(step);
    }

    // Dốc tàng hình đi bộ mượt cho nhịp dưới & nhịp trên
    const addRamp = (w: number, yBot: number, yTop: number, zBot: number, zTop: number) => {
      const run = zBot - zTop;
      const rise = yTop - yBot;
      const len = Math.hypot(run, rise);
      const ang = Math.atan2(rise, run);
      const thick = 0.2;
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(w, thick, len),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      ramp.position.set(
        0,
        (yBot + yTop) * 0.5 + 0.08 - (thick * 0.5) * Math.cos(ang),
        (zBot + zTop) * 0.5 - (thick * 0.5) * Math.sin(ang)
      );
      ramp.rotation.x = ang;
      ramp.userData.isWalkable = true;
      ramp.userData.isStairRamp = true;
      ramp.userData.isCameraCollider = false;
      this.group.add(ramp);
    };
    addRamp(lowerStairW + 0.1, 0, deck1Y, tier1R + 1.65, tier1R - 0.15);
    addRamp(upperStairW + 0.1, deck1Y, this.deck2Y, tier2R + 1.0, tier2R - 0.1);

    [-lowerStairW / 2 - 0.22, lowerStairW / 2 + 0.22].forEach((sx) => {
      const wallH = tier1H + 0.16;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, wallH, 1.85), darkStoneMat);
      wall.position.set(sx, wallH / 2 + EPS, tier1R + 0.65);
      wall.castShadow = true;
      wall.receiveShadow = true;
      wall.userData.noPlayerCollision = true;
      this.group.add(wall);

      const postX = Math.sign(sx) * (upperStairW / 2 + 0.24);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.42), stoneMat);
      post.position.set(postX, deck1Y + 0.36 + EPS, tier2R + 0.75);
      post.castShadow = true;
      post.userData.noPlayerCollision = true;
      this.group.add(post);

      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldMat);
      cap.position.set(postX, deck1Y + 0.82 + EPS, tier2R + 0.75);
      cap.userData.noPlayerCollision = true;
      this.group.add(cap);
    });

    // C. Vành đá núi nhấp nhô quanh chân tế đàn (thu gọn bán kính 9.4m cho vừa đảo Trích Tinh Đài)
    const radialSegs = 28;
    const angularSegs = 96;
    const innerR = tier1R - 0.25;
    const outerR = 9.4;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let r = 0; r <= radialSegs; r++) {
      const tr = r / radialSegs;
      const radius = THREE.MathUtils.lerp(innerR, outerR, tr);
      for (let a = 0; a <= angularSegs; a++) {
        const ang = (a / angularSegs) * Math.PI * 2;
        const x = Math.cos(ang) * radius;
        const z = Math.sin(ang) * radius;
        const frontDist = Math.abs(x);
        const isFrontCorridor = z > 1.5 ? THREE.MathUtils.smoothstep(frontDist, 1.85, 3.8) : 1.0;
        const radialEnvelope = Math.sin(tr * Math.PI) * Math.pow(1 - tr * 0.25, 0.7);
        const n1 = ridgedFBM(x + 4.2, z - 2.7, 4);
        const n2 = valueNoise2D(x * 0.65 - 1.5, z * 0.65 + 3.1);
        const backBoost = z < 0 ? 1.28 : 0.92;
        let y = (n1 * 2.15 + n2 * 0.65 - 0.45) * radialEnvelope * isFrontCorridor * backBoost;
        y = Math.max(-0.04, y);
        if (r === radialSegs || r === 0) y = -0.05;
        positions.push(x, y, z);
        uvs.push(x * 0.25, z * 0.25);
      }
    }

    const stride = angularSegs + 1;
    for (let r = 0; r < radialSegs; r++) {
      for (let a = 0; a < angularSegs; a++) {
        const i0 = r * stride + a;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        indices.push(i0, i2, i1);
        indices.push(i1, i2, i3);
      }
    }

    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    ringGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    ringGeo.setIndex(indices);
    ringGeo.computeVertexNormals();

    const normAttr = ringGeo.attributes.normal;
    const posAttr = ringGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const cCliff = new THREE.Color(0x454a50);
    const cRockLight = new THREE.Color(0x6b7075);
    const cMoss = new THREE.Color(0x455c2e);
    const cSoil = new THREE.Color(0x3a3f34);
    const tmp = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const ny = normAttr.getY(i);
      const y = posAttr.getY(i);
      const grassFactor = THREE.MathUtils.smoothstep(ny, 0.72, 0.92);
      const peakFactor = THREE.MathUtils.smoothstep(y, 1.0, 2.1);
      tmp.copy(cCliff).lerp(cRockLight, peakFactor * 0.75);
      tmp.lerp(cMoss, grassFactor * (1 - peakFactor * 0.55));
      if (y < 0.2) tmp.lerp(cSoil, 0.45);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    ringGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const terrainMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        bumpMap: darkStoneMaps.bumpMap,
        bumpScale: 0.14,
        roughness: 0.95,
        metalness: 0.04,
        side: THREE.DoubleSide
      })
    );
    const mountainRing = new THREE.Mesh(ringGeo, terrainMat);
    mountainRing.castShadow = true;
    mountainRing.receiveShadow = true;
    mountainRing.userData.noPlayerCollision = true;
    this.group.add(mountainRing);

    // D. 2 trụ đèn đá cổ gắn sát bệ 2 bên
    const createStoneLantern = (x: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);

      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 1.05), stoneMat);
      pedestal.position.y = 0.625 + EPS;
      pedestal.castShadow = true;
      pedestal.receiveShadow = true;
      g.add(pedestal);

      const rim = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.12, 1.16), darkStoneMat);
      rim.position.y = 1.31 + EPS * 2;
      g.add(rim);

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.56), this.lanternGlassMat);
      lamp.position.y = 1.68 + EPS * 3;
      g.add(lamp);

      [
        [-0.295, -0.295],
        [0.295, -0.295],
        [-0.295, 0.295],
        [0.295, 0.295]
      ].forEach(([cx, cz]) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.07), darkStoneMat);
        bar.position.set(cx, 1.68 + EPS * 3, cz);
        g.add(bar);
      });

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.44, 4), darkStoneMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 2.22 + EPS * 4;
      roof.castShadow = true;
      g.add(roof);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), goldMat);
      finial.position.y = 2.46 + EPS * 4;
      g.add(finial);

      const halo = new THREE.Sprite(warmGlowMat.clone());
      halo.position.y = 1.68 + EPS * 3;
      halo.scale.set(2.2, 2.2, 1);
      g.add(halo);
      this.warmHalos.push(halo);

      const pt = new THREE.PointLight(0xffa438, 1.7, 11.0, 1.4);
      pt.position.y = 1.72;
      pt.castShadow = false;
      g.add(pt);
      this.warmLights.push(pt);

      g.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.userData.noPlayerCollision = true;
      });
      this.group.add(g);
    };
    createStoneLantern(-4.15, 2.65);
    createStoneLantern(4.15, 2.65);

    // E. 2 cặp cung đá liền mạch vuốt nhọn đỉnh
    const createSmoothStoneArch = (
      side: number,
      rInner: number,
      rOuter: number,
      startAng: number,
      endAng: number,
      depth: number,
      zOffset: number
    ) => {
      const shape = new THREE.Shape();
      const segs = 18;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const a = THREE.MathUtils.lerp(startAng, endAng, t);
        const r = rOuter - Math.pow(t, 2.4) * (rOuter - rInner) * 0.45;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      const tipAng = endAng + 0.14;
      const tipR = (rInner + rOuter) * 0.52;
      shape.lineTo(Math.cos(tipAng) * tipR, Math.sin(tipAng) * tipR);

      for (let i = segs; i >= 0; i--) {
        const t = i / segs;
        const a = THREE.MathUtils.lerp(startAng, endAng, t);
        shape.lineTo(Math.cos(a) * rInner, Math.sin(a) * rInner);
      }
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 2
      });
      geo.translate(0, 0, -depth / 2);

      const arch = new THREE.Mesh(geo, stoneMat);
      arch.scale.x = side;
      arch.position.set(0, 3.35, zOffset);
      arch.castShadow = true;
      arch.receiveShadow = true;
      arch.userData.noPlayerCollision = true;
      this.group.add(arch);

      [0.25, 0.58, 0.85].forEach((t) => {
        const a = THREE.MathUtils.lerp(startAng, endAng, t);
        const rMid = (rInner + rOuter) * 0.5;
        const band = new THREE.Mesh(new THREE.BoxGeometry(rOuter - rInner + 0.14, 0.16, depth + 0.14), goldMat);
        band.position.set(side * Math.cos(a) * rMid, Math.sin(a) * rMid + 3.35, zOffset);
        band.rotation.z = side * a;
        band.userData.noPlayerCollision = true;
        this.group.add(band);
      });
    };

    [-1, 1].forEach((side) => {
      createSmoothStoneArch(side, 3.15, 3.72, -0.58, 0.78, 0.58, -0.3);
      createSmoothStoneArch(side, 4.15, 4.62, -0.52, 0.24, 0.44, -0.55);
    });

    // F. Giá đỡ lưỡi liềm & khung ngọc trung tâm
    this.cradleGroup.position.set(0, 4.45, 0);
    this.group.add(this.cradleGroup);

    const crescentShape = new THREE.Shape();
    const cSegs = 24;
    for (let i = 0; i <= cSegs; i++) {
      const t = i / cSegs;
      const a = THREE.MathUtils.lerp(-Math.PI * 0.92, -Math.PI * 0.08, t);
      const r = 1.62;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r + 0.9;
      if (i === 0) crescentShape.moveTo(x, y);
      else crescentShape.lineTo(x, y);
    }
    for (let i = cSegs; i >= 0; i--) {
      const t = i / cSegs;
      const a = THREE.MathUtils.lerp(-Math.PI * 0.92, -Math.PI * 0.08, t);
      const midFactor = Math.sin(t * Math.PI);
      const r = 1.62 - midFactor * 0.52;
      crescentShape.lineTo(Math.cos(a) * r, Math.sin(a) * r + 0.95);
    }
    crescentShape.closePath();

    const crescentGeo = new THREE.ExtrudeGeometry(crescentShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2
    });
    crescentGeo.translate(0, 0, -0.17);
    const crescentMesh = new THREE.Mesh(crescentGeo, stoneMat);
    crescentMesh.castShadow = true;
    crescentMesh.userData.noPlayerCollision = true;
    this.cradleGroup.add(crescentMesh);

    const crescentGold = new THREE.Mesh(crescentGeo, goldMat);
    crescentGold.scale.set(1.03, 1.03, 0.42);
    crescentGold.position.z = 0.16;
    crescentGold.userData.noPlayerCollision = true;
    this.cradleGroup.add(crescentGold);

    const cradleTip = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.95, 4), goldMat);
    cradleTip.rotation.x = Math.PI;
    cradleTip.rotation.y = Math.PI / 4;
    cradleTip.position.set(0, -1.08, 0);
    cradleTip.userData.noPlayerCollision = true;
    this.cradleGroup.add(cradleTip);

    const gemBezel = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), goldMat);
    gemBezel.scale.set(0.92, 1.18, 0.52);
    gemBezel.position.set(0, -0.45, 0.05);
    gemBezel.userData.noPlayerCollision = true;
    this.cradleGroup.add(gemBezel);

    const smallGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), crystalOuterMat);
    smallGem.scale.set(0.85, 1.15, 0.65);
    smallGem.position.set(0, -0.45, 0.2);
    smallGem.userData.noPlayerCollision = true;
    this.cradleGroup.add(smallGem);

    // G. Linh thạch chủ 6 cạnh đa diện & linh khí
    this.crystalGroup.position.set(0, 6.45, 0);
    this.group.add(this.crystalGroup);

    const radius = 0.76;
    const hTop = 1.95;
    const hBot = 1.45;
    const cylGeo = new THREE.CylinderGeometry(radius * 0.72, radius, (hTop + hBot) * 0.35, 6, 1, true);
    const topCone = new THREE.ConeGeometry(radius * 0.72, hTop * 0.85, 6, 1, true);
    topCone.translate(0, (hTop + hBot) * 0.175 + hTop * 0.425, 0);
    const botCone = new THREE.ConeGeometry(radius, hBot * 0.85, 6, 1, true);
    botCone.rotateX(Math.PI);
    botCone.translate(0, -(hTop + hBot) * 0.175 - hBot * 0.425, 0);

    this.mainCrystal.add(
      new THREE.Mesh(cylGeo, crystalOuterMat),
      new THREE.Mesh(topCone, crystalOuterMat),
      new THREE.Mesh(botCone, crystalOuterMat)
    );
    this.crystalGroup.add(this.mainCrystal);

    this.innerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), crystalCoreMat);
    this.innerCrystal.scale.set(0.75, 2.3, 0.75);
    this.crystalGroup.add(this.innerCrystal);

    this.crystalHalo = new THREE.Sprite(blueGlowMat);
    this.crystalHalo.scale.set(4.8, 6.6, 1);
    this.crystalGroup.add(this.crystalHalo);

    this.crystalLight = new THREE.PointLight(0x4bc8ff, 4.4, 22, 1.35);
    this.crystalLight.castShadow = false;
    this.crystalGroup.add(this.crystalLight);

    this.coreLight = new THREE.PointLight(0x3ab8ff, 2.2, 12, 1.5);
    this.coreLight.position.set(0, this.deck2Y + 0.4, 0);
    this.coreLight.castShadow = false;
    this.group.add(this.coreLight);

    for (let r = 0; r < 2; r++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const ang = t * Math.PI * 2 + r * Math.PI;
        const rad = 2.05 - t * 0.65;
        pts.push(new THREE.Vector3(Math.cos(ang) * rad, 3.1 + t * 4.0, Math.sin(ang) * rad));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.024, 6, false), energyRibbonMat);
      ribbon.userData.noPlayerCollision = true;
      this.group.add(ribbon);
      this.energyRings.push(ribbon);
    }

    const pGeo = new THREE.OctahedronGeometry(0.05, 0);
    const pMat = scope.trackMaterial(
      new THREE.MeshBasicMaterial({ color: 0xa6eaff, transparent: true, opacity: 0.8 })
    );
    for (let i = 0; i < 32; i++) {
      const p = new THREE.Mesh(pGeo, pMat);
      p.userData = {
        angle: Math.random() * Math.PI * 2,
        radius: 0.6 + Math.random() * 2.4,
        phase: Math.random(),
        speed: 0.2 + Math.random() * 0.26,
        baseY: this.deck2Y + 0.2,
        maxH: 6.0 + Math.random() * 2.4,
        noPlayerCollision: true
      };
      this.group.add(p);
      this.spiritParticles.push(p);
    }

    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.userData.isCameraCollider = false;
        if (obj.userData.isWalkable || obj.userData.isStairRamp) {
          obj.userData.isPlayerObstacle = true;
        } else if (obj.userData.noPlayerCollision) {
          obj.userData.isPlayerObstacle = false;
        }
      }
    });

    scene.add(this.group);
    scope.trackObject(this.group, true);
  }

  public update(elapsed: number, isHighlighted: boolean): void {
    const dt = this.lastElapsed > 0 ? Math.min(0.05, Math.max(0.001, elapsed - this.lastElapsed)) : 0.016;
    this.lastElapsed = elapsed;

    this.powerLevel = THREE.MathUtils.lerp(this.powerLevel, isHighlighted ? 1 : 0, Math.min(1, dt * 4.5));
    const speedMult = 1 + this.powerLevel * 2.2;

    this.crystalGroup.position.y = 6.45 + Math.sin(elapsed * 1.8) * 0.22 + this.powerLevel * 0.25;
    this.mainCrystal.rotation.y += dt * 0.48 * speedMult;
    this.innerCrystal.rotation.y -= dt * 0.72 * speedMult;

    this.cradleGroup.position.y = 4.45 + Math.sin(elapsed * 1.8 - 0.8) * 0.12;
    this.cradleGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.07;

    const pulse = 0.86 + Math.sin(elapsed * 3.2) * 0.14;
    this.crystalLight.intensity = (4.2 + this.powerLevel * 4.5) * pulse;
    this.coreLight.intensity = (2.0 + this.powerLevel * 3.0) * pulse;
    this.runeDiscMat.emissiveIntensity = 0.5 + this.powerLevel * 0.85;
    this.crystalHalo.scale.set(4.8 + this.powerLevel * 1.8, 6.6 + this.powerLevel * 2.2, 1);

    const nf = Environment.currentNightFactor;
    const warmInt = 1.6 + nf * 2.4;
    const haloOp = 0.52 + nf * 0.43;
    this.lanternGlassMat.emissiveIntensity = 1.4 + nf * 2.2;
    for (let i = 0; i < this.warmLights.length; i++) {
      this.warmLights[i].intensity = warmInt;
    }
    for (let i = 0; i < this.warmHalos.length; i++) {
      (this.warmHalos[i].material as THREE.SpriteMaterial).opacity = haloOp;
    }

    this.energyRings.forEach((ring, idx) => {
      ring.rotation.y = elapsed * (0.42 + idx * 0.18) * speedMult * (idx === 0 ? 1 : -1);
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.22 + this.powerLevel * 0.38;
    });

    for (let i = 0; i < this.spiritParticles.length; i++) {
      const p = this.spiritParticles[i];
      const d = p.userData;
      const cycle = (elapsed * d.speed * speedMult + d.phase) % 1;
      const ang = d.angle + cycle * 2.2;
      const r = d.radius * (1 - cycle * 0.45);
      p.position.set(Math.cos(ang) * r, d.baseY + cycle * d.maxH, Math.sin(ang) * r);
      p.scale.setScalar(Math.sin(cycle * Math.PI) * (0.75 + this.powerLevel * 0.5));
    }
  }
}
