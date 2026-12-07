import * as THREE from 'three';

export interface PBRTexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

/**
 * AssetTextureLibrary – Thư viện Texture Procedural PBR Tối Ưu & Tái Sử Dụng
 * Mọi texture dùng Canvas 2D (256x256 - 512x512), được cache và dùng chung
 * toàn scene để tiết kiệm GPU RAM và đạt chuẩn PBR (Albedo sRGB + Bump + Roughness).
 */
export class AssetTextureLibrary {
  private static cache = new Map<string, PBRTexturePair>();

  private static mkCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return [c, c.getContext('2d')!];
  }

  private static wrapTex(canvas: HTMLCanvasElement, repeat = 4, isColor = true): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  }

  private static wrapTexPair(
    key: string,
    colorCanvas: HTMLCanvasElement,
    bumpCanvas: HTMLCanvasElement,
    repeat = 4,
    roughnessCanvas?: HTMLCanvasElement
  ): PBRTexturePair {
    const pair: PBRTexturePair = {
      map: this.wrapTex(colorCanvas, repeat, true),
      bumpMap: this.wrapTex(bumpCanvas, repeat, false),
      roughnessMap: roughnessCanvas ? this.wrapTex(roughnessCanvas, repeat, false) : undefined
    };
    this.cache.set(key, pair);
    return pair;
  }

  /** Nhiễu giả tất định nhanh */
  private static noise(x: number, y: number, seed = 0): number {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.5) * 43758.5453;
    return n - Math.floor(n);
  }

  /** Nhiễu nội suy mượt tuần hoàn (Seamless Periodic Value Noise) - triệt tiêu hoàn toàn đường sọc và vết nối tile */
  private static periodicValueNoise(u: number, v: number, period: number, seed = 0): number {
    const x = u * period;
    const y = v * period;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const tx = x - x0;
    const ty = y - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);

    const wrap = (k: number) => ((k % period) + period) % period;
    const ix0 = wrap(x0);
    const iy0 = wrap(y0);
    const ix1 = wrap(x0 + 1);
    const iy1 = wrap(y0 + 1);

    const a = this.noise(ix0, iy0, seed);
    const b = this.noise(ix1, iy0, seed);
    const c = this.noise(ix0, iy1, seed);
    const d = this.noise(ix1, iy1, seed);
    const top = a + (b - a) * sx;
    const bot = c + (d - c) * sx;
    return top + (bot - top) * sy;
  }

  private static periodicFbm(u: number, v: number, basePeriod = 4, seed = 0): number {
    let total = 0;
    let amp = 0.5;
    let norm = 0;
    let period = basePeriod;
    for (let o = 0; o < 4; o++) {
      total += this.periodicValueNoise(u, v, period, seed + o * 31) * amp;
      norm += amp;
      period *= 2;
      amp *= 0.5;
    }
    return total / norm;
  }

  /** Vẽ hạt nhiễu tự nhiên lên albedo & tùy chọn roughness */
  private static addGrain(
    ctx: CanvasRenderingContext2D,
    size: number,
    alpha = 0.06,
    seed = 0,
    btx?: CanvasRenderingContext2D
  ): void {
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const v = this.noise(x, y, seed);
        const a = Math.floor(v * alpha * 255);
        ctx.fillStyle = v > 0.5 ? `rgba(255,255,255,${a / 255})` : `rgba(0,0,0,${a / 255})`;
        ctx.fillRect(x, y, 2, 2);
        if (btx) {
          const bv = Math.floor(112 + v * 32);
          btx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
          btx.fillRect(x, y, 2, 2);
        }
      }
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  A. TERRAIN TEXTURES – Địa Hình
  // ══════════════════════════════════════════════════════════════════════════

  /** Đá Lớn – Khối đá núi phong hóa, vết nứt sâu, rêu ẩm */
  public static createDaLon(): PBRTexturePair {
    const cached = this.cache.get('daLon');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);
    const [r, rtx] = this.mkCanvas(S);

    ctx.fillStyle = '#585d64';
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);
    rtx.fillStyle = '#dcdcdc'; // ~0.86 base roughness multiplier
    rtx.fillRect(0, 0, S, S);

    // Mảng lồi lõm địa chất
    for (let i = 0; i < 16; i++) {
      const rx = this.noise(i, 0, 1) * S;
      const ry = this.noise(i, 0, 2) * S;
      const rr = 16 + this.noise(i, 0, 3) * 34;
      const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, rr);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(104,110,118,0.28)' : 'rgba(42,46,52,0.28)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.fill();

      const bg = btx.createRadialGradient(rx, ry, 0, rx, ry, rr);
      bg.addColorStop(0, i % 2 === 0 ? 'rgba(205,205,205,0.35)' : 'rgba(55,55,55,0.35)');
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      btx.fillStyle = bg;
      btx.beginPath(); btx.arc(rx, ry, rr, 0, Math.PI * 2); btx.fill();
    }

    // Vết nứt sâu & rêu khe đá
    const cracks = [
      { x1: 26, y1: 12, x2: 86, y2: 74 }, { x1: 102, y1: 18, x2: 148, y2: 96 },
      { x1: 58, y1: 104, x2: 124, y2: 168 }, { x1: 152, y1: 48, x2: 204, y2: 132 },
      { x1: 178, y1: 146, x2: 234, y2: 224 }, { x1: 18, y1: 176, x2: 72, y2: 248 },
    ];
    cracks.forEach((cr, idx) => {
      ctx.strokeStyle = '#2d3136';
      ctx.lineWidth = 2 + (idx % 2);
      ctx.beginPath(); ctx.moveTo(cr.x1, cr.y1); ctx.lineTo(cr.x2, cr.y2); ctx.stroke();

      ctx.strokeStyle = 'rgba(54,76,42,0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(cr.x1 + 1.5, cr.y1 + 1.5); ctx.lineTo(cr.x2 + 1.5, cr.y2 + 1.5); ctx.stroke();

      btx.strokeStyle = '#1e1e1e';
      btx.lineWidth = 3;
      btx.beginPath(); btx.moveTo(cr.x1, cr.y1); btx.lineTo(cr.x2, cr.y2); btx.stroke();

      rtx.strokeStyle = '#f8f8f8';
      rtx.lineWidth = 3;
      rtx.beginPath(); rtx.moveTo(cr.x1, cr.y1); rtx.lineTo(cr.x2, cr.y2); rtx.stroke();
    });

    this.addGrain(ctx, S, 0.06, 1, btx);
    return this.wrapTexPair('daLon', c, b, 3, r);
  }

  /** Đá Cổ – Đá cổ phong trần phủ rêu lichen */
  public static createDaCo(): PBRTexturePair {
    const cached = this.cache.get('daCo');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    const baseG = ctx.createLinearGradient(0, 0, S, S);
    baseG.addColorStop(0, '#484d54');
    baseG.addColorStop(0.5, '#545a62');
    baseG.addColorStop(1, '#40454e');
    ctx.fillStyle = baseG;
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);

    for (let i = 0; i < 24; i++) {
      const lx = this.noise(i, 0, 20) * S;
      const ly = this.noise(i, 0, 21) * S;
      const lr = 8 + this.noise(i, 0, 22) * 20;
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
      g.addColorStop(0, 'rgba(74,94,52,0.65)');
      g.addColorStop(0.6, 'rgba(58,74,40,0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill();
    }

    for (let i = 0; i < 14; i++) {
      const sx = this.noise(i, 1, 23) * S;
      const sy = this.noise(i, 1, 24) * S;
      const ex = sx + (this.noise(i, 2, 25) - 0.5) * 60;
      const ey = sy + (this.noise(i, 2, 26) - 0.5) * 60;
      ctx.strokeStyle = 'rgba(26,30,36,0.75)';
      ctx.lineWidth = 1 + this.noise(i, 3, 27) * 1.8;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      btx.strokeStyle = '#1c1c1c';
      btx.lineWidth = 2;
      btx.beginPath(); btx.moveTo(sx, sy); btx.lineTo(ex, ey); btx.stroke();
    }

    this.addGrain(ctx, S, 0.05, 2, btx);
    return this.wrapTexPair('daCo', c, b, 3);
  }

  /** Đất – Đất nâu ẩm kèm sỏi nhỏ */
  public static createDat(): PBRTexturePair {
    const cached = this.cache.get('dat');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    ctx.fillStyle = '#634728';
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);

    for (let y = 0; y < S; y += 3) {
      for (let x = 0; x < S; x += 3) {
        const mix = this.noise(x * 0.1, y * 0.1, 30) * 0.6 + this.noise(x * 0.05, y * 0.05, 31) * 0.4;
        const r = Math.floor(84 + mix * 38);
        const g2 = Math.floor(56 + mix * 28);
        const b2 = Math.floor(28 + mix * 18);
        ctx.fillStyle = `rgb(${r},${g2},${b2})`;
        ctx.fillRect(x, y, 3, 3);
        const bv = Math.floor(96 + mix * 64);
        btx.fillStyle = `rgb(${bv},${bv},${bv})`;
        btx.fillRect(x, y, 3, 3);
      }
    }

    for (let i = 0; i < 18; i++) {
      const sx = this.noise(i, 0, 32) * S;
      const sy = this.noise(i, 0, 33) * S;
      const sr = 2 + this.noise(i, 0, 34) * 5;
      ctx.fillStyle = '#7c756b';
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      btx.fillStyle = '#c8c8c8';
      btx.beginPath(); btx.arc(sx, sy, sr, 0, Math.PI * 2); btx.fill();
    }

    return this.wrapTexPair('dat', c, b, 4);
  }

  /** Cỏ Xanh – Thảo mộc rêu phong trầm ấm tự nhiên (100% seamless periodic FBM, không sọc nhiễu) */
  public static createCoXanh(): PBRTexturePair {
    const cached = this.cache.get('coXanh');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    const img = ctx.createImageData(S, S);
    const bImg = btx.createImageData(S, S);
    for (let y = 0; y < S; y++) {
      const v = y / S;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const macro = this.periodicFbm(u, v, 3, 40);
        const micro = this.periodicFbm(u, v, 12, 83);
        const mix = macro * 0.68 + micro * 0.32;

        const r = Math.floor(42 + mix * 22);
        const g = Math.floor(76 + mix * 28);
        const bl = Math.floor(26 + mix * 16);
        const idx = (y * S + x) * 4;
        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = bl;
        img.data[idx + 3] = 255;

        const bv = Math.floor(116 + micro * 28);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    btx.putImageData(bImg, 0, 0);

    // Vẽ thêm nét cỏ mịn lặp tuần hoàn 3x3 qua biên để không tạo đường cắt tile
    ctx.lineWidth = 1;
    for (let i = 0; i < 64; i++) {
      const bx = this.noise(i, 0, 42) * S;
      const by = this.noise(i, 0, 43) * S;
      const h = 6 + this.noise(i, 0, 44) * 9;
      const dx1 = (this.noise(i, 1, 46) - 0.5) * 5;
      const dx2 = (this.noise(i, 2, 46) - 0.5) * 7;
      const dx3 = (this.noise(i, 3, 46) - 0.5) * 9;
      const hue = 94 + Math.floor(this.noise(i, 0, 45) * 18);
      ctx.strokeStyle = `hsla(${hue}, 34%, 30%, 0.42)`;

      for (let oy = -S; oy <= S; oy += S) {
        for (let ox = -S; ox <= S; ox += S) {
          const px = bx + ox;
          const py = by + oy;
          if (px < -16 || px > S + 16 || py < -16 || py > S + 16) continue;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.bezierCurveTo(
            px + dx1, py - h * 0.5,
            px + dx2, py - h * 0.8,
            px + dx3, py - h
          );
          ctx.stroke();
        }
      }
    }

    return this.wrapTexPair('coXanh', c, b, 2);
  }

  /** Đường Đá Cổ – Đá phiến cổ phong chẻ tay, khe nứt sâu & rêu ẩm */
  public static createDuongDaCo(): PBRTexturePair {
    const cached = this.cache.get('duongDaCo');
    if (cached) return cached;

    const S = 512;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);
    const [r, rtx] = this.mkCanvas(S);

    ctx.fillStyle = '#1e2124';
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#181818';
    btx.fillRect(0, 0, S, S);
    rtx.fillStyle = '#f5f5f5'; // Mortar joints very rough
    rtx.fillRect(0, 0, S, S);

    const rows = 6;
    const rowH = S / rows;

    for (let row = 0; row < rows; row++) {
      const y0 = row * rowH;
      const cols = 5;
      const colW = S / cols;

      for (let col = 0; col < cols; col++) {
        const seed = row * 17 + col * 31;
        const jitterX1 = (this.noise(seed, 1, 1) - 0.5) * (colW * 0.28);
        const jitterX2 = (this.noise(seed, 2, 2) - 0.5) * (colW * 0.28);
        const jitterY1 = (this.noise(seed, 3, 3) - 0.5) * 6;
        const jitterY2 = (this.noise(seed, 4, 4) - 0.5) * 6;

        const x0 = col * colW + (row % 2 === 1 ? colW * 0.5 : 0) + jitterX1;
        const x1 = x0 + colW + jitterX2;
        const pad = 4;

        const left = Math.max(pad, x0 + pad);
        const right = Math.min(S - pad, x1 - pad);
        const top = Math.max(pad, y0 + pad + jitterY1);
        const bottom = Math.min(S - pad, y0 + rowH - pad + jitterY2);
        const width = right - left;
        const height = bottom - top;
        if (width < 16 || height < 16) continue;

        const stoneType = Math.floor(this.noise(seed, 5, 5) * 4);
        let baseColor = '#5d6269', highlightColor = '#787e86', shadowColor = '#464b52';
        if (stoneType === 0) {
          baseColor = '#52575f'; highlightColor = '#6b7179'; shadowColor = '#3e434b';
        } else if (stoneType === 1) {
          baseColor = '#68665e'; highlightColor = '#828076'; shadowColor = '#52504a';
        } else if (stoneType === 2) {
          baseColor = '#636971'; highlightColor = '#7e858f'; shadowColor = '#4e545b';
        } else {
          baseColor = '#555f54'; highlightColor = '#6e796d'; shadowColor = '#414940';
        }

        const cornerR = 5 + this.noise(seed, 6, 6) * 6;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(left, top, width, height, cornerR);
        const grad = ctx.createRadialGradient(
          left + width * 0.45, top + height * 0.45, 2,
          left + width * 0.5, top + height * 0.5, Math.max(width, height) * 0.65
        );
        grad.addColorStop(0, highlightColor);
        grad.addColorStop(0.55, baseColor);
        grad.addColorStop(1, shadowColor);
        ctx.fillStyle = grad;
        ctx.fill();

        // Vệt đẽo thủ công tất định
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 1;
        const strokes = 6 + Math.floor(this.noise(seed, 7, 7) * 6);
        for (let s = 0; s < strokes; s++) {
          const sy = top + (s / strokes) * height;
          const j1 = (this.noise(seed, s, 11) - 0.5) * 4;
          const j2 = (this.noise(seed, s, 12) - 0.5) * 4;
          ctx.beginPath();
          ctx.moveTo(left + 6, sy + j1);
          ctx.lineTo(right - 6, sy + j2);
          ctx.stroke();
        }

        if (this.noise(seed, 8, 8) > 0.4) {
          ctx.strokeStyle = 'rgba(25,28,32,0.62)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          const cx1 = left + width * (0.3 + this.noise(seed, 9, 9) * 0.4);
          const cy1 = top + 4;
          ctx.moveTo(cx1, cy1);
          ctx.lineTo(cx1 + (this.noise(seed, 10, 10) - 0.5) * 20, cy1 + height * 0.6);
          ctx.stroke();
        }
        ctx.restore();

        // Bump Map
        btx.save();
        btx.beginPath();
        btx.roundRect(left, top, width, height, cornerR);
        const bGrad = btx.createRadialGradient(
          left + width * 0.5, top + height * 0.5, 4,
          left + width * 0.5, top + height * 0.5, Math.max(width, height) * 0.62
        );
        bGrad.addColorStop(0, '#e8e8e8');
        bGrad.addColorStop(0.7, '#888888');
        bGrad.addColorStop(1, '#363636');
        btx.fillStyle = bGrad;
        btx.fill();
        btx.restore();

        // Roughness Map (worn smooth centers ~0.78, rough edges ~0.92)
        rtx.save();
        rtx.beginPath();
        rtx.roundRect(left, top, width, height, cornerR);
        const rGrad = rtx.createRadialGradient(
          left + width * 0.5, top + height * 0.5, 4,
          left + width * 0.5, top + height * 0.5, Math.max(width, height) * 0.62
        );
        rGrad.addColorStop(0, '#c6c6c6');
        rGrad.addColorStop(1, '#eaeaea');
        rtx.fillStyle = rGrad;
        rtx.fill();
        rtx.restore();
      }
    }

    // Rêu ẩm mọc khe rãnh
    for (let i = 0; i < 85; i++) {
      const mx = this.noise(i, 11, 20) * S;
      const my = this.noise(i, 12, 21) * S;
      const mr = 4 + this.noise(i, 13, 22) * 9;
      const mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
      mg.addColorStop(0, '#4a7636');
      mg.addColorStop(0.5, '#365625');
      mg.addColorStop(1, 'rgba(36,58,24,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    }

    this.addGrain(ctx, S, 0.05, 77, btx);
    return this.wrapTexPair('duongDaCo', c, b, 4, r);
  }

  /** Bậc Thang Đá Cổ – Vết mòn bước chân & rêu mép bậc */
  public static createBacThangDa(): PBRTexturePair {
    const cached = this.cache.get('bacThangDa');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    ctx.fillStyle = '#52565d';
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);

    const steps = 8;
    const stepH = S / steps;
    for (let s = 0; s < steps; s++) {
      const y = s * stepH;
      const tg = ctx.createLinearGradient(0, y, 0, y + stepH);
      tg.addColorStop(0, '#787e87');
      tg.addColorStop(0.2, '#646a73');
      tg.addColorStop(0.7, '#585d65');
      tg.addColorStop(0.95, '#3a3e44');
      tg.addColorStop(1.0, '#22252a');
      ctx.fillStyle = tg;
      ctx.fillRect(0, y, S, stepH);

      const bg = btx.createLinearGradient(0, y, 0, y + stepH);
      bg.addColorStop(0, '#e5e5e5');
      bg.addColorStop(0.25, '#b0b0b0');
      bg.addColorStop(0.8, '#858585');
      bg.addColorStop(1.0, '#282828');
      btx.fillStyle = bg;
      btx.fillRect(0, y, S, stepH);

      [-1, 1].forEach(side => {
        const edgeX = side === -1 ? 16 : S - 16;
        const mg = ctx.createRadialGradient(edgeX, y + stepH * 0.6, 2, edgeX, y + stepH * 0.6, 24);
        mg.addColorStop(0, 'rgba(60,92,44,0.4)');
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg;
        ctx.fillRect(edgeX - 24, y, 48, stepH);
      });
    }

    this.addGrain(ctx, S, 0.04, 88, btx);
    return this.wrapTexPair('bacThangDa', c, b, 2);
  }

  /** Lan Can Đá Cổ – Đá chạm khắc & rêu ẩm chân trụ */
  public static createLanCanDa(): PBRTexturePair {
    const cached = this.cache.get('lanCanDa');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    const bg = ctx.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, '#84888e');
    bg.addColorStop(0.3, '#72767d');
    bg.addColorStop(0.7, '#63676d');
    bg.addColorStop(1, '#52555a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#909090';
    btx.fillRect(0, 0, S, S);

    [20, 45, S - 40, S - 20].forEach(y => {
      ctx.fillStyle = 'rgba(30,32,36,0.58)';
      ctx.fillRect(0, y, S, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(0, y + 2, S, 2);
      btx.fillStyle = '#303030';
      btx.fillRect(0, y, S, 2);
      btx.fillStyle = '#d0d0d0';
      btx.fillRect(0, y + 2, S, 2);
    });

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.2;
    for (let x = 32; x < S; x += 64) {
      ctx.beginPath();
      ctx.arc(x, S * 0.5, 14, Math.PI, 0, false);
      ctx.arc(x + 10, S * 0.5 - 6, 8, Math.PI, 0, false);
      ctx.stroke();
    }

    for (let i = 0; i < 20; i++) {
      const rx = this.noise(i, 0, 99) * S;
      const ry = S - 30 + this.noise(i, 1, 99) * 28;
      const rr = 6 + this.noise(i, 2, 99) * 12;
      const mg = ctx.createRadialGradient(rx, ry, 0, rx, ry, rr);
      mg.addColorStop(0, 'rgba(55,86,40,0.48)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.fill();
    }

    this.addGrain(ctx, S, 0.05, 92, btx);
    return this.wrapTexPair('lanCanDa', c, b, 2);
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  B. ARCHITECTURE, WOOD, METAL & NATURE TEXTURES
  // ══════════════════════════════════════════════════════════════════════════

  /** Gỗ Cổ – Thớ gỗ dọc rõ nét, mắt gỗ, vết trầy thời gian + Roughness Map */
  public static createGoCo(): PBRTexturePair {
    const cached = this.cache.get('goCo');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);
    const [r, rtx] = this.mkCanvas(S);

    const baseG = ctx.createLinearGradient(0, 0, S, 0);
    baseG.addColorStop(0, '#2c1910');
    baseG.addColorStop(0.35, '#3e2518');
    baseG.addColorStop(0.7, '#482c1c');
    baseG.addColorStop(1, '#2b180f');
    ctx.fillStyle = baseG;
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);
    rtx.fillStyle = '#b8b8b8'; // ~0.72 * roughness
    rtx.fillRect(0, 0, S, S);

    // Thớ gỗ dọc tự nhiên
    for (let x = 0; x < S; x += 2) {
      const v = this.noise(x * 0.16, 0, 70) * 0.6 + this.noise(x * 0.42, 0, 71) * 0.4;
      ctx.fillStyle = v > 0.52 ? `rgba(18,8,4,${(v - 0.45) * 0.45})` : `rgba(110,72,46,${v * 0.2})`;
      ctx.fillRect(x, 0, 2, S);

      const bv = Math.floor(105 + v * 52);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(x, 0, 2, S);

      const rv = Math.floor(172 + (1 - v) * 44);
      rtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rtx.fillRect(x, 0, 2, S);
    }

    // Mắt gỗ tự nhiên
    for (let k = 0; k < 5; k++) {
      const kx = 26 + this.noise(k, 0, 72) * (S - 52);
      const ky = 30 + this.noise(k, 1, 72) * (S - 60);
      ctx.strokeStyle = 'rgba(20,9,5,0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(kx, ky, 4, 15, 0, 0, Math.PI * 2); ctx.stroke();
      btx.strokeStyle = '#3c3c3c';
      btx.lineWidth = 1.5;
      btx.beginPath(); btx.ellipse(kx, ky, 4, 15, 0, 0, Math.PI * 2); btx.stroke();
    }

    // Vệt mòn & bám bụi nhẹ ở chân cột/vách
    const dirt = ctx.createLinearGradient(0, S * 0.78, 0, S);
    dirt.addColorStop(0, 'rgba(20,14,10,0)');
    dirt.addColorStop(1, 'rgba(20,14,10,0.34)');
    ctx.fillStyle = dirt;
    ctx.fillRect(0, S * 0.78, S, S * 0.22);

    return this.wrapTexPair('goCo', c, b, 2, r);
  }

  /** Tường Vôi Cổ – Vữa vôi cổ phong có rạn nứt & vết ẩm chân tường */
  public static createTuongVoi(): PBRTexturePair {
    const cached = this.cache.get('tuongVoi');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    ctx.fillStyle = '#ccc4b3';
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);

    for (let i = 0; i < 110; i++) {
      const px = this.noise(i, 0, 201) * S;
      const py = this.noise(i, 1, 201) * S;
      const pr = 10 + this.noise(i, 2, 201) * 28;
      const g = ctx.createRadialGradient(px, py, 1, px, py, pr);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(176,166,146,0.22)' : 'rgba(220,214,198,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();

      const bv = i % 2 === 0 ? 112 : 144;
      btx.fillStyle = `rgba(${bv},${bv},${bv},0.28)`;
      btx.beginPath(); btx.arc(px, py, pr * 0.8, 0, Math.PI * 2); btx.fill();
    }

    const dirt = ctx.createLinearGradient(0, S * 0.72, 0, S);
    dirt.addColorStop(0, 'rgba(88,94,70,0)');
    dirt.addColorStop(1, 'rgba(82,88,66,0.34)');
    ctx.fillStyle = dirt;
    ctx.fillRect(0, S * 0.72, S, S * 0.28);

    ctx.strokeStyle = 'rgba(80,74,64,0.34)';
    ctx.lineWidth = 1;
    btx.strokeStyle = '#3a3a3a';
    btx.lineWidth = 1.4;
    for (let k = 0; k < 6; k++) {
      let cx2 = this.noise(k, 0, 202) * S;
      let cy2 = this.noise(k, 1, 202) * S;
      ctx.beginPath(); ctx.moveTo(cx2, cy2);
      btx.beginPath(); btx.moveTo(cx2, cy2);
      for (let s = 0; s < 4; s++) {
        cx2 += (this.noise(k, s + 2, 202) - 0.5) * 32;
        cy2 += (this.noise(k, s + 6, 202) - 0.5) * 32;
        ctx.lineTo(cx2, cy2);
        btx.lineTo(cx2, cy2);
      }
      ctx.stroke();
      btx.stroke();
    }

    this.addGrain(ctx, S, 0.05, 203, btx);
    return this.wrapTexPair('tuongVoi', c, b, 2);
  }

  /** Đồng Cổ – Đồng xanh phong hóa có vết gỉ đồng (verdigris) & xước rèn */
  public static createDongCo(): PBRTexturePair {
    const cached = this.cache.get('dongCo');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);
    const [r, rtx] = this.mkCanvas(S);

    const g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, '#4f3b26');
    g.addColorStop(0.5, '#6a4f34');
    g.addColorStop(1, '#43311f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);
    rtx.fillStyle = '#888888';
    rtx.fillRect(0, 0, S, S);

    for (let i = 0; i < 90; i++) {
      const y = this.noise(i, 0, 210) * S;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,160,0.08)' : 'rgba(20,14,8,0.16)';
      ctx.fillRect(0, y, S, 1.5);
      btx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#585858';
      btx.fillRect(0, y, S, 1.5);
    }

    // Mảng oxy hóa xanh đồng (verdigris patina) có độ nhám cao hơn phần đồng bóng
    for (let i = 0; i < 24; i++) {
      const px = this.noise(i, 1, 211) * S;
      const py = this.noise(i, 2, 211) * S;
      const pr = 6 + this.noise(i, 3, 211) * 16;
      const pg = ctx.createRadialGradient(px, py, 0, px, py, pr);
      pg.addColorStop(0, 'rgba(72,118,96,0.42)');
      pg.addColorStop(1, 'rgba(72,118,96,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();

      const rg = rtx.createRadialGradient(px, py, 0, px, py, pr);
      rg.addColorStop(0, 'rgba(235,235,235,0.65)');
      rg.addColorStop(1, 'rgba(136,136,136,0)');
      rtx.fillStyle = rg;
      rtx.beginPath(); rtx.arc(px, py, pr, 0, Math.PI * 2); rtx.fill();
    }

    this.addGrain(ctx, S, 0.04, 212, btx);
    return this.wrapTexPair('dongCo', c, b, 2, r);
  }

  /** Vàng Cổ Xước Mờ – Vàng đồng cổ điển có độ xỉn thời gian & vết xước nhẹ */
  public static createVangCo(): PBRTexturePair {
    const cached = this.cache.get('vangCo');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);
    const [r, rtx] = this.mkCanvas(S);

    const g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, '#8a6c2a');
    g.addColorStop(0.45, '#bd9d4a');
    g.addColorStop(1, '#785b21');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);
    rtx.fillStyle = '#787878';
    rtx.fillRect(0, 0, S, S);

    for (let y = 0; y < S; y += 2) {
      const v = this.noise(0, y * 0.15, 220);
      ctx.fillStyle = `rgba(30,20,5,${v * 0.12})`;
      ctx.fillRect(0, y, S, 1);
      const bv = Math.floor(110 + v * 40);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(0, y, S, 1);
      const rv = Math.floor(105 + v * 45);
      rtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rtx.fillRect(0, y, S, 1);
    }

    for (let i = 0; i < 18; i++) {
      const px = this.noise(i, 0, 221) * S;
      const py = this.noise(i, 1, 221) * S;
      const pr = 8 + this.noise(i, 2, 221) * 18;
      const pg = ctx.createRadialGradient(px, py, 0, px, py, pr);
      pg.addColorStop(0, 'rgba(62,45,16,0.28)');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    }

    return this.wrapTexPair('vangCo', c, b, 2, r);
  }

  /** Thép Kiếm Rèn Cổ (Damascus Spirit Blade) – Cho phi kiếm bay */
  public static createThepKiemPair(): PBRTexturePair {
    const cached = this.cache.get('thepKiem');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);
    const [r, rtx] = this.mkCanvas(S);

    const g = ctx.createLinearGradient(0, 0, S, 0);
    g.addColorStop(0, '#6a8296');
    g.addColorStop(0.5, '#b6ccd8');
    g.addColorStop(1, '#688092');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);
    rtx.fillStyle = '#707070';
    rtx.fillRect(0, 0, S, S);

    for (let y = 0; y < S; y += 2) {
      const wave = Math.sin(y * 0.14) * 10;
      const v = this.noise(wave, y * 0.25, 225);
      ctx.fillStyle = `rgba(30,48,62,${v * 0.16})`;
      ctx.fillRect(0, y, S, 1.5);
      const bv = Math.floor(114 + v * 32);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(0, y, S, 1.5);
      const rv = Math.floor(96 + v * 48);
      rtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rtx.fillRect(0, y, S, 1.5);
    }

    return this.wrapTexPair('thepKiem', c, b, 2, r);
  }

  /** Dây Leo Rêu – Thân dây leo xơ mộc phủ rêu xanh ẩm */
  public static createReuLeo(): PBRTexturePair {
    const cached = this.cache.get('reuLeo');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    ctx.fillStyle = '#2d4524';
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#787878';
    btx.fillRect(0, 0, S, S);

    for (let i = 0; i < 120; i++) {
      const x = this.noise(i, 0, 230) * S;
      const y = this.noise(i, 1, 230) * S;
      const w = 2 + this.noise(i, 2, 230) * 4;
      const h = 18 + this.noise(i, 3, 230) * 42;
      ctx.fillStyle = i % 3 === 0 ? '#3e5c31' : (i % 2 === 0 ? '#24381c' : '#4a432d');
      ctx.fillRect(x, y, w, h);
      btx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#484848';
      btx.fillRect(x, y, w, h);
    }

    return this.wrapTexPair('reuLeo', c, b, 2);
  }

  /** Đèn Lồng Giấy Dầu – Vải lụa đỏ ấm có nan tre ngang */
  public static createDenLongPair(): PBRTexturePair {
    const cached = this.cache.get('denLong');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#8f2c1b');
    g.addColorStop(0.5, '#d65232');
    g.addColorStop(1, '#8f2c1b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#909090';
    btx.fillRect(0, 0, S, S);

    for (let y = 0; y < S; y += 16) {
      ctx.fillStyle = 'rgba(55,14,8,0.42)';
      ctx.fillRect(0, y, S, 2);
      btx.fillStyle = '#404040';
      btx.fillRect(0, y, S, 2);
      btx.fillStyle = '#c8c8c8';
      btx.fillRect(0, y + 3, S, 4);
    }

    this.addGrain(ctx, S, 0.04, 240, btx);
    return this.wrapTexPair('denLong', c, b, 1);
  }

  /** Ngọc Bích (Albedo + Bump) – Vân ngọc tự nhiên mượt mà */
  public static createNgocBichPair(): PBRTexturePair {
    const cached = this.cache.get('ngocBich');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    const g = ctx.createRadialGradient(S * 0.4, S * 0.3, S * 0.05, S / 2, S / 2, S * 0.7);
    g.addColorStop(0, '#44b588');
    g.addColorStop(0.45, '#1e784b');
    g.addColorStop(1, '#0e3c25');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#888888';
    btx.fillRect(0, 0, S, S);

    for (let i = 0; i < 12; i++) {
      const sx = this.noise(i, 0, 250) * S;
      const sy = this.noise(i, 1, 250) * S;
      const ex = this.noise(i, 2, 250) * S;
      const ey = this.noise(i, 3, 250) * S;
      ctx.strokeStyle = 'rgba(185,240,210,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      btx.strokeStyle = '#a0a0a0';
      btx.beginPath(); btx.moveTo(sx, sy); btx.lineTo(ex, ey); btx.stroke();
    }

    return this.wrapTexPair('ngocBich', c, b, 2);
  }

  /** Vải Thô Cổ Trang (Dùng cho NPC / Bots / Vỏ kiếm) – Dệt sợi tự nhiên */
  public static createVaiTho(): PBRTexturePair {
    const cached = this.cache.get('vaiTho');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    ctx.fillStyle = '#e3ded2';
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);

    for (let y = 0; y < S; y += 3) {
      const v = this.noise(0, y * 0.2, 260);
      ctx.fillStyle = `rgba(140,130,115,${0.08 + v * 0.12})`;
      ctx.fillRect(0, y, S, 1.5);
      btx.fillStyle = y % 6 === 0 ? '#9c9c9c' : '#646464';
      btx.fillRect(0, y, S, 1.5);
    }
    for (let x = 0; x < S; x += 3) {
      const v = this.noise(x * 0.2, 0, 261);
      ctx.fillStyle = `rgba(140,130,115,${0.08 + v * 0.12})`;
      ctx.fillRect(x, 0, 1.5, S);
      btx.fillStyle = x % 6 === 0 ? '#989898' : '#686868';
      btx.fillRect(x, 0, 1.5, S);
    }

    this.addGrain(ctx, S, 0.04, 262, btx);
    return this.wrapTexPair('vaiTho', c, b, 2);
  }

  /** Lá Cây & Lá Súng (Albedo + Bump gân lá) */
  public static createLaCayPair(): PBRTexturePair {
    const cached = this.cache.get('laCay');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    ctx.fillStyle = '#2d5224';
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#787878';
    btx.fillRect(0, 0, S, S);

    for (let i = 0; i < 28; i++) {
      const lx = this.noise(i, 0, 150) * S;
      const ly = this.noise(i, 0, 151) * S;
      const ls = 12 + this.noise(i, 1, 150) * 18;
      const angle = this.noise(i, 2, 150) * Math.PI;
      const hue = 104 + Math.floor(this.noise(i, 3, 150) * 26);
      const light = 24 + Math.floor(this.noise(i, 4, 150) * 16);

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(angle);
      const lg = ctx.createLinearGradient(-ls, 0, ls, 0);
      lg.addColorStop(0, `hsl(${hue},44%,${light}%)`);
      lg.addColorStop(0.5, `hsl(${hue},52%,${light + 10}%)`);
      lg.addColorStop(1, `hsl(${hue},44%,${light}%)`);
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(0, -ls);
      ctx.bezierCurveTo(ls * 0.6, -ls * 0.5, ls * 0.6, ls * 0.5, 0, ls);
      ctx.bezierCurveTo(-ls * 0.6, ls * 0.5, -ls * 0.6, -ls * 0.5, 0, -ls);
      ctx.fill();

      ctx.strokeStyle = `hsl(${hue},38%,${light - 5}%)`;
      ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(0, -ls); ctx.lineTo(0, ls); ctx.stroke();
      ctx.restore();

      btx.save();
      btx.translate(lx, ly);
      btx.rotate(angle);
      btx.strokeStyle = '#c8c8c8';
      btx.lineWidth = 1.4;
      btx.beginPath(); btx.moveTo(0, -ls); btx.lineTo(0, ls); btx.stroke();
      btx.restore();
    }

    this.addGrain(ctx, S, 0.04, 152, btx);
    return this.wrapTexPair('laCay', c, b, 2);
  }

  /** Bề mặt hữu cơ mịn (hoa dại, da ếch, da nhân vật cách điệu) – Chống màu bệt */
  public static createOrganicGrainPair(): PBRTexturePair {
    const cached = this.cache.get('organicGrain');
    if (cached) return cached;

    const S = 256;
    const [c, ctx] = this.mkCanvas(S);
    const [b, btx] = this.mkCanvas(S);

    ctx.fillStyle = '#ece9e1';
    ctx.fillRect(0, 0, S, S);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, S, S);

    for (let i = 0; i < 160; i++) {
      const px = this.noise(i, 0, 270) * S;
      const py = this.noise(i, 1, 270) * S;
      const pr = 4 + this.noise(i, 2, 270) * 14;
      const g = ctx.createRadialGradient(px, py, 0, px, py, pr);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(180,174,162,0.14)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();

      const bv = i % 2 === 0 ? 142 : 114;
      btx.fillStyle = `rgba(${bv},${bv},${bv},0.25)`;
      btx.beginPath(); btx.arc(px, py, pr * 0.7, 0, Math.PI * 2); btx.fill();
    }

    this.addGrain(ctx, S, 0.04, 271, btx);
    return this.wrapTexPair('organicGrain', c, b, 2);
  }

  /**
   * Tạo toàn bộ bộ texture terrain & kiến trúc đang dùng (đã cache dùng chung)
   */
  public static buildTerrainPack(): {
    duongDaCo: PBRTexturePair;
    bacThangDa: PBRTexturePair;
    lanCanDa: PBRTexturePair;
    daLon: PBRTexturePair;
    daCo: PBRTexturePair;
    coXanh: PBRTexturePair;
    goCo: PBRTexturePair;
    tuongVoi: PBRTexturePair;
    dongCo: PBRTexturePair;
    vangCo: PBRTexturePair;
    reuLeo: PBRTexturePair;
    denLong: PBRTexturePair;
    ngocBich: PBRTexturePair;
  } {
    return {
      duongDaCo: this.createDuongDaCo(),
      bacThangDa: this.createBacThangDa(),
      lanCanDa: this.createLanCanDa(),
      daLon: this.createDaLon(),
      daCo: this.createDaCo(),
      coXanh: this.createCoXanh(),
      goCo: this.createGoCo(),
      tuongVoi: this.createTuongVoi(),
      dongCo: this.createDongCo(),
      vangCo: this.createVangCo(),
      reuLeo: this.createReuLeo(),
      denLong: this.createDenLongPair(),
      ngocBich: this.createNgocBichPair(),
    };
  }
}
