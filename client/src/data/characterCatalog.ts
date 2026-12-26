export interface SkinTextureOption {
  id: string;
  label: string;
  path: string;
  robePreview: string;
  colorHex: string;
  desc: string;
}

export interface CharacterModelDef {
  id: string;
  name: string;
  title: string;
  avatar: string;
  basePath: string;
  defaultSkinId: string;
  skins: SkinTextureOption[];
}

export const NAM_PHAM_NHAN_SKINS: SkinTextureOption[] = [
  {
    id: 'robe_06_original_blue',
    label: 'Thiên Thanh',
    path: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_06_original_blue.webp',
    robePreview: '/models/figure/nam_pham_nhan/texture_skin/robes/robe_06_original_blue.webp',
    colorHex: '#38bdf8',
    desc: 'Thanh Y Nguyên Bản',
  },
  {
    id: 'robe_01_crimson_red',
    label: 'Huyết Sắc',
    path: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_01_crimson_red.webp',
    robePreview: '/models/figure/nam_pham_nhan/texture_skin/robes/robe_01_crimson_red.webp',
    colorHex: '#dc2626',
    desc: 'Đạo Bào Đỏ Thẫm',
  },
  {
    id: 'robe_02_forest_green',
    label: 'Thanh Mộc',
    path: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_02_forest_green.webp',
    robePreview: '/models/figure/nam_pham_nhan/texture_skin/robes/robe_02_forest_green.webp',
    colorHex: '#16a34a',
    desc: 'Đạo Bào Lục Lâm',
  },
  {
    id: 'robe_03_golden_ochre',
    label: 'Hoàng Kim',
    path: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_03_golden_ochre.webp',
    robePreview: '/models/figure/nam_pham_nhan/texture_skin/robes/robe_03_golden_ochre.webp',
    colorHex: '#eab308',
    desc: 'Đạo Bào Kim Thổ',
  },
  {
    id: 'robe_04_deep_navy',
    label: 'Thâm Lam',
    path: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_04_deep_navy.webp',
    robePreview: '/models/figure/nam_pham_nhan/texture_skin/robes/robe_04_deep_navy.webp',
    colorHex: '#1d4ed8',
    desc: 'Đạo Bào Biển Sâu',
  },
  {
    id: 'robe_05_charcoal_black',
    label: 'Huyền Mặc',
    path: '/models/figure/nam_pham_nhan/texture_skin/textures/texture_05_charcoal_black.webp',
    robePreview: '/models/figure/nam_pham_nhan/texture_skin/robes/robe_05_charcoal_black.webp',
    colorHex: '#334155',
    desc: 'Đạo Bào Đêm Tối',
  },
];

export const CHARACTER_MODELS: CharacterModelDef[] = [
  {
    id: 'nam_pham_nhan',
    name: 'Nam Phàm Nhân',
    title: 'Tân Thủ Tu Chân',
    avatar: '/models/figure/nam_pham_nhan/avatar.webp',
    basePath: '/models/figure/nam_pham_nhan/',
    defaultSkinId: 'robe_06_original_blue',
    skins: NAM_PHAM_NHAN_SKINS,
  },
  {
    id: 'nu_kiem_khach',
    name: 'Nữ Kiếm Khách',
    title: 'Xích Huyết Tiên Tử',
    avatar: '/models/figure/nu_kiem_khach/avatar.png',
    basePath: '/models/figure/nu_kiem_khach/',
    defaultSkinId: 'nu_kiem_khach_original',
    skins: [
      {
        id: 'nu_kiem_khach_original',
        label: 'Nguyên Bản',
        path: '',
        robePreview: '/models/figure/nu_kiem_khach/avatar.png',
        colorHex: '#dc2626',
        desc: 'Xích Y Giáp Chiến Nguyên Bản',
      },
    ],
  },
];

export const PLAYER_SKIN_TEXTURES: Record<string, SkinTextureOption> = {
  ...Object.fromEntries(CHARACTER_MODELS.flatMap((m) => m.skins).map((s) => [s.id, s])),
  // Legacy aliases for previously saved Firestore characters
  texture1: {
    id: 'texture1',
    label: 'Thanh Y Đạo Bào',
    path: '/models/figure/nam_pham_nhan/texture_skin/textures/texture1.webp',
    robePreview: '/models/figure/nam_pham_nhan/texture_skin/robes/robe_06_original_blue.webp',
    colorHex: '#38bdf8',
    desc: 'Trang phục Thanh Y truyền thống',
  },
  texture2: {
    id: 'texture2',
    label: 'Huyền Y Cổ Tông',
    path: '/models/figure/nam_pham_nhan/texture_skin/textures/texture2.webp',
    robePreview: '/models/figure/nam_pham_nhan/texture_skin/robes/robe_05_charcoal_black.webp',
    colorHex: '#334155',
    desc: 'Trang phục Huyền Y tu chân',
  },
};

export function getCharacterModel(modelId?: string): CharacterModelDef {
  return CHARACTER_MODELS.find((m) => m.id === modelId) || CHARACTER_MODELS[0];
}
