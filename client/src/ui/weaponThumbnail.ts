import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ItemDef } from '../data/itemData.js';

export const MODEL_THUMB_CACHE = new Map<string, string>();
let modelThumbPromise: Promise<void> | null = null;
const modelThumbLoader = new GLTFLoader();

export async function ensureWeaponThumbnails(items: ItemDef[]): Promise<void> {
  const pending = items.filter((item) => item.modelPath && !MODEL_THUMB_CACHE.has(item.modelPath));
  if (pending.length === 0) return;

  if (modelThumbPromise) {
    await modelThumbPromise;
    return;
  }

  modelThumbPromise = (async () => {
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      const size = 128;
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(size, size, false);
      renderer.setPixelRatio(1);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 20);
      camera.position.set(0, 0, 1.35);

      scene.add(new THREE.AmbientLight(0xffffff, 1.25));
      const keyLight = new THREE.DirectionalLight(0xfff4dd, 2.2);
      keyLight.position.set(2, 3, 2.5);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0x88ccff, 1.35);
      rimLight.position.set(-2.5, -1, -2);
      scene.add(rimLight);

      for (const item of pending) {
        const path = item.modelPath!;
        if (MODEL_THUMB_CACHE.has(path)) continue;
        try {
          const gltf = await modelThumbLoader.loadAsync(path);
          const root = gltf.scene;
          const box = new THREE.Box3().setFromObject(root);
          const center = box.getCenter(new THREE.Vector3());
          const dims = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(dims.x, dims.y, dims.z, 0.001);

          const pivot = new THREE.Group();
          root.position.sub(center);
          pivot.add(root);
          const scale = 0.88 / maxDim;
          pivot.scale.setScalar(scale);
          pivot.rotation.set(0.08, Math.PI * 0.42, -Math.PI * 0.22);

          scene.add(pivot);
          renderer.render(scene, camera);
          MODEL_THUMB_CACHE.set(path, renderer.domElement.toDataURL('image/png'));
          scene.remove(pivot);

          root.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.geometry?.dispose();
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((m) => m?.dispose());
            }
          });
        } catch (err) {
          console.warn(`[Thumb] Không thể tạo ảnh 3D cho ${path}:`, err);
        }
      }
    } finally {
      renderer?.dispose();
      modelThumbPromise = null;
    }
  })();

  await modelThumbPromise;
}
