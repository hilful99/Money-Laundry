// Cek config.js: tampilkan pesan jelas (bukan layar kosong) bila belum benar
if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_KEY === 'undefined' || SUPABASE_URL.includes('GANTI') || SUPABASE_KEY.includes('GANTI')) {
  document.body.innerHTML = '<div class="card narrow"><h3>config.js belum benar</h3><p>Pastikan file <b>config.js</b> ada di folder paling atas repository GitHub dan SUPABASE_URL serta SUPABASE_KEY sudah diisi (bukan tulisan GANTI).</p></div>';
  throw new Error('config.js belum diisi');
}

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = id => document.getElementById(id);
const FONT = '"Arial Narrow", "Liberation Sans Narrow", "Nimbus Sans Narrow", Arial, sans-serif';
const rp = n => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Math.round(n)).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = n => String(n).padStart(2, '0');
function applyChartTheme() {
  if (Chart.defaults.font) Chart.defaults.font.family = FONT;
  const d = document.documentElement.dataset.theme === 'dark';
  Chart.defaults.color = d ? '#cbd5e1' : '#475569';
  Chart.defaults.borderColor = d ? '#334155' : '#e5e7eb';
  Chart.defaults.elements.arc.borderColor = d ? '#1e293b' : '#ffffff';
  $('theme').textContent = d ? '☀️' : '🌙';
}
applyChartTheme();
$('theme').onclick = () => {
  const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = n;
  try { localStorage.setItem('theme', n); } catch (e) {}
  applyChartTheme(); renderTx(); renderTrend(); renderInv(); renderPie();
};
const short = n => n >= 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' M' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' jt' : n >= 1e3 ? Math.round(n / 1e3) + ' rb' : String(n);
const pieOpts = { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => {
  const t = c.dataset.data.reduce((x, y) => x + y, 0);
  return `${c.label}: ${rp(c.parsed)} (${(c.parsed / t * 100).toFixed(1).replace('.', ',')}%)`; } } } } };
Chart.register({ id: 'pct', afterDatasetsDraw(ch) {
  if (!['pie', 'doughnut'].includes(ch.config.type)) return;
  const ds = ch.data.datasets[0], tot = ds.data.reduce((x, y) => x + y, 0); if (!tot) return;
  const c = ch.ctx; c.save(); c.font = 'bold 12px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.shadowColor = '#000b'; c.shadowBlur = 3;
  ch.getDatasetMeta(0).data.forEach((arc, i) => { const p = ds.data[i] / tot * 100; if (p < 4) return; const pos = arc.tooltipPosition(); c.fillText(p.toFixed(1).replace('.', ',') + '%', pos.x, pos.y); });
  c.restore(); } });
Chart.register({ id: 'barVal', afterDatasetsDraw(ch) {
  if (ch.config.type !== 'bar') return;
  const c = ch.ctx; c.save(); c.font = 'bold 10px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'bottom';
  ch.data.datasets.forEach((ds, di) => { c.fillStyle = ds.backgroundColor; ch.getDatasetMeta(di).data.forEach((bar, i) => { const v = ds.data[i]; if (v) c.fillText(short(v), bar.x, bar.y - 3); }); });
  c.restore(); } });
// Angka: Rupiah berpemisah titik ribuan saat mengetik; kolom desimal menerima koma atau titik
const parseNum = s => {
  s = String(s ?? '').trim().replace(/\s/g, ''); if (!s) return NaN;
  const neg = s[0] === '-'; s = s.replace(/[^\d.,]/g, '');
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) { const d = Math.max(lc, ld); s = s.slice(0, d).replace(/[.,]/g, '') + '.' + s.slice(d + 1).replace(/[.,]/g, ''); }
  else if (lc >= 0) s = s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (ld >= 0 && (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s) || s.split('.').length > 2)) s = s.replace(/\./g, '');
  const n = Number.parseFloat(s); return neg ? -n : n;
};
const fmtRp = n => Number(n).toLocaleString('id-ID');
const rpVal = el => parseInt(String(el.value).replace(/\D/g, ''), 10);
// Angka desimal: titik ribuan otomatis, koma = desimal (titik yang diketik dianggap koma)
function fmtDec(el, e) {
  let s = el.value; const caret = el.selectionStart ?? s.length;
  if (e && e.data === '.') s = s.slice(0, caret - 1) + ',' + s.slice(caret);
  const before = s.slice(0, caret).replace(/[^\d,]/g, '').length, ci = s.indexOf(',');
  let ip = (ci >= 0 ? s.slice(0, ci) : s).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  const dp = ci >= 0 ? s.slice(ci + 1).replace(/\D/g, '') : null;
  if (ip === '' && dp !== null) ip = '0';
  el.value = ip.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dp !== null ? ',' + dp : '');
  let c = 0, i = 0; while (i < el.value.length && c < before) { if (/[\d,]/.test(el.value[i])) c++; i++; }
  try { el.setSelectionRange(i, i); } catch (x) {}
}
function fmtLive(el) {
  const before = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/\D/g, '').length, d = el.value.replace(/\D/g, '');
  el.value = d ? fmtRp(d) : '';
  let c = 0, i = 0; while (i < el.value.length && c < before) { if (/\d/.test(el.value[i])) c++; i++; }
  try { el.setSelectionRange(i, i); } catch (e) {}
}
// Ikon anggaran: Ipul (pria berkumis) dan Nisa (wanita berhijab)
const AV = {
  Ipul: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" class="av"><circle cx="20" cy="20" r="20" fill="#dbeafe"/><path d="M5 40Q5 32 20 32Q35 32 35 40Z" fill="#2563eb"/><circle cx="20" cy="20.5" r="11.5" fill="#f1c27d"/><path d="M8.3 19Q7.5 6.5 20 6.5Q32.5 6.5 31.7 19Q28.5 12 20 12Q11.5 12 8.3 19Z" fill="#2b2b2b"/><circle cx="15.8" cy="20" r="1.4" fill="#222"/><circle cx="24.2" cy="20" r="1.4" fill="#222"/><path d="M11.5 26.3Q15.5 22.8 20 25.8Q24.5 22.8 28.5 26.3Q24.5 29.8 20 27.7Q15.5 29.8 11.5 26.3Z" fill="#2b2b2b"/><path d="M17.3 30.2Q20 31.9 22.7 30.2" stroke="#8a4b2a" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>',
  Nisa: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" class="av"><circle cx="20" cy="20" r="20" fill="#fce7f3"/><path d="M3.5 40Q3.5 30.5 20 30.5Q36.5 30.5 36.5 40Z" fill="#db2777"/><ellipse cx="20" cy="20.5" rx="14.5" ry="15.5" fill="#ec4899"/><ellipse cx="20" cy="21.5" rx="8.6" ry="10.2" fill="#f1c27d"/><circle cx="16.9" cy="20.8" r="1.25" fill="#222"/><circle cx="23.1" cy="20.8" r="1.25" fill="#222"/><path d="M17.4 26.2Q20 28.2 22.6 26.2" stroke="#8a4b2a" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M11.2 17.5Q20 7.5 28.8 17.5Q20 12.5 11.2 17.5Z" fill="#ec4899"/></svg>'
};
const who = r => { const e = (r.created_by_email || '').toLowerCase(); const k = Object.keys(USERS).find(k => e.includes(k.toLowerCase())); return k ? USERS[k] : e.split('@')[0] || '-'; };
const CATS = {
  expense: ['Makan', 'Transport', 'Belanja', 'Tagihan', 'Kesehatan', 'Hiburan', 'Gift', 'Lainnya'],
  income: ['Gaji', 'Bonus', 'Lainnya']
};
let pdone = new Set(), prayErr = '', pdayTouched = false, goals = [], goalErr = '', allTx = [], gicon = '💰', gkind = 'kita', all = [], rows = [], hist = [], opening = [], bi = null, histMode = 'day', dayTouched = false, budgets = [], invs = [], usd = 16000, alloc, editId = null, subscribed = false, chart, trend;

