-- The Vault (Chain Gang) database schema.
-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Members are invited (sign-ups disabled); a profile is created from the
-- invite's `artist` metadata. MASi is the admin.

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  artist text not null unique check (artist in ('prxme', 'tony', 'fkh', 'xaba', 'masi')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create policy "members read profiles" on public.profiles
  for select to authenticated using (public.is_member());

-- Invited users get a profile from the invite metadata ({"artist": "tony"}).
-- Only runs on insert, so a user changing their own metadata later changes nothing.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.raw_user_meta_data ? 'artist' then
    insert into public.profiles (id, artist, is_admin)
    values (new.id, new.raw_user_meta_data ->> 'artist', new.raw_user_meta_data ->> 'artist' = 'masi');
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------- songs
create table public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  artists text[] not null check (
    cardinality(artists) between 1 and 6
    and artists <@ array['chaingang', 'prxme', 'tony', 'fkh', 'xaba', 'masi']
  ),
  status text not null default 'unreleased'
    check (status in ('released', 'unreleased', 'demo', 'snippet', 'beat')),
  version text check (char_length(version) <= 40),
  project text check (char_length(project) <= 80),
  bandlab_url text check (
    bandlab_url is null
    or (char_length(bandlab_url) <= 300 and bandlab_url ~ '^https://([a-z0-9-]+\.)*bandlab\.com(/\S*)?$')
  ),
  parent_id uuid references public.songs (id) on delete set null,
  audio_key text not null,
  cover_key text,
  duration real,
  uploaded_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);
create index songs_artists_idx on public.songs using gin (artists);
create index songs_parent_idx on public.songs (parent_id);
alter table public.songs enable row level security;

create policy "members read songs" on public.songs
  for select to authenticated using (public.is_member());

-- Uploads must point at files under the uploader's own folder.
create policy "members add songs" on public.songs
  for insert to authenticated with check (
    public.is_member()
    and uploaded_by = auth.uid()
    and audio_key like 'audio/' || auth.uid()::text || '/%'
    and (cover_key is null or cover_key like 'covers/' || auth.uid()::text || '/%')
  );

create policy "uploader or admin edits songs" on public.songs
  for update to authenticated
  using (uploaded_by = auth.uid() or public.is_admin())
  with check (uploaded_by = auth.uid() or public.is_admin());

create policy "uploader or admin deletes songs" on public.songs
  for delete to authenticated using (uploaded_by = auth.uid() or public.is_admin());

-- Any member may set or clear a song's BandLab link.
create function public.set_bandlab(song uuid, url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_member() then
    raise exception 'not a Vault member';
  end if;
  update public.songs set bandlab_url = nullif(trim(url), '') where id = song;
end;
$$;
revoke execute on function public.set_bandlab(uuid, text) from public, anon;
grant execute on function public.set_bandlab(uuid, text) to authenticated;

-- --------------------------------------------------------------- playlists
create table public.playlists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  owner uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.playlists enable row level security;

create policy "see own and shared playlists" on public.playlists
  for select to authenticated using (public.is_member() and (owner = auth.uid() or shared));

create policy "members create playlists" on public.playlists
  for insert to authenticated with check (public.is_member() and owner = auth.uid());

create policy "owner or admin edits playlists" on public.playlists
  for update to authenticated
  using (owner = auth.uid() or (public.is_admin() and shared))
  with check (owner = auth.uid() or (public.is_admin() and shared));

create policy "owner or admin deletes playlists" on public.playlists
  for delete to authenticated using (owner = auth.uid() or (public.is_admin() and shared));

create table public.playlist_songs (
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  added_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (playlist_id, song_id)
);
alter table public.playlist_songs enable row level security;

-- The subqueries below run under playlists' own RLS, so they only see
-- playlists the caller may see.
create policy "see items of visible playlists" on public.playlist_songs
  for select to authenticated using (
    exists (select 1 from public.playlists p where p.id = playlist_id)
  );

-- Owner adds to their own playlist; anyone adds to a shared one.
create policy "add to own or shared playlists" on public.playlist_songs
  for insert to authenticated with check (
    added_by = auth.uid()
    and exists (
      select 1 from public.playlists p
      where p.id = playlist_id and (p.owner = auth.uid() or p.shared)
    )
  );

-- Remove: your own additions, anything in your playlist, or (admin) anything in a shared one.
create policy "remove own items or as owner or admin" on public.playlist_songs
  for delete to authenticated using (
    added_by = auth.uid()
    or exists (
      select 1 from public.playlists p
      where p.id = playlist_id and (p.owner = auth.uid() or (p.shared and public.is_admin()))
    )
  );
