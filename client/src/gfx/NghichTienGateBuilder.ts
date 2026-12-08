import * as THREE from 'three';
import { IslandDef } from '../data/archipelagoData.js';
import { ArchitectureBuilder } from './ArchitectureBuilder.js';
import { AssetTextureLibrary } from './AssetTextureLibrary.js';
import { ProceduralTextures } from './ProceduralTextures.js';
import { IslandBuilder } from './IslandBuilder.js';
import { ProceduralTerrainAdapter } from './ProceduralTerrainAdapter.js';

export class NghichTienGateBuilder {
  public static portalUniforms = { uTime: { value: 0 } };
  private static cloudSprites: Array<{ sprite: THREE.Sprite; angle: number; radius: number; speed: number }> = [];

  // ==========================================
  // 1. TẠO TEXTURES ĐẶC THÙ CHO SÂN THÁI CỰC & CỬA SỔ
  // ==========================================
  private static createCourtyardTexture(): {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const size = 512;
    const canvas = document.createElement('canvas');
    const bump = document.createElement('canvas');
    const rough = document.createElement('canvas');
    canvas.width = bump.width = rough.width = size;
    canvas.height = bump.height = rough.height = size;
    const ctx = canvas.getContext('2d')!;
    const btx = bump.getContext('2d')!;
    const rtx = rough.getContext('2d')!;

    ctx.fillStyle = '#7a7e80';
    ctx.fillRect(0, 0, size, size);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, size, size);
    rtx.fillStyle = '#d8d8d8';
    rtx.fillRect(0, 0, size, size);

