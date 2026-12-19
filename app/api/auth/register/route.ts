import bcrypt from "bcryptjs";
import { after } from "next/server";
import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/http";
import { createToken, publicUser } from "@/lib/auth";
import { mailConfigured, sendMail } from "@/lib/mail";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { newSignupCode, signupMailText } from "@/lib/signup";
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
  const passwordHash = await bcrypt.hash(password, 10);

  // No email service set up (for example on your own computer): create the account right away.
  if (!mailConfigured()) {
    const user = await User.create({ name, email, passwordHash });
    return json({ token: await createToken(String(user._id), 0), user: publicUser(user) }, 201);
  }

  // Otherwise nothing is created yet. A 6-digit code goes to the email, and the account is made when it is entered.
  await rateLimit(`register:email:${email}`, 5, 60 * 60);
  const code = await newSignupCode(email, { name, passwordHash });
  after(() => sendMail(email, "Your Vozra verification code", signupMailText(code)));
  return json({ verify: true, email }, 202);
});