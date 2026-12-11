import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { SongSheet } from '../sheets/SongSheet.jsx';
import { UploadSheet } from '../sheets/UploadSheet.jsx';
import { PlaylistFormSheet } from '../sheets/PlaylistFormSheet.jsx';
import { AddToPlaylistSheet } from '../sheets/AddToPlaylistSheet.jsx';

const kinds = { song: SongSheet, upload: UploadSheet, playlist: PlaylistFormSheet, addTo: AddToPlaylistSheet };

const SheetsContext = createContext(null);
export const useSheets = () => useContext(SheetsContext);

/** One sheet at a time. open('song', { songId }) replaces whatever is open. */
export function SheetsProvider({ children }) {
  const [sheet, setSheet] = useState(null);
  const close = useCallback(() => setSheet(null), []);
  const open = useCallback((kind, props = {}) => setSheet({ kind, props, key: `${kind}-${Date.now()}` }), []);
  const value = useMemo(() => ({ open, close }), [open, close]);
  const Component = sheet && kinds[sheet.kind];
  return (
    <SheetsContext.Provider value={value}>
      {children}
      <AnimatePresence>{Component && <Component key={sheet.key} {...sheet.props} onClose={close} />}</AnimatePresence>
    </SheetsContext.Provider>
  );
}
