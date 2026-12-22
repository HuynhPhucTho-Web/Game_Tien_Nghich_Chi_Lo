import { firebaseCharacter, CharacterDef, AVATAR_ICONS, DEFAULT_AVATAR_PATH, resolveCharacterAvatar } from '../../services/firebaseCharacterService.js';
import { UserProfile } from '../../services/firebaseAuthService.js';
import { CHARACTER_MODELS, getCharacterModel } from '../../data/characterCatalog.js';
import { CharacterPreview3D } from './CharacterPreview3D.js';

type ViewMode = 'list' | 'create';
type CreateTab = 'appearance' | 'profile';

export class CharacterSelectComponent {
  private element: HTMLElement | null = null;
  public characters: CharacterDef[] = [];
  public selectedCharacter: CharacterDef | null = null;
  private currentUser: UserProfile | null = null;

  private viewMode: ViewMode = 'list';
  private createTab: CreateTab = 'appearance';
  private draftModelId: string = CHARACTER_MODELS[0].id;
  private draftSkinId: string = CHARACTER_MODELS[0].defaultSkinId;
  private preview3D: CharacterPreview3D | null = null;

  private onEnterGameCallback?: (char: CharacterDef) => void;
  private onBackCallback?: () => void;

  constructor(
    private parentContainer: HTMLElement,
    onEnterGame?: (char: CharacterDef) => void,
    onBack?: () => void
  ) {
    this.onEnterGameCallback = onEnterGame;
    this.onBackCallback = onBack;
    this.render();
    this.bindEvents();
  }

