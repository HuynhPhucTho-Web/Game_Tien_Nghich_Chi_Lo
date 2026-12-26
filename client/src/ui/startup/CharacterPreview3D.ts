import * as THREE from 'three';
import { loadGltfCached } from '../../resources/SharedGltfCache.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getCharacterModel, PLAYER_SKIN_TEXTURES } from '../../data/characterCatalog.js';

/**
 * Lightweight 3D character preview widget for the character selection & creation screen.
 * Loads the character T-Pose GLB + Idel.glb animation, supports drag-to-rotate,
 * live skin/robe texture swapping, and pauses/disposes cleanly when entering the game.
 */
export class CharacterPreview3D {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textureLoader = new THREE.TextureLoader();

  private currentModelGroup: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private currentTexture: THREE.Texture | null = null;
  private currentModelId = '';
  private currentSkinId = '';
  private targetYaw = 0;
  private currentYaw = 0;
  private zoomDist = 3.45;
  private baseZoomDist = 3.45;
  private isDragging = false;
  private lastPointerX = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;

  private rafId: number | null = null;
  private lastTimeMs = 0;
  private isRunning = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(initialWidth = 280, initialHeight = 280) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(initialWidth, initialHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.className = 'w-full h-full block cursor-grab active:cursor-grabbing touch-none';

    this.camera = new THREE.PerspectiveCamera(40, initialWidth / initialHeight, 0.1, 40);
    this.camera.position.set(0, 0.98, 3.55);
    this.camera.lookAt(0, 0.88, 0);

    // Studio lighting
    this.scene.add(new THREE.HemisphereLight(0xfff7ed, 0x1e293b, 1.15));
    const keyLight = new THREE.DirectionalLight(0xfff4d6, 2.0);
    keyLight.position.set(2.5, 4.0, 3.0);
    this.scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-2.8, 2.5, -2.5);
    this.scene.add(rimLight);

