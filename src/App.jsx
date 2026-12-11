import { useEffect } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { VaultProvider, useVault } from './state/VaultContext.jsx';
import { PlayerProvider, usePlayer } from './state/PlayerContext.jsx';
import { ToastProvider } from './ui/Toast.jsx';
import { SheetsProvider, useSheets } from './ui/Sheets.jsx';
import { Icon } from './ui/Icon.jsx';
import { spring } from './ui/Press.jsx';
import { Login, SetPassword } from './screens/Login.jsx';
import { Home } from './screens/Home.jsx';
import { Library } from './screens/Library.jsx';
import { Artist } from './screens/Artist.jsx';
import { Playlists } from './screens/Playlists.jsx';
import { Playlist } from './screens/Playlist.jsx';
import { MiniPlayer } from './player/MiniPlayer.jsx';
import { FullPlayer } from './player/FullPlayer.jsx';

const NAV = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/library', label: 'Library', icon: 'library' },
  { upload: true, label: 'Add', icon: 'plus' },
  { to: '/playlists', label: 'Playlists', icon: 'playlists' },
];

function Nav() {
  const sheets = useSheets();
  return (
    <LayoutGroup id="nav">
      <nav className="nav" aria-label="Main">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Chain Gang" className="nav-logo" />
        {NAV.map((item) =>
          item.upload ? (
            <motion.button
              key="upload"
              type="button"
              className="nav-upload"
              aria-label="Add a song"
              whileTap={{ scale: 0.82, rotate: 90 }}
              whileHover={{ scale: 1.08 }}
              transition={spring}
              onClick={() => sheets.open('upload')}
            >
              <Icon name="plus" size={26} stroke={2.6} />
              <span className="nav-upload-label">Add song</span>
            </motion.button>
          ) : (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className="nav-link">
              {({ isActive }) => (
                <motion.span className="nav-inner" whileTap={{ scale: 0.85 }} transition={spring}>
                  {isActive && <motion.span layoutId="nav-bubble" className="nav-bubble" transition={spring} />}
                  <Icon name={item.icon} size={22} />
                  <span className="nav-label">{item.label}</span>
                </motion.span>
              )}
            </NavLink>
          ),
        )}
      </nav>
    </LayoutGroup>
  );
}

function Pages() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.18 }}
      >
        <Routes location={location}>
          <Route path="/" element={<Home />} />
          <Route path="/library" element={<Library />} />
          <Route path="/artist/:id" element={<Artist />} />
          <Route path="/playlists" element={<Playlists />} />
          <Route path="/playlist/:id" element={<Playlist />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

function Shell() {
  const player = usePlayer();
  const { error } = useVault();

  // Space toggles play/pause when not typing.
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space' || e.target.closest('input, textarea, select, button, [role="slider"]')) return;
      e.preventDefault();
      player.toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [player]);

  useEffect(() => {
    document.body.style.overflow = player.expanded ? 'hidden' : '';
  }, [player.expanded]);

  return (
    <div className={`app ${player.current ? 'has-player' : ''}`}>
      <Nav />
      <main className="main">
        {error && <p className="error banner">{error}</p>}
        <Pages />
      </main>
      <MiniPlayer />
      <AnimatePresence>{player.expanded && <FullPlayer key="full" />}</AnimatePresence>
    </div>
  );
}

function Gate() {
  const { me, needsPassword } = useVault();
  if (me === undefined) {
    return (
      <div className="splash">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Chain Gang" />
      </div>
    );
  }
  if (!me) return <Login />;
  if (needsPassword) return <SetPassword />;
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <PlayerProvider>
        <SheetsProvider>
          <Shell />
        </SheetsProvider>
      </PlayerProvider>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <VaultProvider>
        <Gate />
      </VaultProvider>
    </ToastProvider>
  );
}
