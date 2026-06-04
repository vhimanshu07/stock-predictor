# Indian Stock Predictor

A simple web app that uses technical indicators to predict which NSE/BSE stocks might go up or down today.

## How It Works

The app analyzes the top 20 Nifty 50 stocks using 4 technical indicators:
- **RSI (14-day)** — Identifies overbought/oversold conditions
- **SMA Crossover (10/20)** — Detects trend direction
- **MACD** — Measures momentum
- **Volume Analysis** — Spots unusual trading activity

Each indicator contributes a score. The combined score determines the signal:
- **Strong Buy** (score 3+) — Multiple bullish indicators aligned
- **Buy** (score 1.5+) — Moderate bullish signals
- **Neutral** — Mixed signals
- **Sell** (score -1.5 or less) — Moderate bearish signals
- **Strong Sell** (score -3 or less) — Multiple bearish indicators aligned

## Run Locally

```bash
npm install
npm start
```

Open http://localhost:3000

## Deploy to Render (Free)

1. Push this folder to a GitHub repo
2. Go to https://render.com → New → Web Service
3. Connect your repo
4. Settings:
   - Build Command: `npm install`
   - Start Command: `npm start`
5. Click "Create Web Service"

Your site will be live in ~2 minutes.

## Disclaimer

This is NOT financial advice. Technical indicators are just one tool among many. Past patterns do not guarantee future results. Always do your own research before trading.
