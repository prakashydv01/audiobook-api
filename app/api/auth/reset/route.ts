import { timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/http";
import { clearLimit, clientIp, rateLimit } from "@/lib/rateLimit";
import { hashCode } from "@/lib/resetCode";
import { PasswordReset } from "@/models/PasswordReset";
import { User } from "@/models/User";


const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().regex(/^\d{6}$/, "The code has 6 digits"),
  password: z.string().min(8).max(72),
});

const WRONG = "That code is wrong or has expired.";

export const POST = handler(async (req) => {
  const { email, code, password } = await body(req, schema);
  await rateLimit(`reset:ip:${clientIp(req)}`, 30, 60 * 60);
  await rateLimit(`reset:email:${email}`, 10, 60 * 60);

  const user = await User.findOne({ email });
  const reset = user ? await PasswordReset.findOne({ user: user._id }) : null;
  if (!user || !reset || reset.expiresAt.getTime() < Date.now() || reset.attempts >= 5) throw new ApiError(400, WRONG);

  const given = Buffer.from(hashCode(code, String(user._id)));
  const wanted = Buffer.from(reset.codeHash);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    await PasswordReset.updateOne({ _id: reset._id }, { $inc: { attempts: 1 } });
    throw new ApiError(400, WRONG);
  }

  await User.updateOne(
    { _id: user._id },
    // The new password also logs the account out everywhere else.
    { passwordHash: await bcrypt.hash(password, 10), $inc: { tokenVersion: 1 } }
  );
  await PasswordReset.deleteOne({ _id: reset._id });
  await clearLimit(`login:email:${email}`);
  return json({ ok: true });
});