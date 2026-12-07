import * as THREE from 'three';
import { getWalkableSurfaceHeight, ISLANDS, getIslandOrganicRadius, BRIDGES, CHESTS_CONFIG, WALKABLE_ROADS, IslandDef } from '../data/archipelagoData.js';
import { ArchitectureBuilder } from './ArchitectureBuilder.js';
import { TeaPavilionBuilder } from '../world/buildings/TeaPavilionBuilder.js';
import { TavernShopBuilder } from '../world/buildings/TavernShopBuilder.js';
import { IslandBuilder } from './IslandBuilder.js';
import { Grass } from './stylized-grass/index.js';
import { DEFAULT_QUALITY_TIER, GRAPHICS_PRESETS, QualityTier } from '../config/graphicsPresets.js';

/**
 * SCENIC STREAM SYSTEM (HỆ THỐNG PHONG CẢNH SUỐI TIÊN, THẢM CỎ TƯƠNG TÁC GPU & ĐÁ GÓC CẠNH)
 * 
 * 1. Cỏ tương tác (Interactive GPU Grass):
 *    - Kích thước nhỏ nhắn thanh mảnh tự nhiên (Rộng 0.038m, Cao 0.35m)
 *    - Tọa độ bám chính xác 100% trên bề mặt thềm cỏ đảo (getWalkableSurfaceHeight)
 *    - Lọc thông minh: KHÔNG mọc đè lên đường đá, cầu gỗ, đình đài hay lòng nước suối
 *    - Bố cục: Triền đồi phía sau và bờ trái dày đặc; tiền cảnh (góc dưới trái) cao hơn nhẹ tạo chiều sâu
 *    - Offscreen 256x256 TrailMap Canvas lưu hướng vuốt (R, G) và lực (B)
 *    - Vertex Shader uốn cong theo hàm bậc hai pow(uv.y, 2.0) và rạp xuống theo hướng vuốt
 *    - Độ đàn hồi Spring & Damping mờ dần qua mỗi frame
 *    - Màu chuyển sắc Ghibli/Tiên Hiệp: xanh rêu đậm ở gốc -> xanh lá mạ/non ở ngọn
 *    - Điểm xuyết hoa dại pastel thân mảnh vươn cao vừa vặn (hồng cam, tím nhạt, trắng)
 * 
 * 2. Đá góc cạnh (Stylized Faceted Rocks):
 *    - Bố trí hợp lý: các tảng đá nhô lên lòng suối, đá cuội nhỏ ven mép nước, phiến đá nghỉ bên bờ
 *    - Mặt trên xám trắng rất sáng bắt nắng, chuyển dần sang xám xanh và ánh tím nhạt ở cạnh khuất & chân đá
 *    - Vòng gợn sóng (ripples) trắng mảnh quanh chân đá tiếp xúc với nước
 * 
 * 3. Dòng suối tự nhiên (Stream Water & Ecosystem):
 *    - Nước xanh rêu pha xám trầm, trong trẻo ở vùng nông thấy sỏi đáy
 *    - Lá bèo/lá súng xanh nổi rải rác
 *    - Đàn cá nhỏ màu xanh dương bơi lội dưới đáy
 *    - Chú ếch xanh ngồi nghỉ trên phiến đá bờ phải
 */

export class ScenicStreamSystem {
  private static instance: ScenicStreamSystem | null = null;

  // Tọa độ & kích thước vùng cảnh quan (Đào Hoa Thủy Tạ - tách hẳn về đồng cỏ Đông Nam tránh trùng Trà Đình Thủy Tạ)
  public static readonly SW_SHIFT_X = -2.5;
  public static readonly SW_SHIFT_Z = 10.5;
  public static readonly FIELD_CENTER_X = -50.0 + ScenicStreamSystem.SW_SHIFT_X;
  public static readonly FIELD_CENTER_Z = 34.0 + ScenicStreamSystem.SW_SHIFT_Z;
  public static readonly FIELD_SIZE_X = 20.0;
  public static readonly FIELD_SIZE_Z = 18.0;
  public static readonly GROUND_Y = -1.72;
  public static readonly WATER_Y = -1.82;

