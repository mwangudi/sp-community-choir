/** Upload limits, shared by the server and the forms that check a file when it is picked. */
export const ALLOWED_IMAGE_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/avif", ".avif"],
]);

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Why a file can't be a concert's poster, or null when it can. */
export function posterProblem(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return "The poster must be a JPG, PNG, WebP or AVIF image";
  }
  if (file.size > MAX_IMAGE_BYTES) return "The poster must be under 5 MB";
  return null;
}
