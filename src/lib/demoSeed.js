// Demo-mode content: synthesised loops and generated covers, so the Vault can be
// tried before Supabase and R2 are set up. Nothing here runs in live mode.
import { artistById } from './tags.js';

const RATE = 22050;

function encodeWav(samples) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset, s) => [...s].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

async function synth({ bpm, root, seconds = 20, swing = 0, bright = 1 }) {
  const ctx = new OfflineAudioContext(1, RATE * seconds, RATE);
  const master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
  const beat = 60 / bpm;
  const progression = [0, 8, 3, 10];

  const noise = ctx.createBuffer(1, RATE * 0.2, RATE);
  noise.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1));

  for (let t = 0, n = 0; t < seconds; t += beat, n++) {
    // kick on every beat
    const k = ctx.createOscillator();
    const kg = ctx.createGain();
    k.frequency.setValueAtTime(130, t);
    k.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    kg.gain.setValueAtTime(0.9, t);
    kg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    k.connect(kg).connect(master);
    k.start(t);
    k.stop(t + 0.4);
    // hats on the off-beats
    for (const off of [0.5, 0.75]) {
      const h = ctx.createBufferSource();
      const hp = ctx.createBiquadFilter();
      const hg = ctx.createGain();
      const at = t + beat * (off + (off === 0.75 ? swing : 0));
      h.buffer = noise;
      hp.type = 'highpass';
      hp.frequency.value = 7000;
      hg.gain.setValueAtTime(0.12 * bright, at);
      hg.gain.exponentialRampToValueAtTime(0.001, at + 0.05);
      h.connect(hp).connect(hg).connect(master);
      h.start(at);
      h.stop(at + 0.06);
    }
    // bar-level parts: bass and pad
    if (n % 4 === 0) {
      const chordRoot = root + progression[(n / 4) % progression.length];
      const minor = (n / 4) % 2 === 0;
      const bar = beat * 4;
      const bass = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const bg = ctx.createGain();
      bass.type = 'sawtooth';
      bass.frequency.value = hz(chordRoot - 24);
      lp.type = 'lowpass';
      lp.frequency.value = 380;
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      bg.gain.exponentialRampToValueAtTime(0.05, t + bar);
      bass.connect(lp).connect(bg).connect(master);
      bass.start(t);
      bass.stop(t + bar);
      for (const interval of [0, minor ? 3 : 4, 7, 12]) {
        const p = ctx.createOscillator();
        const pg = ctx.createGain();
        p.type = 'triangle';
        p.frequency.value = hz(chordRoot + interval);
        pg.gain.setValueAtTime(0.0001, t);
        pg.gain.linearRampToValueAtTime(0.05 * bright, t + 0.3);
        pg.gain.linearRampToValueAtTime(0.0001, t + bar);
        p.connect(pg).connect(master);
        p.start(t);
        p.stop(t + bar);
      }
    }
  }
  const rendered = await ctx.startRendering();
  return encodeWav(rendered.getChannelData(0));
}

function cover(title, artists, style) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  const [a, b = '#8B5CF6'] = artists.map((id) => artistById[id].color);
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, a);
  grad.addColorStop(1, b === a ? '#120f1f' : b);
  g.fillStyle = '#0b0b10';
  g.fillRect(0, 0, 512, 512);
  g.globalAlpha = 0.9;
  g.fillStyle = grad;
  if (style === 0) {
    g.beginPath();
    g.arc(256, 256, 200, 0, Math.PI * 2);
    g.fill();
  } else if (style === 1) {
    for (let i = 0; i < 9; i++) g.fillRect(40 + i * 50, 120 + Math.sin(i) * 60, 34, 260 - Math.cos(i) * 80);
  } else {
    g.fillRect(0, 0, 512, 512);
    g.globalAlpha = 0.5;
    g.fillStyle = '#0b0b10';
    for (let r = 220; r > 20; r -= 40) {
      g.beginPath();
      g.arc(380, 400, r, 0, Math.PI * 2);
      g.lineWidth = 12;
      g.strokeStyle = '#0b0b10';
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  g.fillStyle = '#fff';
  g.font = '700 44px Unbounded, system-ui, sans-serif';
  g.fillText(title.toUpperCase(), 32, 476, 448);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/** Returns demo state plus the files to store. */
export async function buildDemo(profileId) {
  const songs = [
    { title: 'Vault Door', artists: ['chaingang', 'prxme', 'tony'], status: 'released', project: 'Chain Reaction', bpm: 140, root: 57, by: 'masi' },
    { title: 'Night Shift', artists: ['tony'], status: 'unreleased', bpm: 92, root: 53, by: 'tony' },
    { title: 'Lime Lights', artists: ['prxme', 'fkh'], status: 'demo', bpm: 128, root: 60, by: 'prxme' },
    { title: 'Smoke Signals', artists: ['xaba'], status: 'beat', bpm: 145, root: 50, by: 'xaba', swing: 0.08 },
    { title: 'Gold Teeth', artists: ['masi'], status: 'unreleased', project: 'Chain Reaction', bpm: 150, root: 55, by: 'masi' },
    { title: 'Gold Teeth', artists: ['masi', 'fkh'], status: 'unreleased', version: 'Remix', parent: 4, bpm: 160, root: 55, by: 'fkh', bright: 1.4 },
    { title: 'Low Tide', artists: ['fkh'], status: 'snippet', bpm: 80, root: 62, by: 'fkh', bright: 0.6 },
    { title: '808 Prayer', artists: ['xaba', 'chaingang'], status: 'beat', bpm: 136, root: 48, by: 'xaba', swing: 0.1 },
  ];
  const files = {};
  const now = Date.now();
  const out = [];
  for (const [i, s] of songs.entries()) {
    const id = `demo-song-${i}`;
    const audioKey = `audio/${id}.wav`;
    const coverKey = `covers/${id}.png`;
    files[audioKey] = await synth({ bpm: s.bpm, root: s.root, swing: s.swing, bright: s.bright });
    files[coverKey] = await cover(s.title, s.artists, i % 3);
    out.push({
      id,
      title: s.title,
      artists: s.artists,
      status: s.status,
      version: s.version ?? '',
      project: s.project ?? '',
      bandlabUrl: i === 0 ? 'https://www.bandlab.com/' : '',
      parentId: s.parent !== undefined ? `demo-song-${s.parent}` : null,
      audioKey,
      coverKey,
      duration: 20,
      uploadedBy: profileId(s.by),
      createdAt: new Date(now - (songs.length - i) * 3600e3).toISOString(),
    });
  }
  out.reverse();
  const item = (i, by) => ({ songId: `demo-song-${i}`, addedBy: profileId(by), addedAt: new Date(now).toISOString() });
  const playlists = [
    { id: 'demo-pl-0', name: 'Trap Beats', owner: profileId('xaba'), shared: true, items: [item(3, 'xaba'), item(7, 'xaba'), item(0, 'tony')] },
    { id: 'demo-pl-1', name: 'Soothing Beats', owner: profileId('fkh'), shared: true, items: [item(6, 'fkh'), item(2, 'prxme')] },
    { id: 'demo-pl-2', name: 'Studio Run', owner: profileId('masi'), shared: false, items: [item(4, 'masi'), item(5, 'masi')] },
  ].map((p) => ({ ...p, createdAt: new Date(now).toISOString() }));
  return { songs: out, playlists, files };
}
