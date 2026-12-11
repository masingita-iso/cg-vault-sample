import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Cover } from './Cover.jsx';
import { Icon } from './Icon.jsx';
import { spring } from './Press.jsx';
import { useVault } from '../state/VaultContext.jsx';
import { artistById } from '../lib/tags.js';

export function PlaylistMosaic({ playlist, size = '100%' }) {
  const { songsById } = useVault();
  const songs = playlist.items.map((i) => songsById[i.songId]).filter(Boolean).slice(0, 4);
  if (songs.length < 4) {
    return (
      <div className="mosaic single" style={{ width: size }}>
        {songs[0] ? <Cover song={songs[0]} radius={0} /> : <Icon name="playlists" size={36} />}
      </div>
    );
  }
  return (
    <div className="mosaic" style={{ width: size }}>
      {songs.map((s) => (
        <Cover key={s.id} song={s} radius={0} />
      ))}
    </div>
  );
}

export function PlaylistCard({ playlist, index = 0 }) {
  const navigate = useNavigate();
  const { profiles } = useVault();
  const owner = artistById[profiles[playlist.owner]?.artist];
  return (
    <motion.button
      type="button"
      className="pl-card"
      initial={{ opacity: 0, y: 24, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...spring, delay: Math.min(index, 8) * 0.04 }}
      whileTap={{ scale: 0.94 }}
      whileHover={{ y: -4 }}
      onClick={() => navigate(`/playlist/${playlist.id}`)}
    >
      <PlaylistMosaic playlist={playlist} />
      <strong className="ellipsis">{playlist.name}</strong>
      <span className="muted small">
        {playlist.items.length} songs
        {playlist.shared && owner && (
          <>
            {' · '}
            <span style={{ color: owner.color }}>{owner.name}</span>
          </>
        )}
      </span>
    </motion.button>
  );
}
