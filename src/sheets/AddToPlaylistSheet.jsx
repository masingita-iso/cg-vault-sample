import { useState } from 'react';
import { motion } from 'motion/react';
import { Sheet } from '../ui/Sheet.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Press } from '../ui/Press.jsx';
import { useVault } from '../state/VaultContext.jsx';
import { useSheets } from '../ui/Sheets.jsx';
import { useToast } from '../ui/Toast.jsx';
import { canAddToPlaylist, canRemoveItem } from '../lib/can.js';

export function AddToPlaylistSheet({ songId, onClose }) {
  const { playlists, songsById, me, act } = useVault();
  const sheets = useSheets();
  const { toast } = useToast();
  const [busy, setBusy] = useState(null);
  const song = songsById[songId];
  const options = playlists.filter((p) => canAddToPlaylist(me, p));

  const toggle = async (p) => {
    const item = p.items.find((i) => i.songId === songId);
    if (item && !canRemoveItem(me, p, item)) {
      toast(`Already in ${p.name}`);
      return;
    }
    setBusy(p.id);
    try {
      await act((b) => (item ? b.removeFromPlaylist(p.id, songId) : b.addToPlaylist(p.id, songId)));
      toast(item ? `Removed from ${p.name}` : `Added to ${p.name}`);
      if (!item) navigator.vibrate?.(10);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet onClose={onClose} title={`Add "${song?.title ?? ''}" to…`}>
      <Press className="pl-option new" scale={0.97} onClick={() => sheets.open('playlist', { addSongId: songId })}>
        <span className="pl-icon">
          <Icon name="plus" />
        </span>
        <strong>New playlist</strong>
      </Press>
      {options.map((p) => {
        const has = p.items.some((i) => i.songId === songId);
        return (
          <Press key={p.id} className="pl-option" scale={0.97} disabled={busy === p.id} onClick={() => toggle(p)}>
            <span className="pl-icon">
              <Icon name={p.shared ? 'users' : 'lock'} size={18} />
            </span>
            <span className="pl-name">
              <strong>{p.name}</strong>
              <span className="muted small">
                {p.items.length} songs{p.shared ? ' · shared' : ''}
              </span>
            </span>
            <motion.span
              className={`tick ${has ? 'on' : ''}`}
              animate={{ scale: has ? [1, 1.35, 1] : 1 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            >
              {has && <Icon name="check" size={16} stroke={3} />}
            </motion.span>
          </Press>
        );
      })}
    </Sheet>
  );
}
