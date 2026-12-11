import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useVault } from './VaultContext.jsx';
import { fileUrl } from './fileUrls.js';
import { artistNames } from '../lib/tags.js';

const PlayerContext = createContext(null);
export const usePlayer = () => useContext(PlayerContext);

const shuffled = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const initial = { queue: [], original: [], index: 0, shuffle: false, repeat: 'off', nonce: 0, expanded: false };

function reducer(s, a) {
  const current = s.queue[s.index];
  switch (a.type) {
    case 'playList': {
      const ids = a.ids;
      const start = Math.max(0, Math.min(a.start ?? 0, ids.length - 1));
      const shuffle = a.shuffle ?? s.shuffle;
      const queue = shuffle ? [ids[start], ...shuffled(ids.filter((_, i) => i !== start))] : ids;
      return { ...s, queue, original: ids, index: shuffle ? 0 : start, shuffle, nonce: s.nonce + 1 };
    }
    case 'next':
      if (s.index < s.queue.length - 1) return { ...s, index: s.index + 1, nonce: s.nonce + 1 };
      if (s.repeat === 'all' && s.queue.length) return { ...s, index: 0, nonce: s.nonce + 1 };
      return s;
    case 'prev':
      if (s.index > 0) return { ...s, index: s.index - 1, nonce: s.nonce + 1 };
      if (s.repeat === 'all' && s.queue.length) return { ...s, index: s.queue.length - 1, nonce: s.nonce + 1 };
      return { ...s, nonce: s.nonce + 1 };
    case 'jump':
      return { ...s, index: a.index, nonce: s.nonce + 1 };
    case 'enqueue':
      if (!s.queue.length) return { ...s, queue: [a.id], original: [a.id], index: 0, nonce: s.nonce + 1 };
      return { ...s, queue: [...s.queue, a.id], original: [...s.original, a.id] };
    case 'playNext': {
      if (!s.queue.length) return { ...s, queue: [a.id], original: [a.id], index: 0, nonce: s.nonce + 1 };
      const queue = [...s.queue];
      queue.splice(s.index + 1, 0, a.id);
      return { ...s, queue, original: [...s.original, a.id] };
    }
    case 'removeAt': {
      if (a.index === s.index) return s;
      const queue = s.queue.filter((_, i) => i !== a.index);
      return { ...s, queue, index: a.index < s.index ? s.index - 1 : s.index };
    }
    case 'toggleShuffle': {
      if (!s.queue.length) return { ...s, shuffle: !s.shuffle };
      if (!s.shuffle) {
        const rest = shuffled(s.queue.filter((_, i) => i !== s.index));
        return { ...s, shuffle: true, original: s.queue, queue: [current, ...rest], index: 0 };
      }
      const extra = s.queue.filter((id) => !s.original.includes(id));
      const queue = [...s.original, ...extra];
      return { ...s, shuffle: false, queue, index: Math.max(0, queue.indexOf(current)) };
    }
    case 'cycleRepeat':
      return { ...s, repeat: { off: 'all', all: 'one', one: 'off' }[s.repeat] };
    case 'expand':
      return { ...s, expanded: a.value };
    case 'prune': {
      // Drop songs that were deleted from the library.
      const keep = (id) => a.known.has(id);
      if (s.queue.every(keep)) return s;
      const queue = s.queue.filter(keep);
      const index = Math.max(0, queue.indexOf(current));
      return { ...s, queue, original: s.original.filter(keep), index, nonce: current && !keep(current) ? s.nonce + 1 : s.nonce };
    }
    default:
      return s;
  }
}

