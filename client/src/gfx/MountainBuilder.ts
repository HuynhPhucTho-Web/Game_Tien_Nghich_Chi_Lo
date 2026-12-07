import * as THREE from 'three';
import { ProceduralTerrainAdapter } from './ProceduralTerrainAdapter.js';
import {
  DAN_DINH_GRASS_Y,
  DAN_DINH_SUMMIT,
  DAN_DINH_TRAIL_HALF_WIDTH,
  EAST_PAGODA_GRASS_Y,
  NORTH_PALACE_GRASS_Y,
  SAMPLED_DAN_DINH_TRAIL,
  isInsideEastPagodaRim,
  isInsideNorthPalaceRim,
  isInsideWestAlchemyRim,
  sampleDanDinhMountainMeshHeight,
  sampleDanDinhTrail,
  sampleEastPagodaMountainHeight,
  sampleNorthPalaceMountainHeight,
} from '../data/danDinhMountain.js';

export class MountainBuilder {
  /**
   * Tạo Quần Thể Núi Tiên Hiệp Phương Đông Nhiều Đỉnh Bất Đối Xứng bằng `procedural-terrains`:
   * - Phần thân trên sử dụng đồ thị địa hình `mountain` + `thermalErosion` + `naturalErosion` cho dáng núi
   *   sống động, nhiều thềm sườn, hẻm suối và chỏm đỉnh bo tự nhiên không nhọn hoắt góc cạnh.
   * - Phần đáy nổi (tùy chọn) thuôn theo đường cong chóp ngược bo tròn mềm mại xuống biển mây.
   */
  public static createMultiPeakXianxiaMountainGeometry(
    baseRadius: number,
    mainHeight: number,
    seed = 1.0,
    isFloating = true,
    lowDetail = false
  ): THREE.BufferGeometry {
    const radSegs = lowDetail ? 16 : (baseRadius >= 12 ? 64 : 48);
    const topRings = lowDetail ? 8 : (baseRadius >= 12 ? 26 : 18);
    const rootRings = isFloating ? (lowDetail ? 4 : 10) : 2;
    const rootDepth = isFloating ? Math.max(3.0, mainHeight * 0.38 * 0.50) : 0.8;

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const contourForAngle = (angle: number): number => {
      const n = ProceduralTerrainAdapter.vnoise3(
        Math.cos(angle) * 1.55 + seed * 1.3,
        0.35,
        Math.sin(angle) * 1.55 - seed * 0.9
      );
      return 0.84 + n * 0.34;
    };

    // 1. ĐỈNH TRUNG TÂM MẶT TRÊN
    const topCenterY = ProceduralTerrainAdapter.sampleMountainHeight(0, 0, baseRadius, mainHeight, seed, true);
    const topCenterIdx = 0;
    positions.push(0, topCenterY, 0);
    normals.push(0, 1, 0);
    uvs.push(0.5, 0.5);

    const upperRows: number[][] = [];
    for (let ring = 1; ring <= topRings; ring++) {
      const frac = ring / topRings;
      const row: number[] = [];
      for (let seg = 0; seg < radSegs; seg++) {
        const angle = (seg / radSegs) * Math.PI * 2;
        const contour = contourForAngle(angle);
        const effR = baseRadius * contour;
        const r = effR * frac;
        const lx = Math.cos(angle) * r;
        const lz = Math.sin(angle) * r;
        const ly = ProceduralTerrainAdapter.sampleMountainHeight(lx, lz, baseRadius, mainHeight, seed, true);

        const idx = positions.length / 3;
        positions.push(lx, ly, lz);
        normals.push(0, 1, 0);
        uvs.push(0.5 + (lx / Math.max(1, effR)) * 0.5, 0.5 + (lz / Math.max(1, effR)) * 0.5);
        row.push(idx);
      }
      upperRows.push(row);
    }

    // Tam giác nối đỉnh tâm & các vòng địa hình núi
    const firstRow = upperRows[0];
    for (let seg = 0; seg < radSegs; seg++) {
      const next = (seg + 1) % radSegs;
      indices.push(topCenterIdx, firstRow[next], firstRow[seg]);
    }
    for (let ring = 0; ring < upperRows.length - 1; ring++) {
      const r0 = upperRows[ring];
      const r1 = upperRows[ring + 1];
      for (let seg = 0; seg < radSegs; seg++) {
        const next = (seg + 1) % radSegs;
        indices.push(r0[seg], r0[next], r1[next]);
        indices.push(r0[seg], r1[next], r1[seg]);
      }
    }

    // 2. PHẦN CHÂN ĐÁY NÚI THUÔN TỰ NHIÊN (Loại bỏ dáng bát úp tròn vo)
    const tipShiftX = Math.sin(seed * 2.1) * baseRadius * 0.14;
    const tipShiftZ = Math.cos(seed * 1.7) * baseRadius * 0.14;
    const rootRows: number[][] = [upperRows[upperRows.length - 1]];

    for (let ring = 1; ring <= rootRings; ring++) {
      const tRoot = ring / rootRings;
      const ridgeTaper = Math.pow(Math.max(0, 1.0 - tRoot), 0.92);
      const envelope = Math.sin(tRoot * Math.PI);
      const shiftFactor = Math.pow(tRoot, 1.25);
      const row: number[] = [];

      for (let seg = 0; seg < radSegs; seg++) {
        const angle = (seg / radSegs) * Math.PI * 2;
        const contour = contourForAngle(angle);
        const effR = baseRadius * contour;
        const fbm = ProceduralTerrainAdapter.sampleRoundedRockFbm3D(
          Math.cos(angle) * 1.8,
          tRoot * 2.6,
          Math.sin(angle) * 1.8,
          seed
        );
        const flute = 1.0 - Math.abs(fbm);
        const r = Math.max(effR * 0.06, effR * (0.06 + 0.94 * ridgeTaper) * (1.0 + (fbm * 0.24 + (flute - 0.5) * 0.16) * envelope));
        const lx = Math.cos(angle) * r + tipShiftX * shiftFactor;
        const lz = Math.sin(angle) * r + tipShiftZ * shiftFactor;
        const ly = -rootDepth * tRoot * (0.92 + flute * 0.18) + fbm * rootDepth * 0.05 * envelope;

        const idx = positions.length / 3;
        positions.push(lx, ly, lz);
        normals.push(Math.cos(angle), -0.35, Math.sin(angle));
        uvs.push(seg / radSegs, 1.0 - tRoot);
        row.push(idx);
      }
      rootRows.push(row);
    }

    for (let ring = 0; ring < rootRows.length - 1; ring++) {
      const r0 = rootRows[ring];
      const r1 = rootRows[ring + 1];
      for (let seg = 0; seg < radSegs; seg++) {
        const next = (seg + 1) % radSegs;
        indices.push(r0[seg], r0[next], r1[next]);
        indices.push(r0[seg], r1[next], r1[seg]);
      }
    }

    // Chỏm đáy bo tròn khép kín (dy/dr -> 0)
    const botCenterIdx = positions.length / 3;
    positions.push(tipShiftX, -rootDepth * 1.025, tipShiftZ);
    normals.push(0, -1, 0);
    uvs.push(0.5, 0);
    const lastRootRow = rootRows[rootRows.length - 1];
    for (let seg = 0; seg < radSegs; seg++) {
      const next = (seg + 1) % radSegs;
      indices.push(botCenterIdx, lastRootRow[seg], lastRootRow[next]);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private static buildIslandRidgeGeometry(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    nx: number,
    nz: number,
    grassY: number,
    isInRim: (wx: number, wz: number) => boolean,
    sampleHeight: (wx: number, wz: number) => number,
    withDirtTrail: boolean
  ): THREE.BufferGeometry {
    const gridY = new Float32Array((nx + 1) * (nz + 1));
    const gridInRim = new Uint8Array((nx + 1) * (nz + 1));
    const gridIdx = new Int32Array((nx + 1) * (nz + 1)).fill(-1);

    for (let iz = 0; iz <= nz; iz++) {
      const wz = minZ + (iz / nz) * (maxZ - minZ);
      for (let ix = 0; ix <= nx; ix++) {
        const wx = minX + (ix / nx) * (maxX - minX);
        const cell = iz * (nx + 1) + ix;
        const inRim = isInRim(wx, wz);
        gridInRim[cell] = inRim ? 1 : 0;
        gridY[cell] = inRim ? sampleHeight(wx, wz) : grassY - 0.25;
      }
    }

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const thresholdY = grassY + 0.05;

    const getOrAddVertex = (ix: number, iz: number): number => {
      const cell = iz * (nx + 1) + ix;
      if (gridIdx[cell] >= 0) return gridIdx[cell];
      const wx = minX + (ix / nx) * (maxX - minX);
      const wz = minZ + (iz / nz) * (maxZ - minZ);
      const rawY = gridY[cell];
      const wy = rawY <= thresholdY ? grassY - 0.35 : rawY;
      const idx = positions.length / 3;
      positions.push(wx, wy, wz);
      uvs.push(wx * 0.11, wz * 0.11);
      gridIdx[cell] = idx;
      return idx;
    };

    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const c00 = iz * (nx + 1) + ix;
        const c10 = c00 + 1;
        const c01 = c00 + (nx + 1);
        const c11 = c01 + 1;

        if (
          gridInRim[c00] === 0 ||
          gridInRim[c10] === 0 ||
          gridInRim[c01] === 0 ||
          gridInRim[c11] === 0
        ) {
          continue;
        }
        if (
          gridY[c00] <= thresholdY &&
          gridY[c10] <= thresholdY &&
          gridY[c01] <= thresholdY &&
          gridY[c11] <= thresholdY
        ) {
          continue;
        }

        const v00 = getOrAddVertex(ix, iz);
        const v10 = getOrAddVertex(ix + 1, iz);
        const v01 = getOrAddVertex(ix, iz + 1);
        const v11 = getOrAddVertex(ix + 1, iz + 1);

        indices.push(v00, v01, v11);
        indices.push(v00, v11, v10);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const normAttr = geo.attributes.normal;
    const posAttr = geo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i);
      const wy = posAttr.getY(i);
      const wz = posAttr.getZ(i);
      const ny = Math.max(0, normAttr.getY(i));

      const patchNoise = ProceduralTerrainAdapter.vnoise3(wx * 0.19 + 1.7, wy * 0.14, wz * 0.19 - 2.3);
      const strataNoise = ProceduralTerrainAdapter.vnoise3(wx * 0.45, wy * 0.55, wz * 0.45);

      const slopeRock = Math.max(0, Math.min(1, (0.76 - ny) / 0.28));
      const heightRock = Math.max(0, Math.min(1, (wy - (grassY + 6.9)) / 6.2)) * 0.65;
      const patchRock = Math.max(0, Math.min(1, (patchNoise - 0.44) / 0.34)) * 0.55;
      const baseMask = Math.max(0, Math.min(1, (wy - (grassY + 1.4)) / 2.0));
      const rockMix = Math.max(0, Math.min(1, (slopeRock * 0.92 + heightRock + patchRock - 0.25) * baseMask));

      const vegR = 0.014 + strataNoise * 0.012;
      const vegG = 0.062 + strataNoise * 0.032;
      const vegB = 0.006 + strataNoise * 0.006;

      const rockR = 0.16 + strataNoise * 0.14;
      const rockG = 0.14 + strataNoise * 0.12;
      const rockB = 0.11 + strataNoise * 0.10;

      let outR = vegR * (1 - rockMix) + rockR * rockMix;
      let outG = vegG * (1 - rockMix) + rockG * rockMix;
      let outB = vegB * (1 - rockMix) + rockB * rockMix;

      if (withDirtTrail) {
        const trailInfo = sampleDanDinhTrail(wx, wz);
        const summitDist = Math.hypot(wx - DAN_DINH_SUMMIT.x, wz - DAN_DINH_SUMMIT.z);
        const trailMask = Math.max(0, Math.min(1, 1 - (trailInfo.dist - DAN_DINH_TRAIL_HALF_WIDTH * 0.72) / (DAN_DINH_TRAIL_HALF_WIDTH * 0.78)));
        const summitMask = Math.max(0, Math.min(1, 1 - (summitDist - DAN_DINH_SUMMIT.radius * 0.75) / 1.25));
        const dirtMask = Math.max(trailMask, summitMask);
        if (dirtMask > 0) {
          const dirtNoise = ProceduralTerrainAdapter.vnoise3(wx * 0.9, 0.2, wz * 0.9);
          const centerFactor = Math.max(
            Math.max(0, Math.min(1, 1 - trailInfo.dist / (DAN_DINH_TRAIL_HALF_WIDTH * 0.85))),
            Math.max(0, Math.min(1, 1 - summitDist / (DAN_DINH_SUMMIT.radius * 0.9)))
          );
          const dirtR = (0.14 + centerFactor * 0.20) + dirtNoise * 0.035;
          const dirtG = (0.07 + centerFactor * 0.13) + dirtNoise * 0.025;
          const dirtB = (0.025 + centerFactor * 0.065) + dirtNoise * 0.012;
          outR = outR * (1 - dirtMask) + dirtR * dirtMask;
          outG = outG * (1 - dirtMask) + dirtG * dirtMask;
          outB = outB * (1 - dirtMask) + dirtB * dirtMask;
        }
      }

      colors[i * 3] = outR;
      colors[i * 3 + 1] = outG;
      colors[i * 3 + 2] = outB;
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  }

  /**
   * Tạo dãy núi kéo dài liền khối trên đảo Đan Đỉnh Điện (đã khắc phẳng mặt đường mòn và sân đỉnh).
   */
  public static createDanDinhElongatedMountainGeometry(): THREE.BufferGeometry {
    return this.buildIslandRidgeGeometry(
      -91.5, -51.0, -37.5, -2.5, 96, 90,
      DAN_DINH_GRASS_Y,
      (wx, wz) => isInsideWestAlchemyRim(wx, wz, 0.9),
      sampleDanDinhMountainMeshHeight,
      true
    );
  }

  /**
   * Tạo dãy núi liền khối trên đảo Tàng Kinh Các (cùng phong cách màu cỏ đậm + đá vôi).
   */
  public static createEastPagodaMountainGeometry(): THREE.BufferGeometry {
    return this.buildIslandRidgeGeometry(
      56.0, 84.0, -54.0, -16.0, 74, 86,
      EAST_PAGODA_GRASS_Y,
      (wx, wz) => isInsideEastPagodaRim(wx, wz, 0.9),
      sampleEastPagodaMountainHeight,
      false
    );
  }

  /**
   * Tạo dãy núi liền khối trên đảo Thiên Hà Đại Điện (cùng phong cách màu cỏ đậm + đá vôi).
   */
  public static createNorthPalaceMountainGeometry(): THREE.BufferGeometry {
    return this.buildIslandRidgeGeometry(
      -30.0, 58.0, -154.0, -60.0, 108, 112,
      NORTH_PALACE_GRASS_Y,
      (wx, wz) => isInsideNorthPalaceRim(wx, wz, 0.9),
      sampleNorthPalaceMountainHeight,
      false
    );
  }

  /**
   * Tạo dải đường mòn lát đá mảnh uốn lượn leo lên đỉnh núi Đan Đỉnh Điện + sân đỉnh.
   * Tọa độ trả về là tọa độ thế giới (world space).
   */
  public static createDanDinhTrailRibbonGeometry(): THREE.BufferGeometry {
    const pts = SAMPLED_DAN_DINH_TRAIL;
    const halfW = DAN_DINH_TRAIL_HALF_WIDTH * 0.92;
    const liftY = 0.08;
    const skirtDrop = 0.18;

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    let accDist = 0;
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;

      if (i > 0) {
        accDist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      }

      const p = pts[i];
      const topY = Math.max(DAN_DINH_GRASS_Y + 0.02, p.y) + liftY;
      const lx = p.x - nx * halfW;
      const lz = p.z - nz * halfW;
      const rx = p.x + nx * halfW;
      const rz = p.z + nz * halfW;

      // 4 vertices per cross-section: left-skirt, left-top, right-top, right-skirt
      positions.push(
        lx - nx * 0.18, topY - skirtDrop, lz - nz * 0.18,
        lx, topY, lz,
        rx, topY, rz,
        rx + nx * 0.18, topY - skirtDrop, rz + nz * 0.18
      );
      const vCoord = accDist * 0.35;
      uvs.push(
        0.0, vCoord,
        0.15, vCoord,
        0.85, vCoord,
        1.0, vCoord
      );

      if (i > 0) {
        const b0 = (i - 1) * 4;
        const b1 = i * 4;
        for (let s = 0; s < 3; s++) {
          indices.push(b0 + s, b1 + s + 1, b1 + s);
          indices.push(b0 + s, b0 + s + 1, b1 + s + 1);
        }
      }
    }

    // Sân đá tròn nhỏ trên đỉnh núi
    const summitSegs = 20;
    const summitR = DAN_DINH_SUMMIT.radius * 0.92;
    const summitY = DAN_DINH_SUMMIT.y + liftY;
    const centerIdx = positions.length / 3;
    positions.push(DAN_DINH_SUMMIT.x, summitY, DAN_DINH_SUMMIT.z);
    uvs.push(0.5, 0.5);

    const ringStart = positions.length / 3;
    for (let s = 0; s < summitSegs; s++) {
      const ang = (s / summitSegs) * Math.PI * 2;
      const sx = DAN_DINH_SUMMIT.x + Math.cos(ang) * summitR;
      const sz = DAN_DINH_SUMMIT.z + Math.sin(ang) * summitR;
      positions.push(sx, summitY, sz);
      uvs.push(0.5 + Math.cos(ang) * 0.5, 0.5 + Math.sin(ang) * 0.5);
    }
    for (let s = 0; s < summitSegs; s++) {
      const next = (s + 1) % summitSegs;
      indices.push(centerIdx, ringStart + s, ringStart + next);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    // Tô màu đỉnh (vertex colors): thảm thực vật xanh rêu/cỏ xen kẽ vách đá lộ thiên theo độ dốc và cao độ
    const normAttr = geo.attributes.normal;
    const posAttr = geo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i);
      const wy = posAttr.getY(i);
      const wz = posAttr.getZ(i);
      const ny = Math.max(0, normAttr.getY(i));

      const patchNoise = ProceduralTerrainAdapter.vnoise3(wx * 0.19 + 1.7, wy * 0.14, wz * 0.19 - 2.3);
      const strataNoise = ProceduralTerrainAdapter.vnoise3(wx * 0.45, wy * 0.55, wz * 0.45);

      const slopeRock = Math.max(0, Math.min(1, (0.76 - ny) / 0.28));
      const heightRock = Math.max(0, Math.min(1, (wy - 10.8) / 6.2)) * 0.65;
      const patchRock = Math.max(0, Math.min(1, (patchNoise - 0.44) / 0.34)) * 0.55;
      const baseMask = Math.max(0, Math.min(1, (wy - (DAN_DINH_GRASS_Y + 1.4)) / 2.0));
      const rockMix = Math.max(0, Math.min(1, (slopeRock * 0.92 + heightRock + patchRock - 0.25) * baseMask));

      // Màu cỏ đồng cỏ đậm trùng khít với nền cỏ đảo (linear RGB)
      const vegR = 0.014 + strataNoise * 0.012;
      const vegG = 0.062 + strataNoise * 0.032;
      const vegB = 0.006 + strataNoise * 0.006;

      // Màu đá vôi ấm (linear RGB)
      const rockR = 0.16 + strataNoise * 0.14;
      const rockG = 0.14 + strataNoise * 0.12;
      const rockB = 0.11 + strataNoise * 0.10;

      let outR = vegR * (1 - rockMix) + rockR * rockMix;
      let outG = vegG * (1 - rockMix) + rockG * rockMix;
      let outB = vegB * (1 - rockMix) + rockB * rockMix;

      // Pha màu đường mòn đất cát ấm (linear RGB)
      const trailInfo = sampleDanDinhTrail(wx, wz);
      const summitDist = Math.hypot(wx - DAN_DINH_SUMMIT.x, wz - DAN_DINH_SUMMIT.z);
      const trailMask = Math.max(0, Math.min(1, 1 - (trailInfo.dist - DAN_DINH_TRAIL_HALF_WIDTH * 0.72) / (DAN_DINH_TRAIL_HALF_WIDTH * 0.78)));
      const summitMask = Math.max(0, Math.min(1, 1 - (summitDist - DAN_DINH_SUMMIT.radius * 0.75) / 1.25));
      const dirtMask = Math.max(trailMask, summitMask);
      if (dirtMask > 0) {
        const dirtNoise = ProceduralTerrainAdapter.vnoise3(wx * 0.9, 0.2, wz * 0.9);
        const centerFactor = Math.max(
          Math.max(0, Math.min(1, 1 - trailInfo.dist / (DAN_DINH_TRAIL_HALF_WIDTH * 0.85))),
          Math.max(0, Math.min(1, 1 - summitDist / (DAN_DINH_SUMMIT.radius * 0.9)))
        );
        // Giữa đường: đất cát vàng sáng; mép đường: đất nâu đậm hòa vào cỏ
        const dirtR = (0.14 + centerFactor * 0.20) + dirtNoise * 0.035;
        const dirtG = (0.07 + centerFactor * 0.13) + dirtNoise * 0.025;
        const dirtB = (0.025 + centerFactor * 0.065) + dirtNoise * 0.012;
        outR = outR * (1 - dirtMask) + dirtR * dirtMask;
        outG = outG * (1 - dirtMask) + dirtG * dirtMask;
        outB = outB * (1 - dirtMask) + dirtB * dirtMask;
      }

      colors[i * 3] = outR;
      colors[i * 3 + 1] = outG;
      colors[i * 3 + 2] = outB;
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  }
}
