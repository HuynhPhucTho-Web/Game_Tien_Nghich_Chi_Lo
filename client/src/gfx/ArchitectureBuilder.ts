import * as THREE from 'three';
import { ISLANDS, BRIDGES } from '../data/archipelagoData.js';
import { IslandBuilder } from './IslandBuilder.js';
import { MountainBuilder } from './MountainBuilder.js';
import { NghichTienGateBuilder } from './NghichTienGateBuilder.js';
import { StoneLanternPlacement } from '../world/buildings/StoneLanternBuilder.js';

export interface BatchMaterialInfo {
  mat: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export interface MountainClusterSpec {
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
  peaks: number;
  seed: number;
  mat: string;
}

export const MOUNTAIN_CLUSTERS: MountainClusterSpec[] = [];

export interface IslandChunk {
  id: string;
  name: string;
  center: THREE.Vector3;
  radius: number;
  group: THREE.Group;
}

export class StaticGeometryBatcher {
  private buckets: Map<string, { pos: number[]; norm: number[]; uv: number[] }> = new Map();

  public add(geometry: THREE.BufferGeometry, materialKey: string, matrix: THREE.Matrix4, uvScale = 1.0): void {
    if (!this.buckets.has(materialKey)) {
      this.buckets.set(materialKey, { pos: [], norm: [], uv: [] });
    }
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();

    const p = g.attributes.position.array as Float32Array;
    const n = g.attributes.normal.array as Float32Array;
    const u = g.attributes.uv ? (g.attributes.uv.array as Float32Array) : null;
    const bucket = this.buckets.get(materialKey)!;

    const vCount = p.length / 3;
    for (let i = 0; i < vCount; i++) {
      const i3 = i * 3;
      const vx = p[i3], vy = p[i3 + 1], vz = p[i3 + 2];
      const nx = n[i3], ny = n[i3 + 1], nz = n[i3 + 2];
      bucket.pos.push(vx, vy, vz);
      bucket.norm.push(nx, ny, nz);

      if (u && uvScale === 1.0) {
        bucket.uv.push(u[i * 2], u[i * 2 + 1]);
      } else {
        // Tri-planar World-Space UV tự động
        if (Math.abs(ny) > 0.65) {
          bucket.uv.push(vx * 0.22 * uvScale, vz * 0.22 * uvScale);
        } else if (Math.abs(nx) > Math.abs(nz)) {
          bucket.uv.push(vz * 0.25 * uvScale, vy * 0.25 * uvScale);
        } else {
          bucket.uv.push(vx * 0.25 * uvScale, vy * 0.25 * uvScale);
        }
      }
    }
    g.dispose();
  }

  public buildIntoScene(target: THREE.Object3D, materialsDict: Record<string, BatchMaterialInfo>): void {
    this.buckets.forEach((data, key) => {
      if (data.pos.length === 0) return;
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
      merged.setAttribute('normal', new THREE.Float32BufferAttribute(data.norm, 3));
      merged.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      merged.computeBoundingSphere();
      merged.computeBoundingBox();

      const matInfo = materialsDict[key];
      if (matInfo) {
        const mesh = new THREE.Mesh(merged, matInfo.mat);
        mesh.frustumCulled = false;
        mesh.castShadow = !!matInfo.castShadow;
        mesh.receiveShadow = !!matInfo.receiveShadow;
        mesh.userData.allowCastShadow = !!matInfo.castShadow;
        mesh.userData.allowReceiveShadow = !!matInfo.receiveShadow;
        if (key === 'stonePave' || key === 'ancientStoneRoad' || key === 'grass') {
          mesh.userData.isWalkableGround = true;
        }
        // Không đưa bậc thang, lan can mỏng, đèn đá, dây leo, hay nền đảo/núi (đã có TerrainService O(1)) vào raycaster
        if (
          key === 'stoneStairs' ||
          key === 'ancientBalustrade' ||
          key === 'lantern' ||
          key === 'jadeGlow' ||
          key === 'mossVine' ||
          key === 'rock' ||
          key === 'grass' ||
          key === 'stonePave' ||
          key === 'ancientStoneRoad'
        ) {
          mesh.userData.isCameraCollider = false;
          mesh.userData.isPlayerObstacle = false;
        }
        target.add(mesh);
      }
    });
    this.buckets.clear();
  }
}

export class ArchitectureBuilder {
  public static totalAncientStructures = 0;
  public static buildingFootprints: Array<{ x: number; z: number; w: number; d: number }> = [];
  public static stoneLanternSpots: StoneLanternPlacement[] = [];

