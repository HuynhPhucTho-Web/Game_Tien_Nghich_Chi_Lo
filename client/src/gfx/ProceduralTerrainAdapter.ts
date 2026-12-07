import * as THREE from 'three';
import {
  compileTerrainGraph,
  createBlankGraph,
  makeGraphNode,
  type GraphProgram
} from 'procedural-terrains/generation';

export type LivingTerrainVariant = 'islandCliff' | 'mountainPeak' | 'limestonePeak';

interface MountainEvalContext {
  uniforms: {
    uFrequency: { value: number };
    uSeedOffset: { value: { x: number; y: number } };
    uAmplitude: { value: number };
  };
}

/**
 * Bộ chuyển đổi & sinh địa hình núi, vách đá đảo bay bằng thư viện `procedural-terrains`
 * (ZyFou/ProceduralTerrains):
 * - Kết hợp đồ thị Mountain + ThermalErosion + NaturalErosion để tạo dãy núi đa đỉnh giàu sức sống.
 * - Cung cấp hàm nhiễu FBM nội suy bậc 5 (quintic) mượt giúp bo tròn mọi góc cạnh & chóp đảo quay ngược.
 * - Nâng cấp vật liệu PBR với shader đa tầng: rêu xanh phủ sườn thoai thoải, vân đá trầm tích,
 *   khoáng thạch ngọc & phản quang mây trời dưới đáy đảo.
 */
export class ProceduralTerrainAdapter {
  private static readonly mountainProgramCache = new Map<string, GraphProgram | null>();

  private static getMountainProgram(seed: number, isPeakCluster: boolean): GraphProgram | null {
    const quantizedSeed = Math.round(seed * 100);
    const key = `${quantizedSeed}_${isPeakCluster ? 1 : 0}`;
    if (this.mountainProgramCache.has(key)) {
      return this.mountainProgramCache.get(key) ?? null;
    }

    const graph = createBlankGraph('terrain');
    const output = graph.nodes.find((n) => n.type === 'terrainOutput');
    if (!output) {
      this.mountainProgramCache.set(key, null);
      return null;
    }

    const styles = ['alpine', 'eroded', 'alpine', 'strata'] as const;
    const styleIdx = Math.abs(quantizedSeed) % styles.length;
    const chosenStyle = styles[styleIdx];

    const mountainNode = makeGraphNode(
      'mountain',
      { x: 120, y: 120 },
      {
        params: {
          style: chosenStyle,
          bulk: isPeakCluster ? 'high' : 'medium',
          scale: isPeakCluster ? 1.0 : 1.08,
          height: 0.78,
          sharpness: chosenStyle === 'alpine' ? 0.62 : 0.74,
          roughness: chosenStyle === 'alpine' ? 0.68 : 0.54,
          ridgeStrength: 1.18,
          valleyDepth: 0.96,
          foothills: 0.44,
          peakSpread: isPeakCluster ? 1.05 : 0.84,
          seed: Math.abs(quantizedSeed) * 13 + 101,
          reduceDetails: false,
          x: 0,
          y: 0
        }
      }
    );

    const geologyNode = makeGraphNode(
      'geologyDetail',
      { x: 220, y: 120 },
      {
        params: {
          strength: 0.14,
          scale: 2.8,
          roughness: 0.58,
          strata: chosenStyle === 'strata' ? 0.36 : 0.18,
          strataScale: 10,
          octaves: 5,
          persistence: 0.48,
          lacunarity: 2.12,
          seed: Math.abs(quantizedSeed) * 17 + 409
        }
      }
    );

    const thermalNode = makeGraphNode(
      'thermalErosion',
      { x: 320, y: 120 },
      {
        params: {
          strength: 0.24,
          talus: 0.12,
          sedimentRemoval: 0.32,
          settling: 0.66,
          seed: Math.abs(quantizedSeed) * 19 + 211
        }
      }
    );

    const erosionNode = makeGraphNode(
      'naturalErosion',
      { x: 420, y: 120 },
      {
        params: {
          strength: 0.44,
          radius: 30,
          channelScale: 1.45,
          channels: 0.48,
          deposition: 0.30,
          seed: Math.abs(quantizedSeed) * 23 + 317
        }
      }
    );

    graph.nodes.push(mountainNode, geologyNode, thermalNode, erosionNode);
    graph.edges.push(
      {
        id: `e_${key}_1`,
        source: mountainNode.id,
        target: geologyNode.id,
        sourceHandle: 'height',
        targetHandle: 'source',
        type: 'analytic-height'
      },
      {
        id: `e_${key}_2`,
        source: geologyNode.id,
        target: thermalNode.id,
        sourceHandle: 'height',
        targetHandle: 'source',
        type: 'analytic-height'
      },
      {
        id: `e_${key}_3`,
        source: thermalNode.id,
        target: erosionNode.id,
        sourceHandle: 'height',
        targetHandle: 'source',
        type: 'analytic-height'
      },
      {
        id: `e_${key}_4`,
        source: erosionNode.id,
        target: output.id,
        sourceHandle: 'height',
        targetHandle: 'height',
        type: 'analytic-height'
      }
    );

    const compiled = compileTerrainGraph(graph);
    const program = compiled.ok && compiled.program ? compiled.program : null;
    this.mountainProgramCache.set(key, program);
    return program;
  }

