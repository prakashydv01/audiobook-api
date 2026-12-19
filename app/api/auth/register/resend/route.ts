import { after } from "next/server";
import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/http";
import { mailConfigured, sendMail } from "@/lib/mail";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { newSignupCode, signupMailText } from "@/lib/signup";
import { PendingSignup } from "@/models/PendingSignup";

const schema = z.object({ email: z.string().trim().toLowerCase().email() });

// Sends a new code for a signup that is waiting. The answer is the same whether or not one is waiting.
export const POST = handler(async (req) => {
  if (!mailConfigured()) throw new ApiError(503, "Email is not available right now.");
  const { email } = await body(req, schema);
  await rateLimit(`resend:ip:${clientIp(req)}`, 10, 60 * 60);
  await rateLimit(`resend:email:${email}`, 4, 60 * 60);

  if (await PendingSignup.exists({ email })) {
    const code = await newSignupCode(email);
    after(() => sendMail(email, "Your Vozra verification code", signupMailText(code)));
  }
  return json({ ok: true });
});