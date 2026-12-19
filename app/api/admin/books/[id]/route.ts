import { after } from "next/server";
import { z } from "zod";
import { ApiError, body, handler, json, objectId } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { chaptersOf, toBook } from "@/lib/books";
import { LANGUAGE_CODES } from "@/lib/languages";
import { UPLOADS } from "@/lib/limits";
import { notifyNewChapters } from "@/lib/push";
import { deleteObject, headObject } from "@/lib/storage";
import { inChunks } from "@/lib/util";
import { Book } from "@/models/Book";
import { Bookmark } from "@/models/Bookmark";
import { Progress } from "@/models/Progress";
import { User } from "@/models/User";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  author: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(3000).optional(),
  category: z.string().trim().min(1).max(40).optional(),
  language: z.enum([...LANGUAGE_CODES, ""]).optional(),
  coverKey: z.string().regex(/^covers\/[\w-]+\.(jpg|png|webp)$/).optional(),
  chapterTitles: z.array(z.string().trim().min(1).max(200)).max(200).optional(),
  // New chapters are added after the existing ones, so a book can be finished over several days.
  notify: z.boolean().default(false), // only used together with addChapters
  addChapters: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        durationSec: z.number().positive(),
        audioKey: z.string().regex(/^audio\/[\w-]+\.(mp3|m4a|wav)$/),
      })
    )
    .min(1)
    .max(100)
    .optional(),
});

export const PATCH = handler<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  const id = objectId((await params).id);
  const data = await body(req, patchSchema);
  const book = await Book.findById(id);
  if (!book) throw new ApiError(404, "Book not found");

  if (data.title !== undefined) book.title = data.title;
  if (data.author !== undefined) book.author = data.author;
  if (data.description !== undefined) book.description = data.description;
  if (data.category !== undefined) book.category = data.category;
  if (data.language !== undefined) book.language = data.language;

  if (data.chapterTitles) {
    const chapters = chaptersOf(book.toObject());
    if (data.chapterTitles.length !== chapters.length) {
      throw new ApiError(400, `This book has ${chapters.length} chapters`);
    }
    book.chapters = chapters.map((c, i) => ({ ...c, title: data.chapterTitles![i] }));
  }

  if (data.addChapters) {
    const existing = chaptersOf(book.toObject());
    const keys = data.addChapters.map((c) => c.audioKey);
    const taken = new Set(existing.map((c) => c.audioKey));
    if (new Set(keys).size !== keys.length || keys.some((k) => taken.has(k))) {
      throw new ApiError(400, "The same file was used twice");
    }
    if (existing.length + keys.length > 200) throw new ApiError(400, "A book can have at most 200 chapters");

    const heads = await inChunks(keys, 10, (key) =>
      headObject(key).catch(() => {
        throw new ApiError(400, `File not uploaded yet: ${key}`);
      })
    );
    const sizes = heads.map((h) => h.ContentLength ?? 0);
    if (sizes.some((n) => n > UPLOADS.audio.maxBytes)) {
      await inChunks(keys, 10, (key) => deleteObject(key).catch(() => {}));
      throw new ApiError(400, "A file is larger than allowed");
    }

    const added = data.addChapters.map((c, i) => ({ ...c, sizeBytes: sizes[i] }));
    book.chapters = [...existing, ...added];
    book.durationSec = book.chapters.reduce((sum, c) => sum + c.durationSec, 0);
    book.sizeBytes = book.chapters.reduce((sum, c) => sum + c.sizeBytes, 0);
  }

  let oldCoverKey: string | null = null;
  if (data.coverKey && data.coverKey !== book.coverKey) {
    const head = await headObject(data.coverKey).catch(() => {
      throw new ApiError(400, "Thumbnail not uploaded yet");
    });
    if ((head.ContentLength ?? 0) > UPLOADS.cover.maxBytes) {
      await deleteObject(data.coverKey).catch(() => {});
      throw new ApiError(400, "Thumbnail is too large");
    }
    oldCoverKey = book.coverKey;
    book.coverKey = data.coverKey;
    book.coverBytes = head.ContentLength ?? 0;
  }

  await book.save();
  if (oldCoverKey) await deleteObject(oldCoverKey).catch(() => {});
  if (data.notify && data.addChapters) {
    const titles = data.addChapters.map((c) => c.title);
    after(() => notifyNewChapters({ id: String(book._id), title: book.title }, titles));
  }
  return json({ book: await toBook(book.toObject()) });
});

export const DELETE = handler<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  const id = objectId((await params).id);
  const book = await Book.findById(id);
  if (!book) throw new ApiError(404, "Book not found");

  const keys = [book.coverKey, ...chaptersOf(book.toObject()).map((c) => c.audioKey)];
  await inChunks(keys, 10, (key) => deleteObject(key));
  await Promise.all([
    Progress.deleteMany({ book: id }),
    Bookmark.deleteMany({ book: id }),
    User.updateMany({ favorites: id }, { $pull: { favorites: id } }),
    book.deleteOne(),
  ]);
  return json({ deleted: true });
});