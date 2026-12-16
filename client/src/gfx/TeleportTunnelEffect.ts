import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const CONFIG = {
  tunnelLength: 200,
  tunnelRadius: 19.0,
  spiralTurns: 6.5,
  spiralSegments: 420,
  starCount: 550,
  backdropStarCount: 380,
  crystalCount: 36,
  asteroidCount: 18,
  lightningCount: 12,
  speedLineCount: 75,
  flareCount: 10,
  baseCameraZ: 14,
  baseFov: 70,
  maxWarpFov: 138,
};

function drawAncientSealGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  index: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size * 0.44;
  const type = index % 16;

  ctx.beginPath();
  switch (type) {
    case 0:
      ctx.moveTo(-s * 0.85, -s * 0.72);
      ctx.quadraticCurveTo(0, -s * 0.92, s * 0.85, -s * 0.72);
      ctx.moveTo(-s * 0.68, -s * 0.2);
      ctx.lineTo(s * 0.68, -s * 0.2);
      ctx.moveTo(0, -s * 0.78);
      ctx.lineTo(0, s * 0.88);
      ctx.moveTo(-s * 0.78, s * 0.82);
      ctx.quadraticCurveTo(-s * 0.2, s * 0.1, 0, -s * 0.2);
      ctx.moveTo(s * 0.78, s * 0.82);
      ctx.quadraticCurveTo(s * 0.2, s * 0.1, 0, -s * 0.2);
      break;
    case 1:
      ctx.arc(0, 0, s * 0.76, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.55, 0);
      ctx.lineTo(s * 0.55, 0);
      ctx.moveTo(0, -s * 0.25);
      ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
      break;
    case 2:
      ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2);
      ctx.moveTo(0, -s * 0.8);
      ctx.bezierCurveTo(s * 0.55, -s * 0.45, -s * 0.55, s * 0.45, 0, s * 0.8);
      ctx.moveTo(s * 0.18, -s * 0.36);
      ctx.arc(0, -s * 0.36, s * 0.14, 0, Math.PI * 2);
      ctx.moveTo(s * 0.18, s * 0.36);
      ctx.arc(0, s * 0.36, s * 0.14, 0, Math.PI * 2);
      break;
    case 3:
      ctx.moveTo(-s * 0.82, -s * 0.75);
      ctx.lineTo(s * 0.82, -s * 0.75);
      ctx.moveTo(0, -s * 0.75);
      ctx.lineTo(0, s * 0.15);
      ctx.moveTo(-s * 0.65, -s * 0.32);
      ctx.quadraticCurveTo(-s * 0.85, s * 0.2, -s * 0.3, s * 0.2);
      ctx.quadraticCurveTo(0, s * 0.2, 0, -s * 0.1);
      ctx.moveTo(s * 0.65, -s * 0.32);
      ctx.quadraticCurveTo(s * 0.85, s * 0.2, s * 0.3, s * 0.2);
      ctx.moveTo(-s * 0.55, s * 0.55);
      ctx.quadraticCurveTo(0, s * 0.95, s * 0.55, s * 0.55);
      break;
    case 4:
      ctx.moveTo(-s * 0.8, -s * 0.75);
      ctx.lineTo(s * 0.8, -s * 0.75);
      ctx.moveTo(-s * 0.68, -s * 0.75);
      ctx.lineTo(-s * 0.68, s * 0.82);
      ctx.moveTo(s * 0.68, -s * 0.75);
      ctx.lineTo(s * 0.68, s * 0.82);
      ctx.moveTo(-s * 0.35, -s * 0.35);
      ctx.rect(-s * 0.35, -s * 0.35, s * 0.7, s * 0.45);
      ctx.moveTo(-s * 0.45, s * 0.45);
      ctx.lineTo(s * 0.45, s * 0.45);
      ctx.moveTo(0, s * 0.1);
      ctx.lineTo(0, s * 0.85);
      break;
    case 5:
      ctx.moveTo(0, -s * 0.88);
      ctx.quadraticCurveTo(s * 0.1, 0, -s * 0.75, s * 0.82);
      ctx.moveTo(0, -s * 0.88);
      ctx.quadraticCurveTo(-s * 0.1, 0, s * 0.75, s * 0.82);
      ctx.moveTo(-s * 0.72, -s * 0.25);
      ctx.quadraticCurveTo(-s * 0.45, s * 0.15, -s * 0.25, s * 0.1);
      ctx.moveTo(s * 0.72, -s * 0.25);
      ctx.quadraticCurveTo(s * 0.45, s * 0.15, s * 0.25, s * 0.1);
      break;
    case 6:
      ctx.moveTo(0, -s * 0.86);
      ctx.bezierCurveTo(-s * 0.3, -s * 0.2, s * 0.3, s * 0.2, 0, s * 0.86);
      ctx.moveTo(-s * 0.62, -s * 0.68);
      ctx.bezierCurveTo(-s * 0.85, -s * 0.15, -s * 0.35, s * 0.25, -s * 0.62, s * 0.75);
      ctx.moveTo(s * 0.62, -s * 0.68);
      ctx.bezierCurveTo(s * 0.85, -s * 0.15, s * 0.35, s * 0.25, s * 0.62, s * 0.75);
      break;
    case 7:
      ctx.moveTo(-s * 0.82, s * 0.72);
      ctx.lineTo(s * 0.82, s * 0.72);
      ctx.moveTo(-s * 0.72, s * 0.72);
      ctx.quadraticCurveTo(-s * 0.72, -s * 0.3, -s * 0.42, -s * 0.3);
      ctx.moveTo(s * 0.72, s * 0.72);
      ctx.quadraticCurveTo(s * 0.72, -s * 0.3, s * 0.42, -s * 0.3);
      ctx.moveTo(0, s * 0.72);
      ctx.lineTo(0, -s * 0.88);
      ctx.moveTo(-s * 0.32, -s * 0.15);
      ctx.lineTo(s * 0.32, -s * 0.15);
      break;
    case 8:
      ctx.moveTo(0, -s * 0.88);
      ctx.lineTo(0, -s * 0.55);
      ctx.moveTo(-s * 0.65, -s * 0.55);
      ctx.lineTo(s * 0.65, -s * 0.55);
      ctx.moveTo(0, -s * 0.55);
      ctx.bezierCurveTo(-s * 0.78, -s * 0.15, s * 0.78, s * 0.15, 0, s * 0.52);
      ctx.bezierCurveTo(-s * 0.72, s * 0.78, s * 0.72, s * 0.88, s * 0.48, s * 0.42);
      break;
    case 9:
      ctx.moveTo(0, -s * 0.88);
      ctx.lineTo(0, s * 0.88);
      ctx.moveTo(-s * 0.82, 0);
      ctx.lineTo(s * 0.82, 0);
      ctx.moveTo(-s * 0.52, -s * 0.52);
      ctx.lineTo(s * 0.52, -s * 0.52);
      ctx.lineTo(s * 0.52, s * 0.52);
      ctx.lineTo(-s * 0.52, s * 0.52);
      ctx.closePath();
      break;
    case 10:
      ctx.moveTo(s * 0.35, -s * 0.82);
      ctx.bezierCurveTo(-s * 0.78, -s * 0.55, -s * 0.78, s * 0.55, s * 0.35, s * 0.82);
      ctx.bezierCurveTo(-s * 0.15, s * 0.35, -s * 0.15, -s * 0.35, s * 0.35, -s * 0.82);
      ctx.moveTo(-s * 0.28, -s * 0.15);
      ctx.lineTo(s * 0.15, -s * 0.15);
      ctx.moveTo(-s * 0.28, s * 0.22);
      ctx.lineTo(s * 0.15, s * 0.22);
      break;
    case 11:
      ctx.moveTo(-s * 0.75, -s * 0.72);
      ctx.lineTo(s * 0.75, -s * 0.72);
      ctx.moveTo(-s * 0.52, -s * 0.32);
      ctx.lineTo(s * 0.52, -s * 0.32);
      ctx.moveTo(0, -s * 0.32);
      ctx.bezierCurveTo(-s * 0.75, s * 0.05, -s * 0.75, s * 0.82, 0, s * 0.78);
      ctx.bezierCurveTo(s * 0.65, s * 0.75, s * 0.65, s * 0.15, s * 0.15, s * 0.22);
      break;
    case 12:
      ctx.moveTo(-s * 0.65, -s * 0.78);
      ctx.lineTo(s * 0.65, -s * 0.78);
      ctx.moveTo(-s * 0.55, -s * 0.45);
      ctx.quadraticCurveTo(-s * 0.72, s * 0.28, 0, s * 0.28);
      ctx.quadraticCurveTo(s * 0.72, s * 0.28, s * 0.55, -s * 0.45);
      ctx.moveTo(-s * 0.48, s * 0.25);
      ctx.lineTo(-s * 0.68, s * 0.85);
      ctx.moveTo(s * 0.48, s * 0.25);
      ctx.lineTo(s * 0.68, s * 0.85);
      ctx.moveTo(0, -s * 0.45);
      ctx.lineTo(0, s * 0.85);
      break;
    case 13:
      ctx.moveTo(0, -s * 0.9);
      ctx.lineTo(0, s * 0.9);
      ctx.moveTo(-s * 0.72, -s * 0.35);
      ctx.quadraticCurveTo(0, -s * 0.75, s * 0.72, -s * 0.35);
      ctx.moveTo(-s * 0.55, s * 0.15);
      ctx.quadraticCurveTo(0, -s * 0.2, s * 0.55, s * 0.15);
      ctx.moveTo(-s * 0.38, s * 0.65);
      ctx.lineTo(s * 0.38, s * 0.65);
      break;
    case 14:
      ctx.moveTo(-s * 0.75, -s * 0.62);
      ctx.lineTo(s * 0.75, -s * 0.62);
      ctx.moveTo(-s * 0.75, 0);
      ctx.lineTo(-s * 0.16, 0);
      ctx.moveTo(s * 0.16, 0);
      ctx.lineTo(s * 0.75, 0);
      ctx.moveTo(-s * 0.75, s * 0.62);
      ctx.lineTo(s * 0.75, s * 0.62);
      ctx.moveTo(0, -s * 0.85);
      ctx.lineTo(0, -s * 0.62);
      ctx.moveTo(0, s * 0.62);
      ctx.lineTo(0, s * 0.85);
      break;
    case 15:
      ctx.moveTo(0, -s * 0.85);
      ctx.lineTo(s * 0.72, 0);
      ctx.lineTo(0, s * 0.85);
      ctx.lineTo(-s * 0.72, 0);
      ctx.closePath();
      ctx.moveTo(-s * 0.35, -s * 0.35);
      ctx.lineTo(s * 0.35, s * 0.35);
      ctx.moveTo(s * 0.35, -s * 0.35);
      ctx.lineTo(-s * 0.35, s * 0.35);
      break;
  }
  ctx.stroke();
  ctx.restore();
}

function createSpiralRibbonTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0.0, 'rgba(8, 5, 2, 0.0)');
  bgGrad.addColorStop(0.18, 'rgba(18, 12, 4, 0.34)');
  bgGrad.addColorStop(0.5, 'rgba(24, 16, 5, 0.42)');
  bgGrad.addColorStop(0.82, 'rgba(18, 12, 4, 0.34)');
  bgGrad.addColorStop(1.0, 'rgba(8, 5, 2, 0.0)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const drawBorderLine = (y: number, lineWidth: number, color: string, blur: number) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.shadowColor = '#ffaa22';
    ctx.shadowBlur = blur;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    ctx.restore();
  };

  drawBorderLine(26, 3.5, '#ffd269', 10);
  drawBorderLine(26, 1.4, '#fff9e6', 3);
  drawBorderLine(41, 1.4, 'rgba(255, 200, 90, 0.65)', 4);
  drawBorderLine(height - 41, 1.4, 'rgba(255, 200, 90, 0.65)', 4);
  drawBorderLine(height - 26, 3.5, '#ffd269', 10);
  drawBorderLine(height - 26, 1.4, '#fff9e6', 3);

  const glyphCount = 32;
  const cellW = width / glyphCount;
  const centerY = height / 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < glyphCount; i++) {
    const cx = (i + 0.5) * cellW;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 195, 85, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(i * cellW, 46);
    ctx.lineTo(i * cellW, height - 46);
    ctx.stroke();

    ctx.fillStyle = '#fff3c4';
    ctx.shadowColor = '#ffaa22';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(i * cellW, 33.5, 2.5, 0, Math.PI * 2);
    ctx.arc(i * cellW, height - 33.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 155, 25, 0.85)';
    ctx.lineWidth = 7;
    ctx.shadowColor = '#ff8c00';
    ctx.shadowBlur = 14;
    drawAncientSealGlyph(ctx, cx, centerY, 120, i * 3 + 1);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = '#ffda75';
    ctx.lineWidth = 3.8;
    ctx.shadowColor = '#ffcc44';
    ctx.shadowBlur = 6;
    drawAncientSealGlyph(ctx, cx, centerY, 120, i * 3 + 1);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = '#fffdf2';
    ctx.lineWidth = 1.6;
    drawAncientSealGlyph(ctx, cx, centerY, 120, i * 3 + 1);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createAccentThreadTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.shadowColor = '#ffaa00';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();

  const dots = 48;
  const step = width / dots;
  for (let i = 0; i < dots; i++) {
    const x = (i + 0.5) * step;
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.arc(x, height / 2, i % 3 === 0 ? 7 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSpiralRibbonGeometry(opts: {
  turns: number;
  segments: number;
  zStart: number;
  zEnd: number;
  rStart: number;
  rEnd: number;
  widthStart: number;
  widthEnd: number;
  angleOffset?: number;
}): THREE.BufferGeometry {
  const { turns, segments, zStart, zEnd, rStart, rEnd, widthStart, widthEnd, angleOffset = 0 } = opts;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * turns * Math.PI * 2 + angleOffset;
    const radiusCurve = Math.pow(1 - t, 1.28);
    const r = rEnd + (rStart - rEnd) * radiusCurve;
    const z = zStart + (zEnd - zStart) * t;
    const halfW = (widthEnd + (widthStart - widthEnd) * Math.pow(1 - t, 1.15)) * 0.5;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    positions.push(
      cosA * r,
      sinA * r,
      z + halfW,
      cosA * (r * 0.96),
      sinA * (r * 0.96),
      z - halfW
    );
    uvs.push(t, 1, t, 0);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Real-time 3D Spatial Teleportation Tunnel replacing the static MP4 video.
 * Choreographed sequence:
 * 1) Rune Spiral fades in & rotates first (0.0s - 1.1s)
 * 2) Cosmic Space & Wormhole Nebula emerge (1.1s - 2.3s)
 * 3) Hyperspace Warp Plunge & Cyan-White Flash (2.3s - 4.1s)
 * 4) Smooth Fade-Out revealing the newly loaded destination map.
 */
