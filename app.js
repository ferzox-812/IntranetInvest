// ============================================
// IntranetInvest — фронтенд
// ============================================

const PROXY = 'https://intranetinvest-proxy-v2.romaievlev618.workers.dev';

const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

// ============================================
// Плагин для вертикальной пунктирной линии
// ============================================
const verticalLinePlugin = {
  id: 'verticalLine',
  beforeDraw: (chart) => {
    if (chart.tooltip && chart.tooltip._active && chart.tooltip._active.length) {
      const activePoint = chart.tooltip._active[0];
      const ctx = chart.ctx;
      const x = activePoint.element.x;
      const topY = chart.scales.y.top;
      const bottomY = chart.scales.y.bottom;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, bottomY);
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#aaaaaa';
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.restore();
    }
  }
};
Chart.register(verticalLinePlugin);

// ============================================
// Функция для аккордеона подсказки
// ============================================
function toggleHint(id) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('hidden');
}

// ============================================
// Тема (Светлая / Тёмная)
// ============================================
function initTheme() {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'light') {
    document.body.classList.add('light-theme');
    document.getElementById('themeIcon').textContent = '☀️';
  } else {
    document.body.classList.remove('light-theme');
    document.getElementById('themeIcon').textContent = '🌙';
  }
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light-theme');
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
  document.getElementById('themeIcon').textContent = isLight ? '☀️' : '🌙';

  if (!document.querySelector('.tab[data-tab="index"]').classList.contains('hidden')) renderIndexList();
  if (!document.querySelector('.tab[data-tab="stocks"]').classList.contains('hidden')) renderStocksList();
  if (!document.querySelector('.tab[data-tab="dollar"]').classList.contains('hidden')) renderCurrencyList();
  if (!document.querySelector('.tab[data-tab="crypto"]').classList.contains('hidden')) renderCryptoList();
  if (!document.querySelector('.tab[data-tab="moex"]').classList.contains('hidden')) renderMoexStocksList();

  if (currentIndex && !document.getElementById('indexDetailView').classList.contains('hidden')) renderIndexDetail(currentIndex, { days: 365 });
  if (currentTicker && !document.getElementById('stockView').classList.contains('hidden')) renderChart('stock', currentTicker, { days: 365 });
  if (currentCurrency && !document.getElementById('currencyView').classList.contains('hidden')) renderCurrencyChart(currentCurrency, { days: 365 });
  if (currentCoin && !document.getElementById('cryptoView').classList.contains('hidden')) renderCryptoDetail(currentCoin, { days: 365 });
  if (currentMoexTicker && !document.getElementById('moexStockView').classList.contains('hidden')) renderMoexChart(currentMoexTicker, { days: 365 });
}

initTheme();
document.getElementById('themeToggle').addEventListener('click', toggleTheme);

