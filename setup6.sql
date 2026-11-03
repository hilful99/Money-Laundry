-- Opsional (jalankan sekali di Supabase SQL Editor): semua goal yang ada ikut total aset gabungan.
-- Goal baru juga otomatis memakai total aset. Goal tertentu tetap bisa dikembalikan ke manual lewat tombol "Sumber".
update goals set use_total = true;
alter table goals alter column use_total set default true;
