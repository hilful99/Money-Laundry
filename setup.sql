-- Jalankan di Supabase: SQL Editor -> New query -> Run
create table transactions (
  id uuid primary key default gen_random_uuid(),
  created_by uuid default auth.uid() references auth.users,
  created_by_email text default (auth.jwt() ->> 'email'),
  type text not null check (type in ('income','expense')),
  amount bigint not null check (amount > 0),
  category text not null,
  note text,
  occurred_on date not null default current_date,
  created_at timestamptz default now()
);
alter table transactions enable row level security;
-- Signup publik dimatikan, jadi hanya 2 akun Anda yang bisa masuk
create policy "user login kelola semua" on transactions
  for all to authenticated using (true) with check (true);
alter publication supabase_realtime add table transactions;
