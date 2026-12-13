import { ApiError, handler, json, objectId } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { chaptersOf, toBook } from "@/lib/books";
import { signedGetUrl, URL_TTL } from "@/lib/storage";
import { Book } from "@/models/Book";
import { Progress } from "@/models/Progress";

type Ctx = { params: Promise<{ id: string }> };

// Everything the player screen needs in one request. Signing links needs no storage requests.
export const GET = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = objectId((await params).id);
  const book = await Book.findById(id).lean();
  if (!book) throw new ApiError(404, "Book not found");
  const progress = await Progress.findOne({ user: user._id, book: id }).lean();

  const chapters = await Promise.all(
    chaptersOf(book).map(async (c) => ({
      title: c.title,
      durationSec: c.durationSec,
      audioUrl: await signedGetUrl(c.audioKey),
    }))
  );

  return json({
    book: await toBook(book),
    chapters,
    audioUrlExpiresAt: new Date(Date.now() + URL_TTL * 1000).toISOString(),
    chapterIndex: Math.min(progress?.chapterIndex ?? 0, chapters.length - 1),
    positionSec: progress?.positionSec ?? 0,
    completed: progress?.completed ?? false,
    updatedAt: progress?.clientUpdatedAt.getTime() ?? 0,
    isFavorite: user.favorites.some((f) => String(f) === id),
  });
});
