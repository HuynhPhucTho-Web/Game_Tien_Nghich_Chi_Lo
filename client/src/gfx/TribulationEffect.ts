import * as THREE from 'three';
import { soundManager } from '../core/SoundManager.js';
import { eventBus } from '../core/EventBus.js';

/**
 * Hiệu ứng Thiên Kiếp (Lôi Kiếp) khi đột phá cảnh giới.
 * Nhẹ cho Web & Mobile (dùng CylinderGeometry + RingGeometry additive, không tạo PointLight động).
 */
export class TribulationEffect {
  private boltGeo: THREE.CylinderGeometry;
  private ringGeo: THREE.RingGeometry;
  private boltMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  private boltMesh: THREE.Mesh;
  private ringMesh: THREE.Mesh;
  private timers: number[] = [];

  constructor(private scene: THREE.Scene) {
    this.boltGeo = new THREE.CylinderGeometry(0.38, 1.9, 48, 10, 1, true);
    this.ringGeo = new THREE.RingGeometry(1.1, 3.4, 28);

    this.boltMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.boltMesh = new THREE.Mesh(this.boltGeo, this.boltMat);
    this.boltMesh.visible = false;
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.visible = false;

    this.scene.add(this.boltMesh);
    this.scene.add(this.ringMesh);
  }

  public trigger(pos: THREE.Vector3, strikes = 3): void {
    this.clearTimers();

    const playSingleStrike = (index: number) => {
      const isFinal = index === strikes - 1;
      const boltColor = isFinal ? 0xfef08a : index === 1 ? 0x7dd3fc : 0xe0f2fe;
      const ringColor = isFinal ? 0xfbbf24 : 0x38bdf8;

      this.boltMat.color.setHex(boltColor);
      this.ringMat.color.setHex(ringColor);
      this.boltMesh.position.set(pos.x, pos.y + 24, pos.z);
      this.ringMesh.position.set(pos.x, pos.y + 0.25, pos.z);
      this.boltMesh.visible = true;
      this.ringMesh.visible = true;
      this.boltMesh.scale.set(isFinal ? 1.35 : 0.85 + index * 0.15, 1, isFinal ? 1.35 : 0.85 + index * 0.15);
      this.ringMesh.scale.setScalar(0.8);

      soundManager.playSFX('skill_thunder', isFinal ? 1.0 : 0.72);
      eventBus.emit('camera:shake', { intensity: isFinal ? 0.28 : 0.14, duration: isFinal ? 0.3 : 0.16 });

      const start = performance.now();
      const dur = isFinal ? 850 : 480;
      const tick = () => {
        const t = Math.min(1, (performance.now() - start) / dur);
        this.boltMat.opacity = (1 - t) * (isFinal ? 0.95 : 0.78);
        this.ringMat.opacity = (1 - t) * 0.92;
        const s = 0.8 + t * (isFinal ? 5.2 : 3.2);
        this.ringMesh.scale.setScalar(s);
        if (t < 1) {
          requestAnimationFrame(tick);
        } else if (isFinal) {
          this.boltMesh.visible = false;
          this.ringMesh.visible = false;
        }
      };
      requestAnimationFrame(tick);
    };

    for (let i = 0; i < strikes; i++) {
      const id = window.setTimeout(() => playSingleStrike(i), i * 620);
      this.timers.push(id);
    }
  }

  private clearTimers(): void {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];
  }

  public dispose(): void {
    this.clearTimers();
    this.scene.remove(this.boltMesh);
    this.scene.remove(this.ringMesh);
    this.boltGeo.dispose();
    this.ringGeo.dispose();
    this.boltMat.dispose();
    this.ringMat.dispose();
  }
}
