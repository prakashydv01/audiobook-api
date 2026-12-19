import type { Types } from "mongoose";
import { signedGetUrl } from "./storage";
import type { BookDoc, ChapterDoc } from "@/models/Book";
import { Progress } from "@/models/Progress";

/** Every book has chapters. Books made before chapters existed count as one chapter. */
export function chaptersOf(book: BookDoc): ChapterDoc[] {
  if (book.chapters?.length) return book.chapters;
  return [{ title: "Full book", audioKey: book.audioKey, durationSec: book.durationSec, sizeBytes: book.sizeBytes }];
}

export type BookProgress = { chapterIndex: number; positionSec: number; completed: boolean; updatedAt: number };

/** The signed-in user's progress for these books, keyed by book id. */
export async function progressMap(userId: Types.ObjectId, bookIds: Types.ObjectId[]) {
  const rows = await Progress.find({ user: userId, book: { $in: bookIds } }).lean();
  return new Map<string, BookProgress>(
    rows.map((r) => [
      String(r.book),
      {
        chapterIndex: r.chapterIndex ?? 0,
        positionSec: r.positionSec,
        completed: r.completed,
        updatedAt: r.clientUpdatedAt.getTime(),
      },
    ])
  );
}

/** Shape the Expo app receives. coverKey is stable, so the app uses it as the image cache key. */
export async function toBook(book: BookDoc, progress?: BookProgress | null) {
  return {
    id: String(book._id),
    title: book.title,
    author: book.author,
    description: book.description,
    category: book.category,
    language: book.language ?? "",
    durationSec: book.durationSec,
    sizeBytes: book.sizeBytes,
    coverKey: book.coverKey,
    coverUrl: await signedGetUrl(book.coverKey),
    chapters: chaptersOf(book).map((c) => ({ title: c.title, durationSec: c.durationSec })),
    progress: progress ?? null,
  };
}