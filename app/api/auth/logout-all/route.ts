import { handler, json } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { User } from "@/models/User";

// Cancels every login token of this account, on all phones.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
  return json({ ok: true });
});