const isIOS = typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export function PlayerProvider({ children }) {
  const { songsById, mode } = useVault();
  const [state, dispatch] = useReducer(reducer, initial);
  const [playing, setPlaying] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const audioRef = useRef(null);
  if (!audioRef.current) {
    audioRef.current = new Audio();
    audioRef.current.preload = 'auto';
    if (mode === 'supabase') audioRef.current.crossOrigin = 'anonymous'; // R2 CORS, needed for the visualiser
  }
  const audio = audioRef.current;
  const wantPlay = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const analyser = useRef(null);

  const currentId = state.queue[state.index];
  const current = currentId ? songsById[currentId] : null;

  useEffect(() => {
    dispatch({ type: 'prune', known: new Set(Object.keys(songsById)) });
  }, [songsById]);

  // Load the current song whenever it changes (nonce also restarts the same song).
  useEffect(() => {
    if (!current) {
      audio.pause();
      return;
    }
    let alive = true;
    setLoadError(null);
    fileUrl(current.audioKey).then((url) => {
      if (!alive) return;
      if (!url) {
        setLoadError("Couldn't load this song.");
        return;
      }
      if (audio.src !== url) audio.src = url;
      audio.currentTime = 0;
      if (wantPlay.current) audio.play().catch(() => setPlaying(false));
    });
    return () => {
      alive = false;
    };
  }, [currentId, state.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      const s = stateRef.current;
      if (s.repeat === 'one') {
        audio.currentTime = 0;
        audio.play();
        return;
      }
      const hasNext = s.index < s.queue.length - 1 || s.repeat === 'all';
      wantPlay.current = hasNext;
      if (hasNext) dispatch({ type: 'next' });
    };
    const onError = () => audio.src && setLoadError("Couldn't play this song.");
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [audio]);

  const controls = useMemo(() => {
    const go = (action) => {
      wantPlay.current = true;
      dispatch(action);
    };
    return {
      playList: (songs, start = 0, opts = {}) => {
        const ids = songs.map((s) => s.id);
        if (!ids.length) return;
        go({ type: 'playList', ids, start, shuffle: opts.shuffle });
      },
      toggle: () => {
        if (!stateRef.current.queue.length) return;
        if (audio.paused) {
          wantPlay.current = true;
          audio.play().catch(() => {});
        } else {
          wantPlay.current = false;
          audio.pause();
        }
      },
      next: () => go({ type: 'next' }),
      prev: () => {
        if (audio.currentTime > 3) audio.currentTime = 0;
        else go({ type: 'prev' });
      },
      jump: (index) => go({ type: 'jump', index }),
      enqueue: (song) => dispatch({ type: 'enqueue', id: song.id }),
      playNext: (song) => dispatch({ type: 'playNext', id: song.id }),
      removeAt: (index) => dispatch({ type: 'removeAt', index }),
      toggleShuffle: () => dispatch({ type: 'toggleShuffle' }),
      cycleRepeat: () => dispatch({ type: 'cycleRepeat' }),
      seek: (seconds) => {
        if (Number.isFinite(audio.duration)) audio.currentTime = Math.max(0, Math.min(audio.duration, seconds));
      },
      expand: (value) => dispatch({ type: 'expand', value }),
      /** Web Audio analyser for the visualiser. Null on iOS, where it would stop lock-screen playback. */
      getAnalyser: () => {
        if (isIOS) return null;
        if (!analyser.current) {
          try {
            const ctx = new AudioContext();
            const node = ctx.createAnalyser();
            node.fftSize = 128;
            node.smoothingTimeConstant = 0.8;
            ctx.createMediaElementSource(audio).connect(node);
            node.connect(ctx.destination);
            analyser.current = { ctx, node };
          } catch {
            return null;
          }
        }
        if (analyser.current.ctx.state === 'suspended') analyser.current.ctx.resume();
        return analyser.current.node;
      },
    };
  }, [audio]);

  // Lock screen and headphone controls.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    ms.setActionHandler('play', controls.toggle);
    ms.setActionHandler('pause', controls.toggle);
    ms.setActionHandler('nexttrack', controls.next);
    ms.setActionHandler('previoustrack', controls.prev);
    ms.setActionHandler('seekto', (e) => controls.seek(e.seekTime));
  }, [controls]);

  useEffect(() => {
    if (!('mediaSession' in navigator) || !current) return;
    let alive = true;
    fileUrl(current.coverKey).then((art) => {
      if (!alive) return;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: current.title + (current.version ? ` (${current.version})` : ''),
        artist: artistNames(current.artists),
        album: current.project || 'The Vault',
        artwork: [{ src: art || `${import.meta.env.BASE_URL}icon-512.png`, sizes: '512x512' }],
      });
    });
    return () => {
      alive = false;
    };
  }, [current]);

  const value = useMemo(
    () => ({
      ...controls,
      audio,
      current,
      playing,
      loadError,
      queue: state.queue,
      index: state.index,
      shuffle: state.shuffle,
      repeat: state.repeat,
      expanded: state.expanded,
    }),
    [controls, audio, current, playing, loadError, state],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

/** Current time and duration of the shared audio element. */
export function usePlaybackTime() {
  const { audio } = usePlayer();
  const [t, setT] = useState({ time: audio.currentTime || 0, duration: audio.duration || 0 });
  useEffect(() => {
    const update = () => setT({ time: audio.currentTime || 0, duration: Number.isFinite(audio.duration) ? audio.duration : 0 });
    const events = ['timeupdate', 'durationchange', 'seeked', 'loadedmetadata', 'emptied'];
    events.forEach((e) => audio.addEventListener(e, update));
    update();
    return () => events.forEach((e) => audio.removeEventListener(e, update));
  }, [audio]);
  return t;
}

/** Calls back every animation frame while mounted, with the audio element. */
export function useAudioFrame(callback) {
  const { audio } = usePlayer();
  const cb = useRef(callback);
  cb.current = callback;
  useEffect(() => {
    let raf;
    const tick = () => {
      cb.current(audio);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [audio]);
}
