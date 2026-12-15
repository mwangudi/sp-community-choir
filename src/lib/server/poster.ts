import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { posterProblem } from "@/lib/image-upload";
import { saveImage } from "@/lib/storage";

const PUBLIC_ROOT = path.join(process.cwd(), "public");

/** Checks and stores a form's `posterFile`. No file picked means neither key is set. */
export async function uploadPoster(
  formData: FormData,
): Promise<{ poster?: string; error?: string }> {
  const upload = formData.get("posterFile");
  if (!(upload instanceof File) || upload.size === 0) return {};
  const problem = posterProblem(upload);
  if (problem) return { error: problem };
  try {
    return { poster: (await saveImage(upload, "concerts")).url };
  } catch (error) {
    console.error("poster could not be uploaded:", error);
    return { error: "Could not upload the poster" };
  }
}

/**
 * A poster as a data URI, for the printed booklet's cover.
 *
 * The PDF is rendered over loopback, where Next serves only the public files
 * it found at start-up, so a poster uploaded since would print as a gap.
 */
export async function posterForPrint(poster: string): Promise<string> {
  if (!poster.startsWith("/")) return poster;
  const file = path.join(PUBLIC_ROOT, poster);
  if (!file.startsWith(PUBLIC_ROOT + path.sep)) return poster;
  try {
    const jpeg = await sharp(await readFile(file))
      .rotate()
      .resize({ width: 1600, height: 2300, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#fff" })
      .jpeg({ quality: 88 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch (error) {
    console.error("poster could not be read for print:", error);
    return poster;
  }
}
