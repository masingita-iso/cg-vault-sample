-- Row-level security checks for schema.sql, run against plain Postgres with a
-- minimal stand-in for Supabase's auth schema. Run with: npm run test:db
\set ON_ERROR_STOP on
\set QUIET on

-- ---- Supabase stand-ins
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

\i /work/schema.sql

grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to authenticated;

-- ---- members (trigger makes profiles from invite metadata)
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'masi@x', '{"artist":"masi"}'),
  ('00000000-0000-0000-0000-00000000000b', 'tony@x', '{"artist":"tony"}'),
  ('00000000-0000-0000-0000-00000000000c', 'fkh@x',  '{"artist":"fkh"}'),
  ('00000000-0000-0000-0000-00000000000d', 'stranger@x', '{}');

create function pg_temp.as_user(id text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', id, false);
end $$;

create function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FAIL (should have been refused): %', label;
exception
  when insufficient_privilege or check_violation or raise_exception then
    raise notice 'ok: refused %', label;
end $$;

create function pg_temp.expect_rows(sql text, expected int, label text) returns void language plpgsql as $$
declare n int;
begin
  execute format('with q as (%s) select count(*) from q', sql) into n;
  if n <> expected then raise exception 'FAIL %: got % rows, expected %', label, n, expected; end if;
  raise notice 'ok: % (% rows)', label, n;
end $$;

select 'admin flag' as check, artist, is_admin from public.profiles order by artist;

set role authenticated;

-- ---- songs
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b'); -- Tony
insert into public.songs (id, title, artists, audio_key)
  values ('10000000-0000-0000-0000-000000000001', 'Night Shift', '{tony}', 'audio/00000000-0000-0000-0000-00000000000b/a.m4a');
select pg_temp.expect_fail($$insert into public.songs (title, artists, audio_key) values ('x', '{tony}', 'audio/00000000-0000-0000-0000-00000000000c/a.m4a')$$, 'upload pointing at another member''s files');
select pg_temp.expect_fail($$insert into public.songs (title, artists, audio_key) values ('x', '{drake}', 'audio/00000000-0000-0000-0000-00000000000b/a.m4a')$$, 'unknown artist');
select pg_temp.expect_fail($$insert into public.songs (title, artists, audio_key, bandlab_url) values ('x', '{tony}', 'audio/00000000-0000-0000-0000-00000000000b/b.m4a', 'https://bandlab.com.evil.io/x')$$, 'fake BandLab link');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c'); -- FKH
select pg_temp.expect_rows($$select 1 from public.songs$$, 1, 'FKH sees all songs');
select pg_temp.expect_rows($$update public.songs set title = 'hacked' returning 1$$, 0, 'FKH cannot edit Tony''s song');
select pg_temp.expect_rows($$delete from public.songs returning 1$$, 0, 'FKH cannot delete Tony''s song');
select public.set_bandlab('10000000-0000-0000-0000-000000000001', 'https://www.bandlab.com/tony/night');
select pg_temp.expect_rows($$select 1 from public.songs where bandlab_url = 'https://www.bandlab.com/tony/night'$$, 1, 'any member sets a BandLab link');
select pg_temp.expect_fail($$select public.set_bandlab('10000000-0000-0000-0000-000000000001', 'javascript:alert(1)')$$, 'bad link through set_bandlab');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d'); -- signed in, not a member
select pg_temp.expect_rows($$select 1 from public.songs$$, 0, 'non-member sees no songs');
select pg_temp.expect_fail($$select public.set_bandlab('10000000-0000-0000-0000-000000000001', '')$$, 'non-member set_bandlab');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a'); -- MASi (admin)
select pg_temp.expect_rows($$update public.songs set status = 'demo' returning 1$$, 1, 'admin edits any song');

-- ---- playlists
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b'); -- Tony
insert into public.playlists (id, name, shared) values
  ('20000000-0000-0000-0000-000000000001', 'Trap Beats', true),
  ('20000000-0000-0000-0000-000000000002', 'Tony private', false);
insert into public.playlist_songs (playlist_id, song_id) values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c'); -- FKH
select pg_temp.expect_rows($$select 1 from public.playlists$$, 1, 'FKH sees only the shared playlist');
insert into public.songs (id, title, artists, audio_key)
  values ('10000000-0000-0000-0000-000000000002', 'Low Tide', '{fkh}', 'audio/00000000-0000-0000-0000-00000000000c/a.m4a');
insert into public.playlist_songs (playlist_id, song_id) values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002');
select pg_temp.expect_fail($$insert into public.playlist_songs (playlist_id, song_id) values ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002')$$, 'add to someone''s private playlist');
select pg_temp.expect_rows($$delete from public.playlist_songs where song_id = '10000000-0000-0000-0000-000000000001' returning 1$$, 0, 'FKH cannot remove Tony''s addition');
select pg_temp.expect_rows($$update public.playlists set name = 'mine now' returning 1$$, 0, 'FKH cannot rename Tony''s playlist');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a'); -- MASi
select pg_temp.expect_rows($$select 1 from public.playlists$$, 1, 'admin cannot see private playlists');
select pg_temp.expect_rows($$delete from public.playlist_songs where song_id = '10000000-0000-0000-0000-000000000002' returning 1$$, 1, 'admin removes from shared playlist');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b'); -- Tony
select pg_temp.expect_rows($$update public.playlists set shared = false where id = '20000000-0000-0000-0000-000000000001' returning 1$$, 1, 'owner edits playlist');

reset role;
\echo ALL RLS CHECKS PASSED
