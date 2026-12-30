import * as THREE from 'three';
import { BotState } from '../entities/BotManager.js';
import { MonsterEntity } from '../entities/MonsterEntity.js';
import { NPCEntity } from '../entities/NPCEntity.js';
import { QuestSystem } from '../systems/QuestSystem.js';

interface TagSlot {
  el: HTMLElement;
  bubbleEl: HTMLElement;
  titleEl: HTMLElement;
  hpEl: HTMLElement;
  visible: boolean;
  lastTitle: string;
  lastTitleColor: string;
  lastHpPct: number;
  lastHpClass: string;
  lastBubbleText: string;
  lastOpacity: string;
  lastTransform: string;
}

export interface FlightEnergyState {
  energy: number;
  maxEnergy: number;
  isFlying: boolean;
  isBoosting: boolean;
  isExhausted: boolean;
}

export class WorldOverlayComponent {
  private wrap: HTMLElement;
  private tagPool: TagSlot[] = [];
  private projVec = new THREE.Vector3();
  private flightEnergyEl: HTMLElement | null = null;
  private flightEnergyFillEl: HTMLElement | null = null;
  private flightEnergyTickEl: HTMLElement | null = null;
  private lastEnergyPct = -1;
  private lastEnergyMode = '';
  private lastEnergyTransform = '';
  private lastEnergyOpacity = '';

  constructor(private poolSize = 18) {
    this.wrap = document.getElementById('world-overlay')!;
    this.initPool();
  }

  private initPool(): void {
    this.wrap.innerHTML = '';
    this.tagPool = [];

    // Thanh năng lượng bay nhanh đặt dọc ngay sát bên cạnh nhân vật (tự hiện khi bay/đang hồi, ẩn khi đầy & đứng đất)
    const energyEl = document.createElement('div');
    energyEl.className = 'pointer-events-none fixed top-0 left-0 z-20 flex flex-col items-center transition-opacity duration-200';
    energyEl.style.opacity = '0';
    energyEl.style.willChange = 'transform, opacity';
    energyEl.innerHTML = `
      <div class="relative w-[9px] h-[72px] rounded-full bg-slate-950/70 backdrop-blur-[2px] border border-cyan-200/65 shadow-[0_0_10px_rgba(14,165,233,0.35)] overflow-hidden p-[1px]">
        <div class="energy-tick absolute left-0 right-0 h-[1.5px] bg-amber-300/90 z-10 pointer-events-none hidden" style="bottom:35%"></div>
        <div class="energy-fill absolute left-[1px] right-[1px] bottom-[1px] rounded-full transition-[background,box-shadow] duration-150" style="height:100%; background:linear-gradient(to top, #0284c7, #38bdf8, #e0f2fe);"></div>
      </div>
    `;
    this.wrap.appendChild(energyEl);
    this.flightEnergyEl = energyEl;
    this.flightEnergyFillEl = energyEl.querySelector('.energy-fill');
    this.flightEnergyTickEl = energyEl.querySelector('.energy-tick');

    for (let i = 0; i < this.poolSize; i++) {
      const el = document.createElement('div');
      el.className = 'entity-tag';
      el.innerHTML = `
        <div class="bubble-box hidden mb-1 px-2.5 py-1 rounded-xl bg-slate-950/85 border border-amber-300/70 text-[11px] text-amber-100 max-w-[190px] truncate shadow-lg"></div>
        <div class="text-[11px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] tag-title"></div>
        <div class="w-11 h-1.5 mx-auto mt-0.5 bg-slate-950/80 border border-black/80 rounded-xs overflow-hidden">
          <div class="h-full bg-emerald-400 tag-hp" style="width:100%"></div>
        </div>
      `;
      this.wrap.appendChild(el);
      this.tagPool.push({
        el,
        bubbleEl: el.querySelector('.bubble-box')!,
        titleEl: el.querySelector('.tag-title')!,
        hpEl: el.querySelector('.tag-hp')!,
        visible: false,
        lastTitle: '',
        lastTitleColor: '',
        lastHpPct: -1,
        lastHpClass: '',
        lastBubbleText: '',
        lastOpacity: '',
        lastTransform: '',
      });
    }
  }

  public spawnFloatingDamage(worldPos: THREE.Vector3, text: string, color = '#fde047', camera: THREE.Camera): void {
    const v = worldPos.clone().project(camera);
    if (v.z >= 1) return;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;

    const isCrit = /BẠO|Bạo|ĐỘT PHÁ/i.test(text);
    const jitterX = (Math.random() - 0.5) * 18;
    const div = document.createElement('div');
    div.className = isCrit
      ? 'dmg-float text-xl sm:text-2xl font-black tracking-wide'
      : 'dmg-float text-base sm:text-lg';
    div.style.left = `${x + jitterX}px`;
    div.style.top = `${y}px`;
    div.style.color = color;
    if (isCrit) {
      div.style.textShadow = '0 0 12px rgba(251,191,36,0.95), 0 2px 6px rgba(0,0,0,0.95)';
    }
    div.textContent = text;
    this.wrap.appendChild(div);
    setTimeout(() => div.remove(), isCrit ? 1200 : 1050);
  }

