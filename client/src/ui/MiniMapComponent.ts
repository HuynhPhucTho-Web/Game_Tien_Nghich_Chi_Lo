import * as THREE from 'three';
import { TerrainService } from '../world/contracts/TerrainSampler.js';
import { BotState } from '../entities/BotManager.js';
import { MonsterEntity } from '../entities/MonsterEntity.js';
import { NPCEntity } from '../entities/NPCEntity.js';
import { eventBus } from '../core/EventBus.js';

export class MiniMapComponent {
  private miniCanvas: HTMLCanvasElement;
  private miniCtx: CanvasRenderingContext2D;
  private bigCanvas: HTMLCanvasElement;
  private bigCtx: CanvasRenderingContext2D;
  private zoneHeaderEl: HTMLElement;
  private worldMapModal: HTMLElement;

  // Cache nền bản đồ tĩnh để tối ưu triệt để 60 FPS, không tính lại 360 phép toán lượng giác mỗi frame
  private miniStaticCanvas: HTMLCanvasElement | null = null;
  private bigStaticCanvas: HTMLCanvasElement | null = null;
  private lastZoneName: string = '';
  private lastDrawMs = 0;

  constructor() {
    this.miniCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
    this.miniCtx = this.miniCanvas.getContext('2d')!;
    this.bigCanvas = document.getElementById('bigmap-canvas') as HTMLCanvasElement;
    this.bigCtx = this.bigCanvas.getContext('2d')!;
    this.zoneHeaderEl = document.getElementById('hud-zone-name')!;
    this.worldMapModal = document.getElementById('world-map-modal')!;

    // Lazy load: Không dựng sẵn teleport grid lúc khởi động
    this.bindEvents();
  }

  private teleportGridInitialized = false;

  private initTeleportGrid(): void {
    if (this.teleportGridInitialized) return;
    this.teleportGridInitialized = true;
    const grid = document.getElementById('teleport-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const zones = TerrainService.getSampler().getZones();
    const zonesToShow = zones.slice(0, 9);
    zonesToShow.forEach((isl, idx) => {
      const btn = document.createElement('button');
      btn.className = 'text-left p-2.5 rounded-xl bg-slate-900/85 hover:bg-amber-900/40 border border-[#d7b46a]/40 hover:border-amber-300 transition cursor-pointer group';
      btn.innerHTML = `
        <div class="flex items-center justify-between mb-0.5">
          <span class="font-xianxia font-bold text-amber-200 group-hover:text-amber-100 text-sm">${idx + 1}. ${isl.name}</span>
          <span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold">Truyền tống</span>
        </div>
        <p class="text-[11px] text-slate-300 line-clamp-2">${isl.desc}</p>
      `;
      btn.addEventListener('click', () => {
        eventBus.emit('player:teleport', isl);
        this.worldMapModal.classList.add('hidden');
      });
      grid.appendChild(btn);
    });
  }

  private bindEvents(): void {
    const toggleMap = () => {
      this.worldMapModal.classList.toggle('hidden');
      if (!this.worldMapModal.classList.contains('hidden')) {
        this.initTeleportGrid();
        this.lastDrawMs = 0;
      }
    };

    document.getElementById('minimap-trigger')?.addEventListener('click', toggleMap);
    document.getElementById('btn-zone-header')?.addEventListener('click', toggleMap);
    document.getElementById('btn-close-worldmap')?.addEventListener('click', () => {
      this.worldMapModal.classList.add('hidden');
    });

    eventBus.on('ui:toggle_world_map', toggleMap);
    eventBus.on('map:loaded', () => {
      this.miniStaticCanvas = null;
      this.bigStaticCanvas = null;
      this.teleportGridInitialized = false;
      this.lastZoneName = '';
      this.lastDrawMs = 0;
    });

    // Click trực tiếp lên canvas bản đồ lớn để truyền tống
    this.bigCanvas.addEventListener('click', (e) => {
      const zones = TerrainService.getSampler().getZones();
      if (zones.length === 0) return;
      const rect = this.bigCanvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * this.bigCanvas.width;
      const my = ((e.clientY - rect.top) / rect.height) * this.bigCanvas.height;
      const wx = (mx - this.bigCanvas.width * 0.5) / 0.88;
      const wz = (my - (this.bigCanvas.height * 0.5 + 2)) / 0.88;

      let best = zones[0];
      let bestD = Infinity;
      zones.forEach(isl => {
        const d = Math.hypot(wx - isl.x, wz - isl.z);
        if (d < bestD) {
          bestD = d;
          best = isl;
        }
      });
      eventBus.emit('player:teleport', best);
      this.worldMapModal.classList.add('hidden');
    });
  }

  public render(
    playerPos: THREE.Vector3,
    playerYaw: number,
    bots: BotState[],
    monsters: MonsterEntity[],
    npcs: NPCEntity[]
  ): void {
    // Chỉ cập nhật DOM tên khu vực khi thực sự đổi zone, loại bỏ layout reflow
    const curZone = TerrainService.getCurrentZoneName(playerPos.x, playerPos.z);
    if (this.zoneHeaderEl && curZone !== this.lastZoneName) {
      this.lastZoneName = curZone;
      this.zoneHeaderEl.textContent = curZone;
    }

    const nowMs = performance.now();
    if (nowMs - this.lastDrawMs < 50) return;
    this.lastDrawMs = nowMs;

    this.drawMap(this.miniCtx, this.miniCanvas.width, this.miniCanvas.height, 0.45, playerPos, playerYaw, bots, monsters, npcs, false);

    if (!this.worldMapModal.classList.contains('hidden')) {
      this.drawMap(this.bigCtx, this.bigCanvas.width, this.bigCanvas.height, 0.88, playerPos, playerYaw, bots, monsters, npcs, true);
    }
  }

  private createStaticMap(w: number, h: number, scale: number, showLabels: boolean): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const sampler = TerrainService.getSampler();
    const zones = sampler.getZones();
    const bridges = sampler.getBridges();
    const footprints = sampler.getBuildingFootprints();

    const cx = w * 0.5;
    const cy = h * 0.5 + 2;

    const bgGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, w * 0.52);
    bgGrad.addColorStop(0, '#5e8291');
    bgGrad.addColorStop(1, '#314957');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Các hòn đảo / khu vực của bản đồ hiện tại
    zones.forEach(isl => {
      ctx.beginPath();
      const steps = 22;
      for (let s = 0; s <= steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        const rawR = sampler.getZoneRadius ? sampler.getZoneRadius(isl, a) : isl.r;
        const rOrg = Math.max(3, rawR * scale * 0.88);
        const px = cx + isl.x * scale + Math.cos(a) * rOrg;
        const py = cy + isl.z * scale + Math.sin(a) * rOrg;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = isl.paved ? '#94a3b8' : (isl.isWild ? '#4d8a45' : '#659e5b');
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#1e293b';
      ctx.stroke();
    });

    // Cầu nối & lối đi đá
    ctx.lineCap = 'butt';
    bridges.forEach(b => {
      const bx1 = cx + b.x1 * scale;
      const bz1 = cy + b.z1 * scale;
      const bx2 = cx + b.x2 * scale;
      const bz2 = cy + b.z2 * scale;

      ctx.beginPath();
      ctx.moveTo(bx1, bz1);
      ctx.lineTo(bx2, bz2);
      if (Math.hypot(b.x1, b.z1) < 26) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(bx1, bz1);
      }
      ctx.lineWidth = Math.max(4.5, b.halfWidth * 1.45 * scale);
      ctx.strokeStyle = '#334155';
      ctx.stroke();

      ctx.lineWidth = Math.max(2.5, b.halfWidth * scale);
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();
    });

