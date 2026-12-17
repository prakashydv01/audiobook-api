import { createHash } from "node:crypto";
import { env } from "./env";

// Only a hash of the 6-digit code is stored, never the code itself.
export const hashCode = (code: string, userId: string) =>
  createHash("sha256").update(`${code}:${userId}:${env("JWT_SECRET")}`).digest("hex");