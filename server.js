'use strict';

require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

// ========================================
// 設定
// ========================================
const PORT = process.env.PORT || 3000;

// 本番ドメインを .env の CORS_ORIGIN に設定すると自動反映
// 例: CORS_ORIGIN=https://toilet.example.com
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

// ========================================
// アプリ初期化
// ========================================
const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

// ========================================
// ミドルウェア
// ========================================
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ========================================
// 最新状態のメモリストア
// ========================================
let latestState = {
  door_status: false, // false = 空き (VACANT)
  temperature: null,
  humidity: null,
  updated_at: null,
  device_id: null,
  thing_id: null,
};

// ========================================
// ヘルパー: values 配列から値を取り出す
// ========================================
function extractValue(values, name) {
  if (!Array.isArray(values)) return undefined;
  const entry = values.find((v) => v && v.name === name);
  return entry !== undefined ? entry.value : undefined;
}

// ========================================
// POST /webhook — Arduino IoT Cloud からのデータ受信
// ========================================
app.post('/webhook', (req, res) => {
  const body = req.body;

  // 最低限のバリデーション
  if (!body || !Array.isArray(body.values)) {
    console.warn('[Webhook] Invalid payload:', JSON.stringify(body));
    return res.status(400).json({ error: 'Invalid payload' });
  }

  // 各フィールドを安全に取り出す
  const doorStatus = extractValue(body.values, 'door_status');
  const temperature = extractValue(body.values, 'temperature');
  const humidity = extractValue(body.values, 'humidity');

  // door_status が含まれていれば更新
  if (doorStatus !== undefined) {
    latestState.door_status = Boolean(doorStatus);
  }
  if (temperature !== undefined) {
    latestState.temperature = Number(temperature);
  }
  if (humidity !== undefined) {
    latestState.humidity = Number(humidity);
  }

  // メタ情報も更新
  latestState.device_id = body.device_id || latestState.device_id;
  latestState.thing_id = body.thing_id || latestState.thing_id;
  latestState.updated_at = new Date().toISOString();

  console.log('[Webhook] State updated:', latestState);

  // 接続中の全クライアントにリアルタイム送信
  io.emit('state_update', latestState);

  res.status(200).json({ ok: true });
});

// ========================================
// GET /api/state — 現在の状態を REST でも取得可能にする
// ========================================
app.get('/api/state', (req, res) => {
  res.json(latestState);
});

// ========================================
// Socket.io — 接続時に最新状態を即送信
// ========================================
io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  // 接続直後に現在の状態を返す（画面初期表示のため）
  socket.emit('state_update', latestState);

  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

// ========================================
// サーバー起動
// ========================================
httpServer.listen(PORT, () => {
  console.log(`========================================`);
  console.log(` トイレ サイネージ サーバー起動`);
  console.log(` http://localhost:${PORT}`);
  console.log(` Webhook: POST http://localhost:${PORT}/webhook`);
  console.log(`========================================`);
});
