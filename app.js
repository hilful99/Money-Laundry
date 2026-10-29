// ISI DUA BARIS INI (Supabase: Project Settings -> API)
const SUPABASE_URL = 'https://buhsxoygdzwhjaakrflb.supabase.co/rest/v1/';
const SUPABASE_KEY = 'sb_publishable__iDqyEypNMhENxsPYw1Drw_Zwp_SVYB'; // pakai anon/publishable key, BUKAN service_role

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = id => document.getElementById(id);
const rp = n => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(n).toLocaleString('id-ID');
const CATS = {
  expense: ['Makan', 'Transport', 'Belanja', 'Tagihan', 'Kesehatan', 'Hiburan', 'Lainnya'],
  income: ['Gaji', 'Bonus', 'Lainnya']
};
let chart, subscribed = false;

const today = new Date();
const pad = n => String(n).padStart(2, '0');
$('month').value = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
$('date').value = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

function fillCats() {
  $('category').innerHTML = CATS[$('type').value].map(c => `<option>${c}</option>`).join('');
}
fillCats();
$('type').onchange = fillCats;
$('month').onchange = load;

async function show() {
  const { data: { session } } = await sb.auth.getSession();
  $('login').hidden = !!session;
  $('app').hidden = !session;
  if (session) {
    $('who').textContent = session.user.email;
    load();
    if (!subscribed) {
      subscribed = true;
      sb.channel('tx').on('postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' }, load).subscribe();
    }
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
  const start = `${y}-${pad(m)}-01`;
  const end = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const { data, error } = await sb.from('transactions').select('*')
    .gte('occurred_on', start).lt('occurred_on', end)
    .order('occurred_on', { ascending: false }).order('created_at', { ascending: false });
  if (error) { alert('Gagal memuat: ' + error.message); return; }
  render(data);
}

function render(rows) {
  const inc = rows.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0);
  const out = rows.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
  $('sumIn').textContent = rp(inc);
  $('sumOut').textContent = rp(out);
  $('sumBal').textContent = rp(inc - out);

  const ul = $('list');
  ul.innerHTML = '';
  rows.forEach(r => {
    const li = document.createElement('li');
    const left = document.createElement('div');
    left.innerHTML = '<b></b><small></small>';
    left.firstChild.textContent = `${r.category}${r.note ? ' - ' + r.note : ''}`;
    left.lastChild.textContent = `${r.occurred_on} · ${(r.created_by_email || '').split('@')[0]}`;
    const right = document.createElement('div');
    right.innerHTML = `<span class="${r.type === 'income' ? 'in' : 'out'}">${r.type === 'income' ? '+' : '-'}${rp(r.amount)}</span> `;
    const del = document.createElement('button');
    del.textContent = '×';
    del.onclick = async () => {
      if (!confirm('Hapus transaksi ini?')) return;
      const { error } = await sb.from('transactions').delete().eq('id', r.id);
      if (error) alert(error.message); else load();
    };
    right.appendChild(del);
    li.append(left, right);
    ul.appendChild(li);
  });
  if (!rows.length) ul.innerHTML = '<li>Belum ada transaksi bulan ini.</li>';

  const byCat = {};
  rows.filter(r => r.type === 'expense').forEach(r => byCat[r.category] = (byCat[r.category] || 0) + r.amount);
  if (chart) chart.destroy();
  chart = new Chart($('chart'), {
    type: 'doughnut',
    data: { labels: Object.keys(byCat), datasets: [{ data: Object.values(byCat) }] },
    options: { plugins: { legend: { position: 'bottom' } } }
  });
}

$('txForm').onsubmit = async e => {
  e.preventDefault();
  const { error } = await sb.from('transactions').insert({
    type: $('type').value,
    amount: parseInt($('amount').value, 10),
    category: $('category').value,
    note: $('note').value || null,
    occurred_on: $('date').value
  });
  if (error) { alert('Gagal simpan: ' + error.message); return; }
  $('amount').value = ''; $('note').value = '';
  load();
};

show();