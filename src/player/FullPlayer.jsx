import { useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useDragControls, useMotionValue, useTransform } from 'motion/react';
import { useAudioFrame, usePlaybackTime, usePlayer } from '../state/PlayerContext.jsx';
import { useFileUrl } from '../state/fileUrls.js';
import { useVault } from '../state/VaultContext.jsx';
import { useSheets } from '../ui/Sheets.jsx';
import { Cover } from '../ui/Cover.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Press, softSpring, spring } from '../ui/Press.jsx';
import { ArtistLinks, StatusPill } from '../ui/Tags.jsx';
import { PlayingBars } from '../ui/SongRow.jsx';
import { Visualizer } from './Visualizer.jsx';
import { useCoverColor } from './useCoverColor.js';
import { artistById, artistNames, formatTime } from '../lib/tags.js';

const SIZE = 300;
const R = 138;
const CIRC = 2 * Math.PI * R;

/** Circular cover inside a progress ring. Drag the ring to seek, swipe the disc to skip. */
function Disc({ song, prevSong, nextSong }) {
  const player = usePlayer();
  const arc = useRef(null);
  const thumb = useRef(null);
  const disc = useRef(null);
  const angle = useRef(0);
  const seeking = useRef(false);
  const x = useMotionValue(0);
  const rotateHint = useTransform(x, [-150, 0, 150], [-14, 0, 14]);

  useAudioFrame((audio) => {
    const d = audio.duration;
    const p = Number.isFinite(d) && d > 0 ? audio.currentTime / d : 0;
    if (arc.current) arc.current.style.strokeDashoffset = String(CIRC * (1 - p));
    if (thumb.current) thumb.current.style.transform = `rotate(${p * 360}deg)`;
    if (disc.current && !audio.paused) {
      angle.current = (angle.current + 0.12) % 360; // slow vinyl spin while playing
      disc.current.style.transform = `rotate(${angle.current}deg)`;
    }
  });

  const seekFromPointer = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (box.left + box.width / 2);
    const dy = e.clientY - (box.top + box.height / 2);
    const fraction = ((Math.atan2(dx, -dy) / (2 * Math.PI)) + 1) % 1;
    player.seek(fraction * (player.audio.duration || 0));
  };

  const onDragEnd = (_, info) => {
    const go = info.offset.x < -90 || info.velocity.x < -500 ? 'next' : info.offset.x > 90 || info.velocity.x > 500 ? 'prev' : null;
    if (go) {
      navigator.vibrate?.(8);
      animate(x, go === 'next' ? -400 : 400, { duration: 0.18 }).then(() => {
        player[go]();
        x.set(go === 'next' ? 400 : -400);
        animate(x, 0, spring);
      });
    } else animate(x, 0, spring);
  };

  return (
    <div className="disc-stage">
      {prevSong && <Cover song={prevSong} size={120} radius={999} className="peek left" />}
      {nextSong && <Cover song={nextSong} size={120} radius={999} className="peek right" />}
      <div className="ring" style={{ width: SIZE, height: SIZE }}>
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="ring-svg"
          onPointerDown={(e) => {
            seeking.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            seekFromPointer(e);
          }}
          onPointerMove={(e) => seeking.current && seekFromPointer(e)}
          onPointerUp={() => (seeking.current = false)}
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={100}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') player.seek(player.audio.currentTime + 5);
            if (e.key === 'ArrowLeft') player.seek(player.audio.currentTime - 5);
          }}
        >
          <defs>
            <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--lime)" />
              <stop offset="100%" stopColor="var(--violet)" />
            </linearGradient>
          </defs>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} className="ring-track" />
          <circle
            ref={arc}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            className="ring-arc"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} className="ring-hit" />
        </svg>
        <div ref={thumb} className="ring-thumb-arm">
          <span className="ring-thumb" />
        </div>
        <motion.div
          className="disc-drag"
          style={{ x, rotate: rotateHint }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.7}
          onDragEnd={onDragEnd}
          whileTap={{ scale: 0.96 }}
          transition={spring}
        >
          <div ref={disc} className="disc">
            <Cover song={song} size={236} radius={999} />
            <span className="disc-hole" />
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function Times() {
  const { time, duration } = usePlaybackTime();
  return (
    <div className="times">
      <span>{formatTime(time)}</span>
      <span>-{formatTime(Math.max(0, duration - time))}</span>
    </div>
  );
}

