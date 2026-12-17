import bcrypt from "bcryptjs";
import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/http";
import { createToken, publicUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { User } from "@/models/User";

const schema = z.object({
  name: z.string().trim().min(1).max(60),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
});

export const POST = handler(async (req) => {
  await rateLimit(`register:ip:${clientIp(req)}`, 20, 60 * 60);
  const { name, email, password } = await body(req, schema);
  if (await User.exists({ email })) throw new ApiError(409, "Email already registered");
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  return json({ token: await createToken(String(user._id), 0), user: publicUser(user) }, 201);
});