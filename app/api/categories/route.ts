import { handler, json } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { Book } from "@/models/Book";

export const GET = handler(async (req) => {
  await requireUser(req);
  const all: string[] = await Book.distinct("category");
  // "Audiobook" and "audiobook" are one category: keep the first spelling of each.
  const seen = new Map<string, string>();
  for (const name of all.filter(Boolean).sort((a, b) => a.localeCompare(b))) {
    const key = name.trim().toLowerCase();
    if (!seen.has(key)) seen.set(key, name);
  }
  return json({ categories: [...seen.values()] });
});