-- Jalankan di Supabase SQL Editor (setelah setup8.sql). Untuk menu Catatan Sholat.
-- Satu baris = satu sholat yang sudah dikerjakan pada tanggal tertentu. Catatan HANYA bisa dilihat dan diubah oleh pemilik akunnya.
create table prayers (
  id uuid primary key default gen_random_uuid(),
  user_email text not null default (auth.jwt() ->> 'email'),
  day date not null,
  prayer text not null,
  created_at timestamptz default now(),
  unique (user_email, day, prayer)
);
alter table prayers enable row level security;
create policy "catatan sholat milik sendiri" on prayers for all to authenticated
  using (user_email = (auth.jwt() ->> 'email')) with check (user_email = (auth.jwt() ->> 'email'));
alter publication supabase_realtime add table prayers;
