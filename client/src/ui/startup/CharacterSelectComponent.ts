import { firebaseCharacter, CharacterDef } from '../../services/firebaseCharacterService.js';
import { UserProfile } from '../../services/firebaseAuthService.js';
import { PLAYER_SKIN_TEXTURES } from '../../entities/PlayerEntity.js';

export class CharacterSelectComponent {
  private element: HTMLElement | null = null;
  public characters: CharacterDef[] = [];
  public selectedCharacter: CharacterDef | null = null;
  private currentUser: UserProfile | null = null;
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
      <div id="step-view-3" class="step-view-panel hidden max-w-4xl w-full mmorpg-dark-box p-6 sm:p-8 text-amber-100">
        <div class="flex flex-col sm:flex-row items-center justify-between pb-3 border-b border-amber-400/30 mb-4 gap-2">
          <div>
            <div class="inline-block px-3 py-0.5 rounded-full bg-amber-800/40 border border-amber-400/40 text-amber-200 text-xs font-semibold uppercase tracking-wider mb-1">
              BƯỚC 3 – CHỌN NHÂN VẬT (FIREBASE FIRESTORE)
            </div>
            <h2 class="font-xianxia text-xl sm:text-2xl font-bold text-amber-200">
              Danh Sách Nhân Vật · Khởi Tạo Đạo Thân Mới
            </h2>
          </div>
          <div class="text-right text-xs">
            <span class="text-slate-400">Máy chủ:</span>
            <b class="text-amber-300 font-semibold ml-1">S1 - Triệu Quốc (Mặc Định)</b>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-12 gap-5">
          <!-- Cột 1: Danh sách nhân vật đã có -->
          <div class="md:col-span-5 bg-black/50 border border-amber-400/30 rounded-xl p-3.5 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="font-xianxia font-bold text-sm text-amber-300">Nhân Vật Đã Tạo</span>
                <span id="char-count-badge" class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">0/3</span>
              </div>
              <div id="character-list-box" class="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                <div class="text-xs text-slate-400 text-center py-6">Đang tải danh sách nhân vật...</div>
              </div>
            </div>

            <div class="mt-3 pt-2.5 border-t border-white/10 flex gap-2">
              <button id="btn-show-create-form" type="button" class="flex-1 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-400/40 text-amber-200 font-semibold text-xs transition cursor-pointer">
                ➕ Tạo Nhân Vật Mới
              </button>
              <button id="btn-delete-char" type="button" class="px-3 py-2 rounded-lg bg-red-950/80 hover:bg-red-900 border border-red-500/40 text-red-300 font-semibold text-xs transition cursor-pointer hidden">
                🗑️ Xóa
              </button>
            </div>
          </div>

          <!-- Cột 2: Khởi tạo nhân vật mới -->
          <div id="char-create-pane" class="md:col-span-7 bg-black/60 border border-amber-400/30 rounded-xl p-4 space-y-3.5">
            <div class="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 class="font-xianxia font-bold text-base text-amber-200">✨ Khởi Tạo Đạo Thân Mới</h3>
              <span class="text-[10px] text-amber-400/80">Lưu Firestore Cloud</span>
            </div>

            <div>
              <label class="block text-xs font-semibold text-amber-300 mb-1">Đạo Hiệu Nhân Vật (Tôn Danh)</label>
              <input id="input-new-char-name" type="text" maxlength="16" placeholder="Nhập tên đạo hiệu..." value="Vương Lâm"
                     class="w-full px-3 py-2 bg-slate-900 border border-amber-400/50 rounded-lg text-white text-sm focus:outline-none focus:border-amber-300 shadow-inner" />
            </div>