  public static createCurvedRoofGeometry(radialSegments = 4, curveDrop = 0.26): THREE.BufferGeometry {
    // openEnded = true để đáy mái không tạo mặt phẳng kín giao cắt Z-fighting với diềm gỗ bên dưới
    const geo = new THREE.ConeGeometry(1, 1, radialSegments, 5, true);
    if (radialSegments === 4) geo.rotateY(Math.PI / 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const t = 0.5 - vy;
      const flare = 1.0 + Math.pow(t, 1.85) * curveDrop;
      const cornerDist = Math.hypot(vx, vz);
      const cornerLift = Math.pow(cornerDist, 2.2) * 0.16;
      pos.setX(i, vx * flare);
      pos.setZ(i, vz * flare);
      pos.setY(i, vy - Math.sin(t * Math.PI) * 0.12 + cornerLift);
    }
    geo.computeVertexNormals();
    return geo;
  }

  public static buildWorldArchitecture(
    scene: THREE.Scene,
    materials: Record<string, BatchMaterialInfo>
  ): { rotatingSwordRing: THREE.Group; chunks: IslandChunk[] } {
    const chunks: IslandChunk[] = [];
    const islandBatchers: Map<string, StaticGeometryBatcher> = new Map();
    const islandGroups: Map<string, THREE.Group> = new Map();

    ISLANDS.forEach(isl => {
      const b = new StaticGeometryBatcher();
      islandBatchers.set(isl.id, b);
      const grp = new THREE.Group();
      grp.name = `chunk_${isl.id}`;
      scene.add(grp);
      islandGroups.set(isl.id, grp);

      chunks.push({
        id: isl.id,
        name: isl.name,
        center: new THREE.Vector3(isl.x, isl.y, isl.z),
        radius: isl.r + 14,
        group: grp
      });
    });

    const getBatcherForPos = (x: number, z: number): StaticGeometryBatcher => {
      let best = ISLANDS[0];
      let bestDistSq = Infinity;
      for (let i = 0; i < ISLANDS.length; i++) {
        const isl = ISLANDS[i];
        const dx = x - isl.x;
        const dz = z - isl.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = isl;
        }
      }
      return islandBatchers.get(best.id)!;
    };

    const batcher = {
      add: (geometry: THREE.BufferGeometry, materialKey: string, matrix: THREE.Matrix4, uvScale = 1.0) => {
        const wx = matrix.elements[12];
        const wz = matrix.elements[14];
        getBatcherForPos(wx, wz).add(geometry, materialKey, matrix, uvScale);
      }
    };

    this.buildingFootprints = [];
    this.stoneLanternSpots = [];
    this.totalAncientStructures = 0;

    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const eul = new THREE.Euler();

    const composeM = (x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number) => {
      pos.set(x, y, z);
      eul.set(rx, ry, rz);
      quat.setFromEuler(eul);
      scl.set(sx, sy, sz);
      m4.compose(pos, quat, scl);
      return m4;
    };

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
    const sphereGeo = new THREE.SphereGeometry(1, 10, 10);

