import * as THREE from 'three';

export class ProceduralTextures {
  private static configureRepeatTex(
    canvas: HTMLCanvasElement,
    repeatX = 1,
    repeatY = 1,
    isColor = true
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // 1. Texture Ngói Lưu Ly Cổ Kính Trầm Mặc (Albedo + Bump + Roughness)
  public static createGlazedRoofTextures(): {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const c = document.createElement('canvas');
    const b = document.createElement('canvas');
    const r = document.createElement('canvas');
    c.width = b.width = r.width = 512;
    c.height = b.height = r.height = 512;
    const ctx = c.getContext('2d')!;
    const btx = b.getContext('2d')!;
    const rtx = r.getContext('2d')!;

    ctx.fillStyle = '#1c2d2e';
    ctx.fillRect(0, 0, 512, 512);
    btx.fillStyle = '#606060';
    btx.fillRect(0, 0, 512, 512);
    rtx.fillStyle = '#989898';
    rtx.fillRect(0, 0, 512, 512);

    const cols = 18;
    const colW = 512 / cols;
    for (let i = 0; i < cols; i++) {
      const x = i * colW;
      const g = ctx.createLinearGradient(x, 0, x + colW, 0);
      g.addColorStop(0.0, '#111d1e');
      g.addColorStop(0.18, '#1e383a');
      g.addColorStop(0.48, '#2b4d4f');
      g.addColorStop(0.72, '#213b3d');
      g.addColorStop(0.95, '#121f20');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, colW, 512);

      const bg = btx.createLinearGradient(x, 0, x + colW, 0);
      bg.addColorStop(0.0, '#101010');
      bg.addColorStop(0.5, '#f0f0f0');
      bg.addColorStop(1.0, '#101010');
      btx.fillStyle = bg;
      btx.fillRect(x, 0, colW, 512);

      // Sống ngói men gốm mượt hơn rãnh ngói
      const rg = rtx.createLinearGradient(x, 0, x + colW, 0);
      rg.addColorStop(0.0, '#dcdcdc');
      rg.addColorStop(0.5, '#7c7c7c');
      rg.addColorStop(1.0, '#dcdcdc');
      rtx.fillStyle = rg;
      rtx.fillRect(x, 0, colW, 512);
    }

    const rows = 14;
    const rowH = 512 / rows;
    for (let row = 0; row < rows; row++) {
      const y = row * rowH;
      ctx.fillStyle = 'rgba(10, 16, 17, 0.72)';
      ctx.fillRect(0, y, 512, 4);
      ctx.fillStyle = 'rgba(46, 68, 42, 0.36)';
      ctx.fillRect(0, y + 4, 512, 3);
      ctx.fillStyle = 'rgba(130, 185, 175, 0.14)';
      ctx.fillRect(0, y + 6, 512, 2);

      btx.fillStyle = '#080808';
      btx.fillRect(0, y, 512, 5);
      btx.fillStyle = '#d0d0d0';
      btx.fillRect(0, y + 5, 512, 2);

      rtx.fillStyle = '#e8e8e8';
      rtx.fillRect(0, y, 512, 6);
    }

    // Đốm chấm phong trần & rêu mốc ngói cổ
    for (let i = 0; i < 180; i++) {
      const px = Math.random() * 512;
      const py = Math.random() * 512;
      const pr = 1 + Math.random() * 3;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 52, 40, 0.30)' : 'rgba(12, 20, 22, 0.34)';
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      rtx.fillStyle = 'rgba(235,235,235,0.45)';
      rtx.beginPath(); rtx.arc(px, py, pr, 0, Math.PI * 2); rtx.fill();
    }

