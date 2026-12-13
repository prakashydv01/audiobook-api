import { z } from "zod";
import { body, handler, json } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { TOKEN_PATTERN } from "@/lib/push";
import { PushDevice } from "@/models/PushDevice";

const schema = z.object({ token: z.string().regex(TOKEN_PATTERN, "Invalid push token") });

// A phone belongs to whoever logged in last, so the token moves to the new account.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const { token } = await body(req, schema);
  await PushDevice.updateOne({ token }, { $set: { user: user._id } }, { upsert: true });
  return json({ ok: true });
});

export const DELETE = handler(async (req) => {
  const user = await requireUser(req);
  const { token } = await body(req, schema);
  await PushDevice.deleteOne({ token, user: user._id });
  return json({ ok: true });
});