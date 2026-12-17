import bcrypt from "bcryptjs";
import { ApiError } from "./http";
import { clearLimit, clientIp, rateLimit } from "./rateLimit";
import { User } from "@/models/User";

// Compared against when the email is unknown, so "no such account" takes as long as "wrong password".
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

/**
 * Checks an email and password, with limits on guessing. Used by login and by account deletion.
 * `scope` keeps the counters of each feature separate.
 */
export async function checkCredentials(req: Request, scope: string, email: string, password: string) {
  // Many phones can share one address on mobile networks, so the per-address limit is generous.
  await rateLimit(`${scope}:ip:${clientIp(req)}`, 30, 15 * 60);
  await rateLimit(`${scope}:email:${email}`, 8, 15 * 60);

  const user = await User.findOne({ email });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new ApiError(401, "Wrong email or password");

  await clearLimit(`${scope}:email:${email}`);
  return user;
}