// ============================================
// Прокси-запросы
// ============================================
async function fetchViaProxy(targetUrl) {
  const url = `${PROXY}?url=${encodeURIComponent(targetUrl)}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

async function fetchJSONViaProxy(targetUrl) {
  const text = await fetchViaProxy(targetUrl);
  try { return JSON.parse(text); }
  catch (e) { throw new Error('Ответ не JSON: ' + text.slice(0, 100)); }
}

// ============================================
// Цвет тренда
// ============================================
function getTrendColor(values) {
  const clean = values.filter(v => v != null);
  if (clean.length < 2) return { border: '#888888', background: 'rgba(136, 136, 136, 0.15)' };
  const isGrowing = clean[clean.length - 1] >= clean[0];
  return isGrowing
    ? { border: '#26a269', background: 'rgba(38, 162, 105, 0.2)' }
    : { border: '#e01b24', background: 'rgba(224, 27, 36, 0.2)' };
}

// ============================================
// Настройки графиков
// ============================================
function getChartOptions() {
  const isLight = document.body.classList.contains('light-theme');
  const gridColor = isLight ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.05)';
  const textColor = isLight ? '#666666' : '#888888';

  const tooltipBg = isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(20, 20, 20, 0.95)';
  const titleColor = isLight ? '#888888' : '#aaaaaa';
  const bodyColor = isLight ? '#000000' : '#ffffff';
  const tooltipBorder = isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)';

  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: tooltipBg,
        titleColor: titleColor,
        titleFont: { size: 11, weight: '500' },
        titleMarginBottom: 4,
        bodyColor: bodyColor,
        bodyFont: { size: 14, weight: '700' },
        borderColor: tooltipBorder,
        borderWidth: 1,
        padding: 8,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          label: function(context) {
            let label = context.dataset.label || '';
            if (label) label += ': ';
            if (context.parsed.y !== null) {
              label += context.parsed.y.toLocaleString('ru-RU', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 4
              });
            }
            return label;
          }
        }
      }
    },
    scales: {
      x: { display: false, grid: { display: false } },
      y: {
        border: { display: false },
        grid: { color: gridColor, drawTicks: false },
        ticks: { color: textColor, padding: 10, font: { size: 10 }, maxTicksLimit: 5 }
      }
    }
  };
}

// ============================================
// Навигация
// ============================================
const SUBTITLES = {
  home: 'Главная',
  p2p: 'Приобрести криптовалюту',
  support: 'Поддержать проект',
  stocks: 'Иностранные акции',
  stocksChoice: 'Акции',
  index: 'Индексы',
  dollar: 'Валюты',
  crypto: 'Криптовалюты',
  notepad: 'Блокнот',
  moex: 'Российские акции',
};

const LOADED = {};

function switchTab(name) {
  document.querySelectorAll('.tab').forEach(el => el.classList.add('hidden'));
  document.querySelector(`.tab[data-tab="${name}"]`)?.classList.remove('hidden');
  document.getElementById('pageSubtitle').textContent = SUBTITLES[name] || '';

  if (name === 'index' && !LOADED.index) { LOADED.index = true; renderIndexList(); }
  if (name === 'stocks' && !LOADED.stocks) { LOADED.stocks = true; renderStocksList(); }
  if (name === 'dollar' && !LOADED.dollar) { LOADED.dollar = true; renderCurrencyList(); }
  if (name === 'crypto' && !LOADED.crypto) { LOADED.crypto = true; renderCryptoList(); }
  if (name === 'moex' && !LOADED.moex) { LOADED.moex = true; renderMoexStocksList(); }

  if (name === 'notepad' && typeof notepadDate !== 'undefined' && notepadDate) {
    notepadDate.dispatchEvent(new Event('change'));
  }
}

document.querySelectorAll('.home-tile').forEach(tile => {
  tile.addEventListener('click', () => {
    const target = tile.dataset.target;
    switchTab(target === 'stocks' ? 'stocksChoice' : target);
  });
});

document.querySelectorAll('.crypto-buy-banner').forEach(banner => banner.addEventListener('click', () => switchTab(banner.dataset.target)));
document.querySelectorAll('.back-btn[data-back]').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.back)));

document.querySelectorAll('[data-target-tab]').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.targetTab));
});

document.getElementById('notepadBtn').addEventListener('click', () => switchTab('notepad'));

// ============================================
// Индексы (Список)
// ============================================
async function renderIndexList() {
  try {
    const sp500Data = await loadSP500History({ days: 3 });
    if (sp500Data.values.length > 0) {
      document.getElementById('sp500PriceList').textContent = sp500Data.values[sp500Data.values.length - 1].toFixed(2);
    }
  } catch (e) {
    console.error('Ошибка загрузки списка индексов:', e);
  }
}

document.getElementById('indexList').addEventListener('click', (e) => {
  const row = e.target.closest('.stock-row');
  if (row && row.dataset.index) {
    openIndexView(row.dataset.index);
  }
});

// ============================================
// Экран Индекса (Детализация)
// ============================================
let currentIndex = null;

function openIndexView(indexType) {
  currentIndex = indexType;
  const titles = { sp500: 'S&P 500' };
  document.getElementById('indexDetailTitle').textContent = titles[indexType] || indexType;
  document.querySelectorAll('#indexDetailPeriods .period-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('#indexDetailPeriods .period-btn[data-days="365"]')?.classList.add('active');

  document.getElementById('indexHintBtn').classList.add('hidden');
  document.getElementById('indexHintText').classList.add('hidden');

  const statsBtn = document.getElementById('indexStatsBtn');
  statsBtn.style.display = 'block';
  statsBtn.onclick = async () => {
    const rows = await loadIndexStats();
    const html = rows.map(r => `<div class="stats-row"><span class="stats-label">${r.label}</span><span class="stats-value">${r.value}</span></div>`).join('');
    openStats(titles[indexType], html);
  };

  document.getElementById('indexDetailView').classList.remove('hidden');
  renderIndexDetail(indexType, { days: 365 });
}

function closeIndexView() {
  document.getElementById('indexDetailView').classList.add('hidden');
  currentIndex = null;
}

document.getElementById('indexDetailBack').addEventListener('click', closeIndexView);

// ============================================
// Иностранные акции (Топ-20 через Yahoo)
// ============================================
const TOP_STOCKS = [
  { ticker: 'NVDA', name: 'NVIDIA' },
  { ticker: 'AAPL', name: 'Apple' },
  { ticker: 'GOOGL', name: 'Alphabet' },
  { ticker: 'MSFT', name: 'Microsoft' },
  { ticker: 'AMZN', name: 'Amazon' },
  { ticker: 'AVGO', name: 'Broadcom' },
  { ticker: 'META', name: 'Meta' },
  { ticker: 'TSLA', name: 'Tesla' },
  { ticker: 'BRK-B', name: 'Berkshire Hathaway' },
  { ticker: 'WMT', name: 'Walmart' },
  { ticker: 'LLY', name: 'Eli Lilly' },
  { ticker: 'JPM', name: 'JPMorgan Chase' },
  { ticker: 'XOM', name: 'Exxon Mobil' },
  { ticker: 'JNJ', name: 'Johnson & Johnson' },
  { ticker: 'V', name: 'Visa' },
  { ticker: 'MA', name: 'Mastercard' },
  { ticker: 'COST', name: 'Costco' },
  { ticker: 'ORCL', name: 'Oracle' },
  { ticker: 'CVX', name: 'Chevron' },
  { ticker: 'NFLX', name: 'Netflix' }
];

let allStocks = [];
async function renderStocksList() {
  const listEl = document.getElementById('stocksList');
  listEl.innerHTML = '<p class="status">Загрузка акций...</p>';

  try {
    const results = [];
    for (let i = 0; i < TOP_STOCKS.length; i += 5) {
      const batch = TOP_STOCKS.slice(i, i + 5);
      const promises = batch.map(async (stock) => {
        try {
          const data = await loadYahooHistory(stock.ticker, { days: 2 });
          if (data.values.length > 0) {
            const last = data.values[data.values.length - 1];
            const prev = data.values.length > 1 ? data.values[data.values.length - 2] : last;
            const change = ((last - prev) / prev * 100);
            return { ticker: stock.ticker, name: stock.name, last, change };
          }
        } catch (e) { console.log(`Ошибка ${stock.ticker}:`, e.message); }
        return null;
      });
      const batchResults = await Promise.all(promises);
      results.push(...batchResults.filter(r => r !== null));
      await new Promise(r => setTimeout(r, 200));
    }

    allStocks = results;
    renderStocksRows(allStocks);
  } catch (e) {
    listEl.innerHTML = `<p class="status">Ошибка: ${e.message}</p>`;
  }
}

function renderStocksRows(stocks) {
  const listEl = document.getElementById('stocksList');
  if (stocks.length === 0) { listEl.innerHTML = `<p class="status">Ничего не найдено</p>`; return; }

  listEl.innerHTML = stocks.map(s => {
    const changeClass = s.change > 0 ? 'up' : (s.change < 0 ? 'down' : '');
    const changeText = s.change != null ? `${s.change > 0 ? '+' : ''}${s.change.toFixed(2)}%` : '—';

    const logoUrl = `https://logoapi.sh/ticker/${s.ticker}.svg`;

    return `<div class="stock-row" data-ticker="${s.ticker}" data-name="${s.name || ''}">
      <div style="display: flex; align-items: center; gap: 10px;">
        <img src="${logoUrl}" style="width: 24px; height: 24px; border-radius: 4px;" alt="${s.ticker}">
        <div>
          <div class="stock-ticker">${s.ticker}</div>
          <div class="stock-name">${s.name || ''}</div>
        </div>
      </div>
      <div class="stock-price">$${s.last.toFixed(2)}</div>
      <div class="stock-change ${changeClass}">${changeText}</div>
    </div>`;
  }).join('');

  listEl.querySelectorAll('.stock-row').forEach(row => row.addEventListener('click', () => openStockView(row.dataset.ticker, row.dataset.name)));
}

