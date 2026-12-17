import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/http";
import { checkCredentials } from "@/lib/credentials";
import { Bookmark } from "@/models/Bookmark";
import { PasswordReset } from "@/models/PasswordReset";
import { Progress } from "@/models/Progress";
import { PushDevice } from "@/models/PushDevice";
import { User } from "@/models/User";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});

// Deletes an account and everything tied to it. Used by the app and by the public /delete-account page.
export const POST = handler(async (req) => {
  const { email, password } = await body(req, schema);
  const user = await checkCredentials(req, "delete", email, password);
  if (user.role === "admin") throw new ApiError(403, "Admin accounts can't be deleted here.");

  await Promise.all([
    Progress.deleteMany({ user: user._id }),
    Bookmark.deleteMany({ user: user._id }),
    PushDevice.deleteMany({ user: user._id }),
    PasswordReset.deleteMany({ user: user._id }),
  ]);
  await User.deleteOne({ _id: user._id }); // favorites are stored inside the user
  return json({ ok: true });
});