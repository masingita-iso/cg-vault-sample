import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { backend } from '../lib/backend.js';

const VaultContext = createContext(null);
export const useVault = () => useContext(VaultContext);

export function VaultProvider({ children }) {
  const [me, setMe] = useState(undefined); // undefined = checking, null = signed out
  const [data, setData] = useState({ profiles: {}, songs: [], playlists: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [needsPassword, setNeedsPassword] = useState(backend.needsPassword);

  const refresh = useCallback(async () => {
    try {
      setData(await backend.load());
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    backend
      .currentUser()
      .then((user) => {
        setMe(user);
        setNeedsPassword(backend.needsPassword);
      })
      .catch((e) => {
        setError(e.message);
        setMe(null);
      });
    return backend.onSignedOut(() => setMe(null));
  }, []);

  useEffect(() => {
    if (!me) return;
    setLoading(true);
    refresh().finally(() => setLoading(false));
  }, [me, refresh]);

  const value = useMemo(() => {
    const songsById = Object.fromEntries(data.songs.map((s) => [s.id, s]));
    const uploaderArtist = (song) => data.profiles[song.uploadedBy]?.artist;
    /** Runs a backend call, then reloads everything. */
    const act = async (fn) => {
      const result = await fn(backend);
      await refresh();
      return result;
    };
    return {
      me,
      mode: backend.mode,
      ...data,
      songsById,
      uploaderArtist,
      loading,
      error,
      refresh,
      act,
      signIn: async (credentials) => setMe(await backend.signIn(credentials)),
      needsPassword,
      setPassword: async (password) => {
        await backend.setPassword(password);
        setNeedsPassword(false);
      },
      sendPasswordReset: (email) => backend.sendPasswordReset(email),
      signOut: async () => {
        await backend.signOut();
        setMe(null);
        setData({ profiles: {}, songs: [], playlists: [] });
      },
    };
  }, [me, data, loading, error, refresh, needsPassword]);

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}