    this.bindDragEvents();
  }

  private bindDragEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.lastPinchDist > 0) {
          const delta = this.lastPinchDist - dist;
          this.zoomDist = THREE.MathUtils.clamp(this.zoomDist + delta * 0.012, 1.85, 5.5);
          this.camera.position.z = this.zoomDist;
        }
        this.lastPinchDist = dist;
        return;
      }

      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      this.targetYaw += dx * 0.014;
    });
    const endDrag = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) this.lastPinchDist = 0;
      if (this.activePointers.size === 0) {
        this.isDragging = false;
        // Release -> smoothly return to front-facing pose
        this.targetYaw = 0;
      }
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);
    dom.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoomDist = THREE.MathUtils.clamp(this.zoomDist + e.deltaY * 0.0025, 1.85, 5.5);
        this.camera.position.z = this.zoomDist;
      },
      { passive: false }
    );
  }

  public mountTo(container: HTMLElement | null): void {
    if (!container) return;
    if (this.renderer.domElement.parentElement !== container) {
      container.innerHTML = '';
      container.appendChild(this.renderer.domElement);
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    this.resizeObserver = new ResizeObserver(() => this.resizeToContainer(container));
    this.resizeObserver.observe(container);
    this.resizeToContainer(container);
    requestAnimationFrame(() => this.resizeToContainer(container));
    this.start();
  }

  public resizeToContainer(container?: HTMLElement | null): void {
    const el = container || this.renderer.domElement.parentElement;
    if (!el) return;
    const w = Math.max(160, el.clientWidth || 280);
    const h = Math.max(160, el.clientHeight || 220);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Keep full character framed from head to toe on both wide desktop and narrow mobile
    const nextBase = aspect < 1.0 ? 3.9 : 3.45;
    if (Math.abs(this.zoomDist - this.baseZoomDist) < 0.05) {
      this.zoomDist = nextBase;
    }
    this.baseZoomDist = nextBase;
    this.camera.position.set(0, 0.96, this.zoomDist);
    this.camera.lookAt(0, 0.86, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public async setModelAndSkin(modelId?: string, skinId?: string): Promise<void> {
    const modelDef = getCharacterModel(modelId);
    const resolvedSkinId = skinId && PLAYER_SKIN_TEXTURES[skinId] ? skinId : modelDef.defaultSkinId;

    if (this.currentModelId !== modelDef.id || !this.currentModelGroup) {
      this.currentModelId = modelDef.id;
      await this.loadCharacterModel(modelDef.basePath);
    }

    if (this.currentSkinId !== resolvedSkinId) {
      this.currentSkinId = resolvedSkinId;
      await this.applySkin(resolvedSkinId);
    }
  }

  private async loadCharacterModel(basePath: string): Promise<void> {
    if (this.currentModelGroup) {
      this.scene.remove(this.currentModelGroup);
      this.currentModelGroup = null;
    }
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }

    try {
      const ownAnimPath = `${basePath}skeletal_structure_action/Idel.glb`;
      const sharedAnimPath = '/models/figure/nam_pham_nhan/skeletal_structure_action/Idel.glb';
      const animPath = basePath.includes('/nu_kiem_khach/') ? ownAnimPath : sharedAnimPath;
      const [tPoseGltf, idleGltf] = await Promise.all([
        loadGltfCached(`${basePath}t_pose/T-pose1.glb?v=${Date.now()}`),
        loadGltfCached(`${animPath}?v=${Date.now()}`),
      ]);

      const model = cloneSkinned(tPoseGltf.scene);
      model.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => m.clone());
          } else if (mesh.material) {
            mesh.material = mesh.material.clone();
          }
        }
      });
      // Scale to a clean ~1.65m height and keep feet grounded at y = 0
      model.scale.setScalar(1.36);
      model.position.set(0, 0.02, 0);
      model.rotation.y = this.targetYaw;

      this.currentModelGroup = model;
      this.scene.add(model);

      if (idleGltf.animations && idleGltf.animations.length > 0) {
        const clip = idleGltf.animations[idleGltf.animations.length - 1];
        this.mixer = new THREE.AnimationMixer(model);
        const action = this.mixer.clipAction(clip);
        action.play();
        this.mixer.update(0.016);
      }

      // Auto-center vertically if the rigged idle pose shifts hips
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.08 && Math.abs(box.min.y) < 3.0) {
        model.position.y -= box.min.y;
      }
    } catch (err) {
      console.warn('[CharacterPreview3D] Không thể tải model 3D:', err);
    }
  }

  private async applySkin(skinId: string): Promise<void> {
    if (!this.currentModelGroup) return;
    const opt = PLAYER_SKIN_TEXTURES[skinId] || PLAYER_SKIN_TEXTURES.robe_06_original_blue;
    if (!opt || !opt.path) {
      // Model có sẵn texture PBR WebP gốc trong file GLB — giữ nguyên không ghi đè
      return;
    }

    try {
      const tex = await this.textureLoader.loadAsync(opt.path);
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;

      if (this.currentTexture) {
        this.currentTexture.dispose();
      }
      this.currentTexture = tex;

      this.currentModelGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = (child as THREE.Mesh).material;
          const mats = Array.isArray(m) ? m : [m];
          mats.forEach((mat: any) => {
            if (mat) {
              mat.map = tex;
              mat.needsUpdate = true;
            }
          });
        }
      });
    } catch (err) {
      console.warn('[CharacterPreview3D] Không thể tải skin:', opt.path, err);
    }
  }

  public start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimeMs = performance.now();
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  public stop(): void {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private loop(nowMs: number): void {
    if (!this.isRunning) return;
    this.rafId = requestAnimationFrame((n) => this.loop(n));

    const dt = Math.min((nowMs - this.lastTimeMs) / 1000, 0.05);
    this.lastTimeMs = nowMs;

    if (this.mixer) {
      this.mixer.update(dt);
    }
    if (this.currentModelGroup) {
      const lerpSpeed = this.isDragging ? 18 : 7.5;
      this.currentYaw = THREE.MathUtils.lerp(this.currentYaw, this.targetYaw, Math.min(1, dt * lerpSpeed));
      this.currentModelGroup.rotation.y = this.currentYaw;
    }

    this.renderer.render(this.scene, this.camera);
  }
}