// ============================================
// Экран Акции
// ============================================
let currentTicker = null;

function openStockView(ticker, name) {
  currentTicker = ticker;
  document.getElementById('stockTitle').textContent = ticker;
  document.getElementById('stockSubtitle').textContent = name || '';

  document.querySelectorAll('#stockPeriods .period-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('#stockPeriods .period-btn[data-days="365"]')?.classList.add('active');
  document.getElementById('stockHintBtn').classList.add('hidden');
  document.getElementById('stockHintText').classList.add('hidden');

  const statsBtn = document.getElementById('stockStatsBtn');
  statsBtn.style.display = 'block';
  statsBtn.onclick = async () => {
    statsBtn.textContent = 'Загрузка...';
    const chart = Chart.getChart('stockChart');
    let currentPrice = 0;
    let change = 0;
    if (chart) {
      const dataArr = chart.data.datasets[0].data;
      currentPrice = dataArr[dataArr.length - 1];
      change = ((currentPrice - dataArr[0]) / dataArr[0] * 100);
    }

    const rows = await loadStockStats(ticker, currentPrice, change);
    statsBtn.textContent = '📊 Показатели';
    const html = rows.map(r => `<div class="stats-row"><span class="stats-label">${r.label}</span><span class="stats-value">${r.value}</span></div>`).join('');
    openStats(ticker, html);
  };

  document.getElementById('stockView').classList.remove('hidden');
  renderChart('stock', ticker, { days: 365 });
}

function closeStockView() {
  document.getElementById('stockView').classList.add('hidden');
  currentTicker = null;
}

document.getElementById('stockBack').addEventListener('click', closeStockView);

// ============================================
// Валюты (Список)
// ============================================
async function renderCurrencyList() {
  try {
    const [usd, eur, cny] = await Promise.all([
      loadCurrencyHistory('USD', { days: 7 }),
      loadCurrencyHistory('EUR', { days: 7 }),
      loadCurrencyHistory('CNY', { days: 7 })
    ]);
    const update = (data, priceId) => {
      const el = document.getElementById(priceId);
      if (data.values.length > 0) el.textContent = `${data.values[data.values.length - 1].toFixed(4)} ₽`;
    };
    update(usd, 'usdPriceList'); update(eur, 'eurPriceList'); update(cny, 'cnyPriceList');
  } catch (e) { console.error('Ошибка списка валют:', e); }
}

document.querySelectorAll('#dollarList .stock-row').forEach(row => {
  row.addEventListener('click', () => openCurrencyView(row.dataset.currency));
});

// ============================================
// Экран Валюты
// ============================================
let currentCurrency = null;

function openCurrencyView(currency) {
  currentCurrency = currency;
  const names = { USD: 'Доллар (USD/RUB)', EUR: 'Евро (EUR/RUB)', CNY: 'Юань (CNY/RUB)' };
  document.getElementById('currencyTitle').textContent = names[currency] || currency;
  document.querySelectorAll('#currencyPeriods .period-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('#currencyPeriods .period-btn[data-days="365"]')?.classList.add('active');
  document.getElementById('currencyView').classList.remove('hidden');
  renderCurrencyChart(currency, { days: 365 });
}

function closeCurrencyView() {
  document.getElementById('currencyView').classList.add('hidden');
  currentCurrency = null;
}

document.getElementById('currencyBack').addEventListener('click', closeCurrencyView);

// ============================================
// Крипта (Список)
// ============================================
async function renderCryptoList() {
  try {
    const [btc, gram, eth, sol, trx, bnb, ltc] = await Promise.all([
      loadCryptoHistory('bitcoin', { days: 7 }),
      loadCryptoHistory('gram', { days: 7 }),
      loadCryptoHistory('ethereum', { days: 7 }),
      loadCryptoHistory('solana', { days: 7 }),
      loadCryptoHistory('tron', { days: 7 }),
      loadCryptoHistory('bnb', { days: 7 }),
      loadCryptoHistory('litecoin', { days: 7 })
    ]);

    const update = (data, priceId) => {
      const el = document.getElementById(priceId);
      if (data.values.length > 0) el.textContent = `$${data.values[data.values.length - 1].toFixed(2)}`;
    };

    update(btc, 'btcPriceList');
    update(gram, 'tonPriceList');
    update(eth, 'ethPriceList');
    update(sol, 'solPriceList');
    update(trx, 'trxPriceList');
    update(bnb, 'bnbPriceList');
    update(ltc, 'ltcPriceList');

  } catch (e) { console.error('Ошибка списка крипты:', e); }
}

document.querySelectorAll('#cryptoList .stock-row').forEach(row => {
  row.addEventListener('click', () => openCryptoView(row.dataset.coin));
});

// ============================================
// Экран Крипты
// ============================================
let currentCoin = null;

function openCryptoView(coin) {
  currentCoin = coin;
  const names = {
    bitcoin: 'Bitcoin (BTC)',
    gram: 'Gram (GRAM)',
    ethereum: 'Ethereum (ETH)',
    solana: 'Solana (SOL)',
    tron: 'TRON (TRX)',
    bnb: 'Binance Coin (BNB)',
    litecoin: 'Litecoin (LTC)'
  };
  document.getElementById('cryptoTitle').textContent = names[coin] || coin;
  document.querySelectorAll('#cryptoDetailPeriods .period-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('#cryptoDetailPeriods .period-btn[data-days="365"]')?.classList.add('active');

  const statsBtn = document.getElementById('cryptoStatsBtn');
  statsBtn.style.display = 'block';
  statsBtn.onclick = async () => {
    statsBtn.textContent = 'Загрузка...';
    const chart = Chart.getChart('cryptoDetailChart');
    let currentPrice = 0;
    let change = 0;
    if (chart) {
      const dataArr = chart.data.datasets[0].data;
      currentPrice = dataArr[dataArr.length - 1];
      change = ((currentPrice - dataArr[0]) / dataArr[0] * 100);
    }

    const rows = await loadCryptoStats(coin, currentPrice, change);
    statsBtn.textContent = '📊 Показатели';
    const html = rows.map(r => `<div class="stats-row"><span class="stats-label">${r.label}</span><span class="stats-value">${r.value}</span></div>`).join('');
    openStats(coin.toUpperCase(), html);
  };

  document.getElementById('cryptoView').classList.remove('hidden');
  renderCryptoDetail(coin, { days: 365 });
}

function closeCryptoView() {
  document.getElementById('cryptoView').classList.add('hidden');
  currentCoin = null;
}

document.getElementById('cryptoBack').addEventListener('click', closeCryptoView);

// ============================================
// Загрузка S&P 500 (Каскад)
// ============================================
async function loadSP500History(period) {
  const days = period.days;
  const url = `${PROXY}?url=sp500%2Fhistory&days=${days}`;

  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const text = await response.text();
  let data;
  try { data = JSON.parse(text); }
  catch (e) { throw new Error('Ответ не JSON: ' + text.slice(0, 100)); }

  if (!data || !data.labels || data.labels.length === 0) {
    throw new Error('Нет данных S&P 500');
  }

  return { labels: data.labels, values: data.values };
}

// ============================================
// Загрузка акций через Yahoo
// ============================================
async function loadYahooHistory(ticker, period) {
  const days = period.days;
  const end = Math.floor(Date.now() / 1000);
  const start = end - (days * 24 * 60 * 60);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?period1=${start}&period2=${end}&interval=1d`;
  const data = await fetchJSONViaProxy(url);

  if (!data.chart || !data.chart.result || !data.chart.result[0]) throw new Error(`Нет данных для ${ticker}`);

  const result = data.chart.result[0];
  const timestamps = result.timestamp;
  const closes = result.indicators.quote[0].close;
  const labels = [], values = [];

  for (let i = 0; i < timestamps.length; i++) {
    if (closes[i] !== null) {
      labels.push(new Date(timestamps[i] * 1000).toISOString().slice(0, 10));
      values.push(closes[i]);
    }
  }
  return { labels, values };
}

// ============================================
// Загрузка Валют (Frankfurter)
// ============================================
async function loadCurrencyHistory(baseCurrency, period) {
  const end = new Date(), start = new Date();
  start.setDate(start.getDate() - period.days);
  const fmt = (d) => d.toISOString().slice(0, 10);
  const url = `https://api.frankfurter.dev/v2/rates?base=${baseCurrency}&quotes=RUB&from=${fmt(start)}&to=${fmt(end)}`;
  const data = await fetchJSONViaProxy(url);
  if (!Array.isArray(data)) throw new Error('Ошибка Frankfurter');
  const sorted = data.slice().sort((a, b) => a.date.localeCompare(b.date));
  return { labels: sorted.map(row => row.date), values: sorted.map(row => row.rate) };
}

// ============================================
// Загрузка Крипты (Kraken)
// ============================================
async function loadCryptoHistory(symbol, period) {
  const pairMap = {
    'bitcoin': 'XBTUSD', 'gram': 'TONUSD', 'ethereum': 'ETHUSD',
    'solana': 'SOLUSD', 'tron': 'TRXUSD', 'bnb': 'BNBUSD', 'litecoin': 'LTCUSD'
  };
  const pair = pairMap[symbol] || symbol;
  const is24h = period.hours === 24;
  const interval = is24h ? 60 : 1440;
  const limit = is24h ? 24 : period.days;
  const url = `https://api.kraken.com/0/public/OHLC?pair=${pair}&interval=${interval}`;
  const data = await fetchJSONViaProxy(url);
  if (!data.result) throw new Error('Ошибка Kraken');
  const resultKey = Object.keys(data.result).find(k => k !== 'last');
  if (!resultKey) throw new Error('Нет данных Kraken');
  const candles = data.result[resultKey].slice(-limit);
  return { labels: candles.map(c => { const d = new Date(c[0] * 1000); return is24h ? d.toISOString().slice(11, 16) : d.toISOString().slice(0, 10); }), values: candles.map(c => parseFloat(c[4])) };
}

// ============================================
// Отрисовка графиков
// ============================================
function drawSimpleChart(canvasEl, statusEl, data, label) {
  const existingChart = Chart.getChart(canvasEl);
  if (existingChart) existingChart.destroy();

  const color = getTrendColor(data.values);
  const ctx = canvasEl.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 300);
  gradient.addColorStop(0, color.background);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');

  const chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.labels,
      datasets: [{
        label: label,
        data: data.values,
        borderColor: color.border,
        backgroundColor: gradient,
        fill: true, tension: 0.3, pointRadius: 0, pointHoverRadius: 6,
        pointHoverBackgroundColor: color.border, pointHoverBorderColor: '#fff',
        pointHoverBorderWidth: 2, borderWidth: 2
      }]
    },
    options: getChartOptions()
  });

  const last = data.values[data.values.length - 1], first = data.values[0];
  const change = ((last - first) / first * 100).toFixed(2);
  const statusColor = change > 0 ? '#26a269' : (change < 0 ? '#e01b24' : '#888');
  statusEl.innerHTML = `Текущее: $${last.toFixed(2)} <span style="color: ${statusColor}">(${change > 0 ? '+' : ''}${change}%)</span>`;

  return chart;
}

