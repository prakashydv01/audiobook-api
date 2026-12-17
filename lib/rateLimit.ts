import { ApiError } from "./http";
import { RateLimit } from "@/models/RateLimit";

/** The caller's address, as the hosting platform reports it. */
export function clientIp(req: Request) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Counts one try under `key` and throws 429 when there were more than `max` in `windowSec` seconds.
 * The counters live in MongoDB, so they are shared by every serverless instance.
 */
export async function rateLimit(key: string, max: number, windowSec: number) {
  const now = new Date();
  // MongoDB removes old counters only about once a minute, so drop an expired one right away.
  await RateLimit.deleteOne({ key, expiresAt: { $lte: now } });

  const expiresAt = new Date(now.getTime() + windowSec * 1000);
  let doc = null;
  for (let attempt = 0; attempt < 2 && !doc; attempt++) {
    try {
      doc = await RateLimit.findOneAndUpdate(
        { key },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
        { upsert: true, returnDocument: "after" }
      );
    } catch (error) {
      // Two requests created the counter at the same moment: the second one just retries.
      if ((error as { code?: number }).code !== 11000 || attempt === 1) throw error;
    }
  }
  if (doc && doc.count > max) {
    const minutes = Math.max(1, Math.ceil((doc.expiresAt.getTime() - now.getTime()) / 60000));
    throw new ApiError(429, `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`);
  }
}

export const clearLimit = (key: string) => RateLimit.deleteOne({ key });