-- Jalankan di Supabase SQL Editor (setelah setup.sql)
create table budgets (
  category text primary key,
  amount bigint not null check (amount > 0)
);
create table investments (
  id uuid primary key default gen_random_uuid(),
  ticker text not null,
  shares bigint not null check (shares > 0),   -- jumlah lembar (1 lot = 100 lembar)
  avg_price numeric not null,
  last_price numeric not null,
  created_at timestamptz default now()
);
alter table budgets enable row level security;
alter table investments enable row level security;
create policy "login kelola budgets" on budgets for all to authenticated using (true) with check (true);
create policy "login kelola investments" on investments for all to authenticated using (true) with check (true);
alter publication supabase_realtime add table budgets, investments;