    // Hàm kiến tạo Đường Đá Cổ (Ancient Stone Road / Cầu Đá Cổ)
    const buildAncientStoneRoad = (
      x1: number, z1: number, y1: number,
      x2: number, z2: number, y2: number,
      width: number,
      withBalustrade = false,
      withLanterns = false,
      skipBalustradeStart = false,
      skipBalustradeEnd = false
    ) => {
      const dx = x2 - x1, dz = z2 - z1;
      const totalLen = Math.hypot(dx, dz);
      if (totalLen < 0.5) return;
      const angleY = Math.atan2(dx, dz);
      const steps = Math.max(2, Math.round(totalLen / 2.0));

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = x1 + dx * t;
        const pz = z1 + dz * t;
        const py = y1 + (y2 - y1) * t;
        const segLen = (totalLen / steps) * 1.16;
        const zFightY = (i % 2) * 0.003; // Tách mặt phẳng vi mô 3mm giữa các nhịp liền kề chống Z-fighting
        const zFightW = (i % 2) * 0.005; // Tách mặt hông hai bên giữa nhịp chẵn và nhịp lẻ

        // Mặt đường đá cổ chính nâng cao hơn nền cỏ 14cm (py + 0.40m) để đồi cỏ nhấp nhô không lấn lên mặt lối đi
        batcher.add(boxGeo, 'ancientStoneRoad',
          composeM(px, py + 0.21 + zFightY, pz, 0, angleY, 0, width + 0.16 + zFightW, 0.38, segLen), 0.95);

        // Đế đá mỏng đỡ dưới mặt đường (gọn sát mặt đất, không trồi khối hộp xuống gầm bờ đảo)
        batcher.add(boxGeo, 'rock',
          composeM(px, py - 0.16 + zFightY, pz, 0, angleY, 0, width * 0.96 + zFightW, 0.36, segLen * 1.01), 1.35);

        // Gờ đá bó vỉa 2 bên (Curbs) & Lan can đồng trục chuẩn xác 100%
        const isNearStart = i <= 1;
        const isNearEnd = i >= steps - 1;
        const skipCurbOrBalustrade = (skipBalustradeStart && isNearStart) || (skipBalustradeEnd && isNearEnd);

        if (!skipCurbOrBalustrade) {
          [-1, 1].forEach(side => {
            const ox = Math.cos(angleY) * (width * 0.5 + 0.08) * side;
            const oz = -Math.sin(angleY) * (width * 0.5 + 0.08) * side;
            batcher.add(boxGeo, 'ancientBalustrade',
              composeM(px + ox, py + 0.315 + zFightY, pz + oz, 0, angleY, 0, 0.36 + zFightW, 0.36, segLen), 0.95);

            if (withBalustrade && i % 2 === 0) {
              const railStagger = (i % 4 === 0 ? 0.003 : 0);
              batcher.add(boxGeo, 'ancientBalustrade',
                composeM(px + ox, py + 0.923, pz + oz, 0, angleY, 0, 0.26, 0.85, 0.26), 0.95);
              batcher.add(boxGeo, 'ancientBalustrade',
                composeM(px + ox, py + 1.02 + railStagger, pz + oz, 0, angleY, 0, 0.16 + railStagger, 0.14, (totalLen / steps) * 1.92), 0.95);
              if (i % 4 === 0) {
                batcher.add(sphereGeo, 'ancientBalustrade',
                  composeM(px + ox, py + 1.46, pz + oz, 0, 0, 0, 0.18, 0.22, 0.18), 0.95);
              }
            }
          });
        }

        // Thạch đăng cổ lục giác hai bên đường (tác phẩm điêu khắc đá chạm khắc + ngọn nến lập lòe)
        if (withLanterns && !skipCurbOrBalustrade && i % 4 === 0 && i > 1 && i < steps - 1) {
          [-1, 1].forEach(side => {
            const ox = Math.cos(angleY) * (width * 0.5 + 0.72) * side;
            const oz = -Math.sin(angleY) * (width * 0.5 + 0.72) * side;
            this.stoneLanternSpots.push({
              x: px + ox,
              y: py + 0.25,
              z: pz + oz,
              rotY: angleY + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
              scale: 0.48
            });
          });
        }
      }
    };