            <!-- Chọn Hệ Phái Tu Luyện -->
            <div>
              <label class="block text-xs font-semibold text-amber-300 mb-1.5">Hệ Phái Tu Chân Khởi Đầu</label>
              <div class="grid grid-cols-3 gap-2">
                <label class="faction-choice-card p-2 rounded-lg border-2 border-amber-400 bg-amber-950/40 flex flex-col items-center text-center cursor-pointer transition">
                  <input type="radio" name="char_faction" value="Vô Cực Kiếm Tôn" checked class="hidden" />
                  <span class="text-xl mb-1">⚔️</span>
                  <span class="font-bold text-xs text-amber-200">Kiếm Tu</span>
                  <span class="text-[9px] text-slate-300 mt-0.5">Ngự Kiếm • Bạo Kích</span>
                </label>

                <label class="faction-choice-card p-2 rounded-lg border border-slate-700 bg-slate-900/80 flex flex-col items-center text-center cursor-pointer transition">
                  <input type="radio" name="char_faction" value="Cổ Thần Luyện Thể" class="hidden" />
                  <span class="text-xl mb-1">🗿</span>
                  <span class="font-bold text-xs text-rose-200">Cổ Thần</span>
                  <span class="text-[9px] text-slate-300 mt-0.5">Thể Phách • Sinh Lực</span>
                </label>

                <label class="faction-choice-card p-2 rounded-lg border border-slate-700 bg-slate-900/80 flex flex-col items-center text-center cursor-pointer transition">
                  <input type="radio" name="char_faction" value="Thái Hư Pháp Sư" class="hidden" />
                  <span class="text-xl mb-1">🔮</span>
                  <span class="font-bold text-xs text-cyan-200">Pháp Tu</span>
                  <span class="text-[9px] text-slate-300 mt-0.5">Linh Lực • Ngũ Hành</span>
                </label>
              </div>
            </div>

            <!-- Chọn Linh Căn -->
            <div>
              <label class="block text-xs font-semibold text-amber-300 mb-1">Thiên Phú Linh Căn</label>
              <select id="select-char-root" class="w-full px-3 py-1.5 bg-slate-900 border border-amber-400/40 rounded-lg text-amber-100 text-xs focus:outline-none">
                <option value="Thiên Linh Căn (Thủy • Lôi)">Thiên Linh Căn (Thủy • Lôi) - Tu vi tăng 20%, Pháp thuật uy lực lớn</option>
                <option value="Cực Phẩm Hỏa Linh Căn">Cực Phẩm Hỏa Căn - Sát thương Hỏa Diễm cực hạn, phá giáp</option>
                <option value="Phong Lôi Dị Linh Căn">Phong Lôi Linh Căn - Tốc độ ngự kiếm & né tránh đỉnh phong</option>
              </select>
            </div>

            <!-- Chọn Trang Phục / Skin Texture -->
            <div>
              <label class="block text-xs font-semibold text-amber-300 mb-1.5">Ngoại Hình &amp; Trang Phục (Skin Texture)</label>
              <div class="grid grid-cols-2 gap-2.5">
                ${Object.values(PLAYER_SKIN_TEXTURES).map((skin, idx) => `
                  <label class="skin-choice-card p-2 rounded-lg ${idx === 0 ? 'border-2 border-amber-400 bg-amber-950/40' : 'border border-slate-700 bg-slate-900/80'} flex items-center gap-2.5 cursor-pointer transition">
                    <input type="radio" name="char_skin_texture" value="${skin.id}" ${idx === 0 ? 'checked' : ''} class="hidden" />
                    <img src="${skin.path}" alt="${skin.label}" class="w-10 h-10 rounded-md object-cover border border-amber-400/40 bg-slate-950 shrink-0" />
                    <div class="min-w-0">
                      <span class="block font-bold text-xs text-amber-200 truncate">${skin.label}</span>
                      <span class="block text-[9px] text-slate-300 truncate">${skin.desc}</span>
                    </div>
                  </label>
                `).join('')}
              </div>
            </div>

            <button id="btn-submit-create-char" type="button" class="w-full py-2.5 rounded-lg bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow hover:brightness-110 active:scale-98 transition cursor-pointer">
              ✦ XÁC NHẬN KHỞI TẠO ĐẠO THÂN NÀY ✦
            </button>
          </div>
        </div>

