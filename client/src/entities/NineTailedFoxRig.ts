import * as THREE from 'three';

export type FoxAnimState = 'idle' | 'trot' | 'gallop' | 'jump' | 'skill1' | 'skill2' | 'skill3';

interface ShellUniforms {
  uShellRatio: { value: number };
  uFurLength: { value: number };
  uFurLengthMult: { value: number };
  uTileScale: { value: number };
  uTime: { value: number };
  uStrandMap: { value: THREE.CanvasTexture };
  uGlowStrength: { value: number };
  _isTail: boolean;
}

interface TailChain {
  bones: THREE.Bone[];
  indices: number[];
  baseYaw: number;
  basePitch: number;
  sCurve: number;
  phase: number;
  len: number;
}

interface LegBones {
  hip: { bone: THREE.Bone; idx: number };
  knee: { bone: THREE.Bone; idx: number };
  ankle: { bone: THREE.Bone; idx: number };
  paw: { bone: THREE.Bone; idx: number };
  parentIdx: number;
  indices: number[];
}

interface LoftSection {
  center: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  rx: number;
  ry: number;
  shapeFn?: (theta: number, cosT: number, sinT: number) => { sx: number; sy: number; oy?: number; furMult?: number };
  color: THREE.Color;
  furScale: number;
  furFlow?: THREE.Vector3;
  skinIdx: [number, number, number, number];
  skinW: [number, number, number, number];
}

// =============================================================================
// SHARED PROCEDURAL TEXTURES (created once per session)
// =============================================================================
let sharedStrandTex: THREE.CanvasTexture | null = null;
let sharedCoatTex: THREE.CanvasTexture | null = null;
let sharedEyeTex: THREE.CanvasTexture | null = null;

