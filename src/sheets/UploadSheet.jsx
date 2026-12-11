import { useEffect, useMemo, useState } from 'react';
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
  const { me, songs, songsById, act, refresh } = useVault();
  const { toast } = useToast();
  const editing = songId ? songsById[songId] : null;
  const [audios, setAudios] = useState([]);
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

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggleArtist = (id) =>
    set({ artists: form.artists.includes(id) ? form.artists.filter((a) => a !== id) : [...form.artists, id] });

  const projects = useMemo(() => [...new Set(songs.map((s) => s.project).filter(Boolean))].sort(), [songs]);
  const parents = useMemo(
    () => songs.filter((s) => s.id !== songId && !s.parentId).sort((a, b) => a.title.localeCompare(b.title)),
    [songs, songId],
  );

  const bulk = audios.length > 1;

  const pickAudio = (fileList) => {
    const files = [...(fileList ?? [])];
    if (!files.length) return;
    const good = files.filter((f) => audioType(f));
    setError(
      good.length < files.length
        ? `${files.length - good.length} file(s) skipped: use M4A, MP3, WAV, AAC or FLAC.`
        : null,
    );
    if (!good.length) return;
    setAudios(good);
    if (good.length === 1 && !form.title) set({ title: titleFromFilename(good[0].name) });
  };

  const problem =
    (!editing && !audios.length && 'Pick at least one song.') ||
    (!bulk && !form.title.trim() && 'Add a title.') ||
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
        const shared = bulk ? { ...form, version: '', parentId: '', bandlabUrl: '' } : form;
        let done = 0;
        try {
          await act(async (b) => {
            for (const audio of audios) {
              const meta = { ...shared, title: bulk ? titleFromFilename(audio.name) || audio.name : form.title, duration: await readDuration(audio) };
              await b.uploadSong({
                audio,
                cover: bulk ? null : cover,
                meta,
                onProgress: (p) => setProgress((done + p) / audios.length),
              });
              done++;
              setProgress(done / audios.length);
            }
          });
        } catch (err) {
          await refresh(); // show the songs that did go through
          throw new Error(done ? `Added ${done} of ${audios.length}, then: ${err.message}` : err.message);
        }
        toast(bulk ? `${audios.length} songs are in the Vault` : `"${form.title.trim()}" is in the Vault`);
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
          <>
          <motion.label
            className={`dropzone ${audios.length ? 'has-file' : ''}`}
            whileTap={{ scale: 0.97 }}
            transition={spring}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pickAudio(e.dataTransfer.files);
            }}
          >
            <input type="file" accept={AUDIO_ACCEPT} multiple hidden onChange={(e) => { pickAudio(e.target.files); e.target.value = ''; }} />
            <Icon name={audios.length ? 'check' : 'music'} size={30} />
            <strong>
              {!audios.length ? 'Pick songs from your device' : bulk ? `${audios.length} songs selected` : audios[0].name}
            </strong>
            <span className="muted small">
              {!audios.length
                ? 'One or many. M4A, MP3, WAV, AAC or FLAC'
                : `${(audios.reduce((n, f) => n + f.size, 0) / 1e6).toFixed(1)} MB · tap to change`}
            </span>
          </motion.label>
          {bulk && (
            <ul className="bulk-list">
              {audios.map((f) => (
                <li key={f.name + f.size}>{titleFromFilename(f.name) || f.name}</li>
              ))}
            </ul>
          )}
          </>
        )}

        {!bulk && (
        <label className="field">
          <span>Title</span>
          <input className="input" value={form.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} />
        </label>
        )}
        {bulk && <p className="muted small">Titles come from the file names. You can edit any song afterwards.</p>}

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

        <div className={bulk ? '' : 'field-pair'}>
          {!bulk && (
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
          )}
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

        {!bulk && (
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
        )}

        {!bulk && (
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
        )}

        {!bulk && (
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
        )}

        {(error || (problem && (audios.length || editing))) && <p className="error">{error || problem}</p>}

        <Press className="btn primary big" type="submit" disabled={!!problem || progress !== null} scale={0.96}>
          {progress === null ? (editing ? 'Save changes' : bulk ? `Add ${audios.length} songs` : 'Upload to the Vault') : `Adding ${Math.round(progress * 100)}%`}
          {progress !== null && (
            <motion.span className="btn-progress" animate={{ scaleX: progress }} transition={spring} />
          )}
        </Press>
      </form>
    </Sheet>
  );
}