async function renderChart(target, secid, period) {
  const statusEl = document.getElementById(target === 'index' ? 'chartStatus' : 'stockChartStatus');
  const canvasEl = document.getElementById(target === 'index' ? 'imoexChart' : 'stockChart');
  statusEl.textContent = 'Загрузка...';
  try {
    const data = await loadYahooHistory(secid, period);
    if (target !== 'index') drawSimpleChart(canvasEl, statusEl, data, secid);
  } catch (e) { statusEl.textContent = 'Ошибка: ' + e.message; }
}

async function renderIndexDetail(indexType, period) {
  const statusEl = document.getElementById('indexDetailStatus');
  const canvasEl = document.getElementById('indexDetailChart');
  statusEl.textContent = 'Загрузка...';

  try {
    let data;
    let label;
    if (indexType === 'sp500') {
      data = await loadSP500History(period);
      label = 'S&P 500';
    }
    if (!data || !data.values || data.values.length === 0) throw new Error('Данные пустые');
    drawSimpleChart(canvasEl, statusEl, data, label);
  } catch (e) {
    statusEl.textContent = 'Ошибка: ' + e.message;
  }
}

async function renderCurrencyChart(currency, period) {
  const statusEl = document.getElementById('currencyChartStatus');
  const canvasEl = document.getElementById('currencyChart');
  statusEl.textContent = 'Загрузка...';
  try {
    const data = await loadCurrencyHistory(currency, period);
    drawSimpleChart(canvasEl, statusEl, data, currency);
    statusEl.textContent = `${data.values[data.values.length - 1].toFixed(4)} ₽ • Изменение: ${((data.values[data.values.length - 1] - data.values[0]) / data.values[0] * 100).toFixed(2)}%`;
  } catch (e) { statusEl.textContent = 'Ошибка: ' + e.message; }
}

