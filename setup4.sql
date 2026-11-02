-- Jalankan di Supabase SQL Editor (setelah setup3.sql). Untuk menu Goal.
create table goals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  target_amount bigint not null check (target_amount > 0),
  saved_amount bigint not null default 0 check (saved_amount >= 0),
  deadline date,
  created_by_email text default (auth.jwt() ->> 'email'),
  created_at timestamptz default now()
);
alter table goals enable row level security;
create policy "login kelola goals" on goals for all to authenticated using (true) with check (true);
alter publication supabase_realtime add table goals;
