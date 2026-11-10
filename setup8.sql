-- Jalankan di Supabase SQL Editor (setelah setup7.sql). Menambah nomor prioritas untuk Target Waktu Dekat.
alter table goals add column priority integer not null default 0;
-- Target dekat yang sudah ada diurutkan otomatis: tenggat terdekat = prioritas 1
update goals g set priority = s.rn
from (select id, row_number() over (order by deadline nulls last, created_at) as rn from goals where kind = 'dekat') s
where g.id = s.id;