async function renderCryptoDetail(coin, period) {
  const statusEl = document.getElementById('cryptoDetailStatus');
  const canvasEl = document.getElementById('cryptoDetailChart');
  statusEl.textContent = 'Загрузка...';
  try {
    const data = await loadCryptoHistory(coin, period);
    drawSimpleChart(canvasEl, statusEl, data, coin.toUpperCase());
    statusEl.textContent = `$${data.values[data.values.length - 1].toFixed(2)} • Изменение: ${((data.values[data.values.length - 1] - data.values[0]) / data.values[0] * 100).toFixed(2)}%`;
  } catch (e) { statusEl.textContent = 'Ошибка: ' + e.message; }
}

// ============================================
// Обработчики кнопок периодов
// ============================================
document.querySelectorAll('#indexDetailPeriods .period-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#indexDetailPeriods .period-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const days = parseInt(btn.dataset.days);

    document.getElementById('indexHintBtn').classList.toggle('hidden', days !== 3);
    if (days !== 3) document.getElementById('indexHintText').classList.add('hidden');
    if (currentIndex) renderIndexDetail(currentIndex, { days });
  });
});

document.querySelectorAll('#stockPeriods .period-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#stockPeriods .period-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const days = parseInt(btn.dataset.days);
    document.getElementById('stockHintBtn').classList.toggle('hidden', days !== 3);
    if (days !== 3) document.getElementById('stockHintText').classList.add('hidden');
    if (currentTicker) renderChart('stock', currentTicker, { days });
  });
});

document.querySelectorAll('#currencyPeriods .period-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#currencyPeriods .period-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    if (currentCurrency) renderCurrencyChart(currentCurrency, { days: parseInt(btn.dataset.days) });
  });
});

