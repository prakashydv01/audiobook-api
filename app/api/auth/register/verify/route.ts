import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/http";
import { createToken, publicUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { signupCodeHash } from "@/lib/signup";
import { PendingSignup } from "@/models/PendingSignup";
import { User } from "@/models/User";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().regex(/^\d{6}$/, "The code has 6 digits"),
});

const WRONG = "That code is wrong or has expired.";

export const POST = handler(async (req) => {
  const { email, code } = await body(req, schema);
  await rateLimit(`verify:ip:${clientIp(req)}`, 30, 60 * 60);
  await rateLimit(`verify:email:${email}`, 10, 60 * 60);

  const pending = await PendingSignup.findOne({ email });
  if (!pending || pending.expiresAt.getTime() < Date.now() || pending.attempts >= 5) throw new ApiError(400, WRONG);

  const given = Buffer.from(signupCodeHash(code, email));
  const wanted = Buffer.from(pending.codeHash);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    await PendingSignup.updateOne({ _id: pending._id }, { $inc: { attempts: 1 } });
    throw new ApiError(400, WRONG);
  }

  if (await User.exists({ email })) {
    await PendingSignup.deleteOne({ _id: pending._id });
    throw new ApiError(409, "Email already registered");
  }
  let user;
  try {
    user = await User.create({ name: pending.name, email, passwordHash: pending.passwordHash });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new ApiError(409, "Email already registered");
    throw error;
  }
  await PendingSignup.deleteOne({ _id: pending._id });
  return json({ token: await createToken(String(user._id), 0), user: publicUser(user) }, 201);
});