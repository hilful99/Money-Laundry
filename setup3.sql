-- Jalankan di Supabase SQL Editor (setelah setup2.sql). Data saham lama tetap aman.
alter table investments rename column ticker to name;
alter table investments rename column shares to quantity;
alter table investments alter column quantity type numeric;
alter table investments
  add column asset_type text not null default 'saham_id'
    check (asset_type in ('saham_id','saham_us','emas','bitcoin','forex','deposito')),
  add column currency text not null default 'IDR' check (currency in ('IDR','USD')),
  add column rate numeric,            -- bunga deposito (% per tahun)
  add column start_date date,         -- deposito
  add column maturity_date date,      -- deposito
  add column tax_pct numeric default 20;  -- pajak bunga deposito (%)

create table settings (key text primary key, value numeric not null);
alter table settings enable row level security;
create policy "login kelola settings" on settings for all to authenticated using (true) with check (true);
alter publication supabase_realtime add table settings;
