import * as THREE from 'three';
import {
  BatchedRenderer,
  ParticleSystem,
  SphereEmitter,
  ConeEmitter,
  PointEmitter,
  SizeOverLife,
  ColorOverLife,
  ColorRange,
  SpeedOverLife,
  PiecewiseBezier,
  Bezier,
  IntervalValue,
  ConstantValue,
  RenderMode,
} from 'three.quarks';

/**
 * Hệ thống hiệu ứng hạt tự nhiên sử dụng thư viện three.quarks (GPU BatchedRenderer).
 * Mọi hạt đều dùng texture Gaussian siêu mềm không viền cứng, chuyển kích thước & màu sắc
 * mượt qua SizeOverLife / ColorOverLife (không còn cảm giác "nhựa" hay mảng cứng).
 */
export class QuarksVfxSystem {
  public readonly batchRenderer: BatchedRenderer;
  private scene: THREE.Scene;
  private softGlowTex: THREE.CanvasTexture;
  private softWispTex: THREE.CanvasTexture;
  private softSparkTex: THREE.CanvasTexture;
  private chargeSystem: ParticleSystem | null = null;
  private chargeCoreSystem: ParticleSystem | null = null;
  private chargeActive = false;
  private swordMistSystem: ParticleSystem | null = null;
  private swordStardustSystem: ParticleSystem | null = null;
  private swordFlightActive = false;
  private oneShotSystems: { ps: ParticleSystem; age: number; maxAge: number }[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.batchRenderer = new BatchedRenderer();
    this.scene.add(this.batchRenderer);

    this.softGlowTex = this.createSoftGlowTexture();
    this.softWispTex = this.createSoftWispTexture();
    this.softSparkTex = this.createSoftSparkTexture();
  }

