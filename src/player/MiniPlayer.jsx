import { useRef } from 'react';
import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react';
import { useAudioFrame, usePlayer } from '../state/PlayerContext.jsx';
import { Cover } from '../ui/Cover.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Press, spring } from '../ui/Press.jsx';
import { artistNames } from '../lib/tags.js';

/** Docked player. Tap or drag up to expand, swipe sideways to skip. */
export function MiniPlayer() {
  const player = usePlayer();
  const bar = useRef(null);
  const x = useMotionValue(0);
  const moved = useRef(false);
  const song = player.current;

  useAudioFrame((audio) => {
    const d = audio.duration;
    if (bar.current) bar.current.style.transform = `scaleX(${Number.isFinite(d) && d > 0 ? audio.currentTime / d : 0})`;
  });

  return (
    <AnimatePresence>
      {song && !player.expanded && (
        <motion.div
          className="mini"
          initial={{ y: 120, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 120, opacity: 0 }}
          transition={spring}
          style={{ x }}
          drag
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
          dragElastic={0.5}
          onDragStart={() => (moved.current = true)}
          onDragEnd={(_, info) => {
            if (info.offset.y < -40) player.expand(true);
            else if (info.offset.x < -80) player.next();
            else if (info.offset.x > 80) player.prev();
            animate(x, 0, spring);
            setTimeout(() => (moved.current = false), 0);
          }}
          onClick={() => !moved.current && player.expand(true)}
          whileTap={{ scale: 0.98 }}
        >
          <span className="mini-progress" ref={bar} />
          <div className={`mini-cover ${player.playing ? 'spin' : ''}`}>
            <Cover song={song} size={44} radius={999} />
          </div>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={song.id}
              className="mini-text"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={spring}
            >
              <strong className="ellipsis">{song.title}</strong>
              <span className="muted small ellipsis">{artistNames(song.artists)}</span>
            </motion.div>
          </AnimatePresence>
          <Press
            className="mini-play"
            aria-label={player.playing ? 'Pause' : 'Play'}
            onClick={(e) => {
              e.stopPropagation();
              player.toggle();
            }}
            scale={0.8}
          >
            <Icon name={player.playing ? 'pause' : 'play'} size={22} />
          </Press>
          <Press
            className="icon-btn"
            aria-label="Next"
            onClick={(e) => {
              e.stopPropagation();
              player.next();
            }}
            scale={0.8}
          >
            <Icon name="next" size={22} />
          </Press>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
