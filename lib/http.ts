import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { connectDB } from "./db";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status });

/** Connects to the database and turns thrown errors into { error } JSON. */
export function handler<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      await connectDB();
      return await fn(req, ctx);
    } catch (error) {
      if (error instanceof ApiError) return json({ error: error.message }, error.status);
      if (error instanceof z.ZodError) {
        const message = error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ");
        return json({ error: message }, 400);
      }
      console.error(error);
      return json({ error: "Something went wrong" }, 500);
    }
  };
}

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const data = await req.json().catch(() => {
    throw new ApiError(400, "Invalid JSON body");
  });
  return schema.parse(data);
}

export function objectId(id: string) {
  if (!isValidObjectId(id)) throw new ApiError(404, "Not found");
  return id;
}
