import * as THREE from 'three';

interface CacheEntry<T> {
  value: T;
  refs: number;
  persistent: boolean;
}

/**
 * Centralized reference-counted cache for shared GLB templates and textures across maps.
 */
export class ResourceCache {
  private static models = new Map<string, CacheEntry<THREE.Group>>();
  private static textures = new Map<string, CacheEntry<THREE.Texture>>();

  public static getModel(key: string): THREE.Group | undefined {
    const entry = this.models.get(key);
    if (!entry) return undefined;
    entry.refs++;
    return entry.value;
  }

  public static setModel(key: string, model: THREE.Group, persistent = true): void {
    this.models.set(key, { value: model, refs: 1, persistent });
  }

  public static hasModel(key: string): boolean {
    return this.models.has(key);
  }

  public static getTexture(key: string): THREE.Texture | undefined {
    const entry = this.textures.get(key);
    if (!entry) return undefined;
    entry.refs++;
    return entry.value;
  }

  public static setTexture(key: string, texture: THREE.Texture, persistent = false): void {
    this.textures.set(key, { value: texture, refs: 1, persistent });
  }

  public static releaseTexture(key: string): void {
    const entry = this.textures.get(key);
    if (!entry) return;
    entry.refs = Math.max(0, entry.refs - 1);
    if (!entry.persistent && entry.refs === 0) {
      entry.value.dispose();
      this.textures.delete(key);
    }
  }

  public static clearTransient(): void {
    for (const [key, entry] of this.textures.entries()) {
      if (!entry.persistent) {
        entry.value.dispose();
        this.textures.delete(key);
      }
    }
    for (const [key, entry] of this.models.entries()) {
      if (!entry.persistent) {
        entry.value.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        });
        this.models.delete(key);
      }
    }
  }

  public static getSummary(): { models: number; textures: number } {
    return {
      models: this.models.size,
      textures: this.textures.size,
    };
  }
}