  // Scene Objects
  private rootGroup = new THREE.Group();
  private streamLocalGroup = new THREE.Group();
  private stylizedGrass: Grass | null = null;
  private currentTier: QualityTier = DEFAULT_QUALITY_TIER;
  private grassSamplingGeometry: THREE.BufferGeometry | null = null;
  private waterMesh: THREE.Mesh | null = null;
  private waterMaterial: THREE.ShaderMaterial | null = null;
  public rocksGroup = new THREE.Group();
  private ripplesMesh: THREE.InstancedMesh | null = null;
  private lilyPadsGroup = new THREE.Group();

  // Animation State
  private rippleItems: Array<{ x: number; y: number; z: number; scale: number; phase: number }> = [];
  private fishItems: Array<{ mesh: THREE.Group; pathRadius: number; speed: number; center: THREE.Vector3; angle: number; yBase: number }> = [];
  private frogBodyMesh: THREE.Mesh | null = null;
  private frogHeadMesh: THREE.Mesh | null = null;

  public static getInstance(): ScenicStreamSystem {
    if (!ScenicStreamSystem.instance) {
      ScenicStreamSystem.instance = new ScenicStreamSystem();
    }
    return ScenicStreamSystem.instance;
  }

  public init(scene: THREE.Scene, _camera?: THREE.PerspectiveCamera, _domElement?: HTMLElement): THREE.Group {
    this.rootGroup.name = 'scenic_stream_oasis';
    this.streamLocalGroup.name = 'scenic_stream_local';
    this.rootGroup.add(this.streamLocalGroup);

    // Đã bỏ phần hồ nước/suối thừa ở đảo Đào Hoa Thủy Tạ, chỉ giữ lại thảm cỏ tương tác
    this.buildStylizedMeadow();

    scene.add(this.rootGroup);
    return this.rootGroup;
  }

  // =========================================================================
  // HÀM KIỂM TRA TỌA ĐỘ CÓ NẰM ĐÚNG TRÊN NỀN CỎ ĐẢO (KHÔNG ĐÈ ĐƯỜNG/NƯỚC/NHÀ)
  // =========================================================================
  private distToSegment(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
    const projX = x1 + dx * t;
    const projZ = z1 + dz * t;
    return Math.hypot(px - projX, pz - projZ);
  }

  private isPointOnGrassSurface(wx: number, wz: number, targetIsl?: IslandDef): boolean {
    // 1. Cao độ mặt đất hợp lệ vững chắc, không rơi xuống biển mây
    const gy = getWalkableSurfaceHeight(wx, wz);
    if (gy < -40) return false;

    // 2. Xác định hòn đảo mục tiêu
    const isl = targetIsl || ISLANDS.find(is => {
      const d = Math.hypot(wx - is.x, wz - is.z);
      return d <= is.r * 1.15;
    });
    if (!isl) return false;

    // Bán kính tự nhiên của đảo (không mọc ngoài rìa mép vách đá)
    const dx = wx - isl.x;
    const dz = wz - isl.z;
    const angle = Math.atan2(dz, dx);
    const maxR = getIslandOrganicRadius(isl, angle);
    const dist = Math.hypot(dx, dz);
    const edgeMargin = (isl.id === 'center') ? 0.985 : 0.93;
    if (dist > maxR * edgeMargin) return false;

    // 3. ĐẢO TRUNG TÂM (Quảng Trường Tụ Linh 3D):
    // Tránh đài tròn trung tâm (r = 12.2m + viền) và chỉ các nhánh đường nối trực tiếp với cầu hiện hữu
    if (isl.id === 'center') {
      if (dist < 12.65) {
        return false;
      }
      for (let i = 0; i < BRIDGES.length; i++) {
        const b = BRIDGES[i];
        if (Math.hypot(b.x1, b.z1) < 32 && this.distToSegment(wx, wz, 0, 0, b.x1, b.z1) < 3.72) {
          return false;
        }
      }
    }

    // 4. KHÔNG ĐƯỢC MỌC TRÊN CÁC CÂY CẦU NỐI ĐẢO
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      if (this.distToSegment(wx, wz, b.x1, b.z1, b.x2, b.z2) < b.halfWidth + 0.8) {
        return false;
      }
    }