// Periode keuangan: tanggal 21 sampai 20 bulan berikutnya. Nama periode = bulan tempat periode berakhir (mis. 21 Nov - 20 Des = "2026-12")
const PSTART = 21, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function periodOf(d) { const [y, m, dd] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + (dd >= PSTART ? 1 : 0), 1)).toISOString().slice(0, 7); }
function periodRange(ym) {   // end = tanggal 21 bulan akhir (tidak ikut dihitung)
  const [y, m] = ym.split('-').map(Number);
  return { start: new Date(Date.UTC(y, m - 2, PSTART)).toISOString().slice(0, 10), end: new Date(Date.UTC(y, m - 1, PSTART)).toISOString().slice(0, 10) };
}
function shiftYM(ym, n) { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); }
function periodLabel(ym) {
  const r = periodRange(ym), s = new Date(r.start), e = new Date(new Date(r.end).getTime() - 864e5);
  return `${s.getUTCDate()} ${MON[s.getUTCMonth()]} ${s.getUTCFullYear()} – ${e.getUTCDate()} ${MON[e.getUTCMonth()]} ${e.getUTCFullYear()}`;
}
function periodShort(ym) { const [y, m] = ym.split('-').map(Number); return `${MON[m - 1]} ${String(y).slice(2)}`; }
const t0 = new Date();
$('month').value = periodOf(`${t0.getFullYear()}-${pad(t0.getMonth() + 1)}-${pad(t0.getDate())}`);
const todayStr = () => `${t0.getFullYear()}-${pad(t0.getMonth() + 1)}-${pad(t0.getDate())}`;
$('date').value = todayStr();

function fillCats(sel) {
  $('category').innerHTML = CATS[$('type').value].map(c => `<option>${c}</option>`).join('');
  if (sel) $('category').value = sel;
}
fillCats();
$('type').onchange = () => fillCats();
$('month').onchange = load;

$('tabs').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === b.dataset.tab));
  ['tx', 'bud', 'inv', 'goal', 'sholat'].forEach(t => $('tab-' + t).hidden = t !== b.dataset.tab);
};

async function show() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { $('boot').hidden = true; $('login').hidden = false; $('app').hidden = true; return; }
  $('login').hidden = true; $('boot').hidden = false;
  $('who').textContent = session.user.email;
  await load(); fetchPrices();
  $('boot').hidden = true; $('app').hidden = false;
  if (!subscribed) {
    subscribed = true;
    sb.channel('all').on('postgres_changes', { event: '*', schema: 'public' }, load).subscribe();
  }
}
$('loginForm').onsubmit = async e => {
  e.preventDefault();
  const btn = $('loginBtn'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Memproses...'; $('loginErr').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('email').value, password: $('password').value });
  if (error) { $('loginErr').textContent = 'Login gagal: ' + error.message; btn.disabled = false; btn.textContent = 'Masuk'; return; }
  await show(); btn.disabled = false; btn.textContent = 'Masuk';
};
$('logout').onclick = async () => { await sb.auth.signOut(); location.reload(); };

// Ambil semua transaksi (per halaman 1000 baris): untuk saldo awal bulan dan saldo total di menu Goal
async function fetchAllTx() {
  const res = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('transactions').select('type,amount,created_by_email,occurred_on')
      .order('occurred_on').order('id').range(from, from + 999);
    if (error) return { data: [], error };
    res.push(...data);
    if (data.length < 1000) return { data: res };
  }
}

