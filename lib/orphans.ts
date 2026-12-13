import { listObjects, type StoredFile } from "./storage";
import { chaptersOf } from "./books";
import { Book } from "@/models/Book";

const ONE_HOUR = 60 * 60 * 1000;

/**
 * Files in storage that no book uses: leftovers from cancelled or failed uploads.
 * Files newer than an hour are skipped, because they may belong to an upload in progress.
 * Only the audio/ and covers/ folders are looked at.
 */
export async function findOrphans(): Promise<{ orphans: StoredFile[]; scanned: number }> {
  const books = await Book.find().lean();
  const used = new Set<string>();
  for (const book of books) {
    used.add(book.coverKey);
    for (const chapter of chaptersOf(book)) used.add(chapter.audioKey);
  }
  const files = [...(await listObjects("audio/")), ...(await listObjects("covers/"))];
  const cutoff = Date.now() - ONE_HOUR;
  return {
    orphans: files.filter((f) => !used.has(f.key) && f.lastModified < cutoff),
    scanned: files.length,
  };
}
