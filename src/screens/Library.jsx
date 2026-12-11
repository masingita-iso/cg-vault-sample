import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import { useVault } from '../state/VaultContext.jsx';
import { usePlayer } from '../state/PlayerContext.jsx';
import { SongRow } from '../ui/SongRow.jsx';
import { Press, spring } from '../ui/Press.jsx';
import { Icon } from '../ui/Icon.jsx';
import { ARTISTS, STATUSES, artistNames } from '../lib/tags.js';

const SORTS = { new: 'Newest', az: 'A–Z' };

export function Library() {
  const { songs, loading } = useVault();
  const player = usePlayer();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('new');
  const artist = params.get('artist') ?? 'all';
  const status = params.get('status') ?? 'all';

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value === 'all') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = songs.filter(
      (s) =>
        (artist === 'all' || s.artists.includes(artist)) &&
        (status === 'all' || s.status === status) &&
        (!q || `${s.title} ${s.version} ${s.project} ${artistNames(s.artists)}`.toLowerCase().includes(q)),
    );
    return sort === 'az' ? [...out].sort((a, b) => a.title.localeCompare(b.title)) : out;
  }, [songs, artist, status, query, sort]);

  return (
    <div className="screen">
      <header className="top simple">
        <h1>Library</h1>
        <Press className="chip-btn" onClick={() => setSort(sort === 'new' ? 'az' : 'new')}>
          {SORTS[sort]}
        </Press>
      </header>

      <label className="search">
        <Icon name="search" size={18} />
        <input placeholder="Songs, projects, artists" value={query} onChange={(e) => setQuery(e.target.value)} />
        {query && (
          <Press className="icon-btn" aria-label="Clear search" onClick={() => setQuery('')}>
            <Icon name="x" size={16} />
          </Press>
        )}
      </label>

      <LayoutGroup id="artist-tabs">
        <nav className="tabs" aria-label="Artist">
          {[{ id: 'all', name: 'All' }, ...ARTISTS].map((a) => (
            <button
              key={a.id}
              type="button"
              className={`tab ${artist === a.id ? 'on' : ''}`}
              style={{ '--c': a.color ?? 'var(--text)' }}
              onClick={() => setParam('artist', a.id)}
            >
              {a.name}
              {artist === a.id && <motion.span layoutId="tab-line" className="tab-line" transition={spring} />}
            </button>
          ))}
        </nav>
      </LayoutGroup>

      <div className="chips scroll">
        {[{ id: 'all', label: 'Everything', color: 'var(--text)' }, ...STATUSES].map((s) => (
          <Press
            key={s.id}
            className={`chip ${status === s.id ? 'on' : ''}`}
            style={{ '--c': s.color }}
            onClick={() => setParam('status', s.id)}
          >
            {s.label}
          </Press>
        ))}
      </div>

      <div className="list-head">
        <span className="muted small">{list.length} tracks</span>
        <div className="list-head-actions">
          <Press className="btn small glass" disabled={!list.length} onClick={() => player.playList(list, 0, { shuffle: true })}>
            <Icon name="shuffle" size={16} /> Shuffle
          </Press>
          <Press className="btn small primary" disabled={!list.length} onClick={() => player.playList(list, 0, { shuffle: false })}>
            <Icon name="play" size={16} /> Play
          </Press>
        </div>
      </div>

      <motion.div className="list" layout>
        {list.map((s, i) => (
          <SongRow key={s.id} song={s} list={list} index={i} />
        ))}
        {!list.length && !loading && <p className="empty">No tracks match. Try another filter.</p>}
      </motion.div>
      <p className="hint muted small">Tip: swipe a track right to queue it.</p>
    </div>
  );
}
