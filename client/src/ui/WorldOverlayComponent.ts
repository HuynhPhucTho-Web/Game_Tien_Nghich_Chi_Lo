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

export class WorldOverlayComponent {
  private wrap: HTMLElement;
  private tagPool: TagSlot[] = [];
  private projVec = new THREE.Vector3();

  constructor(private poolSize = 18) {
    this.wrap = document.getElementById('world-overlay')!;
    this.initPool();
  }

  private initPool(): void {
    this.wrap.innerHTML = '';
    this.tagPool = [];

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

    const div = document.createElement('div');
    div.className = 'dmg-float text-base sm:text-lg';
    div.style.left = `${x}px`;
    div.style.top = `${y}px`;
    div.style.color = color;
    div.textContent = text;
    this.wrap.appendChild(div);
    setTimeout(() => div.remove(), 1050);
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
    isFirstPerson = false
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
      const d = Math.hypot(npc.def.x - playerPos.x, npc.def.z - playerPos.z);
      const isQuestTarget = activeQ && activeQ.targetNpcId === npc.def.id;
      if (d < 48) {
        const op = d > 32 ? (48 - d) / 16 : 1.0;
        const prefix = isQuestTarget ? '⭐ [NHIỆM VỤ] ❗ ' : '✦ ';
        const bubble = isQuestTarget ? 'Tìm gặp Tư Đồ Nam (Nhấn [E] đối thoại)' : '';
        const titleColor = isQuestTarget ? '#fde047' : '#f8fafc';
        const targetY = (npc.mesh && npc.mesh.position) ? npc.mesh.position.y : npc.def.y;
        placeTag(npc.def.x, targetY + 2.85, npc.def.z, `${prefix}${npc.def.name}`, 100, titleColor, 'bg-amber-400', bubble, op);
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
