import { after } from "next/server";
import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { toBook } from "@/lib/books";
import { notifyNewBook } from "@/lib/push";
import { UPLOADS } from "@/lib/limits";
import { deleteObject, headObject } from "@/lib/storage";
import { inChunks } from "@/lib/util";
import { LANGUAGE_CODES } from "@/lib/languages";
import { Book } from "@/models/Book";

const schema = z.object({
  title: z.string().trim().min(1).max(200),
  author: z.string().trim().min(1).max(120),
  description: z.string().max(3000).default(""),
  category: z.string().trim().min(1).max(40).default("General"),
  language: z.enum(LANGUAGE_CODES).optional(),
  coverKey: z.string().regex(/^covers\/[\w-]+\.(jpg|png|webp)$/),
  notify: z.boolean().default(false),
  chapters: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        durationSec: z.number().positive(),
        audioKey: z.string().regex(/^audio\/[\w-]+\.(mp3|m4a|wav)$/),
      })
    )
    .min(1)
    .max(200),
});

export const POST = handler(async (req) => {
  await requireAdmin(req);
  const data = await body(req, schema);
  const keys = data.chapters.map((c) => c.audioKey);
  if (new Set(keys).size !== keys.length) throw new ApiError(400, "The same file was used twice");

  const allKeys = [...keys, data.coverKey];
  const heads = await inChunks(allKeys, 10, (key) =>
    headObject(key).catch(() => {
      throw new ApiError(400, `File not uploaded yet: ${key}`);
    })
  );
  const sizes = heads.map((h) => h.ContentLength ?? 0);
  const coverBytes = sizes.pop() ?? 0;

  if (sizes.some((s) => s > UPLOADS.audio.maxBytes) || coverBytes > UPLOADS.cover.maxBytes) {
    await inChunks(allKeys, 10, (key) => deleteObject(key).catch(() => {}));
    throw new ApiError(400, "A file is larger than allowed");
  }

  const chapters = data.chapters.map((c, i) => ({ ...c, sizeBytes: sizes[i] }));
  const book = await Book.create({
    title: data.title,
    author: data.author,
    description: data.description,
    category: data.category,
    language: data.language ?? "",
    coverKey: data.coverKey,
    coverBytes,
    audioKey: chapters[0].audioKey,
    chapters,
    durationSec: chapters.reduce((sum, c) => sum + c.durationSec, 0),
    sizeBytes: sizes.reduce((sum, s) => sum + s, 0),
  });
  // Sent after the response, so publishing stays fast.
  if (data.notify) {
    after(() => notifyNewBook({ id: String(book._id), title: book.title, author: book.author }));
  }
  return json({ book: await toBook(book) }, 201);
});