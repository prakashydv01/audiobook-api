import { z } from "zod";
import { ApiError, body, handler, json, objectId } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { Bookmark } from "@/models/Bookmark";
import { Book } from "@/models/Book";

type Ctx = { params: Promise<{ id: string }> };

const MAX_PER_BOOK = 200;
const publicBookmark = (b: { _id: unknown; chapterIndex: number; positionSec: number; label: string; createdAt: Date }) => ({
  id: String(b._id),
  chapterIndex: b.chapterIndex,
  positionSec: b.positionSec,
  label: b.label,
  createdAt: b.createdAt,
});

export const GET = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const book = objectId((await params).id);
  const rows = await Bookmark.find({ user: user._id, book }).sort({ chapterIndex: 1, positionSec: 1 }).lean();
  return json({ bookmarks: rows.map(publicBookmark) });
});

const schema = z.object({
  chapterIndex: z.number().int().min(0).default(0),
  positionSec: z.number().min(0),
  label: z.string().trim().max(100).default(""),
});

export const POST = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const book = objectId((await params).id);
  const data = await body(req, schema);
  if (!(await Book.exists({ _id: book }))) throw new ApiError(404, "Book not found");
  if ((await Bookmark.countDocuments({ user: user._id, book })) >= MAX_PER_BOOK) {
    throw new ApiError(400, `You can have up to ${MAX_PER_BOOK} bookmarks per book`);
  }
  const created = await Bookmark.create({ user: user._id, book, ...data });
  return json({ bookmark: publicBookmark(created) }, 201);
});
