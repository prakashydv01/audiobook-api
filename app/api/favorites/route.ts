import { handler, json } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { progressMap, toBook } from "@/lib/books";
import { Book } from "@/models/Book";

export const GET = handler(async (req) => {
  const user = await requireUser(req);
  const books = await Book.find({ _id: { $in: user.favorites } }).lean();
  const progress = await progressMap(user._id, books.map((b) => b._id));
  return json({ books: await Promise.all(books.map((b) => toBook(b, progress.get(String(b._id))))) });
});
