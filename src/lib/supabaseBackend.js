import { createClient } from '@supabase/supabase-js';
import { audioType, imageType, putFile } from './files.js';

const fromSong = (r) => ({
  id: r.id,
  title: r.title,
  artists: r.artists,
  status: r.status,
  version: r.version ?? '',
  project: r.project ?? '',
  bandlabUrl: r.bandlab_url ?? '',
  parentId: r.parent_id,
  audioKey: r.audio_key,
  coverKey: r.cover_key,
  duration: r.duration,
  uploadedBy: r.uploaded_by,
  createdAt: r.created_at,
});

const toSongRow = (m) => ({
  title: m.title.trim(),
  artists: m.artists,
  status: m.status,
  version: m.version?.trim() || null,
  project: m.project?.trim() || null,
  parent_id: m.parentId || null,
});

export function createSupabaseBackend(url, anonKey) {
  // Invite and reset-password links land here signed in but without a (new) password.
  // Read the link type before the client consumes the URL.
  let needsPassword = /type=(invite|recovery)/.test(window.location.hash);
  const supabase = createClient(url, anonKey);

  async function call(body) {
    const { data, error } = await supabase.functions.invoke('vault-files', { body });
    if (error) {
      let message = error.message;
      try {
        message = (await error.context.json()).error ?? message;
      } catch {
        /* keep the generic message */
      }
      throw new Error(message);
    }
    return data;
  }

  const check = ({ data, error }) => {
    if (error) throw new Error(error.message);
    return data;
  };

  async function profileFor(user) {
    if (!user) return null;
    const row = check(await supabase.from('profiles').select('id, artist, is_admin').eq('id', user.id).maybeSingle());
    if (!row) throw new Error('This account is not a Vault member.');
    return { id: row.id, artist: row.artist, isAdmin: row.is_admin, email: user.email };
  }

  async function uploadFiles(files, onProgress) {
    const { items } = await call({
      action: 'upload',
      items: files.map((f) => ({ kind: f.kind, contentType: f.type })),
    });
    const total = files.reduce((n, f) => n + f.file.size, 0) || 1;
    const loaded = files.map(() => 0);
    await Promise.all(
      files.map((f, i) =>
        putFile(items[i].url, f.file, f.type, (p) => {
          loaded[i] = p * f.file.size;
          onProgress?.(loaded.reduce((a, b) => a + b, 0) / total);
        }),
      ),
    );
    return items.map((it) => it.key);
  }

  return {
    mode: 'supabase',

    async currentUser() {
      const { data } = await supabase.auth.getSession();
      return profileFor(data.session?.user);
    },

    onSignedOut(callback) {
      const { data } = supabase.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') needsPassword = true;
        if (event === 'SIGNED_OUT') callback();
      });
      return () => data.subscription.unsubscribe();
    },

    get needsPassword() {
      return needsPassword;
    },

    async setPassword(password) {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      needsPassword = false;
    },

    async sendPasswordReset(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
      if (error) throw new Error(error.message);
    },

    async signIn({ email, password }) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message);
      return profileFor(data.user);
    },

    async signOut() {
      await supabase.auth.signOut();
    },

    async load() {
      const [profiles, songs, playlists, items] = await Promise.all([
        supabase.from('profiles').select('id, artist, is_admin'),
        supabase.from('songs').select('*').order('created_at', { ascending: false }),
        supabase.from('playlists').select('*').order('created_at', { ascending: true }),
        supabase.from('playlist_songs').select('*').order('added_at', { ascending: true }),
      ]).then((results) => results.map(check));
      return {
        profiles: Object.fromEntries(profiles.map((p) => [p.id, { artist: p.artist, isAdmin: p.is_admin }])),
        songs: songs.map(fromSong),
        playlists: playlists.map((p) => ({
          id: p.id,
          name: p.name,
          owner: p.owner,
          shared: p.shared,
          createdAt: p.created_at,
          items: items
            .filter((i) => i.playlist_id === p.id)
            .map((i) => ({ songId: i.song_id, addedBy: i.added_by, addedAt: i.added_at })),
        })),
      };
    },

    async uploadSong({ audio, cover, meta, onProgress }) {
      const files = [{ kind: 'audio', file: audio, type: audioType(audio) }];
      if (cover) files.push({ kind: 'cover', file: cover, type: imageType(cover) });
      const [audioKey, coverKey = null] = await uploadFiles(files, onProgress);
      const row = check(
        await supabase
          .from('songs')
          .insert({
            ...toSongRow(meta),
            bandlab_url: meta.bandlabUrl?.trim() || null,
            audio_key: audioKey,
            cover_key: coverKey,
            duration: meta.duration ?? null,
          })
          .select('id')
          .single(),
      );
      return row.id;
    },

    async updateSong(id, meta, cover) {
      const patch = toSongRow(meta);
      if (cover) [patch.cover_key] = await uploadFiles([{ kind: 'cover', file: cover, type: imageType(cover) }]);
      check(await supabase.from('songs').update(patch).eq('id', id).select('id').single());
    },

    async deleteSong(id) {
      await call({ action: 'delete', songId: id });
    },

    async setBandlab(id, url) {
      check(await supabase.rpc('set_bandlab', { song: id, url: url ?? '' }));
    },

    async createPlaylist({ name, shared }) {
      return check(await supabase.from('playlists').insert({ name: name.trim(), shared }).select().single()).id;
    },

    async updatePlaylist(id, { name, shared }) {
      check(await supabase.from('playlists').update({ name: name.trim(), shared }).eq('id', id).select('id').single());
    },

    async deletePlaylist(id) {
      check(await supabase.from('playlists').delete().eq('id', id));
    },

    async addToPlaylist(playlistId, songId) {
      const { error } = await supabase.from('playlist_songs').insert({ playlist_id: playlistId, song_id: songId });
      if (error && error.code !== '23505') throw new Error(error.message); // 23505: already in the playlist
    },

    async removeFromPlaylist(playlistId, songId) {
      const removed = check(
        await supabase.from('playlist_songs').delete().eq('playlist_id', playlistId).eq('song_id', songId).select(),
      );
      if (!removed.length) throw new Error("You can't remove that song.");
    },

    async fileUrls(keys) {
      if (!keys.length) return {};
      return (await call({ action: 'read', keys })).urls;
    },
  };
}