document.querySelectorAll('#cryptoDetailPeriods .period-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#cryptoDetailPeriods .period-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    if (currentCoin) renderCryptoDetail(currentCoin, btn.dataset.hours ? { hours: 24 } : { days: parseInt(btn.dataset.days) });
  });
});

// ============================================
// Поиск
// ============================================
document.getElementById('stocksSearch')?.addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  if (!q) { renderStocksRows(allStocks); return; }
  renderStocksRows(allStocks.filter(s => s.ticker.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)));
});

// ============================================
// Кошельки
// ============================================
document.querySelectorAll('.wallet-card').forEach(card => {
  card.addEventListener('click', async () => {
    const address = card.dataset.copy;
    if (!address) return;
    try { await navigator.clipboard.writeText(address); } catch (e) { const t = document.createElement('textarea'); t.value = address; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t); }
    const icon = card.querySelector('.wallet-copy-icon');
    const orig = icon.textContent;
    icon.textContent = '✅'; icon.style.opacity = '1';
    if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    setTimeout(() => { icon.textContent = orig; icon.style.opacity = '0.6'; }, 1500);
  });

  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    card.style.transform = `scale(0.98) translate(${(x - rect.width/2)/80}px, ${(y - rect.height/2)/80}px)`;
    card.style.transition = 'transform 0.1s ease';
  });

  card.addEventListener('mouseleave', () => {
    card.style.transform = 'scale(1) translate(0, 0)';
    card.style.transition = 'transform 0.3s ease';
  });
});

// ============================================
// Статистика и показатели (с фолбэками)
// ============================================
function openStats(title, content) {
  document.getElementById('statsTitle').textContent = title;
  document.getElementById('statsContent').innerHTML = content;
  document.getElementById('statsModal').classList.remove('hidden');
}

document.getElementById('closeStatsBtn')?.addEventListener('click', () => {
  document.getElementById('statsModal').classList.add('hidden');
});

document.getElementById('statsModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'statsModal') {
    document.getElementById('statsModal').classList.add('hidden');
  }
});

function formatNumber(num) {
  if (num == null) return '—';
  if (num > 1e9) return (num / 1e9).toFixed(2) + ' B';
  if (num > 1e6) return (num / 1e6).toFixed(2) + ' M';
  return num.toLocaleString('ru-RU');
}

async function loadStockStats(ticker, currentPrice, change) {
  try {
    const url = `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${ticker}?modules=summaryDetail,defaultKeyStatistics,financialData`;
    const data = await fetchJSONViaProxy(url);
    const result = data.quoteSummary?.result?.[0];

    if (!result) throw new Error('Нет данных');

    const summary = result.summaryDetail || {};
    const keyStats = result.defaultKeyStatistics || {};
    const finData = result.financialData || {};

    return [
      { label: 'Капитализация', value: formatNumber(summary.marketCap?.raw) },
      { label: 'P/E (Текущий)', value: summary.trailingPE?.raw?.toFixed(2) || '—' },
      { label: 'P/E (Форвардный)', value: summary.forwardPE?.raw?.toFixed(2) || '—' },
      { label: 'P/S', value: keyStats.priceToSalesTrailing12Months?.raw?.toFixed(2) || '—' },
      { label: 'Выручка (TTM)', value: formatNumber(finData.totalRevenue?.raw) },
      { label: 'EBITDA', value: formatNumber(finData.ebitda?.raw) },
      { label: 'Див. доходность', value: summary.dividendYield?.raw ? (summary.dividendYield.raw * 100).toFixed(2) + '%' : '—' },
    ];
  } catch (e) {
    const changeColor = change > 0 ? '#26a269' : (change < 0 ? '#e01b24' : '#888');
    return [
      { label: 'Тикер', value: ticker },
      { label: 'Текущая цена', value: `$${currentPrice.toFixed(2)}` },
      { label: 'Изменение', value: `<span style="color: ${changeColor}">${change > 0 ? '+' : ''}${change.toFixed(2)}%</span>` },
      { label: 'Детальная статистика', value: 'Временно недоступна (API Yahoo)' },
    ];
  }
}

async function loadCryptoStats(symbol, currentPrice, change) {
  try {
    const idMap = { bitcoin: 'bitcoin', gram: 'the-open-network', ethereum: 'ethereum', solana: 'solana', tron: 'tron', bnb: 'binancecoin', litecoin: 'litecoin' };
    const coinId = idMap[symbol];
    if (!coinId) throw new Error('Неизвестная монета');

    const url = `https://api.coingecko.com/api/v3/coins/${coinId}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`;
    const data = await fetchJSONViaProxy(url);

    if (!data.market_data) throw new Error('Нет данных');
    const md = data.market_data;

    return [
      { label: 'Капитализация', value: formatNumber(md.market_cap.usd) + ' $' },
      { label: 'Объём (24ч)', value: formatNumber(md.total_volume.usd) + ' $' },
      { label: 'Циркулирующее предложение', value: formatNumber(md.circulating_supply) + ' ' + data.symbol.toUpperCase() },
      { label: 'Максимальное предложение', value: formatNumber(md.max_supply) + ' ' + data.symbol.toUpperCase() },
      { label: 'Изменение (24ч)', value: md.price_change_percentage_24h?.toFixed(2) + '%' },
      { label: 'Изменение (7д)', value: md.price_change_percentage_7d?.toFixed(2) + '%' },
    ];
  } catch (e) {
    const changeColor = change > 0 ? '#26a269' : (change < 0 ? '#e01b24' : '#888');
    return [
      { label: 'Монета', value: symbol.toUpperCase() },
      { label: 'Текущая цена', value: `$${currentPrice.toFixed(2)}` },
      { label: 'Изменение', value: `<span style="color: ${changeColor}">${change > 0 ? '+' : ''}${change.toFixed(2)}%</span>` },
      { label: 'Детальная статистика', value: 'Временно недоступна (лимит API)' },
    ];
  }
}

