-- Jalankan di Supabase SQL Editor (setelah setup5/setup6). Membedakan "Goal Kita" dan "Target Waktu Dekat".
alter table goals add column kind text not null default 'kita' check (kind in ('kita', 'dekat'));
