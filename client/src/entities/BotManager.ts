import * as THREE from 'three';
import { loadGltfCached, safeLoadGltfCached } from '../resources/SharedGltfCache.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ProceduralTextures } from '../gfx/ProceduralTextures.js';
import { AssetTextureLibrary } from '../gfx/AssetTextureLibrary.js';
import { DAOIST_NAMES } from '../data/npcData.js';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { CompanionBotEntity } from './CompanionBotEntity.js';
import { HexPavilionBuilder } from '../world/buildings/HexPavilionBuilder.js';

export interface BotState {
  id?: string;
  isRemote?: boolean;
  gender?: 'male' | 'female';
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
  // Clean sequential AI state for local bots (Idle1 / Walk / Run / Riding only — zero spam/glitch)
  aiState?: 'idle' | 'walk' | 'run' | 'fly';
  aiTimer?: number;
  targetX?: number;
  targetZ?: number;
  nextChatAt?: number;
}

interface RemoteAvatar {
  group: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  activeAnim: string;
  currentSkin: string;
  gender: 'male' | 'female';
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
  public companions: CompanionBotEntity[] = [];
  private sharedAssets: SharedCharacterAssets | null = null;
  private femaleAssets: SharedCharacterAssets | null = null;
  private loadingAssetsPromise: Promise<void> | null = null;
  private loadingFemalePromise: Promise<void> | null = null;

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
    this.rebuildBots(6);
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
          sitOnGroundGltf,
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
          safeLoad(actionPath + 'Jumping_ride.glb'),
          safeLoad(actionPath + 'Idel_riding_leap.glb'),
          safeLoad(actionPath + 'Stand_To_Sit.glb'),
          safeLoad(actionPath + 'Sit_To_Stand.glb'),
          safeLoad(actionPath + 'Situp_To_Idle.glb'),
          safeLoad(actionPath + 'Sit_On_Ground.glb'),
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