  private static fract(v: number): number {
    return v - Math.floor(v);
  }

  private static smoothstep(edge0: number, edge1: number, x: number): number {
    const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  private static hash13(px: number, py: number, pz: number): number {
    let x = this.fract(px * 0.1031);
    let y = this.fract(py * 0.1031);
    let z = this.fract(pz * 0.1031);
    const d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32);
    x += d;
    y += d;
    z += d;
    return this.fract((x + y) * z);
  }

  /**
   * Value noise 3D nội suy quintic (bậc 5) đồng bộ với thuật toán hash/quintic của procedural-terrains,
   * đảm bảo bề mặt cong và chóp đảo quay ngược được bo tròn tự nhiên không có khía nhọn.
   */
  public static vnoise3(px: number, py: number, pz: number): number {
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const iz = Math.floor(pz);
    const fx = px - ix;
    const fy = py - iy;
    const fz = pz - iz;
    const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const n000 = this.hash13(ix, iy, iz);
    const n100 = this.hash13(ix + 1, iy, iz);
    const n010 = this.hash13(ix, iy + 1, iz);
    const n110 = this.hash13(ix + 1, iy + 1, iz);
    const n001 = this.hash13(ix, iy, iz + 1);
    const n101 = this.hash13(ix + 1, iy, iz + 1);
    const n011 = this.hash13(ix, iy + 1, iz + 1);
    const n111 = this.hash13(ix + 1, iy + 1, iz + 1);

    const x00 = lerp(n000, n100, ux);
    const x10 = lerp(n010, n110, ux);
    const x01 = lerp(n001, n101, ux);
    const x11 = lerp(n011, n111, ux);
    return lerp(lerp(x00, x10, uy), lerp(x01, x11, uy), uz);
  }

