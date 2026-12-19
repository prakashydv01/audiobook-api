import { handler, json } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { LANGUAGES } from "@/lib/languages";
import { Book } from "@/models/Book";

// Only the languages that have at least one book, in a fixed order.
export const GET = handler(async (req) => {
  await requireUser(req);
  const used = new Set<string>(await Book.distinct("language"));
  return json({ languages: LANGUAGES.filter((l) => used.has(l.code)) });
});