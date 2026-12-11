import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { useVault } from '../state/VaultContext.jsx';
import { usePlayer } from '../state/PlayerContext.jsx';
import { SongRow } from '../ui/SongRow.jsx';
import { Press, spring } from '../ui/Press.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Avatar } from '../ui/Tags.jsx';
import { artistById, creditOf } from '../lib/tags.js';

const FILTER_LABELS = { all: 'All', solo: 'Solo', collab: 'Collabs', group: 'With ChainGang' };

export function Artist() {
  const { id } = useParams();
  const { songs } = useVault();
  const player = usePlayer();
  const navigate = useNavigate();
  const [credit, setCredit] = useState('all');
  const artist = artistById[id];

  const theirs = useMemo(() => songs.filter((s) => s.artists.includes(id)), [songs, id]);
  const counts = useMemo(() => {
    const c = { solo: 0, collab: 0, group: 0 };
    theirs.forEach((s) => c[creditOf(s.artists)]++);
    return c;
  }, [theirs]);
  const list = credit === 'all' ? theirs : theirs.filter((s) => creditOf(s.artists) === credit);

  if (!artist) return <Navigate to="/" replace />;
  const filters = artist.group ? [] : ['all', 'solo', 'collab', 'group'].filter((c) => c === 'all' || counts[c]);

  return (
    <div className="screen">
      <motion.header
        className="artist-hero"
        style={{ '--c': artist.color }}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={spring}
      >
        <Press className="icon-btn back" aria-label="Back" onClick={() => navigate(-1)}>
          <Icon name="back" />
        </Press>
        <motion.span initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring, delay: 0.08 }}>
          <Avatar artist={artist.id} size={104} />
        </motion.span>
        <span className="eyebrow">{artist.group ? 'The group' : 'Artist'}</span>
        <h1 className="artist-name">{artist.name}</h1>
        <p className="muted">
          {artist.group
            ? `${theirs.length} group tracks`
            : `${theirs.length} tracks · ${counts.solo} solo · ${counts.collab} collab${counts.collab === 1 ? '' : 's'} · ${counts.group} with ChainGang`}
        </p>
        <div className="hero-actions">
          <Press className="btn primary" disabled={!list.length} onClick={() => player.playList(list, 0, { shuffle: false })}>
            <Icon name="play" size={18} /> Play
          </Press>
          <Press className="btn glass" disabled={!list.length} onClick={() => player.playList(list, 0, { shuffle: true })}>
            <Icon name="shuffle" size={18} /> Shuffle
          </Press>
        </div>
      </motion.header>

      {filters.length > 2 && (
        <div className="chips scroll">
          {filters.map((c) => (
            <Press
              key={c}
              className={`chip ${credit === c ? 'on' : ''}`}
              style={{ '--c': artist.color }}
              onClick={() => setCredit(c)}
            >
              {FILTER_LABELS[c]}
            </Press>
          ))}
        </div>
      )}

      <div className="list">
        {list.map((s, i) => (
          <SongRow key={s.id} song={s} list={list} index={i} />
        ))}
        {!list.length && <p className="empty">No tracks yet.</p>}
      </div>
    </div>
  );
}
