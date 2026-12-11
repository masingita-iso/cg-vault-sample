import { useEffect, useRef } from 'react';
import { useAudioFrame, usePlayer } from '../state/PlayerContext.jsx';

const BARS = 40;

/** Frequency bars. Uses the real analyser where allowed, otherwise a beat-like idle motion. */
export function Visualizer({ colors = ['#C6FF3D', '#8B5CF6'], height = 56 }) {
  const { getAnalyser, playing } = usePlayer();
  const canvas = useRef(null);
  const analyser = useRef(null);
  const levels = useRef(new Float32Array(BARS));
  const data = useRef(null);

  useEffect(() => {
    analyser.current = getAnalyser();
    if (analyser.current) data.current = new Uint8Array(analyser.current.frequencyBinCount);
  }, [getAnalyser]);

  useAudioFrame((audio) => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== w * dpr) {
      c.width = w * dpr;
      c.height = h * dpr;
    }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const t = audio.currentTime;
    const a = analyser.current;
    if (a) a.getByteFrequencyData(data.current);
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(1, colors[1]);
    g.fillStyle = grad;

    const gap = 3;
    const bw = (w - gap * (BARS - 1)) / BARS;
    for (let i = 0; i < BARS; i++) {
      let target;
      if (!playing) target = 0.06;
      else if (a) target = data.current[Math.floor((i / BARS) * data.current.length * 0.75)] / 255;
      else {
        const pulse = Math.max(0, Math.sin(t * Math.PI * 4.4)) ** 6;
        target = 0.18 + 0.35 * Math.abs(Math.sin(t * 3.1 + i * 0.55)) * Math.abs(Math.cos(t * 1.7 + i * 0.21)) + pulse * (0.5 - i / BARS / 2);
      }
      const prev = levels.current[i];
      levels.current[i] = prev + (target - prev) * (target > prev ? 0.45 : 0.12);
      const bh = Math.max(3, levels.current[i] * h);
      const x = i * (bw + gap);
      g.beginPath();
      g.roundRect(x, (h - bh) / 2, bw, bh, bw / 2);
      g.fill();
    }
  });

  return <canvas ref={canvas} className="visualizer" style={{ height }} aria-hidden="true" />;
}