  public render(): void {
    const html = `
      <div id="step-view-3" class="step-view-panel hidden max-w-4xl w-full max-h-[88vh] flex flex-col mmorpg-dark-box p-4 sm:p-6 text-amber-100 overflow-hidden">
        <!-- Header -->
        <div class="flex flex-col sm:flex-row items-center justify-between pb-2.5 border-b border-amber-400/30 mb-3 gap-2 shrink-0">
          <div>
            <div class="inline-block px-2.5 py-0.5 rounded-full bg-amber-800/40 border border-amber-400/40 text-amber-200 text-[10px] font-semibold uppercase tracking-wider mb-0.5">
              BƯỚC 3 – CHỌN &amp; KHỞI TẠO ĐẠO THÂN
            </div>
            <h2 id="step3-heading" class="font-xianxia text-lg sm:text-xl font-bold text-amber-200">
              Danh Sách Nhân Vật · Xem Trước 3D
            </h2>
          </div>
          <div class="text-right text-xs">
            <span class="text-slate-400">Máy chủ:</span>
            <b class="text-amber-300 font-semibold ml-1">S1 - Triệu Quốc</b>
          </div>
        </div>

        <!-- MODE A: DANH SÁCH NHÂN VẬT + PREVIEW 3D TRỰC TIẾP -->
        <div id="mode-list-view" class="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1 min-h-0 overflow-y-auto pr-0.5">
          <!-- Cột trái: Danh sách nhân vật đã tạo -->
          <div class="md:col-span-5 bg-black/50 border border-amber-400/30 rounded-xl p-3 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="font-xianxia font-bold text-sm text-amber-300">Nhân Vật Đã Tạo</span>
                <span id="char-count-badge" class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">0/3</span>
              </div>
              <div id="character-list-box" class="space-y-2 max-h-60 overflow-y-auto pr-1">
                <div class="text-xs text-slate-400 text-center py-6">Đang tải danh sách nhân vật...</div>
              </div>
            </div>

            <div class="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap gap-2">
              <button id="btn-show-create-form" type="button" class="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-400/40 text-amber-200 font-semibold text-xs transition cursor-pointer">
                ➕ Tạo Nhân Vật Mới
              </button>
              <button id="btn-rename-char" type="button" class="px-2.5 py-2 rounded-lg bg-amber-950/70 hover:bg-amber-900 border border-amber-400/40 text-amber-200 font-semibold text-xs transition cursor-pointer hidden">
                ✏️ Đổi Tên
              </button>
              <button id="btn-delete-char" type="button" class="px-2.5 py-2 rounded-lg bg-red-950/80 hover:bg-red-900 border border-red-500/40 text-red-300 font-semibold text-xs transition cursor-pointer hidden">
                🗑️ Xóa
              </button>
            </div>
          </div>

          <!-- Cột phải: Khung 3D Idel + Đổi Nhân Vật & Trang Phục Trực Tiếp -->
          <div class="md:col-span-7 bg-black/55 border border-amber-400/30 rounded-xl p-3 flex flex-col gap-2.5">
            <div class="relative w-full h-52 sm:h-56 rounded-xl bg-gradient-to-b from-slate-900/90 via-slate-950 to-black border border-amber-400/25 overflow-hidden">
              <div id="list-preview-3d-slot" class="w-full h-full"></div>
              <div class="absolute top-2 left-2.5 px-2 py-0.5 rounded-md bg-black/60 border border-amber-400/30 text-[10px] text-amber-200 pointer-events-none">
                <span id="preview-char-label">Nam Phàm Nhân</span> · Kéo xoay • Thu phóng
              </div>
            </div>

            <!-- Đổi nhanh Hình tượng & Màu Đạo Bào trực tiếp trên 3D -->
            <div class="space-y-2">
              <div>
                <div class="text-[11px] font-semibold text-amber-300 mb-1">Đổi Hình Tượng Nhân Vật</div>
                <div id="list-model-grid" class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  ${this.renderModelCardsHtml('list', this.draftModelId)}
                </div>
              </div>
              <div>
                <div class="text-[11px] font-semibold text-amber-300 mb-1">Đổi Màu Đạo Bào (Cập Nhật 3D Trực Tiếp)</div>
                <div id="list-robe-grid" class="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  ${this.renderCompactRobeCardsHtml('list', this.draftModelId, this.draftSkinId)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- MODE B: TẠO NHÂN VẬT MỚI (2 TAB GỌN NHẸ) -->
        <div id="mode-create-view" class="hidden flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto pr-0.5">
          <!-- Tab Switcher + Back to List -->
          <div class="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div class="inline-flex p-1 rounded-xl bg-white/15 border border-white/35 backdrop-blur-xl">
              <button id="btn-create-tab-appearance" type="button" class="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition cursor-pointer">
                1. Ngoại Hình 3D &amp; Đạo Bào
              </button>
              <button id="btn-create-tab-profile" type="button" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer">
                2. Đạo Hiệu, Hệ Phái &amp; Avatar
              </button>
            </div>
            <button id="btn-back-to-list" type="button" class="hidden px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-slate-200 cursor-pointer">
              ⬅ Quay Lại Danh Sách
            </button>
          </div>

          <!-- TAB 1: NGOẠI HÌNH 3D + CHỌN NHÂN VẬT & ROBE -->
          <div id="create-pane-appearance" class="grid grid-cols-1 md:grid-cols-12 gap-4 bg-black/55 border border-amber-400/30 rounded-xl p-3.5">
            <div class="md:col-span-5 relative h-56 sm:h-64 rounded-xl bg-gradient-to-b from-slate-900/90 via-slate-950 to-black border border-amber-400/25 overflow-hidden">
              <div id="create-preview-3d-slot" class="w-full h-full"></div>
              <div class="absolute top-2 left-2.5 px-2 py-0.5 rounded-md bg-black/60 border border-amber-400/30 text-[10px] text-amber-200 pointer-events-none">
                Xem trước 3D · Kéo xoay • Thu phóng
              </div>
            </div>

            <div class="md:col-span-7 flex flex-col justify-between gap-3">
              <div class="space-y-3">
                <div>
                  <div class="flex items-center justify-between mb-1.5">
                    <label class="text-xs font-semibold text-amber-300">Chọn Nhân Vật (Hình Tượng 3D)</label>
                    <span class="text-[10px] text-slate-400">${CHARACTER_MODELS.length} hình tượng</span>
                  </div>
                  <div id="create-model-grid" class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    ${this.renderModelCardsHtml('create', this.draftModelId)}
                  </div>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-amber-300 mb-1.5">Trang Phục &amp; Màu Đạo Bào (Robe)</label>
                  <div id="create-robe-grid" class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    ${this.renderFullRobeCardsHtml('create', this.draftModelId, this.draftSkinId)}
                  </div>
                </div>
              </div>

              <div class="flex justify-end pt-1">
                <button id="btn-next-to-profile" type="button" class="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow hover:brightness-110 transition cursor-pointer">
                  Tiếp Theo: Thông Tin Đạo Thân ➔
                </button>
              </div>
            </div>
          </div>

          <!-- TAB 2: ĐẠO HIỆU, HỆ PHÁI, LINH CĂN & AVATAR -->
          <div id="create-pane-profile" class="hidden bg-white/12 border border-white/30 backdrop-blur-xl rounded-xl p-4 space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-amber-200 mb-1">Đạo Hiệu Nhân Vật (Tôn Danh)</label>
                <input id="input-new-char-name" type="text" maxlength="16" placeholder="Nhập tên đạo hiệu..." value="Vương Lâm"
                       class="w-full px-3 py-2 bg-white/15 border border-white/40 backdrop-blur-xl rounded-lg text-white placeholder-white/65 text-sm focus:outline-none focus:bg-white/25 focus:border-white/80" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-amber-200 mb-1">Thiên Phú Linh Căn</label>
                <select id="select-char-root" class="w-full px-3 py-2 bg-white/15 border border-white/40 backdrop-blur-xl rounded-lg text-white text-xs focus:outline-none focus:bg-white/25 focus:border-white/80 [&>option]:bg-slate-900 [&>option]:text-white">
                  <option value="Thiên Linh Căn (Thủy • Lôi)">Thiên Linh Căn (Thủy • Lôi) - Tu vi +20%</option>
                  <option value="Cực Phẩm Hỏa Linh Căn">Cực Phẩm Hỏa Căn - Sát thương Hỏa Diễm</option>
                  <option value="Phong Lôi Dị Linh Căn">Phong Lôi Linh Căn - Tốc độ &amp; né tránh</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-amber-300 mb-1.5">Hệ Phái Tu Chân Khởi Đầu</label>
              <div class="grid grid-cols-3 gap-2">
                <label class="faction-choice-card p-2 rounded-lg border-2 border-amber-400 bg-amber-950/40 flex flex-col items-center text-center cursor-pointer transition">
                  <input type="radio" name="char_faction" value="Vô Cực Kiếm Tôn" checked class="hidden" />
                  <span class="text-lg">⚔️</span>
                  <span class="font-bold text-xs text-amber-200">Kiếm Tu</span>
                  <span class="text-[9px] text-slate-300">Ngự Kiếm • Bạo Kích</span>
                </label>
                <label class="faction-choice-card p-2 rounded-lg border border-slate-700 bg-slate-900/80 flex flex-col items-center text-center cursor-pointer transition">
                  <input type="radio" name="char_faction" value="Cổ Thần Luyện Thể" class="hidden" />
                  <span class="text-lg">🗿</span>
                  <span class="font-bold text-xs text-rose-200">Cổ Thần</span>
                  <span class="text-[9px] text-slate-300">Thể Phách • Sinh Lực</span>
                </label>
                <label class="faction-choice-card p-2 rounded-lg border border-slate-700 bg-slate-900/80 flex flex-col items-center text-center cursor-pointer transition">
                  <input type="radio" name="char_faction" value="Thái Hư Pháp Sư" class="hidden" />
                  <span class="text-lg">🔮</span>
                  <span class="font-bold text-xs text-cyan-200">Pháp Tu</span>
                  <span class="text-[9px] text-slate-300">Linh Lực • Ngũ Hành</span>
                </label>
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="block text-xs font-semibold text-amber-300">Ảnh Đại Diện (Avatar)</label>
                <span class="text-[10px] text-slate-400">Mặc định dùng Avatar Google nếu có</span>
              </div>
              <div id="avatar-picker-grid" class="grid grid-cols-6 sm:grid-cols-9 gap-1.5 max-h-24 overflow-y-auto p-1.5 rounded-lg bg-slate-950/70 border border-slate-800">
                <label id="avatar-google-option" class="avatar-choice-card hidden relative rounded-lg p-0.5 border border-slate-700 bg-slate-900/80 cursor-pointer transition hover:border-amber-300" title="Dùng Avatar Google Gmail">
                  <input type="radio" name="char_avatar" value="__google__" class="hidden" />
                  <img id="avatar-google-img" src="${DEFAULT_AVATAR_PATH}" alt="Google Avatar" class="w-9 h-9 rounded-md object-cover mx-auto" />
                  <span class="block text-[8px] text-center text-cyan-300 font-semibold mt-0.5 truncate">Google</span>
                </label>
                ${AVATAR_ICONS.map((iconPath, idx) => `
                  <label class="avatar-choice-card relative rounded-lg p-0.5 ${idx === 0 ? 'border-2 border-amber-400 bg-amber-950/40' : 'border border-slate-700 bg-slate-900/80'} cursor-pointer transition hover:border-amber-300" title="Avatar ${idx + 1}">
                    <input type="radio" name="char_avatar" value="${iconPath}" ${idx === 0 ? 'checked' : ''} class="hidden" />
                    <img src="${iconPath}" alt="Avatar ${idx + 1}" class="w-9 h-9 rounded-md object-cover mx-auto" />
                  </label>
                `).join('')}
              </div>
            </div>

            <div class="flex items-center justify-between gap-2 pt-1">
              <button id="btn-back-to-appearance" type="button" class="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-slate-200 cursor-pointer">
                ⬅ Quay Lại Ngoại Hình
              </button>
              <button id="btn-submit-create-char" type="button" class="flex-1 py-2.5 rounded-lg bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow hover:brightness-110 transition cursor-pointer">
                ✦ XÁC NHẬN KHỞI TẠO &amp; VÀO GAME ✦
              </button>
            </div>
          </div>
        </div>

        <!-- Footer navigation -->
        <div class="mt-3 pt-2.5 border-t border-amber-400/20 flex justify-between items-center shrink-0">
          <button id="btn-step3-back" type="button" class="text-xs text-slate-400 hover:text-amber-200 cursor-pointer">⬅ Đổi Tài Khoản</button>
          <button id="btn-step3-enter-game" type="button" class="px-6 py-2 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-500 text-white font-extrabold text-sm shadow-xl hover:brightness-110 transition cursor-pointer">
            BẮT ĐẦU TU TIÊN ➔
          </button>
        </div>
      </div>

      <!-- Custom Popup: Đổi Tên Đạo Hiệu -->
      <div id="char-rename-popup" class="hidden fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
        <div class="w-full max-w-sm rounded-2xl bg-white/15 border border-white/40 backdrop-blur-2xl p-4 sm:p-5 shadow-2xl">
          <h3 class="font-xianxia text-base font-bold text-amber-200 mb-2">✏️ Đổi Đạo Hiệu Nhân Vật</h3>
          <p class="text-xs text-white/80 mb-3">Nhập tôn danh mới cho đạo thân đang chọn (tối đa 18 ký tự):</p>
          <input id="input-rename-popup" type="text" maxlength="18" class="w-full px-3 py-2 rounded-lg bg-white/20 border border-white/45 backdrop-blur-xl text-white placeholder-white/65 text-sm focus:outline-none focus:bg-white/30 focus:border-white/85 mb-4" />
          <div class="flex items-center justify-end gap-2">
            <button id="btn-rename-cancel" type="button" class="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer">Hủy</button>
            <button id="btn-rename-confirm" type="button" class="px-4 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-bold text-xs cursor-pointer">Xác Nhận</button>
          </div>
        </div>
      </div>

      <!-- Custom Popup: Xóa Nhân Vật -->
      <div id="char-delete-popup" class="hidden fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
        <div class="w-full max-w-sm rounded-2xl bg-white/15 border border-red-300/50 backdrop-blur-2xl p-4 sm:p-5 shadow-2xl">
          <h3 class="font-xianxia text-base font-bold text-red-400 mb-2">🗑️ Xác Nhận Xóa Đạo Thân</h3>
          <p id="text-delete-popup" class="text-xs text-slate-200 mb-4 leading-relaxed"></p>
          <div class="flex items-center justify-end gap-2">
            <button id="btn-delete-cancel" type="button" class="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer">Giữ Lại</button>
            <button id="btn-delete-confirm" type="button" class="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer">Xóa Vĩnh Viễn</button>
          </div>
        </div>
      </div>

      <!-- Custom Popup: Thông Báo -->
      <div id="char-notice-popup" class="hidden fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
        <div class="w-full max-w-sm rounded-2xl bg-white/15 border border-white/40 backdrop-blur-2xl p-4 sm:p-5 shadow-2xl">
          <h3 class="font-xianxia text-base font-bold text-amber-200 mb-2">✦ Thông Báo</h3>
          <p id="text-notice-popup" class="text-xs text-slate-200 mb-4 leading-relaxed"></p>
          <div class="flex justify-end">
            <button id="btn-notice-ok" type="button" class="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer">Đã Hiểu</button>
          </div>
        </div>
      </div>
    `;

    this.parentContainer.insertAdjacentHTML('beforeend', html);
    this.element = document.getElementById('step-view-3');
    this.preview3D = new CharacterPreview3D(300, 220);
  }

