import * as THREE from 'three';

/**
 * Tracks GPU and scene resources belonging to a specific lifecycle scope (e.g. a Map or Global).
 * Calling disposeAll() removes tracked roots from the scene and frees geometries, materials, and textures.
 */
export class ResourceScope {
  public readonly id: string;
  private geometries = new Set<THREE.BufferGeometry>();
  private materials = new Set<THREE.Material>();
  private textures = new Set<THREE.Texture>();
  private renderTargets = new Set<THREE.WebGLRenderTarget>();
  private roots = new Set<THREE.Object3D>();
  private customDisposers: Array<() => void> = [];

  constructor(id: string) {
    this.id = id;
  }

  public trackGeometry<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.add(geo);
    return geo;
  }

  public trackMaterial<T extends THREE.Material>(mat: T): T {
    this.materials.add(mat);
    return mat;
  }

  public trackTexture<T extends THREE.Texture>(tex: T): T {
    this.textures.add(tex);
    return tex;
  }

  public trackRenderTarget<T extends THREE.WebGLRenderTarget>(rt: T): T {
    this.renderTargets.add(rt);
    return rt;
  }

  /**
   * Registers an Object3D subtree so its geometries and materials are disposed on unload.
   */
  public trackObject<T extends THREE.Object3D>(obj: T, isRoot = true): T {
    if (isRoot) {
      this.roots.add(obj);
    }
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) {
        this.geometries.add(mesh.geometry);
      }
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => this.materials.add(m));
        } else {
          this.materials.add(mesh.material);
        }
      }
    });
    return obj;
  }

  public addDisposer(fn: () => void): void {
    this.customDisposers.push(fn);
  }

  /**
   * Detaches tracked root objects from the scene without disposing GPU resources,
   * allowing the map to be cached in memory and re-attached later.
   */
  public detachRoots(): void {
    for (const root of this.roots) {
      root.parent?.remove(root);
    }
  }

  /**
   * Re-attaches previously detached root objects back into the target scene.
   */
  public attachRoots(scene: THREE.Scene): void {
    for (const root of this.roots) {
      if (root.parent !== scene) {
        scene.add(root);
      }
    }
  }

  public disposeAll(): void {
    for (const fn of this.customDisposers) {
      try {
        fn();
      } catch (err) {
        console.warn(`[ResourceScope:${this.id}] Custom disposer error:`, err);
      }
    }
    this.customDisposers = [];

    for (const root of this.roots) {
      root.parent?.remove(root);
    }
    this.roots.clear();

    for (const geo of this.geometries) {
      geo.dispose();
    }
    this.geometries.clear();

    for (const mat of this.materials) {
      mat.dispose();
    }
    this.materials.clear();

    for (const tex of this.textures) {
      tex.dispose();
    }
    this.textures.clear();

    for (const rt of this.renderTargets) {
      rt.dispose();
    }
    this.renderTargets.clear();
  }

  public getStats(): { geometries: number; materials: number; textures: number; roots: number } {
    return {
      geometries: this.geometries.size,
      materials: this.materials.size,
      textures: this.textures.size,
      roots: this.roots.size,
    };
  }
}