async function loadIndexStats() {
  return [
    { label: 'Страна', value: 'США' },
    { label: 'Кол-во компаний', value: '500' },
    { label: 'Период пересмотра', value: 'Ежеквартально' },
    { label: 'Вес топ-10', value: '~35%' },
  ];
}

// ============================================
// Блокнот инвестора
// ============================================
const NOTEPAD_LIMIT = 5000;

const notepadDate = document.getElementById('notepadDate');
const notepadText = document.getElementById('notepadText');
const notepadCounter = document.getElementById('notepadCounter');

if (notepadDate && notepadText) {
  const today = new Date().toISOString().slice(0, 10);
  notepadDate.value = today;

  notepadDate.addEventListener('change', () => {
    const dateKey = `notepad_${notepadDate.value}`;
    const savedText = localStorage.getItem(dateKey) || '';
    notepadText.value = savedText;
    updateCounter();
  });

  function updateCounter() {
    const len = notepadText.value.length;
    notepadCounter.textContent = `${len} / ${NOTEPAD_LIMIT}`;
    if (len >= NOTEPAD_LIMIT) {
      notepadCounter.style.color = '#e01b24';
    } else {
      notepadCounter.style.color = 'var(--text-muted)';
    }
  }

  notepadText.addEventListener('input', () => {
    if (notepadText.value.length > NOTEPAD_LIMIT) {
      notepadText.value = notepadText.value.slice(0, NOTEPAD_LIMIT);
    }
    updateCounter();
  });

  document.getElementById('notepadSaveBtn').addEventListener('click', () => {
    const dateKey = `notepad_${notepadDate.value}`;
    localStorage.setItem(dateKey, notepadText.value);

    if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    const btn = document.getElementById('notepadSaveBtn');
    const originalText = btn.textContent;
    btn.textContent = 'Сохранено ✅';
    setTimeout(() => { btn.textContent = originalText; }, 1500);
  });

  notepadDate.dispatchEvent(new Event('change'));
}

// ============================================
// Lottie анимации
// ============================================
if (typeof lottie !== 'undefined') {
  lottie.loadAnimation({ container: document.getElementById('gemAnimation'), renderer: 'svg', loop: true, autoplay: true, path: 'gem.json' });
  lottie.loadAnimation({ container: document.getElementById('supportAnimation'), renderer: 'svg', loop: true, autoplay: true, path: 'support.json' });
}

// ============================================
// РОССИЙСКИЕ АКЦИИ (MOEX)
// ============================================

let allMoexStocks = [];
let currentMoexTicker = null;

// Загрузка списка акций TQBR, сортировка по объёму торгов, топ-100.
// securities: SECID, SHORTNAME, PREVPRICE
// marketdata: SECID, VALTODAY, LAST, LASTTOPREVPRICE (процент изменения к предыдущему закрытию)
async function loadTopStocks() {
  const url = 'https://iss.moex.com/iss/engines/stock/markets/shares/boards/TQBR/securities.json?iss.meta=off&iss.only=securities,marketdata&securities.columns=SECID,SHORTNAME,PREVPRICE&marketdata.columns=SECID,VALTODAY,LAST,LASTTOPREVPRICE';
  const data = await fetchJSONViaProxy(url);

  // Блок securities
  const secCols = data.securities.columns;
  const secRows = data.securities.data;
  const secIdx = secCols.indexOf('SECID');
  const nameIdx = secCols.indexOf('SHORTNAME');
  const priceIdx = secCols.indexOf('PREVPRICE');

  if (secIdx === -1 || priceIdx === -1) {
    throw new Error('MOEX securities: нет нужных колонок: ' + secCols.join(','));
  }

  // Блок marketdata
  const mdCols = data.marketdata.columns;
  const mdRows = data.marketdata.data;
  const mdSecIdx = mdCols.indexOf('SECID');
  const valIdx = mdCols.indexOf('VALTODAY');
  const lastIdx = mdCols.indexOf('LAST');
  const chgIdx = mdCols.indexOf('LASTTOPREVPRICE');

  if (mdSecIdx === -1 || valIdx === -1) {
    throw new Error('MOEX marketdata: нет нужных колонок: ' + mdCols.join(','));
  }

  // Собираем marketdata по SECID
  const mdMap = {};
  for (const r of mdRows) {
    mdMap[r[mdSecIdx]] = {
      volume: r[valIdx] || 0,
      last: lastIdx !== -1 ? r[lastIdx] : null,
      change: chgIdx !== -1 ? r[chgIdx] : null
    };
  }

  return secRows
    .map(r => {
      const ticker = r[secIdx];
      const md = mdMap[ticker] || {};
      // Если LAST есть — показываем его, иначе PREVPRICE
      const price = md.last != null ? md.last : r[priceIdx];
      return {
        ticker,
        name: r[nameIdx],
        price,
        volume: md.volume,
        change: md.change
      };
    })
    .filter(s => s.price != null)
    .sort((a, b) => (b.volume || 0) - (a.volume || 0))
    .slice(0, 100);
}

