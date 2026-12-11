import { motion } from 'motion/react';
import { useVault } from '../state/VaultContext.jsx';
import { useSheets } from '../ui/Sheets.jsx';
import { PlaylistCard } from '../ui/PlaylistCard.jsx';
import { Icon } from '../ui/Icon.jsx';
import { spring } from '../ui/Press.jsx';

function NewCard({ shared }) {
  const sheets = useSheets();
  return (
    <motion.button
      type="button"
      className="pl-card new"
      whileTap={{ scale: 0.92 }}
      whileHover={{ y: -4 }}
      transition={spring}
      onClick={() => sheets.open('playlist', { shared })}
    >
      <span className="mosaic single new">
        <Icon name="plus" size={34} />
      </span>
      <strong>New playlist</strong>
      <span className="muted small">{shared ? 'For the whole Gang' : 'Just for you'}</span>
    </motion.button>
  );
}

export function Playlists() {
  const { playlists, me } = useVault();
  const shared = playlists.filter((p) => p.shared);
  const mine = playlists.filter((p) => !p.shared && p.owner === me.id);

  return (
    <div className="screen">
      <header className="top simple">
        <h1>Playlists</h1>
      </header>

      <section>
        <h3 className="section-title">
          <Icon name="users" size={18} /> Shared with the Gang
        </h3>
        <p className="muted small section-note">Everyone can play these and add songs.</p>
        <div className="pl-grid">
          {shared.map((p, i) => (
            <PlaylistCard key={p.id} playlist={p} index={i} />
          ))}
          <NewCard shared />
        </div>
      </section>

      <section>
        <h3 className="section-title">
          <Icon name="lock" size={18} /> Only you
        </h3>
        <div className="pl-grid">
          {mine.map((p, i) => (
            <PlaylistCard key={p.id} playlist={p} index={i} />
          ))}
          <NewCard shared={false} />
        </div>
      </section>
    </div>
  );
}