  private renderModelCardsHtml(prefix: 'list' | 'create', activeModelId: string): string {
    return CHARACTER_MODELS.map((model) => {
      const active = model.id === activeModelId;
      return `
        <button type="button" data-prefix="${prefix}" data-model-id="${model.id}" class="${prefix}-model-card p-1.5 rounded-lg ${active ? 'border-2 border-amber-400 bg-amber-950/50' : 'border border-slate-700 bg-slate-900/80'} flex items-center gap-2 text-left cursor-pointer transition hover:border-amber-300">
          <img src="${model.avatar}" alt="${model.name}" class="w-9 h-9 rounded-md object-cover border border-amber-400/50 bg-slate-950 shrink-0" />
          <div class="min-w-0">
            <span class="block font-bold text-[11px] text-amber-200 truncate">${model.name}</span>
            <span class="block text-[9px] text-cyan-300/90 truncate">${model.title}</span>
          </div>
        </button>
      `;
    }).join('');
  }

  private renderCompactRobeCardsHtml(prefix: 'list' | 'create', modelId: string, activeSkinId: string): string {
    const model = getCharacterModel(modelId);
    return model.skins.map((skin) => {
      const active = skin.id === activeSkinId;
      return `
        <button type="button" data-prefix="${prefix}" data-skin-id="${skin.id}" title="${skin.label} - ${skin.desc}" class="${prefix}-robe-card relative p-1.5 rounded-lg ${active ? 'border-2 border-amber-400 bg-amber-950/50' : 'border border-slate-700 bg-slate-900/80'} flex flex-col items-center cursor-pointer transition hover:border-amber-300">
          <img src="${skin.robePreview}" alt="${skin.label}" class="w-9 h-9 object-contain" />
          <span class="text-[9px] text-amber-100 truncate w-full text-center mt-0.5">${skin.label}</span>
          <span class="absolute top-1 right-1 w-2 h-2 rounded-full border border-white/80" style="background:${skin.colorHex};"></span>
        </button>
      `;
    }).join('');
  }

