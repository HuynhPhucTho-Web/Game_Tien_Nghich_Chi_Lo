import * as THREE from 'three';
import { loadGltfCached, safeLoadGltfCached } from '../resources/SharedGltfCache.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ProceduralTextures } from '../gfx/ProceduralTextures.js';
import { AssetTextureLibrary } from '../gfx/AssetTextureLibrary.js';
import { DAOIST_NAMES } from '../data/npcData.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';

export interface BotState {
  id?: string;
  isRemote?: boolean;
  skinTexture?: string;
  action?: string;
  name: string;
  colorHex: number;
  isFlying: boolean;
  angle: number;
  speed: number;
  rx: number;
  rz: number;
  centerX: number;
  centerZ: number;
  baseY: number;
  trueX: number;
  trueY: number;
  trueZ: number;
  trueYaw: number;
  netX: number;
  netY: number;
  netZ: number;
  netYaw: number;
  renderX: number;
  renderY: number;
  renderZ: number;
  renderYaw: number;
  chatBubbleText?: string;
  chatBubbleUntil?: number;
}

interface RemoteAvatar {
  group: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  activeAnim: string;
  currentSkin: string;
  sword: THREE.Mesh;
}

interface ClipSpec {
  clip: THREE.AnimationClip;
  loopOnce?: boolean;
  clamp?: boolean;
  timeScale?: number;
}

interface SharedCharacterAssets {
  tPoseScene: THREE.Object3D;
  clips: Record<string, ClipSpec>;
  skinTextures: Record<string, THREE.Texture | null>;
}

export class BotManager {
  public bots: BotState[] = [];
  public useInterpolation = true;
  private lastNetSnap = 0;

  private remoteAvatars = new Map<string, RemoteAvatar>();
  private sharedAssets: SharedCharacterAssets | null = null;
  private loadingAssetsPromise: Promise<void> | null = null;

  public robes!: THREE.InstancedMesh;
  public heads!: THREE.InstancedMesh;
  public swords!: THREE.InstancedMesh;
  public wakes!: THREE.InstancedMesh;

  private dummyMat = new THREE.Matrix4();
  private dummyPos = new THREE.Vector3();
  private dummyQuat = new THREE.Quaternion();
  private dummyScale = new THREE.Vector3(1, 1, 1);
  private dummyEuler = new THREE.Euler();
  private dummyColor = new THREE.Color();

  constructor(private scene: THREE.Scene, public maxBots = 120) {
    this.initInstancedMeshes();
    this.rebuildBots(0);
  }

