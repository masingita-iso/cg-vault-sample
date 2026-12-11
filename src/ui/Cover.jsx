import { useState } from 'react';
import { useFileUrl } from '../state/fileUrls.js';
import { artistById } from '../lib/tags.js';

/** Cover art, or an artist-coloured gradient with the title's initial while it loads or when none was uploaded. */
export function Cover({ song, size, radius = 14, className = '', style }) {
  const url = useFileUrl(song?.coverKey);
  const [loaded, setLoaded] = useState(false);
  const colors = (song?.artists ?? ['chaingang']).map((id) => artistById[id]?.color ?? '#8B5CF6');
  const bg = `linear-gradient(135deg, ${colors[0]}, ${colors[1] ?? '#1b1430'})`;
  return (
    <div
      className={`cover ${className}`}
      style={{ width: size, height: size, borderRadius: radius, background: bg, ...style }}
    >
      {!url && <span className="cover-initial">{song?.title?.[0] ?? '?'}</span>}
      {url && (
        <img
          src={url}
          alt=""
          draggable={false}
          onLoad={() => setLoaded(true)}
          style={{ opacity: loaded ? 1 : 0, borderRadius: radius }}
        />
      )}
    </div>
  );
}