  private renderFullRobeCardsHtml(prefix: 'list' | 'create', modelId: string, activeSkinId: string): string {
    const model = getCharacterModel(modelId);
    return model.skins.map((skin) => {
      const active = skin.id === activeSkinId;
      return `
        <button type="button" data-prefix="${prefix}" data-skin-id="${skin.id}" class="${prefix}-robe-card p-1.5 rounded-lg ${active ? 'border-2 border-amber-400 bg-amber-950/50' : 'border border-slate-700 bg-slate-900/80'} flex items-center gap-2 text-left cursor-pointer transition hover:border-amber-300">
          <div class="relative w-9 h-9 rounded-md overflow-hidden border border-amber-400/40 bg-slate-950 shrink-0">
            <img src="${skin.robePreview}" alt="${skin.label}" class="w-full h-full object-contain p-0.5" />
            <span class="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border border-white/80" style="background:${skin.colorHex};"></span>
          </div>
          <div class="min-w-0">
            <span class="block font-bold text-[11px] text-amber-200 truncate">${skin.label}</span>
            <span class="block text-[9px] text-slate-300 truncate">${skin.desc}</span>
          </div>
        </button>
      `;
    }).join('');
  }

  private bindEvents(): void {
    document.getElementById('btn-step3-back')?.addEventListener('click', () => {
      this.preview3D?.stop();
      if (this.onBackCallback) this.onBackCallback();
    });

    document.getElementById('btn-step3-enter-game')?.addEventListener('click', () => {
      if (!this.selectedCharacter) {
        this.showNoticePopup('Đạo hữu vui lòng chọn hoặc khởi tạo một nhân vật trước khi nhập thế!');
        return;
      }
      this.preview3D?.stop();
      this.onEnterGameCallback?.(this.selectedCharacter);
    });

    document.getElementById('btn-show-create-form')?.addEventListener('click', () => {
      this.setViewMode('create', 'appearance');
    });

    document.getElementById('btn-back-to-list')?.addEventListener('click', () => {
      this.setViewMode('list');
    });

    document.getElementById('btn-create-tab-appearance')?.addEventListener('click', () => {
      this.setCreateTab('appearance');
    });
    document.getElementById('btn-create-tab-profile')?.addEventListener('click', () => {
      this.setCreateTab('profile');
    });
    document.getElementById('btn-next-to-profile')?.addEventListener('click', () => {
      this.setCreateTab('profile');
    });
    document.getElementById('btn-back-to-appearance')?.addEventListener('click', () => {
      this.setCreateTab('appearance');
    });

    document.getElementById('btn-submit-create-char')?.addEventListener('click', () => {
      this.handleCreateCharacter();
    });

    // Faction cards
    const factionCards = this.element?.querySelectorAll('.faction-choice-card');
    factionCards?.forEach(card => {
      card.addEventListener('click', () => {
        factionCards.forEach(c => {
          c.classList.remove('border-2', 'border-amber-400', 'bg-amber-950/40');
          c.classList.add('border', 'border-slate-700', 'bg-slate-900/80');
        });
        card.classList.remove('border', 'border-slate-700', 'bg-slate-900/80');
        card.classList.add('border-2', 'border-amber-400', 'bg-amber-950/40');
        const radio = card.querySelector('input[type="radio"]') as HTMLInputElement;
        if (radio) radio.checked = true;
      });
    });

    // Avatar cards
    const avatarCards = this.element?.querySelectorAll('.avatar-choice-card');
    avatarCards?.forEach(card => {
      card.addEventListener('click', () => {
        avatarCards.forEach(c => {
          c.classList.remove('border-2', 'border-amber-400', 'bg-amber-950/40');
          c.classList.add('border', 'border-slate-700', 'bg-slate-900/80');
        });
        card.classList.remove('border', 'border-slate-700', 'bg-slate-900/80');
        card.classList.add('border-2', 'border-amber-400', 'bg-amber-950/40');
        const radio = card.querySelector('input[type="radio"]') as HTMLInputElement;
        if (radio) radio.checked = true;
      });
    });

    // Notice popup close
    document.getElementById('btn-notice-ok')?.addEventListener('click', () => {
      document.getElementById('char-notice-popup')?.classList.add('hidden');
    });

    // Rename character (custom popup)
    const renamePopup = document.getElementById('char-rename-popup');
    const renameInput = document.getElementById('input-rename-popup') as HTMLInputElement | null;
    document.getElementById('btn-rename-char')?.addEventListener('click', () => {
      if (!this.selectedCharacter || !renamePopup || !renameInput) return;
      renameInput.value = this.selectedCharacter.name;
      renamePopup.classList.remove('hidden');
      renameInput.focus();
      renameInput.select();
    });
    document.getElementById('btn-rename-cancel')?.addEventListener('click', () => {
      renamePopup?.classList.add('hidden');
    });
    document.getElementById('btn-rename-confirm')?.addEventListener('click', async () => {
      if (!this.selectedCharacter || !renameInput) return;
      const trimmed = renameInput.value.trim().slice(0, 18);
      renamePopup?.classList.add('hidden');
      if (!trimmed || trimmed === this.selectedCharacter.name) return;
      this.selectedCharacter.name = trimmed;
      if (this.selectedCharacter.id) {
        await firebaseCharacter.saveProgressImmediate(this.selectedCharacter.id, { name: trimmed });
      }
      localStorage.setItem('player_name', trimmed);
      this.refreshAppearanceGrids();
      this.renderCharacterList();
    });

    // Delete character (custom popup)
    const deletePopup = document.getElementById('char-delete-popup');
    const deleteText = document.getElementById('text-delete-popup');
    document.getElementById('btn-delete-char')?.addEventListener('click', () => {
      if (!this.selectedCharacter?.id || !this.currentUser || !deletePopup) return;
      if (deleteText) {
        deleteText.textContent = `Đạo hữu có chắc chắn muốn xóa đạo thân [${this.selectedCharacter.name}]? Hành động này không thể hoàn tác.`;
      }
      deletePopup.classList.remove('hidden');
    });
    document.getElementById('btn-delete-cancel')?.addEventListener('click', () => {
      deletePopup?.classList.add('hidden');
    });
    document.getElementById('btn-delete-confirm')?.addEventListener('click', async () => {
      deletePopup?.classList.add('hidden');
      if (!this.selectedCharacter?.id || !this.currentUser) return;
      await firebaseCharacter.deleteCharacter(this.selectedCharacter.id, this.currentUser.id);
      this.selectedCharacter = null;
      await this.loadCharacters(this.currentUser);
    });

    this.bindDynamicAppearanceEvents();
  }

