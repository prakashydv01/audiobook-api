import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "./env";

// Tigris speaks the standard S3 protocol.
let client: S3Client | undefined;
function s3() {
  client ??= new S3Client({
    region: "auto",
    endpoint: "https://t3.storage.dev",
    credentials: {
      accessKeyId: env("TIGRIS_ACCESS_KEY_ID"),
      secretAccessKey: env("TIGRIS_SECRET_ACCESS_KEY"),
    },
    // Keeps the SDK from adding checksums that can break presigned uploads.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

// Short, so a copied link stops working soon. The app asks for fresh links before these run out.
export const URL_TTL = 2 * 60 * 60; // seconds

export const signedGetUrl = (key: string) =>
  getSignedUrl(s3(), new GetObjectCommand({ Bucket: env("TIGRIS_BUCKET"), Key: key }), {
    expiresIn: URL_TTL,
  });

// Only the content type is signed. File size is checked after the upload,
// in /api/admin/books, which deletes anything over the limit.
export const signedPutUrl = (key: string, contentType: string) =>
  getSignedUrl(
    s3(),
    new PutObjectCommand({ Bucket: env("TIGRIS_BUCKET"), Key: key, ContentType: contentType }),
    { expiresIn: 600 }
  );

export const headObject = (key: string) =>
  s3().send(new HeadObjectCommand({ Bucket: env("TIGRIS_BUCKET"), Key: key }));

export const deleteObject = (key: string) =>
  s3().send(new DeleteObjectCommand({ Bucket: env("TIGRIS_BUCKET"), Key: key }));

export type StoredFile = { key: string; size: number; lastModified: number };

/** Lists files under a folder. Each page of up to 1000 files counts as one storage request. */
export async function listObjects(prefix: string): Promise<StoredFile[]> {
  const files: StoredFile[] = [];
  let token: string | undefined;
  do {
    const page = await s3().send(
      new ListObjectsV2Command({ Bucket: env("TIGRIS_BUCKET"), Prefix: prefix, ContinuationToken: token })
    );
    for (const item of page.Contents ?? []) {
      if (item.Key) files.push({ key: item.Key, size: item.Size ?? 0, lastModified: item.LastModified?.getTime() ?? 0 });
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token && files.length < 20000);
  return files;
}