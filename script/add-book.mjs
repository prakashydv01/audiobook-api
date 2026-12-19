// Upload one single-file book from the command line. For several chapters, use the /admin page.
// API_URL=http://localhost:3000 ADMIN_EMAIL=you@x.com ADMIN_PASSWORD=... \
// node scripts/add-book.mjs audio.mp3 cover.jpg "Title" "Author" [category] [language code: ne, en, hi, mai, bho, other]
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

const [audioPath, coverPath, title, author, category = "General", language = "ne"] = process.argv.slice(2);
const { API_URL = "http://localhost:3000", ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!author || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Usage: node scripts/add-book.mjs <audio> <cover> "Title" "Author" [category]');
  console.error("Also set ADMIN_EMAIL and ADMIN_PASSWORD. The audio length must be passed as DURATION_SEC.");
  process.exit(1);
}
const durationSec = Number(process.env.DURATION_SEC);
if (!durationSec) {
  console.error("Set DURATION_SEC to the audio length in seconds (the /admin page works this out for you).");
  process.exit(1);
}

const TYPES = { ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
let token;

async function api(path, data) {
  const res = await fetch(`${API_URL}/api${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error);
  return result;
}

async function upload(kind, path) {
  const file = await readFile(path);
  const contentType = TYPES[extname(path).toLowerCase()];
  const { key, uploadUrl } = await api("/admin/uploads", { kind, contentType, size: file.length });
  const res = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: file });
  if (!res.ok) throw new Error(`Upload failed: ${res.status} ${await res.text()}`);
  return key;
}

({ token } = await api("/auth/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }));
const audioKey = await upload("audio", audioPath);
const coverKey = await upload("cover", coverPath);
const { book } = await api("/admin/books", {
  title, author, category, language, coverKey, chapters: [{ title, durationSec, audioKey }],
});
console.log("Added:", book.id, book.title);