  public render(
    camera: THREE.Camera,
    playerPos: THREE.Vector3,
    playerName: string,
    playerHp: number,
    playerMaxHp: number,
    playerBubbleText: string,
    bots: BotState[],
    monsters: MonsterEntity[],
    npcs: NPCEntity[],
    questSystem: QuestSystem,
    isFirstPerson = false,
    flightEnergy?: FlightEnergyState
  ): void {
    const halfW = window.innerWidth * 0.5;
    const halfH = window.innerHeight * 0.5;
    let tagIdx = 0;

    const placeTag = (
      wx: number, 
      wy: number, 
      wz: number, 
      title: string, 
      hpPct: number, 
      titleColor: string, 
      hpClass: string, 
      bubbleText = '',
      opacity = 1.0
    ) => {
      if (tagIdx >= this.tagPool.length) return;
      this.projVec.set(wx, wy, wz).project(camera);
      if (this.projVec.z >= 1 || Math.abs(this.projVec.x) > 1.02 || Math.abs(this.projVec.y) > 1.02) return;

      const sx = this.projVec.x * halfW + halfW;
      const sy = -this.projVec.y * halfH + halfH;
      const slot = this.tagPool[tagIdx++];
      if (slot.lastTitle !== title) {
        slot.lastTitle = title;
        slot.titleEl.textContent = title;
      }
      if (slot.lastTitleColor !== titleColor) {
        slot.lastTitleColor = titleColor;
        slot.titleEl.style.color = titleColor;
      }
      if (slot.lastHpPct !== hpPct) {
        slot.lastHpPct = hpPct;
        slot.hpEl.style.width = `${hpPct}%`;
      }
      if (slot.lastHpClass !== hpClass) {
        slot.lastHpClass = hpClass;
        slot.hpEl.className = `h-full ${hpClass} tag-hp`;
      }

      if (slot.lastBubbleText !== bubbleText) {
        slot.lastBubbleText = bubbleText;
        if (bubbleText) {
          slot.bubbleEl.textContent = bubbleText;
          slot.bubbleEl.classList.remove('hidden');
        } else {
          slot.bubbleEl.classList.add('hidden');
        }
      }

      const opStr = Math.max(0.05, opacity).toFixed(2);
      if (slot.lastOpacity !== opStr) {
        slot.lastOpacity = opStr;
        slot.el.style.opacity = opStr;
      }
      const transformStr = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      if (slot.lastTransform !== transformStr) {
        slot.lastTransform = transformStr;
        slot.el.style.transform = transformStr;
      }
      if (!slot.visible) {
        slot.el.style.display = 'block';
        slot.visible = true;
      }
    };

    // 1. Tag người chơi (chỉ hiện khi ở góc nhìn thứ ba, ẩn ở góc nhìn thứ nhất để không che tầm mắt)
    if (!isFirstPerson) {
      placeTag(
        playerPos.x,
        playerPos.y + 2.15,
        playerPos.z,
        playerName,
        Math.round((playerHp / Math.max(1, playerMaxHp)) * 100),
        '#fde047',
        'bg-emerald-400',
        playerBubbleText
      );
    }

    // 1b. Thanh năng lượng bay nhanh đặt dọc sát cạnh nhân vật
    if (this.flightEnergyEl && this.flightEnergyFillEl && flightEnergy) {
      const pct = Math.max(0, Math.min(100, (flightEnergy.energy / Math.max(1, flightEnergy.maxEnergy)) * 100));
      const shouldShow = flightEnergy.isFlying || flightEnergy.isBoosting || pct < 99.5;
      const targetOp = shouldShow ? '1' : '0';

      if (this.lastEnergyOpacity !== targetOp) {
        this.lastEnergyOpacity = targetOp;
        this.flightEnergyEl.style.opacity = targetOp;
      }

      if (shouldShow) {
        let sx: number;
        let sy: number;
        if (isFirstPerson) {
          sx = halfW + Math.min(140, halfW * 0.34);
          sy = halfH;
        } else {
          this.projVec.set(playerPos.x, playerPos.y + 1.18, playerPos.z).project(camera);
          sx = this.projVec.z < 1 ? this.projVec.x * halfW + halfW + 58 : halfW + 58;
          sy = this.projVec.z < 1 ? -this.projVec.y * halfH + halfH : halfH;
        }
        const transformStr = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        if (this.lastEnergyTransform !== transformStr) {
          this.lastEnergyTransform = transformStr;
          this.flightEnergyEl.style.transform = transformStr;
        }

        const pctRounded = Math.round(pct * 2) / 2;
        if (this.lastEnergyPct !== pctRounded) {
          this.lastEnergyPct = pctRounded;
          this.flightEnergyFillEl.style.height = `calc(${pctRounded}% - 2px)`;
        }

        const mode = flightEnergy.isExhausted
          ? 'exhausted'
          : pct < 28
          ? 'low'
          : flightEnergy.isBoosting
          ? 'boost'
          : 'normal';
        if (this.lastEnergyMode !== mode) {
          this.lastEnergyMode = mode;
          if (mode === 'exhausted') {
            this.flightEnergyFillEl.style.background = 'linear-gradient(to top, #c2410c, #fb923c, #fde68a)';
            this.flightEnergyFillEl.style.boxShadow = '0 0 8px rgba(251, 146, 60, 0.85)';
            this.flightEnergyEl.style.borderColor = '';
            this.flightEnergyTickEl?.classList.remove('hidden');
          } else if (mode === 'low') {
            this.flightEnergyFillEl.style.background = 'linear-gradient(to top, #d97706, #fbbf24, #fef3c7)';
            this.flightEnergyFillEl.style.boxShadow = '0 0 8px rgba(251, 191, 36, 0.75)';
            this.flightEnergyTickEl?.classList.add('hidden');
          } else if (mode === 'boost') {
            this.flightEnergyFillEl.style.background = 'linear-gradient(to top, #0284c7, #38bdf8, #ffffff)';
            this.flightEnergyFillEl.style.boxShadow = '0 0 12px rgba(125, 211, 252, 0.95)';
            this.flightEnergyTickEl?.classList.add('hidden');
          } else {
            this.flightEnergyFillEl.style.background = 'linear-gradient(to top, #0284c7, #38bdf8, #e0f2fe)';
            this.flightEnergyFillEl.style.boxShadow = '0 0 6px rgba(56, 189, 248, 0.55)';
            this.flightEnergyTickEl?.classList.add('hidden');
          }
        }
      }
    }

    // 2. Tag bots & người chơi khác gần (hiện bong bóng chat trên đầu nếu đang chat trong cự ly 38m)
    const nowMs = performance.now();
    let shownBots = 0;
    for (let i = 0; i < bots.length && shownBots < 8; i++) {
      const b = bots[i];
      const bubble = b.chatBubbleText && b.chatBubbleUntil && nowMs < b.chatBubbleUntil ? b.chatBubbleText : '';
      const maxDist = bubble ? 38 : 22;
      if (Math.hypot(b.renderX - playerPos.x, b.renderZ - playerPos.z) < maxDist) {
        placeTag(b.renderX, b.renderY + 2.15, b.renderZ, b.name, 100, '#e2e8f0', 'bg-emerald-400', bubble);
        shownBots++;
      }
    }

    // 3. Tag quái vật (chỉ hiện khi quái trong tầm nhìn thực tế)
    monsters.forEach(m => {
      if (!m.mesh.visible) return;
      const d = Math.hypot(m.x - playerPos.x, m.z - playerPos.z);
      if (d < 48) {
        const op = d > 32 ? (48 - d) / 16 : 1.0;
        placeTag(m.x, m.y + 2.6, m.z, m.name, Math.round((m.hp / m.maxHp) * 100), '#fca5a5', 'bg-rose-500', '', op);
      }
    });

    // 4. Tag NPCs (chỉ hiện khi NPC đang hiển thị trong tầm nhìn)
    const activeQ = questSystem.getCurrentQuest();
    npcs.forEach(npc => {
      if (!npc.mesh.visible) return;
      const d = Math.hypot(npc.mesh.position.x - playerPos.x, npc.mesh.position.z - playerPos.z);
      const isQuestTarget = activeQ && activeQ.targetNpcId === npc.def.id;
      if (d < 48) {
        const op = d > 32 ? (48 - d) / 16 : 1.0;
        const prefix = isQuestTarget ? '⭐ [NHIỆM VỤ] ❗ ' : '✦ ';
        const bubble = isQuestTarget ? `Tìm gặp ${npc.def.name} (Nhấn [E] đối thoại)` : '';
        const titleColor = isQuestTarget ? '#fde047' : '#f8fafc';
        const targetY = (npc.mesh && npc.mesh.position) ? npc.mesh.position.y : npc.def.y;
        placeTag(npc.mesh.position.x, targetY + 2.85, npc.mesh.position.z, `${prefix}${npc.def.name}`, 100, titleColor, 'bg-amber-400', bubble, op);
      }
    });

    for (let i = tagIdx; i < this.tagPool.length; i++) {
      if (this.tagPool[i].visible) {
        this.tagPool[i].el.style.display = 'none';
        this.tagPool[i].visible = false;
      }
    }
  }
}