    return {
      map: this.configureRepeatTex(c, 1, 1, true),
      bumpMap: this.configureRepeatTex(b, 1, 1, false),
      roughnessMap: this.configureRepeatTex(r, 1, 1, false)
    };
  }

  // 2. Texture Đá Lát Bậc Thềm & Sân Cổ Thạch (Albedo + Bump + Roughness)
  public static createMarbleCourtyardTextures(): {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const c = document.createElement('canvas');
    const b = document.createElement('canvas');
    const r = document.createElement('canvas');
    c.width = b.width = r.width = 512;
    c.height = b.height = r.height = 512;
    const ctx = c.getContext('2d')!;
    const btx = b.getContext('2d')!;
    const rtx = r.getContext('2d')!;

    ctx.fillStyle = '#928d82';
    ctx.fillRect(0, 0, 512, 512);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, 512, 512);
    rtx.fillStyle = '#d4d4d4';
    rtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(65,61,55,0.20)' : (i % 2 === 0 ? 'rgba(168,162,150,0.16)' : 'rgba(52,72,46,0.14)');
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 24, 0, Math.PI * 2);
      ctx.fill();
    }

    const tile = 128;
    for (let x = 0; x < 512; x += tile) {
      for (let y = 0; y < 512; y += tile) {
        ctx.strokeStyle = '#524d44';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);

        btx.strokeStyle = '#222222';
        btx.lineWidth = 5;
        btx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);

        rtx.strokeStyle = '#f4f4f4';
        rtx.lineWidth = 6;
        rtx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);

        ctx.strokeStyle = 'rgba(52, 78, 42, 0.44)';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(x + 1, y + 1, tile - 2, tile - 2);

        ctx.strokeStyle = 'rgba(125, 118, 105, 0.34)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x + 16, y + 16, tile - 32, tile - 32);
        ctx.beginPath();
        ctx.arc(x + tile * 0.5, y + tile * 0.5, 20, 0, Math.PI * 2);
        ctx.stroke();

        btx.strokeStyle = '#555555';
        btx.lineWidth = 1.6;
        btx.beginPath();
        btx.arc(x + tile * 0.5, y + tile * 0.5, 20, 0, Math.PI * 2);
        btx.stroke();
      }
    }

    return {
      map: this.configureRepeatTex(c, 1, 1, true),
      bumpMap: this.configureRepeatTex(b, 1, 1, false),
      roughnessMap: this.configureRepeatTex(r, 1, 1, false)
    };
  }

  // 3. Texture Gỗ Cột Trầm Hương Chu Sa (Albedo + Bump + Roughness) & Cửa Sổ Giấy Dầu
  public static createCrimsonWoodAndLatticeTextures(): {
    crimsonMap: THREE.CanvasTexture;
    crimsonBumpMap: THREE.CanvasTexture;
    crimsonRoughnessMap: THREE.CanvasTexture;
    latticeMap: THREE.CanvasTexture;
  } {
    const c = document.createElement('canvas');
    const b = document.createElement('canvas');
    const r = document.createElement('canvas');
    c.width = b.width = r.width = 256;
    c.height = b.height = r.height = 256;
    const ctx = c.getContext('2d')!;
    const btx = b.getContext('2d')!;
    const rtx = r.getContext('2d')!;

    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, '#361614');
    g.addColorStop(0.35, '#471e1b');
    g.addColorStop(0.65, '#522420');
    g.addColorStop(1, '#301311');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, 256, 256);
    rtx.fillStyle = '#b4b4b4';
    rtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 64; i++) {
      const x = (i / 64) * 256 + (Math.random() - 0.5) * 3;
      const w = 1.2 + Math.random() * 2.2;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(20, 6, 6, 0.30)' : 'rgba(92, 42, 34, 0.14)';
      ctx.fillRect(x, 0, w, 256);

      btx.fillStyle = i % 2 === 0 ? '#5c5c5c' : '#a4a4a4';
      btx.fillRect(x, 0, w, 256);

      rtx.fillStyle = i % 2 === 0 ? '#9c9c9c' : '#c6c6c6';
      rtx.fillRect(x, 0, w, 256);
    }

    for (let k = 0; k < 6; k++) {
      const kx = 24 + Math.random() * 208;
      const ky = 30 + Math.random() * 196;
      ctx.strokeStyle = 'rgba(22, 8, 8, 0.36)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(kx, ky, 4, 14, 0, 0, Math.PI * 2); ctx.stroke();

      btx.strokeStyle = '#3c3c3c';
      btx.lineWidth = 1.5;
      btx.beginPath(); btx.ellipse(kx, ky, 4, 14, 0, 0, Math.PI * 2); btx.stroke();
    }

    const baseDirt = ctx.createLinearGradient(0, 210, 0, 256);
    baseDirt.addColorStop(0, 'rgba(18, 10, 8, 0)');
    baseDirt.addColorStop(1, 'rgba(18, 10, 8, 0.42)');
    ctx.fillStyle = baseDirt;
    ctx.fillRect(0, 210, 256, 46);

    const dirtRough = rtx.createLinearGradient(0, 210, 0, 256);
    dirtRough.addColorStop(0, 'rgba(220,220,220,0)');
    dirtRough.addColorStop(1, 'rgba(235,235,235,0.6)');
    rtx.fillStyle = dirtRough;
    rtx.fillRect(0, 210, 256, 46);

    ctx.fillStyle = '#8b6a2c';
    ctx.fillRect(0, 10, 256, 10);
    ctx.fillRect(0, 236, 256, 10);
    btx.fillStyle = '#d4d4d4';
    btx.fillRect(0, 10, 256, 10);
    btx.fillRect(0, 236, 256, 10);

    const wCanv = document.createElement('canvas');
    wCanv.width = 256; wCanv.height = 256;
    const wtx = wCanv.getContext('2d')!;
    const wg = wtx.createRadialGradient(128, 128, 15, 128, 128, 150);
    wg.addColorStop(0, '#f5e193');
    wg.addColorStop(0.55, '#d98a26');
    wg.addColorStop(0.85, '#964710');
    wg.addColorStop(1, '#3b1806');
    wtx.fillStyle = wg;
    wtx.fillRect(0, 0, 256, 256);

    wtx.strokeStyle = '#281106';
    wtx.lineWidth = 10;
    wtx.strokeRect(6, 6, 244, 244);
    wtx.lineWidth = 4;
    for (let i = 32; i < 256; i += 32) {
      wtx.beginPath();
      wtx.moveTo(i, 0); wtx.lineTo(i, 256);
      wtx.moveTo(0, i); wtx.lineTo(256, i);
      wtx.stroke();
    }
    wtx.lineWidth = 6;
    wtx.strokeRect(48, 48, 160, 160);

    return {
      crimsonMap: this.configureRepeatTex(c, 1, 1, true),
      crimsonBumpMap: this.configureRepeatTex(b, 1, 1, false),
      crimsonRoughnessMap: this.configureRepeatTex(r, 1, 1, false),
      latticeMap: this.configureRepeatTex(wCanv, 1, 1, true)
    };
  }

  // 4. Texture Vệt Kiếm Khí Cầu Vồng (Rainbow Sword Wake Trail)
  public static createRainbowTrailTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d')!;
    for (let y = 0; y < 64; y++) {
      const ny = y / 63;
      let r = 34, g = 211, b = 238;
      if (ny >= 0.35 && ny < 0.55) { r = 255; g = 250; b = 255; }
      else if (ny >= 0.55 && ny < 0.82) { r = 244; g = 114; b = 182; }
      else if (ny >= 0.82) { r = 253; g = 224; b = 71; }
      const edgeFade = Math.sin(ny * Math.PI);
      const hGrad = ctx.createLinearGradient(0, y, 256, y);
      hGrad.addColorStop(0, `rgba(${r},${g},${b},0)`);
      hGrad.addColorStop(0.65, `rgba(${r},${g},${b},${(0.58 * edgeFade).toFixed(2)})`);
      hGrad.addColorStop(1, `rgba(${r},${g},${b},${(0.95 * edgeFade).toFixed(2)})`);
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, y, 256, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 5. Texture Bầu Trời Khí Quyển Tiên Cảnh
  public static buildSkyTextureForMood(mood: 'day' | 'sunset' | 'night'): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 80, 512);

    if (mood === 'sunset') {
      grad.addColorStop(0.0, '#1c162e');
      grad.addColorStop(0.28, '#4a2544');
      grad.addColorStop(0.58, '#b85444');
      grad.addColorStop(0.82, '#e89456');
      grad.addColorStop(1.0, '#f8d288');
    } else if (mood === 'night') {
      grad.addColorStop(0.0, '#030612');
      grad.addColorStop(0.35, '#081429');
      grad.addColorStop(0.70, '#10243e');
      grad.addColorStop(1.0, '#1a3354');
    } else {
      grad.addColorStop(0.0, '#36728f');
      grad.addColorStop(0.35, '#6da8c2');
      grad.addColorStop(0.68, '#b8dce8');
      grad.addColorStop(0.88, '#f3ebd4');
      grad.addColorStop(1.0, '#e5d1b3');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    if (mood === 'night') {
      for (let i = 0; i < 320; i++) {
        ctx.fillStyle = i % 4 === 0 ? '#bae6fd' : '#ffffff';
        const sz = Math.random() * 2.2;
        ctx.fillRect(Math.random() * 512, Math.random() * 380, sz, sz);
      }
    }

    const sun = ctx.createRadialGradient(160, 200, 10, 160, 200, 200);
    if (mood === 'sunset') {
      sun.addColorStop(0, 'rgba(255, 245, 200, 0.95)');
      sun.addColorStop(0.42, 'rgba(244, 114, 182, 0.45)');
      sun.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else if (mood === 'night') {
      sun.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
      sun.addColorStop(0.35, 'rgba(56, 189, 248, 0.20)');
      sun.addColorStop(1, 'rgba(15, 23, 42, 0)');
    } else {
      sun.addColorStop(0, 'rgba(255, 253, 240, 0.92)');
      sun.addColorStop(0.38, 'rgba(254, 240, 195, 0.38)');
      sun.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, 512, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 6. Texture Biển Mây Tiên Cảnh
  public static createCloudSeaTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#f0f6fa';
    ctx.fillRect(0, 0, 512, 512);

    for (let k = 0; k < 100; k++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 40 + Math.random() * 70;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      if (k % 3 === 0) {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
        grad.addColorStop(0.5, 'rgba(240, 248, 255, 0.25)');
        grad.addColorStop(1, 'rgba(240, 248, 255, 0)');
      } else {
        grad.addColorStop(0, 'rgba(215, 232, 245, 0.35)');
        grad.addColorStop(0.6, 'rgba(225, 238, 248, 0.18)');
        grad.addColorStop(1, 'rgba(240, 248, 255, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

      const wrapX = x > 256 ? x - 512 : x + 512;
      const wrapY = y > 256 ? y - 512 : y + 512;
      ctx.beginPath(); ctx.arc(wrapX, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, wrapY, r, 0, Math.PI * 2); ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // 7. Environment CubeMap PMREM cho phản chiếu ngọc bích, vàng và lưu ly
  public static generateJadePalaceEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture | null {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileCubemapShader();
      const envScene = new THREE.Scene();

      const skyGeo = new THREE.SphereGeometry(50, 16, 12);
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx = c.getContext('2d')!;
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.0, '#2d5d74');
      g.addColorStop(0.48, '#a2cbda');
      g.addColorStop(0.65, '#ded6c1');
      g.addColorStop(1.0, '#38434b');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(90, 72, 24, 0, Math.PI * 2);
      ctx.fill();

      const skyTex = new THREE.CanvasTexture(c);
      skyTex.colorSpace = THREE.SRGBColorSpace;
      const envSky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }));
      envScene.add(envSky);
      const rt = pmrem.fromScene(envScene, 0.04);
      skyTex.dispose();
      skyGeo.dispose();
      pmrem.dispose();
      return rt.texture;
    } catch {
      return null;
    }
  }
}