        addClip('Idle1', idleGltf, false, false, 1.0);
        addClip('NinjaIdle', ninjaIdleGltf, false, false, 1.0);
        addClip('Walk', walkGltf, false, false, 0.92);
        addClip('Run', runGltf, false, false, 1.0);
        addClip('Jump', jumpGltf, false, false, 1.0);
        addClip('TakeOff', takeOffGltf, true, true, 1.2);
        addClip('Riding', ridingGltf, false, false, 0.95);
        addClip('StandToSit', standToSitGltf, true, true, 1.0);
        addClip('SitOnGround', sitOnGroundGltf, false, false, 0.82);
        addClip('SitToStand', sitToStandGltf, true, true, 1.0);
        addClip('SitupToIdle', situpToIdleGltf, true, true, 1.0);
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
        // Gắn ngay model thật cho cả người chơi online lẫn bot nam đang chờ
        for (let i = 0; i < this.bots.length; i++) {
          const b = this.bots[i];
          if (b.id && b.gender !== 'female' && !this.remoteAvatars.has(b.id)) {
            this.createRemoteAvatar(b.id, b.skinTexture || 'texture1', 'male', b.action);
          }
        }
      } catch (err) {
        console.warn('[BotManager] Không tải được mô hình 3D người chơi online:', err);
      }
    })();

    this.ensureFemaleAssetsLoaded();
  }

  private ensureFemaleAssetsLoaded(): void {
    if (this.femaleAssets || this.loadingFemalePromise) return;
    const basePath = '/models/figure/nu_kiem_khach/';
    const actionPath = basePath + 'skeletal_structure_action/';
    const safeLoad = (url: string) => safeLoadGltfCached(url);

    this.loadingFemalePromise = (async () => {
      try {
        const [
          tPoseGltf,
          idleGltf,
          walkGltf,
          runGltf,
          ridingGltf,
          sitOnGroundGltf,
        ] = await Promise.all([
          loadGltfCached(basePath + 't_pose/T-pose1.glb'),
          safeLoad(actionPath + 'Idel.glb'),
          safeLoad(actionPath + 'Walking.glb'),
          safeLoad(actionPath + 'Fast_Run.glb'),
          safeLoad(actionPath + 'Idel_riding_leap.glb'),
          safeLoad(actionPath + 'Sit_On_Ground.glb'),
        ]);

        const pickClip = (gltf: { animations?: THREE.AnimationClip[] } | null) =>
          gltf?.animations && gltf.animations.length > 0
            ? gltf.animations[gltf.animations.length - 1]
            : null;
        const clips: Record<string, ClipSpec> = {};
        const addClip = (name: string, gltf: any, timeScale = 1.0) => {
          const clip = pickClip(gltf);
          if (clip) clips[name] = { clip, loopOnce: false, clamp: false, timeScale };
        };

        addClip('Idle1', idleGltf, 1.0);
        addClip('Walk', walkGltf, 0.92);
        addClip('Run', runGltf, 1.0);
        addClip('Riding', ridingGltf, 0.95);
        addClip('SitOnGround', sitOnGroundGltf, 0.82);

        this.femaleAssets = {
          tPoseScene: tPoseGltf.scene,
          clips,
          skinTextures: {},
        };

        // Gắn ngay model thật cho các bot nữ đang chờ
        for (let i = 0; i < this.bots.length; i++) {
          const b = this.bots[i];
          if (b.id && b.gender === 'female' && !this.remoteAvatars.has(b.id)) {
            this.createRemoteAvatar(b.id, '', 'female', b.action);
          }
        }
      } catch (err) {
        console.warn('[BotManager] Không tải được mô hình 3D nữ kiếm khách:', err);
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

  private createRemoteAvatar(
    id: string,
    skinKey = 'texture1',
    gender: 'male' | 'female' = 'male',
    preferredInitialAnim?: string
  ): RemoteAvatar | null {
    const assets = gender === 'female' ? this.femaleAssets : this.sharedAssets;
    if (!assets) {
      if (gender === 'female') this.ensureFemaleAssetsLoaded();
      else this.ensureRemoteAssetsLoaded();
      return null;
    }
    const existing = this.remoteAvatars.get(id);
    if (existing) return existing;

    const group = new THREE.Group();
    const model = cloneSkinned(assets.tPoseScene);
    model.scale.set(1.46, 1.46, 1.46);
    model.position.set(0, 0.03, 0);
    const matSide = gender === 'female' ? THREE.DoubleSide : THREE.FrontSide;
    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = false;
        child.receiveShadow = false;
        child.frustumCulled = false;
        const mesh = child as THREE.Mesh;
        const m = mesh.material;
        if (m) {
          if (Array.isArray(m)) {
            mesh.material = m.map((mat) => {
              if (!mat) return mat;
              const cm = mat.clone();
              cm.side = matSide;
              return cm;
            });
          } else {
            const cm = m.clone();
            cm.side = matSide;
            mesh.material = cm;
          }
        }
      }
    });
    if (gender === 'male' && skinKey) {
      this.applySkinToModel(model, skinKey);
    }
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
    for (const [name, spec] of Object.entries(assets.clips)) {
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
    const initialAnim =
      preferredInitialAnim && actions[preferredInitialAnim]
        ? preferredInitialAnim
        : actions.Idle1
          ? 'Idle1'
          : 'Walk';
    if (actions[initialAnim]) {
      actions[initialAnim].enabled = true;
      actions[initialAnim].setEffectiveWeight(1);
      actions[initialAnim].play();
    }

    this.scene.add(group);
    const avatar: RemoteAvatar = {
      group,
      model,
      mixer,
      actions,
      activeAnim: initialAnim,
      currentSkin: skinKey,
      gender,
      sword,
    };
    this.remoteAvatars.set(id, avatar);
    return avatar;
  }

  private playRemoteAnim(avatar: RemoteAvatar, name: string, forceRestart = false): void {
    const targetName = avatar.actions[name] ? name : (avatar.actions.Idle1 ? 'Idle1' : avatar.activeAnim);
    if (!forceRestart && avatar.activeAnim === targetName) return;
    const next = avatar.actions[targetName];
    if (!next) return;
    const prev = avatar.actions[avatar.activeAnim];
    if (prev && prev !== next) {
      prev.fadeOut(0.25);
    }
    avatar.activeAnim = targetName;
    next.reset().setEffectiveWeight(1.0).fadeIn(0.25).play();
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

  public rebuildBots(count: number, mapId: string = 'map_01_thien_ha'): void {
    // Dọn sạch các bot độc lập cũ
    for (const c of this.companions) {
      c.dispose();
    }
    this.companions = [];
    for (const [id, avatar] of this.remoteAvatars.entries()) {
      if (id.startsWith('local_bot_')) {
        this.scene.remove(avatar.group);
        this.remoteAvatars.delete(id);
      }
    }

    const remotePlayers = this.bots.filter(b => b.isRemote);
    this.bots = [...remotePlayers];

    if (count <= 0) return;

    const malePalette = [0x38bdf8, 0x60a5fa, 0xfbbf24, 0x34d399, 0xe2e8f0];
    const femalePalette = [0xf472b6, 0xc084fc, 0xfb7185, 0x67e8f9, 0xfde68a];
    const maleNames = [
      // Tiên hiệp / kiếm hiệp ngầu
      'LangThien',
      'KiemVoSong',
      'TieuDaoTu',
      'HacLien',
      'ThienSat',
      'VanKiem',
      // Tên game thủ Việt đa kiểu
      'MinhKhang99',
      'HuyPhong',
      'ThanhDat2k',
      'NamKha',
      'TrungHieu07',
      'QuocAnh',
      'HoangNam_',
      'GiaBao24',
      'TuanKiet',
      'KhaiHoan',
    ];
    const femaleNames = [
      // Dễ thương / quốc tế
      'Luna',
      'Sakura',
      'MiuMiu',
      'Alice',
      // Tiên hiệp dịu dàng
      'HoaVoUu',
      'MộngThanh',
      'CuuUyen',
      'TuyetAnh',
      'LanhNguyet',
      'TuNguyet',
      // Tên game thủ Việt đa kiểu
      'TieuMy_04',
      'BaoNgoc',
      'LinhChi_x',
      'NhuQuynh',
      'KhanhVy',
      'MaiAnh2k3',
      'NgocHan',
      'YenNhi99',
    ];
    const usedNames = new Set<string>();
    const pickUniqueName = (pool: string[]): string => {
      const available = pool.filter((n) => !usedNames.has(n));
      const src = available.length > 0 ? available : pool;
      const chosen = src[Math.floor(Math.random() * src.length)];
      usedNames.add(chosen);
      return chosen;
    };
    const skinPool = [
      'texture1',
      'texture2',
      'robe_01_crimson_red',
      'robe_02_forest_green',
      'robe_03_golden_ochre',
      'robe_04_deep_navy',
      'robe_05_charcoal_black',
      'robe_06_original_blue',
    ];

    const isMainMap = mapId === 'map_01_thien_ha';
    const allZones = TerrainService.getSampler().getZones();
    const centerZone = allZones.find((z) => z.id === 'center') || allZones[0] || null;

    // 3 tuyến đường bộ rộng khắp cho map chính
    const groundRoutes: Array<Array<{ x: number; z: number }>> = [
      [
        { x: -3.5, z: 2.0 },
        { x: 0.0, z: 12.0 },
        { x: 0.0, z: 28.0 },
        { x: 0.0, z: 46.0 },
        { x: 0.0, z: 62.0 },
        { x: 2.8, z: 68.5 },
        { x: -1.5, z: 70.0 },
        { x: 0.0, z: 54.0 },
        { x: 0.0, z: 32.0 },
        { x: 0.0, z: 14.0 },
        { x: 5.5, z: 3.5 },
        { x: 3.5, z: -3.0 },
      ],
      [
        { x: 4.5, z: 2.5 },
        { x: 0.0, z: -15.0 },
        { x: 0.0, z: -35.0 },
        { x: 0.0, z: -55.0 },
        { x: 0.0, z: -68.0 },
        { x: 8.5, z: -72.0 },
        { x: -8.5, z: -72.0 },
        { x: 0.0, z: -60.0 },
        { x: 0.0, z: -35.0 },
        { x: 0.0, z: -16.0 },
        { x: -5.5, z: 4.0 },
        { x: 2.0, z: 8.5 },
      ],
      [
        { x: 6.5, z: 2.0 },
        { x: 18.0, z: -8.0 },
        { x: 36.0, z: -19.0 },
        { x: 52.0, z: -29.0 },
        { x: 54.0, z: -34.0 },
        { x: 42.0, z: -23.0 },
        { x: 22.0, z: -11.0 },
        { x: 5.0, z: 5.5 },
        { x: -5.0, z: 8.0 },
        { x: -6.0, z: -2.0 },
      ],
    ];

    // Điểm đến trên không chỉ dùng cho map chính
    const skyLandmarks: Array<{ x: number; z: number; y: number }> = allZones.length > 0
      ? allZones.slice(0, 8).map((z) => ({ x: z.x, z: z.z, y: z.y }))
      : [
          { x: 0, z: 0, y: 0 },
          { x: 0, z: -78, y: 7.5 },
          { x: 58, z: -34, y: 4.5 },
          { x: -62, z: -32, y: 3.6 },
          { x: 58, z: 34, y: 1.8 },
          { x: -60, z: 35, y: -2.0 },
          { x: 0, z: 68, y: -3.5 },
        ];

    // Map phụ dùng các điểm đi bộ an toàn bên trong chính hòn đảo đó (không bị kẹt tọa độ map chính)
    const secondaryWaypoints: Array<{ x: number; z: number }> = centerZone
      ? [
          { x: centerZone.x, z: centerZone.z + 10 },
          { x: centerZone.x - 8, z: centerZone.z + 4 },
          { x: centerZone.x + 8, z: centerZone.z + 4 },
          { x: centerZone.x - 6, z: centerZone.z - 6 },
          { x: centerZone.x + 6, z: centerZone.z - 6 },
          { x: centerZone.x, z: centerZone.z },
        ]
      : [
          { x: -4, z: 8 },
          { x: 4, z: 8 },
          { x: 0, z: 2 },
        ];

    const teaSeats = isMainMap ? HexPavilionBuilder.getAllChairSeats() : [];

    for (let i = 0; i < count; i++) {
      const gender: 'male' | 'female' = Math.random() < 0.5 ? 'female' : 'male';
      // 1 bot ngồi uống trà tại bàn trà Trà Đình (nếu map chính có ghế)
      const teaSeat = isMainMap && i === 4 && teaSeats.length > 0
        ? teaSeats[Math.floor(Math.random() * teaSeats.length)]
        : undefined;
      // Chỉ cho bot ngự kiếm bay ở map chính (map phụ chỉ đi bộ thám hiểm cho tự nhiên, không kẹt bay!)
      const isFlyingBot = isMainMap && !teaSeat && (i % 2 === 1 || !centerZone);
      const namePool = gender === 'female' ? femaleNames : maleNames;
      const palette = gender === 'female' ? femalePalette : malePalette;
      const chosenName = pickUniqueName(namePool);
      const chosenColor = palette[Math.floor(Math.random() * palette.length)];
      const chosenSkin = skinPool[Math.floor(Math.random() * skinPool.length)];

      let homeX = 0;
      let homeY = 0;
      let homeZ = -4;
      let wps: Array<{ x: number; z: number; y?: number }> = isMainMap ? skyLandmarks : secondaryWaypoints;
      const orbitRx = 16 + (i % 3) * 4.5;
      const orbitRz = 15 + (i % 2) * 4.5;
      const orbitAngle = (i / Math.max(1, count)) * Math.PI * 2;
      const orbitSpeed = (0.12 + (i % 3) * 0.025) * (i % 2 === 0 ? 1 : -1);

      if (!isFlyingBot && centerZone) {
        if (isMainMap) {
          const routeIdx = Math.floor(i / 2) % groundRoutes.length;
          wps = groundRoutes[routeIdx];
          const startWp = wps[0];
          homeX = startWp.x;
          homeZ = startWp.z;
        } else {
          wps = secondaryWaypoints;
          const startWp = wps[i % wps.length];
          homeX = startWp.x;
          homeZ = startWp.z;
        }
        const gy = TerrainService.getWalkableSurfaceHeight(homeX, homeZ);
        homeY = gy > -50 ? gy : centerZone.y;
      } else {
        const startSky = skyLandmarks[i % skyLandmarks.length];
        homeX = startSky.x;
        homeZ = startSky.z;
        homeY = startSky.y + 8.5 + (i % 3) * 2.0;
      }

      const entity = new CompanionBotEntity(
        {
          id: `local_bot_${i}`,
          name: chosenName,
          gender,
          skinTexture: chosenSkin,
          isFlying: isFlyingBot,
          homeX: teaSeat ? teaSeat.x : homeX,
          homeY: teaSeat ? teaSeat.y : homeY,
          homeZ: teaSeat ? teaSeat.z : homeZ,
          waypoints: wps,
          orbitRx,
          orbitRz,
          orbitAngle,
          orbitSpeed,
          teaSeat: teaSeat
            ? { x: teaSeat.x, y: teaSeat.y, z: teaSeat.z, facingYaw: teaSeat.facingYaw }
            : undefined,
        },
        this.scene
      );
      this.companions.push(entity);

      // Snapshot nhẹ chỉ để WorldOverlay/MiniMap hiện tên, chat bubble và chấm bản đồ
      this.bots.push({
        id: entity.id,
        gender,
        name: chosenName,
        colorHex: chosenColor,
        skinTexture: chosenSkin,
        isFlying: isFlyingBot,
        angle: orbitAngle,
        speed: orbitSpeed,
        rx: orbitRx,
        rz: orbitRz,
        centerX: homeX,
        centerZ: homeZ,
        baseY: homeY,
        trueX: entity.mesh.position.x,
        trueY: entity.mesh.position.y,
        trueZ: entity.mesh.position.z,
        trueYaw: entity.mesh.rotation.y,
        netX: entity.mesh.position.x,
        netY: entity.mesh.position.y,
        netZ: entity.mesh.position.z,
        netYaw: entity.mesh.rotation.y,
        renderX: entity.mesh.position.x,
        renderY: entity.mesh.position.y,
        renderZ: entity.mesh.position.z,
        renderYaw: entity.mesh.rotation.y,
      });
    }
  }

  public update(dt: number, elapsed: number, _playerPos?: THREE.Vector3): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // Cập nhật độc lập từng CompanionBotEntity (giống hệt NPCEntity.update)
    const companionById = new Map<string, CompanionBotEntity>();
    for (let i = 0; i < this.companions.length; i++) {
      const c = this.companions[i];
      c.update(safeDt, elapsed);
      companionById.set(c.id, c);
    }

    const emitSnap = (elapsed - this.lastNetSnap) >= 0.125;
    if (emitSnap) this.lastNetSnap = elapsed;

    const count = this.bots.length;
    this.robes.count = count;
    this.heads.count = count;
    this.swords.count = count;
    this.wakes.count = count;

    const alpha = 1 - Math.exp(-11 * safeDt);

    for (let i = 0; i < count; i++) {
      const b = this.bots[i];

      // Nếu là bot độc lập: chỉ đồng bộ snapshot vị trí/chat cho UI (tên & minimap), ẩn InstancedMesh giữ chỗ!
      if (!b.isRemote && b.id) {
        const comp = companionById.get(b.id);
        if (comp) {
          b.renderX = comp.mesh.position.x;
          b.renderY = comp.mesh.position.y;
          b.renderZ = comp.mesh.position.z;
          b.renderYaw = comp.mesh.rotation.y;
          b.chatBubbleText = comp.chatBubbleText;
          b.chatBubbleUntil = comp.chatBubbleUntil;
        }
        this.dummyScale.set(0, 0, 0);
        this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.robes.setMatrixAt(i, this.dummyMat);
        this.heads.setMatrixAt(i, this.dummyMat);
        this.swords.setMatrixAt(i, this.dummyMat);
        this.wakes.setMatrixAt(i, this.dummyMat);
        continue;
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

      const avatar = b.id
        ? (this.remoteAvatars.get(b.id) || this.createRemoteAvatar(b.id, b.skinTexture || 'texture1', b.gender || 'male', b.action))
        : null;

      if (avatar) {
        // Cập nhật đúng loại texture trang phục nếu là nhân vật nam đổi skin
        const wantedSkin = b.skinTexture || 'texture1';
        if (avatar.gender === 'male' && avatar.currentSkin !== wantedSkin) {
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
        avatar.group.rotation.z = 0;
        avatar.sword.visible = b.isFlying;

        if (!b.isRemote) {
          // Bot local CHỈ chuyển theo đúng aiState (Idle1 / Walk / Run / Riding), tuyệt đối không rơi vào moveDist gây spam!
          const targetAnim =
            b.aiState === 'fly'
              ? 'Riding'
              : b.aiState === 'run'
                ? 'Run'
                : b.aiState === 'walk'
                  ? 'Walk'
                  : 'Idle1';
          this.playRemoteAnim(avatar, targetAnim);
        } else if (b.action && avatar.actions[b.action]) {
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
        avatar.mixer.update(safeDt);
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