    // 1. DỰNG 18 HÒN ĐẢO VÀ ĐẢO NÚI HOANG SƠ
    ISLANDS.forEach((isl) => {
      // Hòn đảo Cổng Nghịch Tiên Sơn Môn: Thay thế hoàn toàn bằng mô hình Cổ Đảo Vân Sơn & Cổng Tiên Giới
      if (isl.id === 'southGate') {
        NghichTienGateBuilder.buildNghichTienIsland(islandGroups.get('southGate')!, isl);
        return;
      }

      // Các đảo phụ nhỏ xung quanh: dựng núi bay nhiều đỉnh low-poly ở chế độ bóng mờ (silhouette) để vừa giống núi thật vừa nhẹ
      if (isl.isWild) {
        const grp = islandGroups.get(isl.id)!;
        grp.userData.alwaysSilhouette = true;
        const mainGeo = MountainBuilder.createMultiPeakXianxiaMountainGeometry(
          isl.r * 0.95,
          isl.r * 1.35,
          isl.seed || 1,
          true,
          true
        );
        const mainMesh = new THREE.Mesh(mainGeo, materials.limestonePeak.mat);
        mainMesh.position.set(isl.x, isl.y, isl.z);
        mainMesh.rotation.y = isl.rot || 0;
        mainMesh.userData.isPlayerObstacle = false;
        mainMesh.userData.isCameraCollider = false;
        grp.add(mainMesh);

        const subGeo = MountainBuilder.createMultiPeakXianxiaMountainGeometry(
          isl.r * 0.62,
          isl.r * 0.92,
          (isl.seed || 1) + 4.7,
          true,
          true
        );
        const subMesh = new THREE.Mesh(subGeo, materials.limestonePeak.mat);
        const ang = (isl.rot || 0) + 1.4;
        subMesh.position.set(
          isl.x + Math.cos(ang) * isl.r * 0.55,
          isl.y - 1.2,
          isl.z + Math.sin(ang) * isl.r * 0.55
        );
        subMesh.rotation.y = ang;
        subMesh.userData.isPlayerObstacle = false;
        subMesh.userData.isCameraCollider = false;
        grp.add(subMesh);
        return;
      }

      const { rockGeo, topGeo } = IslandBuilder.createOrganicFloatingIslandGeometries(isl);
      batcher.add(rockGeo, 'rock', composeM(isl.x, isl.y, isl.z, 0, 0, 0, 1, 1, 1), 1.45);
      batcher.add(topGeo, isl.paved ? 'stonePave' : 'grass', composeM(isl.x, isl.y, isl.z, 0, 0, 0, 1, 1, 1), isl.paved ? 4.5 : 0.75);
      rockGeo.dispose();
      topGeo.dispose();

      // Dựng dãy núi liền khối cho Đan Đỉnh Điện, Tàng Kinh Các và Thiên Hà Đại Điện
      if (isl.id === 'westAlchemy' || isl.id === 'eastPagoda' || isl.id === 'northPalace') {
        const mtnGeo = isl.id === 'westAlchemy'
          ? MountainBuilder.createDanDinhElongatedMountainGeometry()
          : isl.id === 'eastPagoda'
            ? MountainBuilder.createEastPagodaMountainGeometry()
            : MountainBuilder.createNorthPalaceMountainGeometry();
        const baseRockMat = materials.rock.mat as THREE.MeshStandardMaterial;
        const mtnMat = new THREE.MeshStandardMaterial({
          color: 0xefefef,
          bumpMap: baseRockMat.bumpMap,
          roughnessMap: baseRockMat.roughnessMap,
          bumpScale: 0.06,
          roughness: 0.92,
          metalness: 0.02,
          vertexColors: true,
          side: THREE.DoubleSide,
        });
        const mtnMesh = new THREE.Mesh(mtnGeo, mtnMat);
        mtnMesh.name = isl.id === 'westAlchemy'
          ? 'dan_dinh_mountain'
          : isl.id === 'eastPagoda'
            ? 'tang_kinh_mountain'
            : 'thien_ha_mountain';
        mtnMesh.frustumCulled = false;
        mtnMesh.castShadow = !!materials.rock.castShadow;
        mtnMesh.receiveShadow = !!materials.rock.receiveShadow;
        mtnMesh.userData.allowCastShadow = !!materials.rock.castShadow;
        mtnMesh.userData.allowReceiveShadow = !!materials.rock.receiveShadow;
        mtnMesh.userData.isPlayerObstacle = false;
        mtnMesh.userData.isCameraCollider = false;
        islandGroups.get(isl.id)!.add(mtnMesh);

        if (isl.id === 'westAlchemy') {
          // Giữ 1 đèn đá nhỏ dẫn lối ngay chân đường mòn
          this.stoneLanternSpots.push(
            { x: -55.2, y: isl.y + 0.25, z: -13.8, rotY: -2.2, scale: 0.45 }
          );
        }
      }
    });

