import { handler, json } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { findOrphans } from "@/lib/orphans";
import { deleteObject } from "@/lib/storage";
import { inChunks } from "@/lib/util";

// Preview: which stored files no book uses.
export const GET = handler(async (req) => {
  await requireAdmin(req);
  const { orphans, scanned } = await findOrphans();
  return json({
    scanned,
    count: orphans.length,
    totalBytes: orphans.reduce((sum, f) => sum + f.size, 0),
    files: orphans.slice(0, 50).map((f) => ({ key: f.key, size: f.size })),
  });
});

// Delete them. The list is worked out again here, so nothing the app sends is trusted.
export const DELETE = handler(async (req) => {
  await requireAdmin(req);
  const { orphans } = await findOrphans();
  await inChunks(orphans, 10, (f) => deleteObject(f.key));
  return json({ deleted: orphans.length, freedBytes: orphans.reduce((sum, f) => sum + f.size, 0) });
});