  private bindDynamicAppearanceEvents(): void {
    this.element?.querySelectorAll('.list-model-card, .create-model-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const prefix = btn.getAttribute('data-prefix') as 'list' | 'create';
        const modelId = btn.getAttribute('data-model-id') || CHARACTER_MODELS[0].id;
        const model = getCharacterModel(modelId);
        this.draftModelId = model.id;
        if (!model.skins.some(s => s.id === this.draftSkinId)) {
          this.draftSkinId = model.defaultSkinId;
        }
        if (prefix === 'list' && this.selectedCharacter) {
          this.selectedCharacter.modelId = this.draftModelId;
          this.selectedCharacter.skinTexture = this.draftSkinId;
          if (this.selectedCharacter.id) {
            firebaseCharacter.saveProgressDebounced(this.selectedCharacter.id, {
              modelId: this.draftModelId,
              skinTexture: this.draftSkinId,
            });
          }
        }
        this.refreshAppearanceGrids();
        this.preview3D?.setModelAndSkin(this.draftModelId, this.draftSkinId);
      });
    });

    this.element?.querySelectorAll('.list-robe-card, .create-robe-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const prefix = btn.getAttribute('data-prefix') as 'list' | 'create';
        const skinId = btn.getAttribute('data-skin-id') || CHARACTER_MODELS[0].defaultSkinId;
        this.draftSkinId = skinId;
        if (prefix === 'list' && this.selectedCharacter) {
          this.selectedCharacter.skinTexture = skinId;
          if (this.selectedCharacter.id) {
            firebaseCharacter.saveProgressDebounced(this.selectedCharacter.id, { skinTexture: skinId });
          }
          this.renderCharacterList();
        }
        this.refreshAppearanceGrids();
        this.preview3D?.setModelAndSkin(this.draftModelId, this.draftSkinId);
      });
    });
  }

  private refreshAppearanceGrids(): void {
    const listModels = document.getElementById('list-model-grid');
    const listRobes = document.getElementById('list-robe-grid');
    const createModels = document.getElementById('create-model-grid');
    const createRobes = document.getElementById('create-robe-grid');
    if (listModels) listModels.innerHTML = this.renderModelCardsHtml('list', this.draftModelId);
    if (listRobes) listRobes.innerHTML = this.renderCompactRobeCardsHtml('list', this.draftModelId, this.draftSkinId);
    if (createModels) createModels.innerHTML = this.renderModelCardsHtml('create', this.draftModelId);
    if (createRobes) createRobes.innerHTML = this.renderFullRobeCardsHtml('create', this.draftModelId, this.draftSkinId);

    const lbl = document.getElementById('preview-char-label');
    if (lbl) lbl.textContent = this.selectedCharacter?.name || getCharacterModel(this.draftModelId).name;

    this.bindDynamicAppearanceEvents();
  }

  private setViewMode(mode: ViewMode, tab: CreateTab = 'appearance'): void {
    this.viewMode = mode;
    const listView = document.getElementById('mode-list-view');
    const createView = document.getElementById('mode-create-view');
    const enterBtn = document.getElementById('btn-step3-enter-game');
    const backListBtn = document.getElementById('btn-back-to-list');
    const heading = document.getElementById('step3-heading');

    if (mode === 'list') {
      listView?.classList.remove('hidden');
      createView?.classList.add('hidden');
      enterBtn?.classList.remove('hidden');
      if (heading) heading.textContent = 'Danh Sách Nhân Vật · Xem Trước 3D';

      if (this.selectedCharacter) {
        this.draftModelId = this.selectedCharacter.modelId || CHARACTER_MODELS[0].id;
        this.draftSkinId = this.selectedCharacter.skinTexture || getCharacterModel(this.draftModelId).defaultSkinId;
      }
      this.refreshAppearanceGrids();
      this.preview3D?.mountTo(document.getElementById('list-preview-3d-slot'));
      this.preview3D?.setModelAndSkin(this.draftModelId, this.draftSkinId);
    } else {
      listView?.classList.add('hidden');
      createView?.classList.remove('hidden');
      enterBtn?.classList.add('hidden');
      if (heading) heading.textContent = 'Khởi Tạo Đạo Thân Mới';
      if (backListBtn) {
        backListBtn.classList.toggle('hidden', this.characters.length === 0);
      }
      this.setCreateTab(tab);
    }
  }

  private setCreateTab(tab: CreateTab): void {
    this.createTab = tab;
    const paneApp = document.getElementById('create-pane-appearance');
    const paneProf = document.getElementById('create-pane-profile');
    const btnApp = document.getElementById('btn-create-tab-appearance');
    const btnProf = document.getElementById('btn-create-tab-profile');

    const isApp = tab === 'appearance';
    paneApp?.classList.toggle('hidden', !isApp);
    paneProf?.classList.toggle('hidden', isApp);

    if (btnApp && btnProf) {
      btnApp.className = isApp
        ? 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition cursor-pointer'
        : 'px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer';
      btnProf.className = !isApp
        ? 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition cursor-pointer'
        : 'px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer';
    }

    if (isApp) {
      this.refreshAppearanceGrids();
      this.preview3D?.mountTo(document.getElementById('create-preview-3d-slot'));
      this.preview3D?.setModelAndSkin(this.draftModelId, this.draftSkinId);
    }
  }

  public async loadCharacters(user: UserProfile): Promise<void> {
    if (this.currentUser?.id !== user.id) {
      this.selectedCharacter = null;
    }
    this.currentUser = user;

    const googleOpt = document.getElementById('avatar-google-option');
    const googleImg = document.getElementById('avatar-google-img') as HTMLImageElement | null;
    if (googleOpt && googleImg) {
      if (user.photoURL) {
        googleImg.src = user.photoURL;
        googleOpt.classList.remove('hidden');
      } else {
        googleOpt.classList.add('hidden');
      }
    }

    const box = document.getElementById('character-list-box');
    const badge = document.getElementById('char-count-badge');
    const deleteBtn = document.getElementById('btn-delete-char');
    const renameBtn = document.getElementById('btn-rename-char');

    if (box) box.innerHTML = '<div class="text-xs text-slate-400 text-center py-6">Đang tải nhân vật từ Firestore...</div>';

    this.characters = await firebaseCharacter.getCharacters(user.id);

    if (!this.selectedCharacter && this.characters.length > 0) {
      this.selectedCharacter = this.characters[0];
    }

    if (badge) badge.textContent = `${this.characters.length}/3`;
    deleteBtn?.classList.toggle('hidden', !this.selectedCharacter);
    renameBtn?.classList.toggle('hidden', !this.selectedCharacter);

    this.renderCharacterList();

    // Nếu đã có nhân vật -> hiện tab Danh sách + Preview 3D; nếu chưa có -> vào thẳng tab Tạo nhân vật
    if (this.characters.length > 0) {
      this.setViewMode('list');
    } else {
      this.setViewMode('create', 'appearance');
    }
  }

  private renderCharacterList(): void {
    const box = document.getElementById('character-list-box');
    const deleteBtn = document.getElementById('btn-delete-char');
    const renameBtn = document.getElementById('btn-rename-char');
    if (!box) return;

    if (this.characters.length === 0) {
      box.innerHTML = '<div class="text-xs text-amber-200/70 text-center py-4">Chưa có đạo thân nào.</div>';
      return;
    }

    box.innerHTML = this.characters.map(character => {
      const avatarSrc = resolveCharacterAvatar(character, this.currentUser);
      return `
      <button type="button" class="character-card w-full text-left p-2.5 rounded-lg border transition cursor-pointer ${this.selectedCharacter?.id === character.id ? 'border-amber-400 bg-amber-950/60 shadow-md ring-1 ring-amber-400/50' : 'border-slate-700 bg-slate-900/80 hover:bg-slate-800'}" data-id="${character.id}">
        <div class="flex items-center gap-2.5">
          <img src="${avatarSrc}" alt="${character.name}" onerror="this.onerror=null;this.src='${DEFAULT_AVATAR_PATH}';" class="w-10 h-10 rounded-full object-cover border border-amber-400/60 bg-slate-950 shrink-0" />
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="text-sm font-bold text-amber-200 truncate">${character.name}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono shrink-0">Tầng ${character.realmIndex || 1}</span>
            </div>
            <div class="flex items-center justify-between mt-1 text-[10px]">
              <span class="text-emerald-300/90 font-medium">📜 Chương ${(character.questIndex ?? 0) + 1}</span>
              <span class="text-amber-300 font-mono">🪙 ${character.spiritStones ?? 500}</span>
            </div>
            <span class="block text-[10px] text-slate-400 mt-0.5 truncate">${character.faction || 'Vô Cực Kiếm Tôn'} · ${character.spiritualRoot || 'Thiên Linh Căn'}</span>
          </div>
        </div>
      </button>
    `;
    }).join('');

    box.querySelectorAll('.character-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-id');
        this.selectedCharacter = this.characters.find(c => c.id === id) || null;
        deleteBtn?.classList.toggle('hidden', !this.selectedCharacter);
        renameBtn?.classList.toggle('hidden', !this.selectedCharacter);
        if (this.selectedCharacter) {
          this.draftModelId = this.selectedCharacter.modelId || CHARACTER_MODELS[0].id;
          this.draftSkinId = this.selectedCharacter.skinTexture || getCharacterModel(this.draftModelId).defaultSkinId;
          this.refreshAppearanceGrids();
          this.preview3D?.setModelAndSkin(this.draftModelId, this.draftSkinId);
        }
        this.renderCharacterList();
      });
    });
  }

  private async handleCreateCharacter(): Promise<void> {
    if (!this.currentUser) return;

    const nameInput = document.getElementById('input-new-char-name') as HTMLInputElement;
    const rootSelect = document.getElementById('select-char-root') as HTMLSelectElement;
    const factionInput = document.querySelector('input[name="char_faction"]:checked') as HTMLInputElement;
    const avatarInput = document.querySelector('input[name="char_avatar"]:checked') as HTMLInputElement;

    const name = nameInput?.value.trim();
    if (!name) {
      this.showNoticePopup('Vui lòng nhập đạo hiệu nhân vật!');
      return;
    }
    if (this.characters.length >= 3) {
      this.showNoticePopup('Mỗi đạo hữu chỉ được tạo tối đa 3 nhân vật!');
      return;
    }

    const chosenAvatar = avatarInput?.value === '__google__'
      ? (this.currentUser.photoURL || DEFAULT_AVATAR_PATH)
      : (avatarInput?.value || this.currentUser.photoURL || DEFAULT_AVATAR_PATH);

    const res = await firebaseCharacter.createCharacter({
      userId: this.currentUser.id,
      name,
      modelId: this.draftModelId,
      faction: factionInput?.value || 'Vô Cực Kiếm Tôn',
      spiritualRoot: rootSelect?.value || 'Thiên Linh Căn (Thủy • Lôi)',
      skinTexture: this.draftSkinId,
      avatar: chosenAvatar,
      serverId: 's1',
    });

    if (!res.success || !res.character) {
      this.showNoticePopup(res.error || 'Tạo nhân vật thất bại!');
      return;
    }

    this.selectedCharacter = res.character;
    this.preview3D?.stop();
    this.onEnterGameCallback?.(res.character);
  }

  private showNoticePopup(msg: string): void {
    const popup = document.getElementById('char-notice-popup');
    const textEl = document.getElementById('text-notice-popup');
    if (textEl) textEl.textContent = msg;
    popup?.classList.remove('hidden');
  }

  public show(): void {
    this.element?.classList.remove('hidden');
    if (this.viewMode === 'list') {
      this.preview3D?.mountTo(document.getElementById('list-preview-3d-slot'));
    } else if (this.createTab === 'appearance') {
      this.preview3D?.mountTo(document.getElementById('create-preview-3d-slot'));
    }
  }

  public hide(): void {
    this.preview3D?.stop();
    this.element?.classList.add('hidden');
  }
}
