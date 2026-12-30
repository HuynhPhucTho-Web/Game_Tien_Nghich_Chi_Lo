import * as THREE from 'three';
import { NatureBuilder } from './NatureBuilder.js';
import { GameStore } from '../bridge/GameStore.js';

export interface EnvironmentSettings {
  cloudDensity: number;
  cloudOpacity: number;
  cloudScale: number;
  cloudSpeed: number;
  fogDensity: number;
  exposure: number;
}

interface SkyPhaseKey {
  t: number;
  zenith: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  sunGlow: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiInt: number;
  ambientInt: number;
  sunLightCol: THREE.Color;
  sunLightInt: number;
  cloudTint: THREE.Color;
  nightFactor: number;
}

interface DriftingCloud {
  angle: number;
  radius: number;
  height: number;
  width: number;
  heightScale: number;
  speed: number;
  bobPhase: number;
  bobAmp: number;
  tilt: number;
}

const DAY_CYCLE_DURATION_SEC = 900; // 15 minutes per full 24h cycle

const SKY_PHASES: SkyPhaseKey[] = [
  {
    t: 0.0, // Bình Minh (Dawn)
    zenith: new THREE.Color(0x284b7a),
    mid: new THREE.Color(0x7d84a8),
    horizon: new THREE.Color(0xf2b580),
    fog: new THREE.Color(0xe3b896),
    sunGlow: new THREE.Color(0xffb469),
    hemiSky: new THREE.Color(0xffdfbf),
    hemiGround: new THREE.Color(0x5b5064),
    hemiInt: 0.92,
    ambientInt: 0.56,
    sunLightCol: new THREE.Color(0xffbd78),
    sunLightInt: 1.45,
    cloudTint: new THREE.Color(0xffe1c4),
    nightFactor: 0.35,
  },
  {
    t: 0.25, // Chính Ngọ (Bright Day)
    zenith: new THREE.Color(0x2d6fa3),
    mid: new THREE.Color(0x6db2d4),
    horizon: new THREE.Color(0xd5ecf2),
    fog: new THREE.Color(0xc2dfea),
    sunGlow: new THREE.Color(0xfff4c8),
    hemiSky: new THREE.Color(0xfff8ee),
    hemiGround: new THREE.Color(0x587482),
    hemiInt: 1.08,
    ambientInt: 0.66,
    sunLightCol: new THREE.Color(0xfff7e6),
    sunLightInt: 1.72,
    cloudTint: new THREE.Color(0xf7fbff),
    nightFactor: 0.0,
  },
  {
    t: 0.5, // Hoàng Hôn (Golden Sunset)
    zenith: new THREE.Color(0x23244a),
    mid: new THREE.Color(0x8a4861),
    horizon: new THREE.Color(0xf28f52),
    fog: new THREE.Color(0xd9896c),
    sunGlow: new THREE.Color(0xff7e42),
    hemiSky: new THREE.Color(0xffcca8),
    hemiGround: new THREE.Color(0x4c2e42),
    hemiInt: 0.88,
    ambientInt: 0.52,
    sunLightCol: new THREE.Color(0xff9c5c),
    sunLightInt: 1.55,
    cloudTint: new THREE.Color(0xffc6a3),
    nightFactor: 0.52,
  },
  {
    t: 0.75, // Đêm Tối (Dark Night - không sao)
    zenith: new THREE.Color(0x010205),
    mid: new THREE.Color(0x03060d),
    horizon: new THREE.Color(0x070d18),
    fog: new THREE.Color(0x050912),
    sunGlow: new THREE.Color(0x162438),
    hemiSky: new THREE.Color(0x2d405e),
    hemiGround: new THREE.Color(0x060a10),
    hemiInt: 0.46,
    ambientInt: 0.28,
    sunLightCol: new THREE.Color(0x52739c),
    sunLightInt: 0.65,
    cloudTint: new THREE.Color(0x1e2838),
    nightFactor: 1.0,
  },
];

function createSoftSunGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 244, 1.0)');
  grad.addColorStop(0.14, 'rgba(255, 240, 185, 0.92)');
  grad.addColorStop(0.34, 'rgba(255, 198, 108, 0.45)');
  grad.addColorStop(0.65, 'rgba(255, 148, 72, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 120, 40, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWispySkyCloudTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Deterministic feathery cloud puffs fading cleanly to alpha 0 at all edges
  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 38; i++) {
    const px = w * (0.2 + rand() * 0.6);
    const py = h * (0.28 + rand() * 0.44);
    const rx = 44 + rand() * 84;
    const ry = 18 + rand() * 32;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.06, 0, 0, rx);
    const alpha = 0.08 + rand() * 0.12;
    g.addColorStop(0.0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.55, `rgba(248, 252, 255, ${alpha * 0.45})`);
    g.addColorStop(1.0, 'rgba(248, 252, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Soft edge vignette so zero square boundary is ever visible
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.1, w * 0.5, h * 0.5, w * 0.48);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.7, 'rgba(255,255,255,0.65)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Manages the automatic continuous Day-Night celestial cycle, GLSL atmospheric sky & horizon,
 * sun/moon arcs, and drifting wispy horizon clouds.
 */
export class Environment {
  public static currentNightFactor = 0.0;

  public skyDomeMesh!: THREE.Mesh;
  public celestialSunGroup!: THREE.Group;
  public celestialMoonGroup!: THREE.Group;
  public ambientLight!: THREE.AmbientLight;
  public hemiLight!: THREE.HemisphereLight;
  public sunLight!: THREE.DirectionalLight;
  public lanternMatRef!: THREE.MeshStandardMaterial;

  /** Normalized time of day in [0, 1): 0 = Dawn, 0.25 = Noon, 0.5 = Sunset, 0.75 = Midnight */
  public timeOfDay = 0.14;
  public lightingMood: 'day' | 'sunset' | 'night' = 'day';

  private skyUniforms!: {
    uZenithColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunGlowColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uNightFactor: { value: number };
    uTime: { value: number };
  };

  private sunCoreMat!: THREE.MeshBasicMaterial;
  private sunSpriteMat!: THREE.SpriteMaterial;
  private sunSprite!: THREE.Sprite;
  private horizonBandMat!: THREE.ShaderMaterial;
  private horizonBandMesh!: THREE.Mesh;

  private horizonCloudsInstanced: THREE.InstancedMesh | null = null;
  private horizonCloudMat: THREE.MeshBasicMaterial | null = null;
  private driftingClouds: DriftingCloud[] = [];
  private readonly cloudMat4 = new THREE.Matrix4();
  private readonly cloudPos = new THREE.Vector3();
  private readonly cloudQuat = new THREE.Quaternion();
  private readonly cloudScale = new THREE.Vector3();
  private readonly cloudEuler = new THREE.Euler();

  private readonly sunDir = new THREE.Vector3();
  private readonly tmpFogColor = new THREE.Color();
  private readonly tmpZenith = new THREE.Color();
  private readonly tmpMid = new THREE.Color();
  private readonly tmpHorizon = new THREE.Color();
  private readonly tmpSunGlow = new THREE.Color();
  private readonly tmpHemiSky = new THREE.Color();
  private readonly tmpHemiGround = new THREE.Color();
  private readonly tmpSunLightCol = new THREE.Color();
  private readonly tmpCloudTint = new THREE.Color();
  private lastPhaseLabel = '';
  private cycleElapsed = 0;
  private mapFogOverride: { color?: THREE.Color; near?: number; far?: number } | null = null;

