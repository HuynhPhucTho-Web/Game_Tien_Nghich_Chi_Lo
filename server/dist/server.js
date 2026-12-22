"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const dotenv_1 = __importDefault(require("dotenv"));
const socket_io_1 = require("socket.io");
// Load server/.env sớm nhất có thể
const envCandidates = [
    path_1.default.resolve(__dirname, '../.env'),
    path_1.default.resolve(process.cwd(), 'server/.env'),
    path_1.default.resolve(process.cwd(), '.env')
];
const envPath = envCandidates.find(p => fs_1.default.existsSync(p));
if (envPath) {
    dotenv_1.default.config({ path: envPath });
}
else {
    dotenv_1.default.config();
}
const api_js_1 = require("./routes/api.js");
const socketHandler_js_1 = require("./socket/socketHandler.js");
const mongoClient_js_1 = require("./database/mongoClient.js");
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3000;
// Middleware
app.use((0, cors_1.default)({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
}));
app.use(express_1.default.json());
// Routes
app.use('/api', api_js_1.apiRouter);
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
    path_1.default.resolve(__dirname, '../../client/dist'),
    path_1.default.resolve(process.cwd(), 'client/dist'),
    path_1.default.resolve(process.cwd(), '../client/dist'),
    path_1.default.resolve(__dirname, '../client/dist')
];
const clientDistPath = candidatePaths.find(p => fs_1.default.existsSync(p));
if (clientDistPath) {
    console.log(`✦ Tìm thấy bản build Client tại: ${clientDistPath}`);
    app.use(express_1.default.static(clientDistPath));
    app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
            return next();
        }
        res.sendFile(path_1.default.join(clientDistPath, 'index.html'));
    });
}
else {
    console.warn(`⚠️ Chưa tìm thấy thư mục client/dist. Hãy chạy 'npm run build' để tích hợp giao diện game vào server.`);
}
// Create HTTP and WebSocket Server
const httpServer = http_1.default.createServer(app);
const io = new socket_io_1.Server(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    },
    transports: ['polling', 'websocket'],
    pingTimeout: 30000,
    pingInterval: 15000,
});
(0, socketHandler_js_1.setupSocketHandlers)(io);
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
    (0, mongoClient_js_1.connectGameDatabase)().catch(err => {
        console.warn(`⚠️ [MongoDB] Không thể kết nối MongoDB Atlas lúc này (đang chạy bộ nhớ RAM cục bộ):`, err?.message || err);
    });
}
// Graceful shutdown khi tắt server
process.on('SIGINT', async () => {
    console.log('\n🛑 Nhận tín hiệu SIGINT. Đang lưu trạng thái và dừng server...');
    await (0, mongoClient_js_1.flushAndClose)();
    process.exit(0);
});
process.on('SIGTERM', async () => {
    console.log('\n🛑 Nhận tín hiệu SIGTERM. Đang lưu trạng thái và dừng server...');
    await (0, mongoClient_js_1.flushAndClose)();
    process.exit(0);
});
startServer().catch(err => {
    console.error('🔴 Lỗi nghiêm trọng khi khởi chạy server:', err);
});
