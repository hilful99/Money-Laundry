-- Jalankan di Supabase SQL Editor (setelah setup9.sql). Menambah jenis aset Reksadana pada menu Investasi.
alter table investments drop constraint if exists investments_asset_type_check;
alter table investments add constraint investments_asset_type_check check (asset_type in
  ('saham_id', 'saham_us', 'emas', 'bitcoin', 'forex', 'deposito',
   'reksa_pu', 'reksa_pt', 'reksa_cm', 'reksa_sh', 'reksa_idx', 'reksa_tp', 'reksa_etf'));