    // 2. DỰNG DÃY NÚI HÙNG VĨ PHƯƠNG ĐÔNG (Tích hợp địa hình procedural-terrains)
    MOUNTAIN_CLUSTERS.forEach((mc, idx) => {
      const mBatcher = new StaticGeometryBatcher();
      const mainMtn = MountainBuilder.createMultiPeakXianxiaMountainGeometry(mc.r, mc.h, mc.seed, true);
      mBatcher.add(mainMtn, mc.mat, composeM(mc.x, mc.y, mc.z, 0, mc.seed, 0, 1, 1, 1), 1.45);
      mainMtn.dispose();

      for (let p = 0; p < Math.ceil(mc.peaks / 2); p++) {
        const pa = (p / mc.peaks) * Math.PI * 2 + mc.seed;
        const dist = mc.r * (0.46 + (p % 2) * 0.14);
        const subR = mc.r * (0.58 + (p % 2) * 0.15);
        const subH = mc.h * (0.56 + (p % 3) * 0.13);
        const subMtn = MountainBuilder.createMultiPeakXianxiaMountainGeometry(subR, subH, mc.seed + (p + 1) * 2.3, true);
        mBatcher.add(subMtn, p % 2 === 0 ? mc.mat : 'limestonePeak',
          composeM(mc.x + Math.cos(pa) * dist, mc.y - 1.2, mc.z + Math.sin(pa) * dist, 0, pa, 0, 1, 1, 1), 1.4);
        subMtn.dispose();
      }

      const mGroup = new THREE.Group();
      mGroup.name = `chunk_mountain_${idx}`;
      mBatcher.buildIntoScene(mGroup, materials);
      scene.add(mGroup);

      chunks.push({
        id: `mountain_${idx}`,
        name: `Dãy Núi ${idx + 1}`,
        center: new THREE.Vector3(mc.x, mc.y, mc.z),
        radius: mc.r * 1.5 + 10,
        group: mGroup
      });
    });

    // 3. DỰNG CẦU ĐÁ VÒM (mỗi cầu là 1 chunk riêng để đồng bộ tầm nhìn & silhouette xa)
    const beamPosA = new THREE.Vector3();
    const beamPosB = new THREE.Vector3();
    const beamMid = new THREE.Vector3();
    const beamAxisZ = new THREE.Vector3();
    const beamAxisX = new THREE.Vector3();
    const beamAxisY = new THREE.Vector3();
    const beamUp = new THREE.Vector3(0, 1, 0);
    const beamMat4 = new THREE.Matrix4();

