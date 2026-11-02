-- Jalankan di Supabase SQL Editor (setelah setup4.sql). Untuk ikon goal dan sumber dana otomatis.
alter table goals
  add column icon text default '💰',
  add column use_total boolean not null default false;  -- true = dana terkumpul diambil dari total aset gabungan
