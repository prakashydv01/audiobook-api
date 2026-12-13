import mongoose from "mongoose";
import { env } from "./env";

// Reuse one connection across serverless invocations and hot reloads.
const cache = globalThis as unknown as { mongo?: Promise<typeof mongoose> };

export function connectDB() {
  cache.mongo ??= mongoose
    .connect(env("MONGODB_URI"), { maxPoolSize: 5 })
    .catch((error) => {
      cache.mongo = undefined; // allow a retry on the next request
      throw error;
    });
  return cache.mongo;
}
