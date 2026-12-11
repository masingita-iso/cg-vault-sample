// File helpers shared by both backends and the upload form.

const AUDIO_EXT = { m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac' };
const IMAGE_EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

const ext = (name) => name.split('.').pop().toLowerCase();

/** Windows often reports '' as the type of .m4a files, so go by extension. */
export function audioType(file) {
  return AUDIO_EXT[ext(file.name)] ?? null;
}

export function imageType(file) {
  return IMAGE_EXT[ext(file.name)] ?? (Object.values(IMAGE_EXT).includes(file.type) ? file.type : null);
}

// 'audio/*' first: Android's file picker greys out M4A when only extensions are listed.
export const AUDIO_ACCEPT = `audio/*,${Object.keys(AUDIO_EXT).map((e) => `.${e}`).join(',')}`;
export const IMAGE_ACCEPT = Object.keys(IMAGE_EXT).map((e) => `.${e}`).join(',');

/** "02 Tony - Night Drive (rough).m4a" -> "Night Drive (rough)" */
export function titleFromFilename(name) {
  return name
    .replace(/\.[^.]+$/, '')
    .replace(/^\d+[\s._-]+/, '')
    .replace(/^.+?\s+-\s+/, '')
    .replace(/[_]+/g, ' ')
    .trim()
    .slice(0, 120);
}

/** Reads the duration of an audio file in the browser. Resolves null if unknown. */
export function readDuration(file) {
  return new Promise((resolve) => {
    const audio = new Audio();
    const url = URL.createObjectURL(file);
    const done = (value) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(value) ? value : null);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => done(audio.duration);
    audio.onerror = () => done(null);
    audio.src = url;
  });
}

/** PUT a file to a signed URL, reporting progress 0..1. */
export function putFile(url, file, contentType, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'));
    xhr.send(file);
  });
}