  /**
   * FBM 3D mượt từ -1..1 tạo gờ đá bo tròn hữu cơ cho thân đảo và chân núi bay.
   */
  public static sampleRoundedRockFbm3D(x: number, y: number, z: number, seed = 1.0): number {
    const sx = x + seed * 13.7;
    const sy = y + seed * 7.3;
    const sz = z - seed * 11.1;
    let sum = 0;
    let amp = 0.56;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < 3; i++) {
      sum += amp * (this.vnoise3(sx * freq, sy * freq, sz * freq) * 2 - 1);
      norm += amp;
      amp *= 0.46;
      freq *= 1.92;
    }
    return sum / Math.max(norm, 1e-4);
  }

  /**
   * Tính chiều cao đỉnh núi đa tầng tại (lx, lz) dựa trên đồ thị `mountain` + `thermalErosion` + `naturalErosion`
   * của `procedural-terrains`, có bo tròn tự nhiên ở đỉnh chóp và hòa mượt xuống mép chân núi.
   */
  public static sampleMountainHeight(
    lx: number,
    lz: number,
    baseRadius: number,
    mainHeight: number,
    seed = 1.0,
    isPeakCluster = true
  ): number {
    const safeR = Math.max(1.0, baseRadius);
    const r = Math.hypot(lx, lz);
    const rFrac = Math.min(1, r / safeR);
    if (rFrac >= 1.0) return 0;

    const program = this.getMountainProgram(seed, isPeakCluster);
    let normalizedH = 0;

    if (program) {
      // QUAN TRỌNG: uSeedOffset phải là (0,0) để nút Mountain của procedural-terrains đánh giá đúng tâm khối núi tại (0,0)
      const ctx: MountainEvalContext = {
        uniforms: {
          uFrequency: { value: (isPeakCluster ? 2.15 : 1.88) / safeR },
          uSeedOffset: { value: { x: 0, y: 0 } },
          uAmplitude: { value: 1.0 }
        }
      };
      normalizedH = Math.max(0, program.evaluate2D(lx, lz, ctx));
    } else {
      const n = this.vnoise3(lx / safeR * 2.5 + seed, 0.5, lz / safeR * 2.5 - seed);
      normalizedH = Math.max(0.2, 1.0 - rFrac * 0.85) * (0.75 + 0.5 * n);
    }

    // Giữ nguyên sống núi sắc nét, khe xói mòn và đỉnh dãy núi từ procedural-terrains (chuẩn cao độ ~mainHeight)
    const rimEnvelope = 1.0 - this.smoothstep(0.74, 1.0, rFrac);
    return mainHeight * Math.max(0, normalizedH * 0.66 * rimEnvelope);
  }

  /**
   * Nâng cấp vật liệu MeshStandardMaterial với shader địa hình có sức sống lấy cảm hứng từ
   * biome shader của `procedural-terrains`: rêu cỏ xanh tươi theo độ dốc sườn, tầng đá trầm tích,
   * khoáng thạch ngọc & phản quang mây trời dưới đáy đảo.
   */
  public static enhanceLivingTerrainMaterial(
    mat: THREE.MeshStandardMaterial,
    variant: LivingTerrainVariant
  ): THREE.MeshStandardMaterial {
    mat.customProgramCacheKey = () => `pt-living-terrain-${variant}`;

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTerrainVariant = {
        value: variant === 'mountainPeak' ? 1.0 : variant === 'limestonePeak' ? 2.0 : 0.0
      };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vPtWorldPos;
varying vec3 vPtWorldNormal;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
vPtWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vPtWorldNormal = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTerrainVariant;
varying vec3 vPtWorldPos;
varying vec3 vPtWorldNormal;

float pt_hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float pt_vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n000 = pt_hash13(i + vec3(0.0, 0.0, 0.0));
  float n100 = pt_hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = pt_hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = pt_hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = pt_hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = pt_hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = pt_hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = pt_hash13(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
    mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
    u.z
  );
}

