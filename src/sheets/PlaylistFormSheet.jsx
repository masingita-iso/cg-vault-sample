import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Sheet } from '../ui/Sheet.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Press, spring } from '../ui/Press.jsx';
import { useVault } from '../state/VaultContext.jsx';
import { useToast } from '../ui/Toast.jsx';

/** Create a playlist (optionally adding a song to it), or rename / reshare one. */
export function PlaylistFormSheet({ playlistId, addSongId, shared: sharedByDefault = false, onClose }) {
  const { playlists, act } = useVault();
  const { toast } = useToast();
  const navigate = useNavigate();
  const existing = playlists.find((p) => p.id === playlistId);
  const [name, setName] = useState(existing?.name ?? '');
  const [shared, setShared] = useState(existing?.shared ?? sharedByDefault);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      if (existing) {
        await act((b) => b.updatePlaylist(existing.id, { name, shared }));
        toast('Playlist saved');
        onClose();
      } else {
        const id = await act(async (b) => {
          const newId = await b.createPlaylist({ name, shared });
          if (addSongId) await b.addToPlaylist(newId, addSongId);
          return newId;
        });
        toast(addSongId ? `Added to ${name.trim()}` : `${name.trim()} created`);
        onClose();
        if (!addSongId) navigate(`/playlist/${id}`);
      }
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  };

  return (
    <Sheet onClose={onClose} title={existing ? 'Edit playlist' : 'New playlist'}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span>Name</span>
          <input
            className="input big"
            value={name}
            maxLength={60}
            placeholder="Trap Beats"
            autoFocus
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <Press
          className={`toggle-card ${shared ? 'on' : ''}`}
          scale={0.97}
          role="switch"
          aria-checked={shared}
          onClick={() => setShared(!shared)}
        >
          <Icon name={shared ? 'users' : 'lock'} size={22} />
          <span>
            <strong>{shared ? 'Shared with the Gang' : 'Just for me'}</strong>
            <span className="muted small">
              {shared ? 'All 5 can see it, play it and add songs.' : 'Only you can see this playlist.'}
            </span>
          </span>
          <span className="switch">
            <motion.span layout transition={spring} />
          </span>
        </Press>
        <Press className="btn primary big" type="submit" disabled={!name.trim() || busy} scale={0.96}>
          {existing ? 'Save' : 'Create playlist'}
        </Press>
      </form>
    </Sheet>
  );
}