function Queue() {
  const player = usePlayer();
  const { songsById } = useVault();
  return (
    <div className="queue">
      <h4 className="section-label">Up next</h4>
      {player.queue.map((id, i) => {
        const s = songsById[id];
        if (!s) return null;
        const isNow = i === player.index;
        return (
          <motion.div layout key={`${id}-${i}`} className={`queue-item ${isNow ? 'now' : ''}`} transition={spring}>
            <Press className="queue-play" scale={0.97} onClick={() => player.jump(i)}>
              <Cover song={s} size={40} radius={10} />
              <span className="queue-text">
                <strong className="ellipsis">{s.title}</strong>
                <span className="muted small ellipsis">{artistNames(s.artists)}</span>
              </span>
              {isNow && <PlayingBars active={player.playing} />}
            </Press>
            {!isNow && (
              <Press className="icon-btn" aria-label="Remove from queue" onClick={() => player.removeAt(i)}>
                <Icon name="x" size={16} />
              </Press>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

export function FullPlayer() {
  const player = usePlayer();
  const sheets = useSheets();
  const { songsById } = useVault();
  const drag = useDragControls();
  const [showQueue, setShowQueue] = useState(false);
  const song = player.current;
  const coverUrl = useFileUrl(song?.coverKey);
  const tint = useCoverColor(coverUrl, artistById[song?.artists[0]]?.color ?? '#8B5CF6');
  if (!song) return null;

  const prevSong = songsById[player.queue[player.index - 1]];
  const nextSong = songsById[player.queue[player.index + 1]];
  const close = () => player.expand(false);
  const colors = song.artists.map((id) => artistById[id]?.color);

  return (
    <motion.div
      className="full-player"
      style={{ '--tint': tint }}
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={softSpring}
      drag="y"
      dragControls={drag}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.9 }}
      onDragEnd={(_, info) => (info.offset.y > 140 || info.velocity.y > 700) && close()}
    >
      <div className="fp-bg" aria-hidden="true">
        {coverUrl && <img src={coverUrl} alt="" />}
      </div>
      <div className="fp-top" onPointerDown={(e) => drag.start(e)}>
        <Press className="icon-btn" aria-label="Close player" onClick={close}>
          <Icon name="down" size={26} />
        </Press>
        <span className="fp-from">
          <span className="eyebrow">Playing from</span>
          <strong>The Vault</strong>
        </span>
        <Press className="icon-btn" aria-label="Song details" onClick={() => sheets.open('song', { songId: song.id })}>
          <Icon name="more" />
        </Press>
      </div>

      <div className="fp-body">
        <div className="fp-main">
          <Disc song={song} prevSong={prevSong} nextSong={nextSong} />
          <AnimatePresence mode="popLayout">
            <motion.div
              key={song.id}
              className="fp-meta"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={spring}
            >
              <h2 className="fp-title">
                {song.title}
                {song.version && <span className="version"> · {song.version}</span>}
              </h2>
              <div className="fp-artists">
                <ArtistLinks artists={song.artists} onNavigate={close} />
                <StatusPill status={song.status} />
              </div>
            </motion.div>
          </AnimatePresence>
          <Visualizer colors={[colors[0], colors[1] ?? '#8B5CF6']} />
          <Times />
          {player.loadError && <p className="error small center-text">{player.loadError}</p>}
          <div className="controls">
            <Press
              className={`icon-btn toggle ${player.shuffle ? 'on' : ''}`}
              aria-label="Shuffle"
              aria-pressed={player.shuffle}
              onClick={player.toggleShuffle}
            >
              <Icon name="shuffle" size={20} />
            </Press>
            <Press className="icon-btn big" aria-label="Previous" onClick={player.prev} scale={0.85}>
              <Icon name="prev" size={30} />
            </Press>
            <Press className="play-btn" aria-label={player.playing ? 'Pause' : 'Play'} onClick={player.toggle} scale={0.86}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={player.playing ? 'pause' : 'play'}
                  initial={{ scale: 0.4, rotate: -40, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0.4, rotate: 40, opacity: 0 }}
                  transition={spring}
                >
                  <Icon name={player.playing ? 'pause' : 'play'} size={34} />
                </motion.span>
              </AnimatePresence>
            </Press>
            <Press className="icon-btn big" aria-label="Next" onClick={player.next} scale={0.85}>
              <Icon name="next" size={30} />
            </Press>
            <Press
              className={`icon-btn toggle ${player.repeat !== 'off' ? 'on' : ''}`}
              aria-label={`Repeat: ${player.repeat}`}
              onClick={player.cycleRepeat}
            >
              <Icon name="repeat" size={20} />
              {player.repeat === 'one' && <span className="repeat-one">1</span>}
            </Press>
          </div>
          <div className="fp-extras">
            <Press className={`chip-btn ${showQueue ? 'on' : ''}`} onClick={() => setShowQueue((v) => !v)}>
              <Icon name="queue" size={18} /> Queue
            </Press>
            {song.bandlabUrl && (
              <a className="chip-btn" href={song.bandlabUrl} target="_blank" rel="noopener noreferrer">
                <Icon name="link" size={18} /> BandLab
              </a>
            )}
            <Press className="chip-btn" onClick={() => sheets.open('addTo', { songId: song.id })}>
              <Icon name="plus" size={18} /> Playlist
            </Press>
          </div>
        </div>
        <AnimatePresence>
          {showQueue && (
            <motion.aside
              className="fp-side"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={spring}
            >
              <Queue />
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