function getSharedTextures(): {
  strandTex: THREE.CanvasTexture;
  coatTex: THREE.CanvasTexture;
  eyeTex: THREE.CanvasTexture;
} {
  if (!sharedStrandTex) {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);

    for (let clump = 0; clump < 1800; clump++) {
      const cx = Math.random() * size;
      const cy = Math.random() * size;
      const clumpHeight = 0.55 + Math.random() * 0.45;
      const strandsInClump = 5 + Math.floor(Math.random() * 6);
      for (let s = 0; s < strandsInClump; s++) {
        const ox = cx + (Math.random() - 0.5) * 7.5;
        const oy = cy + (Math.random() - 0.5) * 14.0;
        const len = 6 + Math.random() * 11;
        const h = Math.min(1, clumpHeight * (0.72 + Math.random() * 0.35));
        const val = Math.floor(h * 255);
        ctx.strokeStyle = `rgb(${val},${val},${val})`;
        ctx.lineWidth = 1.1 + Math.random() * 1.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + (Math.random() - 0.5) * 2.2, oy + len);
        ctx.stroke();
      }
    }
    sharedStrandTex = new THREE.CanvasTexture(c);
    sharedStrandTex.wrapS = sharedStrandTex.wrapT = THREE.RepeatWrapping;
    sharedStrandTex.anisotropy = 4;
    sharedStrandTex.needsUpdate = true;
  }

  if (!sharedCoatTex) {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#eff6fc';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 6000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.strokeStyle = Math.random() > 0.45 ? 'rgba(255,255,255,0.42)' : 'rgba(150,185,212,0.22)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 2.5, y + 7 + Math.random() * 10);
      ctx.stroke();
    }
    sharedCoatTex = new THREE.CanvasTexture(c);
    sharedCoatTex.wrapS = sharedCoatTex.wrapT = THREE.RepeatWrapping;
    sharedCoatTex.repeat.set(3, 5);
    sharedCoatTex.colorSpace = THREE.SRGBColorSpace;
  }

  if (!sharedEyeTex) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#031320';
    ctx.fillRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(0.54, 1.0);

    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 118);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.26, '#8ff7ff');
    grad.addColorStop(0.62, '#38e8ff');
    grad.addColorStop(0.88, '#0284c7');
    grad.addColorStop(1.0, '#041c2c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 82, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath();
    ctx.arc(-28, -32, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(24, 28, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    sharedEyeTex = new THREE.CanvasTexture(c);
    sharedEyeTex.colorSpace = THREE.SRGBColorSpace;
  }

  return {
    strandTex: sharedStrandTex,
    coatTex: sharedCoatTex,
    eyeTex: sharedEyeTex,
  };
}

function gauss(x: number, mu: number, sigma: number): number {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
}

function computeChainWeights(
  u: number,
  chainIndices: number[],
  stops: number[]
): { idx: [number, number, number, number]; w: [number, number, number, number] } {
  const n = chainIndices.length;
  if (u <= stops[0]) return { idx: [chainIndices[0], 0, 0, 0], w: [1, 0, 0, 0] };
  if (u >= stops[n - 1]) return { idx: [chainIndices[n - 1], 0, 0, 0], w: [1, 0, 0, 0] };
  for (let i = 0; i < n - 1; i++) {
    if (u >= stops[i] && u <= stops[i + 1]) {
      const t = (u - stops[i]) / Math.max(0.0001, stops[i + 1] - stops[i]);
      const s = t * t * (3 - 2 * t);
      return { idx: [chainIndices[i], chainIndices[i + 1], 0, 0], w: [1 - s, s, 0, 0] };
    }
  }
  return { idx: [chainIndices[0], 0, 0, 0], w: [1, 0, 0, 0] };
}

function buildLoftedSkinnedGeo(
  lengthSegs: number,
  radialSegs: number,
  sampleSectionFn: (u: number) => LoftSection
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const furScales: number[] = [];
  const furFlows: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];
  const ringVerts = radialSegs + 1;

  for (let i = 0; i <= lengthSegs; i++) {
    const u = i / lengthSegs;
    const sec = sampleSectionFn(u);
    const flow = sec.furFlow || new THREE.Vector3(-1, -0.35, 0);

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let localX = cosT * sec.rx;
      let localY = sinT * sec.ry;
      let furS = sec.furScale !== undefined ? sec.furScale : 1.0;

      if (sec.shapeFn) {
        const mod = sec.shapeFn(theta, cosT, sinT);
        localX *= mod.sx;
        localY *= mod.sy;
        localY += mod.oy || 0;
        if (mod.furMult !== undefined) furS *= mod.furMult;
      }

      const px = sec.center.x + sec.right.x * localX + sec.up.x * localY;
      const py = sec.center.y + sec.right.y * localX + sec.up.y * localY;
      const pz = sec.center.z + sec.right.z * localX + sec.up.z * localY;

      positions.push(px, py, pz);
      uvs.push(v, u);
      colors.push(sec.color.r, sec.color.g, sec.color.b);
      furScales.push(furS);
      furFlows.push(flow.x, flow.y, flow.z);
      skinIndices.push(sec.skinIdx[0], sec.skinIdx[1], sec.skinIdx[2], sec.skinIdx[3]);
      skinWeights.push(sec.skinW[0], sec.skinW[1], sec.skinW[2], sec.skinW[3]);
    }
  }

  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringVerts + j;
      const b = (i + 1) * ringVerts + j;
      const c = (i + 1) * ringVerts + (j + 1);
      const d = i * ringVerts + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aFurScale', new THREE.Float32BufferAttribute(furScales, 1));
  geo.setAttribute('aFurFlow', new THREE.Float32BufferAttribute(furFlows, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Nine-Tailed Fox 3D Rig with multi-layer shell fur, 9 articulated lotus tails,
 * blinking eyes, and biomechanical animations (idle, trot, gallop, jump, 3 skills).
 * Local forward is +X; the wrapper group `modelRoot` rotates -PI/2 around Y so +Z is forward.
 */
export class NineTailedFoxRig {
  public readonly root = new THREE.Group();
  public readonly modelRoot = new THREE.Group();
  public readonly tailTipBones: THREE.Bone[] = [];

  private readonly bones: THREE.Bone[] = [];
  private readonly shellUniformsList: ShellUniforms[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly tailChains: TailChain[] = [];
  private readonly eyeRig: {
    eyeballs: THREE.Mesh[];
    upperLids: THREE.Group[];
    lowerLids: THREE.Group[];
  } = { eyeballs: [], upperLids: [], lowerLids: [] };

  private skeleton!: THREE.Skeleton;
  private pelvisBone!: THREE.Bone;
  private spine1Bone!: THREE.Bone;
  private spine2Bone!: THREE.Bone;
  private chestBone!: THREE.Bone;
  private neck1Bone!: THREE.Bone;
  private neck2Bone!: THREE.Bone;
  private headBone!: THREE.Bone;
  private jawBone!: THREE.Bone;
  private earLBone!: THREE.Bone;
  private earRBone!: THREE.Bone;
  private headIdx = 0;
  private earLIdx = 0;
  private earRIdx = 0;
  private spineChainIndices: number[] = [];
  private legBones!: Record<'FL' | 'FR' | 'HL' | 'HR', LegBones>;

  // VFX attached to modelRoot
  private readonly runeCircle: THREE.Mesh;
  private readonly vfxParticles: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; maxLife: number }[] = [];
  private readonly vfxShockwaves: { mesh: THREE.Mesh; life: number; maxLife: number }[] = [];
  private readonly vfxAfterimages: { mesh: THREE.Mesh; life: number; maxLife: number }[] = [];
  private readonly particleGeo = new THREE.SphereGeometry(0.038, 6, 6);

  private currentState: FoxAnimState = 'idle';
  private stateTime = 0;
  private animTime = 0;
  private blinkTimer = 2.4;
  private blinkPhase = -1;
  private pendingDoubleBlink = false;
  private lastGhostTime = 0;
  private skill2ShockFired = false;
  private readonly shellCount: number;

  constructor(scale = 0.78, shellCount = 6) {
    this.shellCount = shellCount;

    // Build skeleton and all skinned geometries in identity (+X forward, +Y up) space
    // so bone getWorldPosition() matches local mesh coordinates 1:1.
    this.buildSkeleton();
    this.skeleton = new THREE.Skeleton(this.bones);
    this.root.updateMatrixWorld(true);

    this.buildTorsoHeadMesh();
    this.buildHeadDetails();
    this.buildSeamlessLeafEars();
    this.buildFourLegs();
    this.buildNineTails();

    // Rotate -90° around Y and scale AFTER mesh binding so +X aligns with +Z forward
    this.root.rotation.y = -Math.PI / 2;
    this.modelRoot.scale.setScalar(scale);
    this.modelRoot.add(this.root);

    this.runeCircle = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2.75, 48),
      new THREE.MeshBasicMaterial({
        color: 0x38e8ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.runeCircle.rotation.x = -Math.PI / 2;
    this.runeCircle.position.y = 0.08;
    this.modelRoot.add(this.runeCircle);
  }

  public getState(): FoxAnimState {
    return this.currentState;
  }

  public setState(newState: FoxAnimState): void {
    if (this.currentState === newState && (newState === 'idle' || newState === 'trot' || newState === 'gallop')) {
      return;
    }
    this.currentState = newState;
    this.stateTime = 0;
    this.lastGhostTime = 0;
    this.skill2ShockFired = false;
    this.root.position.set(0, 0, 0);
  }

  public getTailTipWorldPosition(tailIdx: number, out = new THREE.Vector3()): THREE.Vector3 {
    const bone = this.tailTipBones[tailIdx % this.tailTipBones.length];
    bone.getWorldPosition(out);
    return out;
  }

  public spawnShockwave(): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.55, 36),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.1, 0);
    this.modelRoot.add(ring);
    this.vfxShockwaves.push({ mesh: ring, life: 0.85, maxLife: 0.85 });
    this.spawnBurst(new THREE.Vector3(0, 1.2, 0), 22, 0x38e8ff, 3.6);
  }

  public spawnBurst(localPos: THREE.Vector3, count: number, colorHex = 0x38e8ff, speed = 2.0): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.copy(localPos);
      this.modelRoot.add(m);
      this.vfxParticles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * speed,
          Math.random() * speed * 0.8 + 0.3,
          (Math.random() - 0.5) * speed
        ),
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  private spawnIceAfterimage(): void {
    const ghost = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 0.95, 6, 10),
      new THREE.MeshBasicMaterial({
        color: 0x38e8ff,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        wireframe: true,
      })
    );
    ghost.rotation.z = Math.PI / 2;
    ghost.position.set(this.root.position.x, this.root.position.y + 0.92, this.root.position.z);
    this.root.parent?.add(ghost);
    this.vfxAfterimages.push({ mesh: ghost, life: 0.5, maxLife: 0.5 });
  }

  public update(dt: number): void {
    const safeDt = Math.min(dt, 0.05);
    this.animTime += safeDt;
    this.stateTime += safeDt;

    for (let i = 0; i < this.shellUniformsList.length; i++) {
      this.shellUniformsList[i].uTime.value = this.animTime;
    }

    this.updatePose(this.animTime, safeDt);
    this.updateEyeBlinkAndGlance(this.animTime, safeDt);
    this.updateVFX(safeDt);
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.particleGeo.dispose();
    this.runeCircle.geometry.dispose();
    (this.runeCircle.material as THREE.Material).dispose();
    for (const p of this.vfxParticles) {
      p.mesh.parent?.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    for (const s of this.vfxShockwaves) {
      s.mesh.parent?.remove(s.mesh);
      s.mesh.geometry.dispose();
      (s.mesh.material as THREE.Material).dispose();
    }
    for (const a of this.vfxAfterimages) {
      a.mesh.parent?.remove(a.mesh);
      a.mesh.geometry.dispose();
      (a.mesh.material as THREE.Material).dispose();
    }
    this.vfxParticles.length = 0;
    this.vfxShockwaves.length = 0;
    this.vfxAfterimages.length = 0;
  }

  private addBone(name: string, parent: THREE.Object3D, x: number, y: number, z: number): { bone: THREE.Bone; idx: number } {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    parent.add(bone);
    const idx = this.bones.length;
    this.bones.push(bone);
    return { bone, idx };
  }

  private buildSkeleton(): void {
    const pelvis = this.addBone('pelvis', this.root, -0.44, 0.94, 0);
    const spine1 = this.addBone('spine1', pelvis.bone, 0.28, 0.0, 0);
    const spine2 = this.addBone('spine2', spine1.bone, 0.28, 0.01, 0);
    const chest = this.addBone('chest', spine2.bone, 0.28, 0.03, 0);
    const neck1 = this.addBone('neck1', chest.bone, 0.19, 0.16, 0);
    const neck2 = this.addBone('neck2', neck1.bone, 0.15, 0.15, 0);
    const head = this.addBone('head', neck2.bone, 0.15, 0.1, 0);
    const jaw = this.addBone('jaw', head.bone, 0.1, -0.06, 0);
    const earL = this.addBone('earL', head.bone, -0.03, 0.135, 0.118);
    const earR = this.addBone('earR', head.bone, -0.03, 0.135, -0.118);

    this.pelvisBone = pelvis.bone;
    this.spine1Bone = spine1.bone;
    this.spine2Bone = spine2.bone;
    this.chestBone = chest.bone;
    this.neck1Bone = neck1.bone;
    this.neck2Bone = neck2.bone;
    this.headBone = head.bone;
    this.jawBone = jaw.bone;
    this.earLBone = earL.bone;
    this.earRBone = earR.bone;
    this.headIdx = head.idx;
    this.earLIdx = earL.idx;
    this.earRIdx = earR.idx;
    this.spineChainIndices = [pelvis.idx, spine1.idx, spine2.idx, chest.idx, neck1.idx, neck2.idx, head.idx];

    const makeForeleg = (prefix: string, side: number): LegBones => {
      const hip = this.addBone(`${prefix}_shoulder`, chest.bone, 0.03, -0.04, side * 0.118);
      const knee = this.addBone(`${prefix}_elbow`, hip.bone, -0.08, -0.34, 0);
      const ankle = this.addBone(`${prefix}_wrist`, knee.bone, 0.04, -0.4, 0);
      const paw = this.addBone(`${prefix}_paw`, ankle.bone, 0.05, -0.16, 0);
      return { hip, knee, ankle, paw, parentIdx: chest.idx, indices: [hip.idx, knee.idx, ankle.idx, paw.idx] };
    };
    const makeHindleg = (prefix: string, side: number): LegBones => {
      const hip = this.addBone(`${prefix}_hip`, pelvis.bone, -0.02, -0.02, side * 0.118);
      const knee = this.addBone(`${prefix}_stifle`, hip.bone, 0.11, -0.34, 0);
      const ankle = this.addBone(`${prefix}_hock`, knee.bone, -0.15, -0.32, 0);
      const paw = this.addBone(`${prefix}_paw`, ankle.bone, 0.05, -0.22, 0);
      return { hip, knee, ankle, paw, parentIdx: pelvis.idx, indices: [hip.idx, knee.idx, ankle.idx, paw.idx] };
    };

    this.legBones = {
      FL: makeForeleg('FL', 1),
      FR: makeForeleg('FR', -1),
      HL: makeHindleg('HL', 1),
      HR: makeHindleg('HR', -1),
    };

    const tailConfigs = [
      { yaw: -0.96, pitch: -0.42, sCurve: 0.14, oy: 0.03, oz: 0.072, len: 1.65, phase: 0.0 },
      { yaw: -0.48, pitch: -0.78, sCurve: 0.16, oy: 0.05, oz: 0.038, len: 1.88, phase: 0.7 },
      { yaw: 0.0, pitch: -1.04, sCurve: 0.18, oy: 0.06, oz: 0.0, len: 2.02, phase: 1.4 },
      { yaw: 0.48, pitch: -0.78, sCurve: 0.16, oy: 0.05, oz: -0.038, len: 1.88, phase: 2.1 },
      { yaw: 0.96, pitch: -0.42, sCurve: 0.14, oy: 0.03, oz: -0.072, len: 1.65, phase: 2.8 },
      { yaw: -0.7, pitch: -0.88, sCurve: 0.17, oy: 0.08, oz: 0.05, len: 1.78, phase: 3.5 },
      { yaw: -0.24, pitch: -1.16, sCurve: 0.2, oy: 0.09, oz: 0.018, len: 1.96, phase: 4.2 },
      { yaw: 0.24, pitch: -1.16, sCurve: 0.2, oy: 0.09, oz: -0.018, len: 1.96, phase: 4.9 },
      { yaw: 0.7, pitch: -0.88, sCurve: 0.17, oy: 0.08, oz: -0.05, len: 1.78, phase: 5.6 },
    ];

    tailConfigs.forEach((cfg, tIdx) => {
      const chain: THREE.Bone[] = [];
      const indices: number[] = [];
      let parent = pelvis.bone;
      const segLen = cfg.len / 5;
      for (let s = 0; s < 5; s++) {
        const yOff = s === 0 ? cfg.oy : s <= 2 ? 0.06 : -0.04;
        const b =
          s === 0
            ? this.addBone(`tail${tIdx}_0`, parent, -0.03, cfg.oy, cfg.oz)
            : this.addBone(`tail${tIdx}_${s}`, parent, -segLen, yOff, 0);
        if (s === 0) {
          b.bone.rotation.y = cfg.yaw;
          b.bone.rotation.z = cfg.pitch;
        } else {
          b.bone.rotation.z = s <= 2 ? -cfg.sCurve : cfg.sCurve * 1.15;
        }
        chain.push(b.bone);
        indices.push(b.idx);
        parent = b.bone;
      }
      this.tailChains.push({
        bones: chain,
        indices,
        baseYaw: cfg.yaw,
        basePitch: cfg.pitch,
        sCurve: cfg.sCurve,
        phase: cfg.phase,
        len: cfg.len,
      });
      this.tailTipBones.push(chain[chain.length - 1]);
    });
  }

  private createShellFurMaterial(
    layerIndex: number,
    totalLayers: number,
    baseFurLength: number,
    tileScale = 12.0,
    glowTips = false
  ): THREE.MeshStandardMaterial {
    const { strandTex, coatTex } = getSharedTextures();
    const shellRatio = layerIndex / totalLayers;
    const mat = new THREE.MeshStandardMaterial({
      map: coatTex,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.02,
      transparent: layerIndex > 0,
      depthWrite: layerIndex === 0,
      side: THREE.FrontSide,
    });

    if (layerIndex === 0) {
      mat.color.setHex(0xb8cde0);
      if (glowTips) {
        mat.emissive = new THREE.Color(0x1cb8e8);
        mat.emissiveIntensity = 0.28;
      }
      this.materials.push(mat);
      return mat;
    }

    const uniforms: ShellUniforms = {
      uShellRatio: { value: shellRatio },
      uFurLength: { value: baseFurLength },
      uFurLengthMult: { value: 1.0 },
      uTileScale: { value: tileScale },
      uTime: { value: 0 },
      uStrandMap: { value: strandTex },
      uGlowStrength: { value: glowTips ? 1.0 : 0.0 },
      _isTail: glowTips,
    };
    this.shellUniformsList.push(uniforms);

    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `
          #include <common>
          attribute float aFurScale;
          attribute vec3 aFurFlow;
          uniform float uShellRatio;
          uniform float uFurLength;
          uniform float uFurLengthMult;
          uniform float uTime;
          varying vec2 vFurUv;
          varying float vShellRatio;
          varying float vFurScale;
          varying vec3 vFurViewNormal;
          varying vec3 vFurViewDir;
          `
        )
        .replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vFurUv = uv;
          vShellRatio = uShellRatio;
          vFurScale = aFurScale;
          float localLen = uFurLength * uFurLengthMult * aFurScale;
          float sway = sin(uTime * 3.0 + position.x * 4.2 + position.z * 3.5) * 0.008 * aFurScale;
          vec3 combDir = normalize(objectNormal + aFurFlow * (0.65 * uShellRatio));
          vec3 furOffset = combDir * (uShellRatio * localLen);
          furOffset.y -= (uShellRatio * uShellRatio) * (localLen * 0.34);
          furOffset.z += (uShellRatio * uShellRatio) * sway;
          transformed += furOffset;
          `
        )
        .replace(
          '#include <project_vertex>',
          `
          #include <project_vertex>
          vFurViewNormal = normalize(transformedNormal);
          vFurViewDir = normalize(-mvPosition.xyz);
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `
          #include <common>
          uniform sampler2D uStrandMap;
          uniform float uTileScale;
          uniform float uGlowStrength;
          varying vec2 vFurUv;
          varying float vShellRatio;
          varying float vFurScale;
          varying vec3 vFurViewNormal;
          varying vec3 vFurViewDir;
          `
        )
        .replace(
          '#include <map_fragment>',
          `
          #include <map_fragment>
          if (vFurScale < 0.05) discard;
          float strandH = texture2D(uStrandMap, vFurUv * uTileScale).r;
          float cutoff = pow(vShellRatio, 0.88) * 0.94;
          if (strandH < cutoff) discard;

          vec3 rootTint = vec3(0.45, 0.57, 0.68);
          vec3 tipTint  = vec3(1.06, 1.09, 1.12);
          diffuseColor.rgb *= mix(rootTint, tipTint, smoothstep(0.0, 0.92, vShellRatio));

          float edgeSharp = smoothstep(cutoff, cutoff + 0.14, strandH);
          diffuseColor.a = mix(0.95, 0.48, vShellRatio) * (0.65 + 0.35 * edgeSharp);
          `
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
          #include <emissivemap_fragment>
          float fresnel = pow(1.0 - max(0.0, dot(normalize(vFurViewNormal), normalize(vFurViewDir))), 2.4);
          totalEmissiveRadiance += vec3(0.32, 0.72, 0.98) * fresnel * (0.28 + vShellRatio * 0.72) * 0.58;
          if (uGlowStrength > 0.01) {
            float tipMask = smoothstep(0.34, 0.96, vFurUv.y);
            float intenseTip = smoothstep(0.68, 1.0, vFurUv.y);
            totalEmissiveRadiance += vec3(0.18, 0.86, 1.0) * (tipMask * 0.85 + intenseTip * 0.85) * uGlowStrength * (0.35 + vShellRatio * 0.65);
          }
          `
        );
    };
    mat.customProgramCacheKey = () => `fox-shell-fur-${layerIndex}-${totalLayers}-${glowTips ? 1 : 0}`;
    this.materials.push(mat);
    return mat;
  }

  private attachSkinnedWithShells(
    geo: THREE.BufferGeometry,
    baseFurLength: number,
    tileScale: number,
    glowTips = false
  ): void {
    this.geometries.push(geo);
    for (let layer = 0; layer <= this.shellCount; layer++) {
      const mat = this.createShellFurMaterial(layer, this.shellCount, baseFurLength, tileScale, glowTips);
      const mesh = new THREE.SkinnedMesh(geo, mat);
      mesh.bind(this.skeleton);
      mesh.castShadow = layer === 0;
      mesh.receiveShadow = layer === 0;
      mesh.renderOrder = layer;
      this.root.add(mesh);
    }
  }

  private buildTorsoHeadMesh(): void {
    const pureWhite = new THREE.Color(0xf8fdff);
    const coolSilver = new THREE.Color(0xdbeafe);

    const pts = this.spineChainIndices.map((idx) => {
      const v = new THREE.Vector3();
      this.bones[idx].getWorldPosition(v);
      return v;
    });
    const rumpEnd = pts[0].clone().add(new THREE.Vector3(-0.24, -0.02, 0));
    const noseBridge = pts[pts.length - 1].clone().add(new THREE.Vector3(0.18, -0.03, 0));
    const muzzleTip = pts[pts.length - 1].clone().add(new THREE.Vector3(0.32, -0.068, 0));
    const curve = new THREE.CatmullRomCurve3([rumpEnd, ...pts, noseBridge, muzzleTip]);
    const stops = [0.1, 0.24, 0.38, 0.52, 0.64, 0.74, 0.84];

    const geo = buildLoftedSkinnedGeo(72, 34, (u) => {
      const center = curve.getPoint(u);
      const tangent = curve.getTangent(u).normalize();
      const worldUp = new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
      const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

      let rx = 0.004;
      let ry = 0.004;
      if (u < 0.06) {
        const t = Math.sin((u / 0.06) * Math.PI * 0.5);
        rx = 0.175 * t;
        ry = 0.185 * t;
      } else if (u > 0.96) {
        const t = Math.cos(((u - 0.96) / 0.04) * Math.PI * 0.5);
        rx = 0.064 * t;
        ry = 0.058 * t;
      } else {
        rx =
          0.165 +
          0.042 * gauss(u, 0.14, 0.1) -
          0.044 * gauss(u, 0.34, 0.09) +
          0.056 * gauss(u, 0.53, 0.11) +
          0.012 * gauss(u, 0.66, 0.075) -
          0.018 * gauss(u, 0.74, 0.045) +
          0.058 * gauss(u, 0.81, 0.046) -
          0.098 * THREE.MathUtils.smoothstep(u, 0.85, 0.96);

        ry =
          0.175 +
          0.045 * gauss(u, 0.14, 0.1) -
          0.05 * gauss(u, 0.34, 0.09) +
          0.078 * gauss(u, 0.54, 0.11) +
          0.034 * gauss(u, 0.65, 0.075) -
          0.024 * gauss(u, 0.74, 0.045) +
          0.042 * gauss(u, 0.81, 0.042) -
          0.108 * THREE.MathUtils.smoothstep(u, 0.855, 0.96);
      }

      const shapeFn = (_theta: number, cosT: number, sinT: number) => {
        let sx = 1.0;
        let sy = 1.0;
        let oy = 0.0;
        let furMult = 1.0;

        if (sinT < 0) {
          const chestRuffMask = gauss(u, 0.61, 0.095) * Math.pow(-sinT, 1.3);
          sy += 0.22 * gauss(u, 0.54, 0.11) - 0.25 * gauss(u, 0.34, 0.09);
          sy += 0.28 * chestRuffMask;
          furMult += 0.88 * chestRuffMask;
          sy += 0.22 * gauss(u, 0.89, 0.055);
        }

        if (sinT > 0) {
          sy -= 0.1 * gauss(u, 0.66, 0.07) * sinT;
          furMult -= 0.28 * gauss(u, 0.66, 0.07) * sinT;
          oy -= 0.022 * gauss(u, 0.36, 0.1);
          oy += 0.036 * gauss(u, 0.81, 0.032) * sinT;
          oy -= 0.022 * gauss(u, 0.875, 0.032) * sinT;
          sy += 0.1 * gauss(u, 0.91, 0.042) * sinT;
        }

        const lowerCheekY = 1.0 - THREE.MathUtils.smoothstep(sinT, -0.35, 0.3);
        const cheekMask = gauss(u, 0.8, 0.048) * Math.pow(Math.abs(cosT), 1.4) * lowerCheekY;
        sx += 0.24 * cheekMask;
        furMult += 0.52 * cheekMask;

        const eyeAreaU = gauss(u, 0.865, 0.036);
        const eyeSide = THREE.MathUtils.smoothstep(Math.abs(cosT), 0.35, 0.82);
        const eyeVert = gauss(sinT, 0.22, 0.42);
        const eyeMask = Math.min(1, eyeAreaU * eyeSide * eyeVert * 2.2);
        if (eyeMask > 0.05) {
          sx -= 0.06 * eyeMask;
          furMult *= 1.0 - eyeMask;
        }

        const faceShortMask =
          THREE.MathUtils.smoothstep(u, 0.8, 0.88) * THREE.MathUtils.smoothstep(sinT, -0.1, 0.55);
        furMult *= THREE.MathUtils.lerp(1.0, 0.16, faceShortMask);

        return { sx, sy, oy, furMult };
      };

      let furScale =
        0.82 +
        0.62 * gauss(u, 0.61, 0.095) +
        0.45 * gauss(u, 0.795, 0.055) -
        0.78 * THREE.MathUtils.smoothstep(u, 0.86, 0.95);
      furScale = THREE.MathUtils.clamp(furScale, 0.04, 2.0);

      const furFlow = tangent
        .clone()
        .negate()
        .add(new THREE.Vector3(0, -0.36 - 0.45 * gauss(u, 0.61, 0.095), 0))
        .normalize();
      const { idx, w } = computeChainWeights(u, this.spineChainIndices, stops);
      const color = pureWhite.clone().lerp(coolSilver, 0.22 * gauss(u, 0.35, 0.2));

      return {
        center,
        right,
        up,
        rx: Math.max(0.002, rx),
        ry: Math.max(0.002, ry),
        shapeFn,
        color,
        furScale,
        furFlow,
        skinIdx: idx,
        skinW: w,
      };
    });

    this.attachSkinnedWithShells(geo, 0.046, 12.5, false);
  }

  private buildHeadDetails(): void {
    const { eyeTex } = getSharedTextures();

    const noseMat = new THREE.MeshStandardMaterial({ color: 0x0a0f18, roughness: 0.14, metalness: 0.28 });
    const noseGeo = new THREE.SphereGeometry(0.044, 14, 12);
    this.materials.push(noseMat);
    this.geometries.push(noseGeo);
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.scale.set(0.86, 0.74, 1.16);
    nose.position.set(0.326, -0.064, 0);
    this.headBone.add(nose);

    const jawMat = new THREE.MeshStandardMaterial({ color: 0xeef6fc, roughness: 0.82 });
    const jawGeo = new THREE.SphereGeometry(0.072, 12, 10);
    this.materials.push(jawMat);
    this.geometries.push(jawGeo);
    const jawMesh = new THREE.Mesh(jawGeo, jawMat);
    jawMesh.scale.set(1.75, 0.52, 0.86);
    jawMesh.position.set(0.08, -0.018, 0);
    this.jawBone.add(jawMesh);

    const whiskerMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 });
    this.materials.push(whiskerMat);
    [-1, 1].forEach((side) => {
      for (let w = 0; w < 4; w++) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.24 - w * 0.015, -0.062 - w * 0.007, side * 0.056),
          new THREE.Vector3(0.23 - w * 0.025, -0.072 - w * 0.01, side * (0.145 + w * 0.012)),
          new THREE.Vector3(0.18 - w * 0.032, -0.095 - w * 0.014, side * (0.215 + w * 0.015)),
        ]);
        const wGeo = new THREE.TubeGeometry(curve, 6, 0.0022, 4, false);
        this.geometries.push(wGeo);
        this.headBone.add(new THREE.Mesh(wGeo, whiskerMat));
      }
    });

    const eyeMat = new THREE.MeshStandardMaterial({
      map: eyeTex,
      emissiveMap: eyeTex,
      emissive: new THREE.Color(0x38e8ff),
      emissiveIntensity: 2.35,
      roughness: 0.06,
      metalness: 0.04,
    });
    const lidFurMat = new THREE.MeshStandardMaterial({ color: 0xf4faff, roughness: 0.74 });
    const linerMat = new THREE.MeshStandardMaterial({ color: 0x07121e, roughness: 0.42 });
    this.materials.push(eyeMat, lidFurMat, linerMat);

    const eyeGeo = new THREE.SphereGeometry(0.04, 22, 18);
    const upperLidGeo = new THREE.SphereGeometry(0.043, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.34);
    const lowerLidGeo = new THREE.SphereGeometry(0.0425, 16, 12, 0, Math.PI * 2, Math.PI * 0.68, Math.PI * 0.32);
    const linerGeo = new THREE.TorusGeometry(0.039, 0.0045, 8, 24);
    this.geometries.push(eyeGeo, upperLidGeo, lowerLidGeo, linerGeo);

    [-1, 1].forEach((side) => {
      const socket = new THREE.Group();
      socket.position.set(0.188, 0.036, side * 0.122);
      socket.rotation.y = -side * 0.48;
      socket.rotation.z = 0.14;

      const eyeball = new THREE.Mesh(eyeGeo, eyeMat);
      eyeball.scale.set(0.92, 0.84, 1.04);
      socket.add(eyeball);

      const upperLidPivot = new THREE.Group();
      const upperLid = new THREE.Mesh(upperLidGeo, lidFurMat);
      upperLid.scale.set(0.94, 0.86, 1.06);
      upperLid.rotation.z = 0.42;
      upperLidPivot.add(upperLid);
      socket.add(upperLidPivot);

      const lowerLidPivot = new THREE.Group();
      const lowerLid = new THREE.Mesh(lowerLidGeo, lidFurMat);
      lowerLid.scale.set(0.94, 0.86, 1.06);
      lowerLid.rotation.z = -0.36;
      lowerLidPivot.add(lowerLid);
      socket.add(lowerLidPivot);

      const liner = new THREE.Mesh(linerGeo, linerMat);
      liner.rotation.y = Math.PI / 2;
      liner.scale.set(1.14, 0.68, 1.0);
      liner.position.x = 0.012;
      socket.add(liner);

      this.headBone.add(socket);
      this.eyeRig.eyeballs.push(eyeball);
      this.eyeRig.upperLids.push(upperLidPivot);
      this.eyeRig.lowerLids.push(lowerLidPivot);
    });
  }

  private buildSeamlessLeafEars(): void {
    const pureWhite = new THREE.Color(0xf8fdff);
    const coolTip = new THREE.Color(0xcce7f8);
    const innerEarMat = new THREE.MeshStandardMaterial({ color: 0x1e2f44, roughness: 0.88, side: THREE.DoubleSide });
    const tuftMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const tuftGeo = new THREE.ConeGeometry(0.024, 0.075, 6);
    this.materials.push(innerEarMat, tuftMat);
    this.geometries.push(tuftGeo);

    [
      { bone: this.earLBone, idx: this.earLIdx, side: 1 },
      { bone: this.earRBone, idx: this.earRIdx, side: -1 },
    ].forEach(({ bone, idx, side }) => {
      const earWorld = new THREE.Vector3();
      bone.getWorldPosition(earWorld);

      const p0 = earWorld.clone().add(new THREE.Vector3(-0.01, -0.055, -side * 0.032));
      const p1 = earWorld.clone().add(new THREE.Vector3(0.01, 0.075, side * 0.018));
      const p2 = earWorld.clone().add(new THREE.Vector3(-0.01, 0.205, side * 0.068));
      const p3 = earWorld.clone().add(new THREE.Vector3(-0.03, 0.305, side * 0.1));
      const earCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);

      const outerGeo = buildLoftedSkinnedGeo(18, 16, (u) => {
        const center = earCurve.getPoint(u);
        const tangent = earCurve.getTangent(u).normalize();
        const ref = new THREE.Vector3(1, 0, 0);
        const right = new THREE.Vector3().crossVectors(tangent, ref).normalize();
        const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

        const widthEnv = Math.sin(Math.pow(u, 0.58) * Math.PI);
        const rx = Math.max(0.004, 0.105 * (1 - u * 0.86) + 0.035 * widthEnv);
        const ry = Math.max(0.003, rx * 0.42);
        const wEar = THREE.MathUtils.smoothstep(u, 0.08, 0.42);
        const color = pureWhite.clone().lerp(coolTip, THREE.MathUtils.smoothstep(u, 0.72, 1.0));
        const furScale = THREE.MathUtils.lerp(0.95, 0.24, THREE.MathUtils.smoothstep(u, 0.12, 0.88));
        const furFlow = tangent.clone().multiplyScalar(0.65).add(new THREE.Vector3(-0.4, 0, 0)).normalize();

        return {
          center,
          right,
          up,
          rx,
          ry,
          color,
          furScale,
          furFlow,
          skinIdx: [this.headIdx, idx, 0, 0],
          skinW: [1 - wEar, wEar, 0, 0],
        };
      });
      this.attachSkinnedWithShells(outerGeo, 0.03, 12.0, false);

      const innerGeo = buildLoftedSkinnedGeo(14, 10, (u) => {
        const t = THREE.MathUtils.lerp(0.14, 0.84, u);
        const center = earCurve.getPoint(t).add(new THREE.Vector3(0.022, 0, 0));
        const tangent = earCurve.getTangent(t).normalize();
        const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(1, 0, 0)).normalize();
        const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

        const widthEnv = Math.sin(Math.pow(t, 0.58) * Math.PI);
        const rx = Math.max(0.002, (0.105 * (1 - t * 0.86) + 0.035 * widthEnv) * 0.62 * Math.sin(u * Math.PI));
        const ry = Math.max(0.002, rx * 0.22);
        const wEar = THREE.MathUtils.smoothstep(t, 0.08, 0.42);

        return {
          center,
          right,
          up,
          rx,
          ry,
          color: new THREE.Color(0x1e2f44),
          furScale: 0,
          skinIdx: [this.headIdx, idx, 0, 0],
          skinW: [1 - wEar, wEar, 0, 0],
        };
      });
      this.geometries.push(innerGeo);
      const innerMesh = new THREE.SkinnedMesh(innerGeo, innerEarMat);
      innerMesh.bind(this.skeleton);
      this.root.add(innerMesh);

      for (let k = 0; k < 4; k++) {
        const tuft = new THREE.Mesh(tuftGeo, tuftMat);
        tuft.position.set(0.032, 0.022 + k * 0.02, side * (0.01 + k * 0.008));
        tuft.rotation.z = -0.35;
        tuft.rotation.x = side * (0.35 + k * 0.06);
        bone.add(tuft);
      }
    });
  }

  private buildFourLegs(): void {
    const pureWhite = new THREE.Color(0xf8fdff);
    const frostBlue = new THREE.Color(0x38bdf8);
    const pawFurMat = new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.72 });
    const clawMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.2 });
    const toeGeo = new THREE.SphereGeometry(0.018, 8, 6);
    const clawGeo = new THREE.ConeGeometry(0.0055, 0.022, 5);
    this.materials.push(pawFurMat, clawMat);
    this.geometries.push(toeGeo, clawGeo);

    (Object.entries(this.legBones) as [keyof typeof this.legBones, LegBones][]).forEach(([key, leg]) => {
      const isFront = key.startsWith('F');
      const pts = leg.indices.map((idx) => {
        const v = new THREE.Vector3();
        this.bones[idx].getWorldPosition(v);
        return v;
      });
      const topEmbed = pts[0].clone().add(new THREE.Vector3(0, 0.1, 0));
      const pawTip = pts[3].clone().add(new THREE.Vector3(0.05, -0.015, 0));
      const curve = new THREE.CatmullRomCurve3([topEmbed, ...pts, pawTip]);
      const stops = [0.0, 0.25, 0.56, 0.84, 1.0];
      const chain = [leg.parentIdx, ...leg.indices];

      const geo = buildLoftedSkinnedGeo(22, 12, (u) => {
        const center = curve.getPoint(u);
        const tangent = curve.getTangent(u).normalize();
        const ref = Math.abs(tangent.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
        const right = new THREE.Vector3().crossVectors(tangent, ref).normalize();
        const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

        let r = THREE.MathUtils.lerp(
          isFront ? 0.116 : 0.136,
          0.032,
          THREE.MathUtils.smoothstep(u, 0.05, 0.76)
        );
        r -= 0.005 * gauss(u, 0.78, 0.08);
        r += 0.02 * gauss(u, 0.91, 0.055);
        if (u > 0.96) r *= Math.cos(((u - 0.96) / 0.04) * Math.PI * 0.5);

        const { idx, w } = computeChainWeights(u, chain, stops);
        const color = pureWhite.clone().lerp(frostBlue, THREE.MathUtils.smoothstep(u, 0.65, 0.96));
        const elbowFeather = isFront ? 0.55 * gauss(u, 0.46, 0.08) : 0.35 * gauss(u, 0.35, 0.09);
        const furScale =
          THREE.MathUtils.lerp(1.05, 0.12, THREE.MathUtils.smoothstep(u, 0.26, 0.82)) + elbowFeather;
        const furFlow = new THREE.Vector3(-0.45, -0.88, 0).normalize();

        return {
          center,
          right,
          up,
          rx: Math.max(0.002, r),
          ry: Math.max(0.002, r * 1.06),
          color,
          furScale,
          furFlow,
          skinIdx: idx,
          skinW: w,
        };
      });

      this.attachSkinnedWithShells(geo, 0.032, 11.0, false);

      const pawGroup = new THREE.Group();
      pawGroup.position.set(0.02, -0.015, 0);
      [
        { x: 0.048, z: -0.026, s: 0.88 },
        { x: 0.062, z: -0.009, s: 1.02 },
        { x: 0.062, z: 0.009, s: 1.02 },
        { x: 0.048, z: 0.026, s: 0.88 },
      ].forEach((t) => {
        const toe = new THREE.Mesh(toeGeo, pawFurMat);
        toe.scale.set(1.55 * t.s, 0.72 * t.s, 0.85 * t.s);
        toe.position.set(t.x, 0.0, t.z);
        pawGroup.add(toe);

        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.rotation.z = -Math.PI * 0.44;
        claw.position.set(t.x + 0.026, -0.004, t.z);
        pawGroup.add(claw);
      });
      leg.paw.bone.add(pawGroup);
    });
  }

  private buildNineTails(): void {
    const pureWhite = new THREE.Color(0xf8fdff);
    const iceTip = new THREE.Color(0x38e8ff);

    this.tailChains.forEach((tc) => {
      const pts = tc.indices.map((idx) => {
        const v = new THREE.Vector3();
        this.bones[idx].getWorldPosition(v);
        return v;
      });
      const tipDir = pts[pts.length - 1].clone().sub(pts[pts.length - 2]).normalize();
      const tipEnd = pts[pts.length - 1].clone().add(tipDir.multiplyScalar(0.38));
      const curve = new THREE.CatmullRomCurve3([...pts, tipEnd]);
      const stops = [0.0, 0.22, 0.46, 0.7, 0.9];

      const geo = buildLoftedSkinnedGeo(22, 12, (u) => {
        const center = curve.getPoint(u);
        const tangent = curve.getTangent(u).normalize();
        const worldUp = new THREE.Vector3(0, 1, 0);
        const right = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
        const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

        let radius = 0.03 + 0.175 * Math.sin(Math.pow(u, 0.65) * Math.PI);
        if (u > 0.65) {
          const tipT = (u - 0.65) / 0.35;
          radius *= Math.pow(1 - tipT, 0.85);
        }

        const { idx, w } = computeChainWeights(u, tc.indices, stops);
        const color = pureWhite.clone().lerp(iceTip, THREE.MathUtils.smoothstep(u, 0.42, 0.98));
        const furScale =
          THREE.MathUtils.lerp(0.1, 1.65, THREE.MathUtils.smoothstep(u, 0.1, 0.36)) *
          THREE.MathUtils.lerp(1.0, 0.52, THREE.MathUtils.smoothstep(u, 0.78, 1.0));
        const furFlow = tangent.clone().add(new THREE.Vector3(0, -0.28, 0)).normalize();

        return {
          center,
          right,
          up,
          rx: Math.max(0.002, radius),
          ry: Math.max(0.002, radius * 1.06),
          color,
          furScale,
          furFlow,
          skinIdx: idx,
          skinW: w,
        };
      });

      this.attachSkinnedWithShells(geo, 0.068, 9.0, true);
    });
  }

  private sampleTrotLeg(phase: number, amp: number, isFront: boolean) {
    const swing = Math.max(0, Math.sin(phase));
    const hip = -Math.cos(phase) * amp;
    if (isFront) {
      return { hip, knee: -swing * (amp * 1.25) - 0.05, ankle: -swing * (amp * 0.85) };
    }
    return { hip, knee: -swing * (amp * 1.05) + 0.05, ankle: swing * (amp * 0.88) - 0.06 };
  }

  private sampleGallopForeleg(phase: number) {
    const p = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const swingMask = Math.max(0, Math.sin(p));
    const pushMask = Math.max(0, -Math.sin(p));
    return {
      hip: 0.08 - 0.58 * Math.cos(p) + 0.08 * Math.sin(2 * p),
      knee: -0.06 - 1.18 * Math.pow(swingMask, 0.92) + 0.06 * pushMask,
      ankle: -0.02 - 0.92 * Math.pow(swingMask, 1.05),
    };
  }

  private sampleGallopHindleg(phase: number) {
    const p = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const gatherMask = Math.max(0, Math.sin(p));
    const pushMask = Math.max(0, -Math.sin(p));
    return {
      hip: -0.08 - 0.56 * Math.cos(p) - 0.06 * Math.sin(2 * p),
      knee: 0.04 - 0.96 * Math.pow(gatherMask, 0.9) + 0.24 * pushMask,
      ankle: -0.04 + 0.86 * Math.pow(gatherMask, 0.95) - 0.36 * pushMask,
    };
  }

  private updateEyeBlinkAndGlance(t: number, dt: number): void {
    if (this.blinkPhase < 0) {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkPhase = 0;
        this.pendingDoubleBlink = Math.random() < 0.25;
      }
    } else {
      this.blinkPhase += dt;
      if (this.blinkPhase >= 0.16) {
        if (this.pendingDoubleBlink) {
          this.pendingDoubleBlink = false;
          this.blinkPhase = -0.08;
        } else {
          this.blinkPhase = -1;
          this.blinkTimer = 2.5 + Math.random() * 2.5;
        }
      }
    }
    const close = this.blinkPhase >= 0 ? Math.sin((this.blinkPhase / 0.16) * Math.PI) : 0;
    const glanceY = Math.sin(t * 0.65) * 0.09 + Math.sin(t * 1.45) * 0.04;
    const glanceZ = Math.cos(t * 0.85) * 0.04;

    this.eyeRig.upperLids.forEach((l) => {
      l.rotation.z = -close * 0.82;
    });
    this.eyeRig.lowerLids.forEach((l) => {
      l.rotation.z = close * 0.44;
    });
    this.eyeRig.eyeballs.forEach((eb) => {
      eb.rotation.y = glanceY;
      eb.rotation.z = glanceZ;
    });
  }

  private updateVFX(dt: number): void {
    for (let i = this.vfxParticles.length - 1; i >= 0; i--) {
      const p = this.vfxParticles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 1.8 * dt;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, p.life / p.maxLife);
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
      if (p.life <= 0) {
        p.mesh.parent?.remove(p.mesh);
        mat.dispose();
        this.vfxParticles.splice(i, 1);
      }
    }
    for (let i = this.vfxShockwaves.length - 1; i >= 0; i--) {
      const s = this.vfxShockwaves[i];
      s.life -= dt;
      const progress = 1 - s.life / s.maxLife;
      s.mesh.scale.setScalar(1 + progress * 10);
      const mat = s.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, (1 - progress) * 0.9);
      if (s.life <= 0) {
        s.mesh.parent?.remove(s.mesh);
        s.mesh.geometry.dispose();
        mat.dispose();
        this.vfxShockwaves.splice(i, 1);
      }
    }
    for (let i = this.vfxAfterimages.length - 1; i >= 0; i--) {
      const g = this.vfxAfterimages[i];
      g.life -= dt;
      const mat = g.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, (g.life / g.maxLife) * 0.42);
      if (g.life <= 0) {
        g.mesh.parent?.remove(g.mesh);
        g.mesh.geometry.dispose();
        mat.dispose();
        this.vfxAfterimages.splice(i, 1);
      }
    }
  }

  private updatePose(t: number, dt: number): void {
    const isFast = this.currentState === 'gallop' || this.currentState === 'trot' || this.currentState === 'skill3';
    const blend = Math.min(1, dt * (isFast ? 24 : 14));
    const runeMat = this.runeCircle.material as THREE.MeshBasicMaterial;

    let pelvisY = 0.94;
    let pelvisPitch = 0;
    let spine1P = 0;
    let spine2P = 0;
    let chestP = 0;
    let neck1P = 0;
    let neck2P = 0;
    let headYaw = Math.sin(t * 0.72) * 0.1;
    let headPitch = 0;
    let jawOpen = 0;
    let earBack = 0;
    let tailSpread = 1.0;
    let tailElev = 0;
    let tailSpeed = 2.0;
    let tailAmp = 0.11;
    let tailFollowPitch = 0;
    let FL = { hip: 0, knee: 0, ankle: 0 };
    let FR = { hip: 0, knee: 0, ankle: 0 };
    let HL = { hip: 0, knee: 0, ankle: 0 };
    let HR = { hip: 0, knee: 0, ankle: 0 };

    if (this.currentState === 'idle') {
      pelvisY = 0.94 + Math.sin(t * 2.1) * 0.012;
      spine2P = Math.sin(t * 2.1) * 0.02;
      runeMat.opacity = lerp(runeMat.opacity, 0, blend);
    } else if (this.currentState === 'trot') {
      const g = t * 7.2;
      pelvisY = 0.93 + Math.abs(Math.sin(g)) * 0.06;
      spine1P = Math.sin(g) * 0.04;
      spine2P = -Math.sin(g) * 0.04;
      headYaw = Math.sin(g * 0.5) * 0.04;
      tailSpread = 0.9;
      tailElev = 0.1;
      tailSpeed = 4.8;
      FL = this.sampleTrotLeg(g, 0.58, true);
      HR = this.sampleTrotLeg(g + 0.12, 0.58, false);
      FR = this.sampleTrotLeg(g + Math.PI, 0.58, true);
      HL = this.sampleTrotLeg(g + Math.PI + 0.12, 0.58, false);
      runeMat.opacity = lerp(runeMat.opacity, 0, blend);
    } else if (this.currentState === 'gallop') {
      const cycle = t * 9.8;
      const TAU = Math.PI * 2;
      const gatherWave = Math.sin(cycle + 0.45);
      const bounceWave = Math.cos(cycle - 0.15);

      pelvisY = 0.91 + bounceWave * 0.14;
      pelvisPitch = gatherWave * 0.22;
      spine1P = -gatherWave * 0.24;
      spine2P = -gatherWave * 0.2;
      chestP = gatherWave * 0.1;
      neck1P = -gatherWave * 0.18 + 0.06;
      neck2P = gatherWave * 0.1;
      headPitch = -(pelvisPitch + spine1P + spine2P + chestP + neck1P + neck2P) * 0.88 - 0.03;
      headYaw = 0;
      earBack = 0.36;
      tailSpread = 0.88;
      tailElev = 0.18;
      tailSpeed = 9.8;
      tailAmp = 0.13;
      tailFollowPitch = Math.sin(cycle - 0.75) * 0.18;

      FL = this.sampleGallopForeleg(cycle + 0.0 * TAU);
      FR = this.sampleGallopForeleg(cycle + 0.14 * TAU);
      HR = this.sampleGallopHindleg(cycle + 0.5 * TAU);
      HL = this.sampleGallopHindleg(cycle + 0.64 * TAU);
      runeMat.opacity = lerp(runeMat.opacity, 0, blend);
    } else if (this.currentState === 'skill1') {
      // Hồ Hỏa Liên Châu
      pelvisY = 0.94 + Math.sin(this.stateTime * 6) * 0.03;
      tailSpread = 1.38;
      tailElev = -0.18;
      tailSpeed = 6.5;
      tailAmp = 0.15;
      jawOpen = 0.34;
      runeMat.opacity = lerp(runeMat.opacity, 0, blend);
      if (this.stateTime >= 1.8) this.setState('idle');
    } else if (this.currentState === 'skill2') {
      // Cửu Vĩ Linh Trận
      const dur = 2.2;
      const lift = Math.sin(Math.min(1, this.stateTime / dur) * Math.PI);
      pelvisY = 0.94 + lift * 0.78;
      pelvisPitch = 0.12 * lift;
      tailSpread = 1.5;
      tailElev = -0.24;
      tailSpeed = 5.2;
      tailAmp = 0.17;
      jawOpen = 0.42 * lift;
      FL = { hip: 0.35 * lift, knee: -0.75 * lift, ankle: -0.45 * lift };
      FR = { hip: 0.3 * lift, knee: -0.7 * lift, ankle: -0.4 * lift };
      HL = { hip: -0.35 * lift, knee: -0.3 * lift, ankle: 0.25 * lift };
      HR = { hip: -0.3 * lift, knee: -0.25 * lift, ankle: 0.2 * lift };

      runeMat.opacity = 0.85 * lift;
      this.runeCircle.rotation.z += dt * 2.8;
      if (!this.skill2ShockFired && this.stateTime > 0.9) {
        this.skill2ShockFired = true;
        this.spawnShockwave();
      }
      if (this.stateTime >= dur) {
        runeMat.opacity = 0;
        this.setState('idle');
      }
    } else if (this.currentState === 'skill3') {
      // Huyễn Ảnh Băng Phá
      const dur = 1.15;
      const p = Math.min(1, this.stateTime / dur);
      pelvisY = 0.9 + Math.abs(Math.sin(p * Math.PI * 4)) * 0.18;
      earBack = 0.55;
      tailSpread = 0.65;
      tailElev = 0.26;
      tailSpeed = 14.0;
      FL = this.sampleGallopForeleg(this.stateTime * 20);
      FR = this.sampleGallopForeleg(this.stateTime * 20 + 0.9);
      HR = this.sampleGallopHindleg(this.stateTime * 20 + Math.PI);
      HL = this.sampleGallopHindleg(this.stateTime * 20 + Math.PI + 0.9);
      if (this.stateTime - this.lastGhostTime > 0.09) {
        this.lastGhostTime = this.stateTime;
        this.spawnIceAfterimage();
        this.spawnBurst(new THREE.Vector3(0, 0.45, 0), 4, 0x7dd3fc, 2.2);
      }
      if (this.stateTime >= dur) {
        this.setState('idle');
      }
    }

    this.pelvisBone.position.y = lerp(this.pelvisBone.position.y, pelvisY, blend);
    this.pelvisBone.rotation.z = lerp(this.pelvisBone.rotation.z, pelvisPitch, blend);
    this.spine1Bone.rotation.z = lerp(this.spine1Bone.rotation.z, spine1P, blend);
    this.spine2Bone.rotation.z = lerp(this.spine2Bone.rotation.z, spine2P, blend);
    this.chestBone.rotation.z = lerp(this.chestBone.rotation.z, chestP, blend);
    this.neck1Bone.rotation.z = lerp(this.neck1Bone.rotation.z, neck1P, blend);
    this.neck2Bone.rotation.z = lerp(this.neck2Bone.rotation.z, neck2P, blend);
    this.headBone.rotation.y = lerp(this.headBone.rotation.y, headYaw, blend);
    this.headBone.rotation.z = lerp(this.headBone.rotation.z, headPitch, blend);
    this.jawBone.rotation.z = lerp(this.jawBone.rotation.z, -jawOpen, blend);

    const twitchL = Math.sin(t * 4.3) > 0.96 ? 0.16 : 0;
    this.earLBone.rotation.z = lerp(this.earLBone.rotation.z, earBack + twitchL, blend);
    this.earRBone.rotation.z = lerp(this.earRBone.rotation.z, earBack, blend);

    const applyLeg = (leg: LegBones, pose: { hip: number; knee: number; ankle: number }) => {
      leg.hip.bone.rotation.z = lerp(leg.hip.bone.rotation.z, pose.hip, blend);
      leg.knee.bone.rotation.z = lerp(leg.knee.bone.rotation.z, pose.knee, blend);
      leg.ankle.bone.rotation.z = lerp(leg.ankle.bone.rotation.z, pose.ankle, blend);
    };
    applyLeg(this.legBones.FL, FL);
    applyLeg(this.legBones.FR, FR);
    applyLeg(this.legBones.HL, HL);
    applyLeg(this.legBones.HR, HR);

    this.tailChains.forEach((tc) => {
      tc.bones[0].rotation.y = lerp(tc.bones[0].rotation.y, tc.baseYaw * tailSpread, blend);
      tc.bones[0].rotation.z = lerp(tc.bones[0].rotation.z, tc.basePitch + tailElev + tailFollowPitch, blend);
      for (let s = 1; s < tc.bones.length; s++) {
        const baseS = s <= 2 ? -tc.sCurve : tc.sCurve * 1.15;
        tc.bones[s].rotation.z = baseS + Math.sin(t * tailSpeed + tc.phase - s * 0.58) * tailAmp;
        tc.bones[s].rotation.y = Math.cos(t * (tailSpeed * 0.72) + tc.phase - s * 0.45) * (tailAmp * 0.65);
      }
    });
  }
}