    // 5. KHÔNG ĐƯỢC MỌC TRÊN ĐƯỜNG ĐÁ CỔ 3D
    for (let r = 0; r < WALKABLE_ROADS.length; r++) {
      const road = WALKABLE_ROADS[r];
      if (this.distToSegment(wx, wz, road.x1, road.z1, road.x2, road.z2) < road.w * 0.5 + 0.5) {
        return false;
      }
    }
    if (this.distToSegment(wx, wz, -58.0, 33.5, -66.0, 30.0) < 2.4) return false;

    // 6. (Đã bỏ toàn bộ đình & bàn trà nên thảm cỏ mọc tự nhiên phủ đều)

    // 7. KHÔNG ĐƯỢC MỌC XUYÊN VÀO CÁC CÔNG TRÌNH KIẾN TRÚC & TRÀ ĐÌNH THỦY TẠ
    if (TeaPavilionBuilder.isPointInsideFootprint(wx, wz)) {
      return false;
    }
    if (TavernShopBuilder.getWalkableHeight(wx, wz) > -500) {
      return false;
    }
    if (ArchitectureBuilder.buildingFootprints) {
      for (let i = 0; i < ArchitectureBuilder.buildingFootprints.length; i++) {
        const fp = ArchitectureBuilder.buildingFootprints[i];
        if (Math.abs(wx - fp.x) < fp.w + 0.8 && Math.abs(wz - fp.z) < fp.d + 0.8) {
          return false;
        }
      }
    }

    // 8. CÁC ĐÀI ĐÁ ĐẶC BIỆT (Lôi Đài, Trích Tinh Đài, Quảng trường Thiên Hà Điện, Cổng Sơn Môn)
    if (Math.hypot(wx - 58.0, wz - (-34.0)) < 9.2) return false; // Cổ Tháp Bát Giác 4 Tầng trên đảo Tàng Kinh Các
    if (Math.hypot(wx - 58.0, wz - 34.0) < 8.2) return false; // Lôi Đài Chú Kiếm
    if (Math.hypot(wx - (-112.0), wz - (-90.0)) < 8.4) return false; // Tế Đàn Linh Thạch trên đảo Trích Tinh Đài
    if (Math.abs(wx) < 26.8 && wz >= -125.0 && wz <= -68.0) return false; // Toàn bộ nền thành Thiên Hà Đại Điện (scale 1.45x)
    if (Math.abs(wx) < 5.5 && wz >= -68.0 && wz <= -59.0) return false; // Cầu thang chính Thiên Hà Đại Điện
    if (Math.hypot(wx, wz - 68.0) < 16.5) return false; // Sân Thái Cực Nghịch Tiên Sơn Môn

    // 9. LÒNG SUỐI SUỐI TIÊN & CẦU GỖ ĐÀO HOA THỦY TẠ
    if (isl.id === 'southWestPeach' || Math.hypot(wx - (-60.5), wz - 35.0) < 22) {
      const streamCenterX = Math.sin(wz * 0.18) * 2.2 + ScenicStreamSystem.FIELD_CENTER_X;
      if (Math.abs(wx - streamCenterX) < 2.5 && wz >= 30 && wz <= 52) {
        return false;
      }
      if (this.distToSegment(wx, wz, -58.0, 33.5, -56.5, 38.0) < 1.2) return false;
      if (this.distToSegment(wx, wz, -56.5, 38.0, -57.2, 42.2) < 1.2) return false;
      if (this.distToSegment(wx, wz, -57.2, 42.2, -59.6, 43.3) < 1.2) return false;
    }

    // 10. RƯƠNG LINH THẠCH
    for (let c = 0; c < CHESTS_CONFIG.length; c++) {
      const chest = CHESTS_CONFIG[c];
      if (Math.hypot(wx - chest.x, wz - chest.z) < 1.2) {
        return false;
      }
    }