  private initInstancedMeshes(): void {
    const robeGeo = new THREE.ConeGeometry(0.58, 1.62, 7);
    robeGeo.translate(0, 0.84, 0);
    const headGeo = new THREE.SphereGeometry(0.3, 8, 8);
    headGeo.translate(0, 1.92, 0);
    const swordGeo = new THREE.BoxGeometry(0.4, 0.06, 2.6);
    const wakeGeo = new THREE.PlaneGeometry(5.8, 1.3);
    wakeGeo.rotateX(-Math.PI / 2);
    wakeGeo.rotateY(-Math.PI / 2);
    wakeGeo.translate(0, -0.06, -3.3);

    const rainbowTrailTex = ProceduralTextures.createRainbowTrailTexture();
    const fabricPair = AssetTextureLibrary.createVaiTho();
    const woodPair = AssetTextureLibrary.createGoCo();
    const steelPair = AssetTextureLibrary.createThepKiemPair();

    this.robes = new THREE.InstancedMesh(robeGeo, new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: fabricPair.map,
      bumpMap: fabricPair.bumpMap,
      bumpScale: 0.03,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true
    }), this.maxBots);
    this.heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({
      color: 0x26222c,
      map: woodPair.map,
      bumpMap: woodPair.bumpMap,
      bumpScale: 0.025,
      roughness: 0.86,
      metalness: 0.02
    }), this.maxBots);
    this.swords = new THREE.InstancedMesh(swordGeo, new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      map: steelPair.map,
      bumpMap: steelPair.bumpMap,
      bumpScale: 0.025,
      emissive: 0x0c5980,
      emissiveIntensity: 0.45,
      metalness: 0.80,
      roughness: 0.36
    }), this.maxBots);
    this.wakes = new THREE.InstancedMesh(wakeGeo, new THREE.MeshBasicMaterial({
      map: rainbowTrailTex, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    }), this.maxBots);

    [this.robes, this.heads, this.swords, this.wakes].forEach(inst => {
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.frustumCulled = false;
      this.scene.add(inst);
    });

    const c = new THREE.Color(0xffffff);
    for (let i = 0; i < this.maxBots; i++) this.robes.setColorAt(i, c);
  }

  private ensureRemoteAssetsLoaded(): void {
    if (this.sharedAssets || this.loadingAssetsPromise) return;
    const basePath = '/models/figure/nam_pham_nhan/';
    const actionPath = basePath + 'skeletal_structure_action/';
    const skillPath = basePath + 'skill/';
    const texLoader = new THREE.TextureLoader();
    const safeLoad = (url: string) => safeLoadGltfCached(url);
    const safeTex = async (url: string): Promise<THREE.Texture | null> => {
      try {
        const tex = await texLoader.loadAsync(url);
        tex.flipY = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        return tex;
      } catch {
        return null;
      }
    };

    this.loadingAssetsPromise = (async () => {
      try {
      const skinPaths = [
        basePath + 'texture_skin/textures/texture1.webp',
        basePath + 'texture_skin/textures/texture2.webp',
        basePath + 'texture_skin/textures/texture_01_crimson_red.webp',
        basePath + 'texture_skin/textures/texture_02_forest_green.webp',
        basePath + 'texture_skin/textures/texture_03_golden_ochre.webp',
        basePath + 'texture_skin/textures/texture_04_deep_navy.webp',
        basePath + 'texture_skin/textures/texture_05_charcoal_black.webp',
        basePath + 'texture_skin/textures/texture_06_original_blue.webp',
      ];
      const [
          tPoseGltf,
          idleGltf,
          ninjaIdleGltf,
          walkGltf,
          runGltf,
          jumpGltf,
          takeOffGltf,
          ridingGltf,
          standToSitGltf,
          sitToStandGltf,
          situpToIdleGltf,
          skill1Gltf,
          skill2Gltf,
          skill3Gltf,
          skill4Gltf,
          skill5Gltf,
          tex1,
          tex2,
          tex01,
          tex02,
          tex03,
          tex04,
          tex05,
          tex06,
        ] = await Promise.all([
          loadGltfCached(basePath + 't_pose/T-pose1.glb'),
          safeLoad(actionPath + 'Idel.glb'),
          safeLoad(actionPath + 'Ninja_Idle.glb'),
          safeLoad(actionPath + 'Walking.glb'),
          safeLoad(actionPath + 'Fast_Run.glb'),
          safeLoad(actionPath + 'Jump_Runing.glb'),
          safeLoad(actionPath + 'Sword-riding_leap.glb'),
          safeLoad(actionPath + 'Idel_riding_leap.glb'),
          safeLoad(actionPath + 'Stand_To_Sit.glb'),
          safeLoad(actionPath + 'Sit_To_Stand.glb'),
          safeLoad(actionPath + 'Situp_To_Idle.glb'),
          safeLoad(skillPath + 'Skill_1.glb'),
          safeLoad(skillPath + 'Skill_2.glb'),
          safeLoad(skillPath + 'Skill_3.glb'),
          safeLoad(skillPath + 'Skill_4.glb'),
          safeLoad(skillPath + 'Skill_5.glb'),
          safeTex(skinPaths[0]),
          safeTex(skinPaths[1]),
          safeTex(skinPaths[2]),
          safeTex(skinPaths[3]),
          safeTex(skinPaths[4]),
          safeTex(skinPaths[5]),
          safeTex(skinPaths[6]),
          safeTex(skinPaths[7]),
        ]);
        const pickClip = (gltf: { animations?: THREE.AnimationClip[] } | null) =>
          gltf?.animations && gltf.animations.length > 0
            ? gltf.animations[gltf.animations.length - 1]
            : null;
        const clips: Record<string, ClipSpec> = {};
        const addClip = (name: string, gltf: any, loopOnce = false, clamp = false, timeScale = 1.0) => {
          const clip = pickClip(gltf);
          if (clip) clips[name] = { clip, loopOnce, clamp, timeScale };
        };

        addClip('Idle1', idleGltf);
        addClip('NinjaIdle', ninjaIdleGltf);
        addClip('Walk', walkGltf, false, false, 1.12);
        addClip('Run', runGltf, false, false, 1.15);
        addClip('Jump', jumpGltf, false, false, 1.15);
        addClip('TakeOff', takeOffGltf, true, true, 1.45);
        addClip('Riding', ridingGltf);
        addClip('StandToSit', standToSitGltf, true, true, 1.2);
        addClip('SitToStand', sitToStandGltf, true, true, 1.2);
        addClip('SitupToIdle', situpToIdleGltf, true, true, 1.2);
        addClip('Attack', skill1Gltf, true, true, 1.45);
        addClip('Skill1', skill2Gltf, true, true, 1.35);
        addClip('Skill2', skill3Gltf, true, true, 1.35);
        addClip('Skill3', skill5Gltf || skill4Gltf, true, true, 1.4);
        addClip('Skill4', skill4Gltf, true, true, 1.35);
        addClip('Skill5', skill5Gltf, true, true, 1.4);
        addClip('SkillKick', skill2Gltf || skill1Gltf, true, true, 1.35);

        this.sharedAssets = {
          tPoseScene: tPoseGltf.scene,
          clips,
          skinTextures: {
            texture1: tex1,
            texture2: tex2,
            robe_01_crimson_red: tex01,
            robe_02_forest_green: tex02,
            robe_03_golden_ochre: tex03,
            robe_04_deep_navy: tex04,
            robe_05_charcoal_black: tex05,
            robe_06_original_blue: tex06,
          },
        };
        // Gắn ngay model thật cho các người chơi online đang chờ
        for (let i = 0; i < this.bots.length; i++) {
          const b = this.bots[i];
          if (b.isRemote && b.id && !this.remoteAvatars.has(b.id)) {
            this.createRemoteAvatar(b.id, b.skinTexture || 'texture1');
          }
        }
      } catch (err) {
        console.warn('[BotManager] Không tải được mô hình 3D người chơi online:', err);
      }
    })();
  }

  private skinMaterialCache = new Map<string, Map<THREE.Material, THREE.Material>>();
  private sharedSwordGeo: THREE.BoxGeometry | null = null;
  private sharedSwordMat: THREE.MeshStandardMaterial | null = null;

  private applySkinToModel(model: THREE.Object3D, skinKey: string): void {
    if (!this.sharedAssets) return;
    const skinTex =
      this.sharedAssets.skinTextures[skinKey] ||
      this.sharedAssets.skinTextures.texture1 ||
      this.sharedAssets.skinTextures.texture2;
    if (!skinTex) return;

    const resolvedKey = this.sharedAssets.skinTextures[skinKey]
      ? skinKey
      : this.sharedAssets.skinTextures.texture1
        ? 'texture1'
        : 'texture2';
    let matMap = this.skinMaterialCache.get(resolvedKey);
    if (!matMap) {
      matMap = new Map();
      this.skinMaterialCache.set(resolvedKey, matMap);
    }

    const getSharedMat = (orig: THREE.Material): THREE.Material => {
      let cached = matMap!.get(orig);
      if (!cached) {
        cached = orig.clone();
        const anyMat = cached as any;
        anyMat.map = skinTex;
        anyMat.side = THREE.FrontSide;
        anyMat.needsUpdate = true;
        matMap!.set(orig, cached);
      }
      return cached;
    };

    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const m = mesh.material;
        if (Array.isArray(m)) {
          mesh.material = m.map((mat) => (mat ? getSharedMat(mat) : mat));
        } else if (m) {
          mesh.material = getSharedMat(m);
        }
      }
    });
  }

  private createRemoteAvatar(id: string, skinKey = 'texture1'): RemoteAvatar | null {
    if (!this.sharedAssets) {
      this.ensureRemoteAssetsLoaded();
      return null;
    }
    const existing = this.remoteAvatars.get(id);
    if (existing) return existing;

    const group = new THREE.Group();
    const model = cloneSkinned(this.sharedAssets.tPoseScene);
    model.scale.set(1.46, 1.46, 1.46);
    model.position.set(0, 0.03, 0);
    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = false;
        child.receiveShadow = false;
      }
    });
    this.applySkinToModel(model, skinKey);
    group.add(model);

    if (!this.sharedSwordGeo) {
      this.sharedSwordGeo = new THREE.BoxGeometry(0.32, 0.05, 2.3);
    }
    if (!this.sharedSwordMat) {
      this.sharedSwordMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0c5980,
        emissiveIntensity: 0.55,
        metalness: 0.8,
        roughness: 0.3,
      });
    }
    const sword = new THREE.Mesh(this.sharedSwordGeo, this.sharedSwordMat);
    sword.position.set(0, -0.05, 0);
    sword.visible = false;
    group.add(sword);

    const mixer = new THREE.AnimationMixer(model);
    const actions: Record<string, THREE.AnimationAction> = {};
    for (const [name, spec] of Object.entries(this.sharedAssets.clips)) {
      const action = mixer.clipAction(spec.clip.clone());
      if (spec.loopOnce) {
        action.loop = THREE.LoopOnce;
        action.clampWhenFinished = !!spec.clamp;
      } else {
        action.loop = THREE.LoopRepeat;
      }
      if (spec.timeScale) action.timeScale = spec.timeScale;
      actions[name] = action;
    }
    if (actions.Idle1) {
      actions.Idle1.play();
    }

    this.scene.add(group);
    const avatar: RemoteAvatar = {
      group,
      model,
      mixer,
      actions,
      activeAnim: 'Idle1',
      currentSkin: skinKey,
      sword,
    };
    this.remoteAvatars.set(id, avatar);
    return avatar;
  }

  private playRemoteAnim(avatar: RemoteAvatar, name: string, forceRestart = false): void {
    const targetName = avatar.actions[name] ? name : 'Idle1';
    if (!forceRestart && avatar.activeAnim === targetName) return;
    const next = avatar.actions[targetName];
    if (!next) return;
    const prev = avatar.actions[avatar.activeAnim];
    if (prev && prev !== next) {
      prev.fadeOut(0.15);
    }
    next.reset().fadeIn(0.15).play();
    avatar.activeAnim = targetName;
  }

  public triggerRemoteSkill(playerId: string, skillId: number): void {
    const avatar = this.remoteAvatars.get(playerId);
    if (!avatar) return;
    const map: Record<number, string> = {
      0: 'Attack',
      1: 'Skill1',
      2: 'Skill2',
      3: 'Skill3',
      4: 'TakeOff',
    };
    const anim = map[skillId];
    if (anim) {
      this.playRemoteAnim(avatar, anim, true);
    }
  }

  public syncRemotePlayers(
    players: any[],
    selfId: string,
    selfUserId?: string,
    selfCharacterId?: string
  ): void {
    this.ensureRemoteAssetsLoaded();
    const palette = [0x38bdf8, 0x34d399, 0xfbbf24, 0xc084fc, 0xf472b6, 0x60a5fa];
    const existingById = new Map<string, BotState>();
    const localBots: BotState[] = [];
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.isRemote && b.id) {
        existingById.set(b.id, b);
      } else {
        localBots.push(b);
      }
    }

    const activeRemotes: BotState[] = [];
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (!p || !p.id || p.id === selfId) continue;
      if (selfUserId && p.userId && p.userId === selfUserId) continue;
      if (selfCharacterId && p.characterId && p.characterId === selfCharacterId) continue;
      if (activeRemotes.length + localBots.length >= this.maxBots) break;

      const prev = existingById.get(p.id);
      const px = typeof p.x === 'number' ? p.x : 0;
      const py = typeof p.y === 'number' ? p.y : 0.5;
      const pz = typeof p.z === 'number' ? p.z : 0;
      const pyaw = typeof p.yaw === 'number' ? p.yaw : 0;
      const pFly = !!p.isFlying;

      if (prev) {
        prev.name = p.name || prev.name;
        prev.isFlying = pFly;
        if (p.skinTexture) prev.skinTexture = p.skinTexture;
        if (p.action) prev.action = p.action;
        prev.trueX = px;
        prev.trueY = py;
        prev.trueZ = pz;
        prev.trueYaw = pyaw;
        prev.netX = px;
        prev.netY = py;
        prev.netZ = pz;
        prev.netYaw = pyaw;
        activeRemotes.push(prev);
      } else {
        let hash = 0;
        for (let c = 0; c < p.id.length; c++) hash = (hash * 31 + p.id.charCodeAt(c)) | 0;
        const colorHex = palette[Math.abs(hash) % palette.length];
        activeRemotes.push({
          id: p.id,
          isRemote: true,
          skinTexture: p.skinTexture || 'texture1',
          action: p.action || 'Idle1',
          name: p.name || 'Đạo Hữu',
          colorHex,
          isFlying: pFly,
          angle: 0,
          speed: 0,
          rx: 0,
          rz: 0,
          centerX: px,
          centerZ: pz,
          baseY: py,
          trueX: px, trueY: py, trueZ: pz, trueYaw: pyaw,
          netX: px, netY: py, netZ: pz, netYaw: pyaw,
          renderX: px, renderY: py, renderZ: pz, renderYaw: pyaw,
        });
      }
    }

    // Xóa avatar 3D của những người chơi đã thoát hoặc chuyển map
    const activeIds = new Set(activeRemotes.map(r => r.id!));
    for (const [id, avatar] of this.remoteAvatars.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(avatar.group);
        this.remoteAvatars.delete(id);
      }
    }

    this.bots = [...activeRemotes, ...localBots];
  }

  public setRemoteChatBubble(
    senderId: string | undefined,
    senderName: string,
    text: string,
    durationMs = 5500
  ): void {
    const cleanText = text.trim();
    if (!cleanText) return;
    const until = performance.now() + durationMs;
    let matchedById = false;
    if (senderId) {
      for (const b of this.bots) {
        if (b.isRemote && b.id === senderId) {
          b.chatBubbleText = cleanText;
          b.chatBubbleUntil = until;
          matchedById = true;
        }
      }
    }
    if (!matchedById && senderName) {
      for (const b of this.bots) {
        if (b.isRemote && b.name === senderName) {
          b.chatBubbleText = cleanText;
          b.chatBubbleUntil = until;
        }
      }
    }
  }

  public removeRemotePlayer(id: string): void {
    const avatar = this.remoteAvatars.get(id);
    if (avatar) {
      this.scene.remove(avatar.group);
      this.remoteAvatars.delete(id);
    }
    this.bots = this.bots.filter(b => !(b.isRemote && b.id === id));
  }

  public clearRemotePlayers(): void {
    for (const avatar of this.remoteAvatars.values()) {
      this.scene.remove(avatar.group);
    }
    this.remoteAvatars.clear();
    this.bots = this.bots.filter(b => !b.isRemote);
  }

  public rebuildBots(count: number): void {
    const remotePlayers = this.bots.filter(b => b.isRemote);
    this.bots = [...remotePlayers];
    const robePalette = [0xf8fafc, 0x38bdf8, 0xc084fc, 0xfbbf24, 0x34d399, 0xf472b6, 0x60a5fa];
    const allZones = TerrainService.getSampler().getZones();
    const remoteIslands = allZones.length > 1 ? allZones.slice(1, 8) : allZones;

    for (let i = 0; i < count; i++) {
      const isFlyingBot = i % 2 === 1 || remoteIslands.length === 0; // 50% đi bộ trên đảo xa, 50% ngự kiếm cảnh sắc
      let x = 0, y = 0, z = 0, yaw = 0;
      const homeIsl = remoteIslands.length > 0 ? remoteIslands[i % remoteIslands.length] : null;

      if (!isFlyingBot && homeIsl) {
        const a = (i * 1.618) % (Math.PI * 2);
        const rad = 5.0 + (i % 3) * 3.0;
        x = homeIsl.x + Math.cos(a) * Math.min(rad, homeIsl.r * 0.48);
        z = homeIsl.z + Math.sin(a) * Math.min(rad, homeIsl.r * 0.48);
        y = TerrainService.getWalkableSurfaceHeight(x, z);
        if (y < -50) y = homeIsl.y;
        yaw = Math.atan2(homeIsl.x - x, homeIsl.z - z);
      } else {
        // Đạo hữu ngự kiếm bay theo quỹ đạo rộng xa ngoài rặng núi
        const a = (i / Math.max(1, count)) * Math.PI * 2;
        const rx = 65 + (i % 4) * 20.0;
        const rz = 60 + (i % 3) * 18.0;
        x = Math.cos(a) * rx;
        z = Math.sin(a) * rz - 10;
        y = 14.0 + (i % 4) * 4.5;
      }

      this.bots.push({
        name: DAOIST_NAMES[i % DAOIST_NAMES.length],
        colorHex: robePalette[i % robePalette.length],
        isFlying: isFlyingBot,
        angle: (i / Math.max(1, count)) * Math.PI * 2,
        speed: (0.12 + (i % 3) * 0.03) * (i % 2 === 0 ? 1 : -1),
        rx: 60 + (i % 4) * 18.0,
        rz: 55 + (i % 3) * 16.0,
        centerX: 0,
        centerZ: -12,
        baseY: y,
        trueX: x, trueY: y, trueZ: z, trueYaw: yaw,
        netX: x, netY: y, netZ: z, netYaw: yaw,
        renderX: x, renderY: y, renderZ: z, renderYaw: yaw
      });
    }
  }

  public update(dt: number, elapsed: number): void {
    const emitSnap = (elapsed - this.lastNetSnap) >= 0.125;
    if (emitSnap) this.lastNetSnap = elapsed;

    const count = this.bots.length;
    this.robes.count = count;
    this.heads.count = count;
    this.swords.count = count;
    this.wakes.count = count;

    const alpha = 1 - Math.exp(-11 * dt);

    for (let i = 0; i < count; i++) {
      const b = this.bots[i];
      if (b.isFlying && !b.isRemote) {
        b.angle += b.speed * dt;
        b.trueX = b.centerX + Math.cos(b.angle) * b.rx;
        b.trueZ = b.centerZ + Math.sin(b.angle) * b.rz;
        b.trueY = b.baseY + Math.sin(elapsed * 1.6 + i) * 1.3;
        b.trueYaw = Math.atan2(-Math.sin(b.angle) * b.speed * b.rx, Math.cos(b.angle) * b.speed * b.rz);
      }

      if (emitSnap && !b.isRemote) {
        b.netX = b.trueX; b.netY = b.trueY; b.netZ = b.trueZ; b.netYaw = b.trueYaw;
      }

      if (this.useInterpolation) {
        b.renderX += (b.netX - b.renderX) * alpha;
        b.renderY += (b.netY - b.renderY) * alpha;
        b.renderZ += (b.netZ - b.renderZ) * alpha;
        const diffYaw = b.netYaw - b.renderYaw;
        const dYaw = Math.atan2(Math.sin(diffYaw), Math.cos(diffYaw));
        b.renderYaw += dYaw * alpha;
      } else {
        b.renderX = b.netX; b.renderY = b.netY; b.renderZ = b.netZ; b.renderYaw = b.netYaw;
      }

      this.dummyPos.set(b.renderX, b.renderY, b.renderZ);
      this.dummyEuler.set(0, b.renderYaw, 0);
      this.dummyQuat.setFromEuler(this.dummyEuler);
      this.dummyScale.set(1, 1, 1);
      this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);

      const avatar = b.isRemote && b.id
        ? (this.remoteAvatars.get(b.id) || this.createRemoteAvatar(b.id, b.skinTexture || 'texture1'))
        : null;

      if (avatar) {
        // Cập nhật đúng loại texture trang phục nếu người chơi đổi skin
        const wantedSkin = b.skinTexture || 'texture1';
        if (avatar.currentSkin !== wantedSkin) {
          this.applySkinToModel(avatar.model, wantedSkin);
          avatar.currentSkin = wantedSkin;
        }

        // Ẩn hình nón giữ chỗ khi đã có mô hình nhân vật 3D thật
        this.dummyScale.set(0, 0, 0);
        this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.robes.setMatrixAt(i, this.dummyMat);
        this.heads.setMatrixAt(i, this.dummyMat);
        this.swords.setMatrixAt(i, this.dummyMat);
        this.wakes.setMatrixAt(i, this.dummyMat);

        avatar.group.position.set(b.renderX, b.renderY, b.renderZ);
        avatar.group.rotation.y = b.renderYaw;
        avatar.sword.visible = b.isFlying;

        if (b.action && avatar.actions[b.action]) {
          this.playRemoteAnim(avatar, b.action);
        } else {
          const moveDist = Math.hypot(b.netX - b.renderX, b.netZ - b.renderZ);
          if (b.isFlying) {
            this.playRemoteAnim(avatar, 'Riding');
          } else if (moveDist > 0.25) {
            this.playRemoteAnim(avatar, 'Run');
          } else if (moveDist > 0.04) {
            this.playRemoteAnim(avatar, 'Walk');
          } else {
            this.playRemoteAnim(avatar, 'Idle1');
          }
        }
        avatar.mixer.update(dt);
        continue;
      }

      this.robes.setMatrixAt(i, this.dummyMat);
      this.heads.setMatrixAt(i, this.dummyMat);
      this.dummyColor.setHex(b.colorHex);
      this.robes.setColorAt(i, this.dummyColor);

      if (b.isFlying) {
        this.dummyPos.set(b.renderX, b.renderY - 0.05, b.renderZ);
        this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.swords.setMatrixAt(i, this.dummyMat);
        this.wakes.setMatrixAt(i, this.dummyMat);
      } else {
        this.dummyScale.set(0, 0, 0);
        this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.swords.setMatrixAt(i, this.dummyMat);
        this.wakes.setMatrixAt(i, this.dummyMat);
      }
    }

    if (count > 0) {
      this.robes.instanceMatrix.needsUpdate = true;
      this.heads.instanceMatrix.needsUpdate = true;
      this.swords.instanceMatrix.needsUpdate = true;
      this.wakes.instanceMatrix.needsUpdate = true;
      if (this.robes.instanceColor) this.robes.instanceColor.needsUpdate = true;
    }
  }
}