export class TeleportTunnelEffect {
  private readonly container: HTMLElement;
  private readonly hyperspaceOverlay: HTMLElement;
  private readonly flashOverlay: HTMLElement;
  private readonly flashCore: HTMLElement;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private bloomPass!: UnrealBloomPass;

  private spiralGroup!: THREE.Group;
  private mainRibbonMat!: THREE.ShaderMaterial;
  private accentRibbonMat!: THREE.ShaderMaterial;
  private tunnelMesh!: THREE.Mesh;
  private tunnelMat!: THREE.ShaderMaterial;
  private coreSprite!: THREE.Sprite;
  private coreOuterSprite!: THREE.Sprite;
  private starFieldMesh!: THREE.Points;
  private starFieldMat!: THREE.PointsMaterial;
  private starSpeeds!: Float32Array;
  private backdropStarsMesh!: THREE.Points;
  private backdropStarsMat!: THREE.PointsMaterial;

  private crystals: Array<{
    mesh: THREE.Mesh;
    speed: number;
    rotSpeed: THREE.Vector3;
    orbitSpeed: number;
  }> = [];
  private asteroids: Array<{
    mesh: THREE.Mesh;
    speed: number;
    rotSpeed: THREE.Vector3;
  }> = [];
  private lightningBolts: Array<{
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    angle: number;
    zStart: number;
    length: number;
    width: number;
    speed: number;
    flickerTimer: number;
  }> = [];
  private speedRays: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseLen: number;
    speed: number;
    baseOpacity: number;
  }> = [];
  private runeFlares: Array<{
    sprite: THREE.Sprite;
    t: number;
    speed: number;
    phase: number;
  }> = [];

  private rafId: number | null = null;
  private lastTimeMs = 0;
  private elapsed = 0;
  private simTime = 0;
  private initialized = false;
  private isRunning = false;
  private isWarping = false;
  private warpProgress = 0;
  private warpMultiplier = 1.0;
  private cameraZ = CONFIG.baseCameraZ;
  private cameraRoll = 0;
  private warpResetDone = false;
  private bloomBase = 0.52;
  private resizeHandler = () => this.onResize();

  constructor(
    container: HTMLElement,
    hyperspaceOverlay: HTMLElement,
    flashOverlay: HTMLElement,
    flashCore: HTMLElement
  ) {
    this.container = container;
    this.hyperspaceOverlay = hyperspaceOverlay;
    this.flashOverlay = flashOverlay;
    this.flashCore = flashCore;
  }

  private ensureInit(): void {
    if (this.initialized) return;
    this.initialized = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x010208);
    this.scene.fog = new THREE.FogExp2(0x010208, 0.0052);

    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.camera = new THREE.PerspectiveCamera(CONFIG.baseFov, w / h, 0.1, 420);
    this.camera.position.set(0, 0, CONFIG.baseCameraZ);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.85;
    this.container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), this.bloomBase, 0.42, 0.66);
    this.composer.addPass(this.bloomPass);

    this.scene.add(new THREE.AmbientLight(0x28365e, 1.1));
    const cyanLight = new THREE.PointLight(0x00e5ff, 4.5, 160);
    cyanLight.position.set(0, 0, -40);
    this.scene.add(cyanLight);
    const purpleLight = new THREE.PointLight(0xa855f7, 3.8, 120);
    purpleLight.position.set(12, -10, -10);
    this.scene.add(purpleLight);
    const goldLight = new THREE.PointLight(0xffcc55, 2.5, 90);
    goldLight.position.set(-10, 10, 5);
    this.scene.add(goldLight);

    this.createCosmicStarfield();
    this.createWormholeTunnel();
    this.createContinuousRuneSpiral();
    this.createCenterSingularity();
    this.createRuneStarFlares();
    this.createCrystalShards();
    this.createCosmicAsteroids();
    this.createLightningArcs();
    this.createSpeedLines();

    window.addEventListener('resize', this.resizeHandler);
  }

  public prewarm(): void {
    this.ensureInit();
    this.composer.render();
  }

  public start(): void {
    this.ensureInit();
    this.onResize();

    this.elapsed = 0;
    this.simTime = 0;
    this.isWarping = false;
    this.warpProgress = 0;
    this.warpMultiplier = 1.0;
    this.cameraZ = CONFIG.baseCameraZ;
    this.cameraRoll = 0;
    this.warpResetDone = false;
    this.camera.fov = CONFIG.baseFov;
    this.camera.updateProjectionMatrix();

    this.hyperspaceOverlay.style.opacity = '0';
    this.flashOverlay.style.opacity = '0';
    this.flashCore.style.opacity = '0';

    if (!this.isRunning) {
      this.isRunning = true;
      this.lastTimeMs = performance.now();
      this.rafId = requestAnimationFrame((now) => this.loop(now));
    }
  }

  public async playWarpAndFinish(): Promise<void> {
    if (!this.isRunning) return;

    // Ensure at least Phase 1 (runes) + Phase 2 (space emerging) have played before warp plunge
    const minPreWarpMs = Math.max(0, (2.25 - this.elapsed) * 1000);
    if (minPreWarpMs > 0) {
      await new Promise((r) => window.setTimeout(r, minPreWarpMs));
    }

    this.isWarping = true;
    this.warpProgress = 0;
    this.warpResetDone = false;

    // Wait for warp plunge & bright flash peak (~1.85s) before fading out to reveal arrived map
    await new Promise((r) => window.setTimeout(r, 1850));
  }

  public stop(): void {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.hyperspaceOverlay.style.opacity = '0';
    this.flashOverlay.style.opacity = '0';
    this.flashCore.style.opacity = '0';
  }

  private onResize(): void {
    if (!this.initialized) return;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  private createSoftGlowParticleTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.5, 'rgba(220, 242, 255, 0.28)');
    grad.addColorStop(0.8, 'rgba(180, 220, 255, 0.06)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createCosmicStarfield(): void {
    const particleTexture = this.createSoftGlowParticleTexture();
    const starPalette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xb8ecff),
      new THREE.Color(0xd8b4fe),
      new THREE.Color(0xffe7b3),
      new THREE.Color(0x60a5fa),
    ];

    const positions = new Float32Array(CONFIG.starCount * 3);
    const colors = new Float32Array(CONFIG.starCount * 3);
    this.starSpeeds = new Float32Array(CONFIG.starCount);

    for (let i = 0; i < CONFIG.starCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 14 + Math.random() * 52;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = Math.sin(angle) * radius;
      positions[i * 3 + 2] = -Math.random() * CONFIG.tunnelLength + 15;
      const col = starPalette[i % starPalette.length];
      const b = 0.55 + Math.random() * 0.45;
      colors[i * 3] = col.r * b;
      colors[i * 3 + 1] = col.g * b;
      colors[i * 3 + 2] = col.b * b;
      this.starSpeeds[i] = 16 + Math.random() * 26;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.starFieldMat = new THREE.PointsMaterial({
      size: 1.15,
      map: particleTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      alphaTest: 0.005,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starFieldMesh = new THREE.Points(geo, this.starFieldMat);
    this.scene.add(this.starFieldMesh);

    const bgPos = new Float32Array(CONFIG.backdropStarCount * 3);
    const bgColors = new Float32Array(CONFIG.backdropStarCount * 3);
    for (let i = 0; i < CONFIG.backdropStarCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 175 + Math.random() * 90;
      bgPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      bgPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      bgPos[i * 3 + 2] = -Math.abs(r * Math.cos(phi)) - 10;
      const col = starPalette[i % starPalette.length];
      const b = 0.4 + Math.random() * 0.55;
      bgColors[i * 3] = col.r * b;
      bgColors[i * 3 + 1] = col.g * b;
      bgColors[i * 3 + 2] = col.b * b;
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
    bgGeo.setAttribute('color', new THREE.BufferAttribute(bgColors, 3));
    this.backdropStarsMat = new THREE.PointsMaterial({
      size: 1.9,
      map: particleTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      alphaTest: 0.005,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.backdropStarsMesh = new THREE.Points(bgGeo, this.backdropStarsMat);
    this.scene.add(this.backdropStarsMesh);
  }

  private createWormholeTunnel(): void {
    const geo = new THREE.CylinderGeometry(CONFIG.tunnelRadius * 0.1, CONFIG.tunnelRadius, CONFIG.tunnelLength, 48, 48, true);
    geo.rotateX(-Math.PI / 2);

    this.tunnelMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float zNorm = clamp((pos.z + 100.0) / 200.0, 0.0, 1.0);
          float pin = pow(zNorm, 1.6);
          pos.x += sin(pos.z * 0.035 - uTime * 1.1) * 1.0 * pin;
          pos.y += cos(pos.z * 0.03 - uTime * 0.9) * 0.85 * pin;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uDensity;
        float hash3(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash3(i), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
            mix(mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
            f.z
          );
        }
        float fbm3(vec3 p) {
          float v = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 4; i++) {
            v += amp * noise3(p);
            p = p * 2.03 + vec3(13.1, 7.7, 5.3);
            amp *= 0.5;
          }
          return v;
        }
        void main() {
          float angle = vUv.x * 6.28318530718;
          float twist = vUv.y * 12.0 + uTime * 1.55;
          float theta1 = angle + vUv.y * 10.5 + uTime * 0.45;
          float theta2 = angle + vUv.y * 14.0 - uTime * 0.35;
          float n1 = fbm3(vec3(cos(theta1) * 1.85, sin(theta1) * 1.85, vUv.y * 9.0 + uTime * 1.85));
          float n2 = fbm3(vec3(cos(theta2) * 3.1, sin(theta2) * 3.1, vUv.y * 15.0 + uTime * 2.95));
          float swirl = sin(angle * 3.0 + twist + n1 * 4.2) * 0.5 + 0.5;
          float filaments = pow(max(0.0, sin(angle * 5.0 + twist * 1.2 + n2 * 5.0) * 0.5 + 0.5), 3.0);
          float nebula = pow(n1 * 0.55 + n2 * 0.45, 1.35) * (0.4 + 0.6 * swirl);
          float mask = smoothstep(0.18, 0.75, nebula + filaments * 0.28);

          vec3 color = mix(vec3(0.01, 0.015, 0.05), vec3(0.62, 0.16, 1.0), smoothstep(0.14, 0.58, n1));
          color = mix(color, vec3(0.06, 0.42, 1.0), smoothstep(0.28, 0.72, swirl));
          color += vec3(0.85, 0.25, 1.0) * pow(max(0.0, n1 * (1.0 - swirl)), 1.9) * 0.75;
          color += vec3(0.08, 0.92, 1.0) * (pow(max(0.0, n2 * swirl), 1.9) * 0.95 + filaments * 0.55);
          color += vec3(0.35, 0.78, 1.0) * smoothstep(0.62, 1.0, vUv.y) * 0.55;
          color = min(color * 0.82, vec3(1.15));

          float edgeFade = smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
          gl_FragColor = vec4(color, mask * edgeFade * 0.66 * uDensity);
        }
      `,
      uniforms: { uTime: { value: 0 }, uDensity: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
    });

    this.tunnelMesh = new THREE.Mesh(geo, this.tunnelMat);
    this.tunnelMesh.position.z = -CONFIG.tunnelLength * 0.5 + 18;
    this.scene.add(this.tunnelMesh);
  }

  private createContinuousRuneSpiral(): void {
    this.spiralGroup = new THREE.Group();
    this.scene.add(this.spiralGroup);

    const spiralVertexShader = `
      varying vec2 vUv;
      varying float vDepth;
      varying float vRadiusFactor;
      uniform float uTime;
      uniform float uWarp;
      uniform float uWobbleAmp;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float angle = atan(pos.y, pos.x);
        float t = uv.x;
        float endPin = pow(max(0.0, 1.0 - t), 1.85);
        float radialWave =
          sin(angle * 2.0 - uTime * 1.35 + t * 10.0) * 0.10 +
          cos(angle * 3.0 + uTime * 0.95 + t * 16.0) * 0.065 +
          sin(t * 22.0 + uTime * 2.4) * 0.045;
        pos.xy *= 1.0 + radialWave * uWobbleAmp * endPin;
        float swayStrength = endPin * (1.0 + uWarp * 0.4);
        pos.x += sin(pos.z * 0.036 - uTime * 1.15) * 1.35 * swayStrength;
        pos.y += cos(pos.z * 0.031 - uTime * 0.92) * 1.15 * swayStrength;
        pos.z += sin(angle * 2.0 + uTime * 1.6 + t * 12.0) * 1.15 * uWobbleAmp * endPin;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vDepth = -mvPosition.z;
        vRadiusFactor = 1.0 - t;
        gl_Position = projectionMatrix * mvPosition;
      }
    `;

    const spiralFragmentShader = `
      varying vec2 vUv;
      varying float vDepth;
      varying float vRadiusFactor;
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uUvOffset;
      uniform float uUvRepeat;
      uniform float uOpacity;
      uniform float uGlowBoost;
      void main() {
        vec4 tex = texture2D(uMap, vec2(vUv.x * uUvRepeat + uUvOffset, vUv.y));
        if (tex.a < 0.02) discard;
        float energyWave = 0.78 + 0.36 * sin(vUv.x * 28.0 + uTime * 4.5);
        float sparkle = pow(max(0.0, sin(vUv.x * 55.0 + uTime * 7.0)), 8.0) * 0.7;
        float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
        vec3 goldCore = mix(vec3(1.0, 0.62, 0.14), vec3(1.0, 0.96, 0.82), smoothstep(0.45, 0.95, luma));
        vec3 finalColor = tex.rgb * goldCore * (1.08 + uGlowBoost * (energyWave + sparkle));
        float nearFade = smoothstep(2.0, 14.0, vDepth);
        float farFade = smoothstep(0.0, 0.08, vRadiusFactor);
        gl_FragColor = vec4(finalColor, tex.a * uOpacity * nearFade * farFade);
      }
    `;

    const mainTex = createSpiralRibbonTexture();
    const mainGeo = createSpiralRibbonGeometry({
      turns: CONFIG.spiralTurns,
      segments: CONFIG.spiralSegments,
      zStart: 12,
      zEnd: -CONFIG.tunnelLength + 18,
      rStart: 15.2,
      rEnd: 0.12,
      widthStart: 4.4,
      widthEnd: 0.22,
      angleOffset: 0,
    });
    this.mainRibbonMat = new THREE.ShaderMaterial({
      vertexShader: spiralVertexShader,
      fragmentShader: spiralFragmentShader,
      uniforms: {
        uMap: { value: mainTex },
        uTime: { value: 0 },
        uWarp: { value: 0 },
        uWobbleAmp: { value: 1.0 },
        uUvOffset: { value: 0 },
        uUvRepeat: { value: 3.4 },
        uOpacity: { value: 0 },
        uGlowBoost: { value: 0.62 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });
    this.spiralGroup.add(new THREE.Mesh(mainGeo, this.mainRibbonMat));

    const accentTex = createAccentThreadTexture();
    const accentGeo = createSpiralRibbonGeometry({
      turns: CONFIG.spiralTurns,
      segments: CONFIG.spiralSegments,
      zStart: 12,
      zEnd: -CONFIG.tunnelLength + 18,
      rStart: 16.0,
      rEnd: 0.16,
      widthStart: 1.25,
      widthEnd: 0.1,
      angleOffset: Math.PI,
    });
    this.accentRibbonMat = new THREE.ShaderMaterial({
      vertexShader: spiralVertexShader,
      fragmentShader: spiralFragmentShader,
      uniforms: {
        uMap: { value: accentTex },
        uTime: { value: 0 },
        uWarp: { value: 0 },
        uWobbleAmp: { value: 1.12 },
        uUvOffset: { value: 0 },
        uUvRepeat: { value: 4.0 },
        uOpacity: { value: 0 },
        uGlowBoost: { value: 0.45 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.spiralGroup.add(new THREE.Mesh(accentGeo, this.accentRibbonMat));
  }

  private createRuneStarFlares(): void {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half * 0.55);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.3, 'rgba(255, 232, 165, 0.85)');
    grad.addColorStop(1.0, 'rgba(255, 170, 40, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(half, half);
    for (let i = 0; i < 2; i++) {
      ctx.rotate((Math.PI / 2) * i);
      const rayGrad = ctx.createLinearGradient(-half, 0, half, 0);
      rayGrad.addColorStop(0.0, 'rgba(255, 210, 110, 0.0)');
      rayGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
      rayGrad.addColorStop(1.0, 'rgba(255, 210, 110, 0.0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, half * 0.95, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    const flareTex = new THREE.CanvasTexture(canvas);
    flareTex.colorSpace = THREE.SRGBColorSpace;

    for (let i = 0; i < CONFIG.flareCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: flareTex,
        color: i % 3 === 0 ? 0xfff3c4 : 0xffd166,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      this.spiralGroup.add(sprite);
      this.runeFlares.push({
        sprite,
        t: Math.random(),
        speed: 0.08 + Math.random() * 0.08,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private createCenterSingularity(): void {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.18, 'rgba(220, 252, 255, 0.95)');
    grad.addColorStop(0.42, 'rgba(56, 210, 255, 0.55)');
    grad.addColorStop(0.72, 'rgba(139, 92, 246, 0.18)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const coreTex = new THREE.CanvasTexture(canvas);
    coreTex.colorSpace = THREE.SRGBColorSpace;

    this.coreSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: coreTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.coreSprite.position.set(0, 0, -CONFIG.tunnelLength + 18);
    this.coreSprite.scale.set(20, 20, 1);
    this.scene.add(this.coreSprite);

    this.coreOuterSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: coreTex,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.coreOuterSprite.position.set(0, 0, -CONFIG.tunnelLength + 18);
    this.coreOuterSprite.scale.set(42, 42, 1);
    this.scene.add(this.coreOuterSprite);
  }

  private createCrystalShards(): void {
    const crystalGeo = new THREE.OctahedronGeometry(1.0, 0);
    crystalGeo.scale(0.42, 1.65, 0.42);
    const edgesGeo = new THREE.EdgesGeometry(crystalGeo);
    const crystalColors = [0x00e5ff, 0x38bdf8, 0x60a5fa, 0x22d3ee, 0xa855f7];

    for (let i = 0; i < CONFIG.crystalCount; i++) {
      const col = crystalColors[i % crystalColors.length];
      const isPurple = col === 0xa855f7;
      const mat = new THREE.MeshPhysicalMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: isPurple ? 0.65 : 0.55,
        roughness: 0.1,
        metalness: 0.15,
        transparent: true,
        opacity: 0,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(crystalGeo, mat);
      const edgeMat = new THREE.LineBasicMaterial({
        color: isPurple ? 0xf5d0fe : 0xe0faff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      mesh.add(new THREE.LineSegments(edgesGeo, edgeMat));
      this.resetCrystal(mesh, true);
      this.scene.add(mesh);
      this.crystals.push({
        mesh,
        speed: 26 + Math.random() * 30,
        rotSpeed: new THREE.Vector3((Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2),
        orbitSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.25 + Math.random() * 0.45),
      });
    }
  }

  private resetCrystal(mesh: THREE.Mesh, initial = false): void {
    const angle = Math.random() * Math.PI * 2;
    const radius = 5.5 + Math.random() * 11.5;
    mesh.position.set(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      initial ? -Math.random() * CONFIG.tunnelLength + 12 : -CONFIG.tunnelLength + 20
    );
    mesh.scale.setScalar(0.45 + Math.random() * 1.15);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  }

  private createCosmicAsteroids(): void {
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x26293d,
      emissive: 0x101324,
      roughness: 0.9,
      metalness: 0.2,
      flatShading: true,
      transparent: true,
      opacity: 0,
    });
    for (let i = 0; i < CONFIG.asteroidCount; i++) {
      const mesh = new THREE.Mesh(rockGeo, rockMat);
      this.resetAsteroid(mesh, true);
      this.scene.add(mesh);
      this.asteroids.push({
        mesh,
        speed: 15 + Math.random() * 18,
        rotSpeed: new THREE.Vector3((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4),
      });
    }
  }

  private resetAsteroid(mesh: THREE.Mesh, initial = false): void {
    const angle = Math.random() * Math.PI * 2;
    const radius = 12.5 + Math.random() * 14.0;
    mesh.position.set(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      initial ? -Math.random() * CONFIG.tunnelLength + 10 : -CONFIG.tunnelLength + 15
    );
    mesh.scale.set(0.4 + Math.random() * 1.1, 0.4 + Math.random() * 0.9, 0.4 + Math.random() * 1.1);
  }

  private generateLightningPoints(angleStart: number, zStart: number, length: number): THREE.Vector3[] {
    const pts: THREE.Vector3[] = [];
    const segments = 14;
    let currentAngle = angleStart;
    const currentRadius = 8.5 + Math.random() * 6.0;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const z = zStart + t * length;
      const depthScale = Math.max(0.12, (z + CONFIG.tunnelLength) / CONFIG.tunnelLength);
      const r = currentRadius * (0.22 + 0.78 * depthScale) + (Math.random() - 0.5) * 2.4;
      currentAngle += (Math.random() - 0.5) * 0.42;
      pts.push(new THREE.Vector3(Math.cos(currentAngle) * r, Math.sin(currentAngle) * r, z));
    }
    return pts;
  }

  private buildLightningRibbonGeometry(pts: THREE.Vector3[], width: number): THREE.BufferGeometry {
    const segCount = pts.length - 1;
    const positions = new Float32Array(pts.length * 4 * 3);
    const uvs = new Float32Array(pts.length * 4 * 2);
    const indices: number[] = [];
    const dir = new THREE.Vector3();
    const side1 = new THREE.Vector3();
    const side2 = new THREE.Vector3();
    const refUp = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i < segCount) dir.subVectors(pts[i + 1], p).normalize();
      else dir.subVectors(p, pts[i - 1]).normalize();
      if (Math.abs(dir.y) > 0.92) refUp.set(1, 0, 0);
      else refUp.set(0, 1, 0);
      side1.crossVectors(dir, refUp).normalize();
      side2.crossVectors(dir, side1).normalize();
      const t = i / segCount;
      const hw = width * (0.28 + 0.72 * Math.sin(t * Math.PI));
      const baseV = i * 4;
      positions[baseV * 3] = p.x - side1.x * hw;
      positions[baseV * 3 + 1] = p.y - side1.y * hw;
      positions[baseV * 3 + 2] = p.z - side1.z * hw;
      positions[(baseV + 1) * 3] = p.x + side1.x * hw;
      positions[(baseV + 1) * 3 + 1] = p.y + side1.y * hw;
      positions[(baseV + 1) * 3 + 2] = p.z + side1.z * hw;
      positions[(baseV + 2) * 3] = p.x - side2.x * hw;
      positions[(baseV + 2) * 3 + 1] = p.y - side2.y * hw;
      positions[(baseV + 2) * 3 + 2] = p.z - side2.z * hw;
      positions[(baseV + 3) * 3] = p.x + side2.x * hw;
      positions[(baseV + 3) * 3 + 1] = p.y + side2.y * hw;
      positions[(baseV + 3) * 3 + 2] = p.z + side2.z * hw;
      uvs[baseV * 2] = t;
      uvs[baseV * 2 + 1] = 0;
      uvs[(baseV + 1) * 2] = t;
      uvs[(baseV + 1) * 2 + 1] = 1;
      uvs[(baseV + 2) * 2] = t;
      uvs[(baseV + 2) * 2 + 1] = 0;
      uvs[(baseV + 3) * 2] = t;
      uvs[(baseV + 3) * 2 + 1] = 1;
      if (i < segCount) {
        const n = (i + 1) * 4;
        indices.push(baseV, baseV + 1, n, baseV + 1, n + 1, n);
        indices.push(baseV + 2, baseV + 3, n + 2, baseV + 3, n + 3, n + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  private createLightningArcs(): void {
    const lightningVert = `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `;
    const lightningFrag = `
      varying vec2 vUv;
      uniform vec3 uGlowColor;
      uniform float uOpacity;
      void main() {
        float dist = abs(vUv.y - 0.5) * 2.0;
        float core = exp(-dist * 7.5);
        float aura = exp(-dist * 2.4);
        float endFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        vec3 color = uGlowColor * aura * 1.45 + vec3(1.5, 1.45, 1.7) * core;
        float alpha = clamp((aura * 0.78 + core * 0.95) * endFade * uOpacity, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(color, alpha);
      }
    `;
    for (let i = 0; i < CONFIG.lightningCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const zStart = -Math.random() * (CONFIG.tunnelLength - 35) - 20;
      const length = 26 + Math.random() * 32;
      const width = 1.15 + Math.random() * 0.95;
      const geo = this.buildLightningRibbonGeometry(this.generateLightningPoints(angle, zStart, length), width);
      const glowCol = Math.random() > 0.3 ? new THREE.Color(0xb44cff) : new THREE.Color(0x22d3ee);
      const mat = new THREE.ShaderMaterial({
        vertexShader: lightningVert,
        fragmentShader: lightningFrag,
        uniforms: { uGlowColor: { value: glowCol }, uOpacity: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(geo, mat);
      this.scene.add(mesh);
      this.lightningBolts.push({
        mesh,
        mat,
        angle,
        zStart,
        length,
        width,
        speed: 50 + Math.random() * 38,
        flickerTimer: Math.random() * 0.2,
      });
    }
  }

  private createSpeedLines(): void {
    const rayGeo = new THREE.PlaneGeometry(0.18, 1.0);
    rayGeo.rotateX(Math.PI / 2);
    const rayPalette = [0x38bdf8, 0x00e5ff, 0xc084fc, 0xffd166, 0xffffff];
    for (let i = 0; i < CONFIG.speedLineCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: rayPalette[i % rayPalette.length],
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(rayGeo, mat);
      const angle = Math.random() * Math.PI * 2;
      const radius = 8.0 + Math.random() * 14.5;
      const len = 10 + Math.random() * 18;
      mesh.scale.set(0.7 + Math.random() * 1.1, 1.0, len);
      mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -Math.random() * CONFIG.tunnelLength + 10);
      mesh.rotation.z = angle;
      this.scene.add(mesh);
      this.speedRays.push({
        mesh,
        mat,
        baseLen: len,
        speed: 75 + Math.random() * 65,
        baseOpacity: 0.32 + Math.random() * 0.42,
      });
    }
  }

  private updateWarp(dt: number): void {
    if (!this.isWarping) {
      this.bloomPass.strength = THREE.MathUtils.lerp(this.bloomPass.strength, this.bloomBase, dt * 4.0);
      return;
    }

    this.warpProgress += dt / 2.2;
    const p = this.warpProgress;

    if (p < 0.16) {
      const k = p / 0.16;
      const easeOut = 1.0 - Math.pow(1.0 - k, 2.5);
      this.cameraZ = THREE.MathUtils.lerp(CONFIG.baseCameraZ, CONFIG.baseCameraZ + 6.5, easeOut);
      this.warpMultiplier = 1.0 + easeOut * 0.8;
      this.cameraRoll = -easeOut * 0.08;
      this.camera.fov = THREE.MathUtils.lerp(CONFIG.baseFov, CONFIG.baseFov - 6, easeOut);
      this.camera.updateProjectionMatrix();
      this.bloomPass.strength = this.bloomBase + easeOut * 0.25;
      this.hyperspaceOverlay.style.opacity = String(easeOut * 0.2);
      this.hyperspaceOverlay.style.transform = `scale(${1.15 - easeOut * 0.05}) rotate(${-easeOut * 6}deg)`;
    } else if (p < 0.82) {
      const k = (p - 0.16) / 0.66;
      const easeIn = Math.pow(k, 2.35);
      const easeMid = Math.pow(k, 1.55);
      this.cameraZ = THREE.MathUtils.lerp(CONFIG.baseCameraZ + 6.5, -CONFIG.tunnelLength + 52, easeIn);
      this.warpMultiplier = 1.8 + easeIn * 8.2;
      this.cameraRoll = -0.08 + easeMid * 1.45;
      this.camera.fov = THREE.MathUtils.lerp(CONFIG.baseFov - 6, CONFIG.maxWarpFov, easeMid);
      this.camera.updateProjectionMatrix();
      this.bloomPass.strength = this.bloomBase + 0.25 + easeIn * 1.65;
      this.hyperspaceOverlay.style.opacity = String(Math.min(0.95, 0.2 + easeMid * 0.8));
      this.hyperspaceOverlay.style.transform = `scale(${1.1 + easeIn * 0.45}) rotate(${easeMid * 68}deg)`;
      this.flashOverlay.style.opacity = String(Math.min(1, Math.pow(Math.max(0, (k - 0.4) / 0.6), 2.1)));
      this.flashCore.style.opacity = String(Math.min(1, Math.pow(Math.max(0, (k - 0.68) / 0.32), 1.8)));
    } else {
      this.warpMultiplier = 10.0;
      this.flashOverlay.style.opacity = '1';
      this.flashCore.style.opacity = '1';
      this.hyperspaceOverlay.style.opacity = '0.9';
    }
  }

  private loop(nowMs: number): void {
    if (!this.isRunning) return;
    this.rafId = requestAnimationFrame((n) => this.loop(n));

    const dt = Math.min((nowMs - this.lastTimeMs) / 1000, 0.05);
    this.lastTimeMs = nowMs;
    this.elapsed += dt;

    // Choreographed Reveal:
    // 1) 0.0s -> 0.9s: Ancient rotating golden runes appear & spin first
    // 2) 0.9s -> 2.1s: Cosmic space, nebula wormhole, stars, lightning & crystals fade in
    const runeReveal = THREE.MathUtils.smoothstep(this.elapsed, 0.05, 0.85);
    const spaceReveal = THREE.MathUtils.smoothstep(this.elapsed, 0.95, 2.05);

    this.updateWarp(dt);
    const effectiveSpeed = this.warpMultiplier;
    this.simTime += dt * effectiveSpeed;
    const passZ = this.camera.position.z + 8;

    // 1. Rotating Golden Rune Spiral (visible first)
    const rotPulse = 1.0 + 0.32 * Math.sin(this.simTime * 1.15) + 0.15 * Math.cos(this.simTime * 2.3);
    this.spiralGroup.rotation.z += 0.45 * rotPulse * effectiveSpeed * dt;
    const warpVal = Math.max(0, this.warpMultiplier - 1.0) * 0.4;
    this.mainRibbonMat.uniforms.uTime.value = this.simTime;
    this.mainRibbonMat.uniforms.uUvOffset.value += 0.28 * effectiveSpeed * dt;
    this.mainRibbonMat.uniforms.uOpacity.value = runeReveal * 0.96;
    this.mainRibbonMat.uniforms.uWarp.value = warpVal;

    this.accentRibbonMat.uniforms.uTime.value = this.simTime * 1.12;
    this.accentRibbonMat.uniforms.uUvOffset.value += 0.36 * effectiveSpeed * dt;
    this.accentRibbonMat.uniforms.uOpacity.value = runeReveal * 0.62;
    this.accentRibbonMat.uniforms.uWarp.value = warpVal;

    for (const f of this.runeFlares) {
      f.t -= f.speed * effectiveSpeed * dt;
      if (f.t < 0.04) f.t = 0.94;
      const angle = f.t * CONFIG.spiralTurns * Math.PI * 2;
      const r = 0.12 + (15.2 - 0.12) * Math.pow(1 - f.t, 1.28);
      const z = 12 + (-CONFIG.tunnelLength + 18 - 12) * f.t;
      f.sprite.position.set(Math.cos(angle) * r, Math.sin(angle) * r, z);
      const twinkle = 0.55 + 0.45 * Math.sin(this.simTime * 5.0 + f.phase);
      const sz = (1.6 + (1 - f.t) * 3.8) * twinkle;
      f.sprite.scale.set(sz, sz, 1);
      f.sprite.material.opacity = twinkle * runeReveal * 0.9;
    }

    // 2. Cosmic Wormhole & Starfield (fade in during Phase 2)
    this.tunnelMat.uniforms.uTime.value = this.simTime;
    this.tunnelMat.uniforms.uDensity.value = spaceReveal;
    this.tunnelMesh.rotation.z += 0.1 * effectiveSpeed * dt;

    const pulse = 1.0 + 0.12 * Math.sin(this.simTime * 3.2);
    const warpScale = 1.0 + (this.warpMultiplier - 1.0) * 0.45;
    this.coreSprite.scale.set(20 * pulse * warpScale, 20 * pulse * warpScale, 1);
    this.coreOuterSprite.scale.set(42 * pulse * warpScale, 42 * pulse * warpScale, 1);
    this.coreSprite.material.opacity = spaceReveal * 0.95;
    this.coreOuterSprite.material.opacity = spaceReveal * 0.55;

    const posArr = this.starFieldMesh.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < CONFIG.starCount; i++) {
      posArr[i * 3 + 2] += this.starSpeeds[i] * effectiveSpeed * dt;
      if (posArr[i * 3 + 2] > passZ) posArr[i * 3 + 2] = -CONFIG.tunnelLength + 10;
    }
    this.starFieldMesh.geometry.attributes.position.needsUpdate = true;
    this.starFieldMat.opacity = 0.82 * spaceReveal;
    this.backdropStarsMesh.rotation.z += 0.012 * effectiveSpeed * dt;
    this.backdropStarsMat.opacity = 0.68 * spaceReveal;

    for (const item of this.crystals) {
      item.mesh.position.z += item.speed * effectiveSpeed * dt;
      item.mesh.rotation.x += item.rotSpeed.x * dt;
      item.mesh.rotation.y += item.rotSpeed.y * dt;
      item.mesh.rotation.z += item.rotSpeed.z * dt;
      (item.mesh.material as THREE.MeshPhysicalMaterial).opacity = 0.86 * spaceReveal;
      const edgeLine = item.mesh.children[0] as THREE.LineSegments | undefined;
      if (edgeLine) (edgeLine.material as THREE.LineBasicMaterial).opacity = 0.85 * spaceReveal;
      if (item.mesh.position.z > passZ) this.resetCrystal(item.mesh, false);
    }

    if (this.asteroids.length > 0) {
      (this.asteroids[0].mesh.material as THREE.MeshStandardMaterial).opacity = spaceReveal;
    }
    for (const rock of this.asteroids) {
      rock.mesh.position.z += rock.speed * effectiveSpeed * dt;
      rock.mesh.rotation.x += rock.rotSpeed.x * dt;
      rock.mesh.rotation.y += rock.rotSpeed.y * dt;
      if (rock.mesh.position.z > passZ) this.resetAsteroid(rock.mesh, false);
    }

    for (const bolt of this.lightningBolts) {
      bolt.zStart += bolt.speed * effectiveSpeed * dt;
      bolt.flickerTimer -= dt;
      if (bolt.zStart > passZ) {
        bolt.zStart = -CONFIG.tunnelLength + 16;
        bolt.angle = Math.random() * Math.PI * 2;
        bolt.flickerTimer = 0;
      }
      if (bolt.flickerTimer <= 0) {
        bolt.flickerTimer = 0.06 + Math.random() * 0.12;
        bolt.mesh.geometry.dispose();
        bolt.mesh.geometry = this.buildLightningRibbonGeometry(
          this.generateLightningPoints(bolt.angle, bolt.zStart, bolt.length),
          bolt.width
        );
      }
      bolt.mat.uniforms.uOpacity.value = (0.55 + Math.random() * 0.45) * spaceReveal;
    }

    const warpBoost = Math.max(0, this.warpMultiplier - 1.0);
    for (const ray of this.speedRays) {
      ray.mesh.position.z += ray.speed * effectiveSpeed * dt;
      if (ray.mesh.position.z > passZ + 4) ray.mesh.position.z = -CONFIG.tunnelLength + 12;
      ray.mesh.scale.z = ray.baseLen * (1.0 + warpBoost * 0.75);
      ray.mat.opacity = Math.min(0.98, ray.baseOpacity + warpBoost * 0.14) * spaceReveal;
    }

    const shake = this.isWarping ? Math.min(0.85, (this.warpMultiplier - 1.0) * 0.1) : 0.03;
    const idleDriftZ = this.isWarping ? 0 : Math.sin(this.simTime * 0.85) * 0.9;
    this.camera.position.x = (Math.random() - 0.5) * shake;
    this.camera.position.y = (Math.random() - 0.5) * shake;
    this.camera.position.z = this.cameraZ + idleDriftZ;
    this.camera.lookAt(0, 0, -CONFIG.tunnelLength + 18);
    if (Math.abs(this.cameraRoll) > 0.0001) {
      this.camera.rotateZ(this.cameraRoll);
    }

    this.composer.render();
  }
}
