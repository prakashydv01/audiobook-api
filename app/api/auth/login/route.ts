import { z } from "zod";
import { body, handler, json } from "@/lib/http";
import { createToken, publicUser } from "@/lib/auth";
import { checkCredentials } from "@/lib/credentials";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});

export const POST = handler(async (req) => {
  const { email, password } = await body(req, schema);
  const user = await checkCredentials(req, "login", email, password);
  return json({ token: await createToken(String(user._id), user.tokenVersion ?? 0), user: publicUser(user) });
});