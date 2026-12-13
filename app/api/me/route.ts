import { handler, json } from "@/lib/http";
import { publicUser, requireUser } from "@/lib/auth";

export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return json({ user: publicUser(user) });
});
