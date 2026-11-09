// Vercel Serverless Function: mengambil harga pasar dari sisi server (bebas blokir CORS browser).
const FX = ['SGD', 'THB', 'VND', 'SAR', 'GBP', 'EUR'];   // kurs terhadap Rupiah
const SYMS = {
  gold: 'GC=F',      // emas (US$ per troy ounce)
  usd: 'IDR=X',      // USD/IDR
  oil: 'CL=F',       // minyak WTI (US$/barel)
  brent: 'BZ=F',     // minyak Brent (US$/barel)
  btc: 'BTC-USD',    // Bitcoin (US$)
  ADRO: 'ADRO.JK', AADI: 'AADI.JK', PTRO: 'PTRO.JK', PTBA: 'PTBA.JK', BANK: 'BANK.JK',
  IHSG: '^JKSE',     // Indeks Harga Saham Gabungan (poin)
  ...Object.fromEntries(FX.map(c => [c, c + 'IDR=X']))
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

// BI Rate dari halaman data Kontan (sumber: Bank Indonesia): teks "Last BI Rate: 5,75%" dan "Update : 21 Oktober 2026"
async function biRate() {
  try {
    const html = await (await fetch('https://pusatdata.kontan.co.id/makroekonomi/bi_rate', { headers: UA })).text();
    const t = html.replace(/<[^>]+>/g, ' ');
    const m = t.match(/Last BI Rate:\s*([\d.,]+)\s*%/i), d = t.match(/Update\s*:\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
    const v = m && parseFloat(m[1].replace(',', '.'));
    if (v > 0 && v < 30) return { price: v, date: d ? d[1] : null };
  } catch (e) { /* diabaikan, aplikasi memakai nilai manual */ }
  return { error: 'tidak tersedia' };
}

module.exports = async (req, res) => {
  const out = {};
  await Promise.all([
    ...Object.entries(SYMS).map(async ([k, s]) => { out[k] = await yahoo(s); }),
    biRate().then(v => { out.bi = v; })
  ]);
  // Sumber cadangan bila Yahoo gagal
  const need = ['usd', ...FX].filter(k => out[k].error);
  if (need.length) {
    try {
      const r = (await (await fetch('https://open.er-api.com/v6/latest/USD')).json()).rates;
      need.forEach(k => { const v = k === 'usd' ? r.IDR : r.IDR / r[k]; if (v) out[k] = { price: v, backup: true }; });
    } catch (e) {}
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