  public settings: EnvironmentSettings = {
    cloudDensity: 0.68,
    cloudOpacity: 0.52,
    cloudScale: 0.9,
    cloudSpeed: 0.65,
    fogDensity: 0.0042,
    exposure: 1.02,
  };

  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer) {
    this.initLightsAndSky();
    this.buildHorizonGlowBand();
    this.buildHorizonDriftClouds();
    this.updateCelestialAndLighting(0);
  }

  private initLightsAndSky(): void {
    this.scene.background = new THREE.Color(0xa5cee0);
    this.scene.fog = new THREE.Fog(0xc2dfea, 36, 175);

    this.ambientLight = new THREE.AmbientLight(0xf2f7fa, 0.65);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xfff6ea, 0x5a7685, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff8ea, 1.65);
    this.sunLight.position.set(-85, 125, 55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.045;
    const d = 56;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Atmospheric Sky Dome Shader (smooth zenith -> mid -> horizon + sun Mie glow + procedural stars)
    this.skyUniforms = {
      uZenithColor: { value: new THREE.Color(0x2d6fa3) },
      uMidColor: { value: new THREE.Color(0x6db2d4) },
      uHorizonColor: { value: new THREE.Color(0xd5ecf2) },
      uSunGlowColor: { value: new THREE.Color(0xfff4c8) },
      uSunDir: { value: new THREE.Vector3(0.6, 0.4, -0.6).normalize() },
      uNightFactor: { value: 0.0 },
      uTime: { value: 0.0 },
    };

    const skyGeo = new THREE.SphereGeometry(520, 36, 24);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunGlowColor;
        uniform vec3 uSunDir;
        uniform float uNightFactor;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.25, 1.0);
          float up = clamp(h, 0.0, 1.0);

          // 3-band atmospheric sky gradient
          vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, up));
          sky = mix(sky, uZenithColor, smoothstep(0.22, 0.85, up));

          // Soft luminous haze band along the horizon
          float horizonBand = exp(-abs(h - 0.02) * 9.5);
          sky = mix(sky, uHorizonColor * 1.08, horizonBand * 0.45);

          // Directional Sun scattering / horizon bloom
          float sunAlign = max(dot(dir, normalize(uSunDir)), 0.0);
          float mieHalo = pow(sunAlign, 8.0) * 0.45 + pow(sunAlign, 48.0) * 0.65;
          float horizonSunBoost = mieHalo * (0.65 + horizonBand * 0.85) * (1.0 - uNightFactor * 0.75);
          sky += uSunGlowColor * horizonSunBoost;

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.skyDomeMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDomeMesh);

    // Enhanced Sun (soft radial corona sprite + crisp glowing solar disc)
    this.celestialSunGroup = new THREE.Group();
    this.sunCoreMat = new THREE.MeshBasicMaterial({ color: 0xfffef2, fog: false });
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(15.5, 24, 24), this.sunCoreMat);

    this.sunSpriteMat = new THREE.SpriteMaterial({
      map: createSoftSunGlowTexture(),
      color: 0xffdf9a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.sunSprite = new THREE.Sprite(this.sunSpriteMat);
    this.sunSprite.scale.set(135, 135, 1);
    this.celestialSunGroup.add(sunCore, this.sunSprite);
    this.scene.add(this.celestialSunGroup);

    // Silver Moon rising on the opposite side during night
    this.celestialMoonGroup = new THREE.Group();
    const moonCore = new THREE.Mesh(
      new THREE.SphereGeometry(11.5, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xe6f2ff, fog: false })
    );
    const moonGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createSoftSunGlowTexture(),
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    moonGlow.scale.set(78, 78, 1);
    this.celestialMoonGroup.add(moonCore, moonGlow);
    this.scene.add(this.celestialMoonGroup);

    this.lanternMatRef = new THREE.MeshStandardMaterial({
      color: 0xf2cfc2,
      emissive: 0xd94b28,
      emissiveIntensity: 1.25,
      roughness: 0.72,
      metalness: 0.02,
    });
  }

  /**
   * Adds a translucent glowing horizon belt that blurs the distant edge between sky and cloud sea.
   */
  private buildHorizonGlowBand(): void {
    const geo = new THREE.CylinderGeometry(430, 430, 125, 48, 1, true);
    this.horizonBandMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      fog: false,
      uniforms: {
        uColor: { value: new THREE.Color(0xd5ecf2) },
        uSunGlow: { value: new THREE.Color(0xfff4c8) },
        uSunDir: { value: new THREE.Vector3(0.6, 0.4, -0.6).normalize() },
        uNightFactor: { value: 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vDir;
        void main() {
          vUv = uv;
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uSunGlow;
        uniform vec3 uSunDir;
        uniform float uNightFactor;
        varying vec2 vUv;
        varying vec3 vDir;
        void main() {
          float fade = sin(vUv.y * 3.14159265);
          fade = pow(max(fade, 0.0), 1.45);
          float sunAlign = max(dot(normalize(vec3(vDir.x, 0.0, vDir.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0);
          vec3 col = mix(uColor, uSunGlow, pow(sunAlign, 5.0) * 0.58 * (1.0 - uNightFactor * 0.7));
          gl_FragColor = vec4(col, fade * (0.48 - uNightFactor * 0.14));
        }
      `,
    });
    this.horizonBandMesh = new THREE.Mesh(geo, this.horizonBandMat);
    this.horizonBandMesh.position.y = 4;
    this.scene.add(this.horizonBandMesh);
  }

  /**
   * Builds 44 wispy distant horizon/sky clouds that drift randomly around the skyline.
   */
  private buildHorizonDriftClouds(): void {
    const tex = createWispySkyCloudTexture();
    const geo = new THREE.PlaneGeometry(1, 1);
    this.horizonCloudMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xf7fbff,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });

    const count = 44;
    this.horizonCloudsInstanced = new THREE.InstancedMesh(geo, this.horizonCloudMat, count);
    this.horizonCloudsInstanced.frustumCulled = false;
    this.driftingClouds = [];

    let seed = 4321;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      this.driftingClouds.push({
        angle: (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.28,
        radius: 170 + rand() * 175,
        height: 12 + rand() * 78,
        width: 58 + rand() * 82,
        heightScale: 24 + rand() * 28,
        speed: (0.004 + rand() * 0.009) * (rand() > 0.25 ? 1 : -1),
        bobPhase: rand() * Math.PI * 2,
        bobAmp: 1.2 + rand() * 2.4,
        tilt: (rand() - 0.5) * 0.08,
      });
    }

    this.scene.add(this.horizonCloudsInstanced);
  }

  public setMapFogOverride(config?: { fogColor?: number; fogNear?: number; fogFar?: number } | null): void {
    if (!config || (config.fogColor === undefined && config.fogNear === undefined && config.fogFar === undefined)) {
      this.mapFogOverride = null;
    } else {
      this.mapFogOverride = {
        color: config.fogColor !== undefined ? new THREE.Color(config.fogColor) : undefined,
        near: config.fogNear,
        far: config.fogFar,
      };
    }
    this.updateCelestialAndLighting(0);
  }

  public applyEnvironmentSettings(): void {
    if (NatureBuilder.cloudsInstanced && NatureBuilder.cloudsInstanced.material) {
      (NatureBuilder.cloudsInstanced.material as THREE.Material).opacity = this.settings.cloudOpacity;
      (NatureBuilder.cloudsInstanced.material as THREE.Material).needsUpdate = true;
    }
    if (this.horizonCloudMat) {
      this.horizonCloudMat.opacity = Math.min(0.75, 0.24 + this.settings.cloudOpacity * 0.55);
    }
    if (this.renderer) {
      this.renderer.toneMappingExposure = this.settings.exposure;
    }

    if (this.settings.fogDensity <= 0.000001) {
      this.scene.fog = null;
    } else if (!this.scene.fog) {
      this.scene.fog = new THREE.Fog(this.tmpFogColor.getHex(), 36, 175);
    }
  }

  private sampleDayCycle(t01: number): {
    nightFactor: number;
    hemiInt: number;
    ambientInt: number;
    sunLightInt: number;
  } {
    const count = SKY_PHASES.length;
    let idxA = count - 1;
    let idxB = 0;
    for (let i = 0; i < count; i++) {
      if (t01 >= SKY_PHASES[i].t) {
        idxA = i;
        idxB = (i + 1) % count;
      }
    }
    const a = SKY_PHASES[idxA];
    const b = SKY_PHASES[idxB];
    const span = idxB === 0 ? 1.0 - a.t + b.t : b.t - a.t;
    const rawAlpha = span > 0 ? (t01 - a.t) / span : 0;
    const alpha = rawAlpha * rawAlpha * (3 - 2 * rawAlpha); // Smoothstep easing

    this.tmpZenith.copy(a.zenith).lerp(b.zenith, alpha);
    this.tmpMid.copy(a.mid).lerp(b.mid, alpha);
    this.tmpHorizon.copy(a.horizon).lerp(b.horizon, alpha);
    this.tmpFogColor.copy(a.fog).lerp(b.fog, alpha);
    this.tmpSunGlow.copy(a.sunGlow).lerp(b.sunGlow, alpha);
    this.tmpHemiSky.copy(a.hemiSky).lerp(b.hemiSky, alpha);
    this.tmpHemiGround.copy(a.hemiGround).lerp(b.hemiGround, alpha);
    this.tmpSunLightCol.copy(a.sunLightCol).lerp(b.sunLightCol, alpha);
    this.tmpCloudTint.copy(a.cloudTint).lerp(b.cloudTint, alpha);

    return {
      nightFactor: THREE.MathUtils.lerp(a.nightFactor, b.nightFactor, alpha),
      hemiInt: THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, alpha),
      ambientInt: THREE.MathUtils.lerp(a.ambientInt, b.ambientInt, alpha),
      sunLightInt: THREE.MathUtils.lerp(a.sunLightInt, b.sunLightInt, alpha),
    };
  }

  private updateCelestialAndLighting(dt: number, focusPos?: THREE.Vector3): void {
    this.cycleElapsed += dt;
    this.timeOfDay = (this.timeOfDay + dt / DAY_CYCLE_DURATION_SEC) % 1.0;

    const sampled = this.sampleDayCycle(this.timeOfDay);
    Environment.currentNightFactor = sampled.nightFactor;

    // Update lightingMood property & HUD badge when phase changes
    let phaseLabel = '☀️ Ban Ngày';
    if (this.timeOfDay < 0.14 || this.timeOfDay >= 0.92) {
      this.lightingMood = 'day';
      phaseLabel = '🌅 Bình Minh';
    } else if (this.timeOfDay < 0.44) {
      this.lightingMood = 'day';
      phaseLabel = '☀️ Ban Ngày';
    } else if (this.timeOfDay < 0.62) {
      this.lightingMood = 'sunset';
      phaseLabel = '🌇 Hoàng Hôn';
    } else {
      this.lightingMood = 'night';
      phaseLabel = '🌙 Tinh Hà Đêm';
    }
    if (phaseLabel !== this.lastPhaseLabel) {
      this.lastPhaseLabel = phaseLabel;
      GameStore.update({ timePhaseLabel: phaseLabel });
    }

    // Sun celestial arc: 0 = East Horizon, 0.25 = Zenith, 0.5 = West Horizon, 0.75 = Below Horizon
    const arcAngle = this.timeOfDay * Math.PI * 2;
    const sunElev = Math.sin(arcAngle);
    const sunHoriz = Math.cos(arcAngle);
    this.sunDir.set(-sunHoriz * 0.88, sunElev * 0.72 + 0.08, -0.45).normalize();

    const sunDist = 370;
    this.celestialSunGroup.position.copy(this.sunDir).multiplyScalar(sunDist);
    const sunAboveHorizon = this.sunDir.y > -0.14;
    this.celestialSunGroup.visible = sunAboveHorizon;

    // Horizon proximity warms & expands the solar corona
    const horizonProximity = 1.0 - THREE.MathUtils.clamp(Math.abs(this.sunDir.y) / 0.45, 0, 1);
    const glowScale = 128 + horizonProximity * 55;
    this.sunSprite.scale.set(glowScale, glowScale, 1);
    this.sunSpriteMat.color.copy(this.tmpSunGlow);
    this.sunSpriteMat.opacity = THREE.MathUtils.clamp(0.95 * (1 - sampled.nightFactor * 0.85), 0.1, 0.96);
    this.sunCoreMat.color.copy(this.tmpSunGlow).lerp(new THREE.Color(0xffffff), 0.55 - horizonProximity * 0.3);

    // Moon opposite to Sun
    this.celestialMoonGroup.position.copy(this.sunDir).multiplyScalar(-sunDist);
    this.celestialMoonGroup.visible = this.celestialMoonGroup.position.y > -45;

    // Update sky dome shader
    this.skyUniforms.uZenithColor.value.copy(this.tmpZenith);
    this.skyUniforms.uMidColor.value.copy(this.tmpMid);
    this.skyUniforms.uHorizonColor.value.copy(this.tmpHorizon);
    this.skyUniforms.uSunGlowColor.value.copy(this.tmpSunGlow);
    this.skyUniforms.uSunDir.value.copy(this.sunDir);
    this.skyUniforms.uNightFactor.value = sampled.nightFactor;
    this.skyUniforms.uTime.value = this.cycleElapsed;

    // Update horizon glow band
    this.horizonBandMat.uniforms.uColor.value.copy(this.tmpHorizon);
    this.horizonBandMat.uniforms.uSunGlow.value.copy(this.tmpSunGlow);
    this.horizonBandMat.uniforms.uSunDir.value.copy(this.sunDir);
    this.horizonBandMat.uniforms.uNightFactor.value = sampled.nightFactor;

    // Update Lights & Fog
    if (this.mapFogOverride?.color) {
      this.tmpFogColor.lerp(this.mapFogOverride.color, 0.78);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.tmpFogColor);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.tmpFogColor);
    }

    this.ambientLight.intensity = sampled.ambientInt;
    this.hemiLight.color.copy(this.tmpHemiSky);
    this.hemiLight.groundColor.copy(this.tmpHemiGround);
    this.hemiLight.intensity = sampled.hemiInt;

    // Directional shadow light follows Sun during day, Moon during night (centered near player)
    const lightDir = sunElev >= -0.05 ? this.sunDir : this.sunDir.clone().negate();
    const tx = focusPos ? Math.round(focusPos.x * 2) * 0.5 : 0;
    const ty = focusPos ? Math.round(focusPos.y * 2) * 0.5 : 0;
    const tz = focusPos ? Math.round(focusPos.z * 2) * 0.5 : 0;
    this.sunLight.target.position.set(tx, ty, tz);
    this.sunLight.position.set(
      tx + lightDir.x * 135,
      ty + Math.max(38, Math.abs(lightDir.y) * 145),
      tz + lightDir.z * 135
    );
    this.sunLight.color.copy(this.tmpSunLightCol);
    this.sunLight.intensity = sampled.sunLightInt;

    if (this.lanternMatRef) {
      const nightGlow = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(sampled.nightFactor, 0, 1), 0.12, 0.55);
      this.lanternMatRef.emissiveIntensity = nightGlow * 3.5;
    }

    // Update drifting horizon clouds tint & positions (throttled to ~20Hz to reduce GPU matrix uploads)
    if (this.horizonCloudsInstanced && this.horizonCloudMat) {
      this.horizonCloudMat.color.copy(this.tmpCloudTint);
      const count = this.driftingClouds.length;
      const speedMul = 0.6 + this.settings.cloudSpeed;
      for (let i = 0; i < count; i++) {
        this.driftingClouds[i].angle += this.driftingClouds[i].speed * dt * speedMul;
      }
      const nowMs = performance.now();
      if (nowMs - (this.horizonCloudsInstanced.userData.lastUpdateMs || 0) >= 50) {
        this.horizonCloudsInstanced.userData.lastUpdateMs = nowMs;
        const visibleCount = Math.max(4, Math.floor(count * this.settings.cloudDensity));
        for (let i = 0; i < count; i++) {
          const c = this.driftingClouds[i];
          const cx = Math.cos(c.angle) * c.radius;
          const cz = Math.sin(c.angle) * c.radius;
          const cy = c.height + Math.sin(this.cycleElapsed * 0.25 + c.bobPhase) * c.bobAmp;

          this.cloudPos.set(cx, cy, cz);
          // Face center of world so cloud billboards are always broadside to the horizon
          this.cloudEuler.set(0, -c.angle + Math.PI / 2, c.tilt);
          this.cloudQuat.setFromEuler(this.cloudEuler);
          if (i < visibleCount) {
            this.cloudScale.set(c.width * this.settings.cloudScale, c.heightScale * this.settings.cloudScale, 1);
          } else {
            this.cloudScale.setScalar(0.0001);
          }
          this.cloudMat4.compose(this.cloudPos, this.cloudQuat, this.cloudScale);
          this.horizonCloudsInstanced.setMatrixAt(i, this.cloudMat4);
        }
        this.horizonCloudsInstanced.instanceMatrix.needsUpdate = true;
      }
    }
  }

  public getCurrentFogColor(): THREE.Color {
    return this.tmpFogColor;
  }

  public update(cameraPosition: THREE.Vector3, dt = 0.016, viewDistance = 40, targetPos?: THREE.Vector3): void {
    this.updateCelestialAndLighting(dt, targetPos);

    if (this.skyDomeMesh) {
      this.skyDomeMesh.position.set(cameraPosition.x, 0, cameraPosition.z);
    }
    if (this.horizonBandMesh) {
      this.horizonBandMesh.position.set(cameraPosition.x, 4, cameraPosition.z);
    }
    if (this.celestialSunGroup) {
      this.celestialSunGroup.lookAt(cameraPosition);
    }
    if (this.celestialMoonGroup) {
      this.celestialMoonGroup.lookAt(cameraPosition);
    }
    if (this.sunLight && this.sunLight.target) {
      this.sunLight.target.position.set(cameraPosition.x, 0, cameraPosition.z);
      this.sunLight.target.updateMatrixWorld();
    }

    // Đồng bộ sương mù: ưu tiên cấu hình riêng của bản đồ (ví dụ Vườn Địa Đàng âm u) và giữ sương mờ đầy đủ ở cả đồ họa Cao/Ultra
    if (this.scene.fog && this.scene.fog instanceof THREE.Fog) {
      const heightFactor = Math.max(0, Math.min(1, (cameraPosition.y - 5) / 75));
      if (this.mapFogOverride?.near !== undefined && this.mapFogOverride?.far !== undefined) {
        const scale = Math.min(1, Math.max(0.7, viewDistance / 48));
        this.scene.fog.near = this.mapFogOverride.near * scale;
        this.scene.fog.far = this.mapFogOverride.far * Math.max(0.85, scale) + heightFactor * 10;
      } else {
        this.scene.fog.near = Math.min(34, Math.max(14, viewDistance * 0.50));
        this.scene.fog.far = Math.min(115, Math.max(36, viewDistance * 1.38)) + heightFactor * 14;
      }
    }
  }
}
