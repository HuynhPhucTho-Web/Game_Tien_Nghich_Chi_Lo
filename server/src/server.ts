import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { Server } from 'socket.io';

// Load server/.env sớm nhất có thể
const envCandidates = [
  path.resolve(__dirname, '../.env'),
  path.resolve(process.cwd(), 'server/.env'),
  path.resolve(process.cwd(), '.env')
];
const envPath = envCandidates.find(p => fs.existsSync(p));
if (envPath) {
  dotenv.config({ path: envPath });
} else {
  dotenv.config();
}

import { apiRouter } from './routes/api.js';
import { setupSocketHandlers } from './socket/socketHandler.js';
import { connectGameDatabase, flushAndClose } from './database/mongoClient.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}));
app.use(express.json());

// Routes
app.use('/api', apiRouter);

app.get('/health', (_req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Thien Ha Tien Canh Game Server', 
    engine: 'MongoDB Atlas + Socket.IO Memory Loop',
    time: new Date().toISOString() 
  });
});

// Serve Frontend Static Build (Single-Server All-in-One)
const candidatePaths = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(process.cwd(), 'client/dist'),
  path.resolve(process.cwd(), '../client/dist'),
  path.resolve(__dirname, '../client/dist')
];
const clientDistPath = candidatePaths.find(p => fs.existsSync(p));

if (clientDistPath) {
  console.log(`✦ Tìm thấy bản build Client tại: ${clientDistPath}`);
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  console.warn(`⚠️ Chưa tìm thấy thư mục client/dist. Hãy chạy 'npm run build' để tích hợp giao diện game vào server.`);
}

// Create HTTP and WebSocket Server
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  },
  transports: ['polling', 'websocket'],
  pingTimeout: 30000,
  pingInterval: 15000,
});

setupSocketHandlers(io);

// Khởi chạy Server và kết nối MongoDB
async function startServer() {
  console.log(`====================================================`);
  console.log(`✦ Đang khởi động Thiên Hà Tiên Cảnh Game Server...`);
  console.log(`====================================================`);

  // 1. Mở cổng HTTP & WebSocket ngay lập tức để người chơi vào game tức thì
  httpServer.listen(PORT, () => {
    console.log(`✦ [ALL-IN-ONE] Game đã sẵn sàng! Mở trình duyệt: http://localhost:${PORT}`);
    console.log(`✦ Cả Giao diện Web, REST API & WebSocket đang chạy chung trên cổng ${PORT}`);
    console.log(`✦ Kiến trúc bộ nhớ: RAM Game Loop + MongoDB Batch Write`);
    console.log(`====================================================`);
  });

  // 2. Kết nối cơ sở dữ liệu MongoDB Atlas song song (không làm chậm tốc độ vào game)
  connectGameDatabase().catch(err => {
    console.warn(`⚠️ [MongoDB] Không thể kết nối MongoDB Atlas lúc này (đang chạy bộ nhớ RAM cục bộ):`, err?.message || err);
  });
}

// Graceful shutdown khi tắt server
process.on('SIGINT', async () => {
  console.log('\n🛑 Nhận tín hiệu SIGINT. Đang lưu trạng thái và dừng server...');
  await flushAndClose();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Nhận tín hiệu SIGTERM. Đang lưu trạng thái và dừng server...');
  await flushAndClose();
  process.exit(0);
});

startServer().catch(err => {
  console.error('🔴 Lỗi nghiêm trọng khi khởi chạy server:', err);
});
