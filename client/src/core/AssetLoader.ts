import * as THREE from 'three';
import { AssetManager } from '../resources/AssetManager.js';

/**
 * Backward-compatible facade forwarding to the centralized AssetManager + ResourceCache.
 */
export class AssetLoader {
  public static loadGLB(path: string, fallbackFactory?: () => THREE.Object3D): Promise<THREE.Object3D> {
    return AssetManager.loadGLB(path, fallbackFactory);
  }
}
