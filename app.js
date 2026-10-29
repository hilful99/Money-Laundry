// ISI DUA BARIS INI (sama seperti sebelumnya)
const SUPABASE_URL = 'https://buhsxoygdzwhjaakrflb.supabase.co';
const SUPABASE_KEY = 'sb_publishable__iDqyEypNMhENxsPYw1Drw_Zwp_SVYB';

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = id => document.getElementById(id);
const rp = n => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Math.round(n)).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = n => String(n).padStart(2, '0');
const CATS = {
  expense: ['Makan', 'Transport', 'Belanja', 'Tagihan', 'Kesehatan', 'Hiburan', 'Lainnya'],
  income: ['Gaji', 'Bonus', 'Lainnya']
};
let all = [], rows = [], budgets = [], invs = [], editId = null, subscribed = false, chart, trend;

const t0 = new Date();
$('month').value = `${t0.getFullYear()}-${pad(t0.getMonth() + 1)}`;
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
  document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b));
  ['tx', 'bud', 'inv'].forEach(t => $('tab-' + t).hidden = t !== b.dataset.tab);
};

async function show() {
  const { data: { session } } = await sb.auth.getSession();
  $('login').hidden = !!session;
  $('app').hidden = !session;
  if (!session) return;
  $('who').textContent = session.user.email;
  load();
  if (!subscribed) {
    subscribed = true;
    sb.channel('all').on('postgres_changes', { event: '*', schema: 'public' }, load).subscribe();
  }
}
$('loginForm').onsubmit = async e => {
  e.preventDefault();
  const { error } = await sb.auth.signInWithPassword({ email: $('email').value, password: $('password').value });
  $('loginErr').textContent = error ? 'Login gagal: ' + error.message : '';
  if (!error) show();
};
$('logout').onclick = async () => { await sb.auth.signOut(); location.reload(); };

