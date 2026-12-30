import { eventBus } from '../core/EventBus.js';
import { GameStore } from '../bridge/GameStore.js';

export class SkillBarComponent {
  private cdOverlays: Record<number, HTMLElement> = {};

  constructor() {
    [1, 2, 3, 4].forEach(s => {
      const el = document.getElementById(`cd-skill-${s}`);
      if (el) this.cdOverlays[s] = el;
    });

    this.bindEvents();
  }

  private bindEvents(): void {
    document.getElementById('btn-main-attack')?.addEventListener('click', () => {
      eventBus.emit('player:cast_attack');
    });

    const btnSkill1El = document.getElementById('btn-skill-1');
    const aimCrosshairEl = document.getElementById('aim-crosshair-reticle');
    const aimReticleRingEl = document.getElementById('aim-reticle-ring');
    const aimReticleDotEl = document.getElementById('aim-reticle-dot');
    const aimChargeWrapEl = document.getElementById('aim-charge-bar-wrap');
    const aimChargeFillEl = document.getElementById('aim-charge-bar-fill');
    let currentIsFlying = false;
    let currentModelId = 'nam_pham_nhan';
    let currentSwordDrawn = false;
    let currentShieldActive = false;
    let isHoldingSkill1Aim = false;
    let aimPointerId: number | null = null;
    let aimLastX = 0;
    let aimLastY = 0;

    const syncCrosshair = (charge = 0) => {
      if (!aimCrosshairEl) return;
      const isFemale = currentModelId === 'nu_kiem_khach';
      const show = isHoldingSkill1Aim || (currentIsFlying && isFemale);
      aimCrosshairEl.classList.toggle('hidden', !show);
      if (show) {
        if (isHoldingSkill1Aim) {
          aimCrosshairEl.style.opacity = '1';
          const scale = 1.0 - Math.min(0.28, charge * 0.28);
          aimCrosshairEl.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
          if (aimReticleRingEl) {
            aimReticleRingEl.className = charge >= 0.99
              ? 'absolute inset-0 rounded-full border-[1.5px] border-amber-200 shadow-[0_0_12px_rgba(254,240,138,0.95)] transition-all duration-75'
              : 'absolute inset-0 rounded-full border border-rose-200/90 shadow-[0_0_8px_rgba(251,113,133,0.65)] transition-all duration-75';
          }
          if (aimReticleDotEl) {
            aimReticleDotEl.className = charge >= 0.99
              ? 'w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_10px_rgba(254,240,138,1)]'
              : 'w-1 h-1 rounded-full bg-rose-200 shadow-[0_0_6px_rgba(254,240,138,0.9)]';
          }
          aimChargeWrapEl?.classList.remove('hidden');
          if (aimChargeFillEl) {
            const pct = Math.round(Math.max(0, Math.min(1, charge)) * 100);
            aimChargeFillEl.style.width = `${pct}%`;
            aimChargeFillEl.style.background = charge >= 0.99
              ? 'linear-gradient(to right, #fb7185, #fde68a, #ffffff)'
              : 'linear-gradient(to right, #fb7185, #fda4af, #fef08a)';
            aimChargeFillEl.style.boxShadow = charge >= 0.99 ? '0 0 8px rgba(254,240,138,0.95)' : 'none';
          }
        } else {
          aimCrosshairEl.style.opacity = '0.45';
          aimCrosshairEl.style.transform = 'translate(-50%, -50%) scale(1)';
          if (aimReticleRingEl) {
            aimReticleRingEl.className = 'absolute inset-0 rounded-full border border-white/65 transition-all duration-100';
          }
          if (aimReticleDotEl) {
            aimReticleDotEl.className = 'w-1 h-1 rounded-full bg-amber-100/90 shadow-[0_0_4px_rgba(255,255,255,0.85)]';
          }
          aimChargeWrapEl?.classList.add('hidden');
        }
      } else {
        aimChargeWrapEl?.classList.add('hidden');
      }
    };

    if (btnSkill1El) {
      btnSkill1El.addEventListener('pointerdown', (e) => {
        if (currentModelId !== 'nu_kiem_khach' || isHoldingSkill1Aim) return;
        e.preventDefault();
        e.stopPropagation();
        isHoldingSkill1Aim = true;
        aimPointerId = e.pointerId;
        aimLastX = e.clientX;
        aimLastY = e.clientY;
        try { btnSkill1El.setPointerCapture(e.pointerId); } catch {}
        syncCrosshair(0);
        eventBus.emit('player:skill1_aim_start');
      });

      btnSkill1El.addEventListener('pointermove', (e) => {
        if (!isHoldingSkill1Aim || e.pointerId !== aimPointerId) return;
        e.preventDefault();
        e.stopPropagation();
        const dx = e.clientX - aimLastX;
        const dy = e.clientY - aimLastY;
        aimLastX = e.clientX;
        aimLastY = e.clientY;
        if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
          eventBus.emit('camera:orbit', { dx: dx * 1.45, dy: dy * 1.45 });
        }
      });

      const releaseAim = (e: PointerEvent) => {
        if (!isHoldingSkill1Aim || e.pointerId !== aimPointerId) return;
        e.preventDefault();
        e.stopPropagation();
        isHoldingSkill1Aim = false;
        aimPointerId = null;
        try { btnSkill1El.releasePointerCapture(e.pointerId); } catch {}
        syncCrosshair(0);
        eventBus.emit('player:skill1_aim_end');
      };

      btnSkill1El.addEventListener('pointerup', releaseAim);
      btnSkill1El.addEventListener('pointercancel', releaseAim);

      // Giữ click thường cho nhân vật nam (nhân vật nữ dùng nhấn giữ kéo cung -> thả mới bắn!)
      btnSkill1El.addEventListener('click', () => {
        if (currentModelId !== 'nu_kiem_khach') {
          eventBus.emit('player:cast_skill', 1);
        }
      });
    }

