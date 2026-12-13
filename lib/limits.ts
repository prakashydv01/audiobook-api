const MB = 1024 * 1024;

export const UPLOADS = {
  audio: {
    folder: "audio",
    maxBytes: 30 * MB,
    types: { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/wav": "wav" } as Record<string, string>,
  },
  cover: {
    folder: "covers",
    maxBytes: 1 * MB,
    types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string>,
  },
};