async function load() {
  const [y, m] = $('month').value.split('-').map(Number);
  const end = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const from = new Date(Date.UTC(y, m - 6, 1)).toISOString().slice(0, 10);
  const [t, b, i] = await Promise.all([
    sb.from('transactions').select('*').gte('occurred_on', from).lt('occurred_on', end)
      .order('occurred_on', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('budgets').select('*'),
    sb.from('investments').select('*').order('ticker')
  ]);
  const err = t.error || b.error || i.error;
  if (err) { alert('Gagal memuat: ' + err.message + '\n(Sudah menjalankan setup2.sql?)'); return; }
  all = t.data; budgets = b.data; invs = i.data;
  rows = all.filter(r => r.occurred_on.slice(0, 7) === $('month').value);
  renderTx(); renderTrend(); renderBudget(); renderInv();
}

const sum = (a, f) => a.filter(f).reduce((s, r) => s + r.amount, 0);

function renderTx() {
  const inc = sum(rows, r => r.type === 'income'), out = sum(rows, r => r.type === 'expense');
  $('sumIn').textContent = rp(inc); $('sumOut').textContent = rp(out); $('sumBal').textContent = rp(inc - out);
  $('list').innerHTML = rows.map(r => `<li><div><b>${esc(r.category)}${r.note ? ' - ' + esc(r.note) : ''}</b>
    <small>${r.occurred_on} · ${esc((r.created_by_email || '').split('@')[0])}</small></div>
    <div><span class="${r.type === 'income' ? 'in' : 'out'}">${r.type === 'income' ? '+' : '-'}${rp(r.amount)}</span>
    <span class="acts"><button data-act="edit" data-id="${r.id}">Edit</button><button data-act="del" data-id="${r.id}">×</button></span></div></li>`).join('')
    || '<li>Belum ada transaksi bulan ini.</li>';
  const by = {};
  rows.filter(r => r.type === 'expense').forEach(r => by[r.category] = (by[r.category] || 0) + r.amount);
  if (chart) chart.destroy();
  chart = new Chart($('chart'), { type: 'doughnut', data: { labels: Object.keys(by), datasets: [{ data: Object.values(by) }] }, options: { plugins: { legend: { position: 'bottom' } } } });
}

$('list').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const r = rows.find(x => x.id === b.dataset.id); if (!r) return;
  if (b.dataset.act === 'del') {
    if (!confirm('Hapus transaksi ini?')) return;
    const { error } = await sb.from('transactions').delete().eq('id', r.id);
    if (error) alert(error.message); else load();
  } else {
    editId = r.id;
    $('type').value = r.type; fillCats(r.category);
    $('amount').value = r.amount; $('note').value = r.note || ''; $('date').value = r.occurred_on;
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
  const rec = { type: $('type').value, amount: parseInt($('amount').value, 10), category: $('category').value, note: $('note').value || null, occurred_on: $('date').value };
  const q = editId ? sb.from('transactions').update(rec).eq('id', editId) : sb.from('transactions').insert(rec);
  const { error } = await q;
  if (error) { alert('Gagal simpan: ' + error.message); return; }
  resetForm(); load();
};

function renderTrend() {
  const [y, m] = $('month').value.split('-').map(Number), labels = [], inc = [], out = [];
  for (let k = 5; k >= 0; k--) {
    const key = new Date(Date.UTC(y, m - 1 - k, 1)).toISOString().slice(0, 7), a = all.filter(r => r.occurred_on.slice(0, 7) === key);
    labels.push(key); inc.push(sum(a, r => r.type === 'income')); out.push(sum(a, r => r.type === 'expense'));
  }
  if (trend) trend.destroy();
  trend = new Chart($('trend'), { type: 'bar', data: { labels, datasets: [
    { label: 'Pemasukan', data: inc, backgroundColor: '#15803d' }, { label: 'Pengeluaran', data: out, backgroundColor: '#b91c1c' }] },
    options: { plugins: { legend: { position: 'bottom' } } } });
}

function renderBudget() {
  let warn = '';
  $('budList').innerHTML = CATS.expense.map(c => {
    const lim = budgets.find(b => b.category === c)?.amount || 0, sp = sum(rows, r => r.type === 'expense' && r.category === c);
    const pct = lim ? Math.round(sp / lim * 100) : 0, cls = pct > 100 ? 'over' : pct >= 80 ? 'warn' : '';
    if (pct > 100) warn += `<div class="banner bad">⛔ ${c} melebihi anggaran (${pct}%)</div>`;
    else if (pct >= 80) warn += `<div class="banner">⚠️ ${c} sudah ${pct}% dari anggaran</div>`;
    return `<div class="bud"><div class="bl"><b>${c}</b><span><small>${rp(sp)} / </small>
      <input type="number" min="0" data-cat="${c}" value="${lim || ''}" placeholder="Batas Rp"></span></div>
      ${lim ? `<div class="bar"><i class="${cls}" style="width:${Math.min(pct, 100)}%"></i></div><small>${pct}% terpakai</small>` : ''}</div>`;
  }).join('');
  $('warn').innerHTML = warn;
}
$('budList').onchange = async e => {
  const c = e.target.dataset.cat, v = parseInt(e.target.value, 10) || 0;
  const { error } = v > 0 ? await sb.from('budgets').upsert({ category: c, amount: v }) : await sb.from('budgets').delete().eq('category', c);
  if (error) alert(error.message); else load();
};

function renderInv() {
  const cost = invs.reduce((s, i) => s + i.shares * i.avg_price, 0), val = invs.reduce((s, i) => s + i.shares * i.last_price, 0), pl = val - cost;
  $('invCost').textContent = rp(cost); $('invVal').textContent = rp(val);
  $('invPL').textContent = rp(pl) + (cost ? ` (${(pl / cost * 100).toFixed(1)}%)` : ''); $('invPL').className = pl >= 0 ? 'in' : 'out';
  $('invList').innerHTML = invs.map(i => {
    const p = i.shares * (i.last_price - i.avg_price), pc = i.avg_price ? (i.last_price / i.avg_price - 1) * 100 : 0;
    return `<li><div><b>${esc(i.ticker)}</b><small>${i.shares / 100} lot · beli ${rp(i.avg_price)} · kini ${rp(i.last_price)}</small></div>
      <div><span class="${p >= 0 ? 'in' : 'out'}">${rp(p)} (${pc.toFixed(1)}%)</span>
      <span class="acts"><button data-act="px" data-id="${i.id}">Harga</button><button data-act="del" data-id="${i.id}">×</button></span></div></li>`;
  }).join('') || '<li>Belum ada saham.</li>';
}
$('invList').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = invs.find(x => x.id === b.dataset.id); if (!i) return;
  let error;
  if (b.dataset.act === 'del') {
    if (!confirm('Hapus ' + i.ticker + '?')) return;
    ({ error } = await sb.from('investments').delete().eq('id', i.id));
  } else {
    const v = parseFloat(prompt('Harga sekarang ' + i.ticker + ' per lembar:', i.last_price));
    if (!(v >= 0)) return;
    ({ error } = await sb.from('investments').update({ last_price: v }).eq('id', i.id));
  }
  if (error) alert(error.message); else load();
};
$('invForm').onsubmit = async e => {
  e.preventDefault();
  const { error } = await sb.from('investments').insert({
    ticker: $('ticker').value.trim().toUpperCase(), shares: parseInt($('lot').value, 10) * 100,
    avg_price: parseFloat($('avg').value), last_price: parseFloat($('last').value) });
  if (error) { alert(error.message); return; }
  e.target.reset(); load();
};

show();