    eventBus.on('player:skill1_aim_keyboard', (holding: boolean) => {
      if (currentModelId !== 'nu_kiem_khach') return;
      isHoldingSkill1Aim = holding;
      syncCrosshair(0);
    });

    eventBus.on('player:bow_charge_update', (charge: number) => {
      if (isHoldingSkill1Aim) {
        syncCrosshair(charge);
      }
    });
    document.getElementById('btn-skill-2')?.addEventListener('click', () => eventBus.emit('player:cast_skill', 2));
    document.getElementById('btn-skill-3')?.addEventListener('click', () => {
      if (currentModelId === 'nu_kiem_khach') {
        eventBus.emit('player:toggle_sword_crouch');
      } else {
        eventBus.emit('player:cast_skill', 3);
      }
    });
    document.getElementById('btn-skill-4')?.addEventListener('click', () => eventBus.emit('player:cast_skill', 4));

    document.getElementById('btn-phap-bao')?.addEventListener('click', () => {
      eventBus.emit('player:toggle_phap_bao');
    });

    document.getElementById('btn-dodge-roll')?.addEventListener('click', () => {
      eventBus.emit('player:dodge_roll');
    });

    document.getElementById('btn-dodge-right')?.addEventListener('click', () => {
      eventBus.emit('player:dodge_right');
    });

    document.getElementById('btn-dodge-left')?.addEventListener('click', () => {
      eventBus.emit('player:dodge_left');
    });

    const wrapInteractAction = document.getElementById('wrap-interact-action');
    const btnInteractAction = document.getElementById('btn-interact-action');
    GameStore.subscribe((state) => {
      const canInteract = Boolean(
        !state.isTransitioningMap && (state.nearbyNpc || state.nearbyPortal || state.nearbyChest)
      );
      wrapInteractAction?.classList.toggle('hidden', !canInteract);
      if (btnInteractAction) {
        if (state.nearbyNpc) {
          btnInteractAction.title = `Trò chuyện với ${state.nearbyNpc.name} [Phím E]`;
        } else if (state.nearbyPortal) {
          btnInteractAction.title = `Vào ${state.nearbyPortal.name} [Phím E]`;
        } else if (state.nearbyChest) {
          btnInteractAction.title = `Mở ${state.nearbyChest.label} [Phím E]`;
        } else {
          btnInteractAction.title = 'Tương Tác / Đàm Đạo [Phím E]';
        }
      }
    });

    document.getElementById('btn-interact-action')?.addEventListener('click', () => {
      eventBus.emit('player:interact_npc');
    });

