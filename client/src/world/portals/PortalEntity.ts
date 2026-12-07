import * as THREE from 'three';
import { PortalDef } from '../contracts/MapTypes.js';
import { ResourceScope } from '../../resources/ResourceScope.js';
import { SpiritAltarPortal } from './SpiritAltarPortal.js';

/**
 * Renders a 3D Xianxia Teleport Formation (Truyền Tống Trận) with rotating rune rings,
 * floating jade/cyan energy core, and vertical spirit pillar (or SpiritAltarPortal).
 */
export class PortalEntity {
  public readonly def: PortalDef;
  public readonly group: THREE.Group;
  private spiritAltar: SpiritAltarPortal | null = null;
  private outerRing?: THREE.Mesh;
  private innerRing?: THREE.Mesh;
  private coreOrb?: THREE.Mesh;
  private beam?: THREE.Mesh;
  private baseMat?: THREE.MeshBasicMaterial;
  private beamMat?: THREE.MeshBasicMaterial;

  constructor(def: PortalDef, scene: THREE.Scene, scope: ResourceScope) {
    this.def = def;
    if (def.style === 'spirit_altar') {
      this.spiritAltar = new SpiritAltarPortal(
        { x: def.x, y: def.y, z: def.z },
        def.rotY ?? 0,
        scene,
        scope,
        0.85
      );
      this.group = this.spiritAltar.group;
      return;
    }
    this.group = new THREE.Group();
    const colorHex = def.colorHex ?? 0x38bdf8;
    const r = Math.max(1.8, def.radius * 0.75);

    this.group.position.set(def.x, def.y + 0.06, def.z);

    // Stone pedestal rim
    const rimGeo = scope.trackGeometry(new THREE.RingGeometry(r * 0.88, r * 1.12, 32));
    rimGeo.rotateX(-Math.PI / 2);
    const rimMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: colorHex,
        emissiveIntensity: 0.25,
        roughness: 0.4,
        metalness: 0.7,
        side: THREE.DoubleSide,
      })
    );
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.userData.isCameraCollider = false;
    this.group.add(rim);

    // Rotating outer rune ring
    const outerGeo = scope.trackGeometry(new THREE.RingGeometry(r * 0.65, r * 0.86, 24));
    outerGeo.rotateX(-Math.PI / 2);
    this.baseMat = scope.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.outerRing = new THREE.Mesh(outerGeo, this.baseMat);
    this.outerRing.position.y = 0.04;
    this.outerRing.userData.isCameraCollider = false;
    this.group.add(this.outerRing);

    // Counter-rotating inner ring
    const innerGeo = scope.trackGeometry(new THREE.RingGeometry(r * 0.28, r * 0.45, 6));
    innerGeo.rotateX(-Math.PI / 2);
    this.innerRing = new THREE.Mesh(innerGeo, this.baseMat);
    this.innerRing.position.y = 0.08;
    this.innerRing.userData.isCameraCollider = false;
    this.group.add(this.innerRing);

    // Vertical portal energy pillar
    const beamGeo = scope.trackGeometry(new THREE.CylinderGeometry(r * 0.55, r * 0.72, 4.6, 20, 1, true));
    this.beamMat = scope.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.beam = new THREE.Mesh(beamGeo, this.beamMat);
    this.beam.position.y = 2.3;
    this.beam.userData.isCameraCollider = false;
    this.group.add(this.beam);

    // Floating spirit orb
    const orbGeo = scope.trackGeometry(new THREE.OctahedronGeometry(0.42, 1));
    const orbMat = scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: colorHex,
        emissiveIntensity: 1.4,
        roughness: 0.15,
        metalness: 0.2,
      })
    );
    this.coreOrb = new THREE.Mesh(orbGeo, orbMat);
    this.coreOrb.position.y = 2.1;
    this.coreOrb.userData.isCameraCollider = false;
    this.group.add(this.coreOrb);

    scene.add(this.group);
    scope.trackObject(this.group, true);
  }

  public update(elapsed: number, isHighlighted: boolean): void {
    if (this.spiritAltar) {
      this.spiritAltar.update(elapsed, isHighlighted);
      return;
    }
    if (!this.outerRing || !this.innerRing || !this.beam || !this.coreOrb || !this.beamMat || !this.baseMat) return;
    this.outerRing.rotation.y = elapsed * 0.9;
    this.innerRing.rotation.y = -elapsed * 1.4;
    this.beam.rotation.y = elapsed * 0.4;
    this.coreOrb.rotation.y = elapsed * 1.6;
    this.coreOrb.position.y = 2.0 + Math.sin(elapsed * 2.4) * 0.22;

    this.beamMat.opacity = isHighlighted
      ? 0.38 + Math.sin(elapsed * 4.5) * 0.08
      : 0.18 + Math.sin(elapsed * 2.2) * 0.05;
    this.baseMat.opacity = isHighlighted ? 0.98 : 0.78;
  }
}
