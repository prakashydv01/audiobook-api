import bcrypt from "bcryptjs";
import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/http";
import { createToken, publicUser } from "@/lib/auth";
import { User } from "@/models/User";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});

export const POST = handler(async (req) => {
  const { email, password } = await body(req, schema);
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, "Wrong email or password");
  }
  return json({ token: await createToken(String(user._id)), user: publicUser(user) });
});