    const jumpBtn = document.getElementById('btn-jump-ascend');
    const flyAscendBtn = document.getElementById('btn-fly-ascend');
    const startJump = (e: Event) => {
      e.preventDefault();
      eventBus.emit('player:jump_start');
    };
    const endJump = (e?: Event) => {
      if (e?.type === 'touchend') e.preventDefault();
      eventBus.emit('player:jump_end');
    };
    [jumpBtn, flyAscendBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('mousedown', startJump);
      btn.addEventListener('mouseup', endJump);
      btn.addEventListener('mouseleave', endJump);
      btn.addEventListener('touchstart', startJump, { passive: false });
      btn.addEventListener('touchend', endJump);
      btn.addEventListener('touchcancel', endJump);
    });

    const descendBtn = document.getElementById('btn-fly-descend');
    if (descendBtn) {
      const startDescend = (e: Event) => {
        e.preventDefault();
        eventBus.emit('player:descend_start');
      };
      const endDescend = () => {
        eventBus.emit('player:descend_end');
      };

      descendBtn.addEventListener('mousedown', startDescend);
      descendBtn.addEventListener('mouseup', endDescend);
      descendBtn.addEventListener('mouseleave', endDescend);
      descendBtn.addEventListener('touchstart', startDescend, { passive: false });
      descendBtn.addEventListener('touchend', endDescend);
      descendBtn.addEventListener('touchcancel', endDescend);
    }

    document.getElementById('btn-fly-stop')?.addEventListener('click', () => {
      eventBus.emit('player:toggle_flight');
    });

    const wrapJumpGround = document.getElementById('wrap-jump-ground');
    const wrapFlyAscend = document.getElementById('wrap-fly-ascend');
    const wrapFlyDescend = document.getElementById('wrap-fly-descend');
    const wrapFlyStop = document.getElementById('wrap-fly-stop');
    const wrapMainAttack = document.getElementById('wrap-main-attack');
    const wrapSkill1 = document.getElementById('wrap-skill-1');
    const wrapSkill2 = document.getElementById('wrap-skill-2');
    const wrapDodgeRoll = document.getElementById('wrap-dodge-roll');
    const wrapDodgeRight = document.getElementById('wrap-dodge-right');
    const wrapDodgeLeft = document.getElementById('wrap-dodge-left');
    const wrapSkill3 = document.getElementById('wrap-skill-3');
    const btnSkill1 = document.getElementById('btn-skill-1');
    const iconSkill1 = document.getElementById('icon-skill-1');
    const actionMenuRoot = document.getElementById('hud-action-menu-root');

    const syncSkill1Visual = () => {
      if (!btnSkill1 || !iconSkill1) return;
      const btnSkill2 = document.getElementById('btn-skill-2') as HTMLButtonElement | null;
      const btnSkill3 = document.getElementById('btn-skill-3') as HTMLButtonElement | null;
      if (currentModelId === 'nu_kiem_khach') {
        btnSkill1.title = 'Xích Quang Tiễn [Phím 1] — Nhấn giữ kéo cung, thả để bắn';
        if (btnSkill2) {
          btnSkill2.title = currentSwordDrawn
            ? 'Kiếm Trảm Liên Hoàn [Phím 2] — Cầm kiếm chém 2 nhịp lưỡi liềm'
            : 'Kiếm Trảm Liên Hoàn [Phím 2] — Hãy rút kiếm ra trước khi dùng!';
          btnSkill2.disabled = !currentSwordDrawn;
          btnSkill2.classList.toggle('grayscale', !currentSwordDrawn);
          btnSkill2.classList.toggle('opacity-40', !currentSwordDrawn);
          btnSkill2.classList.toggle('brightness-50', !currentSwordDrawn);
          btnSkill2.classList.toggle('cursor-not-allowed', !currentSwordDrawn);
        }
        if (btnSkill3) {
          btnSkill3.title = currentShieldActive
            ? 'Hủy Kiếm Thuẫn [Phím 3]'
            : 'Kiếm Thuẫn Đỡ Đòn [Phím 3] — 95 MP, độ bền 300 (dùng được cả khi không cầm kiếm)';
          btnSkill3.disabled = false;
          btnSkill3.classList.remove('grayscale', 'opacity-40', 'brightness-50', 'cursor-not-allowed');
          btnSkill3.classList.toggle('ring-2', currentShieldActive);
          btnSkill3.classList.toggle('ring-rose-400', currentShieldActive);
          const svg3 = btnSkill3.querySelector('svg');
          if (svg3) {
            if (currentShieldActive) {
              // Khi chiêu đang mở: hiện dấu X đỏ rõ ràng ngay trên nút để hủy chiêu!
              svg3.innerHTML = `
                <circle cx="16" cy="16" r="13" fill="#4c0519" fill-opacity="0.72" stroke="#fb7185" stroke-width="2"/>
                <path d="M11 11 L21 21 M21 11 L11 21" stroke="#fecdd3" stroke-width="3" stroke-linecap="round"/>
              `;
            } else {
              svg3.innerHTML = `
                <path d="M16 3 L26 7 V15 C26 21.5 21.6 26.8 16 29 C10.4 26.8 6 21.5 6 15 V7 L16 3 Z" fill="#451a03" fill-opacity="0.65" stroke="#fcd34d" stroke-width="2"/>
                <path d="M16 8 V22 M11 15 H21" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>
              `;
            }
          }
        }
        iconSkill1.innerHTML = `
          <circle cx="16" cy="16" r="14" fill="#4c0519" fill-opacity="0.45"/>
          <path d="M5 16 H25" stroke="#fb7185" stroke-width="3.2" stroke-linecap="round"/>
          <path d="M7 16 H25" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round"/>
          <path d="M20 10 L28 16 L20 22 L22.5 16 Z" fill="#fff1f2"/>
          <circle cx="8" cy="16" r="2.6" fill="#fde68a"/>
        `;
      } else {
        btnSkill1.title = 'Huyền Nguyệt Cước [Phím 1]';
        if (btnSkill2) {
          btnSkill2.title = 'Vạn Kiếm Quy Tông [Phím 2]';
          btnSkill2.disabled = false;
          btnSkill2.classList.remove('grayscale', 'opacity-40', 'brightness-50', 'cursor-not-allowed');
        }
        if (btnSkill3) {
          btnSkill3.title = 'Tụ Linh Hộ Thể [Phím 3]';
          btnSkill3.disabled = false;
          btnSkill3.classList.remove('grayscale', 'opacity-40', 'brightness-50', 'cursor-not-allowed');
        }
        iconSkill1.innerHTML = `
          <circle cx="16" cy="16" r="14" fill="#3b0764" fill-opacity="0.35"/>
          <path d="M7 18 C9 9, 21 7, 25 15 C22 12, 13 13, 11 21 Z" fill="#c084fc"/>
          <circle cx="16" cy="16" r="3.2" fill="#f3e8ff"/>
        `;
      }
    };

    let canDismountJump = false;

    const syncFlightButtons = (isFlying: boolean) => {
      currentIsFlying = isFlying;
      const isFemale = currentModelId === 'nu_kiem_khach';

      // Nút Bay lên, Hạ xuống chỉ hiện khi đang bay; nút Ngừng bay / Hạ kiếm chỉ hiện khi đang bay VÀ gần mặt đất
      wrapFlyAscend?.classList.toggle('hidden', !isFlying);
      wrapFlyDescend?.classList.toggle('hidden', !isFlying);
      wrapFlyStop?.classList.toggle('hidden', !isFlying || !canDismountJump);

      // Khi đang bay: ẩn các nút đánh thường & skill mặt đất (2, 3, Nhảy đất)
      wrapJumpGround?.classList.toggle('hidden', isFlying);
      wrapMainAttack?.classList.toggle('hidden', isFlying);
      wrapSkill2?.classList.toggle('hidden', isFlying);
      wrapDodgeRoll?.classList.toggle('hidden', isFlying);
      wrapDodgeRight?.classList.toggle('hidden', isFlying);
      wrapDodgeLeft?.classList.toggle('hidden', isFlying);
      wrapSkill3?.classList.toggle('hidden', isFlying);

      // Skill 1 khi bay CHỈ hiện cho nhân vật nữ (nu_kiem_khach) với Xích Quang Tiễn!
      wrapSkill1?.classList.toggle('hidden', isFlying && !isFemale);
      if (wrapSkill1) {
        if (isFlying && isFemale) {
          wrapSkill1.style.right = '58px';
          wrapSkill1.style.bottom = '86px';
        } else {
          wrapSkill1.style.right = '131px';
          wrapSkill1.style.bottom = '31px';
        }
      }

      // Menu Hành Động LUÔN hiện (tự chuyển sang nhóm Ngự Kiếm khi bay)
      actionMenuRoot?.classList.remove('hidden');
      syncSkill1Visual();
      syncCrosshair();
    };

    syncFlightButtons(false);
    eventBus.on('player:flight_state', syncFlightButtons);
    eventBus.on('player:can_dismount_jump_change', (canJump: boolean) => {
      canDismountJump = Boolean(canJump);
      wrapFlyStop?.classList.toggle('hidden', !currentIsFlying || !canDismountJump);
    });
    eventBus.on('player:model_changed', (modelId: string) => {
      currentModelId = modelId || 'nam_pham_nhan';
      syncSkill1Visual();
      syncFlightButtons(currentIsFlying);
    });
    eventBus.on('player:sword_state_change', (isDrawn: boolean) => {
      currentSwordDrawn = Boolean(isDrawn);
      syncSkill1Visual();
    });
    eventBus.on('player:sword_crouch_change', (active: boolean) => {
      currentShieldActive = Boolean(active);
      syncSkill1Visual();
    });
  }

  public updateCooldowns(cooldowns: Record<number, number>): void {
    const now = performance.now();
    [1, 2, 3, 4].forEach(s => {
      const overlay = this.cdOverlays[s];
      if (!overlay) return;
      const rem = (cooldowns[s] - now) / 1000;
      if (rem > 0.05) {
        overlay.style.opacity = '1';
        overlay.textContent = rem.toFixed(1) + 's';
      } else {
        overlay.style.opacity = '0';
      }
    });
  }
}