    // Vân phong hóa đá & mảng rêu mờ
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rad = 8 + Math.random() * 24;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, rad);
      grad.addColorStop(0, i % 3 === 0 ? 'rgba(68, 86, 56, 0.32)' : 'rgba(92, 96, 98, 0.25)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }

    const cx = size / 2, cy = size / 2;

    // Lưới gạch đá cổ
    ctx.strokeStyle = 'rgba(42, 46, 48, 0.42)';
    ctx.lineWidth = 1.5;
    btx.strokeStyle = '#303030';
    btx.lineWidth = 2;
    rtx.strokeStyle = '#f2f2f2';
    rtx.lineWidth = 2.5;
    for (let i = 0; i < size; i += 24) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
      btx.beginPath(); btx.moveTo(i, 0); btx.lineTo(i, size); btx.stroke();
      btx.beginPath(); btx.moveTo(0, i); btx.lineTo(size, i); btx.stroke();
      rtx.beginPath(); rtx.moveTo(i, 0); rtx.lineTo(i, size); rtx.stroke();
      rtx.beginPath(); rtx.moveTo(0, i); rtx.lineTo(size, i); rtx.stroke();
    }

    // Các vòng đồng tâm Bát Quái Hoàng Kim
    ctx.strokeStyle = 'rgba(156, 134, 88, 0.72)';
    [142, 132, 112, 87].forEach((r, idx) => {
      ctx.lineWidth = idx % 2 === 0 ? 3 : 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

      btx.strokeStyle = '#c8c8c8';
      btx.lineWidth = idx % 2 === 0 ? 3 : 1.5;
      btx.beginPath(); btx.arc(cx, cy, r, 0, Math.PI * 2); btx.stroke();
    });

    // 8 Vạch quẻ Bát Quái
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(150, 128, 84, 0.65)';
      ctx.fillRect(-9, -126, 18, 2);
      ctx.fillRect(-9, -121, 18, 2);
      ctx.fillRect(-9, -116, 18, 2);
      ctx.restore();
    }

    // Đồ hình Âm Dương Thái Cực
    const R = 77;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(172, 174, 168, 0.82)';
    ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2); ctx.fill();
    ctx.fillStyle = 'rgba(66, 74, 82, 0.85)';
    ctx.beginPath(); ctx.arc(0, 0, R, Math.PI / 2, Math.PI * 1.5); ctx.fill();
    ctx.fillStyle = 'rgba(172, 174, 168, 0.82)';
    ctx.beginPath(); ctx.arc(0, -R / 2, R / 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(66, 74, 82, 0.85)';
    ctx.beginPath(); ctx.arc(0, R / 2, R / 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(66, 74, 82, 0.9)';
    ctx.beginPath(); ctx.arc(0, -R / 2, R / 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(172, 174, 168, 0.9)';
    ctx.beginPath(); ctx.arc(0, R / 2, R / 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(bump);
    bumpMap.colorSpace = THREE.NoColorSpace;
    const roughnessMap = new THREE.CanvasTexture(rough);
    roughnessMap.colorSpace = THREE.NoColorSpace;
    return { map, bumpMap, roughnessMap };
  }

  private static createCloudTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
    g.addColorStop(0, 'rgba(235, 240, 244, 0.42)');
    g.addColorStop(0.5, 'rgba(215, 224, 232, 0.16)');
    g.addColorStop(1, 'rgba(215, 224, 232, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // ==========================================
  // 2. DỰNG HÒN ĐẢO NGHỊCH TIÊN SƠN MÔN HOÀN CHỈNH
  // ==========================================
  public static buildNghichTienIsland(
    chunkGroup: THREE.Group,
    isl: IslandDef
  ): void {
    const islandGroup = new THREE.Group();
    islandGroup.name = 'nghichTienIsland';
    islandGroup.position.set(isl.x, isl.y, isl.z);
    chunkGroup.add(islandGroup);

    // Tái sử dụng bộ texture PBR đã cache từ AssetTextureLibrary & ProceduralTextures
    const rockPair = AssetTextureLibrary.createDaLon();
    const stoneMat = ProceduralTerrainAdapter.enhanceLivingTerrainMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xc2c6cc,
        map: rockPair.map,
        bumpMap: rockPair.bumpMap,
        roughnessMap: rockPair.roughnessMap,
        bumpScale: 0.06,
        roughness: 0.92,
        metalness: 0.02
      }),
      'islandCliff'
    );

    const carvedStonePair = AssetTextureLibrary.createLanCanDa();
    const carvedStoneMat = new THREE.MeshStandardMaterial({
      color: 0xd4d6d0,
      map: carvedStonePair.map,
      bumpMap: carvedStonePair.bumpMap,
      bumpScale: 0.045,
      roughness: 0.88,
      metalness: 0.02
    });

    const woodPair = AssetTextureLibrary.createGoCo();
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0xe2d0be,
      map: woodPair.map,
      bumpMap: woodPair.bumpMap,
      roughnessMap: woodPair.roughnessMap,
      bumpScale: 0.04,
      roughness: 0.74,
      metalness: 0.03
    });

    const bronzePair = AssetTextureLibrary.createDongCo();
    const agedBronzeMat = new THREE.MeshStandardMaterial({
      color: 0xf2dfc2,
      map: bronzePair.map,
      bumpMap: bronzePair.bumpMap,
      roughnessMap: bronzePair.roughnessMap,
      bumpScale: 0.035,
      roughness: 0.42,
      metalness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });

    const roofPair = ProceduralTextures.createGlazedRoofTextures();
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xc8d2d4,
      map: roofPair.map,
      bumpMap: roofPair.bumpMap,
      roughnessMap: roofPair.roughnessMap,
      bumpScale: 0.05,
      roughness: 0.58,
      metalness: 0.04
    });

    const courtyardPair = this.createCourtyardTexture();
    const courtyardMat = new THREE.MeshStandardMaterial({
      map: courtyardPair.map,
      bumpMap: courtyardPair.bumpMap,
      roughnessMap: courtyardPair.roughnessMap,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.02
    });

    const foliagePair = AssetTextureLibrary.createLaCayPair();
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x90b484,
      map: foliagePair.map,
      bumpMap: foliagePair.bumpMap,
      bumpScale: 0.03,
      roughness: 0.90,
      metalness: 0.01,
      flatShading: true
    });

    // Tái sử dụng Geometry đá cuội bo tròn tự nhiên (thay thế khối đa diện góc cạnh thô)
    const boulderGeoCache = new THREE.IcosahedronGeometry(1.0, 2);
    {
      const bPos = boulderGeoCache.attributes.position;
      for (let i = 0; i < bPos.count; i++) {
        const bx = bPos.getX(i);
        const by = bPos.getY(i);
        const bz = bPos.getZ(i);
        const disp = 1.0 + ProceduralTerrainAdapter.sampleRoundedRockFbm3D(bx * 1.4, by * 1.4, bz * 1.4, 4.7) * 0.16;
        bPos.setXYZ(i, bx * disp, by * disp, bz * disp);
      }
      boulderGeoCache.computeVertexNormals();
    }
    const createBoulder = (radius: number, scaleY = 1): THREE.Mesh => {
      const m = new THREE.Mesh(boulderGeoCache, stoneMat);
      m.scale.set(radius, radius * scaleY, radius * 0.92);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    // 1. THÂN ĐÁ ĐẢO NÓN NGƯỢC BO TRÒN (Rounded Inverted Bell Rock Base)
    const gateRockDef: IslandDef = {
      ...isl,
      r: 17.6,
      depth: 22.5,
      paved: true,
      asymX: 1.03,
      asymZ: 0.97,
      rot: 0.05
    };
    const { rockGeo: gateRockGeo, topGeo: gateTopDispose } = IslandBuilder.createOrganicFloatingIslandGeometries(gateRockDef);
    gateTopDispose.dispose();
    gateRockGeo.translate(0, -0.78, 0);
    const mainRock = new THREE.Mesh(gateRockGeo, stoneMat);
    mainRock.receiveShadow = true;
    mainRock.castShadow = true;
    islandGroup.add(mainRock);

    // Các khối đá bo tròn phân tầng dịu nhẹ ở nửa dưới tạo dáng tự nhiên không góc nhọn
    const lowerCragSpecs: [number, number, number, number, number][] = [
      [-9.2, -12.8, -5.0, 2.7, 1.15], [-6.0, -15.4, 6.4, 2.5, 1.2],
      [9.6, -13.4, -2.5, 2.6, 1.15], [6.0, -16.2, 7.2, 2.3, 1.15]
    ];
    lowerCragSpecs.forEach(([x, y, z, radius, sy], idx) => {
      const crag = createBoulder(radius, sy);
      crag.position.set(x, y, z);
      crag.rotation.set(idx * 0.5, idx * 1.2, idx * 0.4);
      islandGroup.add(crag);
    });

    // 2. MẶT SÂN THÁI CỰC & VIỀN ĐÁ KÍN (Cao độ mặt sàn y = -3.22m chuẩn xác khớp với Cầu 6)
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(16.2, 16.8, 1.2, 8), courtyardMat);
    platform.position.y = -0.32;
    platform.rotation.y = Math.PI / 8;
    platform.receiveShadow = true;
    platform.userData.isWalkableGround = true;
    islandGroup.add(platform);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(16.6, 17.3, 0.7, 8), carvedStoneMat);
    rim.position.y = -0.72;
    rim.rotation.y = Math.PI / 8;
    rim.receiveShadow = true;
    rim.userData.isWalkableGround = true;
    islandGroup.add(rim);

    // 4 Cây Tùng Cổ Thụ nhiều tầng tán
    const createAncientPine = (x: number, y: number, z: number, scale = 1) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 3.0, 7), woodMat);
      trunk.position.y = 1.4;
      trunk.rotation.z = (Math.random() - 0.5) * 0.32;
      trunk.castShadow = true;
      tree.add(trunk);

      const layers = [
        { y: 2.35, ox: -0.35, oz: 0.2,  r: 1.45, sy: 0.45 },
        { y: 2.55, ox: 0.45,  oz: -0.25, r: 1.15, sy: 0.42 },
        { y: 3.05, ox: -0.15, oz: 0.1,  r: 1.15, sy: 0.46 },
        { y: 3.6,  ox: 0.1,   oz: -0.1, r: 0.78, sy: 0.5  }
      ];
      layers.forEach(l => {
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(l.r, 1), foliageMat);
        crown.scale.set(1.22, l.sy, 1.15);
        crown.position.set(trunk.rotation.z * -1.1 + l.ox, l.y, l.oz);
        crown.rotation.y = Math.random() * Math.PI;
        crown.castShadow = true;
        crown.receiveShadow = true;
        crown.userData.isCameraCollider = false;
        crown.userData.isPlayerObstacle = false;
        tree.add(crown);
      });
      tree.position.set(x, y, z);
      tree.scale.setScalar(scale);
      islandGroup.add(tree);
    };

    createAncientPine(-14.2, -0.35, -5.5, 1.15);
    createAncientPine(14.5, -0.45, -4.8, 1.05);
    createAncientPine(-13.8, -0.5, 6.2, 0.9);
    createAncientPine(13.6, -0.45, 7.0, 0.95);

    // ==========================================
    // 3. KIẾN TRÚC: CỔNG CHÍNH, 2 LẦU CÁC & 4 THẠCH ĐĂNG
    // ==========================================
    const createHipRoof = (width: number, depth: number, height: number): THREE.Group => {
      const group = new THREE.Group();

      const soffit = new THREE.Mesh(new THREE.BoxGeometry(width * 0.95, 0.20, depth * 0.95), woodMat);
      soffit.position.y = -0.105; // Mặt trên (-0.005) nằm ngay dưới đáy mái (0.0) không giao cắt đồng phẳng
      group.add(soffit);

      const topW = Math.max(0.4, width - depth * 0.65);
      const topD = 0.26;
      const hw = width / 2, hd = depth / 2;
      const htw = topW / 2, htd = topD / 2;

      const vertices = new Float32Array([
        -hw, 0,  hd,   hw, 0,  hd,   hw, 0, -hd,  -hw, 0, -hd,
        -htw, height, htd,  htw, height, htd,  htw, height, -htd,  -htw, height, -htd
      ]);
      const indices = [
        0,1,5, 0,5,4,
        1,2,6, 1,6,5,
        2,3,7, 2,7,6,
        3,0,4, 3,4,7,
        4,5,6, 4,6,7,
        0,3,2, 0,2,1
      ];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const uvs = new Float32Array([
        0,0, 1,0, 1,1, 0,1,
        0.2,0.8, 0.8,0.8, 0.8,0.2, 0.2,0.2
      ]);
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

      const roofMesh = new THREE.Mesh(geo, roofMat);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      group.add(roofMesh);

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.15, 0.22, 0.3), agedBronzeMat);
      ridge.position.y = height + 0.06;
      group.add(ridge);

      [-htw, htw].forEach(rx => {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, 0.36), agedBronzeMat);
        cap.position.set(rx, height + 0.18, 0);
        group.add(cap);
      });

      [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]].forEach(([cx, cz]) => {
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.42), agedBronzeMat);
        tip.position.set(cx * 0.98, 0.1, cz * 0.98);
        tip.rotation.y = Math.atan2(cx, cz);
        tip.rotation.x = -0.35;
        group.add(tip);
      });

      return group;
    };

    // --- CỔNG CHÍNH NGHỊCH TIÊN SƠN MÔN (Đặt tại z = -7.8 relative, tức z = 48.2 world) ---
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0.28, -6.2);
    gateGroup.scale.setScalar(0.75);
    islandGroup.add(gateGroup);

    const gateBase = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.45, 2.2), carvedStoneMat);
    gateBase.position.set(0, 0.228, 0); // Đáy 0.003m tách khỏi mặt sân platform để tránh Z-fighting
    gateBase.receiveShadow = true;
    gateBase.userData.isWalkableGround = true;
    gateGroup.add(gateBase);

    [-5.2, -2.4, 2.4, 5.2].forEach((px, idx) => {
      const h = (idx === 1 || idx === 2) ? 7.2 : 5.8;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 1.1), carvedStoneMat);
      plinth.position.set(px, 0.805, 0); // Đáy 0.455m tách 2mm trên mặt gateBase (0.453m)
      gateGroup.add(plinth);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, h, 12), carvedStoneMat);
      col.position.set(px, h / 2 + 1.158, 0); // Tách trên bệ plinth
      col.castShadow = true;
      gateGroup.add(col);
    });

    const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.65, 1.15), woodMat);
    lowerBeam.position.set(0, 6.1, 0);
    lowerBeam.castShadow = true;
    gateGroup.add(lowerBeam);

    const upperNeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.4, 1.5), woodMat);
    upperNeck.position.set(0, 7.0, 0);
    gateGroup.add(upperNeck);

    const centerRoof1 = createHipRoof(7.2, 3.4, 1.65);
    centerRoof1.position.set(0, 7.45, 0);
    gateGroup.add(centerRoof1);

    const neck2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 1.3), woodMat);
    neck2.position.set(0, 8.95, 0);
    gateGroup.add(neck2);

    const centerRoof2 = createHipRoof(5.4, 2.6, 1.5);
    centerRoof2.position.set(0, 9.2, 0);
    gateGroup.add(centerRoof2);

    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), agedBronzeMat);
    crest.position.set(0, 11.05, 0);
    gateGroup.add(crest);

    [-3.95, 3.95].forEach(sx => {
      const sideRoof = createHipRoof(3.5, 2.5, 1.25);
      sideRoof.position.set(sx, 6.25, 0);
      gateGroup.add(sideRoof);
    });

    const portalFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 5.55, 0.62), carvedStoneMat);
    portalFrameL.position.set(-2.02, 3.225, 0);
    gateGroup.add(portalFrameL);
    const portalFrameR = portalFrameL.clone();
    portalFrameR.position.x = 2.02;
    gateGroup.add(portalFrameR);

    // Cổng Năng Lượng Linh Khí Xoáy (Swirling Qi Portal)
    const portalMat = new THREE.ShaderMaterial({
      uniforms: this.portalUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float a = atan(p.y, p.x);
          float swirl = sin(a * 3.0 + r * 6.0 - uTime * 1.4) * 0.5 + 0.5;
          float ring = smoothstep(0.98, 0.2, r);
          float core = exp(-r * 2.5);
          vec3 colOuter = vec3(0.28, 0.52, 0.62);
          vec3 colInner = vec3(0.76, 0.92, 0.94);
          vec3 color = mix(colOuter, colInner, swirl * 0.45 + core * 0.65);
          gl_FragColor = vec4(color, ring * (0.62 + swirl * 0.25));
        }
      `
    });

    const portalMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 5.5), portalMat);
    portalMesh.position.set(0, 3.1, 0);
    portalMesh.renderOrder = 2;
    portalMesh.userData.isCameraCollider = false; // Không cản camera xoay
    portalMesh.userData.isPlayerObstacle = false;
    gateGroup.add(portalMesh);

    const portalLight = new THREE.PointLight(0x7cc4d4, 2.0, 16);
    portalLight.position.set(0, 3.5, 1.5);
    gateGroup.add(portalLight);

    // Đã bỏ 2 lầu các (Song Tuần Sơn Các) và bỏ toàn bộ vật cản tàng hình AABB trên đảo Sơn Môn

    // --- 4 CỘT ĐÈN ĐÁ CỔ LỤC GIÁC (Thay thế đèn hộp cũ bằng StoneLanternSystem instanced) ---
    const registerGateLantern = (lx: number, lz: number, rotY: number) => {
      ArchitectureBuilder.stoneLanternSpots.push({
        x: isl.x + lx,
        y: isl.y + 0.28,
        z: isl.z + lz,
        rotY,
        scale: 0.46
      });
    };

    registerGateLantern(-9.5, 3.6, Math.PI * 0.25);
    registerGateLantern(9.5, 3.6, -Math.PI * 0.25);
    registerGateLantern(-10.5, -1.2, Math.PI * 0.5);
    registerGateLantern(10.5, -1.2, -Math.PI * 0.5);

    // --- 4. GIỮ NGUYÊN TRẮC LINH THẠCH CỔ CHO CỐT TRUYỆN (BỎ BỤC ĐỨNG, ĐỨNG TRỰC TIẾP TRÊN NỀN) ---
    // (Trắc Linh Thạch cắm trực tiếp trên nền đá bên cạnh Chấp Sự Trần Mặc tại x = -5.5, z = 53.0)
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const sphereGeo = new THREE.SphereGeometry(1, 12, 12);

    const relZ_TLT = 53.0 - isl.z; // -3.0
    const jadePair = AssetTextureLibrary.createNgocBichPair();
    const jadeMat = new THREE.MeshStandardMaterial({
      map: jadePair.map,
      bumpMap: jadePair.bumpMap,
      bumpScale: 0.025,
      emissive: 0x059669,
      emissiveIntensity: 0.72,
      roughness: 0.24,
      metalness: 0.04
    });

    const mJadeStone = new THREE.Mesh(boxGeo, jadeMat);
    mJadeStone.scale.set(0.49, 1.65, 0.49);
    mJadeStone.rotation.set(0.05, 0.35, -0.05);
    mJadeStone.position.set(-4.2, 0.284 + 0.82, relZ_TLT);
    islandGroup.add(mJadeStone);

    const mJadeOrb = new THREE.Mesh(sphereGeo, jadeMat);
    mJadeOrb.scale.set(0.36, 0.36, 0.36);
    mJadeOrb.position.set(-4.2, 0.28 + 1.76, relZ_TLT);
    islandGroup.add(mJadeOrb);

    // --- 5. 12 CỤM MÂY SƯƠNG BỒNG BỀNH QUANH CHÂN ĐẢO (dùng chung 1 SpriteMaterial tối ưu GPU) ---
    const cloudTex = this.createCloudTexture();
    const sharedCloudSpriteMat = new THREE.SpriteMaterial({
      map: cloudTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65
    });
    this.cloudSprites = [];
    for (let i = 0; i < 12; i++) {
      const sprite = new THREE.Sprite(sharedCloudSpriteMat);
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
      const r = 14 + Math.random() * 24;
      sprite.position.set(Math.cos(a) * r, -11 - Math.random() * 8, Math.sin(a) * r);
      const s = 16 + Math.random() * 14;
      sprite.scale.set(s * 1.6, s * 0.75, 1);
      islandGroup.add(sprite);
      this.cloudSprites.push({ sprite, angle: a, radius: r, speed: 0.015 + Math.random() * 0.02 });
    }
  }

  public static update(dt: number, elapsed: number): void {
    // 1. Cập nhật shader thời gian xoáy của Cổng Tiên Giới
    this.portalUniforms.uTime.value = elapsed;

    // 2. Chuyển động xoay mây sương quanh chân đảo
    for (let i = 0; i < this.cloudSprites.length; i++) {
      const c = this.cloudSprites[i];
      c.angle += c.speed * dt * 0.5;
      c.sprite.position.x = Math.cos(c.angle) * c.radius;
      c.sprite.position.z = Math.sin(c.angle) * c.radius;
    }
  }
}
