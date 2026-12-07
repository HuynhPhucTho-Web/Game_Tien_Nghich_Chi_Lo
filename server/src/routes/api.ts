import { Router, Request, Response } from 'express';
import { AuthService } from '../services/AuthService.js';
import { CharacterService } from '../services/CharacterService.js';
import { StoryService } from '../services/StoryService.js';
import { isConnectedToMongo, activePlayersMap, batchSavePlayerStates } from '../database/mongoClient.js';

export const apiRouter = Router();

// ============================================================================
// 1. AUTHENTICATION & LOGIN DATA
// ============================================================================

// Gửi mã OTP xác thực email
apiRouter.post('/auth/send-otp', async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    const result = await AuthService.sendOtp(email);
    if (!result.success) {
      return res.status(400).json({ success: false, error: result.error });
    }
    return res.json({ 
      success: true, 
      message: result.message, 
      otpDemo: result.otpDemo 
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Đăng ký tài khoản mới (Yêu cầu tài khoản, mật khẩu, email và mã OTP)
apiRouter.post('/auth/register', async (req: Request, res: Response) => {
  try {
    const { username, password, email, otp } = req.body;
    const result = await AuthService.register(username, password, email, otp);
    if (result.error) {
      return res.status(400).json({ success: false, error: result.error });
    }
    return res.json({ 
      success: true, 
      user: { id: result.user!.id, username: result.user!.username, email: result.user!.email },
      character: result.character
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Đăng nhập tài khoản
apiRouter.post('/auth/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    const result = await AuthService.login(username, password);
    if (result.error) {
      return res.status(401).json({ success: false, error: result.error });
    }
    return res.json({
      success: true,
      token: result.token,
      user: { id: result.user!.id, username: result.user!.username, role: result.user!.role },
      character: result.character
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Quên / Khôi phục mật khẩu
apiRouter.post('/auth/forgot-password', async (req: Request, res: Response) => {
  try {
    const { username, newPassword } = req.body;
    const result = await AuthService.forgotPassword(username, newPassword);
    if (!result.success) {
      return res.status(400).json({ success: false, error: result.error || 'Khôi phục mật khẩu thất bại' });
    }
    return res.json({ success: true, message: 'Đổi mật khẩu thành công! Hãy đăng nhập lại.' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Danh sách máy chủ (Server list)
apiRouter.get('/servers', (_req: Request, res: Response) => {
  const servers = [
    {
      id: 's1',
      name: 'S1 - Triệu Quốc',
      category: 'new',
      status: 'recommended',
      statusText: 'Đề xuất',
      ping: 18,
      onlineCount: 1420,
      description: 'Máy chủ đề xuất khởi đầu - Phong vân tái khởi'
    },
    {
      id: 's2',
      name: 'S2 - Tu Ma Hải',
      category: 'new',
      status: 'hot',
      statusText: 'Cực Đông',
      ping: 24,
      onlineCount: 2350,
      description: 'Chiến trường Ma Đạo khốc liệt - Huyết Vũ Tinh Phong'
    },
    {
      id: 's3',
      name: 'S3 - Chu Tước Tinh',
      category: 'new',
      status: 'good',
      statusText: 'Mượt',
      ping: 20,
      onlineCount: 980,
      description: 'Miền đất Chu Tước truyền thừa nguyên anh'
    },
    {
      id: 's4',
      name: 'S4 - Cổ Thần Chi Địa',
      category: 'active',
      status: 'crowded',
      statusText: 'Đông đúc',
      ping: 25,
      onlineCount: 1850,
      description: 'Nơi các đại năng tranh đoạt truyền thừa Đồ Ti'
    },
    {
      id: 's5',
      name: 'S5 - Vũ Thần Điện',
      category: 'active',
      status: 'good',
      statusText: 'Mượt',
      ping: 32,
      onlineCount: 820,
      description: 'Tiên môn chính đạo hương hỏa hưng thịnh'
    },
    {
      id: 's6',
      name: 'S6 - Yêu Linh Chi Địa',
      category: 'active',
      status: 'maintenance',
      statusText: 'Bảo trì',
      ping: 999,
      onlineCount: 0,
      description: 'Đang bảo trì định kỳ nâng cấp máy chủ'
    }
  ];
  return res.json({ success: true, servers });
});

// ============================================================================
// 2. DỮ LIỆU NHÂN VẬT & TU TIÊN
// ============================================================================

// Lấy danh sách nhân vật của tài khoản
apiRouter.get('/character/list/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const list = await CharacterService.getCharacterList(userId);
    return res.json({ success: true, characters: list });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Tạo nhân vật mới
apiRouter.post('/character/create', async (req: Request, res: Response) => {
  try {
    const { userId, name, faction, spiritualRoot, serverId } = req.body;
    if (!userId || !name || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Thiếu thông tin đạo hiệu nhân vật' });
    }
    const character = await CharacterService.createCharacter(
      userId,
      name.trim(),
      faction || 'Vô Cực Kiếm Tôn',
      spiritualRoot || 'Thiên Linh Căn (Thủy • Lôi)',
      serverId || 's1'
    );
    return res.json({ success: true, character });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Xóa nhân vật
apiRouter.post('/character/delete', async (req: Request, res: Response) => {
  try {
    const { userId, characterId } = req.body;
    if (!userId) {
      return res.status(400).json({ success: false, error: 'Thiếu userId' });
    }
    const ok = await CharacterService.deleteCharacter(userId, characterId);
    return res.json({ success: ok });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Tải tiến trình nhân vật
apiRouter.get('/character/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const character = await CharacterService.getCharacter(userId);
    return res.json({ success: true, character });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Lưu tiến trình tu tiên (Ghi vào RAM Cache, định kỳ batch save)
apiRouter.post('/character/save', async (req: Request, res: Response) => {
  try {
    const { character, isCritical } = req.body;
    if (!character) {
      return res.status(400).json({ success: false, error: 'Thiếu dữ liệu nhân vật' });
    }
    const ok = await CharacterService.saveProgress(character, isCritical === true);
    return res.json({ success: ok });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Lưu tức thời sự kiện đột phá cảnh giới (Write-Through)
apiRouter.post('/character/breakthrough', async (req: Request, res: Response) => {
  try {
    const { userId, newRealmIndex, newRealmName } = req.body;
    if (!userId || newRealmIndex === undefined) {
      return res.status(400).json({ success: false, error: 'Thiếu thông tin đột phá' });
    }
    const ok = await CharacterService.recordBreakthrough(userId, newRealmIndex, newRealmName || `Realm_${newRealmIndex}`);
    return res.json({ success: ok });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// 3. DỮ LIỆU CỐT TRUYỆN & NHIỆM VỤ CHI TIẾT
// ============================================================================

// Lấy tiến trình cốt truyện chi tiết
apiRouter.get('/story/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const story = await StoryService.getStoryProgress(userId);
    return res.json({ success: true, story });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Cập nhật tiến độ nhiệm vụ cốt truyện (Tiêu diệt quái / Khám phá)
apiRouter.post('/story/progress', async (req: Request, res: Response) => {
  try {
    const { userId, questId, actionType, targetParam } = req.body;
    if (!userId || questId === undefined || !actionType) {
      return res.status(400).json({ success: false, error: 'Thiếu thông tin tiến trình cốt truyện' });
    }
    const result = await StoryService.progressQuest(userId, questId, actionType, targetParam);
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Đối thoại NPC và kích hoạt nhánh cốt truyện
apiRouter.post('/story/npc-talk', async (req: Request, res: Response) => {
  try {
    const { userId, npcId } = req.body;
    if (!userId || !npcId) {
      return res.status(400).json({ success: false, error: 'Thiếu userId hoặc npcId' });
    }
    const result = await StoryService.interactWithNpc(userId, npcId);
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// 4. TIÊN BẢNG (LEADERBOARD) & HỆ THỐNG TRẠNG THÁI
// ============================================================================

// Bảng xếp hạng Tiên Bảng
apiRouter.get('/leaderboard', async (_req: Request, res: Response) => {
  try {
    const board = await CharacterService.getLeaderboard();
    return res.json({ success: true, leaderboard: board });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Kiểm tra trạng thái kết nối MongoDB và bộ nhớ đệm
apiRouter.get('/status/db', async (_req: Request, res: Response) => {
  return res.json({
    mongoConnected: isConnectedToMongo,
    activeInMemoryPlayers: activePlayersMap.size,
    timestamp: new Date().toISOString()
  });
});

// Kích hoạt Batch Save thủ công (cho admin hoặc kiểm thử)
apiRouter.post('/admin/batch-save-now', async (_req: Request, res: Response) => {
  try {
    const saved = await batchSavePlayerStates();
    return res.json({ success: true, count: saved });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
