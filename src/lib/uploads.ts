const LOCAL_UPLOAD_RE = /^\/uploads\/[a-zA-Z0-9._-]+$/;
const VERCEL_BLOB_RE =
  /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/[a-zA-Z0-9/._-]+$/;

/**
 * 校验图片地址是否来自本站本地上传目录或 Vercel Blob 公共存储
 */
export function isSafeUploadUrl(url: string): boolean {
  return LOCAL_UPLOAD_RE.test(url) || VERCEL_BLOB_RE.test(url);
}

export function sanitizeUploadUrls(input: unknown, max = 9): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((u): u is string => typeof u === "string")
    .map((u) => u.trim())
    .filter((u) => isSafeUploadUrl(u))
    .slice(0, max);
}