    BRIDGES.forEach((b, bIdx) => {
      const bridgeBatcher = new StaticGeometryBatcher();
      const addMonolithicRailBeam = (
        ax: number, ay: number, az: number,
        bx: number, by: number, bz: number,
        width: number, height: number
      ) => {
        beamPosA.set(ax, ay, az);
        beamPosB.set(bx, by, bz);
        beamAxisZ.subVectors(beamPosB, beamPosA);
        const chordLen = beamAxisZ.length();
        if (chordLen < 0.05) return;
        beamAxisZ.divideScalar(chordLen);
        beamAxisX.crossVectors(beamUp, beamAxisZ);
        if (beamAxisX.lengthSq() < 1e-6) {
          beamAxisX.set(1, 0, 0);
        } else {
          beamAxisX.normalize();
        }
        beamAxisY.crossVectors(beamAxisZ, beamAxisX).normalize();
        beamMid.addVectors(beamPosA, beamPosB).multiplyScalar(0.5);
        beamMat4.makeBasis(
          beamAxisX.multiplyScalar(width),
          beamAxisY.multiplyScalar(height),
          beamAxisZ.multiplyScalar(chordLen + 0.06)
        );
        beamMat4.setPosition(beamMid);
        bridgeBatcher.add(boxGeo, 'ancientBalustrade', beamMat4, 0.95);
      };

      const steps = b.isStairs ? 36 : 20;
      const dx = b.x2 - b.x1, dz = b.z2 - b.z1;
      const totalLen = Math.hypot(dx, dz);
      const angleY = Math.atan2(dx, dz);

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = b.x1 + dx * t;
        const pz = b.z1 + dz * t;
        const py = b.y1 + (b.y2 - b.y1) * t + Math.sin(t * Math.PI) * b.archHeight;
        const segLen = (totalLen / steps) * 1.14;
        const zFightY = (i % 2) * 0.003;
        const zFightW = (i % 2) * 0.005;

        bridgeBatcher.add(boxGeo, 'stonePave',
          composeM(px, py - 0.16 + zFightY, pz, 0, angleY, 0, b.halfWidth * 2 + zFightW, 0.32, segLen), 0.95);

        const archT = 0.28;
        bridgeBatcher.add(boxGeo, 'stonePave',
          composeM(px, py - 0.328 - archT * 0.5 + zFightY, pz, 0, angleY, 0, b.halfWidth * 1.84 + zFightW, archT, segLen), 0.95);

        [-1, 1].forEach(side => {
          const ox = Math.cos(angleY) * (b.halfWidth - 0.05) * side;
          const oz = -Math.sin(angleY) * (b.halfWidth - 0.05) * side;
          bridgeBatcher.add(boxGeo, 'ancientBalustrade',
            composeM(px + ox, py - 0.34 - archT * 0.5 + zFightY, pz + oz, 0, angleY, 0, 0.36 + zFightW, archT * 1.08, segLen), 0.95);
        });

        if (i % 2 === 0) {
          [-1, 1].forEach(side => {
            const ox = Math.cos(angleY) * (b.halfWidth - 0.18) * side;
            const oz = -Math.sin(angleY) * (b.halfWidth - 0.18) * side;
            bridgeBatcher.add(boxGeo, 'ancientBalustrade', composeM(px + ox, py + 0.444, pz + oz, 0, angleY, 0, 0.28, 0.88, 0.28), 0.95);
            if (i + 2 <= steps) {
              const tNext = (i + 2) / steps;
              const nx = b.x1 + dx * tNext + ox;
              const nz = b.z1 + dz * tNext + oz;
              const ny = b.y1 + (b.y2 - b.y1) * tNext + Math.sin(tNext * Math.PI) * b.archHeight;
              addMonolithicRailBeam(px + ox, py + 0.72, pz + oz, nx, ny + 0.72, nz, 0.17, 0.15);
            }
            if (i % 4 === 0) {
              bridgeBatcher.add(cylGeo, 'goldTrim', composeM(px + ox, py + 0.916, pz + oz, 0, 0, 0, 0.16, 0.06, 0.16), 1);
              bridgeBatcher.add(sphereGeo, 'ancientBalustrade', composeM(px + ox, py + 1.06, pz + oz, 0, 0, 0, 0.18, 0.22, 0.18), 0.95);
            }
          });
        }
      }

      // (Đã bỏ mố hộp dưới gầm cầu, bệ bát giác đầu cầu và cổng Torii để cầu nối thẳng mượt với đường bờ đảo)
      const bridgeGrp = new THREE.Group();
      bridgeGrp.name = `chunk_bridge_${bIdx}`;
      bridgeBatcher.buildIntoScene(bridgeGrp, materials);
      scene.add(bridgeGrp);

      chunks.push({
        id: `bridge_${bIdx}`,
        name: `Cầu Đá ${bIdx + 1}`,
        center: new THREE.Vector3((b.x1 + b.x2) * 0.5, (b.y1 + b.y2) * 0.5, (b.z1 + b.z2) * 0.5),
        radius: totalLen * 0.5 + 6,
        group: bridgeGrp
      });
    });

    // =========================================================================
    // 4. QUẢNG TRƯỜNG TRUNG TÂM & LỐI ĐI SẠCH (BỎ TOÀN BỘ KIẾN TRÚC / HIỆU ỨNG TRÊN CÁC ĐẢO KHÁC)
    // =========================================================================
    const centerBatcher = islandBatchers.get('center')!;
    const PLAZA_R = 12.2;
    const PLAZA_TOP_Y = 0.46;
    const ROAD_TOP_Y = 0.42;
    const ROAD_HALF_W = 3.22;
    const STONE_UV = 0.95;

    // Đài phẳng lát đá trung tâm nối các lối đi (không hiệu ứng trận pháp rực)
    const plazaCylGeo = new THREE.CylinderGeometry(PLAZA_R, PLAZA_R + 0.45, 0.48, 32);
    centerBatcher.add(plazaCylGeo, 'stonePave', composeM(0, PLAZA_TOP_Y - 0.24, 0, 0, 0, 0, 1, 1, 1), STONE_UV);
    plazaCylGeo.dispose();

    const plazaBaseGeo = new THREE.CylinderGeometry(PLAZA_R + 0.35, PLAZA_R + 0.65, 0.6, 24);
    centerBatcher.add(plazaBaseGeo, 'rock', composeM(0, -0.328, 0, 0, 0, 0, 1, 1, 1), 1.35);
    plazaBaseGeo.dispose();

    const centerBridges = BRIDGES.filter(b => Math.hypot(b.x1, b.z1) < 32);
    const bridgeAngles = centerBridges.map(b => Math.atan2(b.x1, b.z1));
    const curbSegs = 28;
    const curbRadius = PLAZA_R + 0.10;
    const curbArcLen = (Math.PI * 2 * curbRadius) / curbSegs;
    for (let s = 0; s < curbSegs; s++) {
      const a = (s / curbSegs) * Math.PI * 2;
      const sx = Math.sin(a) * curbRadius;
      const sz = Math.cos(a) * curbRadius;
      let nearPath = false;
      for (let bi = 0; bi < bridgeAngles.length; bi++) {
        let diff = Math.abs(a - bridgeAngles[bi]);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < 0.295) { nearPath = true; break; }
      }
      if (nearPath) continue;
      centerBatcher.add(boxGeo, 'ancientBalustrade',
        composeM(sx, PLAZA_TOP_Y - 0.06, sz, 0, a, 0, curbArcLen * 1.08, 0.40, 0.44), STONE_UV);
    }

    centerBridges.forEach((b) => {
      const dist = Math.hypot(b.x1, b.z1);
      const angleY = Math.atan2(b.x1, b.z1);
      const dirX = Math.sin(angleY);
      const dirZ = Math.cos(angleY);

      const startR = PLAZA_R - 0.15;
      const endR = dist + 0.35;
      const pathLen = Math.max(2.0, endR - startR);
      const midR = (startR + endR) * 0.5;

      centerBatcher.add(boxGeo, 'stonePave',
        composeM(dirX * midR, ROAD_TOP_Y - 0.23, dirZ * midR, 0, angleY, 0, ROAD_HALF_W * 2, 0.46, pathLen), STONE_UV);
      centerBatcher.add(boxGeo, 'rock',
        composeM(dirX * midR, ROAD_TOP_Y - 0.72, dirZ * midR, 0, angleY, 0, ROAD_HALF_W * 1.88, 0.50, pathLen), 1.35);

      const curbStart = PLAZA_R + 0.05;
      const curbEnd = dist - 0.05;
      const curbLen = Math.max(1.0, curbEnd - curbStart);
      const curbMid = (curbStart + curbEnd) * 0.5;
      [-1, 1].forEach(side => {
        const ox = Math.cos(angleY) * (ROAD_HALF_W + 0.16) * side;
        const oz = -Math.sin(angleY) * (ROAD_HALF_W + 0.16) * side;
        centerBatcher.add(boxGeo, 'ancientBalustrade',
          composeM(dirX * curbMid + ox, ROAD_TOP_Y - 0.08, dirZ * curbMid + oz, 0, angleY, 0, 0.40, 0.40, curbLen), STONE_UV);

        const gateX = dirX * (PLAZA_R + 0.18) + Math.cos(angleY) * (ROAD_HALF_W + 0.26) * side;
        const gateZ = dirZ * (PLAZA_R + 0.18) - Math.sin(angleY) * (ROAD_HALF_W + 0.26) * side;
        this.stoneLanternSpots.push({
          x: gateX,
          y: ROAD_TOP_Y + 0.04,
          z: gateZ,
          rotY: angleY + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
          scale: 0.54
        });
      });
    });

    // Giữ lại duy nhất các tuyến đường đi bộ lát đá trên các đảo (loại bỏ toàn bộ kiến trúc & hiệu ứng cũ)
    const [b1, b2, b3, b4, , b6] = BRIDGES;
    // Đảo Bắc: dời lối đi ra cầu 2 về phía trước (z = -52.0), bỏ bệ vuông trùng nền tại ngã ba
    buildAncientStoneRoad(0, b1.z2 - 0.2, 7.50, 0, -61.5, 7.50, 6.8, false, false, true, true);
    buildAncientStoneRoad(4.68, -52.0, 7.498, b2.x1 + 0.2, b2.z1, 7.498, 6.2, false, false, true, true);
    [-1, 1].forEach(side => {
      this.stoneLanternSpots.push({
        x: side * (6.8 * 0.5 + 0.72),
        y: 7.75,
        z: b1.z2 - 2.4,
        rotY: side > 0 ? -Math.PI / 2 : Math.PI / 2,
        scale: 0.48
      });
    });

    // Đảo Đông Bắc: chỉ giữ lối đi từ cầu 2 vào giữa đảo
    buildAncientStoneRoad(b2.x2, b2.z2, 4.50, 58.0, -34.0, 4.50, 6.2, false, true, true, true);

    // Đảo Tây Bắc (Đan Đỉnh Điện): lối đi ra cầu 6, chỉ đặt 2 cặp đèn ở hai đầu đường (bỏ 4 đèn ở giữa)
    buildAncientStoneRoad(-60.0, -30.5, 3.60, b6.x1, b6.z1, 3.60, 5.2, false, false, true, true);
    {
      const dx = b6.x1 - (-60.0);
      const dz = b6.z1 - (-30.5);
      const angleY = Math.atan2(dx, dz);
      [0.14, 0.86].forEach(t => {
        const px = -60.0 + dx * t;
        const pz = -30.5 + dz * t;
        [-1, 1].forEach(side => {
          const ox = Math.cos(angleY) * (5.2 * 0.5 + 0.72) * side;
          const oz = -Math.sin(angleY) * (5.2 * 0.5 + 0.72) * side;
          this.stoneLanternSpots.push({
            x: px + ox,
            y: 3.85,
            z: pz + oz,
            rotY: angleY + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
            scale: 0.48
          });
        });
      });
    }

    // Đảo Đông Nam: chỉ giữ lối đi từ cầu 3 vào giữa đảo (không gắn lan can trên đảo)
    buildAncientStoneRoad(b3.x2, b3.z2, 1.76, 55.5, 32.5, 2.55, 6.8, false, true, true, true);

    // Đảo Tây Nam (Đào Hoa Thủy Tạ): lối đi dừng gọn ngay chân cầu thang Trà Đình Thủy Tạ (-60.2, 34.9)
    buildAncientStoneRoad(b4.x2, b4.z2, -2.00, -60.2, 34.9, -2.12, 5.4, false, true, true, true);
    this.buildingFootprints.push({ x: -66.0, z: 38.4, w: 14.2, d: 12.2 });

    // Đảo Trích Tinh Đài: chỉ giữ lối đi từ cầu 6 lên đảo (không gắn lan can hay đèn đá trên đảo, hạ khớp nền cỏ tự nhiên)
    buildAncientStoneRoad(b6.x2, b6.z2, 13.76, -112.0, -90.0, 13.90, 5.0, false, false, true, true);

    // Build consolidated batched mesh cho từng Chunk đảo
    islandBatchers.forEach((b, islId) => {
      const grp = islandGroups.get(islId)!;
      b.buildIntoScene(grp, materials);
    });

    return { rotatingSwordRing: new THREE.Group(), chunks };
  }
}
