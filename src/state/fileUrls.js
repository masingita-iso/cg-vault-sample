import { useEffect, useState } from 'react';
import { backend } from '../lib/backend.js';

// Signed file URLs, fetched in batches and cached until shortly before they expire.
const TTL = 50 * 60 * 1000;
const cache = new Map(); // key -> { url, at }
const waiting = new Map(); // key -> [resolve]
let timer = null;

function flush() {
  timer = null;
  const batch = [...waiting.entries()];
  waiting.clear();
  backend
    .fileUrls(batch.map(([key]) => key))
    .then((urls) => {
      for (const [key, resolvers] of batch) {
        if (urls[key]) cache.set(key, { url: urls[key], at: Date.now() });
        resolvers.forEach((r) => r(urls[key] ?? null));
      }
    })
    .catch(() => batch.forEach(([, resolvers]) => resolvers.forEach((r) => r(null))));
}

export function fileUrl(key) {
  if (!key) return Promise.resolve(null);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return Promise.resolve(hit.url);
  return new Promise((resolve) => {
    waiting.set(key, [...(waiting.get(key) ?? []), resolve]);
    timer ??= setTimeout(flush, 16);
  });
}

export function useFileUrl(key) {
  const [url, setUrl] = useState(() => {
    const hit = key && cache.get(key);
    return hit ? hit.url : null;
  });
  useEffect(() => {
    let alive = true;
    fileUrl(key).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [key]);
  return url;
}