float pt_fbm3(vec3 p) {
  float sum = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 3; i++) {
    sum += amp * pt_vnoise3(p);
    p = p * 2.04 + vec3(13.1, 7.7, 19.3);
    amp *= 0.48;
  }
  return sum;
}`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
{
  vec3 wn = normalize(vPtWorldNormal);
  vec3 wp = vPtWorldPos;
  float macroNoise = pt_fbm3(wp * 0.048);
  float detailNoise = pt_fbm3(wp * 0.21 + vec3(4.2, 1.7, 8.9));
  float moisture = pt_vnoise3(wp * 0.032 + vec3(29.4, 5.1, 17.8));

  // Bảng màu Alpine tự nhiên chuẩn ZyFou/ProceduralTerrains (tương phản sáng tối rõ ràng dưới ánh sáng game):
  // - Thung lũng & sườn thoai thoải (thấp/trung): thảm cỏ xanh rêu/olive tự nhiên
  // - Vách dốc & sống núi cao: đá xám phong hóa đậm nhạt có chiều sâu khe nứt
  float strataPhase = wp.y * 0.75 + macroNoise * 2.8 + sin(wp.x * 0.09 + wp.z * 0.07) * 0.7;
  float strataBand = 0.5 + 0.5 * sin(strataPhase * 2.2);

  vec3 creviceRock = vec3(0.055, 0.058, 0.060);
  vec3 midGranite = uTerrainVariant > 1.5
    ? vec3(0.16, 0.155, 0.14)
    : vec3(0.125, 0.125, 0.118);
  vec3 crestStone = vec3(0.26, 0.25, 0.23);

  vec3 rockAlbedo = mix(creviceRock, midGranite, clamp(strataBand * 0.52 + detailNoise * 0.55, 0.0, 1.0));
  rockAlbedo = mix(rockAlbedo, crestStone, smoothstep(0.48, 0.86, macroNoise) * 0.45);

  // Cỏ xanh bám theo độ dốc (upSlope > 0.32 ở vùng thung lũng) và rút dần ở sườn cao/đá dốc
  float upSlope = wn.y;
  float grassMask = smoothstep(0.30, 0.68, upSlope + (moisture - 0.5) * 0.20);
  float highPeakStone = smoothstep(14.0, 32.0, wp.y + macroNoise * 4.5);
  if (uTerrainVariant > 0.5) {
    grassMask *= (1.0 - highPeakStone * 0.84);
  } else {
    grassMask *= 0.72;
  }

  vec3 deepValleyGreen = vec3(0.16, 0.28, 0.14);
  vec3 sunlitAlpineGrass = vec3(0.33, 0.45, 0.22);
  vec3 mossColor = mix(deepValleyGreen, sunlitAlpineGrass, clamp(detailNoise * 0.8 + smoothstep(0.4, 0.9, upSlope) * 0.3, 0.0, 1.0));

  // Mặt dưới đảo bay (chóp núi đảo ngược): giữ độ tương phản vách đá/khe nứt/tầng địa chất đậm chiều sâu
  float underside = smoothstep(-0.04, -0.75, wn.y);
  float sideRimLight = clamp(dot(normalize(vec2(wn.x, wn.z) + vec2(0.001)), normalize(vec2(-0.7, 0.5))) * 0.5 + 0.5, 0.0, 1.0);
  float cloudGlow = smoothstep(-6.0, -34.0, wp.y);
  vec3 underShadow = mix(creviceRock * 0.65, midGranite * 0.72, strataBand * 0.55 + sideRimLight * 0.45);
  vec3 cloudBounce = mix(underShadow, vec3(0.08, 0.10, 0.12), cloudGlow * 0.30);
  rockAlbedo = mix(rockAlbedo, cloudBounce, underside * 0.80);

  // Sáng khoáng nhẹ trên các chỏm sống núi cao
  rockAlbedo = mix(rockAlbedo, crestStone * 1.08, highPeakStone * smoothstep(0.20, 0.80, upSlope) * 0.42);

  vec3 combinedAlbedo = mix(rockAlbedo, mossColor, clamp(grassMask, 0.0, 0.92));
  diffuseColor.rgb = combinedAlbedo * (0.76 + 0.32 * diffuseColor.rgb);
}`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
{
  float slopeGrass = smoothstep(0.28, 0.70, normalize(vPtWorldNormal).y);
  roughnessFactor = mix(roughnessFactor, 0.96, slopeGrass * 0.35);
}`
        );
    };

    mat.needsUpdate = true;
    return mat;
  }
}
