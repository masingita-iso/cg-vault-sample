import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { useVault } from '../state/VaultContext.jsx';
import { usePlayer } from '../state/PlayerContext.jsx';
import { useToast } from '../ui/Toast.jsx';
import { Press, spring } from '../ui/Press.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Cover } from '../ui/Cover.jsx';
import { Avatar } from '../ui/Tags.jsx';
import { PlaylistCard } from '../ui/PlaylistCard.jsx';
import { ARTISTS, STATUSES, artistById, artistNames } from '../lib/tags.js';

export function Home() {
  const { me, songs, playlists, signOut, loading } = useVault();
  const player = usePlayer();
  const { confirm } = useToast();
  const navigate = useNavigate();
  const myName = artistById[me.artist]?.name;
  const fresh = songs.slice(0, 12);
  const shared = playlists.filter((p) => p.shared);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Morning' : hour < 18 ? 'Yo' : 'Late night';

  return (
    <div className="screen">
      <header className="top">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="top-logo" />
        <div className="top-text">
          <span className="eyebrow">The Vault</span>
          <h1>
            {greeting}, <span style={{ color: artistById[me.artist]?.color }}>{myName}</span>
          </h1>
        </div>
        <Press
          className="icon-btn"
          aria-label="Sign out"
          onClick={async () => (await confirm({ title: 'Sign out of the Vault?', action: 'Sign out' })) && signOut()}
        >
          <Icon name="logout" size={20} />
        </Press>
      </header>

      <motion.section
        className="hero"
        initial={{ opacity: 0, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={spring}
      >
        <div className="hero-blobs" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className="eyebrow">Main vault</span>
        <h2 className="hero-title">ChainGang</h2>
        <p className="hero-sub">
          {songs.length} tracks · {ARTISTS.length - 1} artists
        </p>
        <div className="hero-actions">
          <Press
            className="btn primary"
            disabled={!songs.length}
            onClick={() => player.playList(songs, Math.floor(Math.random() * songs.length), { shuffle: true })}
          >
            <Icon name="shuffle" size={18} /> Shuffle the Vault
          </Press>
          <Press className="btn glass" onClick={() => navigate('/artist/chaingang')}>
            Group tracks
          </Press>
        </div>
      </motion.section>

      <section>
        <h3 className="section-title">Artists</h3>
        <div className="rail artists-rail">
          {ARTISTS.map((a, i) => {
            const count = songs.filter((s) => s.artists.includes(a.id)).length;
            return (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ ...spring, delay: 0.05 * i }}
              >
                <Link to={`/artist/${a.id}`} className="artist-tile">
                  <motion.span whileTap={{ scale: 0.85 }} whileHover={{ scale: 1.08, rotate: -4 }} transition={spring}>
                    <Avatar artist={a.id} size={68} />
                  </motion.span>
                  <strong>{a.name}</strong>
                  <span className="muted small">{count} tracks</span>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      <section>
        <div className="section-head">
          <h3 className="section-title">Fresh in the Vault</h3>
          <Link to="/library" className="see-all">
            See all
          </Link>
        </div>
        {!fresh.length && !loading && <p className="muted">Nothing here yet. Tap + to add the first track.</p>}
        <div className="rail">
          {fresh.map((s, i) => (
            <motion.button
              key={s.id}
              type="button"
              className="fresh-card"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ ...spring, delay: 0.04 * i }}
              whileTap={{ scale: 0.92 }}
              whileHover={{ y: -6 }}
              onClick={() => player.playList(fresh, i)}
            >
              <span className="fresh-cover">
                <Cover song={s} size={148} radius={20} />
                <span className="fresh-play">
                  <Icon name="play" size={18} />
                </span>
              </span>
              <strong className="ellipsis">{s.title}</strong>
              <span className="muted small ellipsis">{artistNames(s.artists)}</span>
            </motion.button>
          ))}
        </div>
      </section>

      <section>
        <div className="section-head">
          <h3 className="section-title">Shared playlists</h3>
          <Link to="/playlists" className="see-all">
            All playlists
          </Link>
        </div>
        {!shared.length && <p className="muted">No shared playlists yet. Make one for the whole Gang.</p>}
        <div className="pl-grid">
          {shared.slice(0, 6).map((p, i) => (
            <PlaylistCard key={p.id} playlist={p} index={i} />
          ))}
        </div>
      </section>

      <section>
        <h3 className="section-title">Browse</h3>
        <div className="status-grid">
          {STATUSES.map((s, i) => (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: 0.04 * i }}
            >
              <Link to={`/library?status=${s.id}`} className="status-tile" style={{ '--c': s.color }}>
                <motion.span whileTap={{ scale: 0.94 }} transition={spring} className="status-tile-inner">
                  <strong>{s.label}</strong>
                  <span>{songs.filter((x) => x.status === s.id).length}</span>
                </motion.span>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
