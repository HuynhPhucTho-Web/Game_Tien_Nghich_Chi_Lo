export interface RealmDef {
  id: string;
  step: string;
  name: string;
  stage: string;
  mult: number;
  expReq: number;
  compReq: number;
  lifespan: number;
}

export interface TechniqueDef {
  id: string;
  name: string;
  type: string;
  level: number;
  mastery: string;
  desc: string;
}

export const REALM_CATALOG: RealmDef[] = [
  { id: 'qi_1', step: 'Nhất Bộ – Hạ Giới', name: 'Ngưng Khí', stage: 'Tầng 3 / 15', mult: 1.0, expReq: 1000, compReq: 0, lifespan: 100 },
  { id: 'qi_15', step: 'Nhất Bộ – Hạ Giới', name: 'Ngưng Khí', stage: 'Tầng 15 Đỉnh Phong', mult: 1.25, expReq: 1600, compReq: 25, lifespan: 120 },
  { id: 'foundation', step: 'Nhất Bộ – Hạ Giới', name: 'Trúc Cơ', stage: 'Viên Mãn', mult: 1.5, expReq: 2500, compReq: 50, lifespan: 200 },
  { id: 'core', step: 'Nhất Bộ – Hạ Giới', name: 'Kết Đan', stage: 'Viên Mãn', mult: 2.3, expReq: 3800, compReq: 90, lifespan: 500 },
  { id: 'nascent', step: 'Nhất Bộ – Hạ Giới', name: 'Nguyên Anh', stage: 'Viên Mãn', mult: 3.5, expReq: 5500, compReq: 140, lifespan: 1000 },
  { id: 'spirit', step: 'Nhất Bộ – Hạ Giới', name: 'Hóa Thần', stage: 'Viên Mãn', mult: 5.0, expReq: 8000, compReq: 210, lifespan: 2000 },
  { id: 'ascendant', step: 'Nhất Bộ – Hạ Giới', name: 'Anh Biến', stage: 'Viên Mãn', mult: 7.5, expReq: 11500, compReq: 300, lifespan: 4000 },
  { id: 'completion', step: 'Nhất Bộ – Hạ Giới', name: 'Vấn Đỉnh', stage: 'Đại Viên Mãn', mult: 11.0, expReq: 16000, compReq: 420, lifespan: 8000 },
  { id: 'nirvana_1', step: 'Nhị Bộ – Tinh Vực', name: 'Khuy Niết', stage: 'Viên Mãn', mult: 16.0, expReq: 24000, compReq: 600, lifespan: 15000 }
];

export const INITIAL_TECHNIQUES: TechniqueDef[] = [
  { id: 'tech_1', name: 'Thái Hư Ngưng Khí Quyết (Chủ Tu)', type: 'Công pháp tu luyện', level: 3, mastery: '240/300', desc: '+35% tốc độ hấp thu linh khí tại Tụ Linh Trận' },
  { id: 'tech_2', name: 'Thanh Liên Kiếm Điển (Công Kích)', type: 'Công pháp tấn công', level: 2, mastery: '180/250', desc: '+28% sát thương Kiếm Khí & Vạn Kiếm Quy Tông' },
  { id: 'tech_3', name: 'Huyền Vũ Hộ Thân Thuật (Phòng Thủ)', type: 'Công pháp hộ thân', level: 2, mastery: '150/200', desc: 'Tạo lớp Shield hấp thụ sát thương trước khi trừ HP' },
  { id: 'tech_4', name: 'Cổ Thần Luyện Thể Thuật (Thân Thể)', type: 'Công pháp luyện thể', level: 1, mastery: '95/150', desc: '+20 VIT, +35 DEF & kháng suy kiếp' }
];
