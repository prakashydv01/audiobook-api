import { randomInt } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/http";
import { mailConfigured, sendMail } from "@/lib/mail";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { hashCode } from "@/lib/resetCode";
import { PasswordReset } from "@/models/PasswordReset";
import { User } from "@/models/User";

const schema = z.object({ email: z.string().trim().toLowerCase().email() });

// Sends a 6-digit code by email. The answer is the same whether or not the account exists.
export const POST = handler(async (req) => {
  if (!mailConfigured()) throw new ApiError(503, "Password reset is not available yet. Please contact support.");
  const { email } = await body(req, schema);
  await rateLimit(`forgot:ip:${clientIp(req)}`, 10, 60 * 60);
  await rateLimit(`forgot:email:${email}`, 3, 60 * 60);

  const user = await User.findOne({ email });
  if (user) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await PasswordReset.findOneAndUpdate(
      { user: user._id },
      { codeHash: hashCode(code, String(user._id)), attempts: 0, expiresAt: new Date(Date.now() + 15 * 60 * 1000) },
      { upsert: true }
    );
    after(() =>
      sendMail(
        email,
        "Your Vozra password reset code",
        `Your Vozra code is ${code}\n\nIt works for 15 minutes. If you did not ask for it, you can ignore this email.`
      )
    );
  }
  return json({ ok: true });
});