async function load() {
  const pr = periodRange($('month').value), end = pr.end, from = periodRange(shiftYM($('month').value, -5)).start;
  $('periodInfo').textContent = periodLabel($('month').value);
  const [t, b, i, s, o, g] = await Promise.all([
    sb.from('transactions').select('*').gte('occurred_on', from).lt('occurred_on', end)
      .order('occurred_on', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('budgets').select('*'),
    sb.from('investments').select('*').order('name'),
    sb.from('settings').select('*'),
    fetchAllTx(),
    sb.from('goals').select('*').order('created_at')
  ]);
  const err = t.error || b.error || i.error || s.error || o.error;
  if (err) { alert('Gagal memuat: ' + err.message + '\n(Sudah menjalankan setup2.sql dan setup3.sql?)'); return; }
  all = t.data; budgets = b.data; invs = i.data; usd = s.data.find(x => x.key === 'usd_idr')?.value || 16000;
  goals = g.error ? [] : g.data; goalErr = g.error ? g.error.message : '';
  allTx = o.data; opening = allTx.filter(r => r.occurred_on < pr.start); bi = s.data.find(x => x.key === 'bi_rate')?.value ?? null;
  rows = all.filter(r => r.occurred_on >= pr.start && r.occurred_on < pr.end);
  renderTx(); renderTrend(); renderBudget(); renderInv(); renderMarket(); renderGoals(); if (!dayTouched) $('hday').value = nowStr(); loadHistory();
  if (!pdayTouched) $('pday').value = nowStr(); loadPrayers();
}

const sum = (a, f) => a.filter(f).reduce((s, r) => s + r.amount, 0);

function renderTx() {
  const inc = sum(rows, r => r.type === 'income'), out = sum(rows, r => r.type === 'expense');
  const openOf = f => sum(opening, r => r.type === 'income' && f(r)) - sum(opening, r => r.type === 'expense' && f(r));
  const bal = openOf(() => true) + inc - out;
  $('sumIn').textContent = rp(inc); $('sumOut').textContent = rp(out); $('sumBal').textContent = rp(bal); $('saldoMini').textContent = '· ' + rp(bal);
  const names = [...new Set([...Object.values(USERS), ...rows.map(who), ...opening.map(who)])];
  const prow = (n, o0, i, o, cls) => `<tr${cls ? ` class="${cls}"` : ''}><td>${esc(n)}</td><td class="r">${rp(o0)}</td><td class="r in">${rp(i)}</td><td class="r out">${rp(o)}</td><td class="r"><b>${rp(o0 + i - o)}</b></td></tr>`;
  $('persons').innerHTML = names.map(n => { const a = rows.filter(r => who(r) === n); return prow(n, openOf(r => who(r) === n), sum(a, r => r.type === 'income'), sum(a, r => r.type === 'expense')); }).join('') + prow('Gabungan', openOf(() => true), inc, out, 'tot');
}

function nowStr() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
async function loadHistory() {
  let q = sb.from('transactions').select('*');
  if (histMode === 'day') q = q.eq('occurred_on', $('hday').value || nowStr());
  else {
    if (!$('hmonth').value) $('hmonth').value = $('month').value;
    const pr = periodRange($('hmonth').value);
    q = q.gte('occurred_on', pr.start).lt('occurred_on', pr.end);
  }
  const { data, error } = await q.order('occurred_on', { ascending: false }).order('created_at', { ascending: false });
  if (error) { alert('Gagal memuat riwayat: ' + error.message); return; }
  hist = data; renderHist();
}
function renderPie() {
  const by = {};
  hist.filter(r => r.type === 'expense').forEach(r => by[r.category] = (by[r.category] || 0) + r.amount);
  $('pieInfo').textContent = (histMode === 'day' ? 'Tanggal ' + ($('hday').value || nowStr()) : 'Periode ' + periodLabel($('hmonth').value)) + (Object.keys(by).length ? '' : ' · belum ada pengeluaran');
  if (chart) chart.destroy();
  chart = new Chart($('chart'), { type: 'pie', data: { labels: Object.keys(by), datasets: [{ data: Object.values(by) }] }, options: pieOpts });
}
function renderHist() {
  $('list').innerHTML = hist.map(r => `<tr><td>${r.occurred_on}</td><td>${esc(r.category)}</td><td>${esc(r.note || '')}</td><td>${esc(who(r))}</td>
    <td class="r ${r.type === 'income' ? 'in' : 'out'}">${r.type === 'income' ? '+' : '-'}${rp(r.amount)}</td>
    <td class="acts"><button data-act="edit" data-id="${r.id}">Edit</button><button data-act="del" data-id="${r.id}">×</button></td></tr>`).join('')
    || `<tr><td colspan="6">${histMode === 'day' ? 'Belum ada transaksi di tanggal ini.' : 'Belum ada transaksi di periode ini.'}</td></tr>`;
  renderPie();
  $('histInfo').textContent = `${histMode === 'month' ? periodLabel($('hmonth').value) + ' · ' : ''}${hist.length} transaksi · masuk ${rp(sum(hist, r => r.type === 'income'))} · keluar ${rp(sum(hist, r => r.type === 'expense'))}`;
}
function setHist(m) {
  histMode = m; $('hDay').classList.toggle('on', m === 'day'); $('hMonth').classList.toggle('on', m === 'month');
  $('hday').hidden = m !== 'day'; $('hmonth').hidden = m !== 'month'; loadHistory();
}
$('hday').value = nowStr();
$('hDay').onclick = () => setHist('day'); $('hMonth').onclick = () => setHist('month'); $('hmonth').onchange = loadHistory;
$('hday').onchange = () => { dayTouched = true; loadHistory(); };

function setSaldo(min) {
  $('saldoBody').hidden = min; $('saldoToggle').title = min ? 'Tampilkan saldo' : 'Sembunyikan saldo';
  try { localStorage.setItem('saldoMin', min ? '1' : '0'); } catch (e) {}
}
$('saldoToggle').onclick = () => setSaldo(!$('saldoBody').hidden);
try { if (localStorage.getItem('saldoMin') === '1') setSaldo(true); } catch (e) {}

$('list').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const r = hist.find(x => x.id === b.dataset.id); if (!r) return;
  if (b.dataset.act === 'del') {
    if (!confirm('Hapus transaksi ini?')) return;
    const { error } = await sb.from('transactions').delete().eq('id', r.id);
    if (error) alert(error.message); else load();
  } else {
    editId = r.id;
    $('type').value = r.type; fillCats(r.category);
    $('amount').value = fmtRp(r.amount); $('note').value = r.note || ''; $('date').value = r.occurred_on;
    $('formTitle').textContent = 'Edit Transaksi'; $('saveBtn').textContent = 'Update'; $('cancelEdit').hidden = false;
    $('txForm').scrollIntoView({ behavior: 'smooth' });
  }
};
function resetForm() {
  editId = null; $('amount').value = ''; $('note').value = ''; $('date').value = todayStr();
  $('formTitle').textContent = 'Tambah Transaksi'; $('saveBtn').textContent = 'Simpan'; $('cancelEdit').hidden = true;
}
$('cancelEdit').onclick = resetForm;
$('txForm').onsubmit = async e => {
  e.preventDefault();
  const rec = { type: $('type').value, amount: rpVal($('amount')), category: $('category').value, note: $('note').value || null, occurred_on: $('date').value };
  if (!(rec.amount > 0)) { alert('Jumlah tidak valid'); return; }
  const q = editId ? sb.from('transactions').update(rec).eq('id', editId) : sb.from('transactions').insert(rec);
  const { error } = await q;
  if (error) { alert('Gagal simpan: ' + error.message); return; }
  resetForm(); load();
};

