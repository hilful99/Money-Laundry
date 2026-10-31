// Vercel Serverless Function: mengambil harga pasar dari sisi server (bebas blokir CORS browser).
const SYMS = {
  gold: 'GC=F',      // emas (US$ per troy ounce)
  usd: 'IDR=X',      // USD/IDR
  oil: 'CL=F',       // minyak WTI (US$/barel)
  brent: 'BZ=F',     // minyak Brent (US$/barel)
  btc: 'BTC-USD',    // Bitcoin (US$)
  ADRO: 'ADRO.JK', AADI: 'AADI.JK', PTRO: 'PTRO.JK', PTBA: 'PTBA.JK'
};
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; catatan-keuangan)' };

async function yahoo(sym) {
  for (const host of ['query1', 'query2']) {
    try {
      const r = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1m&range=1d`, { headers: UA });
      const m = (await r.json()).chart.result[0].meta;
      if (m.regularMarketPrice) return { price: m.regularMarketPrice, prev: m.chartPreviousClose ?? m.previousClose, time: m.regularMarketTime };
    } catch (e) { /* coba host berikutnya */ }
  }
  return { error: 'tidak tersedia' };
}

module.exports = async (req, res) => {
  const out = {};
  await Promise.all(Object.entries(SYMS).map(async ([k, s]) => { out[k] = await yahoo(s); }));
  // Sumber cadangan bila Yahoo gagal
  if (out.usd.error) {
    try { const j = await (await fetch('https://open.er-api.com/v6/latest/USD')).json(); if (j.rates?.IDR) out.usd = { price: j.rates.IDR, backup: true }; } catch (e) {}
  }
  if (out.gold.error) {
    try { const j = await (await fetch('https://api.gold-api.com/price/XAU')).json(); if (j.price) out.gold = { price: j.price, backup: true }; } catch (e) {}
  }
  if (out.btc.error) {
    try { const j = await (await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd')).json(); if (j.bitcoin?.usd) out.btc = { price: j.bitcoin.usd, backup: true }; } catch (e) {}
  }
  res.setHeader('Cache-Control', 's-maxage=20, stale-while-revalidate=40');
  res.status(200).json(out);
};
