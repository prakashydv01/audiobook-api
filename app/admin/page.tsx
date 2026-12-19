"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { LANGUAGES, languageLabel } from "@/lib/languages";
import styles from "./admin.module.css";

type Book = {
  id: string; title: string; author: string; description: string; category: string; language: string;
  durationSec: number; coverUrl: string; chapters: { title: string; durationSec: number }[];
};
type Usage = {
  books: number; audioBytes: number; coverBytes: number;
  usedBytes: number; freeBytes: number; roomForBooks: number;
};
type Chapter = { id: string; file: File; duration: number; title: string };
type Orphans = { scanned: number; count: number; totalBytes: number };

const MAX_AUDIO = 30 * 1024 * 1024;

async function api<T>(path: string, token: string, method = "GET", data?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error ?? "Request failed");
  return result as T;
}

const message = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong");
const clock = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};
const size = (bytes: number) =>
  bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${(bytes / 1e6).toFixed(1)} MB`;
const uid = () => Math.random().toString(36).slice(2);
const titleFromName = (name: string) => name.replace(/\.\w+$/, "").replace(/[_-]+/g, " ").trim();

// Browsers report different MIME types for the same file, so go by extension.
function audioType(file: File) {
  if (/\.mp3$/i.test(file.name)) return "audio/mpeg";
  if (/\.m4a$/i.test(file.name)) return "audio/mp4";
  if (/\.wav$/i.test(file.name)) return "audio/wav";
  return null;
}

function readDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const fail = () => { URL.revokeObjectURL(url); reject(new Error(`Could not read ${file.name}`)); };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      if (Number.isFinite(audio.duration) && audio.duration > 0) resolve(Math.round(audio.duration));
      else fail();
    };
    audio.onerror = fail;
    audio.src = url;
  });
}

// Center-crops to a square and saves as a small JPEG.
async function makeThumbnail(file: File) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const out = Math.min(side, 800);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = out;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, out, out);
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, out, out);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not process image"))), "image/jpeg", 0.85)
  );
}

// XMLHttpRequest is used because fetch cannot report upload progress.
async function upload(
  token: string, kind: "audio" | "cover", file: Blob, contentType: string, onProgress: (percent: number) => void
) {
  const { key, uploadUrl } = await api<{ key: string; uploadUrl: string }>("/admin/uploads", token, "POST", {
    kind, contentType, size: file.size,
  });
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Upload blocked. Check the CORS policy on your Tigris bucket."));
    xhr.send(file);
  });
  return key;
}

function EditBook({
  book, token, onDone, onError,
}: { book: Book; token: string; onDone: () => void; onError: (e: unknown) => void }) {
  const [titles, setTitles] = useState(book.chapters.map((c) => c.title));
  const [cover, setCover] = useState<{ blob: Blob; preview: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [more, setMore] = useState<Chapter[]>([]);
  const [progress, setProgress] = useState("");
  const [notify, setNotify] = useState(true);

  async function pickMore(list: FileList | null) {
    const files = [...(list ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const added: Chapter[] = [];
    for (const file of files) {
      try {
        if (!audioType(file)) throw new Error(`${file.name}: choose MP3, M4A or WAV files`);
        if (file.size > MAX_AUDIO) throw new Error(`${file.name}: each file must be 30 MB or smaller`);
        added.push({ id: uid(), file, duration: await readDuration(file), title: titleFromName(file.name) });
      } catch (error) {
        onError(error);
      }
    }
    setMore((old) => [...old, ...added]);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    try {
      const coverKey = cover ? await upload(token, "cover", cover.blob, "image/jpeg", () => {}) : undefined;
      const addChapters = [];
      for (const [i, c] of more.entries()) {
        const audioKey = await upload(token, "audio", c.file, audioType(c.file)!, (p) =>
          setProgress(`Uploading new chapter ${i + 1} of ${more.length}… ${p}%`)
        );
        addChapters.push({ title: c.title.trim() || titleFromName(c.file.name), durationSec: c.duration, audioKey });
      }
      setProgress("");
      await api(`/admin/books/${book.id}`, token, "PATCH", {
        title: form.get("title"),
        author: form.get("author"),
        category: form.get("category"),
        language: form.get("language"),
        description: form.get("description"),
        chapterTitles: titles,
        coverKey,
        addChapters: addChapters.length ? addChapters : undefined,
        notify: addChapters.length > 0 && notify,
      });
      onDone();
    } catch (error) {
      onError(error);
      setSaving(false);
    }
  }

  return (
    <form className={styles.edit} onSubmit={save}>
      <label>Title<input name="title" defaultValue={book.title} maxLength={200} required /></label>
      <label>Author<input name="author" defaultValue={book.author} maxLength={120} required /></label>
      <label>Category<input name="category" defaultValue={book.category} maxLength={40} required /></label>
      <label>
        Language
        <select name="language" defaultValue={book.language ?? ""}>
          <option value="">Not set</option>
          {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
      </label>
      <label>Description<textarea name="description" defaultValue={book.description} rows={3} maxLength={3000} /></label>
      {titles.length > 1 && (
        <fieldset>
          <legend>Chapter titles</legend>
          {titles.map((t, i) => (
            <input
              key={i} value={t} maxLength={200} required aria-label={`Chapter ${i + 1} title`}
              onChange={(e) => setTitles(titles.map((old, j) => (j === i ? e.target.value : old)))}
            />
          ))}
        </fieldset>
      )}
      <fieldset>
        <legend>Add more chapters (added after the last one)</legend>
        <input
          type="file" multiple accept=".mp3,.m4a,.wav" disabled={saving}
          onChange={(e) => { pickMore(e.target.files); e.target.value = ""; }}
        />
        {more.map((c, i) => (
          <div key={c.id} className={styles.row}>
            <input
              value={c.title} maxLength={200} required aria-label={`New chapter ${i + 1} title`}
              onChange={(e) => setMore(more.map((m) => (m.id === c.id ? { ...m, title: e.target.value } : m)))}
            />
            <span>{clock(c.duration)}</span>
            <button type="button" className={styles.plain} disabled={saving}
              onClick={() => setMore(more.filter((m) => m.id !== c.id))}>Remove</button>
          </div>
        ))}
        {more.length > 0 && (
          <label>
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
            {" "}Notify listeners about the new chapters
          </label>
        )}
      </fieldset>
      <label>
        New thumbnail (optional)
        <input
          type="file" accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            setCover(null);
            if (!file) return;
            try { const blob = await makeThumbnail(file); setCover({ blob, preview: URL.createObjectURL(blob) }); }
            catch (error) { onError(error); }
          }}
        />
      </label>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {cover && <img src={cover.preview} alt="New thumbnail preview" className={styles.small} />}
      <div className={styles.row}>
        <button disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
        {progress && <span>{progress}</span>}
        <button type="button" className={styles.plain} disabled={saving} onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

export default function AdminPage() {
  const [token, setToken] = useState("");
  const [books, setBooks] = useState<Book[]>([]);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [orphans, setOrphans] = useState<Orphans | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [cover, setCover] = useState<{ blob: Blob; preview: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const [status, setStatus] = useState({ text: "", error: false });

  const fail = (error: unknown) => setStatus({ text: message(error), error: true });
  const ok = (text: string) => setStatus({ text, error: false });

  const logout = () => {
    sessionStorage.removeItem("adminToken");
    setToken("");
  };

  const loadBooks = useCallback(async (auth: string, page = 1) => {
    const data = await api<{ books: Book[]; nextPage: number | null }>(`/books?page=${page}`, auth);
    setBooks((old) => (page === 1 ? data.books : [...old, ...data.books]));
    setNextPage(data.nextPage);
    if (page === 1) api<Usage>("/admin/usage", auth).then(setUsage).catch(() => {});
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem("adminToken");
    if (!saved) return;
    api<{ user: { role: string } }>("/me", saved)
      .then(async ({ user }) => {
        if (user.role !== "admin") return;
        setToken(saved);
        await loadBooks(saved);
      })
      .catch(() => sessionStorage.removeItem("adminToken"));
  }, [loadBooks]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    ok("");
    try {
      const session = await api<{ token: string; user: { role: string } }>("/auth/login", "", "POST", {
        email: form.get("email"), password: form.get("password"),
      });
      if (session.user.role !== "admin") throw new Error("This account is not an admin");
      sessionStorage.setItem("adminToken", session.token);
      setToken(session.token);
      await loadBooks(session.token);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  async function addAudio(list: FileList | File[] | null | undefined) {
    const files = [...(list ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (!files.length) return;
    ok("");
    const added: Chapter[] = [];
    let problem = "";
    for (const file of files) {
      try {
        if (!audioType(file)) throw new Error(`${file.name}: choose MP3, M4A or WAV files`);
        if (file.size > MAX_AUDIO) throw new Error(`${file.name}: each file must be 30 MB or smaller`);
        added.push({ id: uid(), file, duration: await readDuration(file), title: titleFromName(file.name) });
      } catch (error) {
        problem ||= message(error);
      }
    }
    setChapters((old) => [...old, ...added]);
    if (problem) fail(new Error(problem));
  }

  async function pickCover(file?: File) {
    setCover(null);
    ok("");
    if (!file) return;
    try {
      const blob = await makeThumbnail(file);
      setCover({ blob, preview: URL.createObjectURL(blob) });
    } catch (error) {
      fail(error);
    }
  }

  const move = (i: number, by: number) =>
    setChapters((old) => {
      const next = [...old];
      const j = i + by;
      if (j < 0 || j >= next.length) return old;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!chapters.length || !cover) return fail(new Error("Choose at least one audio file and a thumbnail"));
    setBusy(true);
    setPercent(0);
    try {
      ok("Uploading thumbnail…");
      const coverKey = await upload(token, "cover", cover.blob, "image/jpeg", () => {});
      const total = chapters.reduce((sum, c) => sum + c.file.size, 0);
      let done = 0;
      const uploaded: { title: string; durationSec: number; audioKey: string }[] = [];
      for (const [i, chapter] of chapters.entries()) {
        ok(`Uploading audio ${i + 1} of ${chapters.length}…`);
        const audioKey = await upload(token, "audio", chapter.file, audioType(chapter.file)!, (p) =>
          setPercent(Math.round(((done + (chapter.file.size * p) / 100) / total) * 100))
        );
        done += chapter.file.size;
        uploaded.push({ title: chapter.title.trim() || `Chapter ${i + 1}`, durationSec: chapter.duration, audioKey });
      }
      await api("/admin/books", token, "POST", {
        title: form.get("title"),
        author: form.get("author"),
        category: String(form.get("category")).trim() || "General",
        language: form.get("language"),
        description: form.get("description"),
        coverKey,
        notify: form.get("notify") === "on",
        chapters: uploaded,
      });
      formElement.reset();
      setChapters([]);
      setCover(null);
      ok("Published");
      await loadBooks(token);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  async function remove(book: Book) {
    if (!confirm(`Delete "${book.title}"? This cannot be undone.`)) return;
    try {
      await api(`/admin/books/${book.id}`, token, "DELETE");
      await loadBooks(token);
    } catch (error) {
      fail(error);
    }
  }

  async function scan() {
    setBusy(true);
    ok("Looking for unused files…");
    try {
      setOrphans(await api<Orphans>("/admin/orphans", token));
      ok("");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  async function clean() {
    if (!orphans || !confirm(`Delete ${orphans.count} unused files (${size(orphans.totalBytes)})?`)) return;
    setBusy(true);
    try {
      const result = await api<{ deleted: number; freedBytes: number }>("/admin/orphans", token, "DELETE");
      setOrphans(null);
      ok(`Deleted ${result.deleted} files, freed ${size(result.freedBytes)}`);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  const note = status.text && (
    <p role="status" className={status.error ? styles.error : styles.ok}>{status.text}</p>
  );

  if (!token) {
    return (
      <main className={styles.page}>
        <form className={`${styles.card} ${styles.login}`} onSubmit={login}>
          <h1>Admin login</h1>
          <label>Email<input name="email" type="email" required /></label>
          <label>Password<input name="password" type="password" required /></label>
          <button disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
          {note}
        </form>
      </main>
    );
  }

  const totalDuration = chapters.reduce((sum, c) => sum + c.duration, 0);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Vozra</h1>
        <button className={styles.plain} onClick={logout}>Log out</button>
      </header>

      {usage && (
        <section className={styles.card} aria-label="Storage used">
          <h2>Storage</h2>
          <progress
            max={usage.freeBytes}
            value={usage.usedBytes}
            className={usage.usedBytes / usage.freeBytes > 0.8 ? styles.warn : undefined}
          />
          <p className={styles.usage}>
            <strong>{size(usage.usedBytes)}</strong> of {size(usage.freeBytes)} used
            ({((usage.usedBytes / usage.freeBytes) * 100).toFixed(1)}%)
          </p>
          <small>
            {usage.books} {usage.books === 1 ? "book" : "books"} · audio {size(usage.audioBytes)} · thumbnails{" "}
            {size(usage.coverBytes)} · room for about {usage.roomForBooks} more 30 MB files.
            Counted from published books, so files from cancelled uploads are not included.
          </small>
          {orphans ? (
            <div className={styles.row}>
              <span>
                {orphans.count === 0
                  ? `No unused files (checked ${orphans.scanned}).`
                  : `${orphans.count} unused files, ${size(orphans.totalBytes)}.`}
              </span>
              {orphans.count > 0 && <button disabled={busy} onClick={clean}>Delete them</button>}
              <button className={styles.plain} onClick={() => setOrphans(null)}>Close</button>
            </div>
          ) : (
            <button className={styles.plain} disabled={busy} onClick={scan}>Find unused files</button>
          )}
        </section>
      )}

      <form className={styles.card} onSubmit={publish}>
        <h2>Add a book</h2>
        <div className={styles.drops}>
          <label
            className={styles.drop}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (!busy) addAudio(e.dataTransfer.files); }}
          >
            <span>
              <strong>Audio files</strong><br />
              {chapters.length
                ? `${chapters.length} added · ${clock(totalDuration)}. Click to add more`
                : "Drop or click. Pick several files for chapters (MP3, M4A, WAV, max 30 MB each)"}
            </span>
            <input
              type="file" multiple disabled={busy} accept=".mp3,.m4a,.wav"
              onChange={(e) => { addAudio(e.target.files); e.target.value = ""; }}
            />
          </label>
          <label
            className={styles.drop}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (!busy) pickCover(e.dataTransfer.files[0]); }}
          >
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover.preview} alt="Thumbnail preview" />
            ) : (
              <span><strong>Thumbnail</strong><br />Drop or click (any photo, cropped square)</span>
            )}
            <input
              type="file" disabled={busy} accept="image/jpeg,image/png,image/webp"
              onChange={(e) => { pickCover(e.target.files?.[0]); e.target.value = ""; }}
            />
          </label>
        </div>

        {chapters.length > 0 && (
          <ol className={styles.chapters}>
            {chapters.map((c, i) => (
              <li key={c.id}>
                <span className={styles.num}>{i + 1}</span>
                <input
                  value={c.title} maxLength={200} disabled={busy} aria-label={`Chapter ${i + 1} title`}
                  onChange={(e) => setChapters(chapters.map((x) => (x.id === c.id ? { ...x, title: e.target.value } : x)))}
                />
                <small>{clock(c.duration)} · {(c.file.size / 1048576).toFixed(1)} MB</small>
                <button type="button" className={styles.plain} disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                <button type="button" className={styles.plain} disabled={busy || i === chapters.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                <button type="button" className={styles.plain} disabled={busy} onClick={() => setChapters(chapters.filter((x) => x.id !== c.id))} aria-label="Remove">✕</button>
              </li>
            ))}
          </ol>
        )}

        <label>
          Book title
          <input
            name="title" maxLength={200} required
            defaultValue=""
            placeholder={chapters.length === 1 ? chapters[0].title : ""}
          />
        </label>
        <label>Author<input name="author" maxLength={120} required /></label>
        <label>Category<input name="category" maxLength={40} placeholder="General" /></label>
        <label>
          Language
          <select name="language" defaultValue="ne">
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </label>
        <label>Description<textarea name="description" rows={3} maxLength={3000} /></label>
        <label>
          <input type="checkbox" name="notify" defaultChecked />
          {" "}Notify listeners about this new audiobook
        </label>
        {busy && <progress max={100} value={percent} />}
        <button disabled={busy || !chapters.length || !cover}>{busy ? `Publishing… ${percent}%` : "Publish"}</button>
        {note}
      </form>

      <section className={styles.card}>
        <h2>Library</h2>
        {books.length === 0 && <p>No books yet.</p>}
        <ul className={styles.list}>
          {books.map((book) => (
            <li key={book.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={book.coverUrl} alt="" />
              <div>
                <strong>{book.title}</strong>
                <small>
                  {book.author} · {book.category}{book.language ? ` · ${languageLabel(book.language)}` : ""} · {clock(book.durationSec)}
                  {book.chapters.length > 1 ? ` · ${book.chapters.length} chapters` : ""}
                </small>
              </div>
              <button className={styles.plain} onClick={() => setEditing(editing === book.id ? null : book.id)}>
                {editing === book.id ? "Close" : "Edit"}
              </button>
              <button className={styles.plain} onClick={() => remove(book)}>Delete</button>
              {editing === book.id && (
                <EditBook
                  book={book} token={token} onError={fail}
                  onDone={() => { setEditing(null); loadBooks(token).catch(fail); }}
                />
              )}
            </li>
          ))}
        </ul>
        {nextPage && (
          <button className={styles.plain} onClick={() => loadBooks(token, nextPage).catch(fail)}>Load more</button>
        )}
      </section>
    </main>
  );
}