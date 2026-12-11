import { motion, useMotionValue, useTransform, animate } from 'motion/react';
import { useRef } from 'react';
import { Cover } from './Cover.jsx';
import { StatusPill } from './Tags.jsx';
import { Icon } from './Icon.jsx';
import { Press, spring } from './Press.jsx';
import { artistNames, formatTime } from '../lib/tags.js';
import { usePlayer } from '../state/PlayerContext.jsx';
import { useSheets } from './Sheets.jsx';
import { useToast } from './Toast.jsx';

export function PlayingBars({ active = true }) {
  return (
    <span className={`bars ${active ? 'on' : ''}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

/** A track row. Tap plays the list from here; swipe right adds to the queue. */
export function SongRow({ song, list, index, extra }) {
  const player = usePlayer();
  const sheets = useSheets();
  const { toast } = useToast();
  const x = useMotionValue(0);
  const hint = useTransform(x, [0, 90], [0, 1]);
  const dragged = useRef(false);
  const isCurrent = player.current?.id === song.id;

  const onDragEnd = (_, info) => {
    if (info.offset.x > 90) {
      player.enqueue(song);
      toast(`Queued "${song.title}"`);
      navigator.vibrate?.(12);
    }
    animate(x, 0, spring);
    setTimeout(() => (dragged.current = false), 0);
  };

  return (
    <div className="row-wrap">
      <motion.div className="row-hint" style={{ opacity: hint }}>
        <Icon name="queue" size={18} /> Queue
      </motion.div>
      <motion.div
        className={`row ${isCurrent ? 'current' : ''}`}
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0.05, right: 0.6 }}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={onDragEnd}
        whileTap={{ scale: 0.98 }}
        transition={spring}
        onClick={() => !dragged.current && player.playList(list, index)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && player.playList(list, index)}
        aria-label={`Play ${song.title}`}
      >
        <div className="row-cover">
          <Cover song={song} size={48} radius={12} />
          {isCurrent && (
            <span className="row-playing">
              <PlayingBars active={player.playing} />
            </span>
          )}
        </div>
        <div className="row-main">
          <div className="row-title">
            {song.title}
            {song.version && <span className="version"> · {song.version}</span>}
          </div>
          <div className="row-sub">
            <StatusPill status={song.status} />
            <span className="ellipsis">{artistNames(song.artists)}</span>
          </div>
        </div>
        {extra}
        <span className="row-time">{formatTime(song.duration)}</span>
        <Press
          className="icon-btn"
          aria-label="Song details"
          onClick={(e) => {
            e.stopPropagation();
            sheets.open('song', { songId: song.id });
          }}
        >
          <Icon name="more" size={18} />
        </Press>
      </motion.div>
    </div>
  );
}
