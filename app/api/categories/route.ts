import { handler, json } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { Book } from "@/models/Book";

export const GET = handler(async (req) => {
  await requireUser(req);
  const categories: string[] = await Book.distinct("category");
  return json({ categories: categories.filter(Boolean).sort((a, b) => a.localeCompare(b)) });
});
