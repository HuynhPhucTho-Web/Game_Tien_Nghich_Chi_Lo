import * as THREE from 'three';
import { IslandDef, getIslandOrganicRadius, getIslandSurfaceRelief } from '../data/archipelagoData.js';
import { ProceduralTerrainAdapter } from './ProceduralTerrainAdapter.js';

export class IslandBuilder {
  private static smoothstep(edge0: number, edge1: number, x: number): number {
    const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  /**
   * Tạo hình học Đảo Bay Tiên Hiệp với Phần Chóp Đảo Đảo Ngược Đồ Sộ Như Núi Hùng Vĩ:
   * 1. Thân Đá & Chóp Ngược (Inverted Alpine Mountain Massif):
   *    - Vành mép trên khớp khít `getIslandOrganicRadius` & `getIslandSurfaceRelief`.
   *    - Ngay dưới mép là vách đá dựng đứng phân tầng, nối liền xuống quần thể đỉnh núi ngược nhiều sống đá,
   *      thung lũng xói mòn và đỉnh chóp nhọn từ `procedural-terrains` (`sampleMountainHeight`), tạo dáng đồ sộ
   *      đồng bộ 100% với các dãy núi xung quanh thay vì dáng bát úp tròn vo.
   * 2. Thềm Cỏ / Lát Đá Mặt Trên (topGeo): Bề mặt đi bộ mượt mà, khớp liền đường đá & cầu.
   */
  public static createOrganicFloatingIslandGeometries(isl: IslandDef): { rockGeo: THREE.BufferGeometry; topGeo: THREE.BufferGeometry } {
    const radSegs = isl.r >= 18 ? 36 : 28;
    const rockRings = isl.r >= 18 ? 14 : 10;
    const s = isl.seed || 1.0;

    const getReliefAt = (lx: number, lz: number) => {
      const r = getIslandSurfaceRelief(isl, isl.x + lx, isl.z + lz);
      return (r > -500 ? r : (isl.y + 0.28)) - isl.y;
    };

    // =========================================================================
    // 1. CHÓP ĐÁY ĐẢO ĐẢO NGƯỢC ĐỒ SỘ THEO QUẦN THỂ NÚI `procedural-terrains`
    // =========================================================================
    const rockPositions: number[] = [];
    const rockNormals: number[] = [];
    const rockUvs: number[] = [];
    const rockIndices: number[] = [];

    // Độ sâu đồ sộ tương xứng với quy mô đảo & dãy núi xung quanh
    // Rút gọn chóp đảo xuống còn khoảng 1/2 chiều sâu, tránh phần dưới kéo dài quá xa khỏi mặt đất.
    const mtnDepthScale = isl.depth * (isl.r >= 20 ? 1.38 : 1.28) * 0.50;
    const cliffWallDrop = isl.depth * 0.26 * 0.50;
    const underSeed = s * 1.37 + 14.5;

    const evalInvertedDepth = (lx: number, lz: number, rimR: number, frac: number): number => {
      // Vách đá đứng ngay dưới mép đảo tạo khối đài đá hùng vĩ
      const cliffWall = cliffWallDrop * this.smoothstep(1.0, 0.78, frac);
      // Quần thể núi đảo ngược từ procedural-terrains tạo nhiều đỉnh chóp ngược, sống đá và khe xói mòn
      const mtnH = ProceduralTerrainAdapter.sampleMountainHeight(
        lx,
        lz,
        Math.max(4.0, rimR * 0.96),
        mtnDepthScale,
        underSeed,
        true
      );
      // Đường thuôn phụ giúp các sườn bên ngoài vẫn hội tụ về thế núi ngược vững chãi
      const coreSpine = isl.depth * 0.34 * 0.50 * Math.pow(Math.max(0, 1.0 - frac * 0.92), 1.15);
      return cliffWall + Math.max(mtnH, coreSpine);
    };

    // Đỉnh tâm sâu nhất bên dưới chóp đảo
    const botCenterY = -evalInvertedDepth(0, 0, isl.r, 0);
    const botCenterIdx = 0;
    rockPositions.push(0, botCenterY, 0);
    rockNormals.push(0, -1, 0);
    rockUvs.push(0.5, 0.5);

    const rockGrid: number[][] = [];
    const rimAngles: number[] = [];
    const rimRadii: number[] = [];
    const rimEdgeRelief: number[] = [];

    for (let seg = 0; seg < radSegs; seg++) {
      const angle = (seg / radSegs) * Math.PI * 2;
      const rimR = getIslandOrganicRadius(isl, angle);
      const sx = Math.cos(angle) * (rimR * 0.94);
      const sz = Math.sin(angle) * (rimR * 0.94);
      rimAngles.push(angle);
      rimRadii.push(rimR);
      rimEdgeRelief.push(getReliefAt(sx, sz));
    }

    for (let ring = 1; ring <= rockRings; ring++) {
      const frac = ring / rockRings;
      const isOuterRim = ring === rockRings;
      const row: number[] = [];

      // Phân bố phi tuyến để tập trung chi tiết tại cả vùng vách đứng ngoài (frac ~ 0.8..1.0) và chóp núi dưới
      const radialCurve = frac < 0.72
        ? frac * 1.12
        : 0.8064 + ((frac - 0.72) / 0.28) * 0.1936;
      const wallEnv = Math.sin(Math.min(1, radialCurve) * Math.PI);

      for (let seg = 0; seg < radSegs; seg++) {
        const angle = rimAngles[seg];
        const rimR = rimRadii[seg];
        const edgeRel = rimEdgeRelief[seg];
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);

        if (isOuterRim) {
          // Vành trên cùng khớp khít mép thềm topGeo (lùi vào 0.4% & hạ 0.14m tránh Z-fighting)
          const lx = ca * rimR * 0.994;
          const lz = sa * rimR * 0.994;
          const ly = edgeRel - 0.14;
          const idx = rockPositions.length / 3;
          rockPositions.push(lx, ly, lz);
          rockNormals.push(ca, -0.1, sa);
          rockUvs.push(seg / radSegs, 1.0);
          row.push(idx);
          continue;
        }

        // Gờ sườn đá 3D tạo khối lồi lõm & vách đá gân guốc thay vì hình nón trơn
        const fbm3 = ProceduralTerrainAdapter.sampleRoundedRockFbm3D(
          ca * 1.95,
          (1.0 - radialCurve) * 2.8,
          sa * 1.95,
          underSeed
        );
        const ridgeRib = 1.0 - Math.abs(fbm3);
        const radialDisp = 1.0 + (fbm3 * 0.18 + (ridgeRib - 0.5) * 0.14) * wallEnv;

        const r = rimR * radialCurve * radialDisp;
        const lx = ca * r;
        const lz = sa * r;
        const depth = evalInvertedDepth(lx, lz, rimR, radialCurve);
        const ly = (edgeRel - 0.14) * Math.pow(radialCurve, 3.0) - depth;

        const idx = rockPositions.length / 3;
        rockPositions.push(lx, ly, lz);
        rockNormals.push(ca, -0.5, sa);
        rockUvs.push(seg / radSegs, radialCurve);
        row.push(idx);
      }
      rockGrid.push(row);
    }

    // Nối tam giác mặt dưới (đỉnh tâm ngược -> các vòng ra vành mép ngoài, winding hướng xuống/ngoài)
    const firstRockRow = rockGrid[0];
    for (let seg = 0; seg < radSegs; seg++) {
      const next = (seg + 1) % radSegs;
      rockIndices.push(botCenterIdx, firstRockRow[seg], firstRockRow[next]);
    }
    for (let ring = 0; ring < rockGrid.length - 1; ring++) {
      const r0 = rockGrid[ring];
      const r1 = rockGrid[ring + 1];
      for (let seg = 0; seg < radSegs; seg++) {
        const next = (seg + 1) % radSegs;
        rockIndices.push(r0[seg], r1[next], r0[next]);
        rockIndices.push(r0[seg], r1[seg], r1[next]);
      }
    }

    // Nắp khóa đáy bên trong (nằm ở y = -1.2m dưới hẳn thềm cỏ/đá để kín khối tuyệt đối và không Z-fighting)
    const topLidCenterIdx = rockPositions.length / 3;
    rockPositions.push(0, -1.25, 0);
    rockNormals.push(0, 1, 0);
    rockUvs.push(0.5, 0.5);
    const outerRockRow = rockGrid[rockGrid.length - 1];
    for (let seg = 0; seg < radSegs; seg++) {
      const next = (seg + 1) % radSegs;
      rockIndices.push(topLidCenterIdx, outerRockRow[next], outerRockRow[seg]);
    }

    const rockGeo = new THREE.BufferGeometry();
    rockGeo.setAttribute('position', new THREE.Float32BufferAttribute(rockPositions, 3));
    rockGeo.setAttribute('normal', new THREE.Float32BufferAttribute(rockNormals, 3));
    rockGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rockUvs, 2));
    rockGeo.setIndex(rockIndices);
    rockGeo.computeVertexNormals();
    rockGeo.computeBoundingSphere();
    rockGeo.computeBoundingBox();

    // =========================================================================
    // 2. THỀM CỎ HOẶC LÁT ĐÁ BỀ MẶT TRÊN CÙNG (Viền mép bo tròn nhẹ vào sườn vách)
    // =========================================================================
    const topCapH = 0.22;
    const rings = isl.paved ? 3 : (isl.r >= 18 ? 12 : 8);
    const segs = isl.paved ? 32 : (isl.r >= 18 ? 36 : 28);

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const topGrid: number[][] = [];
    const centerRelief = getIslandSurfaceRelief(isl, isl.x, isl.z) - isl.y;
    const centerIdx = 0;
    positions.push(0, centerRelief, 0);
    normals.push(0, 1, 0);
    uvs.push(0.5, 0.5);

    for (let ring = 1; ring <= rings; ring++) {
      const frac = ring / rings;
      const isRimBevel = ring === rings;
      const row: number[] = [];
      for (let seg = 0; seg < segs; seg++) {
        const angle = (seg / segs) * Math.PI * 2;
        const rimR = getIslandOrganicRadius(isl, angle) * 0.996;
        const r = rimR * frac;
        const lx = Math.cos(angle) * r;
        const lz = Math.sin(angle) * r;
        const bevelDrop = isRimBevel ? (isl.paved ? 0.04 : 0.08) : 0;
        const ly = getReliefAt(lx, lz) - bevelDrop;
        const idx = positions.length / 3;
        positions.push(lx, ly, lz);
        normals.push(0, 1, 0);
        uvs.push(0.5 + (lx / Math.max(1, isl.r)) * 0.5, 0.5 + (lz / Math.max(1, isl.r)) * 0.5);
        row.push(idx);
      }
      topGrid.push(row);
    }

    const firstRow = topGrid[0];
    for (let seg = 0; seg < segs; seg++) {
      const next = (seg + 1) % segs;
      indices.push(centerIdx, firstRow[next], firstRow[seg]);
    }
    for (let ring = 0; ring < topGrid.length - 1; ring++) {
      const r0 = topGrid[ring];
      const r1 = topGrid[ring + 1];
      for (let seg = 0; seg < segs; seg++) {
        const next = (seg + 1) % segs;
        indices.push(r0[seg], r0[next], r1[next]);
        indices.push(r0[seg], r1[next], r1[seg]);
      }
    }

    // Thành viền bo tròn mép ngoài tuck mềm vào vách đá
    const outerTopRow = topGrid[topGrid.length - 1];
    const rimTopRow: number[] = [];
    const rimBotRow: number[] = [];
    for (let seg = 0; seg < segs; seg++) {
      const topI = outerTopRow[seg] * 3;
      const ux = uvs[outerTopRow[seg] * 2];
      const uz = uvs[outerTopRow[seg] * 2 + 1];
      const lxTop = positions[topI];
      const lyTop = positions[topI + 1];
      const lzTop = positions[topI + 2];

      const idxTop = positions.length / 3;
      positions.push(lxTop, lyTop, lzTop);
      normals.push(lxTop, 0.25, lzTop);
      uvs.push(ux, uz);
      rimTopRow.push(idxTop);

      const idxBot = positions.length / 3;
      positions.push(lxTop * 0.982, lyTop - topCapH, lzTop * 0.982);
      normals.push(lxTop, -0.1, lzTop);
      uvs.push(ux, uz);
      rimBotRow.push(idxBot);
    }
    for (let seg = 0; seg < segs; seg++) {
      const next = (seg + 1) % segs;
      indices.push(rimTopRow[seg], rimBotRow[next], rimTopRow[next]);
      indices.push(rimTopRow[seg], rimBotRow[seg], rimBotRow[next]);
    }

    const topGeo = new THREE.BufferGeometry();
    topGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    topGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    topGeo.setIndex(indices);
    topGeo.computeVertexNormals();

    return { rockGeo, topGeo };
  }
}