// История по российской акции через MOEX ISS
async function loadMoexHistory(ticker, period) {
  const days = period.days;
  const from = new Date();
  from.setDate(from.getDate() - days);
  const fromStr = from.toISOString().slice(0, 10);
  const url = `https://iss.moex.com/iss/history/engines/stock/markets/shares/boards/TQBR/securities/${ticker}.json?from=${fromStr}&iss.meta=off`;
  const data = await fetchJSONViaProxy(url);
  const history = data.history;
  const cols = history.columns;
  const rows = history.data;
  const dateIdx = cols.indexOf('TRADEDATE');
  const closeIdx = cols.indexOf('CLOSE');
  const labels = [], values = [];
  for (const r of rows) {
    if (r[closeIdx] != null) {
      labels.push(r[dateIdx]);
      values.push(r[closeIdx]);
    }
  }
  return { labels, values };
}

// Список российских акций
async function renderMoexStocksList() {
  const listEl = document.getElementById('moexStocksList');
  if (!listEl) return;
  listEl.innerHTML = '<p class="status">Загрузка российских акций...</p>';

  try {
    allMoexStocks = await loadTopStocks();
    renderMoexStocksRows(allMoexStocks);
  } catch (e) {
    listEl.innerHTML = `<p class="status">Ошибка: ${e.message}</p>`;
  }
}

function renderMoexStocksRows(stocks) {
  const listEl = document.getElementById('moexStocksList');
  if (!listEl) return;
  if (stocks.length === 0) { listEl.innerHTML = `<p class="status">Ничего не найдено</p>`; return; }

  listEl.innerHTML = stocks.map(s => {
    const priceText = s.price != null ? `${s.price.toFixed(2)} ₽` : '—';
    const changeVal = s.change != null ? Number(s.change) : null;
    const changeClass = changeVal > 0 ? 'up' : (changeVal < 0 ? 'down' : '');
    const changeText = changeVal != null
      ? `${changeVal > 0 ? '+' : ''}${changeVal.toFixed(2)}%`
      : '—';

    const logoUrl = `https://logoapi.sh/ticker/${s.ticker}.svg`;
    const fallback = s.ticker.slice(0, 3).toUpperCase();

    return `<div class="stock-row" data-ticker="${s.ticker}" data-name="${s.name || ''}">
      <div style="display: flex; align-items: center; gap: 10px;">
        <div style="position: relative; width: 24px; height: 24px; flex-shrink: 0;">
          <img src="${logoUrl}" style="width: 24px; height: 24px; border-radius: 4px; position: absolute; top: 0; left: 0;"
               alt="${s.ticker}"
               onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
          <div style="display: none; width: 24px; height: 24px; border-radius: 4px; background: var(--accent, #8b5cf6); color: #fff; align-items: center; justify-content: center; font-size: 9px; font-weight: 700; position: absolute; top: 0; left: 0;">
            ${fallback}
          </div>
        </div>
        <div>
          <div class="stock-ticker">${s.ticker}</div>
          <div class="stock-name">${s.name || ''}</div>
        </div>
      </div>
      <div class="stock-price">${priceText}</div>
      <div class="stock-change ${changeClass}">${changeText}</div>
    </div>`;
  }).join('');

  listEl.querySelectorAll('.stock-row').forEach(row => {
    row.addEventListener('click', () => openMoexStockView(row.dataset.ticker, row.dataset.name));
  });
}

// Экран российской акции
function openMoexStockView(ticker, name) {
  currentMoexTicker = ticker;
  document.getElementById('moexStockTitle').textContent = ticker;
  document.getElementById('moexStockSubtitle').textContent = name || '';

  document.querySelectorAll('#moexStockPeriods .period-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('#moexStockPeriods .period-btn[data-days="365"]')?.classList.add('active');

  document.getElementById('moexStockHintBtn').classList.add('hidden');
  document.getElementById('moexStockHintText').classList.add('hidden');

  document.getElementById('moexStockView').classList.remove('hidden');
  renderMoexChart(ticker, { days: 365 });
}

function closeMoexStockView() {
  document.getElementById('moexStockView').classList.add('hidden');
  currentMoexTicker = null;
}

async function renderMoexChart(ticker, period) {
  const statusEl = document.getElementById('moexStockChartStatus');
  const canvasEl = document.getElementById('moexStockChart');
  statusEl.textContent = 'Загрузка...';
  try {
    const data = await loadMoexHistory(ticker, period);
    if (!data.values.length) throw new Error('Нет данных');
    drawSimpleChart(canvasEl, statusEl, data, ticker);
    const last = data.values[data.values.length - 1];
    statusEl.innerHTML = `Текущее: ${last.toFixed(2)} ₽`;
  } catch (e) {
    statusEl.textContent = 'Ошибка: ' + e.message;
  }
}

// Поиск по российским акциям
document.getElementById('moexStocksSearch')?.addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  if (!q) { renderMoexStocksRows(allMoexStocks); return; }
  renderMoexStocksRows(allMoexStocks.filter(s =>
    s.ticker.toLowerCase().includes(q) || (s.name || '').toLowerCase().includes(q)
  ));
});

// Обработчики периодов и кнопки "назад" для российской акции
document.querySelectorAll('#moexStockPeriods .period-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#moexStockPeriods .period-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const days = parseInt(btn.dataset.days);

    document.getElementById('moexStockHintBtn').classList.toggle('hidden', days !== 3);
    if (days !== 3) document.getElementById('moexStockHintText').classList.add('hidden');

    if (currentMoexTicker) renderMoexChart(currentMoexTicker, { days });
  });
});

document.getElementById('moexStockBack')?.addEventListener('click', closeMoexStockView);

// ============================================
// Старт
// ============================================
switchTab('home');
