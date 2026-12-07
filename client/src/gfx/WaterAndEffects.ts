import * as THREE from 'three';

export interface WaterfallDroplet {
  fall: { x: number; topY: number; botY: number; z: number; width: number; rotY: number };
  progress: number;
  speed: number;
  offsetX: number;
  scale: number;
}

export interface AmbientParticle {
  mode: 'incense' | 'alchemy' | 'petal';
  t: number;
  speed: number;
  seed: number;
  rad: number;
}

export class WaterAndEffects {
  public static customShaderUniforms: Array<{ uTime: { value: number } }> = [];
  public static goldenArrayMeshes: THREE.Mesh[] = [];
  public static auraPillarMeshes: THREE.Mesh[] = [];
  public static smokePetsInstanced: THREE.InstancedMesh | null = null;
  public static ambientParticles: AmbientParticle[] = [];
  private static readonly dummyMat = new THREE.Matrix4();
  private static readonly dummyPos = new THREE.Vector3();
  private static readonly dummyQuat = new THREE.Quaternion();
  private static readonly dummyScale = new THREE.Vector3();

  public static buildWaterAndEffects(scene: THREE.Scene): void {
    this.goldenArrayMeshes = [];
    this.auraPillarMeshes = [];

    // Đã làm sạch hoàn toàn các mặt phẳng & cột trụ ánh sáng dư thừa cắt qua lòng suối Đào Hoa và chân tháp Trích Tinh Đài
    // (Vùng hồi phục linh khí vẫn hoạt động ngầm theo tọa độ trong GOLDEN_ARRAYS mà không gây rác hình ảnh hay Z-fighting).

    // Hạt khói & cánh hoa đào
    const pCount = 96;
    this.smokePetsInstanced = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, depthWrite: false }),
      pCount
    );
    this.smokePetsInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ambientParticles = [];
    const pCol = new THREE.Color();
    for (let i = 0; i < pCount; i++) {
      const mode = i < 28 ? 'incense' : (i < 56 ? 'alchemy' : 'petal');
      this.ambientParticles.push({
        mode,
        t: Math.random(),
        speed: 0.16 + Math.random() * 0.18,
        seed: i * 1.37,
        rad: 4 + Math.random() * 14
      });
      pCol.setHex(mode === 'incense' ? 0xe2e8f0 : (mode === 'alchemy' ? 0xfb923c : 0xf472b6));
      this.smokePetsInstanced.setColorAt(i, pCol);
    }
    scene.add(this.smokePetsInstanced);
  }

  public static update(dt: number, elapsed: number): void {
    // Cập nhật shader uniforms
    for (let i = 0; i < this.customShaderUniforms.length; i++) {
      this.customShaderUniforms[i].uTime.value = elapsed;
    }

    this.goldenArrayMeshes.forEach((m, idx) => {
      m.rotation.z = elapsed * (idx % 2 === 0 ? 0.22 : -0.25);
    });

    this.auraPillarMeshes.forEach((p, idx) => {
      p.rotation.y = elapsed * (idx % 2 === 0 ? 0.45 : -0.45);
      (p.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(elapsed * 2.4 + idx) * 0.08;
    });

    const dummyMat = this.dummyMat;
    const dummyPos = this.dummyPos;
    const dummyQuat = this.dummyQuat;
    const dummyScale = this.dummyScale;

    if (this.smokePetsInstanced) {
      for (let i = 0; i < this.ambientParticles.length; i++) {
        const p = this.ambientParticles[i];
        p.t = (p.t + p.speed * dt) % 1.0;
        if (p.mode === 'incense') {
          dummyPos.set(
            Math.sin(elapsed * 1.4 + p.seed) * (0.4 + p.t * 1.8),
            2.9 + p.t * 8.5,
            -11.5 + Math.cos(elapsed * 1.2 + p.seed) * (0.4 + p.t * 1.8)
          );
          dummyScale.setScalar(0.5 + p.t * 1.6);
        } else if (p.mode === 'alchemy') {
          dummyPos.set(
            -63 + Math.sin(elapsed * 3.5 + p.seed) * (1.2 - p.t * 0.6),
            4.5 + p.t * 6.5,
            -11 + Math.cos(elapsed * 3.5 + p.seed) * (1.2 - p.t * 0.6)
          );
          dummyScale.setScalar((1 - p.t * 0.6) * 1.15);
        } else {
          dummyPos.set(
            -62 + Math.cos(p.seed + elapsed * 0.25) * p.rad,
            7.5 - p.t * 9.5,
            37 + Math.sin(p.seed + elapsed * 0.25) * p.rad
          );
          dummyScale.set(0.55, 0.2, 0.55);
        }
        dummyQuat.identity();
        dummyMat.compose(dummyPos, dummyQuat, dummyScale);
        this.smokePetsInstanced.setMatrixAt(i, dummyMat);
      }
      this.smokePetsInstanced.instanceMatrix.needsUpdate = true;
    }
  }
}