    // Công trình kiến trúc
    ctx.fillStyle = '#fcd34d';
    footprints.forEach(fp => {
      const bw = Math.max(2.5, fp.w * scale * 1.4);
      const bd = Math.max(2.5, fp.d * scale * 1.4);
      ctx.fillRect(cx + fp.x * scale - bw * 0.5, cy + fp.z * scale - bd * 0.5, bw, bd);
    });

    if (showLabels) {
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fffbeb';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 4;
      zones.slice(0, 8).forEach(isl => {
        ctx.fillText(isl.name, cx + isl.x * scale, cy + isl.z * scale - isl.r * scale - 3);
      });
      ctx.shadowBlur = 0;
    }

    return canvas;
  }

  private drawMap(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scale: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    bots: BotState[],
    monsters: MonsterEntity[],
    npcs: NPCEntity[],
    showLabels: boolean
  ): void {
    const cx = w * 0.5;
    const cy = h * 0.5 + 2;

    // Sử dụng cached static map để vẽ ngay lập tức chỉ trong 0.01ms thay vì tính toán lại hàng trăm góc sin/cos
    if (!showLabels) {
      if (!this.miniStaticCanvas) {
        this.miniStaticCanvas = this.createStaticMap(w, h, scale, false);
      }
      ctx.drawImage(this.miniStaticCanvas, 0, 0);
    } else {
      if (!this.bigStaticCanvas) {
        this.bigStaticCanvas = this.createStaticMap(w, h, scale, true);
      }
      ctx.drawImage(this.bigStaticCanvas, 0, 0);
    }

    // Bots động
    ctx.fillStyle = '#38bdf8';
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      ctx.beginPath();
      ctx.arc(cx + b.renderX * scale, cy + b.renderZ * scale, showLabels ? 2.6 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Quái vật động
    ctx.fillStyle = '#ef4444';
    monsters.forEach(m => {
      ctx.beginPath();
      ctx.arc(cx + m.x * scale, cy + m.z * scale, showLabels ? 3.2 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // NPCs động
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.2;
    npcs.forEach(n => {
      ctx.beginPath();
      ctx.arc(cx + n.def.x * scale, cy + n.def.z * scale, showLabels ? 4.2 : 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Mũi tên vị trí Người chơi
    const ux = cx + playerPos.x * scale;
    const uy = cy + playerPos.z * scale;
    ctx.save();
    ctx.translate(ux, uy);
    ctx.rotate(-playerYaw + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4.5, 4.5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
}
