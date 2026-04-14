const express = require('express');
const path = require('path');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

const NIFTY50 = [
  'RELIANCE.NS','TCS.NS','HDFCBANK.NS','INFY.NS','ICICIBANK.NS',
  'HINDUNILVR.NS','ITC.NS','SBIN.NS','BHARTIARTL.NS','KOTAKBANK.NS',
  'LT.NS','AXISBANK.NS','ASIANPAINT.NS','MARUTI.NS','BAJFINANCE.NS',
  'HCLTECH.NS','TITAN.NS','SUNPHARMA.NS','WIPRO.NS','ULTRACEMCO.NS',
  'NESTLEIND.NS','TATAMOTORS.NS','POWERGRID.NS','NTPC.NS','TATASTEEL.NS',
  'TECHM.NS','INDUSINDBK.NS','BAJAJFINSV.NS','ONGC.NS','HINDALCO.NS',
  'JSWSTEEL.NS','ADANIENT.NS','ADANIPORTS.NS','COALINDIA.NS','GRASIM.NS',
  'CIPLA.NS','DIVISLAB.NS','DRREDDY.NS','EICHERMOT.NS','HEROMOTOCO.NS',
  'APOLLOHOSP.NS','SBILIFE.NS','BRITANNIA.NS','BPCL.NS','TATACONSUM.NS',
  'BAJAJ-AUTO.NS','HDFCLIFE.NS','LTIM.NS','SHRIRAMFIN.NS','TRENT.NS'
];

const GLOBAL_INDICES = [
  { symbol: '^GSPC',  name: 'S&P 500',       market: 'US' },
  { symbol: '^IXIC',  name: 'NASDAQ',         market: 'US' },
  { symbol: '^DJI',   name: 'DOW JONES',      market: 'US' },
  { symbol: '^NYA',   name: 'NYSE COMPOSITE',  market: 'US' },
  { symbol: '^NSEI',  name: 'NIFTY 50',       market: 'INDIA' },
  { symbol: '^BSESN', name: 'SENSEX',         market: 'INDIA' },
  { symbol: '^N225',  name: 'NIKKEI 225',     market: 'JAPAN' },
  { symbol: '^HSI',   name: 'HANG SENG',      market: 'HK' },
  { symbol: '000001.SS', name: 'SHANGHAI',    market: 'CHINA' },
  { symbol: '^FTSE',  name: 'FTSE 100',       market: 'LONDON' },
  { symbol: '^GDAXI', name: 'DAX',            market: 'GERMANY' },
  { symbol: '^FCHI',  name: 'CAC 40',         market: 'FRANCE' },
  { symbol: '^STOXX50E', name: 'EURO STOXX',  market: 'EU' },
  { symbol: '^AXJO',  name: 'ASX 200',        market: 'AUSTRALIA' },
  { symbol: '^KS11',  name: 'KOSPI',          market: 'KOREA' },
  { symbol: '^TWII',  name: 'TAIWAN WEIGHTED', market: 'TAIWAN' },
];

let cachedStocks = null;
let cachedIndices = null;

async function fetchQuote(symbol) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' }
    });
    const data = await res.json();
    const result = data.chart?.result?.[0];
    if (!result) return null;
    const meta = result.meta;
    const closes = result.indicators?.quote?.[0]?.close?.filter(Boolean) || [];
    const highs = result.indicators?.quote?.[0]?.high?.filter(Boolean) || [];
    const lows = result.indicators?.quote?.[0]?.low?.filter(Boolean) || [];
    const volumes = result.indicators?.quote?.[0]?.volume?.filter(Boolean) || [];
    const price = meta.regularMarketPrice || closes[closes.length - 1] || 0;
    const prevClose = meta.chartPreviousClose || meta.previousClose || closes[closes.length - 2] || price;
    const change = price - prevClose;
    const changePercent = prevClose ? (change / prevClose) * 100 : 0;
    return {
      symbol: symbol.replace('.NS', '').replace('.SS', ''),
      name: meta.shortName || meta.longName || symbol,
      price: Math.round(price * 100) / 100,
      change: Math.round(change * 100) / 100,
      changePercent: Math.round(changePercent * 100) / 100,
      volume: volumes[volumes.length - 1] || 0,
      high: highs[highs.length - 1] || price,
      low: lows[lows.length - 1] || price,
      prevClose: Math.round(prevClose * 100) / 100
    };
  } catch (err) {
    return null;
  }
}

async function fetchBatch(symbols) {
  const results = [];
  for (let i = 0; i < symbols.length; i += 10) {
    const batch = symbols.slice(i, i + 10);
    const batchResults = await Promise.all(batch.map(s => typeof s === 'string' ? fetchQuote(s) : fetchQuote(s.symbol)));
    results.push(...batchResults);
    if (i + 10 < symbols.length) await new Promise(r => setTimeout(r, 150));
  }
  return results.filter(Boolean);
}

app.get('/api/stocks', async (req, res) => {
  if (cachedStocks) return res.json(cachedStocks);
  console.log('Fetching Nifty 50...');
  cachedStocks = await fetchBatch(NIFTY50);
  console.log(`Got ${cachedStocks.length} stocks`);
  res.json(cachedStocks);
});

app.get('/api/indices', async (req, res) => {
  if (cachedIndices) return res.json(cachedIndices);
  console.log('Fetching global indices...');
  const raw = await fetchBatch(GLOBAL_INDICES);
  cachedIndices = raw.map((r, i) => {
    const meta = GLOBAL_INDICES.find(g => g.symbol.replace('^','').replace('.SS','') === r.symbol.replace('^','')) || GLOBAL_INDICES[i] || {};
    return { ...r, displayName: meta.name || r.name, market: meta.market || '?' };
  });
  console.log(`Got ${cachedIndices.length} indices`);
  res.json(cachedIndices);
});

const PORT = 3456;
app.listen(PORT, () => console.log(`\n🚀 Nifty 50 Multiverse: http://localhost:${PORT}\n`));
