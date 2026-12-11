import { useEffect, useState } from 'react';
import { Sheet } from '../ui/Sheet.jsx';
import { Cover } from '../ui/Cover.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Press } from '../ui/Press.jsx';
import { ArtistLinks, CreditPill, StatusPill } from '../ui/Tags.jsx';
import { useVault } from '../state/VaultContext.jsx';
import { usePlayer } from '../state/PlayerContext.jsx';
import { useSheets } from '../ui/Sheets.jsx';
import { useToast } from '../ui/Toast.jsx';
import { canEditSong } from '../lib/can.js';
import { artistById, formatTime, isBandlabUrl } from '../lib/tags.js';

export function SongSheet({ songId, onClose }) {
  const { songsById, songs, me, act, uploaderArtist } = useVault();
  const player = usePlayer();
  const sheets = useSheets();
  const { toast, confirm } = useToast();
  const song = songsById[songId];
  const [editingLink, setEditingLink] = useState(false);
  const [link, setLink] = useState(song?.bandlabUrl ?? '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!song) onClose();
  }, [song, onClose]);
  if (!song) return null;

  const root = song.parentId ?? song.id;
  const versions = songs.filter((s) => s.id !== song.id && (s.id === root || s.parentId === root));
  const uploader = artistById[uploaderArtist(song)];
  const linkValid = !link.trim() || isBandlabUrl(link);

  const run = async (fn, message) => {
    setBusy(true);
    try {
      await act(fn);
      if (message) toast(message);
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveLink = async (value) => {
    if (await run((b) => b.setBandlab(song.id, value), value ? 'BandLab link saved' : 'BandLab link removed')) {
      setEditingLink(false);
      setLink(value);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: `Delete "${song.title}"?`,
      body: 'The song and its files are removed from the Vault for everyone. This cannot be undone.',
      action: 'Delete',
      danger: true,
    });
    if (ok && (await run((b) => b.deleteSong(song.id), 'Song deleted'))) onClose();
  };

  return (
    <Sheet onClose={onClose} title="Song details">
      <div className="song-head">
        <Cover song={song} size={132} radius={22} className="song-head-cover" />
        <div>
          <h3 className="song-title">
            {song.title}
            {song.version && <span className="version"> · {song.version}</span>}
          </h3>
          <ArtistLinks artists={song.artists} onNavigate={onClose} />
          <div className="pill-row">
            <StatusPill status={song.status} />
            <CreditPill artists={song.artists} />
            {song.project && <span className="pill">{song.project}</span>}
          </div>
          <p className="muted small">
            {uploader ? `Added by ${uploader.name}` : 'Added'} · {new Date(song.createdAt).toLocaleDateString()} ·{' '}
            {formatTime(song.duration)}
          </p>
        </div>
      </div>

      <div className="action-grid">
        <Press className="action" onClick={() => { player.playList([song], 0); onClose(); }}>
          <Icon name="play" />
          Play
        </Press>
        <Press className="action" onClick={() => { player.playNext(song); toast('Plays next'); }}>
          <Icon name="next" />
          Play next
        </Press>
        <Press className="action" onClick={() => { player.enqueue(song); toast('Added to queue'); }}>
          <Icon name="queue" />
          Queue
        </Press>
        <Press className="action" onClick={() => sheets.open('addTo', { songId: song.id })}>
          <Icon name="playlists" />
          Playlist
        </Press>
      </div>

      <section className="bandlab">
        <div className="bandlab-head">
          <span className="bandlab-logo">BandLab</span>
          {song.bandlabUrl && !editingLink && (
            <Press className="icon-btn" aria-label="Edit BandLab link" onClick={() => setEditingLink(true)}>
              <Icon name="edit" size={16} />
            </Press>
          )}
        </div>
        {!editingLink && song.bandlabUrl && (
          <a className="btn bandlab-open" href={song.bandlabUrl} target="_blank" rel="noopener noreferrer">
            <Icon name="link" size={18} /> Open project in BandLab
          </a>
        )}
        {!editingLink && !song.bandlabUrl && (
          <Press className="btn ghost wide" onClick={() => setEditingLink(true)}>
            <Icon name="plus" size={18} /> Add BandLab link
          </Press>
        )}
        {editingLink && (
          <form
            className="link-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (linkValid) saveLink(link.trim());
            }}
          >
            <input
              className={`input ${linkValid ? '' : 'invalid'}`}
              type="url"
              inputMode="url"
              placeholder="https://www.bandlab.com/..."
              value={link}
              onChange={(e) => setLink(e.target.value)}
              autoFocus
            />
            {!linkValid && <p className="error small">Paste a link that starts with https://www.bandlab.com</p>}
            <div className="row-actions">
              {song.bandlabUrl && (
                <Press className="btn ghost" disabled={busy} onClick={() => saveLink('')}>
                  Remove
                </Press>
              )}
              <Press className="btn ghost" onClick={() => { setEditingLink(false); setLink(song.bandlabUrl); }}>
                Cancel
              </Press>
              <Press className="btn primary" type="submit" disabled={busy || !linkValid || !link.trim()}>
                Save
              </Press>
            </div>
          </form>
        )}
      </section>

      {versions.length > 0 && (
        <section>
          <h4 className="section-label">
            <Icon name="versions" size={16} /> Other versions
          </h4>
          <div className="version-list">
            {versions.map((v) => (
              <Press key={v.id} className="version-item" scale={0.97} onClick={() => sheets.open('song', { songId: v.id })}>
                <Cover song={v} size={40} radius={10} />
                <span>
                  <strong>{v.version || 'Original'}</strong>
                  <span className="muted small"> · {new Date(v.createdAt).toLocaleDateString()}</span>
                </span>
              </Press>
            ))}
          </div>
        </section>
      )}

      {canEditSong(me, song) && (
        <div className="row-actions spread">
          <Press className="btn ghost" onClick={() => sheets.open('upload', { songId: song.id })}>
            <Icon name="edit" size={18} /> Edit
          </Press>
          <Press className="btn danger-ghost" disabled={busy} onClick={remove}>
            <Icon name="trash" size={18} /> Delete
          </Press>
        </div>
      )}
    </Sheet>
  );
}