        <!-- Footer navigation -->
        <div class="mt-4 pt-3 border-t border-amber-400/20 flex justify-between items-center">
          <button id="btn-step3-back" type="button" class="text-xs text-slate-400 hover:text-amber-200 cursor-pointer">⬅ Đổi Tài Khoản</button>
          <button id="btn-step3-enter-game" type="button" class="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-500 text-white font-extrabold text-sm shadow-xl hover:brightness-110 active:scale-98 transition cursor-pointer">
            BẮT ĐẦU TU TIÊN ➔
          </button>
        </div>
      </div>
    `;

    this.parentContainer.insertAdjacentHTML('beforeend', html);
    this.element = document.getElementById('step-view-3');
  }

  private bindEvents(): void {
    document.getElementById('btn-step3-back')?.addEventListener('click', () => {
      if (this.onBackCallback) this.onBackCallback();
    });

    document.getElementById('btn-step3-enter-game')?.addEventListener('click', () => {
      if (!this.selectedCharacter) {
        alert('Đạo hữu vui lòng chọn hoặc khởi tạo một nhân vật trước khi nhập thế!');
        return;
      }
      if (this.onEnterGameCallback) {
        this.onEnterGameCallback(this.selectedCharacter);
      }
    });

    document.getElementById('btn-submit-create-char')?.addEventListener('click', () => {
      this.handleCreateCharacter();
    });

    // Faction card selection UI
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

    // Skin texture card selection UI
    const skinCards = this.element?.querySelectorAll('.skin-choice-card');
    skinCards?.forEach(card => {
      card.addEventListener('click', () => {
        skinCards.forEach(c => {
          c.classList.remove('border-2', 'border-amber-400', 'bg-amber-950/40');
          c.classList.add('border', 'border-slate-700', 'bg-slate-900/80');
        });
        card.classList.remove('border', 'border-slate-700', 'bg-slate-900/80');
        card.classList.add('border-2', 'border-amber-400', 'bg-amber-950/40');
        const radio = card.querySelector('input[type="radio"]') as HTMLInputElement;
        if (radio) {
          radio.checked = true;
          // Nếu đang chọn nhân vật có sẵn, cập nhật luôn skinTexture cho nhân vật đó
          if (this.selectedCharacter) {
            this.selectedCharacter.skinTexture = radio.value;
            if (this.selectedCharacter.id) {
              firebaseCharacter.saveProgressDebounced(this.selectedCharacter.id, { skinTexture: radio.value });
            }
            this.renderCharacterList();
          }
        }
      });
    });

    // Delete character
    document.getElementById('btn-delete-char')?.addEventListener('click', async () => {
      if (!this.selectedCharacter?.id || !this.currentUser) return;
      if (!confirm(`Đạo hữu có chắc muốn xóa đạo thân [${this.selectedCharacter.name}]?`)) return;

      await firebaseCharacter.deleteCharacter(this.selectedCharacter.id, this.currentUser.id);
      this.selectedCharacter = null;
      await this.loadCharacters(this.currentUser);
    });
  }

  public async loadCharacters(user: UserProfile): Promise<void> {
    if (this.currentUser?.id !== user.id) {
      this.selectedCharacter = null;
    }
    this.currentUser = user;
    const box = document.getElementById('character-list-box');
    const badge = document.getElementById('char-count-badge');
    const deleteBtn = document.getElementById('btn-delete-char');

    if (box) box.innerHTML = '<div class="text-xs text-slate-400 text-center py-6">Đang tải nhân vật từ Firestore...</div>';

    this.characters = await firebaseCharacter.getCharacters(user.id);

    // Nếu người dùng chưa có nhân vật nào, tự động khởi tạo nhân vật tân thủ
    if (this.characters.length === 0) {
      const defaultName = user.username === 'admin' ? 'Huyết Thần Cổ Ma' : user.username === 'nguyenduy' ? 'Vương Lâm' : 'Đạo Hữu ' + user.username;
      const res = await firebaseCharacter.createCharacter({
        userId: user.id,
        name: defaultName,
        faction: 'Vô Cực Kiếm Tôn',
        spiritualRoot: 'Thiên Linh Căn (Thủy • Lôi)',
        serverId: 's1'
      });
      if (res.character) {
        this.characters = [res.character];
      }
    }

    if (!this.selectedCharacter && this.characters.length > 0) {
      this.selectedCharacter = this.characters[0];
    }

    if (badge) badge.textContent = `${this.characters.length}/3`;
    if (deleteBtn) {
      if (this.selectedCharacter) deleteBtn.classList.remove('hidden');
      else deleteBtn.classList.add('hidden');
    }

    this.renderCharacterList();
  }

  private renderCharacterList(): void {
    const box = document.getElementById('character-list-box');
    const deleteBtn = document.getElementById('btn-delete-char');
    if (!box) return;

    if (this.characters.length === 0) {
      box.innerHTML = '<div class="text-xs text-amber-200/70 text-center py-4">Chưa có đạo thân nào. Hãy tạo nhân vật bên phải!</div>';
      return;
    }

    box.innerHTML = this.characters.map(character => `
      <button type="button" class="character-card w-full text-left p-2.5 rounded-lg border transition cursor-pointer ${this.selectedCharacter?.id === character.id ? 'border-amber-400 bg-amber-950/60 shadow-md ring-1 ring-amber-400/50' : 'border-slate-700 bg-slate-900/80 hover:bg-slate-800'}" data-id="${character.id}">
        <div class="flex items-center justify-between">
          <span class="text-sm font-bold text-amber-200">${character.name}</span>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">Tầng ${character.realmIndex || 1}</span>
        </div>
        <div class="flex items-center justify-between mt-1 text-[10px]">
          <span class="text-emerald-300/90 font-medium">📜 Cốt truyện: Chương ${(character.questIndex ?? 0) + 1}</span>
          <span class="text-amber-300 font-mono">🪙 ${character.spiritStones ?? 500} Linh Thạch</span>
        </div>
        <span class="block text-[10px] text-slate-400 mt-0.5">${character.faction || 'Vô Cực Kiếm Tôn'} · ${character.spiritualRoot || 'Thiên Linh Căn'}</span>
        <span class="block text-[10px] text-cyan-300/80 mt-0.5">👘 ${PLAYER_SKIN_TEXTURES[character.skinTexture || 'texture1']?.label || 'Thanh Y Đạo Bào'}</span>
      </button>
    `).join('');

    box.querySelectorAll('.character-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-id');
        this.selectedCharacter = this.characters.find(c => c.id === id) || null;
        if (deleteBtn) {
          if (this.selectedCharacter) deleteBtn.classList.remove('hidden');
          else deleteBtn.classList.add('hidden');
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
    const skinInput = document.querySelector('input[name="char_skin_texture"]:checked') as HTMLInputElement;

    const name = nameInput?.value.trim();
    if (!name) {
      alert('Vui lòng nhập đạo hiệu nhân vật!');
      return;
    }

    if (this.characters.length >= 3) {
      alert('Mỗi đạo hữu chỉ được tạo tối đa 3 nhân vật!');
      return;
    }

    const res = await firebaseCharacter.createCharacter({
      userId: this.currentUser.id,
      name,
      faction: factionInput?.value || 'Vô Cực Kiếm Tôn',
      spiritualRoot: rootSelect?.value || 'Thiên Linh Căn (Thủy • Lôi)',
      skinTexture: skinInput?.value || 'texture1',
      serverId: 's1'
    });

    if (!res.success || !res.character) {
      alert(res.error || 'Tạo nhân vật thất bại!');
      return;
    }

    this.selectedCharacter = res.character;
    await this.loadCharacters(this.currentUser);
  }

  public show(): void {
    this.element?.classList.remove('hidden');
  }

  public hide(): void {
    this.element?.classList.add('hidden');
  }
}
