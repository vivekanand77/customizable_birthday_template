-- Run this once in your Supabase SQL Editor to enable public shareable birthday links & media uploads.

-- 1. Table to store each published birthday configuration
create table if not exists public.birthday_sites (
  id text primary key,
  config jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.birthday_sites enable row level security;

-- Ensure Data API roles have explicit access (RLS controls row visibility below)
grant usage on schema public to anon, authenticated;
grant select, insert on table public.birthday_sites to anon, authenticated;

-- Anyone with the ?id=... link can read that birthday site
drop policy if exists "Public read birthday sites" on public.birthday_sites;
create policy "Public read birthday sites"
  on public.birthday_sites
  for select
  to anon, authenticated
  using (true);

-- Anyone using /customize/ can publish a new unique ID (no overwrite/delete allowed)
drop policy if exists "Public create birthday sites" on public.birthday_sites;
create policy "Public create birthday sites"
  on public.birthday_sites
  for insert
  to anon, authenticated
  with check (
    char_length(id) between 6 and 48
    and id ~ '^[a-z0-9_-]+$'
  );

-- 2. Public Storage bucket for user-uploaded photos and music
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'birthday-media',
  'birthday-media',
  true,
  15728640, -- 15 MB per file
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/aac']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Anyone can view uploaded media in birthday-media
drop policy if exists "Public read birthday media" on storage.objects;
create policy "Public read birthday media"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'birthday-media');

-- Anyone using /customize/ can upload new media into sites/<id>/... (no overwrite/delete)
drop policy if exists "Public upload birthday media" on storage.objects;
create policy "Public upload birthday media"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'birthday-media'
    and name like 'sites/%'
  );
