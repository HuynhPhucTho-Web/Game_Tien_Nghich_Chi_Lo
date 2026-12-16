import * as THREE from 'three';
import { DEFAULT_QUALITY_TIER, GRAPHICS_PRESETS, QualityTier } from '../config/graphicsPresets.js';

/**
 * Owns WebGLRenderer lifecycle, resize handling, tone mapping, and quality tier scaling.
 */
export class RendererManager {
  public readonly renderer: THREE.WebGLRenderer;
  public currentTier: QualityTier = DEFAULT_QUALITY_TIER;
  private resizeHandler: () => void;

  constructor(container: HTMLElement, private camera: THREE.PerspectiveCamera) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      logarithmicDepthBuffer: false,
    });
    const preset = GRAPHICS_PRESETS[this.currentTier];
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.maxPixelRatio));
    this.renderer.shadowMap.enabled = preset.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.domElement.id = 'webgl-canvas';
    container.appendChild(this.renderer.domElement);

    this.resizeHandler = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', this.resizeHandler);
  }

  public setQualityTier(tier: QualityTier): number {
    this.currentTier = tier;
    const preset = GRAPHICS_PRESETS[tier];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.maxPixelRatio));
    this.renderer.shadowMap.enabled = preset.shadowsEnabled;
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    return preset.maxViewDistance;
  }

  public render(scene: THREE.Scene, camera: THREE.Camera = this.camera): void {
    this.renderer.render(scene, camera);
  }

  public dispose(): void {
    window.removeEventListener('resize', this.resizeHandler);
    this.renderer.dispose();
  }
}
