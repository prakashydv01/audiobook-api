import { handler, json } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { UPLOADS } from "@/lib/limits";
import { Book } from "@/models/Book";

const FREE_BYTES = 5_000_000_000; // Tigris free tier: 5 GB

// Counted from the database, so this makes no storage requests (those are limited too).
export const GET = handler(async (req) => {
  await requireAdmin(req);
  const [row] = await Book.aggregate([
    {
      $group: {
        _id: null,
        books: { $sum: 1 },
        audioBytes: { $sum: "$sizeBytes" },
        coverBytes: { $sum: "$coverBytes" },
      },
    },
  ]);
  const audioBytes: number = row?.audioBytes ?? 0;
  const coverBytes: number = row?.coverBytes ?? 0;
  const usedBytes = audioBytes + coverBytes;
  const remaining = Math.max(0, FREE_BYTES - usedBytes);

  return json({
    books: row?.books ?? 0,
    audioBytes,
    coverBytes,
    usedBytes,
    freeBytes: FREE_BYTES,
    // How many more books of the maximum size would still fit.
    roomForBooks: Math.floor(remaining / (UPLOADS.audio.maxBytes + UPLOADS.cover.maxBytes)),
  });
});
