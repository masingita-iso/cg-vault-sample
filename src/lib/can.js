// Permission rules, shared by the UI and the demo backend.
// The real enforcement is row-level security in supabase/schema.sql; keep both in step.

export const canEditSong = (me, song) => !!me && (song.uploadedBy === me.id || me.isAdmin);

export const canManagePlaylist = (me, playlist) =>
  !!me && (playlist.owner === me.id || (me.isAdmin && playlist.shared));

export const canAddToPlaylist = (me, playlist) => !!me && (playlist.owner === me.id || playlist.shared);

export const canRemoveItem = (me, playlist, item) =>
  !!me && (item.addedBy === me.id || playlist.owner === me.id || (me.isAdmin && playlist.shared));

export const canSeePlaylist = (me, playlist) => !!me && (playlist.owner === me.id || playlist.shared);
