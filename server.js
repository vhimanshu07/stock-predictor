import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

async function fetchHistorical(symbol, days = 60) {
  const period2 = Math.floor(Date.now() / 1000);
  const period1 = period2 - days * 24 * 60 * 60;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${period1}&period2=${period2}&interval=1d`;

  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' }
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const result = data.chart.result[0];
  const timestamps = result.timestamp || [];
  const quote = result.indicators.quote[0];
  const meta = result.meta;

  const historical = timestamps.map((t, i) => ({
    date: new Date(t * 1000),
    open: quote.open[i],
    high: quote.high[i],
    low: quote.low[i],
    close: quote.close[i],
    volume: quote.volume[i],
  })).filter(d => d.close !== null);

  return {
    historical,
    quote: {
      regularMarketPrice: meta.regularMarketPrice,
      regularMarketChange: meta.regularMarketPrice - meta.previousClose,
      regularMarketChangePercent: ((meta.regularMarketPrice - meta.previousClose) / meta.previousClose) * 100,
      regularMarketPreviousClose: meta.previousClose,
    }
  };
}

const STOCKS = [
  { symbol: 'RELIANCE.NS', name: 'Reliance Industries' },
  { symbol: 'TCS.NS', name: 'TCS' },
  { symbol: 'HDFCBANK.NS', name: 'HDFC Bank' },
  { symbol: 'INFY.NS', name: 'Infosys' },
  { symbol: 'ICICIBANK.NS', name: 'ICICI Bank' },
  { symbol: 'HINDUNILVR.NS', name: 'Hindustan Unilever' },
  { symbol: 'ITC.NS', name: 'ITC' },
  { symbol: 'SBIN.NS', name: 'State Bank of India' },
  { symbol: 'BHARTIARTL.NS', name: 'Bharti Airtel' },
  { symbol: 'KOTAKBANK.NS', name: 'Kotak Mahindra Bank' },
  { symbol: 'LT.NS', name: 'Larsen & Toubro' },
  { symbol: 'AXISBANK.NS', name: 'Axis Bank' },
  { symbol: 'ASIANPAINT.NS', name: 'Asian Paints' },
  { symbol: 'MARUTI.NS', name: 'Maruti Suzuki' },
  { symbol: 'TITAN.NS', name: 'Titan Company' },
  { symbol: 'SUNPHARMA.NS', name: 'Sun Pharma' },
  { symbol: 'ULTRACEMCO.NS', name: 'UltraTech Cement' },
  { symbol: 'WIPRO.NS', name: 'Wipro' },
  { symbol: 'HCLTECH.NS', name: 'HCL Technologies' },
  { symbol: 'TATAMOTORS.NS', name: 'Tata Motors' },
];

function calculateRSI(closes, period = 14) {
  if (closes.length < period + 1) return 50;
  let gains = 0, losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gains += diff;
    else losses += Math.abs(diff);
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}

function calculateSMA(data, period) {
  if (data.length < period) return null;
  const slice = data.slice(-period);
  return slice.reduce((sum, v) => sum + v, 0) / period;
}

function calculateEMA(data, period) {
  if (data.length < period) return null;
  const k = 2 / (period + 1);
  let ema = data.slice(0, period).reduce((s, v) => s + v, 0) / period;
  for (let i = period; i < data.length; i++) {
    ema = data[i] * k + ema * (1 - k);
  }
  return ema;
}

function calculateMACD(closes) {
  const ema12 = calculateEMA(closes, 12);
  const ema26 = calculateEMA(closes, 26);
  if (ema12 === null || ema26 === null) return { macd: 0, signal: 0 };
  const macdLine = ema12 - ema26;

  const macdHistory = [];
  const k12 = 2 / 13, k26 = 2 / 27;
  let e12 = closes.slice(0, 12).reduce((s, v) => s + v, 0) / 12;
  let e26 = closes.slice(0, 26).reduce((s, v) => s + v, 0) / 26;
  for (let i = 12; i < closes.length; i++) {
    e12 = closes[i] * k12 + e12 * (1 - k12);
    if (i >= 26) {
      e26 = closes[i] * k26 + e26 * (1 - k26);
      macdHistory.push(e12 - e26);
    }
  }

  let signalLine = 0;
  if (macdHistory.length >= 9) {
    const k9 = 2 / 10;
    signalLine = macdHistory.slice(0, 9).reduce((s, v) => s + v, 0) / 9;
    for (let i = 9; i < macdHistory.length; i++) {
      signalLine = macdHistory[i] * k9 + signalLine * (1 - k9);
    }
  }

  return { macd: macdLine, signal: signalLine };
}

function analyzeStock(historical, quote) {
  const closes = historical.map(d => d.close);
  const volumes = historical.map(d => d.volume);

  const rsi = calculateRSI(closes);
  const sma10 = calculateSMA(closes, 10);
  const sma20 = calculateSMA(closes, 20);
  const { macd, signal } = calculateMACD(closes);
  const avgVolume = calculateSMA(volumes, 20);
  const currentVolume = volumes[volumes.length - 1];

  const indicators = [];
  let score = 0;

  // RSI
  if (rsi < 30) { score += 1; indicators.push({ name: 'RSI', value: rsi.toFixed(1), signal: 'Oversold (Bullish)', direction: 'up' }); }
  else if (rsi > 70) { score -= 1; indicators.push({ name: 'RSI', value: rsi.toFixed(1), signal: 'Overbought (Bearish)', direction: 'down' }); }
  else if (rsi < 45) { score += 0.5; indicators.push({ name: 'RSI', value: rsi.toFixed(1), signal: 'Leaning Bullish', direction: 'up' }); }
  else if (rsi > 55) { score -= 0.5; indicators.push({ name: 'RSI', value: rsi.toFixed(1), signal: 'Leaning Bearish', direction: 'down' }); }
  else { indicators.push({ name: 'RSI', value: rsi.toFixed(1), signal: 'Neutral', direction: 'neutral' }); }

  // SMA Crossover
  if (sma10 && sma20) {
    if (sma10 > sma20) { score += 1; indicators.push({ name: 'SMA 10/20', value: `${sma10.toFixed(1)} / ${sma20.toFixed(1)}`, signal: 'Golden Cross (Bullish)', direction: 'up' }); }
    else { score -= 1; indicators.push({ name: 'SMA 10/20', value: `${sma10.toFixed(1)} / ${sma20.toFixed(1)}`, signal: 'Death Cross (Bearish)', direction: 'down' }); }
  }

  // MACD
  if (macd > signal) { score += 1; indicators.push({ name: 'MACD', value: macd.toFixed(2), signal: 'Above Signal (Bullish)', direction: 'up' }); }
  else { score -= 1; indicators.push({ name: 'MACD', value: macd.toFixed(2), signal: 'Below Signal (Bearish)', direction: 'down' }); }

  // Volume
  if (avgVolume && currentVolume) {
    const volRatio = currentVolume / avgVolume;
    if (volRatio > 1.5) {
      const priceChange = closes[closes.length - 1] - closes[closes.length - 2];
      if (priceChange > 0) { score += 1; indicators.push({ name: 'Volume', value: `${volRatio.toFixed(1)}x avg`, signal: 'High Volume + Price Up (Bullish)', direction: 'up' }); }
      else { score -= 1; indicators.push({ name: 'Volume', value: `${volRatio.toFixed(1)}x avg`, signal: 'High Volume + Price Down (Bearish)', direction: 'down' }); }
    } else {
      indicators.push({ name: 'Volume', value: `${volRatio.toFixed(1)}x avg`, signal: 'Normal Volume', direction: 'neutral' });
    }
  }

  let prediction, confidence;
  if (score >= 3) { prediction = 'Strong Buy'; confidence = 'High'; }
  else if (score >= 1.5) { prediction = 'Buy'; confidence = 'Medium'; }
  else if (score <= -3) { prediction = 'Strong Sell'; confidence = 'High'; }
  else if (score <= -1.5) { prediction = 'Sell'; confidence = 'Medium'; }
  else { prediction = 'Neutral'; confidence = 'Low'; }

  return {
    prediction,
    confidence,
    score,
    indicators,
    price: quote.regularMarketPrice,
    change: quote.regularMarketChange,
    changePercent: quote.regularMarketChangePercent,
    previousClose: quote.regularMarketPreviousClose,
  };
}

let cachedData = null;
let cacheTime = 0;
const CACHE_DURATION = 5 * 60 * 1000;

app.get('/api/predictions', async (req, res) => {
  try {
    if (cachedData && Date.now() - cacheTime < CACHE_DURATION) {
      return res.json(cachedData);
    }

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 60);

    const predictions = [];
    console.log('Fetching stock data...');

    for (const stock of STOCKS) {
      try {
        const { historical, quote } = await fetchHistorical(stock.symbol);

        console.log(`${stock.symbol}: ${historical.length} days, price=${quote.regularMarketPrice}`);

        if (!historical || historical.length < 30) {
          console.log(`  Skipping ${stock.symbol}: only ${historical.length} data points`);
          continue;
        }

        const analysis = analyzeStock(historical, quote);
        predictions.push({
          symbol: stock.symbol.replace('.NS', ''),
          name: stock.name,
          ...analysis,
        });
      } catch (err) {
        console.error(`Error fetching ${stock.symbol}:`, err.message);
      }
    }
    console.log(`Done. ${predictions.length} stocks analyzed.`);

    predictions.sort((a, b) => b.score - a.score);

    cachedData = {
      predictions,
      lastUpdated: new Date().toISOString(),
      marketStatus: isMarketOpen() ? 'Open' : 'Closed',
    };
    cacheTime = Date.now();

    res.json(cachedData);
  } catch (error) {
    console.error('API error:', error);
    res.status(500).json({ error: 'Failed to fetch predictions' });
  }
});

function isMarketOpen() {
  const now = new Date();
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const day = ist.getDay();
  const hours = ist.getHours();
  const minutes = ist.getMinutes();
  const time = hours * 60 + minutes;
  return day >= 1 && day <= 5 && time >= 555 && time <= 930;
}

app.listen(PORT, () => {
  console.log(`Stock Predictor running at http://localhost:${PORT}`);
});
