// Demo backend: everything lives in this browser (localStorage + IndexedDB).
// Used when no Supabase keys are configured. Same interface as supabaseBackend.
import { MEMBERS } from './tags.js';
import { canAddToPlaylist, canEditSong, canManagePlaylist, canRemoveItem, canSeePlaylist } from './can.js';
import { buildDemo } from './demoSeed.js';

const STATE_KEY = 'vault-demo-state-v1';
const SESSION_KEY = 'vault-demo-session';
const profileId = (artist) => `demo-${artist}`;
const profiles = Object.fromEntries(MEMBERS.map((m) => [profileId(m.id), { artist: m.id, isAdmin: m.id === 'masi' }]));

function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('vault-demo', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function store(mode, run) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', mode);
    const result = run(tx.objectStore('files'));
    tx.oncomplete = () => resolve(result.result);
    tx.onerror = () => reject(tx.error);
  });
}
const putBlob = (key, blob) => store('readwrite', (s) => s.put(blob, key));
const getBlob = (key) => store('readonly', (s) => s.get(key));
const deleteBlob = (key) => store('readwrite', (s) => s.delete(key));

const read = () => JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null');
const write = (state) => localStorage.setItem(STATE_KEY, JSON.stringify(state));
const urlCache = {};

export function createLocalBackend() {
  let me = null;
  const fail = (message) => {
    throw new Error(message);
  };

  async function ensureSeeded() {
    if (read()) return;
    const { songs, playlists, files } = await buildDemo(profileId);
    await Promise.all(Object.entries(files).map(([key, blob]) => putBlob(key, blob)));
    write({ songs, playlists });
  }

  function mutate(fn) {
    const state = read();
    const result = fn(state);
    write(state);
    return result;
  }

  const findPlaylist = (state, id) => {
    const playlist = state.playlists.find((p) => p.id === id);
    if (!playlist || !canSeePlaylist(me, playlist)) fail('Playlist not found.');
    return playlist;
  };

  const meta = (m) => ({
    title: m.title.trim(),
    artists: m.artists,
    status: m.status,
    version: m.version?.trim() ?? '',
    project: m.project?.trim() ?? '',
    parentId: m.parentId || null,
  });

  return {
    mode: 'local',

    async currentUser() {
      const artist = localStorage.getItem(SESSION_KEY);
      if (!artist) return null;
      await ensureSeeded();
      me = { id: profileId(artist), artist, isAdmin: artist === 'masi' };
      return me;
    },

    onSignedOut() {
      return () => {};
    },

    needsPassword: false,

    async signIn({ artist }) {
      localStorage.setItem(SESSION_KEY, artist);
      return this.currentUser();
    },

    async signOut() {
      localStorage.removeItem(SESSION_KEY);
      me = null;
    },

    async load() {
      const state = read();
      return { profiles, songs: state.songs, playlists: state.playlists.filter((p) => canSeePlaylist(me, p)) };
    },

    async uploadSong({ audio, cover, meta: m, onProgress }) {
      const id = `song-${crypto.randomUUID()}`;
      const audioKey = `audio/${id}`;
      const coverKey = cover ? `covers/${id}` : null;
      await putBlob(audioKey, audio);
      if (cover) await putBlob(coverKey, cover);
      onProgress?.(1);
      mutate((s) =>
        s.songs.unshift({
          id,
          ...meta(m),
          bandlabUrl: m.bandlabUrl?.trim() ?? '',
          audioKey,
          coverKey,
          duration: m.duration ?? null,
          uploadedBy: me.id,
          createdAt: new Date().toISOString(),
        }),
      );
      return id;
    },

    async updateSong(id, m, cover) {
      const song = read().songs.find((s) => s.id === id);
      if (!song || !canEditSong(me, song)) fail("You can't edit that song.");
      let coverKey = song.coverKey;
      if (cover) {
        coverKey = `covers/${id}-${Date.now()}`;
        await putBlob(coverKey, cover);
      }
      mutate((s) => Object.assign(s.songs.find((x) => x.id === id), meta(m), { coverKey }));
    },

    async deleteSong(id) {
      const song = read().songs.find((s) => s.id === id);
      if (!song || !canEditSong(me, song)) fail("You can't delete that song.");
      mutate((s) => {
        s.songs = s.songs.filter((x) => x.id !== id).map((x) => (x.parentId === id ? { ...x, parentId: null } : x));
        s.playlists.forEach((p) => (p.items = p.items.filter((i) => i.songId !== id)));
      });
      await deleteBlob(song.audioKey);
      if (song.coverKey) await deleteBlob(song.coverKey);
    },

    async setBandlab(id, url) {
      mutate((s) => (s.songs.find((x) => x.id === id).bandlabUrl = url?.trim() ?? ''));
    },

    async createPlaylist({ name, shared }) {
      const id = `pl-${crypto.randomUUID()}`;
      mutate((s) => s.playlists.push({ id, name: name.trim(), owner: me.id, shared, createdAt: new Date().toISOString(), items: [] }));
      return id;
    },

    async updatePlaylist(id, { name, shared }) {
      mutate((s) => {
        const p = findPlaylist(s, id);
        if (!canManagePlaylist(me, p)) fail("You can't edit this playlist.");
        Object.assign(p, { name: name.trim(), shared });
      });
    },

    async deletePlaylist(id) {
      mutate((s) => {
        if (!canManagePlaylist(me, findPlaylist(s, id))) fail("You can't delete this playlist.");
        s.playlists = s.playlists.filter((p) => p.id !== id);
      });
    },

    async addToPlaylist(playlistId, songId) {
      mutate((s) => {
        const p = findPlaylist(s, playlistId);
        if (!canAddToPlaylist(me, p)) fail("You can't add to this playlist.");
        if (!p.items.some((i) => i.songId === songId)) {
          p.items.push({ songId, addedBy: me.id, addedAt: new Date().toISOString() });
        }
      });
    },

    async removeFromPlaylist(playlistId, songId) {
      mutate((s) => {
        const p = findPlaylist(s, playlistId);
        const item = p.items.find((i) => i.songId === songId);
        if (!item || !canRemoveItem(me, p, item)) fail("You can't remove that song.");
        p.items = p.items.filter((i) => i !== item);
      });
    },

    async fileUrls(keys) {
      const urls = {};
      for (const key of keys) {
        if (!urlCache[key]) {
          const blob = await getBlob(key);
          if (blob) urlCache[key] = URL.createObjectURL(blob);
        }
        if (urlCache[key]) urls[key] = urlCache[key];
      }
      return urls;
    },
  };
}
