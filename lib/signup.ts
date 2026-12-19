import { randomInt } from "node:crypto";
import { hashCode } from "./resetCode";
import { PendingSignup } from "@/models/PendingSignup";

export const CODE_MINUTES = 15;
export const signupCodeHash = (code: string, email: string) => hashCode(code, `signup:${email}`);

/** Makes a fresh 6-digit code for a waiting signup and stores only its hash. */
export async function newSignupCode(email: string, extra?: { name: string; passwordHash: string }) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await PendingSignup.findOneAndUpdate(
    { email },
    { ...extra, codeHash: signupCodeHash(code, email), attempts: 0, expiresAt: new Date(Date.now() + CODE_MINUTES * 60 * 1000) },
    { upsert: true }
  );
  return code;
}

export const signupMailText = (code: string) =>
  `Your Vozra verification code is ${code}\n\nIt works for ${CODE_MINUTES} minutes. If you did not sign up for Vozra, you can ignore this email.`;