    return true;
  }

  // =========================================================================
  private static readonly dummyObj = new THREE.Object3D();

  private buildGrassSamplingSurface(): THREE.Mesh {
    const positions: number[] = [];
    const normals: number[] = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();
    const faceNormal = new THREE.Vector3();

    for (let i = 0; i < ISLANDS.length; i++) {
      const isl = ISLANDS[i];
      if (isl.id !== 'center' && isl.id !== 'southWestPeach') continue;

      const { rockGeo, topGeo } = IslandBuilder.createOrganicFloatingIslandGeometries(isl);
      rockGeo.dispose();

      const posAttr = topGeo.getAttribute('position');
      const idx = topGeo.index;
      const triCount = Math.floor((idx ? idx.count : posAttr.count) / 3);

      for (let t = 0; t < triCount; t++) {
        const o = t * 3;
        const i0 = idx ? idx.getX(o) : o;
        const i1 = idx ? idx.getX(o + 1) : o + 1;
        const i2 = idx ? idx.getX(o + 2) : o + 2;

        a.fromBufferAttribute(posAttr, i0);
        b.fromBufferAttribute(posAttr, i1);
        c.fromBufferAttribute(posAttr, i2);

        ab.subVectors(b, a);
        ac.subVectors(c, a);
        faceNormal.crossVectors(ab, ac);
        const len = faceNormal.length();
        if (len < 1e-6) continue;
        faceNormal.divideScalar(len);

        // Chỉ giữ các tam giác mặt trên của thảm cỏ (loại bỏ mặt đáy và thành viền)
        if (faceNormal.y < 0.72) continue;

        positions.push(
          a.x + isl.x, a.y + isl.y, a.z + isl.z,
          b.x + isl.x, b.y + isl.y, b.z + isl.z,
          c.x + isl.x, c.y + isl.y, c.z + isl.z,
        );
        normals.push(
          faceNormal.x, faceNormal.y, faceNormal.z,
          faceNormal.x, faceNormal.y, faceNormal.z,
          faceNormal.x, faceNormal.y, faceNormal.z,
        );
      }

      topGeo.dispose();
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    this.grassSamplingGeometry = merged;

    const surface = new THREE.Mesh(merged);
    surface.visible = false;
    return surface;
  }

  private sampleGrassCoverage(wx: number, wz: number, ny: number): number {
    if (ny < 0.72) return 0;

    let nearestIsl: IslandDef | undefined;
    let bestScore = Infinity;
    for (let i = 0; i < ISLANDS.length; i++) {
      const isl = ISLANDS[i];
      if (isl.paved) continue;
      const d = Math.hypot(wx - isl.x, wz - isl.z);
      if (d <= isl.r * 1.15 && d < bestScore) {
        bestScore = d;
        nearestIsl = isl;
      }
    }
    if (!nearestIsl) return 0;
    if (nearestIsl.id !== 'center' && nearestIsl.id !== 'southWestPeach') return 0;
    if (!this.isPointOnGrassSurface(wx, wz, nearestIsl)) return 0;

    const lx = wx - nearestIsl.x;
    const lz = wz - nearestIsl.z;
    const broad = Math.sin(wx * 0.19 + wz * 0.11 + nearestIsl.seed! * 0.7);
    const medium = Math.sin(wx * 0.43 - wz * 0.29 + nearestIsl.seed! * 1.3);
    const fine = Math.cos(wx * 0.71 + wz * 0.58 - nearestIsl.seed!);
    const organicNoise = broad * 0.48 + medium * 0.34 + fine * 0.18;

    let meadowField = 0;
    if (nearestIsl.id === 'center') {
      const patches = [
        { cx: 15.0, cz: 2.0, rx: 11.5, rz: 9.0 },
        { cx: -15.0, cz: 4.0, rx: 10.5, rz: 8.5 },
        { cx: -7.0, cz: 15.0, rx: 9.5, rz: 8.0 },
      ];
      for (const p of patches) {
        const nx = (wx - p.cx) / p.rx;
        const nz = (wz - p.cz) / p.rz;
        meadowField = Math.max(meadowField, 1.0 - nx * nx - nz * nz);
      }
    } else if (nearestIsl.id === 'southWestPeach') {
      meadowField = Math.max(
        1.0 - (((lx - 8.0) / 15.0) ** 2 + ((lz - 8.0) / 12.5) ** 2),
        1.0 - (((lx + 10.0) / 11.0) ** 2 + ((lz - 5.0) / 8.5) ** 2)
      );
    } else if (nearestIsl.id === 'eastPagoda' || nearestIsl.id === 'westAlchemy' || nearestIsl.id === 'northWestStar') {
      const nx = lx / (nearestIsl.r * 0.68);
      const nz = lz / (nearestIsl.r * 0.68);
      meadowField = 1.0 - nx * nx - nz * nz;
    } else if (nearestIsl.id === 'northPalace') {
      meadowField = Math.max(
        1.0 - Math.abs(lx + 20.5) / 13.0,
        1.0 - Math.abs(lx - 20.5) / 13.0
      );
      if (Math.abs(lz + 18.0) < 18.0) meadowField *= 0.08;
    }

    const threshold = 0.10 - organicNoise * 0.20;
    const inside = meadowField - threshold;
    if (inside <= 0) return 0;

    return Math.max(0.28, Math.min(1.0, inside * 2.2 + organicNoise * 0.16));
  }

  // =========================================================================
  // 3. THẢM CỎ STYLIZED & HOA DẠI (THREE-STYLIZED MEADOW INTEGRATION)
  // =========================================================================
  private buildStylizedMeadow(): void {
    const savedTier = localStorage.getItem('gfx-quality-tier');
    if (savedTier === 'ultra' || savedTier === 'high' || savedTier === 'perf') {
      this.currentTier = savedTier;
    }
    const preset = GRAPHICS_PRESETS[this.currentTier];
    const samplingSurface = this.buildGrassSamplingSurface();

    this.stylizedGrass = new Grass({
      surface: samplingSurface,
      renderExternalSurface: false,
      coverage: {
        sample: (point) => this.sampleGrassCoverage(point.position.x, point.position.z, point.normal.y),
      },
      grass: {
        density: preset.grassDensity,
        seed: 108,
        blade: {
          minWidth: 0.022,
          maxWidth: 0.048,
          minHeight: 0.22,
          maxHeight: 0.48,
          segments: preset.grassSegments,
          lean: 0.095,
        },
        wind: {
          strength: 0.15,
          speed: 1.3,
          frequency: 0.55,
          turbulence: 0.24,
          lean: 0.036,
          direction: 35,
        },
        colors: {
          bottom: '#2a4f1a',
          top: '#7ead3a',
          backlight: '#bbe255',
        },
        brightness: 0.62,
        shadow: false,
        lighting: {
          direction: new THREE.Vector3(-0.4, 0.85, 0.3),
          color: '#fff5cf',
          intensity: 1.45,
          backlightStrength: 2.0,
          backlightPower: 3.0,
          backlightTip: 0.65,
        },
        maxDistance: preset.grassMaxDistance,
      },
      wildflowers: {
        enabled: true,
        density: 0.24,
        maxCount: preset.wildflowerMaxCount,
        seed: 29,
        minHeight: 0.28,
        maxHeight: 0.54,
        maxDistance: Math.max(28, preset.grassMaxDistance - 4),
        coverage: {
          sample: (point) => {
            const c = this.sampleGrassCoverage(point.position.x, point.position.z, point.normal.y);
            if (c <= 0) return 0;
            const patch = Math.sin(point.position.x * 0.42 + 1.1) * Math.cos(point.position.z * 0.37 - 0.6);
            return patch > -0.15 ? c * 0.95 : c * 0.3;
          },
        },
      },
    });

    this.rootGroup.add(this.stylizedGrass);
  }

  public applyQualityTier(tier: QualityTier): void {
    this.currentTier = tier;
    if (!this.stylizedGrass) return;
    const preset = GRAPHICS_PRESETS[tier];
    this.stylizedGrass.setOptions({
      grass: {
        density: preset.grassDensity,
        blade: { segments: preset.grassSegments },
        maxDistance: preset.grassMaxDistance,
      },
      wildflowers: {
        maxCount: preset.wildflowerMaxCount,
        maxDistance: Math.max(28, preset.grassMaxDistance - 4),
      },
    });
  }

  public syncDirectionalLight(light: THREE.DirectionalLight): void {
    this.stylizedGrass?.syncDirectionalLight(light);
  }

  // =========================================================================
  // 11. VÒNG LẶP UPDATE HÀNG FRAME (DISTANCE CULLING, GRASS, FAUNA)
  // =========================================================================
  public update(dt: number, elapsed: number, cameraPos?: THREE.Vector3, playerPos?: THREE.Vector3, _playerVel?: THREE.Vector3): void {
    if (this.stylizedGrass) {
      if (playerPos) {
        this.stylizedGrass.setPlayerPosition(playerPos);
      }
      this.stylizedGrass.update(elapsed);
    }

    // Distance-based culling cho hệ sinh thái Suối Tiên (nước, cá, ếch, đá, bèo) khi ở xa
    if (playerPos) {
      const distToStream = Math.hypot(
        playerPos.x - ScenicStreamSystem.FIELD_CENTER_X,
        playerPos.z - ScenicStreamSystem.FIELD_CENTER_Z
      );
      const isStreamNear = distToStream < 68;
      this.streamLocalGroup.visible = isStreamNear;
      if (!isStreamNear) return;
    }

    if (this.waterMaterial) {
      this.waterMaterial.uniforms.uTime.value = elapsed;
      if (cameraPos) {
        this.waterMaterial.uniforms.uCameraPos.value.copy(cameraPos);
      }
    }

    if (this.ripplesMesh) {
      const dummy = ScenicStreamSystem.dummyObj;
      for (let i = 0; i < this.rippleItems.length; i++) {
        const r = this.rippleItems[i];
        const pulse = (Math.sin(elapsed * 1.8 + r.phase) * 0.5 + 0.5);
        const curScale = r.scale * (0.85 + pulse * 0.28);
        dummy.position.set(r.x, r.y, r.z);
        dummy.scale.set(curScale, 1, curScale);
        dummy.updateMatrix();
        this.ripplesMesh.setMatrixAt(i, dummy.matrix);
      }
      this.ripplesMesh.instanceMatrix.needsUpdate = true;
    }

    this.lilyPadsGroup.children.forEach((pad, idx) => {
      pad.position.y = ScenicStreamSystem.WATER_Y + 0.024 + Math.sin(elapsed * 1.6 + idx * 0.7) * 0.003;
      pad.rotation.y += Math.sin(elapsed * 0.5 + idx) * 0.0006;
    });

    this.fishItems.forEach((f, idx) => {
      f.angle += dt * f.speed;
      const fx = f.center.x + Math.cos(f.angle) * f.pathRadius;
      const fz = f.center.z + Math.sin(f.angle * 1.2) * (f.pathRadius * 0.65);
      const fy = f.yBase + Math.sin(elapsed * 2.2 + idx) * 0.015;

      f.mesh.position.set(fx, fy, fz);
      const nextX = f.center.x + Math.cos(f.angle + 0.05) * f.pathRadius;
      const nextZ = f.center.z + Math.sin((f.angle + 0.05) * 1.2) * (f.pathRadius * 0.65);
      f.mesh.lookAt(nextX, fy, nextZ);

      const tail = f.mesh.getObjectByName('fish_tail');
      if (tail) {
        tail.rotation.y = Math.sin(elapsed * 8.5 + idx * 1.5) * 0.35;
      }
    });

    if (this.frogBodyMesh) {
      const breath = 1.0 + Math.sin(elapsed * 2.8) * 0.024;
      this.frogBodyMesh.scale.set(1.0 * breath, 0.75 * breath, 1.25);
    }
    if (this.frogHeadMesh) {
      this.frogHeadMesh.rotation.y = Math.sin(elapsed * 0.6) * 0.06;
    }
  }

  public dispose(): void {
    if (this.stylizedGrass) {
      this.stylizedGrass.dispose();
      this.stylizedGrass = null;
    }
    if (this.grassSamplingGeometry) {
      this.grassSamplingGeometry.dispose();
      this.grassSamplingGeometry = null;
    }
    if (this.waterMesh) {
      this.waterMesh.geometry.dispose();
      this.waterMaterial?.dispose();
    }
    ScenicStreamSystem.instance = null;
  }
}
