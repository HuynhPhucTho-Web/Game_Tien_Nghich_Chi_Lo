export interface NPCDef {
  id: string;
  name: string;
  role: string;
  avatar: string;
  x: number;
  y: number;
  z: number;
  robeColor: number;
  haloColor: number;
  greeting: string;
}

export const STORY_NPCS: NPCDef[] = [];

export const DAOIST_NAMES: string[] = [
  'Thanh Phong Đạo Nhân',
  'Mộc Thanh Tuyết',
  'Huyền Minh Tử',
  'Lục Tuyết Kỳ',
  'Tiêu Viêm Đạo Hữu',
  'Vân Vận Tiên Tử',
  'Hàn Lập Tán Tu',
  'Nam Cung Uyển',
  'Tô Minh Cổ Tu',
  'Bạch Tiểu Thuần',
  'Diệp Phàm',
  'Cơ Tử Nguyệt'
];
