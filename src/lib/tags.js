// Fixed vocabulary of the Vault. Must match the checks in supabase/schema.sql.

export const ARTISTS = [
  { id: 'chaingang', name: 'ChainGang', color: '#C6FF3D', group: true },
  { id: 'prxme', name: 'Prxme!', color: '#FF3D9A' },
  { id: 'tony', name: 'Tony', color: '#FF8A1F' },
  { id: 'fkh', name: 'FKH', color: '#22D3EE' },
  { id: 'xaba', name: 'Xaba', color: '#9B6BFF' },
  { id: 'masi', name: 'MASi', color: '#FFD23F' },
];
export const MEMBERS = ARTISTS.filter((a) => !a.group);
export const artistById = Object.fromEntries(ARTISTS.map((a) => [a.id, a]));

export const STATUSES = [
  { id: 'released', label: 'Released', color: '#C6FF3D' },
  { id: 'unreleased', label: 'Unreleased', color: '#FF3D9A' },
  { id: 'demo', label: 'Demo', color: '#22D3EE' },
  { id: 'snippet', label: 'Snippet', color: '#FFD23F' },
  { id: 'beat', label: 'Beat', color: '#9B6BFF' },
];
export const statusById = Object.fromEntries(STATUSES.map((s) => [s.id, s]));

export const VERSION_SUGGESTIONS = ['Original', 'Remix', 'Rough mix', 'Final', 'Sped up', 'Slowed', 'Instrumental'];

export const CREDITS = { solo: 'Solo', collab: 'Collab', group: 'ChainGang' };

/** Group track if ChainGang is credited, collab if 2+ artists, else solo. */
export function creditOf(artists) {
  if (artists.includes('chaingang')) return 'group';
  return artists.length > 1 ? 'collab' : 'solo';
}

export function artistNames(artists) {
  return artists.map((id) => artistById[id]?.name ?? id).join(', ');
}

/** Only https links on bandlab.com (or a subdomain). Mirrors the DB check. */
export function isBandlabUrl(value) {
  if (typeof value !== 'string' || value.length > 300) return false;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' && (host === 'bandlab.com' || host.endsWith('.bandlab.com')) && !/\s/.test(value.trim());
  } catch {
    return false;
  }
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