  private createSoftGlowTexture(): THREE.CanvasTexture {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const cx = size / 2;
    const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.18, 'rgba(225,250,255,0.85)');
    g.addColorStop(0.42, 'rgba(130,225,255,0.34)');
    g.addColorStop(0.72, 'rgba(56,189,248,0.08)');
    g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  private createSoftWispTexture(): THREE.CanvasTexture {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    // Khói linh khí mềm dạng mây tán sắc tự nhiên
    const blobs = [
      { x: 0, y: 0, r: 46, a: 0.48 },
      { x: -16, y: -8, r: 30, a: 0.30 },
      { x: 18, y: 10, r: 28, a: 0.28 },
      { x: 6, y: -18, r: 24, a: 0.24 },
      { x: -8, y: 18, r: 26, a: 0.22 },
    ];
    for (const b of blobs) {
      const g = ctx.createRadialGradient(cx + b.x, cx + b.y, 0, cx + b.x, cx + b.y, b.r);
      g.addColorStop(0.0, `rgba(210,248,255,${b.a})`);
      g.addColorStop(0.5, `rgba(110,210,255,${b.a * 0.42})`);
      g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx + b.x, cx + b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  private createSoftSparkTexture(): THREE.CanvasTexture {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const cx = size / 2;
    const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.25, 'rgba(230,252,255,0.9)');
    g.addColorStop(0.55, 'rgba(103,232,249,0.28)');
    g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  private ensureChargeSystems(): void {
    if (this.chargeSystem && this.chargeCoreSystem) return;

    // 1. Luồng hạt linh khí hút xoáy nhẹ vào bàn tay khi tụ lực
    this.chargeSystem = new ParticleSystem({
      duration: 2.0,
      looping: true,
      startLife: new IntervalValue(0.24, 0.44),
      startSpeed: new IntervalValue(-1.15, -0.45), // Hút ngược vào tâm bàn tay!
      startSize: new IntervalValue(0.05, 0.14),
      startColor: new ColorRange(
        new THREE.Vector4(0.62, 0.94, 1.0, 0.85),
        new THREE.Vector4(0.92, 0.99, 1.0, 0.95)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      shape: new SphereEmitter({ radius: 0.34, thickness: 0.25 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softSparkTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    this.chargeSystem.addBehavior(
      new SizeOverLife(new PiecewiseBezier([[new Bezier(0.15, 1.1, 0.9, 0.0), 0]]))
    );
    this.chargeSystem.addBehavior(
      new ColorOverLife(
        new ColorRange(
          new THREE.Vector4(0.35, 0.82, 1.0, 0.0),
          new THREE.Vector4(0.95, 1.0, 1.0, 0.85)
        )
      )
    );
    this.batchRenderer.addSystem(this.chargeSystem);
    this.scene.add(this.chargeSystem.emitter);

    // 2. Lớp sương sáng mềm ngay lòng bàn tay (thay quả cầu nhựa cứng!)
    this.chargeCoreSystem = new ParticleSystem({
      duration: 2.0,
      looping: true,
      startLife: new IntervalValue(0.18, 0.32),
      startSpeed: new IntervalValue(0.02, 0.12),
      startSize: new IntervalValue(0.28, 0.46),
      startColor: new ColorRange(
        new THREE.Vector4(0.36, 0.85, 1.0, 0.55),
        new THREE.Vector4(0.88, 0.98, 1.0, 0.72)
      ),
      worldSpace: false,
      emissionOverTime: new ConstantValue(0),
      shape: new PointEmitter(),
      material: new THREE.MeshBasicMaterial({
        map: this.softWispTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    this.chargeCoreSystem.addBehavior(
      new SizeOverLife(new PiecewiseBezier([[new Bezier(0.4, 1.05, 1.15, 0.2), 0]]))
    );
    this.batchRenderer.addSystem(this.chargeCoreSystem);
    this.scene.add(this.chargeCoreSystem.emitter);
  }

  public updateChargeEffect(active: boolean, worldPos?: THREE.Vector3, _progress = 0): void {
    if (active && worldPos) {
      this.ensureChargeSystems();
      if (this.chargeSystem) {
        this.chargeSystem.emitter.position.copy(worldPos);
        if (!this.chargeActive) {
          this.chargeSystem.emissionOverTime = new ConstantValue(38);
          this.chargeSystem.play();
        }
      }
      if (this.chargeCoreSystem) {
        this.chargeCoreSystem.emitter.position.copy(worldPos);
        if (!this.chargeActive) {
          this.chargeCoreSystem.emissionOverTime = new ConstantValue(18);
          this.chargeCoreSystem.play();
        }
      }
      this.chargeActive = true;
    } else if (this.chargeActive) {
      // KHÔNG gọi pause() (sẽ làm đông cứng hạt trong BatchedRenderer!).
      // Đưa emissionOverTime về 0 để ngừng sinh hạt mới và các hạt cũ tự tan biến mượt trong ~0.35s.
      this.chargeActive = false;
      if (this.chargeSystem) {
        this.chargeSystem.emissionOverTime = new ConstantValue(0);
      }
      if (this.chargeCoreSystem) {
        this.chargeCoreSystem.emissionOverTime = new ConstantValue(0);
      }
    }
  }

  /**
   * Bùng nổ tia linh khí mềm mại & khói sáng từ lòng bàn tay/đầu mũi tên ngay khoảnh khắc phóng phép.
   */
  public spawnReleaseBurst(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    colorHex = 0x67e8f9,
    scale = 1.0
  ): void {
    const col = new THREE.Color(colorHex);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());

    // Tia lửa năng lượng bắn tỏa hình nón tự nhiên
    const sparks = new ParticleSystem({
      duration: 0.28,
      looping: false,
      startLife: new IntervalValue(0.18, 0.42),
      startSpeed: new IntervalValue(2.6 * scale, 8.8 * scale),
      startSize: new IntervalValue(0.06 * scale, 0.18 * scale),
      startColor: new ColorRange(
        new THREE.Vector4(1.0, 0.99, 0.95, 1.0),
        new THREE.Vector4(col.r, col.g, col.b, 0.92)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(Math.round(26 * scale)), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new ConeEmitter({ radius: 0.08 * scale, angle: 0.62 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softSparkTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    sparks.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.85, 0.35, 0.0), 0]])));
    sparks.addBehavior(new SpeedOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.55, 0.22, 0.05), 0]])));
    sparks.emitter.position.copy(origin);
    sparks.emitter.quaternion.copy(q);
    this.batchRenderer.addSystem(sparks);
    this.scene.add(sparks.emitter);
    this.oneShotSystems.push({ ps: sparks, age: 0, maxAge: 0.65 });

    // Lớp sương/làn khói khí xoáy mềm nở rộng (thay vòng ring nhựa cứng!)
    const mist = new ParticleSystem({
      duration: 0.25,
      looping: false,
      startLife: new IntervalValue(0.26, 0.50),
      startSpeed: new IntervalValue(0.7 * scale, 2.6 * scale),
      startSize: new IntervalValue(0.28 * scale, 0.68 * scale),
      startColor: new ColorRange(
        new THREE.Vector4(Math.min(1, col.r + 0.2), Math.min(1, col.g + 0.15), Math.min(1, col.b + 0.15), 0.62),
        new THREE.Vector4(col.r * 0.75, col.g * 0.65, col.b * 0.75, 0.28)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(Math.round(14 * scale)), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new ConeEmitter({ radius: 0.10 * scale, angle: 1.05 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softWispTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    mist.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.45, 1.05, 1.45, 1.8), 0]])));
    mist.addBehavior(new SpeedOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.35, 0.12, 0.0), 0]])));
    mist.emitter.position.copy(origin);
    mist.emitter.quaternion.copy(q);
    this.batchRenderer.addSystem(mist);
    this.scene.add(mist.emitter);
    this.oneShotSystems.push({ ps: mist, age: 0, maxAge: 0.75 });

    // Chớp sáng mềm lõi
    const flash = new ParticleSystem({
      duration: 0.12,
      looping: false,
      startLife: new ConstantValue(0.18),
      startSpeed: new ConstantValue(0),
      startSize: new ConstantValue(1.18 * scale),
      startColor: new ColorRange(
        new THREE.Vector4(1.0, 0.99, 0.96, 0.95),
        new THREE.Vector4(col.r, col.g, col.b, 0.65)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(2), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new PointEmitter(),
      material: new THREE.MeshBasicMaterial({
        map: this.softGlowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    flash.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.35, 1.25, 0.6, 0.0), 0]])));
    flash.emitter.position.copy(origin);
    this.batchRenderer.addSystem(flash);
    this.scene.add(flash.emitter);
    this.oneShotSystems.push({ ps: flash, age: 0, maxAge: 0.4 });
  }

  /**
   * Sóng hạt linh khí lan tỏa theo mặt phẳng khiên (Chiêu 3 — Kiếm Thuẫn).
   */
  public spawnShieldFormWave(origin: THREE.Vector3, forwardDir: THREE.Vector3): void {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), forwardDir.clone().normalize());

    // Vòng hạt sáng bùng tỏa theo hình đĩa tròn ngay mặt trước khiên
    const ringSparks = new ParticleSystem({
      duration: 0.35,
      looping: false,
      startLife: new IntervalValue(0.32, 0.58),
      startSpeed: new IntervalValue(1.4, 3.8),
      startSize: new IntervalValue(0.06, 0.15),
      startColor: new ColorRange(
        new THREE.Vector4(0.88, 0.99, 1.0, 0.95),
        new THREE.Vector4(0.38, 0.84, 1.0, 0.85)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(30), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new ConeEmitter({ radius: 0.14, angle: 1.48 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softSparkTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    ringSparks.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.65, 1.15, 0.45, 0.0), 0]])));
    ringSparks.addBehavior(new SpeedOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.48, 0.14, 0.0), 0]])));
    ringSparks.emitter.position.copy(origin);
    ringSparks.emitter.quaternion.copy(q);
    this.batchRenderer.addSystem(ringSparks);
    this.scene.add(ringSparks.emitter);
    this.oneShotSystems.push({ ps: ringSparks, age: 0, maxAge: 0.85 });

    // Lớp sương khí xanh ngọc loang ra thành màn khiên mềm mại
    const mistWave = new ParticleSystem({
      duration: 0.32,
      looping: false,
      startLife: new IntervalValue(0.38, 0.62),
      startSpeed: new IntervalValue(0.5, 1.6),
      startSize: new IntervalValue(0.34, 0.72),
      startColor: new ColorRange(
        new THREE.Vector4(0.65, 0.94, 1.0, 0.56),
        new THREE.Vector4(0.28, 0.74, 1.0, 0.24)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(16), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new ConeEmitter({ radius: 0.16, angle: 1.42 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softWispTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    mistWave.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.4, 1.0, 1.35, 1.65), 0]])));
    mistWave.addBehavior(new SpeedOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.35, 0.10, 0.0), 0]])));
    mistWave.emitter.position.copy(origin);
    mistWave.emitter.quaternion.copy(q);
    this.batchRenderer.addSystem(mistWave);
    this.scene.add(mistWave.emitter);
    this.oneShotSystems.push({ ps: mistWave, age: 0, maxAge: 0.9 });
  }

  private ensureSwordFlightSystems(): void {
    if (this.swordMistSystem && this.swordStardustSystem) return;

    // Làn sương linh khí mờ nhẹ, ngắn và tự nhiên phía sau đuôi phi kiếm
    this.swordMistSystem = new ParticleSystem({
      duration: 2.0,
      looping: true,
      startLife: new IntervalValue(0.22, 0.42),
      startSpeed: new IntervalValue(0.10, 0.38),
      startSize: new IntervalValue(0.12, 0.28),
      startColor: new ColorRange(
        new THREE.Vector4(0.68, 0.94, 1.0, 0.18),
        new THREE.Vector4(0.88, 0.99, 1.0, 0.10)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      shape: new SphereEmitter({ radius: 0.06, thickness: 0.06 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softWispTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    this.swordMistSystem.addBehavior(
      new SizeOverLife(new PiecewiseBezier([[new Bezier(0.35, 0.85, 1.15, 1.35), 0]]))
    );
    this.swordMistSystem.addBehavior(
      new ColorOverLife(
        new ColorRange(
          new THREE.Vector4(0.75, 0.97, 1.0, 0.20),
          new THREE.Vector4(0.45, 0.82, 1.0, 0.0)
        )
      )
    );
    this.batchRenderer.addSystem(this.swordMistSystem);
    this.scene.add(this.swordMistSystem.emitter);

    // Hạt bụi tinh quang mảnh mờ li ti rời xa kiếm rồi tan nhanh
    this.swordStardustSystem = new ParticleSystem({
      duration: 2.0,
      looping: true,
      startLife: new IntervalValue(0.18, 0.36),
      startSpeed: new IntervalValue(0.22, 0.72),
      startSize: new IntervalValue(0.025, 0.065),
      startColor: new ColorRange(
        new THREE.Vector4(0.95, 1.0, 1.0, 0.48),
        new THREE.Vector4(0.50, 0.88, 1.0, 0.32)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      shape: new SphereEmitter({ radius: 0.14, thickness: 0.12 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softSparkTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    this.swordStardustSystem.addBehavior(
      new SizeOverLife(new PiecewiseBezier([[new Bezier(0.6, 1.0, 0.45, 0.0), 0]]))
    );
    this.batchRenderer.addSystem(this.swordStardustSystem);
    this.scene.add(this.swordStardustSystem.emitter);
  }

  public updateSwordFlightMist(
    active: boolean,
    pommelPos?: THREE.Vector3,
    isBoosting = false
  ): void {
    if (active && pommelPos) {
      this.ensureSwordFlightSystems();
      if (this.swordMistSystem) {
        this.swordMistSystem.emitter.position.copy(pommelPos);
        this.swordMistSystem.emissionOverTime = new ConstantValue(isBoosting ? 14 : 8);
        if (!this.swordFlightActive) this.swordMistSystem.play();
      }
      if (this.swordStardustSystem) {
        this.swordStardustSystem.emitter.position.copy(pommelPos);
        this.swordStardustSystem.emissionOverTime = new ConstantValue(isBoosting ? 10 : 6);
        if (!this.swordFlightActive) this.swordStardustSystem.play();
      }
      this.swordFlightActive = true;
    } else if (this.swordFlightActive) {
      this.swordFlightActive = false;
      if (this.swordMistSystem) {
        this.swordMistSystem.emissionOverTime = new ConstantValue(0);
      }
      if (this.swordStardustSystem) {
        this.swordStardustSystem.emissionOverTime = new ConstantValue(0);
      }
    }
  }

  /**
   * Cú đập trọng kiếm xuống đất (Thiên Kiếm Trảm Địa — Nhân Vật Nam Skill 1):
   * Chớp sáng va chạm trắng/vàng + mảnh tia lửa văng hình vòm + bụi khói lan sát mặt đất.
   */
  public spawnSwordSlamBurst(impactPos: THREE.Vector3): void {
    const upQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));

    // 1. Chớp sáng trắng/vàng cực nhanh (~0.12s) tại mũi kiếm chạm đất
    const flash = new ParticleSystem({
      duration: 0.14,
      looping: false,
      startLife: new ConstantValue(0.18),
      startSpeed: new ConstantValue(0),
      startSize: new ConstantValue(2.6),
      startColor: new ColorRange(
        new THREE.Vector4(1.0, 0.99, 0.90, 1.0),
        new THREE.Vector4(1.0, 0.85, 0.35, 0.75)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(2), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new PointEmitter(),
      material: new THREE.MeshBasicMaterial({
        map: this.softGlowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    flash.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.45, 1.35, 0.65, 0.0), 0]])));
    flash.emitter.position.copy(impactPos).add(new THREE.Vector3(0, 0.25, 0));
    this.batchRenderer.addSystem(flash);
    this.scene.add(flash.emitter);
    this.oneShotSystems.push({ ps: flash, age: 0, maxAge: 0.45 });

    // 2. Tia lửa & mảnh vỡ bắn văng lên cao hình vòm
    const debris = new ParticleSystem({
      duration: 0.25,
      looping: false,
      startLife: new IntervalValue(0.42, 0.95),
      startSpeed: new IntervalValue(3.8, 10.5),
      startSize: new IntervalValue(0.08, 0.22),
      startColor: new ColorRange(
        new THREE.Vector4(1.0, 0.94, 0.62, 0.98),
        new THREE.Vector4(0.95, 0.62, 0.22, 0.85)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(40), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new ConeEmitter({ radius: 0.32, angle: 0.95 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softSparkTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    debris.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.9, 1.1, 0.45, 0.0), 0]])));
    debris.addBehavior(new SpeedOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.46, 0.14, 0.0), 0]])));
    debris.emitter.position.copy(impactPos).add(new THREE.Vector3(0, 0.12, 0));
    debris.emitter.quaternion.copy(upQ);
    this.batchRenderer.addSystem(debris);
    this.scene.add(debris.emitter);
    this.oneShotSystems.push({ ps: debris, age: 0, maxAge: 1.25 });

    // 3. Lớp khói bụi mờ lan sát mặt đất
    const dust = new ParticleSystem({
      duration: 0.32,
      looping: false,
      startLife: new IntervalValue(0.55, 1.15),
      startSpeed: new IntervalValue(1.8, 5.2),
      startSize: new IntervalValue(0.55, 1.15),
      startColor: new ColorRange(
        new THREE.Vector4(0.92, 0.86, 0.68, 0.52),
        new THREE.Vector4(0.68, 0.64, 0.56, 0.18)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(22), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new ConeEmitter({ radius: 0.45, angle: 1.48 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softWispTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    dust.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.4, 1.0, 1.45, 1.85), 0]])));
    dust.addBehavior(new SpeedOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.35, 0.10, 0.0), 0]])));
    dust.emitter.position.copy(impactPos).add(new THREE.Vector3(0, 0.15, 0));
    dust.emitter.quaternion.copy(upQ);
    this.batchRenderer.addSystem(dust);
    this.scene.add(dust.emitter);
    this.oneShotSystems.push({ ps: dust, age: 0, maxAge: 1.45 });
  }

  /**
   * Vệt tia kiếm khí & sương mù bùng tỏa theo đúng góc chém (Chiêu 2 — Kiếm Trảm Liên Hoàn).
   */
  public spawnSlashArcBurst(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    tiltRad: number,
    colorHex: number,
    isFinisher = false
  ): void {
    const col = new THREE.Color(colorHex);
    const scale = isFinisher ? 1.28 : 1.0;
    const baseQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    const rollQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tiltRad);
    const q = baseQ.multiply(rollQ);

    // Tia lửa kiếm khí bắn tỏa mềm theo mặt phẳng lưỡi liềm
    const sparks = new ParticleSystem({
      duration: 0.25,
      looping: false,
      startLife: new IntervalValue(0.24, 0.52),
      startSpeed: new IntervalValue(2.8 * scale, 7.6 * scale),
      startSize: new IntervalValue(0.055 * scale, 0.14 * scale),
      startColor: new ColorRange(
        new THREE.Vector4(1.0, 0.99, 0.92, 0.95),
        new THREE.Vector4(col.r, col.g, col.b, 0.85)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(isFinisher ? 30 : 22), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new ConeEmitter({ radius: 0.42 * scale, angle: 0.95 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softSparkTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    sparks.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.85, 1.05, 0.35, 0.0), 0]])));
    sparks.addBehavior(new SpeedOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.48, 0.18, 0.0), 0]])));
    sparks.emitter.position.copy(origin);
    sparks.emitter.quaternion.copy(q);
    this.batchRenderer.addSystem(sparks);
    this.scene.add(sparks.emitter);
    this.oneShotSystems.push({ ps: sparks, age: 0, maxAge: 0.8 });

    // Lớp sương khí mềm theo vết kiếm chém
    const mist = new ParticleSystem({
      duration: 0.22,
      looping: false,
      startLife: new IntervalValue(0.28, 0.55),
      startSpeed: new IntervalValue(0.9 * scale, 2.8 * scale),
      startSize: new IntervalValue(0.32 * scale, 0.68 * scale),
      startColor: new ColorRange(
        new THREE.Vector4(col.r, col.g, col.b, 0.42),
        new THREE.Vector4(1.0, 0.96, 0.88, 0.18)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(isFinisher ? 16 : 11), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new ConeEmitter({ radius: 0.48 * scale, angle: 1.0 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softWispTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    mist.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.4, 1.0, 1.35, 1.65), 0]])));
    mist.addBehavior(new SpeedOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.32, 0.08, 0.0), 0]])));
    mist.emitter.position.copy(origin);
    mist.emitter.quaternion.copy(q);
    this.batchRenderer.addSystem(mist);
    this.scene.add(mist.emitter);
    this.oneShotSystems.push({ ps: mist, age: 0, maxAge: 0.85 });
  }

  /**
   * Hiệu ứng hạt tự nhiên khi tia phép va chạm mục tiêu.
   */
  public spawnHitBurst(pos: THREE.Vector3, normalDir: THREE.Vector3, colorHex = 0x67e8f9): void {
    const col = new THREE.Color(colorHex);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normalDir.clone().normalize());

    const burst = new ParticleSystem({
      duration: 0.25,
      looping: false,
      startLife: new IntervalValue(0.22, 0.50),
      startSpeed: new IntervalValue(1.8, 7.2),
      startSize: new IntervalValue(0.06, 0.18),
      startColor: new ColorRange(
        new THREE.Vector4(1.0, 1.0, 1.0, 0.95),
        new THREE.Vector4(col.r, col.g, col.b, 0.85)
      ),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(22), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new ConeEmitter({ radius: 0.08, angle: 1.25 }),
      material: new THREE.MeshBasicMaterial({
        map: this.softSparkTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      renderMode: RenderMode.BillBoard,
    });
    burst.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.95, 0.75, 0.25, 0.0), 0]])));
    burst.addBehavior(new SpeedOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.42, 0.12, 0.0), 0]])));
    burst.emitter.position.copy(pos);
    burst.emitter.quaternion.copy(q);
    this.batchRenderer.addSystem(burst);
    this.scene.add(burst.emitter);
    this.oneShotSystems.push({ ps: burst, age: 0, maxAge: 0.75 });
  }

  public update(dt: number): void {
    // Tắt riêng cảnh báo deprecated updateRange() phát sinh mỗi frame từ three.quarks@0.11.2 trên three@0.160
    const origWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      if (typeof args[0] === 'string' && args[0].includes('updateRange() is deprecated')) return;
      origWarn.apply(console, args);
    };
    try {
      this.batchRenderer.update(dt);
    } finally {
      console.warn = origWarn;
    }
    for (let i = this.oneShotSystems.length - 1; i >= 0; i--) {
      const entry = this.oneShotSystems[i];
      entry.age += dt;
      if (entry.age >= entry.maxAge) {
        entry.ps.dispose();
        this.batchRenderer.deleteSystem(entry.ps);
        this.scene.remove(entry.ps.emitter);
        this.oneShotSystems.splice(i, 1);
      }
    }
  }
}
