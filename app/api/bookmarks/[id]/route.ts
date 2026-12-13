import { handler, json, objectId } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { Bookmark } from "@/models/Bookmark";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = handler<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = objectId((await params).id);
  await Bookmark.deleteOne({ _id: id, user: user._id }); // only your own
  return json({ deleted: true });
});
