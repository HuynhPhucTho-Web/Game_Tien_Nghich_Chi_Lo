import * as THREE from 'three';
import { STORY_QUESTS, QuestDef } from '../data/questData.js';
import { STORY_NPCS, NPCDef } from '../data/npcData.js';
import { eventBus } from '../core/EventBus.js';

export class QuestSystem {
  public questIndex = 0;
  public questProgress = 0;

  public getCurrentQuest(): QuestDef {
    return STORY_QUESTS[Math.min(this.questIndex, STORY_QUESTS.length - 1)];
  }

  public advanceQuest(): void {
    if (this.questIndex >= STORY_QUESTS.length) return;
    const q = this.getCurrentQuest();
    this.questProgress++;

    if (this.questProgress >= q.goal) {
      eventBus.emit('quest:completed', q);
      this.questIndex++;
      this.questProgress = 0;
    }
    eventBus.emit('quest:updated');
  }

  public checkMonsterKillQuest(): void {
    const q = this.getCurrentQuest();
    if (q && q.type === 'kill') {
      this.advanceQuest();
    }
  }

  public checkChestOpenQuest(): void {
    const q = this.getCurrentQuest();
    if (q && q.type === 'chest') {
      this.advanceQuest();
    }
  }

  public checkHuntQuest(): void {
    const q = this.getCurrentQuest();
    if (q && q.type === 'hunt') {
      this.advanceQuest();
    }
  }

  public checkSellLootQuest(): void {
    const q = this.getCurrentQuest();
    if (q && q.type === 'sell_loot') {
      this.advanceQuest();
    }
  }

  public checkBuySwordQuest(): void {
    const q = this.getCurrentQuest();
    if (q && q.type === 'buy_sword') {
      this.advanceQuest();
    }
  }

  public checkNpcTalkQuest(npcId: string): boolean {
    const q = this.getCurrentQuest();
    if (q && q.type === 'talk' && q.targetNpcId === npcId) {
      this.advanceQuest();
      return true;
    }
    return false;
  }

  public getNearestNpc(playerPos: THREE.Vector3): { npc: NPCDef; distance: number } | null {
    let bestNpc: NPCDef | null = null;
    let bestDist = Infinity;
    STORY_NPCS.forEach(n => {
      const d = Math.hypot(n.x - playerPos.x, n.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        bestNpc = n;
      }
    });
    return bestNpc ? { npc: bestNpc, distance: bestDist } : null;
  }
}
