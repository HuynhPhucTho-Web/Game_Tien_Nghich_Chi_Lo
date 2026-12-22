import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const sharedLoader = new GLTFLoader();
const gltfCache = new Map<string, Promise<GLTF>>();

/**
 * Loads a GLB/GLTF asset once and shares the parsed Promise across callers
 * (e.g. PlayerEntity, BotManager, CharacterPreview3D) to avoid duplicate
 * downloads and parsing of large rigged models like T-pose1.glb.
 *
 * Callers that mutate the returned scene hierarchy or materials MUST clone
 * it first (use SkeletonUtils.clone for skinned meshes).
 */
export function loadGltfCached(url: string): Promise<GLTF> {
  let pending = gltfCache.get(url);
  if (!pending) {
    pending = sharedLoader.loadAsync(url).catch((err) => {
      gltfCache.delete(url);
      throw err;
    });
    gltfCache.set(url, pending);
  }
  return pending;
}

/**
 * Same as loadGltfCached, but resolves to null on error instead of rejecting.
 */
export function safeLoadGltfCached(
  url: string,
  onError?: (err: unknown) => void
): Promise<GLTF | null> {
  return loadGltfCached(url).catch((err) => {
    onError?.(err);
    return null;
  });
}
