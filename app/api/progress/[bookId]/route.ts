import { z } from "zod";
import { ApiError, body, handler, json, objectId } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { Book } from "@/models/Book";
import { Progress } from "@/models/Progress";

type Ctx = { params: Promise<{ bookId: string }> };

const schema = z.object({
  chapterIndex: z.number().int().min(0).default(0),
  positionSec: z.number().min(0),
  completed: z.boolean().default(false),
  // When the position was recorded on the phone (ms). Protects against stale offline syncs.
  updatedAt: z.number().int().positive(),
});

export const PUT = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const bookId = objectId((await params).bookId);
  const { chapterIndex, positionSec, completed, updatedAt } = await body(req, schema);

  const book = await Book.findById(bookId).select("chapters").lean();
  if (!book) throw new ApiError(404, "Book not found");
  if (chapterIndex >= Math.max(1, book.chapters?.length ?? 0)) throw new ApiError(400, "No such chapter");

  const clientUpdatedAt = new Date(Math.min(updatedAt, Date.now()));
  try {
    await Progress.updateOne(
      { user: user._id, book: bookId, clientUpdatedAt: { $lt: clientUpdatedAt } },
      { $set: { chapterIndex, positionSec, completed, clientUpdatedAt } },
      { upsert: true }
    );
  } catch (error) {
    // Duplicate key means a newer position is already saved. Keep it.
    if ((error as { code?: number }).code !== 11000) throw error;
  }
  const saved = await Progress.findOne({ user: user._id, book: bookId }).lean();
  return json({
    chapterIndex: saved?.chapterIndex ?? 0,
    positionSec: saved?.positionSec ?? 0,
    completed: saved?.completed ?? false,
    updatedAt: saved?.clientUpdatedAt.getTime() ?? 0,
  });
});
