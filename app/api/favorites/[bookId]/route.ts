import { ApiError, handler, json, objectId } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { Book } from "@/models/Book";
import { User } from "@/models/User";

type Ctx = { params: Promise<{ bookId: string }> };

export const PUT = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const bookId = objectId((await params).bookId);
  if (!(await Book.exists({ _id: bookId }))) throw new ApiError(404, "Book not found");
  await User.updateOne({ _id: user._id }, { $addToSet: { favorites: bookId } });
  return json({ isFavorite: true });
});

export const DELETE = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const bookId = objectId((await params).bookId);
  await User.updateOne({ _id: user._id }, { $pull: { favorites: bookId } });
  return json({ isFavorite: false });
});
