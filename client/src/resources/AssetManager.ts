import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ResourceCache } from './ResourceCache.js';

export interface TextureLoadOptions {
  colorSpace?: THREE.ColorSpace;
  repeat?: [number, number];
  anisotropy?: number;
  persistent?: boolean;
}

/**
 * Unified async asset loader supporting GLB/GLTF models (with SkeletonUtils cloning),
 * cached PBR textures, and procedural fallbacks.
 */
export class AssetManager {
  private static gltfLoader = new GLTFLoader();
  private static textureLoader = new THREE.TextureLoader();
  private static inflightModels = new Map<string, Promise<THREE.Group | null>>();

  public static async loadGLB(
    path: string,
    fallbackFactory?: () => THREE.Object3D,
    options: { persistent?: boolean; skinned?: boolean } = {}
  ): Promise<THREE.Object3D> {
    const persistent = options.persistent ?? true;
    const cached = ResourceCache.getModel(path);
    if (cached) {
      return options.skinned ? cloneSkinned(cached) : cached.clone(true);
    }

    let pending = this.inflightModels.get(path);
    if (!pending) {
      pending = new Promise<THREE.Group | null>((resolve) => {
        this.gltfLoader.load(
          path,
          (gltf) => {
            const model = gltf.scene;
            model.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
              }
            });
            ResourceCache.setModel(path, model, persistent);
            resolve(model);
          },
          undefined,
          () => resolve(null)
        );
      }).finally(() => {
        this.inflightModels.delete(path);
      });
      this.inflightModels.set(path, pending);
    }

    const loaded = await pending;
    if (loaded) {
      return options.skinned ? cloneSkinned(loaded) : loaded.clone(true);
    }

    if (fallbackFactory) {
      return fallbackFactory();
    }

    return new THREE.Mesh(
      new THREE.BoxGeometry(1, 2, 1),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 })
    );
  }

  public static loadTexture(path: string, options: TextureLoadOptions = {}): THREE.Texture {
    const cached = ResourceCache.getTexture(path);
    if (cached) return cached;

    const tex = this.textureLoader.load(path);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (options.repeat) {
      tex.repeat.set(options.repeat[0], options.repeat[1]);
    }
    if (options.anisotropy) {
      tex.anisotropy = options.anisotropy;
    }
    tex.colorSpace = options.colorSpace ?? THREE.NoColorSpace;
    ResourceCache.setTexture(path, tex, options.persistent ?? true);
    return tex;
  }

  public static async preloadBatch(
    paths: string[],
    onProgress?: (loaded: number, total: number) => void
  ): Promise<void> {
    const total = paths.length;
    if (total === 0) {
      onProgress?.(1, 1);
      return;
    }
    let done = 0;
    await Promise.all(
      paths.map(async (path) => {
        if (path.endsWith('.glb') || path.endsWith('.gltf')) {
          await this.loadGLB(path);
        } else {
          this.loadTexture(path);
        }
        done++;
        onProgress?.(done, total);
      })
    );
  }
}
