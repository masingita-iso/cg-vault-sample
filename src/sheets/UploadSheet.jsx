import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Sheet } from '../ui/Sheet.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Press, spring } from '../ui/Press.jsx';
import { useVault } from '../state/VaultContext.jsx';
import { useToast } from '../ui/Toast.jsx';
import { useFileUrl } from '../state/fileUrls.js';
import { ARTISTS, STATUSES, VERSION_SUGGESTIONS, isBandlabUrl } from '../lib/tags.js';
import { AUDIO_ACCEPT, IMAGE_ACCEPT, audioType, imageType, readDuration, titleFromFilename } from '../lib/files.js';

/** Upload a new song, or edit one when songId is given. */
export function UploadSheet({ songId, onClose }) {
  const { me, songs, songsById, act } = useVault();
  const { toast } = useToast();
  const editing = songId ? songsById[songId] : null;
  const [audio, setAudio] = useState(null);
  const [cover, setCover] = useState(null);
  const [form, setForm] = useState(() => ({
    title: editing?.title ?? '',
    artists: editing?.artists ?? [me.artist],
    status: editing?.status ?? 'unreleased',
    version: editing?.version ?? '',
    project: editing?.project ?? '',
    parentId: editing?.parentId ?? '',
    bandlabUrl: editing?.bandlabUrl ?? '',
  }));
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const existingCover = useFileUrl(editing?.coverKey);
  const coverPreview = useMemo(() => (cover ? URL.createObjectURL(cover) : null), [cover]);
  useEffect(() => () => coverPreview && URL.revokeObjectURL(coverPreview), [coverPreview]);
  const audioInput = useRef(null);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggleArtist = (id) =>
    set({ artists: form.artists.includes(id) ? form.artists.filter((a) => a !== id) : [...form.artists, id] });

  const projects = useMemo(() => [...new Set(songs.map((s) => s.project).filter(Boolean))].sort(), [songs]);
  const parents = useMemo(
    () => songs.filter((s) => s.id !== songId && !s.parentId).sort((a, b) => a.title.localeCompare(b.title)),
    [songs, songId],
  );

  const pickAudio = (file) => {
    if (!file) return;
    if (!audioType(file)) {
      setError('That file type is not supported. Use M4A, MP3, WAV, AAC or FLAC.');
      return;
    }
    setError(null);
    setAudio(file);
    if (!form.title) set({ title: titleFromFilename(file.name) });
  };

  const problem =
    (!editing && !audio && 'Pick a song file.') ||
    (!form.title.trim() && 'Add a title.') ||
    (!form.artists.length && 'Pick at least one artist.') ||
    (form.bandlabUrl.trim() && !isBandlabUrl(form.bandlabUrl.trim()) && 'The BandLab link must start with https://www.bandlab.com') ||
    (cover && !imageType(cover) && 'Cover must be JPG, PNG or WebP.') ||
    null;

  const submit = async (e) => {
    e.preventDefault();
    if (problem || progress !== null) return;
    setError(null);
    setProgress(0);
    try {
      if (editing) {
        await act(async (b) => {
          await b.updateSong(editing.id, form, cover);
          if (form.bandlabUrl.trim() !== editing.bandlabUrl) await b.setBandlab(editing.id, form.bandlabUrl.trim());
        });
        toast('Song updated');
      } else {
        const duration = await readDuration(audio);
        await act((b) => b.uploadSong({ audio, cover, meta: { ...form, duration }, onProgress: setProgress }));
        toast(`"${form.title.trim()}" is in the Vault`);
        navigator.vibrate?.([10, 40, 10]);
      }
      onClose();
    } catch (err) {
      setError(err.message);
      setProgress(null);
    }
  };

  return (
    <Sheet onClose={onClose} title={editing ? 'Edit song' : 'Add to the Vault'} wide>
      <form className="form" onSubmit={submit}>
        {!editing && (
          <motion.label
            className={`dropzone ${audio ? 'has-file' : ''}`}
            whileTap={{ scale: 0.97 }}
            transition={spring}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pickAudio(e.dataTransfer.files[0]);
            }}
          >
            <input ref={audioInput} type="file" accept={AUDIO_ACCEPT} hidden onChange={(e) => pickAudio(e.target.files[0])} />
            <Icon name={audio ? 'check' : 'music'} size={30} />
            <strong>{audio ? audio.name : 'Tap to pick a song'}</strong>
            <span className="muted small">
              {audio ? `${(audio.size / 1e6).toFixed(1)} MB` : 'M4A, MP3, WAV, AAC or FLAC'}
            </span>
          </motion.label>
        )}

        <label className="field">
          <span>Title</span>
          <input className="input" value={form.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} />
        </label>

        <div className="field">
          <span>Artists</span>
          <div className="chips">
            {ARTISTS.map((a) => (
              <Press
                key={a.id}
                className={`chip ${form.artists.includes(a.id) ? 'on' : ''}`}
                style={{ '--c': a.color }}
                aria-pressed={form.artists.includes(a.id)}
                onClick={() => toggleArtist(a.id)}
              >
                {a.name}
              </Press>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Status</span>
          <div className="chips">
            {STATUSES.map((s) => (
              <Press
                key={s.id}
                className={`chip ${form.status === s.id ? 'on' : ''}`}
                style={{ '--c': s.color }}
                aria-pressed={form.status === s.id}
                onClick={() => set({ status: s.id })}
              >
                {s.label}
              </Press>
            ))}
          </div>
        </div>

        <div className="field-pair">
          <label className="field">
            <span>Version</span>
            <input
              className="input"
              list="version-options"
              placeholder="Original"
              maxLength={40}
              value={form.version}
              onChange={(e) => set({ version: e.target.value })}
            />
            <datalist id="version-options">
              {VERSION_SUGGESTIONS.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Project</span>
            <input
              className="input"
              list="project-options"
              placeholder="Album, EP or mixtape"
              maxLength={80}
              value={form.project}
              onChange={(e) => set({ project: e.target.value })}
            />
            <datalist id="project-options">
              {projects.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </label>
        </div>

        <label className="field">
          <span>Version of another song?</span>
          <select className="input" value={form.parentId ?? ''} onChange={(e) => set({ parentId: e.target.value })}>
            <option value="">No, it's its own song</option>
            {parents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
                {s.version ? ` (${s.version})` : ''}
              </option>
            ))}
          </select>
        </label>

        <div className="field">
          <span>Cover art</span>
          <label className="cover-pick">
            <input type="file" accept={IMAGE_ACCEPT} hidden onChange={(e) => setCover(e.target.files[0] ?? null)} />
            {coverPreview || existingCover ? (
              <img src={coverPreview || existingCover} alt="" />
            ) : (
              <Icon name="image" size={26} />
            )}
            <span className="muted small">{cover ? cover.name : 'Optional. Tap to pick an image.'}</span>
          </label>
        </div>

        <label className="field">
          <span>BandLab link</span>
          <input
            className="input"
            type="url"
            inputMode="url"
            placeholder="https://www.bandlab.com/... (optional)"
            value={form.bandlabUrl}
            onChange={(e) => set({ bandlabUrl: e.target.value })}
          />
        </label>

        {(error || (problem && (audio || editing))) && <p className="error">{error || problem}</p>}

        <Press className="btn primary big" type="submit" disabled={!!problem || progress !== null} scale={0.96}>
          {progress === null ? (editing ? 'Save changes' : 'Upload to the Vault') : `Uploading ${Math.round(progress * 100)}%`}
          {progress !== null && (
            <motion.span className="btn-progress" animate={{ scaleX: progress }} transition={spring} />
          )}
        </Press>
      </form>
    </Sheet>
  );
}
