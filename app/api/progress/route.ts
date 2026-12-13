import { handler, json } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { toBook } from "@/lib/books";
import { Progress } from "@/models/Progress";
import { Book, type BookDoc } from "@/models/Book";

// GET /api/progress            -> "Continue listening" (unfinished books)
// GET /api/progress?history=1  -> everything you have listened to, newest first, including finished
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  const history = new URL(req.url).searchParams.get("history") === "1";

  const rows = await Progress.find(history ? { user: user._id } : { user: user._id, completed: false })
    .sort({ clientUpdatedAt: -1 })
    .limit(history ? 100 : 10)
    .populate<{ book: BookDoc | null }>({ path: "book", model: Book })
    .lean();

  const items = await Promise.all(
    rows
      .filter((row) => row.book)
      .map(async (row) => {
        const progress = {
          chapterIndex: row.chapterIndex ?? 0,
          positionSec: row.positionSec,
          completed: row.completed,
          updatedAt: row.clientUpdatedAt.getTime(),
        };
        return { book: await toBook(row.book!, progress), ...progress };
      })
  );
  return json({ items });
});
