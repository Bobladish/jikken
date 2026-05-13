'use strict';

/* =============================================
   SVGテンプレート
============================================= */
const DOOR_SVG = `<svg viewBox="0 0 24 36" fill="none"
  stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
  xmlns="http://www.w3.org/2000/svg">
  <rect x="1.5" y="1.5" width="21" height="33" rx="2"/>
  <circle cx="17" cy="19" r="2" fill="currentColor" stroke="none"/>
</svg>`;

/* =============================================
   要素取得
============================================= */
const doorIconContainer = document.getElementById('door-icon');
const doorText = document.getElementById('door-text');
const tempValue = document.getElementById('temp-value');
const humidValue = document.getElementById('humid-value');
const comfortValue = document.getElementById('comfort-value');
const mainPanel = document.getElementById('main-panel');

const clockEl = document.getElementById('clock');
const dateEl = document.getElementById('date');
const connDot = document.getElementById('conn-dot');
const connLabel = document.getElementById('conn-label');

// 初期表示
doorIconContainer.innerHTML = DOOR_SVG;

/* =============================================
   不快指数 (DI) の計算
============================================= */
function calculateComfort(temp, humid) {
  if (temp === null || humid === null) return '--';
  
  // DI = 0.81T + 0.01H(0.99T - 14.3) + 46.3
  const di = 0.81 * temp + 0.01 * humid * (0.99 * temp - 14.3) + 46.3;
  
  if (di < 60) return '寒い';
  if (di < 70) return '快適';
  if (di < 75) return '普通';
  if (di < 80) return 'やや暑い';
  if (di < 85) return '暑い';
  return '非常に暑い';
}

/* =============================================
   画面更新
============================================= */
function updateDisplay(state) {
  const isOccupied = Boolean(state.door_status);

  // 利用状況の更新
  if (isOccupied) {
    doorIconContainer.className = 'status-icon occupied';
    doorText.className = 'status-text occupied';
    doorText.textContent = '使用中';
    mainPanel.className = 'status-panel occupied';
  } else {
    doorIconContainer.className = 'status-icon vacant';
    doorText.className = 'status-text vacant';
    doorText.textContent = '空室';
    mainPanel.className = 'status-panel';
  }

  // 環境情報の更新
  tempValue.textContent = typeof state.temperature === 'number' ? state.temperature.toFixed(1) : '--.-';
  humidValue.textContent = typeof state.humidity === 'number' ? state.humidity.toFixed(1) : '--.-';
  
  // 快適度の更新
  const comfortText = calculateComfort(state.temperature, state.humidity);
  comfortValue.textContent = comfortText;
  
  // 快適度による色分け (オプション)
  if (comfortText === '快適') {
    comfortValue.style.color = '#4ade80'; // Green
  } else if (comfortText === '普通') {
    comfortValue.style.color = 'var(--text-primary)';
  } else if (comfortText.includes('暑い') || comfortText.includes('寒い')) {
    comfortValue.style.color = '#fbbf24'; // Yellow-orange
  } else {
    comfortValue.style.color = 'var(--text-primary)';
  }
}

/* =============================================
   時計機能
============================================= */
function updateClock() {
  const now  = new Date();
  const hh   = String(now.getHours()).padStart(2, '0');
  const mm   = String(now.getMinutes()).padStart(2, '0');
  const M    = now.getMonth() + 1;
  const D    = now.getDate();
  const days = ['日','月','火','水','木','金','土'];
  const dow  = days[now.getDay()];

  clockEl.textContent = \`\${hh}:\${mm}\`;
  dateEl.textContent  = \`\${M}月\${D}日(\${dow})\`;
}

/* =============================================
   Socket.io イベント
============================================= */
const socket = io();

socket.on('connect', () => {
  connDot.className = 'conn-dot live';
  connLabel.textContent = 'LIVE';
});

socket.on('disconnect', () => {
  connDot.className = 'conn-dot err';
  connLabel.textContent = 'OFFLINE';
});

socket.on('state_update', (state) => {
  updateDisplay(state);
});

/* =============================================
   起動処理
============================================= */
updateClock();
setInterval(updateClock, 1000);

// 初期モック（サーバー接続前やデータがない場合の表示確認用）
updateDisplay({
  door_status: false,
  temperature: null,
  humidity: null
});
