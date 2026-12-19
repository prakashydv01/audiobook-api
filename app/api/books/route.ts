import { handler, json } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { progressMap, toBook } from "@/lib/books";
import { LANGUAGE_CODES } from "@/lib/languages";
import { Book } from "@/models/Book";

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/books?page=1&q=text&category=Fiction&language=ne&sort=new|az|long
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  const params = new URL(req.url).searchParams;
  const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));
  const q = params.get("q")?.trim().slice(0, 80);
  const category = params.get("category");
  const language = params.get("language");
  const sort = params.get("sort");
  const limit = 20;

  const filter: Record<string, unknown> = {};
  if (category) filter.category = category;
  if (language && LANGUAGE_CODES.includes(language)) filter.language = language;
  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ title: regex }, { author: regex }];
  }

  // _id is the tie-breaker so pages never repeat or skip a book.
  const order: Record<string, 1 | -1> =
    sort === "az" ? { title: 1, _id: 1 }
    : sort === "long" ? { durationSec: -1, _id: -1 }
    : { createdAt: -1, _id: -1 };

  const found = await Book.find(filter)
    .collation({ locale: "en", strength: 2 }) // A–Z ignores upper/lower case
    .sort(order)
    .skip((page - 1) * limit)
    .limit(limit + 1) // one extra to know if another page exists
    .lean();

  const pageBooks = found.slice(0, limit);
  const progress = await progressMap(user._id, pageBooks.map((b) => b._id));

  return json({
    books: await Promise.all(pageBooks.map((b) => toBook(b, progress.get(String(b._id))))),
    nextPage: found.length > limit ? page + 1 : null,
  });
});