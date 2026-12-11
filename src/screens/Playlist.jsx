import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { useVault } from '../state/VaultContext.jsx';
import { usePlayer } from '../state/PlayerContext.jsx';
import { useSheets } from '../ui/Sheets.jsx';
import { useToast } from '../ui/Toast.jsx';
import { SongRow } from '../ui/SongRow.jsx';
import { PlaylistMosaic } from '../ui/PlaylistCard.jsx';
import { Press, spring } from '../ui/Press.jsx';
import { Icon } from '../ui/Icon.jsx';
import { canManagePlaylist, canRemoveItem } from '../lib/can.js';
import { artistById } from '../lib/tags.js';

export function Playlist() {
  const { id } = useParams();
  const { playlists, songsById, profiles, me, act, loading } = useVault();
  const player = usePlayer();
  const sheets = useSheets();
  const { toast, confirm } = useToast();
  const navigate = useNavigate();
  const playlist = playlists.find((p) => p.id === id);

  if (!playlist) return loading ? null : <Navigate to="/playlists" replace />;

  const items = playlist.items.filter((i) => songsById[i.songId]);
  const list = items.map((i) => songsById[i.songId]);
  const owner = artistById[profiles[playlist.owner]?.artist];
  const manage = canManagePlaylist(me, playlist);

  const remove = async (item) => {
    try {
      await act((b) => b.removeFromPlaylist(playlist.id, item.songId));
      toast('Removed');
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const destroy = async () => {
    const ok = await confirm({
      title: `Delete "${playlist.name}"?`,
      body: playlist.shared ? 'It disappears for the whole Gang. The songs stay in the Vault.' : 'The songs stay in the Vault.',
      action: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await act((b) => b.deletePlaylist(playlist.id));
      toast('Playlist deleted');
      navigate('/playlists', { replace: true });
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="screen">
      <motion.header className="pl-hero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
        <Press className="icon-btn back" aria-label="Back" onClick={() => navigate(-1)}>
          <Icon name="back" />
        </Press>
        <motion.div
          className="pl-hero-art"
          initial={{ scale: 0.7, rotate: -6 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ ...spring, delay: 0.05 }}
          whileTap={{ scale: 0.95, rotate: 2 }}
        >
          <PlaylistMosaic playlist={playlist} />
        </motion.div>
        <div className="pl-hero-text">
          <span className="eyebrow">
            <Icon name={playlist.shared ? 'users' : 'lock'} size={14} /> {playlist.shared ? 'Shared playlist' : 'Private playlist'}
          </span>
          <h1>{playlist.name}</h1>
          <p className="muted small">
            {owner && (
              <>
                by <span style={{ color: owner.color }}>{owner.name}</span> ·{' '}
              </>
            )}
            {list.length} songs
          </p>
          <div className="hero-actions">
            <Press className="btn primary" disabled={!list.length} onClick={() => player.playList(list, 0, { shuffle: false })}>
              <Icon name="play" size={18} /> Play
            </Press>
            <Press className="btn glass" disabled={!list.length} onClick={() => player.playList(list, 0, { shuffle: true })}>
              <Icon name="shuffle" size={18} />
            </Press>
            {manage && (
              <>
                <Press className="icon-btn" aria-label="Edit playlist" onClick={() => sheets.open('playlist', { playlistId: playlist.id })}>
                  <Icon name="edit" size={18} />
                </Press>
                <Press className="icon-btn" aria-label="Delete playlist" onClick={destroy}>
                  <Icon name="trash" size={18} />
                </Press>
              </>
            )}
          </div>
        </div>
      </motion.header>

      <div className="list">
        {items.map((item, i) => {
          const adder = artistById[profiles[item.addedBy]?.artist];
          return (
            <SongRow
              key={item.songId}
              song={songsById[item.songId]}
              list={list}
              index={i}
              extra={
                <>
                  {playlist.shared && adder && (
                    <span className="added-by" style={{ '--c': adder.color }} title={`Added by ${adder.name}`}>
                      {adder.name}
                    </span>
                  )}
                  {canRemoveItem(me, playlist, item) && (
                    <Press
                      className="icon-btn"
                      aria-label="Remove from playlist"
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(item);
                      }}
                    >
                      <Icon name="x" size={16} />
                    </Press>
                  )}
                </>
              }
            />
          );
        })}
        {!items.length && (
          <p className="empty">Empty for now. Open any song's details and tap Playlist to add it here.</p>
        )}
      </div>
    </div>
  );
}
