import { eventBus } from '../core/EventBus.js';
import { GameStore } from '../bridge/GameStore.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { STORY_QUESTS } from '../data/questData.js';

export class QuestTrackerComponent {
  private chapterTagEl: HTMLElement;
  private titleEl: HTMLElement;
  private stepCounterEl: HTMLElement;
  private descEl: HTMLElement;
  private progressTextEl: HTMLElement;

  constructor(private questSystem: QuestSystem) {
    this.chapterTagEl = document.getElementById('quest-chapter-tag')!;
    this.titleEl = document.getElementById('quest-title')!;
    this.stepCounterEl = document.getElementById('quest-step-counter')!;
    this.descEl = document.getElementById('quest-desc')!;
    this.progressTextEl = document.getElementById('quest-progress-text')!;

    this.bindEvents();
    this.update();
  }

  private bindEvents(): void {
    const panel = document.getElementById('quest-tracker-panel');
    const sideTab = document.getElementById('btn-quest-side-tab');
    const toggleBtn = document.getElementById('btn-toggle-quest-body');
    const content = document.getElementById('quest-body-content');

    const setCollapsed = (collapsed: boolean) => {
      if (panel && sideTab) {
        panel.classList.toggle('hidden', collapsed);
        sideTab.classList.toggle('hidden', !collapsed);
      } else if (content && toggleBtn) {
        content.classList.toggle('hidden', collapsed);
        toggleBtn.textContent = collapsed ? '▲' : '▼';
      }
    };

    toggleBtn?.addEventListener('click', () => {
      const isCurrentlyCollapsed = panel?.classList.contains('hidden') ?? content?.classList.contains('hidden') ?? false;
      setCollapsed(!isCurrentlyCollapsed);
    });

    sideTab?.addEventListener('click', () => {
      setCollapsed(false);
    });

    document.getElementById('btn-quest-expand')?.addEventListener('click', () => {
      setCollapsed(false);
    });

    const tabMain = document.getElementById('tab-quest-main');
    const tabTrack = document.getElementById('tab-quest-track');

    tabMain?.addEventListener('click', () => {
      tabMain.classList.add('active');
      tabTrack?.classList.remove('active');
      this.update();
    });

    tabTrack?.addEventListener('click', () => {
      tabTrack.classList.add('active');
      tabMain?.classList.remove('active');
      const q = this.questSystem.getCurrentQuest();
      if (this.descEl && q) {
        this.descEl.innerHTML = `<span class="text-amber-200 font-semibold">Đang theo dõi mục tiêu:</span><br/>• <b>${q.title}</b><br/><span class="text-xs text-amber-300/90 font-mono">• Thưởng: +${q.rewardExp} Tu Vi • +${q.rewardStones} Linh Thạch</span>`;
      }
    });

    document.getElementById('btn-quest-autopath')?.addEventListener('click', () => {
      eventBus.emit('player:autopath_quest');
    });

    const talkNpcBtn = document.getElementById('btn-talk-nearest-npc');
    talkNpcBtn?.addEventListener('click', () => {
      eventBus.emit('player:interact_npc');
    });
    GameStore.subscribe((state) => {
      const nearNpc = Boolean(!state.isTransitioningMap && state.nearbyNpc);
      talkNpcBtn?.classList.toggle('hidden', !nearNpc);
      if (talkNpcBtn) {
        talkNpcBtn.title = state.nearbyNpc
          ? `Đối thoại với ${state.nearbyNpc.name} [Phím E]`
          : 'Đối thoại [Phím E]';
      }
    });

    eventBus.on('quest:updated', () => this.update());
    eventBus.on('quest:completed', () => this.update());
  }

  public update(): void {
    const q = this.questSystem.getCurrentQuest();
    if (this.chapterTagEl) this.chapterTagEl.textContent = q.chapter;
    if (this.titleEl) this.titleEl.textContent = q.title;
    if (this.stepCounterEl) {
      this.stepCounterEl.textContent = `${Math.min(this.questSystem.questIndex + 1, STORY_QUESTS.length)}/${STORY_QUESTS.length}`;
    }
    if (this.descEl) {
      this.descEl.innerHTML = this.questSystem.questIndex >= STORY_QUESTS.length
        ? 'Đã hoàn thành toàn bộ chương mở đầu! Hãy tự do khám phá 9 đảo & tu luyện Cổ Thần!'
        : q.desc;
    }
    if (this.progressTextEl) {
      this.progressTextEl.textContent = this.questSystem.questIndex >= STORY_QUESTS.length
        ? 'Hoàn tất viên mãn'
        : `Tiến độ: ${this.questSystem.questProgress}/${q.goal}`;
    }
  }
}
