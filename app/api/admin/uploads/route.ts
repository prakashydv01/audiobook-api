import { randomUUID } from "crypto";
import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { UPLOADS } from "@/lib/limits";
import { signedPutUrl } from "@/lib/storage";

const schema = z.object({
  kind: z.enum(["audio", "cover"]),
  contentType: z.string(),
  size: z.number().int().positive(),
});

// Returns a URL to upload straight to storage, so files never pass through Vercel.
export const POST = handler(async (req) => {
  await requireAdmin(req);
  const { kind, contentType, size } = await body(req, schema);
  const rule = UPLOADS[kind];
  const extension = rule.types[contentType];
  if (!extension) throw new ApiError(400, `Allowed types: ${Object.keys(rule.types).join(", ")}`);
  if (size > rule.maxBytes) throw new ApiError(400, `Max size is ${rule.maxBytes / 1048576} MB`);

  const key = `${rule.folder}/${randomUUID()}.${extension}`;
  return json({ key, uploadUrl: await signedPutUrl(key, contentType) });
});
