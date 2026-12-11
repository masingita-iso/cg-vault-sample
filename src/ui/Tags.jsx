import { Link } from 'react-router-dom';
import { artistById, statusById, CREDITS, creditOf } from '../lib/tags.js';

export function StatusPill({ status }) {
  const s = statusById[status];
  if (!s) return null;
  return (
    <span className="pill status" style={{ '--c': s.color }}>
      {s.label}
    </span>
  );
}

export function CreditPill({ artists }) {
  const credit = creditOf(artists);
  return <span className={`pill credit credit-${credit}`}>{CREDITS[credit]}</span>;
}

export function ArtistDot({ id, size = 10 }) {
  return <span className="artist-dot" style={{ width: size, height: size, background: artistById[id]?.color }} />;
}

/** Artist names as links, each in its own colour. */
export function ArtistLinks({ artists, onNavigate }) {
  return (
    <span className="artist-links">
      {artists.map((id, i) => (
        <span key={id}>
          {i > 0 && ', '}
          <Link to={`/artist/${id}`} style={{ '--c': artistById[id]?.color }} onClick={(e) => { e.stopPropagation(); onNavigate?.(); }}>
            {artistById[id]?.name ?? id}
          </Link>
        </span>
      ))}
    </span>
  );
}

export function Avatar({ artist, size = 56 }) {
  const a = artistById[artist];
  if (!a) return null;
  return (
    <span className="avatar" style={{ width: size, height: size, '--c': a.color, fontSize: size * 0.34 }}>
      {a.group ? <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" /> : a.name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()}
    </span>
  );
}