function renderTrend() {
  const ym = $('month').value, labels = [], inc = [], out = [];
  for (let k = 5; k >= 0; k--) {
    const key = shiftYM(ym, -k), a = all.filter(r => periodOf(r.occurred_on) === key);
    labels.push(periodShort(key)); inc.push(sum(a, r => r.type === 'income')); out.push(sum(a, r => r.type === 'expense'));
  }
  const d = document.documentElement.dataset.theme === 'dark', g = d ? '#4ade80' : '#15803d', rd = d ? '#f87171' : '#b91c1c';
  if (trend) trend.destroy();
  trend = new Chart($('trend'), { type: 'bar', data: { labels, datasets: [
    { label: 'Pemasukan', data: inc, backgroundColor: g }, { label: 'Pengeluaran', data: out, backgroundColor: rd }] },
    options: { layout: { padding: { top: 20 } }, scales: { y: { ticks: { callback: v => short(v) } } },
      plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${rp(c.parsed.y)}` } } } } });
}

// Bulan (dari 3 bulan sebelum bulan terpilih) yang punya transaksi; bulan kosong tidak ikut dirata-rata
function avgKeys() {
  const ym = $('month').value, ks = [];
  for (let k = 1; k <= 3; k++) {
    const key = shiftYM(ym, -k);
    if (all.some(r => periodOf(r.occurred_on) === key)) ks.push(key);
  }
  return ks;
}
function avgOf(c, ks, f = () => true) {
  return ks.length ? Math.round(sum(all, r => r.type === 'expense' && r.category === c && f(r) && ks.includes(periodOf(r.occurred_on))) / ks.length) : 0;
}
function renderBudget() {
  let warn = '', totAvg = 0, totLim = 0, totSp = 0;
  const ks = avgKeys(), n = ks.length;
  // Makan dipisah per orang (batas disimpan dengan kunci "Makan|Nama"); kategori lain tetap gabungan
  const items = CATS.expense.flatMap(c => c === 'Makan'
    ? Object.values(USERS).map(nm => ({ key: `Makan|${nm}`, label: `Makan · ${nm}`, ico: AV[nm] || '', cat: c, f: r => who(r) === nm }))
    : [{ key: c, label: c, cat: c, f: () => true }]);
  const body = items.map(({ key, label, ico = '', cat, f }) => {
    const manual = budgets.find(b => b.category === key)?.amount || 0, av = avgOf(cat, ks, f), lim = manual || av;
    const sp = sum(rows, r => r.type === 'expense' && r.category === cat && f(r));
    totAvg += av; totLim += lim; totSp += sp;
    const pct = lim ? Math.round(sp / lim * 100) : 0, cls = pct > 100 ? 'over' : pct >= 80 ? 'warn' : '';
    if (pct > 100) warn += `<div class="banner bad">⛔ ${label} melebihi anggaran (${pct}%)</div>`;
    else if (pct >= 80) warn += `<div class="banner">⚠️ ${label} sudah ${pct}% dari anggaran</div>`;
    return `<tr><td>${ico}<b>${label}</b><br><small>Rata-rata ${rp(av)}</small></td>
      <td class="r">${rp(sp)}</td>
      <td class="r"><input type="text" inputmode="numeric" data-cat="${key}" value="${manual ? fmtRp(manual) : ''}" placeholder="${av ? fmtRp(av) : 'Rp'}">${!manual && av ? '<br><small>otomatis</small>' : ''}</td>
      <td class="pg">${lim ? `<div class="bar"><i class="${cls}" style="width:${Math.min(pct, 100)}%"></i></div><small>${pct}%</small>` : '<small>-</small>'}</td></tr>`;
  }).join('');
  const tp = totLim ? Math.round(totSp / totLim * 100) : 0;
  $('budList').innerHTML = `<div class="tw"><table class="tbl budt"><thead><tr><th>Kategori</th><th class="r">Terpakai</th><th class="r">Batas</th><th>Progres</th></tr></thead><tbody>${body}
    <tr class="tot"><td>Total</td><td class="r">${rp(totSp)}</td><td class="r">${rp(totLim)}</td><td>${totLim ? tp + '%' : '-'}</td></tr></tbody></table></div>`
    + (n ? `<small>Total rata-rata pengeluaran per periode: <b>${rp(totAvg)}</b> (dari ${n} periode sebelumnya yang ada transaksinya).</small>`
         : '<small>Belum ada transaksi di 3 periode sebelumnya, batas otomatis belum tersedia.</small>');
  $('warn').innerHTML = warn;
}
$('budList').onchange = async e => {
  const c = e.target.dataset.cat, v = rpVal(e.target) || 0;
  const { error } = v > 0 ? await sb.from('budgets').upsert({ category: c, amount: v }) : await sb.from('budgets').delete().eq('category', c);
  if (error) alert(error.message); else load();
};

const AT = {
  saham_id: { label: 'Saham Indonesia', name: 'Kode saham (mis. BBCA)', qty: 'Jumlah lot (1 lot = 100 lembar)', avg: 'Harga beli rata-rata per lembar (Rp)', last: 'Harga sekarang per lembar (Rp)', cur: 'IDR', mult: 100 },
  saham_us: { label: 'Saham USA', name: 'Kode saham (mis. AAPL)', qty: 'Jumlah lembar (boleh desimal)', avg: 'Harga beli rata-rata per lembar (US$)', last: 'Harga sekarang per lembar (US$)', cur: 'USD' },
  reksa_pu: { label: 'Reksadana Pasar Uang', name: 'Nama produk reksadana', qty: 'Jumlah unit penyertaan (boleh desimal)', avg: 'NAB beli rata-rata per unit (Rp)', last: 'NAB sekarang per unit (Rp)', cur: 'IDR' },
  reksa_pt: { label: 'Reksadana Pendapatan Tetap', name: 'Nama produk reksadana', qty: 'Jumlah unit penyertaan (boleh desimal)', avg: 'NAB beli rata-rata per unit (Rp)', last: 'NAB sekarang per unit (Rp)', cur: 'IDR' },
  reksa_cm: { label: 'Reksadana Campuran', name: 'Nama produk reksadana', qty: 'Jumlah unit penyertaan (boleh desimal)', avg: 'NAB beli rata-rata per unit (Rp)', last: 'NAB sekarang per unit (Rp)', cur: 'IDR' },
  reksa_sh: { label: 'Reksadana Saham', name: 'Nama produk reksadana', qty: 'Jumlah unit penyertaan (boleh desimal)', avg: 'NAB beli rata-rata per unit (Rp)', last: 'NAB sekarang per unit (Rp)', cur: 'IDR' },
  reksa_idx: { label: 'Reksadana Indeks', name: 'Nama produk reksadana', qty: 'Jumlah unit penyertaan (boleh desimal)', avg: 'NAB beli rata-rata per unit (Rp)', last: 'NAB sekarang per unit (Rp)', cur: 'IDR' },
  reksa_tp: { label: 'Reksadana Terproteksi', name: 'Nama produk reksadana', qty: 'Jumlah unit penyertaan (boleh desimal)', avg: 'NAB beli rata-rata per unit (Rp)', last: 'NAB sekarang per unit (Rp)', cur: 'IDR' },
  reksa_etf: { label: 'Reksadana ETF', name: 'Nama produk reksadana', qty: 'Jumlah unit penyertaan (boleh desimal)', avg: 'NAB beli rata-rata per unit (Rp)', last: 'NAB sekarang per unit (Rp)', cur: 'IDR' },
  emas: { label: 'Emas', name: 'Jenis (mis. Antam, Digital)', qty: 'Berat (gram)', avg: 'Harga beli per gram (Rp)', last: 'Harga sekarang per gram (Rp)', cur: 'IDR' },
  bitcoin: { label: 'Bitcoin / Kripto', name: 'Koin (mis. BTC)', qty: 'Jumlah koin (boleh desimal)', avg: 'Harga beli rata-rata per koin', last: 'Harga sekarang per koin', cur: 'ask' },
  forex: { label: 'Forex / Valas', name: 'Mata uang (mis. USD, SGD)', qty: 'Jumlah mata uang', avg: 'Kurs beli (Rp per 1 unit)', last: 'Kurs sekarang (Rp per 1 unit)', cur: 'IDR' },
  deposito: { label: 'Deposito', name: 'Nama bank', qty: 'Nominal pokok (Rp)', avg: 'Bunga per tahun (%)', last: '', cur: 'IDR' }
};
let live = {};
const fx = i => i.currency === 'USD' ? (live.usd?.price || usd) : 1;
const livePx = i => i.asset_type === 'saham_id' ? live[i.name]?.price
  : i.asset_type === 'forex' ? (i.name === 'USD' ? live.usd : live[i.name])?.price
  : (i.asset_type === 'bitcoin' && i.name === 'BTC' && live.btc?.price) ? (i.currency === 'USD' ? live.btc.price : live.btc.price * (live.usd?.price || usd))
  : undefined;
const gramIDR = () => live.gold?.price && live.usd?.price ? live.gold.price * live.usd.price / 31.1035 : null;
const fmt = (n, c) => c === 'USD' ? 'US$ ' + n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : rp(n);
const num = n => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 8 });

function calc(i) {
  if (i.asset_type === 'deposito') {
    const s = new Date(i.start_date), e = new Date(i.maturity_date), n = new Date(), end = n < e ? n : e;
    const days = Math.max(0, (end - s) / 864e5);
    return { cost: i.avg_price, val: i.avg_price + i.avg_price * i.rate / 100 * days / 365 * (1 - (i.tax_pct || 0) / 100) };
  }
  return { cost: i.quantity * i.avg_price * fx(i), val: i.quantity * (livePx(i) ?? i.last_price) * fx(i) };
}

function invRow(i) {
  const c = calc(i), p = c.val - c.cost, pc = c.cost ? p / c.cost * 100 : 0, dep = i.asset_type === 'deposito';
  let det;
  if (dep) {
    const left = Math.ceil((new Date(i.maturity_date) - new Date()) / 864e5);
    det = `${rp(i.avg_price)} · bunga ${i.rate}%/thn · jatuh tempo ${i.maturity_date} (${left > 0 ? left + ' hari lagi' : 'sudah jatuh tempo'})`;
  } else {
    const q = i.asset_type === 'saham_id' ? num(i.quantity / 100) + ' lot' : num(i.quantity) + (i.asset_type === 'emas' ? ' gram' : i.asset_type.startsWith('reksa') ? ' unit' : '');
    const pf = v => i.asset_type.startsWith('reksa') ? fxr(v) : fmt(v, i.currency);
    det = `${q} · beli ${pf(i.avg_price)} · kini ${pf(livePx(i) ?? i.last_price)}${livePx(i) ? ' ● live' : ''}${i.asset_type === 'emas' && gramIDR() ? ` · spot ${rp(gramIDR())}/g` : ''}`;
  }
  return `<li><div><b>${esc(i.name)}</b><small>${det}</small></div>
    <div><b>${rp(c.val)}</b><br><span class="${p >= 0 ? 'in' : 'out'}">${rp(p)} (${pc.toFixed(1)}%)</span>
    <span class="acts">${dep ? '' : `<button data-act="px" data-id="${i.id}">Harga</button>${i.asset_type === 'emas' && gramIDR() ? `<button data-act="spot" data-id="${i.id}">Spot</button>` : ''}`}<button data-act="ed" data-id="${i.id}">Ubah</button><button data-act="del" data-id="${i.id}">×</button></span></div></li>`;
}

function renderInv() {
  $('usdIn').value = Number(usd).toLocaleString('id-ID', { maximumFractionDigits: 8 });
  let cost = 0, val = 0; const by = {};
  invs.forEach(i => { const c = calc(i); cost += c.cost; val += c.val; by[i.asset_type] = (by[i.asset_type] || 0) + c.val; });
  const pl = val - cost;
  $('invCost').textContent = rp(cost); $('invVal').textContent = rp(val);
  $('invPL').textContent = rp(pl) + (cost ? ` (${(pl / cost * 100).toFixed(1)}%)` : ''); $('invPL').className = pl >= 0 ? 'in' : 'out';
  if (alloc) alloc.destroy();
  alloc = new Chart($('allocChart'), { type: 'doughnut', data: { labels: Object.keys(by).map(k => AT[k]?.label || k), datasets: [{ data: Object.values(by) }] }, options: pieOpts });
  $('invList').innerHTML = Object.keys(AT).map(t => {
    const g = invs.filter(i => i.asset_type === t);
    return g.length ? `<li class="grp">${AT[t].label}</li>` + g.map(invRow).join('') : '';
  }).join('') || '<li>Belum ada aset.</li>';
}

function setType() {
  const t = $('itype').value, c = AT[t], d = t === 'deposito';
  $('iname').placeholder = c.name; $('iqty').placeholder = c.qty; $('iavg').placeholder = c.avg; $('ilast').placeholder = c.last;
  $('ilast').hidden = d; $('ilast').required = !d;
  $('icur').hidden = c.cur !== 'ask'; $('idep').hidden = !d;
  $('istart').required = d; $('iend').required = d;
  if (d) $('iname').setAttribute('list', 'banks'); else $('iname').removeAttribute('list');
  if (d && !$('istart').value) $('istart').value = todayStr();
}
$('itype').onchange = setType;
setType();

$('usdSave').onclick = async () => {
  const v = parseNum($('usdIn').value); if (!(v > 0)) return;
  const { error } = await sb.from('settings').upsert({ key: 'usd_idr', value: v });
  if (error) alert(error.message); else load();
};

$('invList').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = invs.find(x => x.id === b.dataset.id); if (!i) return;
  let error;
  if (b.dataset.act === 'del') {
    if (!confirm('Hapus ' + i.name + '?')) return;
    ({ error } = await sb.from('investments').delete().eq('id', i.id));
  } else if (b.dataset.act === 'spot') {
    if (!confirm('Ganti harga sekarang ' + i.name + ' dengan harga spot ' + rp(gramIDR()) + ' per gram? (emas fisik/Antam biasanya lebih tinggi dari spot)')) return;
    ({ error } = await sb.from('investments').update({ last_price: Math.round(gramIDR()) }).eq('id', i.id));
  } else if (b.dataset.act === 'px') {
    const v = parseNum(prompt('Harga sekarang ' + i.name + ':', i.last_price));
    if (!(v >= 0)) return;
    ({ error } = await sb.from('investments').update({ last_price: v }).eq('id', i.id));
  } else if (i.asset_type === 'deposito') {
    const p = parseNum(prompt('Nominal pokok (Rp):', i.avg_price));
    const r = parseNum(prompt('Bunga per tahun (%):', i.rate));
    const d = prompt('Tanggal jatuh tempo (format TTTT-BB-HH):', i.maturity_date);
    if (!(p > 0) || !(r >= 0) || !/^\d{4}-\d{2}-\d{2}$/.test(d || '')) { alert('Data tidak valid, perubahan dibatalkan.'); return; }
    ({ error } = await sb.from('investments').update({ avg_price: p, last_price: p, rate: r, maturity_date: d }).eq('id', i.id));
  } else {
    const mult = i.asset_type === 'saham_id' ? 100 : 1;
    const q = parseNum(prompt('Jumlah baru' + (mult > 1 ? ' (lot)' : '') + ':', i.quantity / mult));
    const a = parseNum(prompt('Harga beli rata-rata baru:', i.avg_price));
    if (!(q > 0) || !(a >= 0)) return;
    ({ error } = await sb.from('investments').update({ quantity: q * mult, avg_price: a }).eq('id', i.id));
  }
  if (error) alert(error.message); else load();
};

$('invForm').onsubmit = async e => {
  e.preventDefault();
  const t = $('itype').value, c = AT[t];
  const rec = { asset_type: t, name: $('iname').value.trim(), currency: c.cur === 'ask' ? $('icur').value : c.cur };
  if (t === 'deposito') {
    Object.assign(rec, { quantity: 1, avg_price: parseNum($('iqty').value), last_price: parseNum($('iqty').value),
      rate: parseNum($('iavg').value), start_date: $('istart').value, maturity_date: $('iend').value, tax_pct: parseNum($('itax').value) || 0 });
  } else {
    Object.assign(rec, { quantity: parseNum($('iqty').value) * (c.mult || 1), avg_price: parseNum($('iavg').value), last_price: parseNum($('ilast').value) });
  }
  if (t !== 'deposito' && !t.startsWith('reksa')) rec.name = rec.name.toUpperCase();
  const { error } = await sb.from('investments').insert(rec);
  if (error) { alert(error.message); return; }
  e.target.reset(); setType(); load();
};


const FXC = ['SGD', 'THB', 'VND', 'SAR', 'GBP', 'EUR'];
const fxr = n => 'Rp ' + n.toLocaleString('id-ID', { maximumFractionDigits: n < 10 ? 4 : 2 });
const MK = [['#', 'Indeks'], ['IHSG', 'IHSG (Indeks Harga Saham Gabungan)', 'PTS'], ['#', 'Saham Indonesia'], ['ADRO', 'ADRO (Alamtri Resources)', 'IDR'], ['AADI', 'AADI (Adaro Andalan)', 'IDR'], ['PTRO', 'PTRO (Petrosea)', 'IDR'], ['PTBA', 'PTBA (Bukit Asam)', 'IDR'], ['BANK', 'BANK (Bank Aladin Syariah)', 'IDR'],
  ['#', 'Emas'], ['gold', 'Emas spot (US$/oz)', 'USD'],
  ['#', 'Bitcoin'], ['btc', 'Bitcoin (US$)', 'USD'],
  ['#', 'Forex (per 1 unit, terhadap Rupiah)'], ['usd', 'USD/IDR (Dolar AS)', 'RATE'], ['SGD', 'SGD/IDR (Dolar Singapura)', 'RATE'], ['THB', 'THB/IDR (Baht Thailand)', 'RATE'],
  ['VND', 'VND/IDR (Dong Vietnam)', 'RATE'], ['SAR', 'SAR/IDR (Riyal Saudi)', 'RATE'], ['GBP', 'GBP/IDR (Poundsterling)', 'RATE'], ['EUR', 'EUR/IDR (Euro)', 'RATE'],
  ['#', 'Minyak'], ['oil', 'Minyak WTI (US$/barel)', 'USD'], ['brent', 'Minyak Brent (US$/barel)', 'USD']];
let mktMsg = '';
function renderMarket(info) {
  if (info !== undefined) mktMsg = info;
  const biOn = live.bi?.price, biVal = biOn ?? bi;
  const biSrc = biOn != null ? `<br><small>online${live.bi.date ? ' · ' + live.bi.date : ''}</small>` : (bi != null ? '<br><small>manual</small>' : '');
  $('market').innerHTML = MK.map(([k, n, c]) => {
    if (k === '#') return `<tr class="grp2"><td colspan="3">${n}</td></tr>`;
    const p = live[k];
    if (!p || p.error) return `<tr><td>${n}</td><td class="r" colspan="2"><small>tidak tersedia</small></td></tr>`;
    const ch = p.prev ? (p.price / p.prev - 1) * 100 : null;
    return `<tr><td>${n}</td><td class="r">${c === 'RATE' ? fxr(p.price) : c === 'PTS' ? p.price.toLocaleString('id-ID', { maximumFractionDigits: 2 }) : fmt(p.price, c)}</td><td class="r ${ch >= 0 ? 'in' : 'out'}">${ch === null ? '-' : (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%'}</td></tr>`
      + (k === 'gold' && gramIDR() ? `<tr><td>Emas spot per gram</td><td class="r">${rp(gramIDR())}</td><td></td></tr>` : '');
  }).join('') + `<tr class="grp2"><td colspan="3">Suku bunga</td></tr><tr><td>BI Rate</td><td class="r">${biVal == null ? '-' : biVal.toFixed(2).replace('.', ',') + '%'}${biSrc}</td><td class="r acts"><button type="button" title="Isi manual bila online tidak tersedia">Ubah</button></td></tr>`;
  $('mktInfo').textContent = mktMsg;
}
$('market').onclick = async e => {
  if (!e.target.closest('button')) return;
  const v = parseNum(prompt('BI Rate manual (% per tahun), contoh 5,75:', bi ?? ''));
  if (!(v >= 0)) return;
  const { error } = await sb.from('settings').upsert({ key: 'bi_rate', value: v });
  if (error) alert(error.message); else load();
};
function setMkt(min) {
  $('mktBody').hidden = min; $('mktToggle').title = min ? 'Tampilkan tabel' : 'Sembunyikan tabel';
  try { localStorage.setItem('mktMin', min ? '1' : '0'); } catch (e) {}
}
$('mktToggle').onclick = () => setMkt(!$('mktBody').hidden);
try { if (localStorage.getItem('mktMin') === '1') setMkt(true); } catch (e) {}
// Cadangan langsung dari browser (USD, emas, Bitcoin) bila server harga belum aktif
async function directPrices() {
  const o = {};
  try { const j = await (await fetch('https://open.er-api.com/v6/latest/USD')).json(); if (j.rates?.IDR) { o.usd = { price: j.rates.IDR }; FXC.forEach(c => { if (j.rates[c]) o[c] = { price: j.rates.IDR / j.rates[c] }; }); } } catch (e) {}
  try { const j = await (await fetch('https://api.gold-api.com/price/XAU')).json(); if (j.price) o.gold = { price: j.price }; } catch (e) {}
  try {
    const j = await (await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true')).json();
    if (j.bitcoin?.usd) { const p = j.bitcoin.usd, c = j.bitcoin.usd_24h_change; o.btc = { price: p, prev: c != null ? p / (1 + c / 100) : undefined }; }
  } catch (e) {}
  return o;
}
async function fetchPrices() {
  let info;
  try {
    const r = await fetch('/api/prices');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    live = await r.json();
    const miss = ['usd', 'gold', 'btc', ...FXC].filter(k => !live[k] || live[k].error);
    if (miss.length) { const d = await directPrices(); miss.forEach(k => { if (d[k]) live[k] = d[k]; }); }
    info = 'Diperbarui ' + new Date().toLocaleTimeString('id-ID') + ' · otomatis tiap 60 detik. Saham BEI bisa tertunda ±10-15 menit.';
  } catch (e) {
    live = await directPrices();
    info = 'Server harga belum aktif (' + e.message + '): hanya USD, emas, dan Bitcoin yang tampil. Saham dan minyak butuh file api/prices.js di GitHub.';
  }
  renderMarket(info); renderInv(); renderGoals();
}
$('mktBtn').onclick = fetchPrices;
setInterval(() => { if (!document.hidden && !$('app').hidden) fetchPrices(); }, 60000);

const PH = ['Dua hati, satu tujuan.', 'Bersama, semua mimpi terasa lebih dekat.', 'Setiap rupiah yang kita tabung adalah langkah menuju impian kita.',
  'Kita menabung hari ini untuk bahagia di hari esok.', 'Cinta tumbuh bersama mimpi yang kita rawat berdua.', 'Pelan-pelan, asal kita bersama.', 'Dari kita, untuk masa depan kita.'];
const nearSorted = () => goals.filter(g => g.kind === 'dekat').sort((x, y) => ((x.priority || 0) - (y.priority || 0)) || String(x.created_at || '').localeCompare(String(y.created_at || '')));
// Pindahkan satu target dekat ke nomor prioritas baru, lalu rapikan nomor semuanya (1, 2, 3, ...)
async function reorderNear(id, newRank) {
  const list = nearSorted(), it = list.find(g => g.id === id); if (!it) return;
  list.splice(list.indexOf(it), 1); list.splice(Math.max(0, Math.min(list.length, newRank - 1)), 0, it);
  const ups = list.map((g, i) => g.priority !== i + 1 ? sb.from('goals').update({ priority: i + 1 }).eq('id', g.id) : null).filter(Boolean);
  const err = (await Promise.all(ups)).find(r => r.error)?.error;
  if (err) alert(err.message + '\n(Sudah menjalankan setup8.sql?)'); else load();
}
function renderGoals() {
  const saldoOf = f => sum(allTx, r => r.type === 'income' && f(r)) - sum(allTx, r => r.type === 'expense' && f(r));
  const invTotal = invs.reduce((s, i) => s + calc(i).val, 0), cash = saldoOf(() => true), total = cash + invTotal;
  const names = [...new Set([...Object.values(USERS), ...allTx.map(who)])];
  $('loveNames').textContent = Object.values(USERS).join(' & ');
  $('lovePhrase').textContent = PH[Math.floor(Date.now() / 864e5) % PH.length];
  $('goalSum').innerHTML = names.map(n => `<tr><td>Saldo ${esc(n)}</td><td class="r">${rp(saldoOf(r => who(r) === n))}</td></tr>`).join('')
    + `<tr><td>Saldo investasi</td><td class="r">${rp(invTotal)}</td></tr><tr class="tot"><td>Total aset gabungan</td><td class="r">${rp(total)}</td></tr>`;
  $('goalMini').textContent = '· ' + rp(total);
  const msg = `<tr><td colspan="4"><small>Tabel goals belum siap (${esc(goalErr)}). Jalankan setup4.sql, setup5.sql, setup7.sql, dan setup8.sql di Supabase.</small></td></tr>`;
  if (goalErr) { $('goalKita').innerHTML = msg; $('goalNear').innerHTML = msg; return; }
  const today = new Date(nowStr());
  // Target dekat: saldo gabungan dibagi berurutan mulai prioritas 1 (yang berstatus otomatis)
  const near = nearSorted(), alloc = new Map(); let pool = Math.max(0, total);
  near.forEach(g => { if (g.use_total) { const x = Math.min(g.target_amount, pool); alloc.set(g.id, x); pool -= x; } });
  const row = (g, rank) => {
    const saved = g.kind === 'dekat' ? (g.use_total ? alloc.get(g.id) : g.saved_amount) : (g.use_total ? total : g.saved_amount);
    const pct = Math.max(0, Math.min(100, Math.round(saved / g.target_amount * 100))), sisa = Math.max(0, g.target_amount - saved), done = sisa === 0;
    let info = done ? '🎉 Tercapai!' : `Sisa ${rp(sisa)}`;
    if (g.deadline) {
      const days = Math.ceil((new Date(g.deadline) - today) / 864e5);
      if (done) info += ` · tenggat ${g.deadline}`;
      else if (days < 0) info += ` · lewat tenggat ${g.deadline}`;
      else info += ` · tenggat ${g.deadline} (${days} hari) · perlu ${rp(Math.ceil(sisa / Math.max(1, Math.ceil(days / 30))))}/bulan`;
    }
    const rk = rank ? `<td class="rk"><b>${rank}</b><br>${rank > 1 ? `<button data-act="up" data-id="${g.id}" title="Naikkan prioritas">▲</button>` : ''}${rank < near.length ? `<button data-act="down" data-id="${g.id}" title="Turunkan prioritas">▼</button>` : ''}</td>` : '';
    return `<tr${done ? ' class="done"' : ''}>${rk}<td><span class="gi">${g.icon || '💰'}</span> <b>${esc(g.name)}</b><br><small>${info}</small></td>
      <td><div class="bar"><i style="width:${pct}%"></i></div><small>${rp(saved)} / ${rp(g.target_amount)} · ${pct}% · ${g.use_total ? 'otomatis' : 'manual'}</small></td>
      <td class="gact">${g.use_total ? '' : `<button data-act="add" data-id="${g.id}">+ Dana</button>`}<button data-act="ed" data-id="${g.id}">Ubah</button><button data-act="mode" data-id="${g.id}" title="Ganti sumber dana: otomatis (saldo gabungan) atau manual">Sumber</button><button class="x" data-act="del" data-id="${g.id}">×</button></td></tr>`;
  };
  $('goalKita').innerHTML = goals.filter(g => (g.kind || 'kita') === 'kita').map(g => row(g)).join('') || '<tr><td colspan="3"><small>Belum ada.</small></td></tr>';
  $('goalNear').innerHTML = near.map((g, i) => row(g, i + 1)).join('') || '<tr><td colspan="4"><small>Belum ada.</small></td></tr>';
  $('nearNote').textContent = near.some(g => g.use_total) ? `Saldo gabungan dibagi berurutan mulai prioritas 1. Sisa saldo setelah semua target: ${rp(pool)}` : '';
}
function setGoalSum(min) {
  $('goalBody').hidden = min; $('goalToggle').title = min ? 'Tampilkan total aset' : 'Sembunyikan total aset';
  try { localStorage.setItem('goalMin', min ? '1' : '0'); } catch (e) {}
}
$('goalToggle').onclick = () => setGoalSum(!$('goalBody').hidden);
try { if (localStorage.getItem('goalMin') === '1') setGoalSum(true); } catch (e) {}
function bindMin(btn, body, key) {
  const set = min => { $(body).hidden = min; $(btn).title = min ? 'Tampilkan tabel' : 'Sembunyikan tabel'; try { localStorage.setItem(key, min ? '1' : '0'); } catch (e) {} };
  $(btn).onclick = () => set(!$(body).hidden);
  try { if (localStorage.getItem(key) === '1') set(true); } catch (e) {}
}
bindMin('kitaToggle', 'kitaBody', 'minKita'); bindMin('nearToggle', 'nearBody', 'minNear');
function setIcon(i) { gicon = i; document.querySelectorAll('#gicons button').forEach(b => b.classList.toggle('on', b.dataset.i === i)); }
setIcon(gicon);
['amount', 'gtarget', 'gsaved'].forEach(id => $(id).addEventListener('input', () => fmtLive($(id))));
$('budList').addEventListener('input', e => { if (e.target.dataset.cat) fmtLive(e.target); });
['iqty', 'iavg', 'ilast', 'usdIn', 'itax'].forEach(id => $(id).addEventListener('input', e => fmtDec($(id), e)));
const presetClick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.p) $('gname').value = b.dataset.p; else $('gname').focus();
  if (b.dataset.i) setIcon(b.dataset.i);
};
$('gpreset').onclick = presetClick; $('gpreset2').onclick = presetClick;
$('gicons').onclick = e => { const b = e.target.closest('button'); if (b) setIcon(b.dataset.i); };
$('gkind').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  gkind = b.dataset.k;
  document.querySelectorAll('#gkind button').forEach(x => x.classList.toggle('on', x === b));
  $('gpreset').hidden = gkind !== 'kita'; $('gpreset2').hidden = gkind !== 'dekat'; $('gprio').hidden = gkind !== 'dekat';
};
$('guse').onchange = () => { $('gsaved').hidden = $('guse').checked; };
$('goalForm').onsubmit = async e => {
  e.preventDefault();
  const rec = { name: $('gname').value.trim(), target_amount: rpVal($('gtarget')),
    saved_amount: $('guse').checked ? 0 : (rpVal($('gsaved')) || 0), deadline: $('gdate').value || null, icon: gicon, use_total: $('guse').checked, kind: gkind };
  let list = [], p = 0;
  if (gkind === 'dekat') {
    list = nearSorted(); p = parseInt($('gprio').value, 10);
    if (!(p >= 1) || p > list.length) p = list.length + 1;
    rec.priority = p;
  }
  const { error } = await sb.from('goals').insert(rec);
  if (error) { alert(error.message + '\n(Sudah menjalankan setup5.sql, setup7.sql, dan setup8.sql?)'); return; }
  if (gkind === 'dekat') {   // geser target lain agar nomor tetap berurutan
    await Promise.all(list.map((g, i) => { const want = i + 1 >= p ? i + 2 : i + 1; return g.priority !== want ? sb.from('goals').update({ priority: want }).eq('id', g.id) : null; }).filter(Boolean));
  }
  e.target.reset(); $('gsaved').hidden = $('guse').checked; setIcon('💰'); load();
};
const goalClick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const g = goals.find(x => x.id === b.dataset.id); if (!g) return;
  let error;
  if (b.dataset.act === 'del') {
    if (!confirm('Hapus goal ' + g.name + '?')) return;
    ({ error } = await sb.from('goals').delete().eq('id', g.id));
  } else if (b.dataset.act === 'up' || b.dataset.act === 'down') {
    const i = nearSorted().findIndex(x => x.id === g.id);
    await reorderNear(g.id, i + 1 + (b.dataset.act === 'up' ? -1 : 1)); return;
  } else if (b.dataset.act === 'mode') {
    ({ error } = await sb.from('goals').update({ use_total: !g.use_total }).eq('id', g.id));
  } else if (b.dataset.act === 'add') {
    const v = Math.round(parseNum(prompt('Tambah dana ke "' + g.name + '" (Rp). Isi angka negatif untuk menarik:', '')));
    if (!v) return;
    ({ error } = await sb.from('goals').update({ saved_amount: Math.max(0, g.saved_amount + v) }).eq('id', g.id));
  } else {
    const n = prompt('Nama goal:', g.name), t = Math.round(parseNum(prompt('Target (Rp):', g.target_amount))), d = prompt('Tenggat (TTTT-BB-HH, kosongkan bila tidak ada):', g.deadline || '');
    if (!n || !(t > 0) || (d && !/^\d{4}-\d{2}-\d{2}$/.test(d))) { alert('Data tidak valid, perubahan dibatalkan.'); return; }
    ({ error } = await sb.from('goals').update({ name: n.trim(), target_amount: t, deadline: d || null }).eq('id', g.id));
    if (!error && g.kind === 'dekat') {
      const rank = nearSorted().findIndex(x => x.id === g.id) + 1, p = parseInt(prompt('Prioritas (nomor, 1 = paling utama):', rank), 10);
      if (p >= 1 && p !== rank) { await reorderNear(g.id, p); return; }
    }
  }
  if (error) alert(error.message); else load();
};
$('goalKita').onclick = goalClick; $('goalNear').onclick = goalClick;

