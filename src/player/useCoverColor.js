import { useEffect, useState } from 'react';

/** Picks a vivid average colour from an image URL. Falls back when the image can't be read. */
export function useCoverColor(url, fallback) {
  const [color, setColor] = useState(fallback);
  useEffect(() => {
    setColor(fallback);
    if (!url) return;
    let alive = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 12;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, 12, 12);
        const px = g.getImageData(0, 0, 12, 12).data;
        let best = null;
        let bestScore = -1;
        let sum = [0, 0, 0];
        for (let i = 0; i < px.length; i += 4) {
          const [r, gr, b] = [px[i], px[i + 1], px[i + 2]];
          sum = [sum[0] + r, sum[1] + gr, sum[2] + b];
          const max = Math.max(r, gr, b);
          const min = Math.min(r, gr, b);
          const score = (max - min) * (max / 255); // saturation weighted by brightness
          if (score > bestScore) {
            bestScore = score;
            best = [r, gr, b];
          }
        }
        const n = px.length / 4;
        const pick = bestScore > 60 ? best : sum.map((v) => v / n);
        if (alive) setColor(`rgb(${pick.map((v) => Math.round(v)).join(',')})`);
      } catch {
        /* cross-origin image without CORS: keep the fallback */
      }
    };
    img.src = url;
    return () => {
      alive = false;
    };
  }, [url, fallback]);
  return color;
}