// ===== Catatan sholat (milik tiap akun login) =====
const WAJIB = [['subuh', 'Subuh'], ['dzuhur', 'Dzuhur'], ['ashar', 'Ashar'], ['maghrib', 'Maghrib'], ['isya', 'Isya']];
const SUNNAH = [
  ['Rawatib Muakkadah', [['q_subuh', 'Qabliyah Subuh (2)'], ['q_dzuhur', 'Qabliyah Dzuhur (2)'], ['b_dzuhur', "Ba'diyah Dzuhur (2)"], ['b_maghrib', "Ba'diyah Maghrib (2)"], ['b_isya', "Ba'diyah Isya (2)"]]],
  ['Rawatib Ghairu Muakkadah', [['q_dzuhur2', 'Qabliyah Dzuhur tambahan (2)'], ['b_dzuhur2', "Ba'diyah Dzuhur tambahan (2)"], ['q_ashar', 'Qabliyah Ashar (4)'], ['q_maghrib', 'Qabliyah Maghrib (2)'], ['q_isya', 'Qabliyah Isya (2)']]],
  ['Sunnah Harian Lainnya', [['isyraq', 'Isyraq'], ['dhuha', 'Dhuha'], ['awwabin', 'Awwabin (setelah Maghrib)'], ['tahajud', 'Tahajud / Qiyamul Lail'], ['witir', 'Witir'], ['tahiyyatul', 'Tahiyyatul Masjid'], ['syukrul', 'Syukrul Wudhu']]],
  ['Sunnah Sesuai Keadaan', [['taubat', 'Taubat'], ['hajat', 'Hajat'], ['istikharah', 'Istikharah'], ['tarawih', 'Tarawih (Ramadhan)']]]
];
async function loadPrayers() {
  const { data, error } = await sb.from('prayers').select('prayer').eq('day', $('pday').value || nowStr());
  prayErr = error ? error.message : ''; pdone = new Set(error ? [] : data.map(r => r.prayer)); renderPrayers();
}
function renderPrayers() {
  const miss = `<tr><td colspan="2"><small>Tabel prayers belum siap (${esc(prayErr)}). Jalankan setup9.sql di Supabase.</small></td></tr>`;
  const btn = k => `<button type="button" class="pb${pdone.has(k) ? ' on' : ''}" data-k="${k}">${pdone.has(k) ? '✓ Sudah' : 'Belum'}</button>`;
  $('wajibList').innerHTML = prayErr ? miss : WAJIB.map(([k, n]) => `<tr><td><b>${n}</b></td><td class="r">${btn(k)}</td></tr>`).join('');
  $('sunnahList').innerHTML = prayErr ? miss : SUNNAH.map(([g, items]) => `<tr class="grp2"><td colspan="2">${g}</td></tr>` + items.map(([k, n]) => `<tr><td>${esc(n)}</td><td class="r">${btn(k)}</td></tr>`).join('')).join('');
  const w = WAJIB.filter(([k]) => pdone.has(k)).length, tot = SUNNAH.reduce((s, [, it]) => s + it.length, 0), sn = SUNNAH.reduce((s, [, it]) => s + it.filter(([k]) => pdone.has(k)).length, 0);
  $('psum').textContent = `Wajib ${w}/5 · Sunnah ${sn}/${tot}`; $('pmini').textContent = `· Wajib ${w}/5`;
  $('pwho').textContent = 'Catatan milik: ' + ($('who').textContent || '-');
}
$('pday').value = nowStr();
$('pday').onchange = () => { pdayTouched = true; loadPrayers(); };
$('tab-sholat').onclick = async e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const d = $('pday').value || nowStr(), k = b.dataset.k, was = pdone.has(k);
  was ? pdone.delete(k) : pdone.add(k); renderPrayers();   // langsung berubah di layar
  const { error } = was ? await sb.from('prayers').delete().eq('day', d).eq('prayer', k) : await sb.from('prayers').insert({ day: d, prayer: k });
  if (error) { alert(error.message + '\n(Sudah menjalankan setup9.sql?)'); loadPrayers(); }
};
bindMin('wToggle', 'wBody', 'minWajib'); bindMin('sToggle', 'sBody', 'minSunnah');

show();
